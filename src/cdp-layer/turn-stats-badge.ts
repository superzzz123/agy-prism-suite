// 回复底栏单轮耗时与 Token 分项统计微标 + 悬停完整明细浮层（Shadow DOM 物理隔离）
// 设计原则：
// 1. 仅作只读 DOM 锚点探测，不修改宿主任何全局布局属性（position/transform/z-index/backdrop-filter）；
// 2. 紧贴宿主回复底部原生操作栏（[复制][分叉][赞][踩] X 分钟前）右侧挂载，默认极简克制、等宽数字零抖动；
// 3. 悬停或键盘聚焦时在 Shadow DOM 100% 实底浮层中完整细拆端到端耗时、纯模型耗时、Token 四分项及合并子代理明细；
// 4. 全程自带 dispose() 彻底清理所有挂载节点、样式表、定时器与事件监听，关闭开关零残留。
// @author wangrong

import { cdpT } from '../i18n/cdp-i18n.js';
import type {
  ConversationTurnSummary,
  PrismAccentPreset,
  PrismMotionLevel,
  PrismThemeMode
} from '../shared/types.js';
import type { PrismDomBus } from './dom-bus.js';
import { HOST_SELECTORS, buildHostSelector } from './host-selectors.js';
import { opaqueColor } from './l2-utils.js';
import { resolveLayer2SurfacePalette, type Layer2SurfacePalette } from './prism-fx.js';
import { HoverIntentController } from './ux-polish.js';

export const TURN_STATS_BADGE_ATTR = 'data-agy-prism-turn-stats';
export const TURN_STATS_ROW_ATTR = 'data-agy-prism-turn-row';
export const TURN_STATS_ROW_WRAP_ATTR = 'data-agy-prism-turn-row-wrap';
export const TURN_STATS_OFFSET_Y_ATTR = 'data-agy-prism-offset-y';
export const TURN_STATS_STYLE_ID = 'agy-prism-l2-turn-stats-style';
export const TURN_STATS_TOOLTIP_HOST_ID = 'agy-prism-l2-turn-stats-tooltip';

const MAX_VERTICAL_OFFSET_PX = 40;

const EXCLUDED_ANCESTOR_SELECTOR = [
  ...HOST_SELECTORS.sideQuestionPanel.primary,
  'aside',
  '[data-testid="sidebar"]',
  '[data-testid="conversation-list-sidebar"]',
  '.surface-composer-card',
  '[data-testid="agent-input-box"]',
  '[data-testid="floating-composer"]',
  '[data-base-ui-portal]',
  '[data-floating-ui-portal]',
  '[data-radix-portal]',
  '[role="menu"]',
  '[role="dialog"]',
  '[id^="agy-prism-"]'
].join(', ');

const RELATIVE_TIME_RE =
  /^(?:(?:\d+|a|an)\s*(?:s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks|mo|month|months)\s*ago|just\s+now|yesterday|\d+\s*(?:秒钟?|分钟|分鐘|小时|小時|天|日|周|週|个月|個月)前|几秒钟?前|幾秒鐘?前|刚刚|剛剛|昨天|前天)$/i;

const LOAD_OLDER_RE =
  /^(?:load\s+(?:older|more|earlier)\s+messages|加载(?:更早|更多|历史)(?:的)?消息|載入(?:較舊|更多|歷史)(?:的)?訊息)/i;

export interface TurnInlineBadgeParts {
  durationText: string;
  inputText: string;
  outputText: string;
  cacheText: string;
  cacheTone: 'ok' | 'warn' | 'neutral';
  subagentText: string;
  ariaLabel: string;
  signature: string;
}

export interface TurnStatsBadgeOptions {
  enabled: boolean;
  isDark: boolean | (() => boolean);
  themeMode: PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  motionLevel?: PrismMotionLevel;
  domBus?: PrismDomBus | null;
}

const DEFAULT_FLUSH_RETRY_DELAYS_MS = [380, 1200, 3000] as const;

function buildTurnSummariesSignature(summaries: readonly ConversationTurnSummary[] | null | undefined): {
  count: number;
  lastKey: string;
} {
  if (!Array.isArray(summaries) || summaries.length === 0) {
    return { count: 0, lastKey: '' };
  }
  const last: ConversationTurnSummary = summaries[summaries.length - 1];
  return {
    count: summaries.length,
    lastKey: `${last.turnIndex}:${last.completedAtMs ?? 0}:${last.totalTokens}:${last.subagentCount ?? 0}:${last.status}`
  };
}

/**
 * 适配 Antigravity v2.40.1 / v2.41.1 减写优化导致的单会话 SQLite 延迟落盘：
 * 回复刚结束时按阶梯延迟（380ms -> 1200ms -> 3000ms）最多补拉 3 次；
 * 一旦新轮次统计到达、切离会话或进入下一轮运行，立即取消剩余定时器，零常驻开销。
 * @author wangrong
 */
export class TurnStatsFlushRetryScheduler {
  private timers: ReturnType<typeof setTimeout>[] = [];
  private pending: { conversationId: string; count: number; lastKey: string } | null = null;

  constructor(
    private readonly onProbe: () => void,
    private readonly delaysMs: readonly number[] = DEFAULT_FLUSH_RETRY_DELAYS_MS
  ) {}

  public arm(
    conversationId: string | null | undefined,
    baselineSummaries: readonly ConversationTurnSummary[] | null | undefined
  ): void {
    this.cancel();
    const cid = (conversationId || '').trim();
    if (!cid || this.delaysMs.length === 0) return;
    const base = buildTurnSummariesSignature(baselineSummaries);
    this.pending = { conversationId: cid, count: base.count, lastKey: base.lastKey };
    for (let i = 0; i < this.delaysMs.length; i += 1) {
      const delay = this.delaysMs[i];
      const isLast = i === this.delaysMs.length - 1;
      const timer = setTimeout(() => {
        this.timers = this.timers.filter((t) => t !== timer);
        if (!this.pending || this.pending.conversationId !== cid) return;
        this.onProbe();
        if (isLast) this.pending = null;
      }, delay);
      this.timers.push(timer);
    }
  }

  public notifyTelemetry(
    conversationId: string | null | undefined,
    summaries: readonly ConversationTurnSummary[] | null | undefined
  ): boolean {
    if (!this.pending) return false;
    const cid = (conversationId || '').trim();
    if (!cid || cid !== this.pending.conversationId) {
      this.cancel();
      return false;
    }
    const cur = buildTurnSummariesSignature(summaries);
    if (cur.count > this.pending.count || (cur.count > 0 && cur.lastKey !== this.pending.lastKey)) {
      this.cancel();
      return true;
    }
    return false;
  }

  public isArmed(): boolean {
    return this.pending !== null && this.timers.length > 0;
  }

