// 新建对话空白页光学 Studio 工作台与地平线画布（洁净室原创，参考 Obsidian Prism 视觉美学）
// 设计与合规铁律：
// 1. 严禁修改宿主全局容器（html/body/main/aside/#root/#app）的 position/transform/z-index/backdrop-filter；
// 2. 全模块零 backdrop-filter、零顶层 :has()，使用 Smoked Obsidian 纯光学切面（实底 + 斜向微光 + 1px Specular 顶缘高光）；
// 3. 严格 z-index: 2，始终低于极光边框、桌宠舞台与所有宿主/插件弹出菜单；并在输入框上方预留 >=88px 桌宠净空区；
// 4. 严格 0fps 休眠与离场 VRAM 回收（canvas.width = canvas.height = 0），豁免 data-has-browser-hole="true"，尊重 prefers-reduced-motion。

import { cdpT, isCdpEnglish } from '../i18n/cdp-i18n.js';
import type {
  PrismAccentPreset,
  PrismAmbientIntensity,
  PrismCornerStyle,
  PrismMotionLevel,
  PrismThemeMode,
  QuotaGroupItem,
  UsageTimeRange
} from '../shared/types.js';
import {
  resolveAccentPalette,
  resolveCornerRadiusTokens,
  resolveLayer2SurfacePalette,
  type Layer2SurfacePalette
} from './prism-fx.js';

type AccentPalette = ReturnType<typeof resolveAccentPalette>;

export const HOME_STUDIO_HOST_ID = 'agy-prism-l2-home-stage';
const HOME_STUDIO_MODE_STORAGE_KEY = 'agy-prism-home-studio-mode';
const HOME_STUDIO_TAB_STORAGE_KEY = 'agy-prism-home-studio-tab';
const HOME_STUDIO_RANGE_STORAGE_KEY = 'agy-prism-home-studio-range';

const MAX_CANVAS_PIXELS = 1_600_000;
const IDLE_SLEEP_MS = 1150;
const INTRO_DURATION_MS = 850;
const MIN_FRAME_MS = 28;
const MASCOT_CLEARANCE_PX = 88;

export type HomeStudioTab = 'overview' | 'models' | 'quotas' | 'recent';
export type HomeStudioRange = Extract<UsageTimeRange, '7d' | '30d' | 'all'>;
export type HomeStudioViewMode = 'studio' | 'minimal';

/** 新建对话工作台展示的精简最近会话条目。@author wangrong */
export interface HomeStudioRecentSession {
  conversationId: string;
  title: string;
  projectLabel?: string;
  folderName?: string;
  state?: string;
  updatedAtMs?: number;
  summary?: string;
}

/** 新建对话工作台的工作区与实时上下文摘要。@author wangrong */
export interface HomeStudioWorkspaceContext {
  workspaceName?: string;
  branch?: string;
  totalSessions?: number;
  activeModelName?: string;
  recentSessions?: HomeStudioRecentSession[];
}

/** 判断当前路由是否应展示新建空白对话光学工作台的输入信号。@author wangrong */
export interface BlankNewConversationSignal {
  urlConversationId?: string | null;
  hasTurns: boolean;
  hasRichContent?: boolean;
  isRunning?: boolean;
  headerTitle?: string | null;
  hasNativeHomeGreeting?: boolean;
  knownSessionTitle?: string | null;
  knownSessionTokens?: number | null;
  knownSessionHasSummary?: boolean;
  telemetryGenerationCount?: number | null;
  telemetryTotalTokens?: number | null;
}

/** 新建对话 Studio 卡片所需的精简本机统计载荷。@author wangrong */
export interface HomeStudioStatsPayload {
  ok: boolean;
  range: HomeStudioRange;
  generatedAtMs: number;
  activeSessions: number;
  totalRequests: number;
  totalTokens: number;
  totalInputTokens: number;
  totalCacheReadTokens: number;
  totalOutputTokens: number;
  overallCacheHitRate: number;
  estimatedTotalCostUsd: number;
  activeDaysCount: number;
  currentStreakDays: number;
  heatmap26w: Array<{
    date: string;
    tokens: number;
    requests: number;
    level: 0 | 1 | 2 | 3 | 4;
  }>;
  trend14d: Array<{
    label: string;
    tokens: number;
    requests: number;
  }>;
  topModels: Array<{
    modelName: string;
    requests: number;
    totalTokens: number;
    inputTokens: number;
    outputTokens: number;
    cacheHitRate: number;
    sharePercent: number;
  }>;
  error?: string;
}

/** 新建对话 Studio 控制器初始化参数。@author wangrong */
export interface HomeStudioOptions {
  themeMode: PrismThemeMode;
  isDark: boolean;
  accentPreset?: PrismAccentPreset;
  cornerStyle?: PrismCornerStyle;
  ambientIntensity?: PrismAmbientIntensity;
  motionLevel: PrismMotionLevel;
  enabled: boolean;
  onRequestStats: (range: HomeStudioRange) => Promise<HomeStudioStatsPayload | null>;
  onRefreshQuota?: () => void;
  onSwitchSession?: (conversationId: string) => void;
}

/** 宿主空白对话区域几何锚点快照。@author wangrong */
export interface HomeStageAnchorRect {
  stageLeft: number;
  stageTop: number;
  stageWidth: number;
  stageHeight: number;
  composerLeft: number;
  composerTop: number;
  composerWidth: number;
  composerBottom: number;
}

interface HomeRippleWave {
  x: number;
  y: number;
  bornMs: number;
  durationMs: number;
  maxRadius: number;
}

interface BookReference {
  zh: string;
  en: string;
  tokens: number;
}

const BOOK_REFERENCES: readonly BookReference[] = [
  { zh: '《小王子》', en: 'The Little Prince', tokens: 24_000 },
  { zh: '《老人与海》', en: 'The Old Man and the Sea', tokens: 38_000 },
  { zh: '《了不起的盖茨比》', en: 'The Great Gatsby', tokens: 68_000 },
  { zh: '《1984》', en: '1984', tokens: 130_000 },
  { zh: '《沙丘》', en: 'Dune', tokens: 260_000 },
  { zh: '《三体》三部曲', en: 'The Three-Body Trilogy', tokens: 500_000 },
  { zh: '《指环王》全集', en: 'The Lord of the Rings', tokens: 780_000 },
  { zh: '《战争与和平》', en: 'War and Peace', tokens: 1_100_000 }
];

const MODEL_SERIES_COLORS_DARK = ['#60a5fa', '#a78bfa', '#34d399', '#f59e0b', '#f472b6', '#38bdf8'];
const MODEL_SERIES_COLORS_LIGHT = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#db2777', '#0284c7'];
const OPTICAL_GLYPHS = ['·', '·', '·', '+', '✦', '0', '1', 'A', 'F', '8', 'E', '·'];

function escHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readLocalPref<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const val = window.localStorage?.getItem(key) as T | null;
    if (val && allowed.includes(val)) return val;
  } catch {
    // 无痕或受限存储环境使用默认值
  }
  return fallback;
}

function writeLocalPref(key: string, value: string): void {
  try {
    window.localStorage?.setItem(key, value);
  } catch {
    // 忽略存储写入异常
  }
}