  public cancel(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    this.pending = null;
  }
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 将毫秒耗时格式化为紧凑易读字符串（毫秒 / 秒 / 分秒 / 时分） */
export function formatTurnDuration(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return '--';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const totalWholeSec = Math.round(totalSec);
  const hours = Math.floor(totalWholeSec / 3600);
  const mins = Math.floor((totalWholeSec % 3600) / 60);
  const secs = totalWholeSec % 60;
  if (hours > 0) return `${hours}h ${mins}m`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

/** 将 Token 数量格式化为紧凑缩写（支持 K / M） */
export function formatCompactTokens(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  }
  if (n >= 1_000) {
    return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(Math.round(n));
}

function formatExactTokens(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  return Math.round(n).toLocaleString('en-US');
}

function formatCostUsd(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0.00';
  if (usd < 0.0001) return '<$0.0001';
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  if (usd < 1) return `$${usd.toFixed(3)}`;
  return `$${usd.toFixed(2)}`;
}

function formatClock(tsMs: number | null): string {
  if (!tsMs || !Number.isFinite(tsMs) || tsMs <= 0) return '--:--:--';
  const d = new Date(tsMs);
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function shortModelName(raw: string): string {
  const s = (raw || '').trim();
  if (!s || s === 'Unknown') return 'Model';
  return s.replace(/^models\//i, '').slice(0, 32);
}

/** 构造回复底栏「分项版」行内紧凑展示片段及可访问性描述 */
export function formatTurnInlineBadgeParts(
  turn: ConversationTurnSummary,
  locale?: string | null
): TurnInlineBadgeParts {
  const durationText = formatTurnDuration(turn.wallDurationMs);
  const inputText = `↑${formatCompactTokens(turn.totalInputTokens)}`;
  const outputText = `↓${formatCompactTokens(turn.outputTokens)}`;

  let cacheText = '';
  let cacheTone: TurnInlineBadgeParts['cacheTone'] = 'neutral';
  if (turn.totalInputTokens > 0) {
    const pctStr =
      turn.cacheHitRate > 0 && turn.cacheHitRate < 1
        ? '<1%'
        : `${Math.round(turn.cacheHitRate)}%`;
    cacheText = cdpT('{pct} 缓存', '{pct} cache', { pct: pctStr }, locale);
    if (turn.cacheHitRate >= 75) {
      cacheTone = 'ok';
    } else if (turn.cacheHitRate < 30 && turn.totalInputTokens >= 8000) {
      cacheTone = 'warn';
    }
  }

  const subagentText =
    turn.subagentCount > 0
      ? cdpT('含{count}子代理', '+{count} sub', { count: turn.subagentCount }, locale)
      : '';

  const ariaLabel = cdpT(
    '第 {turn} 轮统计：耗时 {dur}，总输入 {inTok}，输出 {outTok}{cache}{sub}。悬停或回车查看完整明细',
    'Turn {turn} stats: {dur}, input {inTok}, output {outTok}{cache}{sub}. Hover or press Enter for full breakdown',
    {
      turn: turn.turnIndex,
      dur: durationText,
      inTok: formatCompactTokens(turn.totalInputTokens),
      outTok: formatCompactTokens(turn.outputTokens),
      cache: cacheText ? `，${cacheText}` : '',
      sub: subagentText ? `（${subagentText}）` : ''
    },
    locale
  );

  const signature = [
    turn.turnIndex,
    durationText,
    inputText,
    outputText,
    cacheText,
    cacheTone,
    subagentText,
    turn.totalTokens,
    turn.modelDurationMs ?? -1,
    turn.generationCount,
    turn.subagentCount,
    turn.estimatedCostUsd,
    turn.status
  ].join('|');

  return {
    durationText,
    inputText,
    outputText,
    cacheText,
    cacheTone,
    subagentText,
    ariaLabel,
    signature
  };
}

function isExcludedNode(el: Element | null | undefined): boolean {
  if (!el) return true;
  if (typeof el.closest === 'function' && el.closest(EXCLUDED_ANCESTOR_SELECTOR)) return true;
  return false;
}

function findRelativeTimeLeaf(root: Element): HTMLElement | null {
  const candidates = root.querySelectorAll?.('span, time, div, p, button, a') ?? [];
  for (let i = 0; i < candidates.length; i++) {
    const child = candidates[i] as HTMLElement;
    if (child.hasAttribute?.(TURN_STATS_BADGE_ATTR)) continue;
    if (child.closest?.(`[${TURN_STATS_BADGE_ATTR}]`)) continue;
    if ((child.children?.length ?? 0) > 1) continue;
    const text = (child.textContent || '').replace(/\s+/g, ' ').trim();
    if (text && text.length <= 24 && RELATIVE_TIME_RE.test(text)) {
      return child;
    }
  }
  return null;
}

function containsRelativeTimeNode(root: Element): boolean {
  // 先检查直属文本节点，避免宿主把「3 分钟前」直接放进文本节点时漏判而误爬外层纵排容器
  const childNodes = root.childNodes ?? [];
  for (let i = 0; i < childNodes.length; i++) {
    const n = childNodes[i];
    if (n && n.nodeType === 3) {
      const txt = (n.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt && txt.length <= 24 && RELATIVE_TIME_RE.test(txt)) return true;
    }
  }
  return findRelativeTimeLeaf(root) !== null;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * 计算统计微标与同排原生操作按钮 / 相对时间的纵向中心差（闭环校正，免疫父容器或左侧兄弟节点的 margin-top / padding-top 错位）。
 * 返回需要应用的 translateY 像素值（0 表示归零，null 表示当前未参与布局无需更新）。
 */
export function computeTurnBadgeVerticalOffset(row: HTMLElement, badge: HTMLElement): number | null {
  if (!row || !badge || typeof badge.getBoundingClientRect !== 'function') return null;
  const badgeRect = badge.getBoundingClientRect();
  if (!badgeRect || badgeRect.width <= 0 || badgeRect.height <= 0) return null;

  const buttonCenters: number[] = [];
  const buttons = row.querySelectorAll?.('button') ?? [];
  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i] as HTMLElement;
    if (btn.hasAttribute?.(TURN_STATS_BADGE_ATTR)) continue;
    if (btn.closest?.(`[${TURN_STATS_BADGE_ATTR}]`)) continue;
    const iconEl = btn.querySelector?.('svg') as HTMLElement | null;
    const iconRect =
      iconEl && typeof iconEl.getBoundingClientRect === 'function' ? iconEl.getBoundingClientRect() : null;
    const btnRect = typeof btn.getBoundingClientRect === 'function' ? btn.getBoundingClientRect() : null;
    const targetRect =
      iconRect && iconRect.width > 0 && iconRect.height >= 8 && iconRect.height <= 32 ? iconRect : btnRect;
    if (!targetRect || targetRect.width <= 0 || targetRect.height < 8 || targetRect.height > 44) continue;
    buttonCenters.push(targetRect.top + targetRect.height / 2);
  }

  const timeLeaf = findRelativeTimeLeaf(row);
  let timeCy: number | null = null;
  if (timeLeaf && typeof timeLeaf.getBoundingClientRect === 'function') {
    const tr = timeLeaf.getBoundingClientRect();
    if (tr && tr.width > 0 && tr.height >= 8 && tr.height <= 36) {
      timeCy = tr.top + tr.height / 2;
    }
  }

  let anchorCy: number | null = null;
  if (buttonCenters.length > 0) {
    const btnMed = median(buttonCenters);
    if (timeCy !== null && Math.abs(timeCy - btnMed) <= 12) {
      anchorCy = median([...buttonCenters, timeCy]);
    } else {
      anchorCy = btnMed;
    }
  } else if (timeCy !== null) {
    anchorCy = timeCy;
  }

  if (anchorCy === null) return null;

  const prevRaw = Number(badge.getAttribute?.(TURN_STATS_OFFSET_Y_ATTR) ?? '0');
  const prevOffset = Number.isFinite(prevRaw) ? prevRaw : 0;
  const badgeCy = badgeRect.top + badgeRect.height / 2;
  const rawNext = prevOffset + (anchorCy - badgeCy);
  const clamped = Math.max(-MAX_VERTICAL_OFFSET_PX, Math.min(MAX_VERTICAL_OFFSET_PX, rawNext));
  const snapped = Math.round(clamped * 2) / 2;
  return Math.abs(snapped) < 0.75 ? 0 : snapped;
}

/** 校验容器自身是否为单行水平排列（拒绝 flex-column 或存在上下堆叠子元素的纵排容器） */
function isHorizontalActionRow(el: HTMLElement): boolean {
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    try {
      const cs = window.getComputedStyle(el);
      const disp = (cs.display || '').toLowerCase();
      const dir = (cs.flexDirection || '').toLowerCase();
      if ((disp === 'flex' || disp === 'inline-flex') && dir.startsWith('column')) {
        return false;
      }
      if (disp === 'grid' || disp === 'inline-grid') {
        return false;
      }
    } catch { /* ignore */ }
  }
  const kids = Array.from(el.children ?? []).filter(
    (c) => !c.hasAttribute?.(TURN_STATS_BADGE_ATTR)
  ) as HTMLElement[];
  if (kids.length >= 2) {
    let minCy = Infinity;
    let maxCy = -Infinity;
    let measured = 0;
    for (const k of kids) {
      const r = typeof k.getBoundingClientRect === 'function' ? k.getBoundingClientRect() : null;
      if (!r || r.width <= 0 || r.height <= 0) continue;
      const cy = r.top + r.height / 2;
      if (cy < minCy) minCy = cy;
      if (cy > maxCy) maxCy = cy;
      measured++;
    }
    if (measured >= 2 && maxCy - minCy >= 16) {
      return false;
    }
  }
  return true;
}

function isSafeCompactActionRow(el: HTMLElement): boolean {
  if (!el || isExcludedNode(el)) return false;
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'BODY' || tag === 'HTML' || tag === 'MAIN' || tag === 'ARTICLE' || tag === 'SECTION') {
    return false;
  }
  const testId = el.getAttribute?.('data-testid') || '';
  if (
    testId === 'agent-response' ||
    testId === 'conversation-view' ||
    testId === 'autoscroll-viewport' ||
    testId === 'user-message'
  ) {
    return false;
  }
  if (el.querySelector?.('pre, table, h1, h2, h3, [data-testid="agent-response"], [data-testid="user-message"]')) {
    return false;
  }
  const buttons = el.querySelectorAll?.('button') ?? [];
  if (buttons.length === 0 || buttons.length > 10) return false;
  const plainText = (el.textContent || '').replace(/\s+/g, ' ').trim();
  // 排除误包正文文本的容器（移除已挂载徽标后的剩余长度应极短）
  const ownBadge = el.querySelector?.(`[${TURN_STATS_BADGE_ATTR}]`);
  const ownLen = ownBadge ? (ownBadge.textContent || '').length : 0;
  if (plainText.length - ownLen > 120) return false;
  const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
  if (rect && rect.height > 56) return false;
  return true;
}

/** 若命中的横行只包着唯一一层同为紧凑水平行的子容器，下沉到最内层避免被子容器顶部间距错开 */
function tightenActionRowHost(host: HTMLElement): HTMLElement {
  let tightest = host;
  const hadTime = containsRelativeTimeNode(tightest);
  for (let depth = 0; depth < 2; depth++) {
    const kids = Array.from(tightest.children ?? []).filter(
      (c) => !c.hasAttribute?.(TURN_STATS_BADGE_ATTR)
    ) as HTMLElement[];
    if (kids.length !== 1) break;
    const onlyChild = kids[0];
    if (!isSafeCompactActionRow(onlyChild) || !isHorizontalActionRow(onlyChild)) break;
    if (hadTime && !containsRelativeTimeNode(onlyChild)) break;
    tightest = onlyChild;
  }
  return tightest;
}

/**
 * 将命中的原生操作栏或赞/踩按钮归一化到包含「X 分钟前」的紧凑水平父行，
 * 严格拒绝 flex-column / 纵向堆叠容器，确保统计微标始终与操作栏保持单行并在最右侧对齐。
 */
export function resolveActionRowMountHost(seed: HTMLElement): HTMLElement | null {
  if (!seed || isExcludedNode(seed)) return null;
  let current: HTMLElement | null =
    (seed.tagName || '').toUpperCase() === 'BUTTON' ? seed.parentElement : seed;
  if (!current || !isSafeCompactActionRow(current)) {
    current = seed.parentElement;
  }
  if (!current || !isSafeCompactActionRow(current)) return null;

  // 若当前行已直接包含相对时间（如「3 分钟前」）且自身为水平行，直接使用最内层紧凑行
  if (containsRelativeTimeNode(current) && isHorizontalActionRow(current)) {
    return tightenActionRowHost(current);
  }

  // 否则向上探测至多 2 层，仅在遇到同样为单行水平排列且包含「按钮组 + 3 分钟前」的父行时提升
  let probe: HTMLElement | null = current.parentElement;
  for (let depth = 0; depth < 2 && probe; depth++, probe = probe.parentElement) {
    if (!isSafeCompactActionRow(probe) || !isHorizontalActionRow(probe)) break;
    if (containsRelativeTimeNode(probe)) {
      return tightenActionRowHost(probe);
    }
  }
  return isHorizontalActionRow(current) ? tightenActionRowHost(current) : null;
}

function compareDomOrder(a: Element, b: Element): number {
  if (a === b) return 0;
  if (typeof a.compareDocumentPosition === 'function') {
    const pos = a.compareDocumentPosition(b);
    if (pos & 4) return -1; // b follows a
    if (pos & 2) return 1; // b precedes a
  }
  return 0;
}

/** 扫描主对话区全部有效的回复底部操作栏并按文档顺序去重 */
export function discoverResponseActionRows(doc: Document): HTMLElement[] {
  const root: ParentNode =
    doc.querySelector<HTMLElement>('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"]') ??
    doc;
  const primarySel = HOST_SELECTORS.responseActions.primary.join(', ');
  const fallbackSel = HOST_SELECTORS.responseActions.fallback.join(', ');

  const rawSeeds: HTMLElement[] = [];
  try {
    rawSeeds.push(...Array.from(root.querySelectorAll<HTMLElement>(primarySel)));
  } catch { /* ignore */ }
  if (rawSeeds.length === 0) {
    try {
      rawSeeds.push(...Array.from(root.querySelectorAll<HTMLElement>(fallbackSel)));
    } catch { /* ignore */ }
  }

  const hosts: HTMLElement[] = [];
  const seen = new Set<HTMLElement>();
  for (const seed of rawSeeds) {
    const host = resolveActionRowMountHost(seed);
    if (!host || seen.has(host)) continue;
    // 若已收录其祖先或子代，保留包含时间节点的外层紧凑横行
    let subsumed = false;
    for (let i = hosts.length - 1; i >= 0; i--) {
      const existing = hosts[i];
      if (existing.contains?.(host)) {
        subsumed = true;
        break;
      }
      if (host.contains?.(existing)) {
        seen.delete(existing);
        hosts.splice(i, 1);
      }
    }
    if (subsumed) continue;
    seen.add(host);
    hosts.push(host);
  }

  hosts.sort(compareDomOrder);
  return hosts;
}

/** 只读尝试从操作栏或浅层 React Fiber 提取 stepIndex（若宿主未暴露则返回 null） */
function readFiberStepIndex(el: HTMLElement): number | null {
  try {
    const fiberKey = Object.keys(el).find(
      (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
    );
    if (!fiberKey) return null;
    let cur = (el as unknown as Record<string, unknown>)[fiberKey] as Record<string, unknown> | null;
    for (let depth = 0; depth < 14 && cur; depth++) {
      const props = (cur.memoizedProps ?? cur.pendingProps) as Record<string, unknown> | undefined;
      if (props && typeof props === 'object') {
        const direct = props.stepIndex ?? props.stepIdx ?? props.lastStepIndex;
        if (typeof direct === 'number' && Number.isInteger(direct) && direct >= 0) {
          return direct;
        }
        const stepObj = (props.step ?? props.message) as Record<string, unknown> | undefined;
        if (stepObj && typeof stepObj === 'object') {
          const nested = stepObj.stepIndex ?? stepObj.stepIdx ?? stepObj.index;
          if (typeof nested === 'number' && Number.isInteger(nested) && nested >= 0) {
            return nested;
          }
        }
      }
      cur = (cur.return as Record<string, unknown> | null) ?? null;
    }
  } catch {
    // 忽略只读读取异常
  }
  return null;
}

function detectLoadOlderBanner(doc: Document): boolean {
  const buttons = doc.querySelectorAll?.('button') ?? [];
  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i];
    if (isExcludedNode(btn)) continue;
    const txt = (btn.textContent || btn.getAttribute?.('aria-label') || '').trim();
    if (txt && txt.length <= 64 && LOAD_OLDER_RE.test(txt)) return true;
  }
  return false;
}

export interface AlignedActionRowEntry {
  row: HTMLElement;
  turn: ConversationTurnSummary;
}

/**
 * 将页面中的回复操作栏与单会话 turnSummaries 精确对齐：
 * 1. 优先通过只读 React Fiber stepIndex 精准定位；
 * 2. 常规路径按前置 [data-testid="user-message"] 数量锚定轮次，支持「加载更早消息」尾对齐防错位；
 * 3. 若单轮因后台回调产生多个回复操作栏，仅保留该轮最后一个操作栏挂载整轮统计，杜绝重复与顺延错位；
 * 4. 跳过 running 或零数据轮次，待回复结束后再自动呈现。
 */
export function alignActionRowsToTurns(params: {
  actionRows: readonly HTMLElement[];
  userMessages: readonly HTMLElement[];
  turnSummaries: readonly ConversationTurnSummary[];
  hasLoadOlderBanner?: boolean;
}): AlignedActionRowEntry[] {
  const { actionRows, userMessages, turnSummaries, hasLoadOlderBanner = false } = params;
  if (actionRows.length === 0 || turnSummaries.length === 0) return [];

  const validUsers = userMessages.filter((u) => (u.tagName || '').toUpperCase() !== 'BUTTON' && !isExcludedNode(u));
  const useTailOffset =
    validUsers.length > 0 && (hasLoadOlderBanner || validUsers.length < turnSummaries.length);
  const tailOffset = useTailOffset ? Math.max(0, turnSummaries.length - validUsers.length) : 0;

  // 每个 turnIndex 仅保留最后一个操作栏（抗单轮多回复回调）
  const latestByTurnIndex = new Map<number, AlignedActionRowEntry>();

  for (let rowIdx = 0; rowIdx < actionRows.length; rowIdx++) {
    const row = actionRows[rowIdx];
    let matchedTurn: ConversationTurnSummary | null = null;

    // 路径 1：React Fiber stepIndex 精确命中
    const fiberStep = readFiberStepIndex(row);
    if (fiberStep !== null) {
      matchedTurn =
        turnSummaries.find((t) => fiberStep >= t.startStepIdx && fiberStep <= t.endStepIdx) ?? null;
    }

    // 路径 2：按文档中位于该操作栏之前的用户消息数锚定
    if (!matchedTurn && validUsers.length > 0) {
      let precedingUsers = 0;
      for (let u = 0; u < validUsers.length; u++) {
        const cmp = compareDomOrder(validUsers[u], row);
        if (cmp < 0) precedingUsers++;
      }
      if (precedingUsers > 0) {
        const targetIdx = precedingUsers - 1 + tailOffset;
        if (targetIdx >= 0 && targetIdx < turnSummaries.length) {
          matchedTurn = turnSummaries[targetIdx];
        }
      }
    }

    // 路径 3：极端 DOM 改版缺少 user-message 标记时，安全按尾对齐（仅当操作栏数不超轮次数）
    if (!matchedTurn && validUsers.length === 0 && actionRows.length <= turnSummaries.length) {
      const idx = turnSummaries.length - actionRows.length + rowIdx;
      if (idx >= 0 && idx < turnSummaries.length) {
        matchedTurn = turnSummaries[idx];
      }
    }

    if (!matchedTurn) continue;
    latestByTurnIndex.set(matchedTurn.turnIndex, { row, turn: matchedTurn });
  }

  const aligned: AlignedActionRowEntry[] = [];
  for (const entry of latestByTurnIndex.values()) {
    const { turn } = entry;
    if (turn.status === 'running') continue;
    if (turn.totalTokens <= 0 && (turn.wallDurationMs === null || turn.wallDurationMs <= 0)) continue;
    aligned.push(entry);
  }
  aligned.sort((a, b) => a.turn.turnIndex - b.turn.turnIndex);
  return aligned;
}