/** 紧凑格式化 Token 数量（保证等宽可读）。 */
export function formatCompactTokens(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) return '0';
  if (tokens >= 1_000_000_000) return `${(tokens / 1_000_000_000).toFixed(2)}B`;
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(tokens >= 100_000_000 ? 1 : 2)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(tokens >= 100_000 ? 0 : 1)}K`;
  return String(Math.round(tokens));
}

/** 格式化估算费用（美元）。 */
export function formatCompactCost(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '$0.00';
  if (usd >= 100) return `$${usd.toFixed(0)}`;
  if (usd >= 10) return `$${usd.toFixed(1)}`;
  return `$${usd.toFixed(2)}`;
}

/** 将累计 Token 换算为具象名著篇幅隐喻，为空白页遥测增加人文尺度。 */
export function formatTokenBookMetaphor(totalTokens: number, english = isCdpEnglish()): string {
  if (!Number.isFinite(totalTokens) || totalTokens < 2_000) {
    return english
      ? 'Ready for your first prompt in this workspace'
      : '静候新对话，随时开启一次深度思考';
  }
  let chosen = BOOK_REFERENCES[0];
  for (const ref of BOOK_REFERENCES) {
    if (totalTokens >= ref.tokens) {
      chosen = ref;
    }
  }
  const copies = totalTokens / chosen.tokens;
  const formattedCopies = copies >= 100 ? Math.round(copies).toLocaleString('en-US') : copies >= 10 ? copies.toFixed(1) : copies.toFixed(2);
  return english
    ? `≈ ${formattedCopies}× the length of ${chosen.en}`
    : `约相当于 ${formattedCopies} 部${chosen.zh}的文本体量`;
}

/** 识别 Antigravity 新建空白会话默认标题（兼容中英文）。 */
export function isUntitledConversationTitle(raw?: string | null): boolean {
  const clean = (raw || '').trim();
  if (!clean) return true;
  return /^(?:untitled(?:\s+conversation|\s+chat)?|new\s+(?:conversation|chat)|未命名(?:对话|会话|對話|會話)?|新(?:对话|会话|對話|會話))$/i.test(
    clean
  );
}

/**
 * 综合路由、消息节点、顶栏标题与会话快照判定当前是否处于「新建空白对话」舞台。
 * 关键场景：Antigravity 点击新建会话常立即分配 `/c/<uuid>` 且显示 `Untitled Conversation`，
 * 因此不能仅凭 `!urlConversationId` 排除，须结合无消息轮次与空白信号精准识别，同时防止切换老对话加载瞬间误闪。
 */
export function isBlankNewConversationStage(signal: BlankNewConversationSignal): boolean {
  if (signal.isRunning || signal.hasTurns || signal.hasRichContent) return false;
  const cid = (signal.urlConversationId || '').trim();
  if (!cid) return true;
  if (signal.hasNativeHomeGreeting) return true;
  if (signal.headerTitle && isUntitledConversationTitle(signal.headerTitle)) return true;

  const hasKnownHistory =
    Boolean(signal.knownSessionTitle && !isUntitledConversationTitle(signal.knownSessionTitle)) ||
    Boolean(signal.knownSessionHasSummary) ||
    (typeof signal.knownSessionTokens === 'number' && signal.knownSessionTokens > 0);
  if (hasKnownHistory) return false;

  if (
    typeof signal.telemetryGenerationCount === 'number' &&
    signal.telemetryGenerationCount > 0
  ) {
    return false;
  }
  if (typeof signal.telemetryTotalTokens === 'number' && signal.telemetryTotalTokens > 0) {
    return false;
  }
  return true;
}

/** 生成紧凑的日期与星期展示文本，为空白工作台补充时间语境。 */
export function formatDateBadge(now = new Date(), english = isCdpEnglish()): string {
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if (english) {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${days[now.getDay()]}, ${months[now.getMonth()]} ${d}`;
  }
  const daysZh = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${m}月${d}日 · ${daysZh[now.getDay()]}`;
}

/** 格式化最近会话的紧凑相对时间。 */
function formatRelativeBrief(updatedAtMs?: number, nowMs = Date.now(), english = isCdpEnglish()): string {
  if (typeof updatedAtMs !== 'number' || !Number.isFinite(updatedAtMs) || updatedAtMs <= 0) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - updatedAtMs) / 1000));
  if (diffSec < 60) return english ? 'now' : '刚刚';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return english ? `${days}d` : `${days}天前`;
  const dt = new Date(updatedAtMs);
  return `${dt.getMonth() + 1}/${dt.getDate()}`;
}

/** 根据当地时间生成克制优雅的编辑部问候语。 */
export function resolveTimeGreeting(now = new Date(), english = isCdpEnglish()): string {
  const h = now.getHours();
  if (english) {
    if (h < 6) return 'Quiet hours — what shall we build?';
    if (h < 12) return 'Good morning — where shall we start?';
    if (h < 18) return 'Good afternoon — what are we working on?';
    return 'Good evening — ready for the next idea?';
  }
  if (h < 6) return '夜深静谧，接下来探索什么？';
  if (h < 12) return '上午好，今天从哪里开始？';
  if (h < 18) return '下午好，接下来处理什么任务？';
  return '晚上好，准备开启哪段新思路？';
}

/** 判断页面当前是否存在需要透明穿透的宿主内嵌 Browser Hole。 */
export function hasActiveBrowserHole(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.body?.getAttribute?.('data-has-browser-hole') === 'true') return true;
  if (document.documentElement?.getAttribute?.('data-has-browser-hole') === 'true') return true;
  if (typeof document.querySelector === 'function') {
    return Boolean(document.querySelector('[data-has-browser-hole="true"], [data-has-drawer-browser-hole="true"]'));
  }
  return false;
}

/** 计算给定重置时间戳的简洁倒计时标签。 */
function formatResetEta(resetAtMs?: number | null, resetTime?: string | null): string {
  let targetMs = typeof resetAtMs === 'number' && Number.isFinite(resetAtMs) ? resetAtMs : null;
  if (targetMs === null && resetTime) {
    const parsed = Date.parse(resetTime);
    if (Number.isFinite(parsed)) targetMs = parsed;
  }
  if (targetMs === null) return '';
  const secs = Math.max(0, Math.round((targetMs - Date.now()) / 1000));
  if (secs <= 0) return '';
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

/** 精简模型展示名（去除冗长前缀保持卡片单行整洁）。 */
function shortenModelName(raw: string): string {
  const clean = (raw || 'Unknown').trim();
  if (clean.length <= 26) return clean;
  return `${clean.slice(0, 24)}…`;
}

/** 生成新建对话 Studio Shadow DOM 完整样式（零 backdrop-filter、零 :has()、同心圆角、tabular-nums）。 */
export function buildHomeStudioCss(
  pal: Layer2SurfacePalette,
  accent: AccentPalette,
  cornerStyle: PrismCornerStyle | undefined,
  ambientScale: number
): string {
  const corners = resolveCornerRadiusTokens(cornerStyle);
  const cardBg = pal.panelBg;
  const subCardBg = pal.isDark ? 'rgba(255, 255, 255, 0.032)' : 'rgba(15, 23, 42, 0.028)';
  const subCardBorder = pal.isDark ? 'rgba(255, 255, 255, 0.068)' : 'rgba(15, 23, 42, 0.072)';
  const topHighlight = pal.isDark
    ? `rgba(255, 255, 255, ${(0.095 * Math.max(0.35, ambientScale)).toFixed(3)})`
    : `rgba(255, 255, 255, ${(0.88 * Math.max(0.4, ambientScale)).toFixed(3)})`;
  const sheenTop = pal.isDark
    ? `rgba(255, 255, 255, ${(0.034 * Math.max(0.25, ambientScale)).toFixed(3)})`
    : `rgba(255, 255, 255, ${(0.65 * Math.max(0.25, ambientScale)).toFixed(3)})`;
  const sheenAccent = `rgba(${accent.rgb}, ${(pal.isDark ? 0.055 : 0.04) * Math.max(0.2, ambientScale)})`;
  const cardShadow = pal.isDark
    ? `0 18px 46px rgba(0, 0, 0, 0.44), 0 4px 14px rgba(0, 0, 0, 0.28), inset 0 1px 0 ${topHighlight}`
    : `0 14px 36px rgba(15, 23, 42, 0.09), 0 3px 10px rgba(15, 23, 42, 0.05), inset 0 1px 0 ${topHighlight}`;
  const hairFade = pal.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.085)';
  const heatEmpty = pal.isDark ? 'rgba(255, 255, 255, 0.065)' : 'rgba(15, 23, 42, 0.065)';
  const heat1 = `rgba(${accent.rgb}, ${pal.isDark ? '0.26' : '0.22'})`;
  const heat2 = `rgba(${accent.rgb}, ${pal.isDark ? '0.48' : '0.44'})`;
  const heat3 = `rgba(${accent.rgb}, ${pal.isDark ? '0.72' : '0.68'})`;
  const heat4 = `rgba(${accent.rgb}, ${pal.isDark ? '0.96' : '0.92'})`;
  const okColor = pal.isDark ? '#34d399' : '#059669';
  const warnColor = pal.isDark ? '#fbbf24' : '#d97706';
  const dangerColor = pal.isDark ? '#fb7185' : '#e11d48';

  return `
    *, *::before, *::after { box-sizing: border-box; }
    :host {
      display: block;
      width: 100%;
      height: 100%;
      position: relative;
      pointer-events: none;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", "Noto Sans SC", sans-serif;
      color: ${pal.text};
      -webkit-font-smoothing: antialiased;
      font-variant-numeric: tabular-nums;
    }
    .hs-canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
      pointer-events: none;
    }
    .hs-shell {
      position: absolute;
      left: 0;
      top: 0;
      display: flex;
      flex-direction: column;
      gap: 11px;
      pointer-events: none;
      opacity: 1;
      transform: translate3d(0, 0, 0);
      transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .hs-shell.is-entering {
      opacity: 0;
      transform: translate3d(0, 10px, 0);
    }
    .hs-shell[data-hidden-card="1"] .hs-card {
      display: none;
    }

    /* 顶段：编辑部风棱镜问候行 */
    .hs-greeting {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 0 2px;
      pointer-events: none;
    }
    .hs-greet-left {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .hs-logo {
      width: 24px;
      height: 24px;
      flex-shrink: 0;
      display: inline-grid;
      place-items: center;
      border-radius: 7px;
      background: linear-gradient(145deg, rgba(${accent.rgb}, ${pal.isDark ? '0.20' : '0.13'}), rgba(${accent.rgb2}, ${pal.isDark ? '0.12' : '0.07'}));
      border: 1px solid rgba(${accent.rgb}, ${pal.isDark ? '0.32' : '0.24'});
      box-shadow: 0 4px 14px rgba(${accent.rgb}, ${(pal.isDark ? 0.22 : 0.14) * Math.max(0.25, ambientScale)});
    }
    .hs-title {
      margin: 0;
      font-size: 20px;
      line-height: 26px;
      font-weight: 540;
      letter-spacing: -0.015em;
      color: ${pal.text};
      font-family: "Newsreader", "Songti SC", "Noto Serif SC", Georgia, -apple-system, BlinkMacSystemFont, sans-serif;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-date-tag {
      font-size: 11px;
      line-height: 16px;
      padding: 2px 8px;
      border-radius: 999px;
      color: ${pal.muted};
      background: ${pal.isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 23, 42, 0.045)'};
      border: 1px solid ${subCardBorder};
      white-space: nowrap;
      flex-shrink: 0;
    }
    .hs-shell[data-narrow="1"] .hs-date-tag {
      display: none;
    }
    /* 工作区语境与实时配额胶囊条 */
    .hs-ctx-strip {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      padding: 0 2px;
      pointer-events: auto;
    }
    .hs-ctx-strip:empty {
      display: none;
    }
    .hs-ctx-pill {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 23px;
      padding: 0 9px;
      border-radius: 999px;
      border: 1px solid ${subCardBorder};
      background: ${pal.isDark ? 'rgba(16, 20, 30, 0.84)' : 'rgba(255, 255, 255, 0.88)'};
      color: ${pal.text};
      font: 500 11px/1 inherit;
      max-width: 210px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
    }
    .hs-ctx-pill.is-mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 10.5px;
      color: ${pal.muted};
    }
    .hs-ctx-pill.is-btn {
      cursor: pointer;
    }
    .hs-ctx-pill.is-btn:hover,
    .hs-ctx-pill.is-btn:focus-visible {
      border-color: rgba(${accent.rgb}, 0.48);
      background: ${pal.isDark ? `rgba(${accent.rgb}, 0.14)` : `rgba(${accent.rgb}, 0.09)`};
      outline: none;
    }
    .hs-ctx-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      flex-shrink: 0;
      background: ${accent.hex};
    }
    .hs-ctx-dot.is-ok { background: ${okColor}; }
    .hs-ctx-dot.is-warn { background: ${warnColor}; }
    .hs-ctx-dot.is-low { background: ${dangerColor}; }
    .hs-ctx-label {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-greet-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
      pointer-events: auto;
    }
    .hs-mode-btn {
      appearance: none;
      height: 24px;
      padding: 0 9px;
      border-radius: 999px;
      border: 1px solid ${subCardBorder};
      background: ${pal.isDark ? 'rgba(18, 22, 32, 0.78)' : 'rgba(255, 255, 255, 0.86)'};
      color: ${pal.muted};
      font: 500 11px/1 inherit;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      transition: color 140ms ease, border-color 140ms ease, background 140ms ease;
    }
    .hs-mode-btn:hover,
    .hs-mode-btn:focus-visible {
      color: ${pal.text};
      border-color: rgba(${accent.rgb}, 0.42);
      background: ${pal.surfaceRaised};
      outline: none;
    }

    /* 中段：Smoked Obsidian 烟熏切面工作台卡片（零实时高斯模糊开销） */
    .hs-card {
      pointer-events: auto;
      width: 100%;
      border-radius: ${corners.lg};
      padding: 13px 14px 12px;
      background-color: ${cardBg};
      background-image:
        radial-gradient(85% 60% at 14% 0%, ${sheenAccent}, transparent 68%),
        linear-gradient(174deg, ${sheenTop} 0%, transparent 48%);
      border: 1px solid ${pal.borderStrong};
      box-shadow: ${cardShadow};
      display: flex;
      flex-direction: column;
      gap: 11px;
    }
    .hs-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }
    .hs-tabs {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      border-radius: 999px;
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
    }
    .hs-tab {
      appearance: none;
      border: 0;
      background: transparent;
      color: ${pal.muted};
      padding: 4px 10px;
      border-radius: 999px;
      font: 560 11.5px/15px inherit;
      cursor: pointer;
      transition: color 140ms ease, background 160ms ease, box-shadow 160ms ease;
    }
    .hs-tab:hover {
      color: ${pal.text};
    }
    .hs-tab[aria-selected="true"] {
      color: ${pal.isDark ? '#f8fafc' : '#0f172a'};
      background: ${pal.isDark ? `rgba(${accent.rgb}, 0.22)` : `rgba(${accent.rgb}, 0.14)`};
      box-shadow: inset 0 0 0 1px rgba(${accent.rgb}, ${pal.isDark ? '0.40' : '0.28'});
    }
    .hs-tab:focus-visible,
    .hs-range-btn:focus-visible,
    .hs-refresh-btn:focus-visible {
      outline: 1.5px solid ${accent.hex};
      outline-offset: 1px;
    }

    .hs-head-right {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .hs-ranges {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      border-radius: 999px;
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
    }
    .hs-range-btn {
      appearance: none;
      border: 0;
      background: transparent;
      color: ${pal.muted};
      padding: 3px 7px;
      border-radius: 999px;
      font: 550 10.5px/14px inherit;
      cursor: pointer;
      transition: color 120ms ease, background 140ms ease;
    }
    .hs-range-btn:hover { color: ${pal.text}; }
    .hs-range-btn.is-active {
      color: ${pal.text};
      background: ${pal.surfaceRaised};
      box-shadow: inset 0 0 0 1px ${subCardBorder};
    }
    .hs-refresh-btn {
      appearance: none;
      width: 24px;
      height: 24px;
      border-radius: 999px;
      border: 1px solid ${subCardBorder};
      background: ${subCardBg};
      color: ${pal.muted};
      display: inline-grid;
      place-items: center;
      cursor: pointer;
      transition: color 140ms ease, border-color 140ms ease, transform 180ms ease;
    }
    .hs-refresh-btn:hover {
      color: ${accent.hex};
      border-color: rgba(${accent.rgb}, 0.36);
    }
    .hs-refresh-btn.is-loading svg {
      animation: hsSpin 900ms linear infinite;
    }
    @keyframes hsSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    /* 6 格 KPI 网格 */
    .hs-kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 7px;
    }
    .hs-shell[data-narrow="1"] .hs-kpis {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .hs-kpi {
      padding: 8px 10px;
      border-radius: ${corners.sm};
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .hs-kpi-label {
      font-size: 10.5px;
      line-height: 14px;
      color: ${pal.muted};
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-kpi-val {
      font-size: 14.5px;
      line-height: 19px;
      font-weight: 640;
      letter-spacing: -0.015em;
      color: ${pal.text};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-kpi-val.is-ok { color: ${okColor}; }
    .hs-kpi-val.is-accent { color: ${accent.hex}; }
    .hs-kpi-sub {
      font-size: 10px;
      line-height: 13px;
      color: ${pal.muted};
      opacity: 0.85;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* 26 周热力图区 */
    .hs-heat-box {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 9px 10px 8px;
      border-radius: ${corners.sm};
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
    }
    .hs-shell[data-compact="1"] .hs-heat-box {
      display: none;
    }
    .hs-heat-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10.5px;
      color: ${pal.muted};
    }
    .hs-heat-tip {
      font-size: 10.5px;
      color: ${pal.text};
      font-weight: 520;
      min-height: 14px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-heat-grid {
      display: grid;
      grid-auto-flow: column;
      grid-template-rows: repeat(7, 1fr);
      grid-auto-columns: minmax(0, 1fr);
      gap: 3px;
      width: 100%;
    }
    .hs-cell {
      aspect-ratio: 1 / 1;
      min-height: 7px;
      max-height: 11px;
      border-radius: 2px;
      background: ${heatEmpty};
      transition: transform 110ms ease, filter 110ms ease;
    }
    .hs-cell[data-lv="1"] { background: ${heat1}; }
    .hs-cell[data-lv="2"] { background: ${heat2}; }
    .hs-cell[data-lv="3"] { background: ${heat3}; }
    .hs-cell[data-lv="4"] {
      background: ${heat4};
      box-shadow: 0 0 6px rgba(${accent.rgb}, ${pal.isDark ? '0.45' : '0.28'});
    }
    .hs-cell:hover {
      transform: scale(1.25);
      filter: brightness(1.16);
    }

    /* 模型 Tab：14 天趋势柱 + Top 模型分布 */
    .hs-trend-bars {
      display: grid;
      grid-template-columns: repeat(14, minmax(0, 1fr));
      align-items: end;
      gap: 4px;
      height: 64px;
      padding: 8px 8px 4px;
      border-radius: ${corners.sm};
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
    }
    .hs-bar-col {
      height: 100%;
      display: flex;
      align-items: flex-end;
      position: relative;
    }
    .hs-bar-fill {
      width: 100%;
      min-height: 3px;
      border-radius: 3px 3px 1.5px 1.5px;
      background: linear-gradient(180deg, ${accent.hex}, rgba(${accent.rgb}, 0.34));
      transition: height 220ms cubic-bezier(0.22, 1, 0.36, 1), filter 120ms ease;
    }
    .hs-bar-col:hover .hs-bar-fill {
      filter: brightness(1.2);
    }
    .hs-model-list {
      display: flex;
      flex-direction: column;
    }
    .hs-model-row {
      display: grid;
      grid-template-columns: 8px minmax(0, 1.2fr) minmax(56px, 0.7fr) auto 38px;
      align-items: center;
      gap: 8px;
      padding: 6px 2px;
      font-size: 11.5px;
    }
    .hs-shell[data-narrow="1"] .hs-model-row {
      grid-template-columns: 8px minmax(0, 1.3fr) auto 38px;
    }
    .hs-shell[data-narrow="1"] .hs-m-bar {
      display: none;
    }
    .hs-m-bar {
      height: 5px;
      border-radius: 999px;
      background: ${heatEmpty};
      overflow: hidden;
    }
    .hs-m-bar-fill {
      display: block;
      height: 100%;
      border-radius: 999px;
      transition: width 240ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .hs-model-row + .hs-model-row {
      border-top: 1px solid ${hairFade};
    }
    .hs-m-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
    }
    .hs-m-name {
      color: ${pal.text};
      font-weight: 540;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-m-meta {
      font-size: 10.5px;
      color: ${pal.muted};
      white-space: nowrap;
    }
    .hs-m-pct {
      text-align: right;
      font-size: 11px;
      font-weight: 600;
      color: ${pal.text};
    }

    /* 配额 Tab */
    .hs-quota-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .hs-shell[data-narrow="1"] .hs-quota-grid {
      grid-template-columns: 1fr;
    }
    .hs-quota-card {
      padding: 9px 10px;
      border-radius: ${corners.sm};
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .hs-q-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .hs-q-name {
      font-size: 11.5px;
      font-weight: 600;
      color: ${pal.text};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-q-pill {
      font-size: 10px;
      font-weight: 650;
      padding: 1px 6px;
      border-radius: 999px;
      flex-shrink: 0;
    }
    .hs-q-pill.is-ok { color: ${okColor}; background: ${pal.isDark ? 'rgba(52, 211, 153, 0.14)' : 'rgba(5, 150, 105, 0.10)'}; }
    .hs-q-pill.is-warn { color: ${warnColor}; background: ${pal.isDark ? 'rgba(251, 191, 36, 0.14)' : 'rgba(217, 119, 6, 0.10)'}; }
    .hs-q-pill.is-low { color: ${dangerColor}; background: ${pal.isDark ? 'rgba(251, 113, 133, 0.16)' : 'rgba(225, 29, 72, 0.10)'}; }
    .hs-q-track {
      width: 100%;
      height: 6px;
      border-radius: 999px;
      background: ${heatEmpty};
      overflow: hidden;
    }
    .hs-q-fill {
      height: 100%;
      border-radius: 999px;
      transition: width 260ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .hs-q-fill.is-ok { background: linear-gradient(90deg, ${accent.hex}, ${okColor}); }
    .hs-q-fill.is-warn { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
    .hs-q-fill.is-low { background: linear-gradient(90deg, #e11d48, #fb7185); }
    .hs-q-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10px;
      color: ${pal.muted};
    }

    /* 概览内最近续聊带与最近会话 Tab 列表 */
    .hs-recent-box {
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 8px 10px;
      border-radius: ${corners.sm};
      background: ${subCardBg};
      border: 1px solid ${subCardBorder};
    }
    .hs-shell[data-compact="1"] .hs-recent-box {
      display: none;
    }
    .hs-recent-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10.5px;
      color: ${pal.muted};
    }
    .hs-recent-more-btn {
      appearance: none;
      border: 0;
      background: transparent;
      color: ${accent.hex};
      font: 540 10.5px/1 inherit;
      cursor: pointer;
      padding: 2px 4px;
      border-radius: 4px;
    }
    .hs-recent-more-btn:hover,
    .hs-recent-more-btn:focus-visible {
      background: rgba(${accent.rgb}, ${pal.isDark ? '0.16' : '0.10'});
      outline: none;
    }
    .hs-recent-list {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .hs-recent-item {
      appearance: none;
      width: 100%;
      border: 1px solid transparent;
      border-radius: 7px;
      background: transparent;
      color: ${pal.text};
      padding: 6px 8px;
      display: flex;
      align-items: center;
      gap: 8px;
      text-align: left;
      cursor: pointer;
      transition: background 120ms ease, border-color 120ms ease, box-shadow 120ms ease;
    }
    .hs-recent-item.is-compact {
      padding: 4px 6px;
    }
    .hs-recent-item:hover,
    .hs-recent-item:focus-visible {
      background: rgba(${accent.rgb}, ${pal.isDark ? '0.16' : '0.09'});
      border-color: rgba(${accent.rgb}, ${pal.isDark ? '0.38' : '0.28'});
      box-shadow: inset 2.5px 0 0 ${accent.hex};
      outline: none;
    }
    .hs-r-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      flex-shrink: 0;
      background: ${pal.muted};
    }
    .hs-r-dot[data-tone="active"] { background: ${accent.hex}; }
    .hs-r-dot[data-tone="ok"] { background: ${okColor}; }
    .hs-r-dot[data-tone="warn"] { background: ${warnColor}; }
    .hs-r-dot[data-tone="danger"] { background: ${dangerColor}; }
    .hs-r-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .hs-r-title {
      font-size: 11.5px;
      line-height: 15px;
      font-weight: 540;
      color: ${pal.text};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-r-sub {
      font-size: 10px;
      line-height: 13px;
      color: ${pal.muted};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .hs-r-meta {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      flex-shrink: 0;
    }
    .hs-r-badge {
      font-size: 10px;
      line-height: 14px;
      padding: 0 5px;
      border-radius: 5px;
      max-width: 82px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: ${pal.muted};
      background: ${pal.isDark ? 'rgba(255, 255, 255, 0.055)' : 'rgba(15, 23, 42, 0.055)'};
      border: 1px solid ${subCardBorder};
    }
    .hs-r-time {
      font-size: 10px;
      color: ${pal.muted};
      white-space: nowrap;
    }

    /* 底部尺度注脚（Book Metaphor + 本地口径） */
    .hs-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-top: 8px;
      border-top: 1px solid ${hairFade};
      font-size: 10.5px;
      line-height: 14px;
      color: ${pal.muted};
    }
    .hs-foot-book {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: ${pal.text};
      opacity: 0.84;
    }
    .hs-foot-note {
      flex-shrink: 0;
      opacity: 0.72;
    }
    .hs-empty {
      padding: 18px 10px;
      text-align: center;
      font-size: 11.5px;
      color: ${pal.muted};
    }

    /* 骨架屏 */
    .hs-skel {
      display: inline-block;
      height: 14px;
      width: 68%;
      border-radius: 4px;
      background: ${pal.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)'};
    }

    @media (prefers-reduced-motion: reduce) {
      .hs-shell, .hs-tab, .hs-cell, .hs-bar-fill, .hs-q-fill, .hs-m-bar-fill, .hs-recent-item, .hs-ctx-pill { transition: none !important; }
      .hs-refresh-btn.is-loading svg { animation: none !important; }
    }
  `;
}

/**
 * 新建对话空白页光学 Studio 控制器：
 * 在空对话页铺设地平线极光 + 透视半调网格 + 静谧护字字符矩阵，并挂载 Smoked Obsidian 三 Tab 遥测工作台；
 * 切入对话页后立即 Park 并释放 Canvas VRAM 显存，平时静止 0fps 零性能负担。
 * @author wangrong
 */
export class PrismHomeStudioController {
  private opts: HomeStudioOptions;
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private styleEl: HTMLStyleElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private shellEl: HTMLElement | null = null;
  private ctxStripEl: HTMLElement | null = null;
  private bodySlotEl: HTMLElement | null = null;
  private footBookEl: HTMLElement | null = null;
  private modeBtnEl: HTMLButtonElement | null = null;
  private refreshBtnEl: HTMLButtonElement | null = null;
  private rangesBoxEl: HTMLElement | null = null;

  private active = false;
  private disposed = false;
  private reducedMotion = false;
  private anchor: HomeStageAnchorRect | null = null;
  private viewMode: HomeStudioViewMode;
  private activeTab: HomeStudioTab;
  private activeRange: HomeStudioRange;
  private statsCache = new Map<HomeStudioRange, { data: HomeStudioStatsPayload; fetchedAtMs: number }>();
  private loadingStats = false;
  private statsFailed = false;
  private lastRefreshClickMs = 0;
  private quotaGroups: QuotaGroupItem[] = [];
  private workspaceCtx: HomeStudioWorkspaceContext = {};

  // Canvas 渲染与 0fps 休眠状态
  private rafId: number | null = null;
  private introStartMs = 0;
  private lastFrameMs = 0;
  private lastActivityMs = 0;
  private pointerX = -9999;
  private pointerY = -9999;
  private pointerActive = false;
  private pointerStrength = 0;
  private ripples: HomeRippleWave[] = [];
  private canvasW = 0;
  private canvasH = 0;
  private canvasDpr = 1;
  private calmRect: { left: number; top: number; right: number; bottom: number } | null = null;
  private readonly cleanups: Array<() => void> = [];

  constructor(opts: HomeStudioOptions) {
    this.opts = { ...opts };
    this.reducedMotion =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;
    this.viewMode = readLocalPref<HomeStudioViewMode>(HOME_STUDIO_MODE_STORAGE_KEY, ['studio', 'minimal'], 'studio');
    this.activeTab = readLocalPref<HomeStudioTab>(HOME_STUDIO_TAB_STORAGE_KEY, ['overview', 'models', 'quotas', 'recent'], 'overview');
    this.activeRange = readLocalPref<HomeStudioRange>(HOME_STUDIO_RANGE_STORAGE_KEY, ['7d', '30d', 'all'], '30d');
    this.bindGlobalListeners();
  }

  private bindGlobalListeners(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const onPointerMove = (ev: PointerEvent) => {
      if (!this.active || this.disposed || !this.anchor || !this.isAnimated()) return;
      const lx = ev.clientX - this.anchor.stageLeft;
      const ly = ev.clientY - this.anchor.stageTop;
      const inside = lx >= 0 && lx <= this.anchor.stageWidth && ly >= 0 && ly <= this.anchor.stageHeight;
      this.pointerActive = inside;
      if (!inside) return;
      this.pointerX = lx;
      this.pointerY = ly;
      this.lastActivityMs = performance.now();
      this.ensureCanvasLoop();
    };
    const onPointerLeave = () => {
      if (!this.active) return;
      this.pointerActive = false;
      this.lastActivityMs = performance.now();
      if (this.isAnimated()) this.ensureCanvasLoop();
    };
    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0 || !this.active || this.disposed || !this.anchor || !this.isAnimated()) return;
      const target = ev.target as HTMLElement | null;
      // 仅在点击空白对话画布（非卡片按钮、非输入框、非菜单）时触发扩散波纹
      if (target?.closest?.('.surface-composer-card, [data-testid="agent-input-box"], [role="menu"], [role="listbox"], [role="dialog"], aside')) {
        return;
      }
      const lx = ev.clientX - this.anchor.stageLeft;
      const ly = ev.clientY - this.anchor.stageTop;
      if (lx < 0 || lx > this.anchor.stageWidth || ly < 0 || ly > this.anchor.stageHeight) return;
      if (this.calmRect && lx >= this.calmRect.left && lx <= this.calmRect.right && ly >= this.calmRect.top && ly <= this.calmRect.bottom) {
        return;
      }
      const now = performance.now();
      if (this.ripples.length >= 4) this.ripples.shift();
      this.ripples.push({ x: lx, y: ly, bornMs: now, durationMs: 740, maxRadius: 210 });
      this.lastActivityMs = now;
      this.ensureCanvasLoop();
    };
    const onVisibility = () => {
      if (document.hidden) this.stopCanvasLoop();
      else if (this.active && !this.disposed) this.drawSingleOrWake();
    };
    const onBlur = () => {
      this.pointerActive = false;
      this.stopCanvasLoop();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    this.cleanups.push(() => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    });
  }

  private isAnimated(): boolean {
    return !this.disposed && this.opts.motionLevel !== 'off' && !this.reducedMotion;
  }

  private ambientScale(): number {
    const raw = typeof this.opts.ambientIntensity === 'number' ? this.opts.ambientIntensity : 70;
    return Math.max(0, Math.min(1, raw / 100));
  }

  /** 根据路由空态与主输入框实时激活、重算坐标或休眠回收。 */
  public sync(isNewChat: boolean, anchor: HomeStageAnchorRect | null): void {
    if (this.disposed) return;
    if (!this.opts.enabled || !isNewChat || !anchor || hasActiveBrowserHole()) {
      this.park();
      return;
    }
    if (anchor.stageWidth < 260 || anchor.stageHeight < 220) {
      this.park();
      return;
    }

    const wasActive = this.active;
    this.anchor = anchor;
    this.active = true;
    this.ensureMounted();
    this.applyStageGeometry(anchor);

    if (!wasActive) {
      this.introStartMs = performance.now();
      this.lastActivityMs = this.introStartMs;
      if (this.shellEl && this.isAnimated()) {
        this.shellEl.classList.add('is-entering');
        window.requestAnimationFrame(() => {
          if (!this.disposed && this.active) this.shellEl?.classList.remove('is-entering');
        });
      }
      this.renderDynamicContent();
      void this.ensureStatsLoaded(false);
    }
    this.drawSingleOrWake();
  }

  /** 更新实时模型配额分组，同步刷新语境配额胶囊与配额 Tab。 */
  public updateQuotas(groups: QuotaGroupItem[]): void {
    if (this.disposed) return;
    this.quotaGroups = Array.isArray(groups) ? groups : [];
    if (this.active) {
      this.renderContextStrip();
      if (this.activeTab === 'quotas') {
        this.renderDynamicContent();
      }
    }
  }

  /** 更新工作区、Git 分支与最近活跃会话列表，为空白页提供即时业务语境。 */
  public updateWorkspaceContext(ctx: Partial<HomeStudioWorkspaceContext>): void {
    if (this.disposed) return;
    this.workspaceCtx = { ...this.workspaceCtx, ...ctx };
    if (this.active) {
      this.renderContextStrip();
      if (this.activeTab === 'overview' || this.activeTab === 'recent') {
        this.renderDynamicContent();
        if (this.anchor) this.applyStageGeometry(this.anchor);
      }
    }
  }

  /** 零闪屏热更新外观参数（主题/强调色/圆角/光学强度/动效档位）。 */
  public updateAppearance(patch: Partial<Omit<HomeStudioOptions, 'onRequestStats' | 'onRefreshQuota' | 'onSwitchSession'>>): void {
    if (this.disposed) return;
    this.opts = { ...this.opts, ...patch };
    if (!this.opts.enabled) {
      this.park();
      return;
    }
    if (this.styleEl) {
      const pal = resolveLayer2SurfacePalette(this.opts.themeMode, this.opts.isDark, this.opts.accentPreset);
      const accent = resolveAccentPalette(this.opts.accentPreset, this.opts.isDark);
      this.styleEl.textContent = buildHomeStudioCss(pal, accent, this.opts.cornerStyle, this.ambientScale());
    }
    if (this.active) {
      this.renderDynamicContent();
      this.drawSingleOrWake();
    }
  }

  /** 离开空白页时停靠卸载 DOM 并回收 Canvas VRAM（保留统计内存缓存以便秒开）。 */
  public park(): void {
    if (!this.active && !this.host) return;
    this.active = false;
    this.pointerActive = false;
    this.pointerStrength = 0;
    this.ripples = [];
    this.stopCanvasLoop();
    if (this.canvas) {
      // 显存归零回收（CanvasVramReclaimer 规范）
      this.canvas.width = 0;
      this.canvas.height = 0;
      this.canvasW = 0;
      this.canvasH = 0;
    }
    this.host?.remove();
    this.host = null;
    this.shadow = null;
    this.styleEl = null;
    this.canvas = null;
    this.ctx = null;
    this.shellEl = null;
    this.ctxStripEl = null;
    this.bodySlotEl = null;
    this.footBookEl = null;
    this.modeBtnEl = null;
    this.refreshBtnEl = null;
    this.rangesBoxEl = null;
    this.calmRect = null;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.park();
    while (this.cleanups.length > 0) {
      try {
        this.cleanups.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
    this.statsCache.clear();
  }

  public destroy(): void {
    this.dispose();
  }

  private ensureMounted(): void {
    if (this.host && this.host.isConnected) return;
    if (typeof document === 'undefined' || !document.body) return;
    document.getElementById(HOME_STUDIO_HOST_ID)?.remove();

    const host = document.createElement('div');
    host.id = HOME_STUDIO_HOST_ID;
    host.setAttribute('data-agy-prism-home-studio', '1');
    host.setAttribute('translate', 'no');
    host.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2;pointer-events:none;overflow:hidden;';

    const shadow = host.attachShadow({ mode: 'open' });
    const pal = resolveLayer2SurfacePalette(this.opts.themeMode, this.opts.isDark, this.opts.accentPreset);
    const accent = resolveAccentPalette(this.opts.accentPreset, this.opts.isDark);

    const styleEl = document.createElement('style');
    styleEl.textContent = buildHomeStudioCss(pal, accent, this.opts.cornerStyle, this.ambientScale());

    const canvas = document.createElement('canvas');
    canvas.className = 'hs-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const shell = document.createElement('section');
    shell.className = 'hs-shell';
    shell.setAttribute('aria-label', cdpT('新对话光学工作台', 'New Chat Optical Studio'));
    shell.innerHTML = this.buildStaticShellHtml(accent);

    shadow.appendChild(styleEl);
    shadow.appendChild(canvas);
    shadow.appendChild(shell);
    document.body.appendChild(host);

    this.host = host;
    this.shadow = shadow;
    this.styleEl = styleEl;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.shellEl = shell;
    this.ctxStripEl = shadow.querySelector<HTMLElement>('.hs-ctx-strip');
    this.bodySlotEl = shadow.querySelector<HTMLElement>('.hs-body-slot');
    this.footBookEl = shadow.querySelector<HTMLElement>('.hs-foot-book');
    this.modeBtnEl = shadow.querySelector<HTMLButtonElement>('.hs-mode-btn');
    this.refreshBtnEl = shadow.querySelector<HTMLButtonElement>('.hs-refresh-btn');
    this.rangesBoxEl = shadow.querySelector<HTMLElement>('.hs-ranges');

    this.bindShellControls();
  }

  private buildStaticShellHtml(accent: AccentPalette): string {
    const greeting = resolveTimeGreeting();
    const dateBadge = formatDateBadge();
    const isMinimal = this.viewMode === 'minimal';
    const hideRanges = this.activeTab === 'quotas' || this.activeTab === 'recent';
    return `
      <header class="hs-greeting">
        <div class="hs-greet-left">
          <span class="hs-logo" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M12 2.4L20.6 12L12 21.6L3.4 12L12 2.4Z" stroke="${accent.hex}" stroke-width="1.8" stroke-linejoin="round"/>
              <path d="M12 2.4V21.6M3.4 12H20.6" stroke="${accent.hex}" stroke-opacity="0.45" stroke-width="1.15"/>
              <circle cx="12" cy="12" r="2.2" fill="${accent.hex}"/>
            </svg>
          </span>
          <h1 class="hs-title">${escHtml(greeting)}</h1>
          <span class="hs-date-tag">${escHtml(dateBadge)}</span>
        </div>
        <div class="hs-greet-actions">
          <button type="button" class="hs-mode-btn" aria-pressed="${isMinimal ? 'true' : 'false'}" title="${escHtml(cdpT('切换工作台卡片或纯净星空留白', 'Toggle Studio panel or minimal canvas'))}">
            ${escHtml(isMinimal ? cdpT('展开工作台', 'Show Studio') : cdpT('纯净留白', 'Minimal'))}
          </button>
        </div>
      </header>
      <div class="hs-ctx-strip" aria-label="${escHtml(cdpT('工作区与实时状态', 'Workspace & Live Status'))}"></div>
      <div class="hs-card">
        <div class="hs-head">
          <div class="hs-tabs" role="tablist" aria-label="${escHtml(cdpT('工作台视图', 'Studio Views'))}">
            <button type="button" class="hs-tab" role="tab" data-tab="overview" aria-selected="${this.activeTab === 'overview' ? 'true' : 'false'}">${escHtml(cdpT('概览', 'Overview'))}</button>
            <button type="button" class="hs-tab" role="tab" data-tab="models" aria-selected="${this.activeTab === 'models' ? 'true' : 'false'}">${escHtml(cdpT('模型', 'Models'))}</button>
            <button type="button" class="hs-tab" role="tab" data-tab="quotas" aria-selected="${this.activeTab === 'quotas' ? 'true' : 'false'}">${escHtml(cdpT('模型配额', 'Quotas'))}</button>
            <button type="button" class="hs-tab" role="tab" data-tab="recent" aria-selected="${this.activeTab === 'recent' ? 'true' : 'false'}">${escHtml(cdpT('最近会话', 'Recent'))}</button>
          </div>
          <div class="hs-head-right">
            <div class="hs-ranges" style="display:${hideRanges ? 'none' : 'inline-flex'}">
              <button type="button" class="hs-range-btn${this.activeRange === '7d' ? ' is-active' : ''}" data-range="7d">${escHtml(cdpT('7天', '7D'))}</button>
              <button type="button" class="hs-range-btn${this.activeRange === '30d' ? ' is-active' : ''}" data-range="30d">${escHtml(cdpT('30天', '30D'))}</button>
              <button type="button" class="hs-range-btn${this.activeRange === 'all' ? ' is-active' : ''}" data-range="all">${escHtml(cdpT('全部', 'All'))}</button>
            </div>
            <button type="button" class="hs-refresh-btn" aria-label="${escHtml(cdpT('刷新统计数据', 'Refresh stats'))}" title="${escHtml(cdpT('刷新数据', 'Refresh'))}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36"/>
                <polyline points="21 3 21 9 15 9"/>
              </svg>
            </button>
          </div>
        </div>
        <div class="hs-body-slot"></div>
        <footer class="hs-foot">
          <span class="hs-foot-book"></span>
          <span class="hs-foot-note">${escHtml(cdpT('⌘K 极速切话 · 本机统计', '⌘K Switcher · Local stats'))}</span>
        </footer>
      </div>
    `;
  }

  private switchTab(nextTab: HomeStudioTab): void {
    if (nextTab === this.activeTab) return;
    this.activeTab = nextTab;
    writeLocalPref(HOME_STUDIO_TAB_STORAGE_KEY, nextTab);
    for (const b of this.shadow?.querySelectorAll<HTMLButtonElement>('.hs-tab') ?? []) {
      b.setAttribute('aria-selected', b.dataset.tab === nextTab ? 'true' : 'false');
    }
    if (this.rangesBoxEl) {
      this.rangesBoxEl.style.display = nextTab === 'quotas' || nextTab === 'recent' ? 'none' : 'inline-flex';
    }
    this.renderDynamicContent();
    if (nextTab === 'quotas') this.opts.onRefreshQuota?.();
    else if (nextTab !== 'recent') void this.ensureStatsLoaded(false);
    if (this.anchor) this.applyStageGeometry(this.anchor);
  }

  private bindShellControls(): void {
    if (!this.shadow) return;
    this.modeBtnEl?.addEventListener('click', () => {
      this.viewMode = this.viewMode === 'studio' ? 'minimal' : 'studio';
      writeLocalPref(HOME_STUDIO_MODE_STORAGE_KEY, this.viewMode);
      if (this.modeBtnEl) {
        const isMin = this.viewMode === 'minimal';
        this.modeBtnEl.setAttribute('aria-pressed', isMin ? 'true' : 'false');
        this.modeBtnEl.textContent = isMin ? cdpT('展开工作台', 'Show Studio') : cdpT('纯净留白', 'Minimal');
      }
      if (this.anchor) this.applyStageGeometry(this.anchor);
      this.drawSingleOrWake();
    });

    for (const tabBtn of this.shadow.querySelectorAll<HTMLButtonElement>('.hs-tab')) {
      tabBtn.addEventListener('click', () => {
        const nextTab = tabBtn.dataset.tab as HomeStudioTab | undefined;
        if (nextTab) this.switchTab(nextTab);
      });
    }

    for (const rangeBtn of this.shadow.querySelectorAll<HTMLButtonElement>('.hs-range-btn')) {
      rangeBtn.addEventListener('click', () => {
        const nextRange = rangeBtn.dataset.range as HomeStudioRange | undefined;
        if (!nextRange || nextRange === this.activeRange) return;
        this.activeRange = nextRange;
        writeLocalPref(HOME_STUDIO_RANGE_STORAGE_KEY, nextRange);
        for (const b of this.shadow?.querySelectorAll<HTMLButtonElement>('.hs-range-btn') ?? []) {
          b.classList.toggle('is-active', b.dataset.range === nextRange);
        }
        this.renderDynamicContent();
        void this.ensureStatsLoaded(false);
      });
    }

    this.refreshBtnEl?.addEventListener('click', () => {
      const now = Date.now();
      if (now - this.lastRefreshClickMs < 3500) return;
      this.lastRefreshClickMs = now;
      if (this.activeTab === 'quotas') {
        this.opts.onRefreshQuota?.();
      } else {
        void this.ensureStatsLoaded(true);
      }
    });

    // 语境胶囊与最近会话列表统一事件委托
    this.shellEl?.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      const gotoTab = target?.closest?.<HTMLElement>('[data-goto-tab]')?.dataset.gotoTab as HomeStudioTab | undefined;
      if (gotoTab) {
        if (this.viewMode === 'minimal') {
          this.viewMode = 'studio';
          writeLocalPref(HOME_STUDIO_MODE_STORAGE_KEY, this.viewMode);
          if (this.modeBtnEl) {
            this.modeBtnEl.setAttribute('aria-pressed', 'false');
            this.modeBtnEl.textContent = cdpT('纯净留白', 'Minimal');
          }
        }
        this.switchTab(gotoTab);
        return;
      }
      const sessionBtn = target?.closest?.<HTMLElement>('[data-open-session]');
      const cid = sessionBtn?.dataset.openSession;
      if (cid) {
        this.opts.onSwitchSession?.(cid);
      }
    });
  }

  private async ensureStatsLoaded(force: boolean): Promise<void> {
    const targetRange = this.activeRange;
    const cached = this.statsCache.get(targetRange);
    if (!force && cached && Date.now() - cached.fetchedAtMs < 45_000) {
      this.statsFailed = false;
      this.renderDynamicContent();
      return;
    }
    if (this.loadingStats && !force) return;
    this.loadingStats = true;
    this.statsFailed = false;
    this.refreshBtnEl?.classList.add('is-loading');
    try {
      const res = await this.opts.onRequestStats(targetRange);
      if (this.disposed) return;
      if (res && res.ok) {
        this.statsCache.set(targetRange, { data: res, fetchedAtMs: Date.now() });
        this.statsFailed = false;
      } else {
        this.statsFailed = true;
      }
    } catch {
      this.statsFailed = true;
    } finally {
      this.loadingStats = false;
      this.refreshBtnEl?.classList.remove('is-loading');
      if (this.active && !this.disposed) {
        this.renderDynamicContent();
        if (this.anchor) this.applyStageGeometry(this.anchor);
      }
    }
  }

  private applyStageGeometry(anchor: HomeStageAnchorRect): void {
    if (!this.host || !this.shellEl) return;
    const sw = Math.max(1, Math.round(anchor.stageWidth));
    const sh = Math.max(1, Math.round(anchor.stageHeight));
    this.host.style.left = `${Math.round(anchor.stageLeft)}px`;
    this.host.style.top = `${Math.round(anchor.stageTop)}px`;
    this.host.style.width = `${sw}px`;
    this.host.style.height = `${sh}px`;

    this.resizeCanvas(sw, sh);

    // 计算输入框中轴与上方可用安全净空（预留桌宠与宿主积雪条高度），宽屏舒展至 668px
    const composerLocalLeft = anchor.composerLeft - anchor.stageLeft;
    const composerCenterX = composerLocalLeft + anchor.composerWidth * 0.5;
    const preferredW = Math.max(anchor.composerWidth, Math.min(668, sw - 56));
    const maxCardW = Math.min(668, Math.max(292, Math.min(preferredW, sw - 40)));
    const availH = Math.max(0, anchor.composerTop - anchor.stageTop - MASCOT_CLEARANCE_PX);

    const hideCardByHeight = availH < 210 || this.viewMode === 'minimal';
    const compactMode = availH < 430;
    this.shellEl.dataset.hiddenCard = hideCardByHeight ? '1' : '0';
    this.shellEl.dataset.compact = compactMode ? '1' : '0';
    this.shellEl.dataset.narrow = maxCardW < 450 ? '1' : '0';

    if (availH < 84) {
      this.shellEl.style.display = 'none';
      this.calmRect = null;
      return;
    }
    this.shellEl.style.display = 'flex';
    this.shellEl.style.width = `${Math.round(maxCardW)}px`;

    const shellLeft = Math.round(Math.max(20, Math.min(sw - maxCardW - 20, composerCenterX - maxCardW * 0.5)));
    const measuredH = this.shellEl.offsetHeight || (hideCardByHeight ? 52 : compactMode ? 240 : 410);
    // 黄金视线上偏重心：略偏上留出下方地平线与桌宠呼吸空间
    const topSpace = Math.max(14, Math.min(availH - measuredH, Math.round((availH - measuredH) * 0.42)));
    const shellTop = Math.max(12, topSpace);
    this.shellEl.style.left = `${shellLeft}px`;
    this.shellEl.style.top = `${shellTop}px`;

    this.calmRect = {
      left: shellLeft - 28,
      top: shellTop - 18,
      right: shellLeft + maxCardW + 28,
      bottom: shellTop + measuredH + 22
    };
  }

  private renderContextStrip(): void {
    if (!this.ctxStripEl) return;
    const pills: string[] = [];
    const ws = (this.workspaceCtx.workspaceName || '').trim();
    if (ws) {
      pills.push(
        `<span class="hs-ctx-pill" title="${escHtml(cdpT(`当前工作区：${ws}`, `Workspace: ${ws}`))}"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg><span class="hs-ctx-label">${escHtml(ws)}</span></span>`
      );
    }
    const branch = (this.workspaceCtx.branch || '').trim();
    if (branch) {
      pills.push(
        `<span class="hs-ctx-pill is-mono" title="${escHtml(cdpT(`当前分支：${branch}`, `Branch: ${branch}`))}"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M6 8.5v7M18 8.5c0 4-6 3.5-12 7"/></svg><span class="hs-ctx-label">${escHtml(branch)}</span></span>`
      );
    }
    const primaryQuota = this.quotaGroups[0];
    if (primaryQuota) {
      const bucket = primaryQuota.primaryBucket ?? primaryQuota.buckets[0] ?? null;
      const pct = Math.max(0, Math.min(100, Math.round(bucket?.remainingPercent ?? 0)));
      const tone = pct <= 15 ? 'is-low' : pct <= 35 ? 'is-warn' : 'is-ok';
      pills.push(
        `<button type="button" class="hs-ctx-pill is-btn" data-goto-tab="quotas" title="${escHtml(cdpT('点击查看全部模型配额详情', 'View all model quotas'))}"><span class="hs-ctx-dot ${tone}" aria-hidden="true"></span><span class="hs-ctx-label">${escHtml(shortenModelName(primaryQuota.displayName))} · ${pct}%</span></button>`
      );
    }
    if (typeof this.workspaceCtx.totalSessions === 'number' && this.workspaceCtx.totalSessions > 0) {
      pills.push(
        `<button type="button" class="hs-ctx-pill is-btn" data-goto-tab="recent" title="${escHtml(cdpT('查看最近会话并快速续聊', 'View recent chats'))}"><span class="hs-ctx-label">${escHtml(cdpT(`本地 ${this.workspaceCtx.totalSessions} 个会话`, `${this.workspaceCtx.totalSessions} local chats`))}</span></button>`
      );
    }
    this.ctxStripEl.innerHTML = pills.join('');
  }

  private renderDynamicContent(): void {
    this.renderContextStrip();
    if (!this.bodySlotEl) return;
    const stats = this.statsCache.get(this.activeRange)?.data ?? null;

    if (this.footBookEl) {
      this.footBookEl.textContent = stats
        ? formatTokenBookMetaphor(stats.totalTokens)
        : this.statsFailed
          ? cdpT('静候新对话，随时开启一次深度思考', 'Ready for your next deep session')
          : cdpT('正在聚合本机光学工作台指标…', 'Gathering local workspace telemetry…');
    }

    if (this.activeTab === 'overview') {
      this.bodySlotEl.innerHTML = this.renderOverviewHtml(stats);
      this.bindHeatmapHover();
    } else if (this.activeTab === 'models') {
      this.bodySlotEl.innerHTML = this.renderModelsHtml(stats);
    } else if (this.activeTab === 'quotas') {
      this.bodySlotEl.innerHTML = this.renderQuotasHtml();
    } else {
      this.bodySlotEl.innerHTML = this.renderRecentTabHtml();
    }
  }

  private resolveRecentTone(state?: string): string {
    if (state === 'running' || state === 'unread_done') return 'active';
    if (state === 'waiting_input' || state === 'stalled') return 'warn';
    if (state === 'error') return 'danger';
    return 'ok';
  }

  private renderRecentItemsHtml(items: readonly HomeStudioRecentSession[], compact: boolean): string {
    const nowMs = Date.now();
    return items
      .map((s) => {
        const tone = this.resolveRecentTone(s.state);
        const rel = formatRelativeBrief(s.updatedAtMs, nowMs);
        const badge = s.folderName || s.projectLabel || '';
        return `
          <button type="button" class="hs-recent-item${compact ? ' is-compact' : ''}" data-open-session="${escHtml(s.conversationId)}" title="${escHtml(s.title)}">
            <span class="hs-r-dot" data-tone="${tone}" aria-hidden="true"></span>
            <span class="hs-r-main">
              <span class="hs-r-title">${escHtml(s.title)}</span>
              ${!compact && s.summary ? `<span class="hs-r-sub">${escHtml(s.summary)}</span>` : ''}
            </span>
            <span class="hs-r-meta">
              ${badge ? `<span class="hs-r-badge">${escHtml(badge)}</span>` : ''}
              ${rel ? `<span class="hs-r-time">${escHtml(rel)}</span>` : ''}
            </span>
          </button>`;
      })
      .join('');
  }

  private renderOverviewHtml(stats: HomeStudioStatsPayload | null): string {
    const recentList = (this.workspaceCtx.recentSessions ?? []).slice(0, 3);
    const recentBlockHtml =
      recentList.length > 0
        ? `<div class="hs-recent-box">
            <div class="hs-recent-head">
              <span>${escHtml(cdpT('最近继续 · 一键续聊', 'Resume Recent'))}</span>
              <button type="button" class="hs-recent-more-btn" data-goto-tab="recent">${escHtml(cdpT('查看全部 →', 'All →'))}</button>
            </div>
            <div class="hs-recent-list">${this.renderRecentItemsHtml(recentList, true)}</div>
          </div>`
        : '';

    if (!stats && !this.statsFailed) {
      const skelCards = Array.from({ length: 6 })
        .map(
          () => `
          <div class="hs-kpi">
            <span class="hs-kpi-label"><span class="hs-skel" style="width:46%;height:10px"></span></span>
            <span class="hs-kpi-val"><span class="hs-skel"></span></span>
            <span class="hs-kpi-sub"><span class="hs-skel" style="width:55%;height:9px"></span></span>
          </div>`
        )
        .join('');
      return `<div class="hs-kpis">${skelCards}</div>${recentBlockHtml}`;
    }

    const safeStats: HomeStudioStatsPayload = stats ?? {
      ok: true,
      range: this.activeRange,
      generatedAtMs: Date.now(),
      activeSessions: this.workspaceCtx.totalSessions ?? 0,
      totalRequests: 0,
      totalTokens: 0,
      totalInputTokens: 0,
      totalCacheReadTokens: 0,
      totalOutputTokens: 0,
      overallCacheHitRate: 0,
      estimatedTotalCostUsd: 0,
      activeDaysCount: 0,
      currentStreakDays: 0,
      heatmap26w: [],
      trend14d: [],
      topModels: []
    };

    const topModel = safeStats.topModels[0];
    const kpis = [
      {
        label: cdpT('累计 Token', 'Total Tokens'),
        val: formatCompactTokens(safeStats.totalTokens),
        sub: `${cdpT('入', 'In')} ${formatCompactTokens(safeStats.totalInputTokens + safeStats.totalCacheReadTokens)} · ${cdpT('出', 'Out')} ${formatCompactTokens(safeStats.totalOutputTokens)}`,
        cls: 'is-accent'
      },
      {
        label: cdpT('对话 / 请求', 'Chats / Reqs'),
        val: `${safeStats.activeSessions} / ${safeStats.totalRequests}`,
        sub: `${cdpT('估算', 'Est.')} ${formatCompactCost(safeStats.estimatedTotalCostUsd)}`,
        cls: ''
      },
      {
        label: cdpT('缓存命中率', 'Cache Hit'),
        val: `${safeStats.overallCacheHitRate.toFixed(1)}%`,
        sub: `${cdpT('命中', 'Cached')} ${formatCompactTokens(safeStats.totalCacheReadTokens)}`,
        cls: safeStats.overallCacheHitRate >= 40 ? 'is-ok' : ''
      },
      {
        label: cdpT('活跃天数', 'Active Days'),
        val: `${safeStats.activeDaysCount}${cdpT(' 天', 'd')}`,
        sub: safeStats.currentStreakDays > 0 ? cdpT(`连续活跃 ${safeStats.currentStreakDays} 天`, `${safeStats.currentStreakDays}d streak`) : cdpT('保持节奏', 'Steady pace'),
        cls: ''
      },
      {
        label: cdpT('主力模型', 'Top Model'),
        val: topModel ? shortenModelName(topModel.modelName) : (this.workspaceCtx.activeModelName ? shortenModelName(this.workspaceCtx.activeModelName) : '—'),
        sub: topModel ? `${cdpT('占比', 'Share')} ${topModel.sharePercent.toFixed(0)}% · ${topModel.requests} req` : cdpT('就绪待命', 'Ready'),
        cls: ''
      },
      {
        label: cdpT('统计周期', 'Window'),
        val: this.activeRange === '7d' ? cdpT('近 7 天', 'Last 7d') : this.activeRange === '30d' ? cdpT('近 30 天', 'Last 30d') : cdpT('全部历史', 'All Time'),
        sub: safeStats.heatmap26w.length > 0 ? `${safeStats.heatmap26w[0].date.slice(5)} → ${safeStats.heatmap26w[safeStats.heatmap26w.length - 1].date.slice(5)}` : formatDateBadge(),
        cls: ''
      }
    ];

    const cellsHtml = safeStats.heatmap26w
      .map(
        (d) =>
          `<span class="hs-cell" data-lv="${d.level}" data-date="${escHtml(d.date)}" data-tok="${escHtml(formatCompactTokens(d.tokens))}" data-req="${d.requests}"></span>`
      )
      .join('');

    return `
      <div class="hs-kpis">
        ${kpis
          .map(
            (k) => `
          <div class="hs-kpi">
            <span class="hs-kpi-label">${escHtml(k.label)}</span>
            <span class="hs-kpi-val ${k.cls}" title="${escHtml(k.val)}">${escHtml(k.val)}</span>
            <span class="hs-kpi-sub" title="${escHtml(k.sub)}">${escHtml(k.sub)}</span>
          </div>`
          )
          .join('')}
      </div>
      ${
        safeStats.heatmap26w.length > 0
          ? `<div class="hs-heat-box">
              <div class="hs-heat-head">
                <span>${escHtml(cdpT('近 26 周活跃热力图', '26-Week Activity Heatmap'))}</span>
                <span class="hs-heat-tip">${escHtml(cdpT('悬停格子查看当日用量', 'Hover cell for daily usage'))}</span>
              </div>
              <div class="hs-heat-grid" role="img" aria-label="${escHtml(cdpT('26 周活跃热力图', '26-week activity heatmap'))}">${cellsHtml}</div>
            </div>`
          : ''
      }
      ${recentBlockHtml}
    `;
  }

  private renderRecentTabHtml(): string {
    const items = (this.workspaceCtx.recentSessions ?? []).slice(0, 6);
    if (items.length === 0) {
      return `<div class="hs-empty">${escHtml(cdpT('暂无最近历史会话，直接在下方开启全新对话吧', 'No recent chats yet — start a new conversation below'))}</div>`;
    }
    return `<div class="hs-recent-list">${this.renderRecentItemsHtml(items, false)}</div>`;
  }

  private bindHeatmapHover(): void {
    const grid = this.bodySlotEl?.querySelector<HTMLElement>('.hs-heat-grid');
    const tip = this.bodySlotEl?.querySelector<HTMLElement>('.hs-heat-tip');
    if (!grid || !tip) return;
    const defaultText = cdpT('悬停格子查看当日用量', 'Hover cell for daily usage');
    grid.addEventListener('pointerover', (ev) => {
      const cell = (ev.target as HTMLElement | null)?.closest?.<HTMLElement>('.hs-cell');
      if (!cell) return;
      const date = cell.dataset.date || '';
      const tok = cell.dataset.tok || '0';
      const req = cell.dataset.req || '0';
      tip.textContent = `${date} · ${tok} tokens · ${req} req`;
    });
    grid.addEventListener('pointerleave', () => {
      tip.textContent = defaultText;
    });
  }

  private renderModelsHtml(stats: HomeStudioStatsPayload | null): string {
    if (!stats) {
      return `<div class="hs-empty">${escHtml(cdpT('正在加载模型分布…', 'Loading model distribution…'))}</div>`;
    }
    const bars = stats.trend14d.slice(-14);
    const maxTok = Math.max(1, ...bars.map((b) => b.tokens));
    const barsHtml =
      bars.length > 0
        ? `<div class="hs-trend-bars" aria-label="${escHtml(cdpT('近 14 周期用量趋势', 'Recent usage trend'))}">
            ${bars
              .map((b) => {
                const hPct = b.tokens > 0 ? Math.max(8, Math.round((b.tokens / maxTok) * 100)) : 5;
                return `<div class="hs-bar-col" title="${escHtml(`${b.label}: ${formatCompactTokens(b.tokens)} (${b.requests} req)`)}"><span class="hs-bar-fill" style="height:${hPct}%"></span></div>`;
              })
              .join('')}
          </div>`
        : '';

    const colors = this.opts.isDark ? MODEL_SERIES_COLORS_DARK : MODEL_SERIES_COLORS_LIGHT;
    const rowsHtml =
      stats.topModels.length > 0
        ? `<div class="hs-model-list">
            ${stats.topModels
              .slice(0, 5)
              .map((m, idx) => {
                const color = colors[idx % colors.length];
                return `
                  <div class="hs-model-row">
                    <span class="hs-m-dot" style="background:${color}"></span>
                    <span class="hs-m-name" title="${escHtml(m.modelName)}">${escHtml(shortenModelName(m.modelName))}</span>
                    <span class="hs-m-bar" aria-hidden="true"><span class="hs-m-bar-fill" style="width:${Math.max(4, Math.min(100, Math.round(m.sharePercent)))}%;background:${color}"></span></span>
                    <span class="hs-m-meta">${escHtml(formatCompactTokens(m.totalTokens))} · ${m.cacheHitRate.toFixed(0)}% cache</span>
                    <span class="hs-m-pct">${m.sharePercent.toFixed(0)}%</span>
                  </div>`;
              })
              .join('')}
          </div>`
        : `<div class="hs-empty">${escHtml(cdpT('当前统计周期内暂无模型调用记录', 'No model calls in this range'))}</div>`;

    return `${barsHtml}${rowsHtml}`;
  }

  private renderQuotasHtml(): string {
    if (this.quotaGroups.length === 0) {
      return `<div class="hs-empty">${escHtml(cdpT('等待本机配额遥测同步中…', 'Waiting for local quota telemetry…'))}</div>`;
    }
    return `
      <div class="hs-quota-grid">
        ${this.quotaGroups
          .slice(0, 6)
          .map((g) => {
            const primary = g.primaryBucket ?? g.buckets[0] ?? null;
            const pct = Math.max(0, Math.min(100, Math.round(primary?.remainingPercent ?? 0)));
            const tone = pct <= 15 ? 'is-low' : pct <= 35 ? 'is-warn' : 'is-ok';
            const badge =
              pct <= 15
                ? cdpT('偏低', 'Low')
                : pct <= 35
                  ? cdpT('偏紧', 'Tight')
                  : cdpT('充裕', 'Healthy');
            const eta = formatResetEta(primary?.resetAtMs, primary?.resetTime);
            const winTags =
              g.buckets.length > 1
                ? g.buckets
                    .slice(0, 2)
                    .map((b) => `${b.window === 'weekly' ? cdpT('周', '7d') : b.window} ${Math.round(b.remainingPercent)}%`)
                    .join(' · ')
                : primary?.window
                  ? `${primary.window === 'weekly' ? cdpT('周窗口', 'Weekly') : primary.window}`
                  : cdpT('配额池', 'Pool');
            return `
              <div class="hs-quota-card">
                <div class="hs-q-top">
                  <span class="hs-q-name" title="${escHtml(g.displayName)}">${escHtml(g.displayName)}</span>
                  <span class="hs-q-pill ${tone}">${escHtml(badge)} · ${pct}%</span>
                </div>
                <div class="hs-q-track"><div class="hs-q-fill ${tone}" style="width:${pct}%"></div></div>
                <div class="hs-q-foot">
                  <span>${escHtml(winTags)}</span>
                  <span>${escHtml(eta ? cdpT(`${eta} 后重置`, `Resets in ${eta}`) : cdpT('实时同步', 'Live'))}</span>
                </div>
              </div>`;
          })
          .join('')}
      </div>`;
  }

  private resizeCanvas(w: number, h: number): void {
    if (!this.canvas || !this.ctx) return;
    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const budgetDpr = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, w * h));
    const nextDpr = Math.max(0.75, Math.min(rawDpr, 1.25, budgetDpr));
    const pw = Math.max(1, Math.round(w * nextDpr));
    const ph = Math.max(1, Math.round(h * nextDpr));
    this.canvasW = w;
    this.canvasH = h;
    this.canvasDpr = nextDpr;
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    this.ctx.setTransform(this.canvasDpr, 0, 0, this.canvasDpr, 0, 0);
  }

  private drawSingleOrWake(): void {
    if (!this.active || !this.ctx || !this.canvas) return;
    if (!this.isAnimated()) {
      this.stopCanvasLoop();
      this.drawOpticalCanvas(performance.now(), 1);
      return;
    }
    this.ensureCanvasLoop();
  }

  private ensureCanvasLoop(): void {
    if (this.disposed || !this.active || !this.ctx || document.hidden || this.rafId !== null) return;
    const step = (now: number) => {
      if (this.disposed || !this.active || document.hidden) {
        this.stopCanvasLoop();
        return;
      }
      if (now - this.lastFrameMs < MIN_FRAME_MS) {
        this.rafId = window.requestAnimationFrame(step);
        return;
      }
      this.lastFrameMs = now;
      const introProgress = Math.min(1, Math.max(0, (now - this.introStartMs) / INTRO_DURATION_MS));
      const easedIntro = 1 - Math.pow(1 - introProgress, 3);
      const keepAlive = this.drawOpticalCanvas(now, easedIntro);
      if (keepAlive) {
        this.rafId = window.requestAnimationFrame(step);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = window.requestAnimationFrame(step);
  }

  private stopCanvasLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /** 绘制多层棱镜星云穹顶 + 穹顶弧轨 + 透视地平经纬网 + 静态星尘 + 护字星阵 + 指针波纹。 */
  private drawOpticalCanvas(now: number, introFactor: number): boolean {
    const ctx = this.ctx;
    const w = this.canvasW;
    const h = this.canvasH;
    if (!ctx || w <= 0 || h <= 0) return false;

    ctx.clearRect(0, 0, w, h);

    const isDark = this.opts.isDark;
    const accent = resolveAccentPalette(this.opts.accentPreset, isDark);
    const ambient = Math.max(0.28, this.ambientScale());
    const anchor = this.anchor;
    const horizonY = anchor ? Math.min(h, Math.max(h * 0.56, anchor.composerBottom - anchor.stageTop)) : h;
    const centerX = anchor
      ? Math.max(w * 0.25, Math.min(w * 0.75, anchor.composerLeft - anchor.stageLeft + anchor.composerWidth * 0.5))
      : w * 0.5;

    if (this.ambientScale() > 0.01) {
      // 1. 顶空双色棱镜星云穹顶（驱散纯黑死寂，赋予通透深空光学纵深）
      ctx.save();
      const leftCloud = ctx.createRadialGradient(w * 0.18, h * 0.14, 10, w * 0.18, h * 0.14, Math.max(w * 0.52, h * 0.54));
      leftCloud.addColorStop(0, `rgba(${accent.rgb}, ${((isDark ? 0.20 : 0.12) * ambient * introFactor).toFixed(3)})`);
      leftCloud.addColorStop(0.48, `rgba(${accent.rgb2}, ${((isDark ? 0.085 : 0.055) * ambient * introFactor).toFixed(3)})`);
      leftCloud.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = leftCloud;
      ctx.fillRect(0, 0, w, h);

      const rightCloud = ctx.createRadialGradient(w * 0.84, h * 0.26, 8, w * 0.84, h * 0.26, Math.max(w * 0.46, h * 0.48));
      rightCloud.addColorStop(0, `rgba(${accent.rgb2}, ${((isDark ? 0.17 : 0.10) * ambient * introFactor).toFixed(3)})`);
      rightCloud.addColorStop(0.52, `rgba(${accent.rgb}, ${((isDark ? 0.06 : 0.04) * ambient * introFactor).toFixed(3)})`);
      rightCloud.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rightCloud;
      ctx.fillRect(0, 0, w, h);

      // 1.5 穹顶微弧轨道与对角棱镜折射微束（克制精密光学语言）
      const rayGrad = ctx.createLinearGradient(w * 0.12, 0, w * 0.78, h * 0.65);
      rayGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      rayGrad.addColorStop(0.45, `rgba(${accent.rgb}, ${((isDark ? 0.065 : 0.045) * ambient * introFactor).toFixed(3)})`);
      rayGrad.addColorStop(0.62, `rgba(${accent.rgb2}, ${((isDark ? 0.055 : 0.035) * ambient * introFactor).toFixed(3)})`);
      rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(w * 0.04, 0);
      ctx.lineTo(w * 0.28, 0);
      ctx.lineTo(w * 0.86, h * 0.68);
      ctx.lineTo(w * 0.62, h * 0.68);
      ctx.closePath();
      ctx.fill();

      const arcRadius = Math.max(w * 0.68, h * 0.92);
      ctx.strokeStyle = `rgba(${accent.rgb}, ${((isDark ? 0.14 : 0.11) * ambient * introFactor).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(centerX, horizonY + arcRadius * 0.56, arcRadius, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();

      ctx.strokeStyle = `rgba(${accent.rgb2}, ${((isDark ? 0.095 : 0.08) * ambient * introFactor).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(centerX, horizonY + arcRadius * 0.56, arcRadius * 0.86, Math.PI * 1.22, Math.PI * 1.78);
      ctx.stroke();
      ctx.restore();

      // 2. 底部光学地平线极光 + 透视经纬网格（承托底部输入框与像素桌宠）
      const reach = Math.max(190, h * (0.38 + 0.14 * introFactor));
      const spreadX = Math.max(300, w * 0.58);

      ctx.save();
      const mainGrad = ctx.createRadialGradient(centerX, horizonY + 14, 12, centerX, horizonY + 14, Math.max(reach, spreadX));
      const coreAlpha = (isDark ? 0.34 : 0.21) * ambient * introFactor;
      const midAlpha = (isDark ? 0.16 : 0.11) * ambient * introFactor;
      mainGrad.addColorStop(0, `rgba(${accent.rgb}, ${coreAlpha.toFixed(3)})`);
      mainGrad.addColorStop(0.42, `rgba(${accent.rgb2}, ${midAlpha.toFixed(3)})`);
      mainGrad.addColorStop(0.78, `rgba(${accent.rgb}, ${(midAlpha * 0.32).toFixed(3)})`);
      mainGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mainGrad;
      ctx.fillRect(0, Math.max(0, horizonY - reach * 1.18), w, reach * 1.32);

      // 透视水平纬线 + 对称收敛经线
      const gridTop = Math.max(0, horizonY - reach * 0.72);
      const hLines = 5;
      for (let i = 0; i < hLines; i++) {
        const t = (i + 1) / hLines;
        const y = gridTop + (horizonY - gridTop) * Math.pow(t, 1.55);
        const lineAlpha = (isDark ? 0.13 : 0.09) * t * ambient * introFactor;
        const g = ctx.createLinearGradient(centerX - spreadX, y, centerX + spreadX, y);
        g.addColorStop(0, 'rgba(0, 0, 0, 0)');
        g.addColorStop(0.22, `rgba(${accent.rgb}, ${lineAlpha.toFixed(3)})`);
        g.addColorStop(0.5, `rgba(${accent.rgb2}, ${(lineAlpha * 1.35).toFixed(3)})`);
        g.addColorStop(0.78, `rgba(${accent.rgb}, ${lineAlpha.toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(centerX - spreadX, y);
        ctx.lineTo(centerX + spreadX, y);
        ctx.stroke();
      }
      const rayCount = 8;
      for (let i = -rayCount; i <= rayCount; i++) {
        const ratio = i / rayCount;
        const xTop = centerX + ratio * spreadX * 0.56;
        const xBot = centerX + ratio * spreadX * 1.18;
        const edgeFade = Math.max(0, 1 - Math.abs(ratio) * 0.88);
        const rayAlpha = (isDark ? 0.11 : 0.08) * edgeFade * ambient * introFactor;
        if (rayAlpha < 0.01) continue;
        const vg = ctx.createLinearGradient(xTop, gridTop, xBot, horizonY);
        vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vg.addColorStop(0.55, `rgba(${accent.rgb}, ${(rayAlpha * 0.7).toFixed(3)})`);
        vg.addColorStop(1, `rgba(${accent.rgb2}, ${rayAlpha.toFixed(3)})`);
        ctx.strokeStyle = vg;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(xTop, gridTop);
        ctx.lineTo(xBot, horizonY);
        ctx.stroke();
      }

      // 细棱镜地平脊线，托举输入框底部视觉焦点
      const ridgeGrad = ctx.createLinearGradient(centerX - spreadX * 0.82, horizonY, centerX + spreadX * 0.82, horizonY);
      ridgeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      ridgeGrad.addColorStop(0.25, `rgba(${accent.rgb}, ${(coreAlpha * 0.56).toFixed(3)})`);
      ridgeGrad.addColorStop(0.5, `rgba(${accent.rgb2}, ${(coreAlpha * 0.85).toFixed(3)})`);
      ridgeGrad.addColorStop(0.75, `rgba(${accent.rgb}, ${(coreAlpha * 0.56).toFixed(3)})`);
      ridgeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ridgeGrad;
      ctx.fillRect(0, Math.max(0, horizonY - 42), w, 42);
      ctx.restore();

      // 2.5 透视半调点阵（靠近底部清晰、向上柔和渐隐）
      const dotSpacingX = 22;
      const dotSpacingY = 20;
      const bandTop = Math.max(0, horizonY - reach * 0.92);
      const maxDotAlpha = (isDark ? 0.28 : 0.20) * ambient * introFactor;
      for (let gy = horizonY - 10; gy >= bandTop; gy -= dotSpacingY) {
        const yRatio = 1 - (horizonY - gy) / Math.max(1, horizonY - bandTop);
        const yWeight = yRatio * yRatio;
        if (yWeight < 0.04) continue;
        for (let gx = (centerX % dotSpacingX); gx < w; gx += dotSpacingX) {
          const xDist = Math.abs(gx - centerX) / Math.max(1, w * 0.52);
          const xWeight = Math.max(0, 1 - xDist * xDist * 0.92);
          const alpha = maxDotAlpha * yWeight * xWeight;
          if (alpha < 0.012) continue;
          const r = 0.85 + yWeight * 1.1;
          ctx.fillStyle = `rgba(${accent.rgb}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(gx, gy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2.8 确定性静谧星尘与棱镜十字星芒（0fps 零动画开销）
      ctx.save();
      const calm = this.calmRect;
      for (let i = 0; i < 28; i++) {
        const sx = ((Math.sin(i * 127.1 + 31.7) * 43758.5453) % 1 + 1) % 1;
        const sy = ((Math.sin(i * 269.5 + 18.3) * 19384.2197) % 1 + 1) % 1;
        const px = 28 + sx * Math.max(1, w - 56);
        const py = 24 + sy * Math.max(1, horizonY - 40);
        if (calm && px >= calm.left && px <= calm.right && py >= calm.top && py <= calm.bottom) continue;
        const starAlpha = (isDark ? 0.26 + (i % 4) * 0.08 : 0.16 + (i % 4) * 0.05) * ambient * introFactor;
        const rgb = i % 3 === 0 ? accent.rgb : i % 3 === 1 ? accent.rgb2 : isDark ? '226, 236, 255' : '71, 85, 105';
        const rad = i % 5 === 0 ? 1.8 : 1.05;
        ctx.fillStyle = `rgba(${rgb}, ${starAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
        if (i % 7 === 0) {
          ctx.strokeStyle = `rgba(${rgb}, ${(starAlpha * 0.65).toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(px - 5, py);
          ctx.lineTo(px + 5, py);
          ctx.moveTo(px, py - 5);
          ctx.lineTo(px, py + 5);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. 更新指针折射强度
    const targetPtr = this.pointerActive && now - this.lastActivityMs < IDLE_SLEEP_MS ? 1 : 0;
    this.pointerStrength += (targetPtr - this.pointerStrength) * (targetPtr > this.pointerStrength ? 0.26 : 0.16);
    if (this.pointerStrength < 0.008) this.pointerStrength = 0;

    // 4. 稀疏等宽光学字符星阵（四周 6% 羽化 + 前景卡片 Calm Zone 静谧保护区）
    if (this.ambientScale() > 0.01) {
      const cellX = 40;
      const cellY = 30;
      const edgeX = Math.max(24, w * 0.06);
      const edgeY = Math.max(24, h * 0.06);
      const baseAlpha = (isDark ? 0.165 : 0.135) * ambient * introFactor;
      const calm = this.calmRect;
      const ptrRadius = 195;
      ctx.save();
      ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      let rowIdx = 0;
      for (let gy = 20; gy < h - 14; gy += cellY, rowIdx++) {
        const ey = Math.min(1, gy / edgeY, (h - gy) / edgeY);
        let colIdx = 0;
        for (let gx = 24; gx < w - 16; gx += cellX, colIdx++) {
          const ex = Math.min(1, gx / edgeX, (w - gx) / edgeX);
          const edgeFade = ex * ey;
          if (edgeFade < 0.08) continue;

          // 静谧保护区：前景 Studio 卡片与标题周围衰减字符对比度，护字不杂乱
          let calmAtten = 1;
          if (calm && gx >= calm.left && gx <= calm.right && gy >= calm.top && gy <= calm.bottom) {
            calmAtten = 0.24;
          }

          let ptrBoost = 0;
          if (this.pointerStrength > 0.02) {
            const dist = Math.hypot(gx - this.pointerX, gy - this.pointerY);
            if (dist < ptrRadius) {
              const f = 1 - dist / ptrRadius;
              ptrBoost = f * f * this.pointerStrength;
            }
          }

          const hash = (rowIdx * 31 + colIdx * 17) % OPTICAL_GLYPHS.length;
          const glyph = OPTICAL_GLYPHS[hash];
          const alpha = Math.min(0.72, (baseAlpha + ptrBoost * (isDark ? 0.36 : 0.28)) * edgeFade * calmAtten);
          if (alpha < 0.014) continue;

          ctx.fillStyle =
            ptrBoost > 0.18
              ? `rgba(${(rowIdx + colIdx) % 2 === 0 ? accent.rgb : accent.rgb2}, ${alpha.toFixed(3)})`
              : isDark
                ? `rgba(186, 204, 232, ${alpha.toFixed(3)})`
                : `rgba(71, 85, 105, ${alpha.toFixed(3)})`;
          ctx.fillText(glyph, gx, gy);
        }
      }
      ctx.restore();
    }

    // 5. 指针柔和棱镜光晕
    if (this.pointerStrength > 0.02 && ambient > 0.01) {
      const grad = ctx.createRadialGradient(this.pointerX, this.pointerY, 4, this.pointerX, this.pointerY, 170);
      grad.addColorStop(0, `rgba(${accent.rgb}, ${((isDark ? 0.11 : 0.08) * this.pointerStrength * ambient).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(${accent.rgb2}, ${((isDark ? 0.05 : 0.035) * this.pointerStrength * ambient).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.pointerX, this.pointerY, 170, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. 点击空白区扩散光学双环波纹
    let hasRipples = false;
    if (this.ripples.length > 0) {
      const alive: HomeRippleWave[] = [];
      for (const rp of this.ripples) {
        const elapsed = now - rp.bornMs;
        if (elapsed >= rp.durationMs) continue;
        alive.push(rp);
        hasRipples = true;
        const t = elapsed / rp.durationMs;
        const eased = 1 - Math.pow(1 - t, 3);
        const radius = 10 + eased * rp.maxRadius;
        const alpha = (1 - t) * (1 - t) * (isDark ? 0.42 : 0.30);
        ctx.save();
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(0.6, 1.8 - t * 1.0);
        ctx.strokeStyle = `rgba(${accent.rgb}, ${alpha.toFixed(3)})`;
        ctx.stroke();
        if (t < 0.78) {
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, radius * 0.68, 0, Math.PI * 2);
          ctx.lineWidth = 0.9;
          ctx.strokeStyle = `rgba(${accent.rgb2}, ${(alpha * 0.72).toFixed(3)})`;
          ctx.stroke();
        }
        ctx.restore();
      }
      this.ripples = alive;
    }

    return introFactor < 1 || this.pointerStrength > 0.008 || hasRipples;
  }
}