/** 构造单行右对齐纯净无边框统计微标样式（融入原生底栏，悬停显现轻底色；绝不触碰宿主全局定位属性） */
export function buildTurnStatsBadgeHostCss(
  palette: Layer2SurfacePalette,
  motionLevel: PrismMotionLevel
): string {
  const textColor = palette.isDark ? 'rgba(203, 213, 225, 0.66)' : 'rgba(71, 85, 105, 0.72)';
  const arrowColor = palette.isDark ? 'rgba(148, 163, 184, 0.52)' : 'rgba(100, 116, 139, 0.56)';
  const hoverText = palette.isDark ? 'rgba(241, 245, 249, 0.94)' : 'rgba(15, 23, 42, 0.90)';
  const hoverBg = palette.isDark ? 'rgba(255, 255, 255, 0.065)' : 'rgba(15, 23, 42, 0.048)';
  const sepColor = palette.isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(100, 116, 139, 0.16)';
  const okDot = palette.isDark ? '#34d399' : '#059669';
  const warnDot = palette.isDark ? '#fbbf24' : '#d97706';
  const neutralDot = palette.isDark ? 'rgba(148, 163, 184, 0.48)' : 'rgba(100, 116, 139, 0.48)';
  const subBg = palette.isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.045)';
  const subColor = palette.isDark ? 'rgba(203, 213, 225, 0.74)' : 'rgba(71, 85, 105, 0.78)';
  const reduced = motionLevel === 'off';

  return `
    [${TURN_STATS_ROW_WRAP_ATTR}="1"] {
      width: 100% !important;
      max-width: 100% !important;
      box-sizing: border-box !important;
    }
    [${TURN_STATS_ROW_ATTR}="1"] {
      display: flex !important;
      flex-direction: row !important;
      flex-wrap: nowrap !important;
      align-items: center !important;
      width: 100% !important;
      max-width: 100% !important;
      box-sizing: border-box !important;
    }
    [${TURN_STATS_BADGE_ATTR}] {
      margin-left: auto !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 7px;
      height: 24px;
      padding: 0 7px;
      border-radius: 6px;
      background-color: transparent;
      border: none;
      box-shadow: none;
      transform: translateY(var(--ap-ts-oy, 0px));
      font-size: 11.5px;
      line-height: 1;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.005em;
      color: ${textColor};
      cursor: default;
      user-select: none;
      white-space: nowrap;
      flex-shrink: 0;
      max-width: 68%;
      overflow: hidden;
      box-sizing: border-box;
      ${reduced ? '' : 'transition: background-color 150ms cubic-bezier(0.22, 1, 0.36, 1), color 150ms ease, box-shadow 150ms ease;'}
    }
    [${TURN_STATS_BADGE_ATTR}]:hover,
    [${TURN_STATS_BADGE_ATTR}][data-open="1"] {
      color: ${hoverText};
      background-color: ${hoverBg};
      outline: none;
    }
    [${TURN_STATS_BADGE_ATTR}]:focus-visible {
      color: ${hoverText};
      background-color: ${hoverBg};
      box-shadow: 0 0 0 2px ${palette.accentSoft};
      outline: none;
    }
    [${TURN_STATS_BADGE_ATTR}] .ap-ts-seg {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
    }
    [${TURN_STATS_BADGE_ATTR}] .ap-ts-ico {
      width: 11.5px;
      height: 11.5px;
      opacity: 0.62;
      flex-shrink: 0;
      pointer-events: none;
    }
    [${TURN_STATS_BADGE_ATTR}] .ap-ts-sep {
      width: 1px;
      height: 9px;
      background-color: ${sepColor};
      flex-shrink: 0;
      pointer-events: none;
    }
    [${TURN_STATS_BADGE_ATTR}] .ap-ts-io {
      display: inline-flex;
      align-items: center;
      gap: 7px;
    }
    [${TURN_STATS_BADGE_ATTR}] .ap-ts-metric {
      display: inline-flex;
      align-items: baseline;
      gap: 2px;
    }
    [${TURN_STATS_BADGE_ATTR}] .ap-ts-arrow {
      font-size: 10px;
      color: ${arrowColor};
      pointer-events: none;
    }
    [${TURN_STATS_BADGE_ATTR}] .ap-ts-ind {
      width: 5.5px;
      height: 5.5px;
      border-radius: 999px;
      background-color: ${neutralDot};
      flex-shrink: 0;
      pointer-events: none;
    }
    [${TURN_STATS_BADGE_ATTR}] .ap-ts-ind[data-tone="ok"] {
      background-color: ${okDot};
    }
    [${TURN_STATS_BADGE_ATTR}] .ap-ts-ind[data-tone="warn"] {
      background-color: ${warnDot};
    }
    [${TURN_STATS_BADGE_ATTR}] .ap-ts-sub {
      padding: 1px 5px;
      border-radius: 4px;
      background-color: ${subBg};
      color: ${subColor};
      font-size: 10px;
      line-height: 1.3;
    }
    @media (prefers-reduced-motion: reduce) {
      [${TURN_STATS_BADGE_ATTR}] {
        transition: none !important;
      }
    }
  `;
}

/** 构造 Shadow DOM 悬停完整明细卡片样式（100% 实底不透明、同心圆角、光学顶高光） */
export function buildTurnStatsTooltipShadowCss(
  palette: Layer2SurfacePalette,
  motionLevel: PrismMotionLevel
): string {
  const bg = opaqueColor(palette.panelBg, palette.isDark ? '#14171f' : '#ffffff');
  const cardBg = opaqueColor(palette.surfaceRaised, palette.isDark ? '#1c202a' : '#f5f6f8');
  const wellBg = opaqueColor(palette.surfaceWell, palette.isDark ? '#10131a' : '#eceef2');
  const topHighlight = palette.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.88)';
  const reduced = motionLevel === 'off';

  return `
    :host {
      all: initial;
      position: fixed;
      inset: 0;
      z-index: 2147483000;
      pointer-events: none;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    }
    .ts-card {
      position: fixed;
      width: 326px;
      max-width: calc(100vw - 24px);
      background: ${bg};
      color: ${palette.text};
      border: 1px solid ${palette.borderStrong};
      border-radius: 12px;
      padding: 12px;
      box-sizing: border-box;
      box-shadow: inset 0 1px 0 ${topHighlight}, ${palette.shadow};
      font-variant-numeric: tabular-nums;
      pointer-events: none;
      visibility: hidden;
      opacity: 0;
      transform: ${reduced ? 'none' : 'translateY(4px) scale(0.985)'};
      ${reduced ? 'transition: opacity 110ms ease, visibility 0ms linear 110ms;' : 'transition: opacity 160ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0ms linear 180ms;'}
    }
    .ts-card[data-visible="1"] {
      pointer-events: auto;
      visibility: visible;
      opacity: 1;
      transform: none;
      ${reduced ? 'transition: opacity 110ms ease, visibility 0ms linear 0ms;' : 'transition: opacity 160ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0ms linear 0ms;'}
    }
    .ts-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }
    .ts-head-left {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .ts-title {
      font-size: 12.5px;
      font-weight: 600;
      color: ${palette.text};
      white-space: nowrap;
    }
    .ts-model {
      font-size: 10.5px;
      font-weight: 500;
      color: ${palette.accent};
      background: ${palette.accentSoft};
      border-radius: 999px;
      padding: 1px 7px;
      max-width: 146px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ts-cost {
      font-size: 11px;
      font-weight: 600;
      color: ${palette.muted};
      white-space: nowrap;
      flex-shrink: 0;
    }
    .ts-kpi-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 10px;
    }
    .ts-kpi {
      background: ${cardBg};
      border: 1px solid ${palette.border};
      border-radius: 8px;
      padding: 8px 9px;
      min-width: 0;
    }
    .ts-kpi-label {
      font-size: 10.5px;
      color: ${palette.muted};
      margin-bottom: 2px;
    }
    .ts-kpi-val {
      font-size: 16px;
      font-weight: 700;
      line-height: 1.25;
      color: ${palette.text};
      letter-spacing: -0.02em;
    }
    .ts-kpi-sub {
      font-size: 10.5px;
      color: ${palette.muted};
      margin-top: 3px;
      line-height: 1.35;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ts-bar {
      display: flex;
      height: 4px;
      border-radius: 999px;
      overflow: hidden;
      background: ${wellBg};
      margin-bottom: 9px;
      gap: 1px;
    }
    .ts-bar-cache { background: ${palette.ok}; }
    .ts-bar-input { background: ${palette.accent}; }
    .ts-bar-out { background: ${palette.warn}; }
    .ts-rows {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 8px 9px;
      border-radius: 8px;
      background: ${cardBg};
      border: 1px solid ${palette.border};
    }
    .ts-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11px;
      line-height: 1.4;
    }
    .ts-row-k {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      color: ${palette.muted};
    }
    .ts-swatch {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      flex-shrink: 0;
    }
    .ts-row-v {
      font-weight: 600;
      color: ${palette.text};
      white-space: nowrap;
    }
    .ts-row-v-dim {
      font-weight: 400;
      color: ${palette.muted};
      margin-left: 4px;
      font-size: 10.5px;
    }
    .ts-sub-box {
      margin-top: 8px;
      padding: 8px 9px;
      border-radius: 8px;
      background: ${cardBg};
      border: 1px solid ${palette.border};
    }
    .ts-sub-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 600;
      color: ${palette.text};
      margin-bottom: 5px;
    }
    .ts-sub-split {
      font-size: 10.5px;
      color: ${palette.muted};
      margin-bottom: 5px;
    }
    .ts-sub-list {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .ts-sub-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10.5px;
      color: ${palette.muted};
    }
    .ts-sub-role {
      color: ${palette.text};
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 175px;
    }
    .ts-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 8px;
      padding-top: 6px;
      border-top: 1px solid ${palette.border};
      font-size: 10.5px;
      color: ${palette.muted};
    }
    .ts-status-pill {
      padding: 0 5px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
    }
    .ts-status-err { color: ${palette.danger}; background: ${wellBg}; }
    .ts-status-warn { color: ${palette.warn}; background: ${wellBg}; }
    @media (prefers-reduced-motion: reduce) {
      .ts-card {
        transform: none !important;
        transition: opacity 100ms ease !important;
      }
    }
  `;
}

/** 渲染悬停完整明细卡片 HTML（全部文本严格转义） */
export function renderTurnStatsTooltipHtml(
  turn: ConversationTurnSummary,
  locale?: string | null
): string {
  const totalTok = Math.max(1, turn.totalTokens);
  const cachePctBar = Math.min(100, (turn.cacheReadTokens / totalTok) * 100);
  const inputPctBar = Math.min(100 - cachePctBar, (turn.inputTokens / totalTok) * 100);
  const outPctBar = Math.max(0, 100 - cachePctBar - inputPctBar);

  const modelDurStr = formatTurnDuration(turn.modelDurationMs);
  const toolDurStr = formatTurnDuration(turn.toolAndWaitMs);
  const durSubParts: string[] = [];
  if (turn.modelDurationMs !== null) {
    durSubParts.push(cdpT('模型 {v}', 'Model {v}', { v: modelDurStr }, locale));
  }
  if (turn.toolAndWaitMs !== null && turn.toolAndWaitMs > 0) {
    durSubParts.push(cdpT('工具/等待 {v}', 'Tools/wait {v}', { v: toolDurStr }, locale));
  }
  const speedSubParts: string[] = [];
  if (turn.avgTtftMs !== null && turn.avgTtftMs > 0) {
    speedSubParts.push(`TTFT ${formatTurnDuration(turn.avgTtftMs)}`);
  }
  if (turn.streamingTps !== null && turn.streamingTps > 0) {
    speedSubParts.push(`${turn.streamingTps} tok/s`);
  }

  const thinkingNote =
    turn.thinkingTokens > 0
      ? cdpT('含思考 {v}', 'incl. {v} think', { v: formatCompactTokens(turn.thinkingTokens) }, locale)
      : '';

  const subagentSection =
    turn.subagentCount > 0
      ? (() => {
          const items = turn.subagents ?? [];
          const shown = items.slice(0, 4);
          const extra = Math.max(0, items.length - shown.length);
          return `<div class="ts-sub-box">
            <div class="ts-sub-head">
              <span>${esc(cdpT('本轮子代理已合并（{n} 个）', 'Merged subagents ({n})', { n: turn.subagentCount }, locale))}</span>
              <span>${esc(formatCompactTokens(turn.subagentTotalTokens))} tok</span>
            </div>
            <div class="ts-sub-split">${esc(
              cdpT(
                '主对话 {main}（{mg} 次） + 子代理 {sub}（{sg} 次）',
                'Main {main} ({mg} req) + Subagents {sub} ({sg} req)',
                {
                  main: formatCompactTokens(turn.mainTotalTokens),
                  mg: turn.mainGenerationCount,
                  sub: formatCompactTokens(turn.subagentTotalTokens),
                  sg: turn.subagentGenerationCount
                },
                locale
              )
            )}</div>
            ${
              shown.length > 0
                ? `<div class="ts-sub-list">${shown
                    .map(
                      (s) =>
                        `<div class="ts-sub-item"><span class="ts-sub-role" title="${esc(s.role)}">${esc(s.role)}</span><span>${esc(formatCompactTokens(s.totalTokens))} · ${esc(shortModelName(s.modelName))}</span></div>`
                    )
                    .join('')}${
                    extra > 0
                      ? `<div class="ts-sub-item"><span>${esc(cdpT('+{n} 个其余子代理', '+{n} more subagents', { n: extra }, locale))}</span><span></span></div>`
                      : ''
                  }</div>`
                : ''
            }
          </div>`;
        })()
      : '';

  const statusTag =
    turn.status === 'error'
      ? `<span class="ts-status-pill ts-status-err">${esc(cdpT('含异常', 'Error', undefined, locale))}</span>`
      : turn.status === 'canceled'
        ? `<span class="ts-status-pill ts-status-warn">${esc(cdpT('已中止', 'Canceled', undefined, locale))}</span>`
        : turn.inherited
          ? `<span class="ts-status-pill">${esc(cdpT('继承自父分支', 'Inherited', undefined, locale))}</span>`
          : '';

  const timeRange =
    turn.startedAtMs && turn.completedAtMs
      ? `${formatClock(turn.startedAtMs)} – ${formatClock(turn.completedAtMs)}`
      : formatClock(turn.completedAtMs ?? turn.startedAtMs);

  return `
    <div class="ts-head">
      <div class="ts-head-left">
        <span class="ts-title">${esc(cdpT('第 {n} 轮对话统计', 'Turn #{n} Summary', { n: turn.turnIndex }, locale))}</span>
        <span class="ts-model" title="${esc(turn.models.join(' / ') || turn.modelName)}">${esc(shortModelName(turn.modelName))}</span>
      </div>
      <span class="ts-cost">${esc(formatCostUsd(turn.estimatedCostUsd))}</span>
    </div>
    <div class="ts-kpi-grid">
      <div class="ts-kpi">
        <div class="ts-kpi-label">${esc(cdpT('端到端总耗时', 'End-to-End Duration', undefined, locale))}</div>
        <div class="ts-kpi-val">${esc(formatTurnDuration(turn.wallDurationMs))}</div>
        <div class="ts-kpi-sub" title="${esc(durSubParts.join(' · '))}">${esc(
          durSubParts.join(' · ') || cdpT('{n} 次模型调用', '{n} model calls', { n: turn.generationCount }, locale)
        )}</div>
      </div>
      <div class="ts-kpi">
        <div class="ts-kpi-label">${esc(cdpT('总 Token 消耗', 'Total Tokens', undefined, locale))}</div>
        <div class="ts-kpi-val">${esc(formatCompactTokens(turn.totalTokens))}</div>
        <div class="ts-kpi-sub">${esc(
          cdpT('缓存命中 {pct}% · {n} 次调用', '{pct}% cache · {n} calls', {
            pct: turn.cacheHitRate.toFixed(1),
            n: turn.generationCount
          }, locale)
        )}</div>
      </div>
    </div>
    <div class="ts-bar" aria-hidden="true">
      ${cachePctBar > 0 ? `<div class="ts-bar-cache" style="width:${cachePctBar.toFixed(2)}%"></div>` : ''}
      ${inputPctBar > 0 ? `<div class="ts-bar-input" style="width:${inputPctBar.toFixed(2)}%"></div>` : ''}
      ${outPctBar > 0 ? `<div class="ts-bar-out" style="width:${outPctBar.toFixed(2)}%"></div>` : ''}
    </div>
    <div class="ts-rows">
      <div class="ts-row">
        <span class="ts-row-k"><span class="ts-swatch ts-bar-cache"></span>${esc(cdpT('缓存读取', 'Cache Read', undefined, locale))}</span>
        <span class="ts-row-v">${esc(formatExactTokens(turn.cacheReadTokens))}</span>
      </div>
      <div class="ts-row">
        <span class="ts-row-k"><span class="ts-swatch ts-bar-input"></span>${esc(cdpT('新输入（未缓存）', 'Uncached Input', undefined, locale))}</span>
        <span class="ts-row-v">${esc(formatExactTokens(turn.inputTokens))}<span class="ts-row-v-dim">${esc(
          cdpT('总输入 {v}', 'total {v}', { v: formatCompactTokens(turn.totalInputTokens) }, locale)
        )}</span></span>
      </div>
      <div class="ts-row">
        <span class="ts-row-k"><span class="ts-swatch ts-bar-out"></span>${esc(cdpT('模型输出', 'Output Tokens', undefined, locale))}</span>
        <span class="ts-row-v">${esc(formatExactTokens(turn.outputTokens))}${
          thinkingNote ? `<span class="ts-row-v-dim">(${esc(thinkingNote)})</span>` : ''
        }</span>
      </div>
      ${
        speedSubParts.length > 0
          ? `<div class="ts-row">
              <span class="ts-row-k">${esc(cdpT('首字与吐字速率', 'Latency & Speed', undefined, locale))}</span>
              <span class="ts-row-v">${esc(speedSubParts.join(' · '))}</span>
            </div>`
          : ''
      }
    </div>
    ${subagentSection}
    <div class="ts-foot">
      <span>${esc(timeRange)}</span>
      <span>${statusTag || esc(cdpT('{n} 次请求', '{n} reqs', { n: turn.generationCount }, locale))}</span>
    </div>
  `;
}

/**
 * 回复底栏单轮耗时与 Token 统计控制器：
 * 订阅 PrismDomBus 与遥测更新，低频去抖同步各轮操作栏微标，并提供可中断、键盘可达的悬停明细浮层。
 */
export class TurnStatsBadgeController {
  private enabled: boolean;
  private isDarkGetter: () => boolean;
  private themeMode: PrismThemeMode;
  private accentPreset?: PrismAccentPreset;
  private motionLevel: PrismMotionLevel;
  private readonly domBus: PrismDomBus | null;

  private activeConversationId = '';
  private turnSummaries: ConversationTurnSummary[] = [];
  private disposed = false;
  private syncGen = 0;

  private styleEl: HTMLStyleElement | null = null;
  private tooltipHost: HTMLDivElement | null = null;
  private tooltipShadow: ShadowRoot | null = null;
  private tooltipStyleEl: HTMLStyleElement | null = null;
  private tooltipCardEl: HTMLDivElement | null = null;

  private readonly hoverIntent: HoverIntentController;
  private readonly badgeTurnMap = new WeakMap<HTMLElement, ConversationTurnSummary>();
  private readonly mountedBadges = new Set<HTMLElement>();
  private openAnchor: HTMLElement | null = null;
  private openPinned = false;
  private closeTimer: ReturnType<typeof setTimeout> | null = null;
  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private alignRafId: number | null = null;
  private resizeAlignTimer: ReturnType<typeof setTimeout> | null = null;
  private unsubDomBus: (() => void) | null = null;
  private readonly cleanups: Array<() => void> = [];

  constructor(options: TurnStatsBadgeOptions) {
    this.enabled = options.enabled;
    this.isDarkGetter = typeof options.isDark === 'function' ? options.isDark : () => Boolean(options.isDark);
    this.themeMode = options.themeMode;
    this.accentPreset = options.accentPreset;
    this.motionLevel = options.motionLevel ?? 'full';
    this.domBus = options.domBus ?? null;
    this.hoverIntent = new HoverIntentController({ enterDelayMs: 140, leaveDelayMs: 180 });

    if (this.enabled) {
      this.attach();
    }
  }

  private resolvePalette(): Layer2SurfacePalette {
    return resolveLayer2SurfacePalette(this.themeMode, this.isDarkGetter(), this.accentPreset);
  }

  private detachListeners(): void {
    this.unsubDomBus?.();
    this.unsubDomBus = null;
    while (this.cleanups.length > 0) {
      try {
        this.cleanups.pop()?.();
      } catch { /* ignore */ }
    }
  }

  private removeTooltipHost(): void {
    this.tooltipHost?.remove();
    this.tooltipHost = null;
    this.tooltipShadow = null;
    this.tooltipStyleEl = null;
    this.tooltipCardEl = null;
  }

  private attach(): void {
    if (this.disposed || typeof document === 'undefined') return;
    this.detachListeners();
    this.syncStyles();
    if (this.domBus && !this.unsubDomBus) {
      this.unsubDomBus = this.domBus.subscribe((records) => {
        if (!this.enabled || this.disposed || this.turnSummaries.length === 0) return;
        for (let i = 0; i < records.length; i++) {
          const t = records[i].target as Element | null;
          if (t && t.nodeType === 1) {
            if (t.id?.startsWith('agy-prism-') || t.hasAttribute?.(TURN_STATS_BADGE_ATTR)) continue;
            const added = records[i].addedNodes ?? [];
            const removed = records[i].removedNodes ?? [];
            if (
              (added.length > 0 || removed.length > 0) &&
              Array.from(added).every((n) => n instanceof Element && n.hasAttribute(TURN_STATS_BADGE_ATTR)) &&
              Array.from(removed).every((n) => n instanceof Element && n.hasAttribute(TURN_STATS_BADGE_ATTR))
            ) {
              continue;
            }
          }
          this.scheduleSync(180);
          return;
        }
      });
    }

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && this.openAnchor) {
        this.hideTooltip(true);
      }
    };
    const onPointerDown = (ev: PointerEvent) => {
      if (!this.openAnchor) return;
      const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [];
      if (path.includes(this.openAnchor) || (this.tooltipHost && path.includes(this.tooltipHost))) {
        return;
      }
      this.hideTooltip(true);
    };
    const onScrollOrResize = () => {
      if (!this.openAnchor) return;
      if (!this.openAnchor.isConnected) {
        this.hideTooltip(true);
        return;
      }
      const rect = this.openAnchor.getBoundingClientRect();
      const vw = typeof window !== 'undefined' ? window.innerWidth : 0;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 0;
      if (
        (rect.width === 0 && rect.height === 0) ||
        (vh > 0 && (rect.bottom < 0 || rect.top > vh)) ||
        (vw > 0 && (rect.right < 0 || rect.left > vw))
      ) {
        this.hideTooltip(true);
        return;
      }
      this.positionTooltip(this.openAnchor);
    };

    const onResizeAlign = () => {
      if (!this.enabled || this.disposed || this.mountedBadges.size === 0) return;
      if (this.resizeAlignTimer !== null) clearTimeout(this.resizeAlignTimer);
      this.resizeAlignTimer = setTimeout(() => {
        this.resizeAlignTimer = null;
        this.scheduleVerticalAlign();
      }, 120);
    };

    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onResizeAlign, { passive: true });
    this.cleanups.push(
      () => document.removeEventListener('keydown', onKeyDown, true),
      () => document.removeEventListener('pointerdown', onPointerDown, true),
      () => window.removeEventListener('scroll', onScrollOrResize, true),
      () => window.removeEventListener('resize', onScrollOrResize),
      () => window.removeEventListener('resize', onResizeAlign)
    );
    const fontsReady = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts?.ready;
    if (fontsReady && typeof fontsReady.then === 'function') {
      fontsReady.then(() => {
        if (!this.disposed && this.enabled && this.mountedBadges.size > 0) {
          this.scheduleVerticalAlign();
        }
      }).catch(() => { /* ignore */ });
    }
  }

  private syncStyles(): void {
    if (typeof document === 'undefined' || !document.head) return;
    const palette = this.resolvePalette();
    if (!this.styleEl || !this.styleEl.isConnected) {
      const existing = document.getElementById(TURN_STATS_STYLE_ID) as HTMLStyleElement | null;
      this.styleEl = existing ?? document.createElement('style');
      this.styleEl.id = TURN_STATS_STYLE_ID;
      if (!this.styleEl.isConnected) document.head.appendChild(this.styleEl);
    }
    this.styleEl.textContent = buildTurnStatsBadgeHostCss(palette, this.motionLevel);
    if (this.tooltipStyleEl) {
      this.tooltipStyleEl.textContent = buildTurnStatsTooltipShadowCss(palette, this.motionLevel);
    }
  }

  private ensureTooltipHost(): void {
    if (this.tooltipHost?.isConnected && this.tooltipCardEl) return;
    if (typeof document === 'undefined' || !document.body) return;
    document.getElementById(TURN_STATS_TOOLTIP_HOST_ID)?.remove();
    const host = document.createElement('div');
    host.id = TURN_STATS_TOOLTIP_HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = buildTurnStatsTooltipShadowCss(this.resolvePalette(), this.motionLevel);
    const card = document.createElement('div');
    card.className = 'ts-card';
    card.setAttribute('role', 'tooltip');
    card.setAttribute('aria-hidden', 'true');
    card.addEventListener('mouseenter', () => {
      this.hoverIntent.cancel();
      this.cancelScheduledClose();
    });
    card.addEventListener('mouseleave', () => {
      if (!this.openPinned) {
        this.hoverIntent.leave(() => {
          if (!this.openPinned) this.hideTooltip(false);
        });
      }
    });
    shadow.appendChild(style);
    shadow.appendChild(card);
    document.body.appendChild(host);
    this.tooltipHost = host;
    this.tooltipShadow = shadow;
    this.tooltipStyleEl = style;
    this.tooltipCardEl = card;
  }

  private cancelScheduledClose(): void {
    if (this.closeTimer !== null) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  private scheduleClose(delayMs = 180): void {
    this.cancelScheduledClose();
    this.closeTimer = setTimeout(() => {
      this.closeTimer = null;
      if (!this.openPinned) this.hideTooltip(false);
    }, delayMs);
  }

  private showTooltip(anchor: HTMLElement, turn: ConversationTurnSummary, pinned = false): void {
    if (this.disposed || !this.enabled || !anchor.isConnected) return;
    this.cancelScheduledClose();
    this.ensureTooltipHost();
    if (!this.tooltipCardEl) return;

    if (this.openAnchor && this.openAnchor !== anchor) {
      this.openAnchor.removeAttribute('data-open');
      this.openAnchor.setAttribute('aria-expanded', 'false');
    }
    this.openAnchor = anchor;
    this.openPinned = pinned;
    this.hoverIntent.activate(`turn-${turn.turnIndex}`);
    anchor.setAttribute('data-open', '1');
    anchor.setAttribute('aria-expanded', 'true');

    this.tooltipCardEl.innerHTML = renderTurnStatsTooltipHtml(turn);
    this.positionTooltip(anchor);
    this.tooltipCardEl.setAttribute('aria-hidden', 'false');
    this.tooltipCardEl.setAttribute('data-visible', '1');
  }

  private positionTooltip(anchor: HTMLElement): void {
    if (!this.tooltipCardEl || typeof window === 'undefined') return;
    const rect = anchor.getBoundingClientRect();
    const cardW = Math.min(326, window.innerWidth - 24);
    const estH = this.tooltipCardEl.offsetHeight || 240;
    const gap = 8;

    // 微标靠最右侧排列，悬停明细卡片默认与胶囊右边缘严丝合缝对齐
    let left = rect.right - cardW;
    if (left + cardW > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - cardW - 12);
    }
    if (left < 12) left = 12;

    let top = rect.top - estH - gap;
    if (top < 12) {
      top = Math.min(window.innerHeight - estH - 12, rect.bottom + gap);
    }
    if (top < 12) top = 12;

    this.tooltipCardEl.style.left = `${Math.round(left)}px`;
    this.tooltipCardEl.style.top = `${Math.round(top)}px`;
  }

  public hideTooltip(clearPin = true): void {
    this.cancelScheduledClose();
    this.hoverIntent.activate('__closed__');
    if (clearPin) this.openPinned = false;
    if (this.openAnchor) {
      this.openAnchor.removeAttribute('data-open');
      this.openAnchor.setAttribute('aria-expanded', 'false');
      this.openAnchor = null;
    }
    if (this.tooltipCardEl) {
      this.tooltipCardEl.removeAttribute('data-visible');
      this.tooltipCardEl.setAttribute('aria-hidden', 'true');
    }
  }

  private buildBadgeElement(turn: ConversationTurnSummary): HTMLSpanElement {
    const badge = document.createElement('span');
    badge.setAttribute(TURN_STATS_BADGE_ATTR, '1');
    badge.setAttribute('role', 'button');
    badge.setAttribute('tabindex', '0');
    badge.setAttribute('aria-expanded', 'false');

    badge.addEventListener('mouseenter', () => {
      this.cancelScheduledClose();
      const latestTurn = this.badgeTurnMap.get(badge);
      if (!latestTurn) return;
      this.hoverIntent.enter(`turn-${latestTurn.turnIndex}`, () => {
        const cur = this.badgeTurnMap.get(badge);
        if (cur && badge.isConnected) this.showTooltip(badge, cur, false);
      });
    });
    badge.addEventListener('mouseleave', () => {
      if (!this.openPinned) {
        this.hoverIntent.leave(() => {
          if (!this.openPinned) this.hideTooltip(false);
        });
      }
    });
    badge.addEventListener('focus', () => {
      const latestTurn = this.badgeTurnMap.get(badge);
      if (latestTurn) this.showTooltip(badge, latestTurn, false);
    });
    badge.addEventListener('blur', () => {
      if (!this.openPinned) this.scheduleClose(140);
    });
    badge.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const latestTurn = this.badgeTurnMap.get(badge);
      if (!latestTurn) return;
      if (this.openAnchor === badge && this.openPinned) {
        this.hideTooltip(true);
      } else {
        this.showTooltip(badge, latestTurn, true);
      }
    });
    badge.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        ev.stopPropagation();
        const latestTurn = this.badgeTurnMap.get(badge);
        if (!latestTurn) return;
        if (this.openAnchor === badge && this.openPinned) {
          this.hideTooltip(true);
        } else {
          this.showTooltip(badge, latestTurn, true);
        }
      }
    });

    this.updateBadgeElement(badge, turn);
    return badge;
  }

  private updateBadgeElement(badge: HTMLElement, turn: ConversationTurnSummary): void {
    this.badgeTurnMap.set(badge, turn);
    const parts = formatTurnInlineBadgeParts(turn);
    if (badge.getAttribute('data-sig') === parts.signature) return;

    badge.setAttribute('data-sig', parts.signature);
    badge.setAttribute('data-turn-idx', String(turn.turnIndex));
    badge.setAttribute('aria-label', parts.ariaLabel);

    badge.textContent = '';

    const appendSep = () => {
      const sep = document.createElement('span');
      sep.className = 'ap-ts-sep';
      sep.setAttribute('aria-hidden', 'true');
      badge.appendChild(sep);
    };

    // 1. 耗时段（精致 11px 线框时钟 + 端到端耗时）
    const durSeg = document.createElement('span');
    durSeg.className = 'ap-ts-seg ap-ts-dur';
    if (typeof document.createElementNS === 'function') {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('class', 'ap-ts-ico');
      svg.setAttribute('viewBox', '0 0 16 16');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '1.6');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      const circle = document.createElementNS(ns, 'circle');
      circle.setAttribute('cx', '8');
      circle.setAttribute('cy', '8');
      circle.setAttribute('r', '6');
      const hand = document.createElementNS(ns, 'path');
      hand.setAttribute('d', 'M8 4.8V8.2L10.3 9.6');
      svg.appendChild(circle);
      svg.appendChild(hand);
      durSeg.appendChild(svg);
    }
    const durVal = document.createElement('span');
    durVal.textContent = parts.durationText;
    durSeg.appendChild(durVal);
    badge.appendChild(durSeg);

    // 2. 输入/输出分项段（清晰留白间距，箭头弱化突出数字）
    appendSep();
    const ioSeg = document.createElement('span');
    ioSeg.className = 'ap-ts-io';
    const makeIoMetric = (arrow: string, compactVal: string) => {
      const wrap = document.createElement('span');
      wrap.className = 'ap-ts-metric';
      const a = document.createElement('span');
      a.className = 'ap-ts-arrow';
      a.textContent = arrow;
      const v = document.createElement('span');
      v.textContent = compactVal;
      wrap.appendChild(a);
      wrap.appendChild(v);
      return wrap;
    };
    ioSeg.appendChild(makeIoMetric('↑', formatCompactTokens(turn.totalInputTokens)));
    ioSeg.appendChild(makeIoMetric('↓', formatCompactTokens(turn.outputTokens)));
    badge.appendChild(ioSeg);

    // 3. 缓存命中段（柔和语义微圆点 + 温和中性字色）
    if (parts.cacheText) {
      appendSep();
      const cacheSeg = document.createElement('span');
      cacheSeg.className = 'ap-ts-seg ap-ts-cache';
      const dot = document.createElement('span');
      dot.className = 'ap-ts-ind';
      dot.setAttribute('data-tone', parts.cacheTone);
      dot.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.textContent = parts.cacheText;
      cacheSeg.appendChild(dot);
      cacheSeg.appendChild(label);
      badge.appendChild(cacheSeg);
    }

    // 4. 若合并了子代理，追加柔和次级微标
    if (parts.subagentText) {
      const sub = document.createElement('span');
      sub.className = 'ap-ts-sub';
      sub.textContent = parts.subagentText;
      badge.appendChild(sub);
    }

    // 若悬停浮层当前正打开在该徽章上，原地同步最新数据
    if (this.openAnchor === badge && this.tooltipCardEl?.getAttribute('data-visible') === '1') {
      this.tooltipCardEl.innerHTML = renderTurnStatsTooltipHtml(turn);
      this.positionTooltip(badge);
    }
  }

  /** 更新当前会话轮次汇总数据并按需刷新底栏微标 */
  public updateData(
    conversationId: string | null | undefined,
    turnSummaries: readonly ConversationTurnSummary[] | null | undefined
  ): void {
    if (this.disposed) return;
    const nextCid = (conversationId || '').trim();
    const nextList = Array.isArray(turnSummaries) ? [...turnSummaries] : [];
    const switchedConv = nextCid !== this.activeConversationId;
    this.activeConversationId = nextCid;
    this.turnSummaries = nextList;
    this.syncGen += 1;

    if (switchedConv) {
      this.hideTooltip(true);
      this.clearMountedBadges();
    }
    if (!this.enabled || nextList.length === 0) {
      this.clearMountedBadges();
      return;
    }
    this.syncNow();
  }

  /** 响应热切主题 / 强调色 / 动效等级变更 */
  public updateOptions(patch: {
    enabled?: boolean;
    isDark?: boolean | (() => boolean);
    themeMode?: PrismThemeMode;
    accentPreset?: PrismAccentPreset;
    motionLevel?: PrismMotionLevel;
  }): void {
    if (this.disposed) return;
    if (patch.isDark !== undefined) {
      this.isDarkGetter = typeof patch.isDark === 'function' ? patch.isDark : () => Boolean(patch.isDark);
    }
    if (patch.themeMode !== undefined) this.themeMode = patch.themeMode;
    if (patch.accentPreset !== undefined) this.accentPreset = patch.accentPreset;
    if (patch.motionLevel !== undefined) this.motionLevel = patch.motionLevel;
    if (patch.enabled !== undefined && patch.enabled !== this.enabled) {
      this.enabled = patch.enabled;
      if (!this.enabled) {
        this.syncGen += 1;
        if (this.syncTimer !== null) {
          clearTimeout(this.syncTimer);
          this.syncTimer = null;
        }
        this.cancelVerticalAlign();
        this.hideTooltip(true);
        this.detachListeners();
        this.clearMountedBadges();
        this.removeTooltipHost();
        this.styleEl?.remove();
        this.styleEl = null;
        return;
      }
      this.attach();
    }
    if (this.enabled) {
      this.syncStyles();
      this.syncNow();
    }
  }

  /** 热切界面语言后刷新全部已挂载微标与已打开浮层文案 */
  public refreshLocale(): void {
    if (!this.enabled || this.disposed) return;
    for (const badge of this.mountedBadges) {
      if (!badge.isConnected) continue;
      badge.removeAttribute('data-sig');
      const turn = this.badgeTurnMap.get(badge);
      if (turn) this.updateBadgeElement(badge, turn);
    }
  }

  public scheduleSync(delayMs = 160): void {
    if (!this.enabled || this.disposed || this.syncTimer !== null) return;
    this.syncTimer = setTimeout(() => {
      this.syncTimer = null;
      this.syncNow();
    }, delayMs);
  }

  /** 立即扫描并同步全部回复操作栏微标（使用 Read-then-Write 降低回流） */
  public syncNow(): void {
    if (!this.enabled || this.disposed || typeof document === 'undefined') return;
    if (this.turnSummaries.length === 0) {
      this.clearMountedBadges();
      return;
    }

    const expectedGen = this.syncGen;
    const expectedCid = this.activeConversationId;
    const snapshotSummaries = this.turnSummaries;

    const runSync = () => {
      if (!this.enabled || this.disposed || expectedGen !== this.syncGen || expectedCid !== this.activeConversationId) return;
      const actionRows = discoverResponseActionRows(document);
      const userMessages = Array.from(
        document.querySelectorAll<HTMLElement>('[data-testid="user-message"]')
      );
      const hasLoadOlder = detectLoadOlderBanner(document);
      const aligned = alignActionRowsToTurns({
        actionRows,
        userMessages,
        turnSummaries: snapshotSummaries,
        hasLoadOlderBanner: hasLoadOlder
      });

      const applyWrites = () => {
        if (!this.enabled || this.disposed || expectedGen !== this.syncGen || expectedCid !== this.activeConversationId) return;
        const keepRows = new Set<HTMLElement>(aligned.map((e) => e.row));

        // 清理已不再匹配、过时或从 DOM 脱落的旧微标与行标记
        for (const badge of Array.from(this.mountedBadges)) {
          const parent = badge.parentElement;
          if (!badge.isConnected || !parent || !keepRows.has(parent)) {
            if (this.openAnchor === badge) this.hideTooltip(true);
            if (parent && !keepRows.has(parent)) {
              this.unmarkRowLayout(parent);
            }
            badge.remove();
            this.mountedBadges.delete(badge);
          }
        }

        for (const { row, turn } of aligned) {
          this.markRowLayout(row);
          let badge = row.querySelector<HTMLElement>(`:scope > [${TURN_STATS_BADGE_ATTR}]`);
          if (!badge) {
            badge = this.buildBadgeElement(turn);
            row.appendChild(badge);
          } else {
            this.updateBadgeElement(badge, turn);
          }
          this.mountedBadges.add(badge);
        }
        this.scheduleVerticalAlign();
      };

      if (this.domBus) {
        this.domBus.scheduleWrite(applyWrites);
      } else {
        applyWrites();
      }
    };

    if (this.domBus) {
      this.domBus.scheduleRead(runSync);
    } else {
      runSync();
    }
  }

  private markRowLayout(row: HTMLElement): void {
    row.setAttribute(TURN_STATS_ROW_ATTR, '1');
    // 若直接父容器仅包着当前这一条操作栏且宽度未撑满，辅助释放其最大宽度以保证微标贴到最右侧
    const wrap = row.parentElement;
    if (!wrap || isExcludedNode(wrap)) return;
    const tag = (wrap.tagName || '').toUpperCase();
    if (tag === 'BODY' || tag === 'HTML' || tag === 'MAIN' || tag === 'ARTICLE' || tag === 'SECTION') return;
    const tid = wrap.getAttribute?.('data-testid') || '';
    if (tid === 'agent-response' || tid === 'conversation-view' || tid === 'autoscroll-viewport') return;
    const siblings = Array.from(wrap.children ?? []).filter((c) => c.nodeType === 1);
    if (siblings.length === 1 && siblings[0] === row) {
      wrap.setAttribute(TURN_STATS_ROW_WRAP_ATTR, '1');
    }
  }

  private unmarkRowLayout(row: HTMLElement): void {
    row.removeAttribute(TURN_STATS_ROW_ATTR);
    const wrap = row.parentElement;
    if (wrap?.hasAttribute?.(TURN_STATS_ROW_WRAP_ATTR)) {
      wrap.removeAttribute(TURN_STATS_ROW_WRAP_ATTR);
    }
  }

  private cancelVerticalAlign(): void {
    if (this.alignRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.alignRafId);
    }
    this.alignRafId = null;
    if (this.resizeAlignTimer !== null) {
      clearTimeout(this.resizeAlignTimer);
      this.resizeAlignTimer = null;
    }
  }

  private scheduleVerticalAlign(): void {
    if (!this.enabled || this.disposed || this.mountedBadges.size === 0) return;
    if (this.alignRafId !== null) return;
    const run = () => {
      this.alignRafId = null;
      if (!this.enabled || this.disposed) return;
      this.alignMountedBadgesNow();
    };
    if (typeof requestAnimationFrame === 'function') {
      this.alignRafId = requestAnimationFrame(run);
    } else {
      run();
    }
  }

  private alignMountedBadgesNow(): void {
    // 先批量只读测量，再统一写回纵向偏移，避免读写交错触发布局抖动
    const updates: Array<{ badge: HTMLElement; nextOffset: number }> = [];
    for (const badge of this.mountedBadges) {
      if (!badge.isConnected) continue;
      const row = badge.parentElement;
      if (!row) continue;
      const nextOffset = computeTurnBadgeVerticalOffset(row, badge);
      if (nextOffset === null) continue;
      const prevRaw = Number(badge.getAttribute(TURN_STATS_OFFSET_Y_ATTR) ?? '0');
      const prevOffset = Number.isFinite(prevRaw) ? prevRaw : 0;
      if (Math.abs(nextOffset - prevOffset) >= 0.5) {
        updates.push({ badge, nextOffset });
      }
    }
    for (const { badge, nextOffset } of updates) {
      if (nextOffset === 0) {
        badge.removeAttribute(TURN_STATS_OFFSET_Y_ATTR);
        badge.style?.removeProperty?.('--ap-ts-oy');
      } else {
        badge.setAttribute(TURN_STATS_OFFSET_Y_ATTR, String(nextOffset));
        badge.style?.setProperty?.('--ap-ts-oy', `${nextOffset}px`);
      }
    }
    if (this.openAnchor && this.tooltipCardEl?.getAttribute('data-visible') === '1') {
      this.positionTooltip(this.openAnchor);
    }
  }

  private clearMountedBadges(): void {
    this.syncGen += 1;
    this.cancelVerticalAlign();
    for (const badge of this.mountedBadges) {
      const parent = badge.parentElement;
      if (parent) this.unmarkRowLayout(parent);
      badge.remove();
    }
    this.mountedBadges.clear();
    if (typeof document !== 'undefined') {
      for (const orphan of document.querySelectorAll(`[${TURN_STATS_BADGE_ATTR}]`)) {
        orphan.remove();
      }
      for (const row of document.querySelectorAll(`[${TURN_STATS_ROW_ATTR}]`)) {
        row.removeAttribute(TURN_STATS_ROW_ATTR);
      }
      for (const wrap of document.querySelectorAll(`[${TURN_STATS_ROW_WRAP_ATTR}]`)) {
        wrap.removeAttribute(TURN_STATS_ROW_WRAP_ATTR);
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled = false;
    this.syncGen += 1;
    if (this.syncTimer !== null) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    this.cancelVerticalAlign();
    this.hideTooltip(true);
    this.hoverIntent.destroy();
    this.detachListeners();
    this.clearMountedBadges();
    this.styleEl?.remove();
    this.styleEl = null;
    this.removeTooltipHost();
  }
}

export function buildResponseActionsSelector(): string {
  return buildHostSelector('responseActions', false);
}
