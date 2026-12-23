// 原创桌面光学宠物伴侣（Prism Mascot v2）
// 100% 独立原创 2D Canvas 角色绘制（8 物种 + 最多 6 宠自适应同台 + 36 种原创互动剧本），Shadow DOM 物理隔离，停靠输入框正上沿安全区
// 升级亮点：
// 1. 任务运行期间（thinking / running_tool / waiting_subagent / working）强制保持清醒、绝不进入睡眠！
// 2. 细粒度会话任务状态实时可视化回馈（思考轨道、工具火花、雷达信号、庆祝高跳礼花、低额度/高上下文预警、报错安抚）
// 3. 最多 6 宠宽度自适应同台与 36 种趣味剧本：贴贴、能量球接力、老鹰捉小鸡、康加舞、圆舞曲、拔河、多米诺、全家福、流星雨、杂技、躲猫猫、代码评审、下午茶、彩虹冲刺、打哈欠、蹦迪舞池、彩虹拱桥、星海钓鱼、聚光灯独舞、星夜篝火、量子传送门、放风筝、追激光点、极速站会、围剿野生Bug、烫手火球、弹簧床、叠罗汉、抢椅子、纸飞机、太极操等
// 4. 内置轻量宠物聊汇微窗（双击或点 ✦ 按钮/右键菜单唤起）：支持调用最低成本默认模型汇总当前进度、今日用量快报或自由互动对话

import { cdpT } from '../i18n/cdp-i18n.js';
import { resolveCliModelAndEffort } from '../shared/auto-title-models.js';
import type { AutoTitleEffort, MascotSpecies } from '../shared/types.js';
import { scanVisibleOverlayPortals, type VisibleOverlayScanResult } from './prism-fx.js';

export type MascotMoodState =
  | 'idle'
  | 'thinking'
  | 'running_tool'
  | 'waiting_subagent'
  | 'working'
  | 'celebrate'
  | 'low_quota'
  | 'high_ctx'
  | 'error';

export type MascotQuickAskKind = 'session_summary' | 'today_brief' | 'cheer' | 'custom';

export interface MascotOptions {
  species: MascotSpecies;
  duo: boolean;
  roster?: MascotSpecies[];
  model?: string;
  effort?: AutoTitleEffort;
  isDark: boolean;
  animated: boolean;
  /** 可选：原生 /theme 宿主主色 RGB，用于渲染柔和环境边缘轮廓光 */
  hostAccentRgb?: readonly [number, number, number] | null;
  /** 关闭快聊仅移除问答入口，保留宠物展示、投喂和气泡互动。 */
  quickChatEnabled?: boolean;
  /** 快聊等待回复超时上限（毫秒），超时后自动解锁输入并提示重试 */
  chatTimeoutMs?: number;
  /** 打开快聊窗时触发后端零 Token 预热常驻流式 Worker，缩短首字等待时间 */
  onWarmupAssistant?: (payload: { model: string; effort: AutoTitleEffort }) => void;
  onAskAssistant?: (payload: {
    requestId: string;
    kind: MascotQuickAskKind;
    species: MascotSpecies;
    duo: boolean;
    roster: MascotSpecies[];
    question?: string;
    model?: string;
    effort?: AutoTitleEffort;
  }) => void;
}

export type MascotToolVisualKind = 'code' | 'search' | 'command' | 'subagent' | 'generic';

export type MascotProgressEventKind =
  | 'none'
  | 'step_advance'
  | 'halfway'
  | 'sprint'
  | 'turbo_stream'
  | 'cache_boost'
  | 'context_fresh'
  | 'context_high'
  | 'grand_celebrate'
  | 'error_comfort';

export interface MascotProgressCue {
  phase: 'idle' | 'thinking' | 'running_tool' | 'waiting_subagent' | 'paused' | 'completed' | 'error';
  completedSteps: number;
  totalSteps: number;
  percent: number | null;
  toolCallCount: number;
  toolName?: string;
  headline?: string;
  streamingTps?: number | null;
  contextUsagePercent?: number;
  cacheHitRate?: number;
  generationCount?: number;
  isNewChat?: boolean;
}

interface PetActor {
  id: number;
  species: MascotSpecies;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  phase: number;
  blinkTimer: number;
  pokeCount: number;
  comboCount: number;
  lastPokeAt: number;
  sulkUntil: number;
  happyUntil: number;
  dragging: boolean;
  bubbleText: string;
  bubbleUntil: number;
  bubbleAt: number;
  scale: number;
  scaleX: number;
  scaleY: number;
  tilt: number;
  spin: number;
  spinVel: number;
  shakeUntil: number;
  petStrokeDist: number;
  lastStrokeX: number;
  lastStrokeAt: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  r: number;
  life: number;
  kind: 'star' | 'heart' | 'zzz' | 'bubble' | 'spark' | 'confetti' | 'sweat' | 'note' | 'code' | 'petal' | 'bolt';
  glyph?: string;
}

interface StageRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
}

interface FloatingBadge {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

interface EnergyOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetActorIdx: number;
  bouncesLeft: number;
  color: string;
  hot?: boolean;
  trail: Array<{ x: number; y: number }>;
}

export const MASCOT_SOCIAL_SCRIPTS = [
  'boop',
  'toss',
  'chase',
  'cheer_duo',
  'wave_jump',
  'sing',
  'stretch',
  'firework_show',
  'conga',
  'orbit_dance',
  'hide_peek',
  'coffee_break',
  'code_review',
  'acrobatics',
  'meteor_wish',
  'rainbow_parade',
  'domino_hop',
  'group_photo',
  'tug_of_war',
  'nap_yawn',
  'disco_party',
  'rainbow_bridge',
  'fishing_pond',
  'spotlight_solo',
  'campfire_story',
  'magic_portal',
  'kite_fly',
  'laser_chase',
  'standup_meeting',
  'bug_hunt',
  'hot_potato',
  'trampoline',
  'pyramid_cheer',
  'musical_chairs',
  'paper_plane',
  'tai_chi'
] as const;

export type MascotSocialScriptKind = (typeof MASCOT_SOCIAL_SCRIPTS)[number];

interface StageMeteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  color: string;
  life: number;
}

interface SocialScript {
  id: number;
  kind: MascotSocialScriptKind;
  untilMs: number;
  phase: number;
  spoken: boolean;
  stage: number;
  flashAlpha: number;
  tugOffset: number;
  tugSnapped: boolean;
  pairIndices?: [number, number];
  leaderIdx?: number;
  paradeDir?: 1 | -1;
  propX?: number;
  propY?: number;
  propVx?: number;
  propVy?: number;
  propActive?: boolean;
  propPhase?: number;
  chairXs?: number[];
  portalCool?: Record<number, number>;
  planeTrail?: Array<{ x: number; y: number }>;
}

export interface MascotStageLayout {
  stageW: number;
  minGap: number;
  boopGap: number;
  slots: Array<{ x: number; scale: number }>;
}

const ALL_SPECIES: MascotSpecies[] = [
  'prism-sprite',
  'quantum-fox',
  'astro-owl',
  'crystal-slime',
  'nebula-cat',
  'cyber-shiba',
  'aurora-dragon',
  'star-bunny',
  'quad-star'
];
export const MAX_MASCOT_STAGE_ROSTER = 6;
const MAX_ROSTER = MAX_MASCOT_STAGE_ROSTER;
const MASCOT_HOST_ID = 'agy-prism-l2-mascot-host';
const MASCOT_CHAT_HOST_ID = 'agy-prism-l2-mascot-chat';
const MASCOT_DOCK_SIDE_KEY = 'agy-prism-mascot-dock-side';
const STAGE_W_BASE = 264;
const STAGE_W_STEP = 52;
const STAGE_W_TRIO = STAGE_W_BASE + STAGE_W_STEP;
const STAGE_H = 68;
const GROUND_Y = 58;
const HIT_W = 34;
const HIT_H = 30;
const MESSAGE_STREAM_SEL = [
  '[data-testid="user-message"]',
  '[data-testid="assistant-message"]',
  '[data-testid="agent-response"]',
  '[data-testid*="message"]',
  '[data-testid*="response"]',
  '[role="log"]',
  '[role="feed"]',
  'article',
  '.prose',
  '.markdown-body'
].join(', ');
const CONTENT_BLOCK_SEL = 'table, thead, tbody, tfoot, tr, td, th, pre, blockquote, article, .prose, .markdown-body';
const CONTENT_BLOCK_TAGS = new Set(['TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH', 'PRE', 'BLOCKQUOTE', 'ARTICLE']);
const INTERACTIVE_UNDERLAY_SEL = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'summary',
  '[role="button"]',
  '[role="menuitem"]',
  '[role="tab"]',
  '[role="option"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[contenteditable="true"]'
].join(', ');

type DockSide = 'right' | 'left';
export type MascotUiIconName =
  | 'brand'
  | 'summary'
  | 'usage'
  | 'cheer'
  | 'feed'
  | 'play'
  | 'talent'
  | 'pause'
  | 'resume'
  | 'dock'
  | 'chat';

/** 宠物弹框与右键菜单专用精绘光学渐变矢量图标（替代系统原生 Emoji） */
export function renderMascotUiIcon(name: MascotUiIconName, scope = 'ui', size = 15): string {
  const g = (tag: string) => `pm-${scope}-${name}-${tag}`;
  const svgByKind: Record<MascotUiIconName, string> = {
    brand: `
      <defs>
        <linearGradient id="${g('a')}" x1="2" y1="2" x2="18" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="52%" stop-color="#818cf8"/>
          <stop offset="100%" stop-color="#34d399"/>
        </linearGradient>
      </defs>
      <path d="M10 2.2L17.4 15.6H2.6L10 2.2Z" fill="url(#${g('a')})" fill-opacity="0.22" stroke="url(#${g('a')})" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M10 2.6V15.4" stroke="url(#${g('a')})" stroke-width="1.2" stroke-opacity="0.72"/>
      <path d="M13.6 9.3L18.2 7.5M14.8 11.7L18.5 12.1" stroke="#38bdf8" stroke-width="1.25" stroke-linecap="round"/>
      <circle cx="10" cy="10.4" r="1.45" fill="#ffffff" stroke="url(#${g('a')})" stroke-width="1.1"/>
    `,
    summary: `
      <defs>
        <linearGradient id="${g('a')}" x1="2" y1="2" x2="18" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0ea5e9"/>
          <stop offset="100%" stop-color="#6366f1"/>
        </linearGradient>
        <linearGradient id="${g('b')}" x1="4" y1="14" x2="16" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#818cf8"/>
        </linearGradient>
      </defs>
      <rect x="2.6" y="2.6" width="14.8" height="14.8" rx="4" fill="url(#${g('a')})" fill-opacity="0.13" stroke="url(#${g('a')})" stroke-width="1.4"/>
      <path d="M5.6 7.3L6.9 8.6L9.4 5.9" stroke="#0284c7" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M11.1 7.3H14.5" stroke="url(#${g('a')})" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="6.7" cy="11.1" r="1.1" fill="#6366f1"/>
      <path d="M9.6 11.1H14.5" stroke="url(#${g('a')})" stroke-width="1.45" stroke-linecap="round" stroke-opacity="0.78"/>
      <rect x="5.3" y="13.7" width="9.4" height="1.9" rx="0.95" fill="url(#${g('b')})" fill-opacity="0.24"/>
      <rect x="5.3" y="13.7" width="6.5" height="1.9" rx="0.95" fill="url(#${g('b')})"/>
    `,
    usage: `
      <defs>
        <linearGradient id="${g('a')}" x1="4" y1="17" x2="4" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#0ea5e9"/>
        </linearGradient>
        <linearGradient id="${g('b')}" x1="10" y1="17" x2="10" y2="7.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#818cf8" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#6366f1"/>
        </linearGradient>
        <linearGradient id="${g('c')}" x1="15.5" y1="17" x2="15.5" y2="5.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#34d399" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#10b981"/>
        </linearGradient>
        <linearGradient id="${g('d')}" x1="3" y1="9" x2="17" y2="3.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="55%" stop-color="#8b5cf6"/>
          <stop offset="100%" stop-color="#10b981"/>
        </linearGradient>
      </defs>
      <rect x="3" y="11.2" width="3.2" height="5.6" rx="1.2" fill="url(#${g('a')})"/>
      <rect x="8.4" y="8.8" width="3.2" height="8" rx="1.2" fill="url(#${g('b')})"/>
      <rect x="13.8" y="6.6" width="3.2" height="10.2" rx="1.2" fill="url(#${g('c')})"/>
      <path d="M3.6 8.6C6.4 8.2 8.2 5.9 10.6 5.5C12.7 5.2 14.3 4.4 16.1 3.3" stroke="url(#${g('d')})" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="16.2" cy="3.3" r="1.55" fill="#10b981"/>
      <circle cx="16.2" cy="3.3" r="0.6" fill="#ffffff"/>
    `,
    cheer: `
      <defs>
        <linearGradient id="${g('a')}" x1="3" y1="3" x2="16" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fbbf24"/>
          <stop offset="55%" stop-color="#fb7185"/>
          <stop offset="100%" stop-color="#a855f7"/>
        </linearGradient>
      </defs>
      <path d="M9.4 2.5L11.1 7.2L15.8 8.9L11.1 10.6L9.4 15.3L7.7 10.6L3 8.9L7.7 7.2L9.4 2.5Z" fill="url(#${g('a')})" fill-opacity="0.26" stroke="url(#${g('a')})" stroke-width="1.35" stroke-linejoin="round"/>
      <path d="M15.3 12.2L16.1 14.1L18 14.9L16.1 15.7L15.3 17.6L14.5 15.7L12.6 14.9L14.5 14.1L15.3 12.2Z" fill="#f59e0b"/>
      <circle cx="15.4" cy="4.4" r="1.05" fill="#fb7185"/>
    `,
    feed: `
      <defs>
        <linearGradient id="${g('a')}" x1="3" y1="4" x2="17" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fb923c"/>
          <stop offset="100%" stop-color="#f43f5e"/>
        </linearGradient>
      </defs>
      <path d="M5.2 6.2L3 4.6L4.6 9.2M14.8 13.8L17 15.4L15.4 10.8" stroke="url(#${g('a')})" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="6" y="6" width="8" height="8" rx="3.4" transform="rotate(-45 10 10)" fill="url(#${g('a')})" fill-opacity="0.22" stroke="url(#${g('a')})" stroke-width="1.45"/>
      <path d="M8.7 8.4C9.4 7.8 10.5 7.8 11.2 8.4" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>
    `,
    play: `
      <defs>
        <linearGradient id="${g('a')}" x1="2" y1="4" x2="18" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#a855f7"/>
        </linearGradient>
      </defs>
      <ellipse cx="10" cy="10" rx="7.2" ry="3.3" transform="rotate(-28 10 10)" stroke="url(#${g('a')})" stroke-width="1.35" stroke-opacity="0.72"/>
      <ellipse cx="10" cy="10" rx="7.2" ry="3.3" transform="rotate(28 10 10)" stroke="url(#${g('a')})" stroke-width="1.35" stroke-opacity="0.45"/>
      <circle cx="10" cy="10" r="2.7" fill="url(#${g('a')})"/>
      <circle cx="9.2" cy="9.2" r="0.85" fill="#ffffff"/>
      <circle cx="15.8" cy="6.2" r="1.2" fill="#34d399"/>
    `,
    dock: `
      <defs>
        <linearGradient id="${g('a')}" x1="2" y1="3" x2="18" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0ea5e9"/>
          <stop offset="100%" stop-color="#14b8a6"/>
        </linearGradient>
      </defs>
      <rect x="2.6" y="4" width="14.8" height="12" rx="3.2" fill="url(#${g('a')})" fill-opacity="0.12" stroke="url(#${g('a')})" stroke-width="1.4"/>
      <path d="M6.4 10H13.6M8.4 8L6.2 10L8.4 12M11.6 8L13.8 10L11.6 12" stroke="url(#${g('a')})" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    chat: `
      <defs>
        <linearGradient id="${g('a')}" x1="2.5" y1="3" x2="17.5" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#8b5cf6"/>
        </linearGradient>
      </defs>
      <path d="M4.6 4.2H15.4C16.5 4.2 17.4 5.1 17.4 6.2V12.2C17.4 13.3 16.5 14.2 15.4 14.2H9.2L5.6 16.9V14.2H4.6C3.5 14.2 2.6 13.3 2.6 12.2V6.2C2.6 5.1 3.5 4.2 4.6 4.2Z" fill="url(#${g('a')})" fill-opacity="0.16" stroke="url(#${g('a')})" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M10 6.8L10.7 8.5L12.4 9.2L10.7 9.9L10 11.6L9.3 9.9L7.6 9.2L9.3 8.5L10 6.8Z" fill="url(#${g('a')})"/>
    `,
    talent: `
      <defs>
        <linearGradient id="${g('a')}" x1="3" y1="3" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="50%" stop-color="#f472b6"/>
          <stop offset="100%" stop-color="#fbbf24"/>
        </linearGradient>
      </defs>
      <path d="M10 2.6V5.5M10 14.5V17.4M2.6 10H5.5M14.5 10H17.4M4.8 4.8L6.8 6.8M13.2 13.2L15.2 15.2M15.2 4.8L13.2 6.8M6.8 13.2L4.8 15.2" stroke="url(#${g('a')})" stroke-width="1.45" stroke-linecap="round"/>
      <circle cx="10" cy="10" r="2.6" fill="url(#${g('a')})"/>
      <circle cx="10" cy="10" r="0.95" fill="#ffffff"/>
    `,
    pause: `
      <defs>
        <linearGradient id="${g('a')}" x1="3" y1="3" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#64748b"/>
          <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="7.2" fill="url(#${g('a')})" fill-opacity="0.12" stroke="url(#${g('a')})" stroke-width="1.35"/>
      <rect x="7.4" y="6.8" width="1.9" height="6.4" rx="0.9" fill="url(#${g('a')})"/>
      <rect x="10.8" y="6.8" width="1.9" height="6.4" rx="0.9" fill="url(#${g('a')})"/>
    `,
    resume: `
      <defs>
        <linearGradient id="${g('a')}" x1="3" y1="3" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#10b981"/>
          <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="7.2" fill="url(#${g('a')})" fill-opacity="0.14" stroke="url(#${g('a')})" stroke-width="1.35"/>
      <path d="M8.3 6.9L13.6 10L8.3 13.1V6.9Z" fill="url(#${g('a')})"/>
    `
  };
  return `<svg class="pm-svg-ico" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" aria-hidden="true">${svgByKind[name]}</svg>`;
}

const DUO_BANTER_PAIRS: Array<[[string, string], [string, string]]> = [
  [['贴贴充电 ✦', 'Boop recharge ✦'], ['能量 +100%!', 'Energy +100%!']],
  [['今天手感真好', 'In the zone today'], ['缓存也拉满啦~', 'Cache maxed too~']],
  [['来接光球！', 'Catch the orb!'], ['稳稳接住 ✦', 'Got it ✦']],
  [['思路超顺畅', 'Ideas flowing'], ['一起冲冲冲!', "Let's ship it!"]],
  [['喝口水吧 ☕', 'Hydrate break ☕'], ['护眼最重要~', 'Rest your eyes~']],
  [['碰个头好运来', 'Lucky headboop'], ['Bug 退散 ✨', 'Bugs begone ✨']],
  [['今天效率爆表', 'Peak velocity!'], ['必须加鸡腿 ✦', 'Treat earned ✦']],
  [['击掌庆祝！', 'High five!'], ['默契满分 ♥', 'Perfect sync ♥']]
];

const WORK_DUO_LINES: Array<[[string, string], [string, string]]> = [
  [['正在冲刺中⚡', 'Sprinting ⚡'], ['我来递咖啡 ☕', 'Coffee incoming ☕']],
  [['专注推演中…', 'Deep thinking…'], ['稳住，能搞定!', 'We got this!']],
  [['代码飞速产出', 'Shipping fast'], ['加油加油 ✦', 'Keep going ✦']],
  [['逻辑超丝滑', 'Clean logic'], ['单测必全绿 ✓', 'All tests green ✓']],
  [['思路已就位', 'Plan locked in'], ['后勤应援拉满 ⚡', 'Full support ⚡']]
];

const SQUAD_CHEER_LINES: Array<[string, string]> = [
  ['全员应援 ✦', 'Squad cheer ✦'],
  ['代码必过 ⚡', 'Builds will pass ⚡'],
  ['零报错护体 ✨', 'Zero-error shield ✨'],
  ['气势拉满啦!', 'Full hype!'],
  ['灵感 +999 ♪', 'Inspiration +999 ♪'],
  ['稳操胜券 ♥', 'Victory assured ♥']
];

const SING_LYRICS: Array<[string, string]> = [
  ['♪ 写代码真快乐~', '♪ Coding feels great~'],
  ['♬ 零 Bug 协奏曲', '♬ Zero-Bug Concerto'],
  ['♪ 节奏超稳哒', '♪ Smooth rhythm'],
  ['♫ 缓存全命中啦~', '♫ 100% cache hit~'],
  ['♩ 构建一次通过!', '♩ Green on first build!'],
  ['♬ 星空下的旋律 ✦', '♬ Starlight melody ✦']
];

const COFFEE_BREAK_LINES: Array<[string, string]> = [
  ['摸鱼续命 3 秒 ☕', '3s coffee recharge ☕'],
  ['冰美式续杯!', 'Iced Americano refill!'],
  ['颈椎转一圈~', 'Roll those shoulders~'],
  ['喝口温水润润喉', 'Sip some water'],
  ['远眺 20 秒护眼 ✦', '20s eye break ✦'],
  ['充好电继续冲!', 'Recharged, back to it!']
];

const CODE_REVIEW_LINES: Array<[string, string]> = [
  ['这行写得真优雅', 'Super clean line'],
  ['LGTM 秒过 ✓', 'Instant LGTM ✓'],
  ['边界考虑超周全', 'Edge cases covered'],
  ['单测全绿啦 ✦', 'Tests all green ✦'],
  ['零耦合好评!', 'Zero coupling!'],
  ['绝无 Bug 护体 ✨', 'Bug-free aura ✨']
];

const METEOR_WISH_LINES: Array<[string, string]> = [
  ['快看流星 🌠', 'Shooting star 🌠'],
  ['许愿零线上 Bug!', 'Wish for zero prod bugs!'],
  ['愿需求永不变更~', 'No scope creep~'],
  ['愿额度用不完 ✦', 'Endless quota ✦'],
  ['愿构建秒过 ⚡', 'Instant green builds ⚡'],
  ['许个小小心愿 ♥', 'Making a tiny wish ♥']
];

function pickBilingualLine(items: ReadonlyArray<[string, string]>, idx: number): string {
  const pair = items[idx % items.length];
  return cdpT(pair[0], pair[1]);
}

function pickBilingualPair(items: ReadonlyArray<[[string, string], [string, string]]>): [string, string] {
  const pair = items[Math.floor(Math.random() * items.length)];
  return [cdpT(pair[0][0], pair[0][1]), cdpT(pair[1][0], pair[1][1])];
}

const SOLO_SOCIAL_SCRIPTS: readonly MascotSocialScriptKind[] = [
  'wave_jump',
  'sing',
  'stretch',
  'firework_show',
  'hide_peek',
  'coffee_break',
  'acrobatics',
  'meteor_wish',
  'rainbow_parade',
  'nap_yawn',
  'disco_party',
  'rainbow_bridge',
  'fishing_pond',
  'spotlight_solo',
  'campfire_story',
  'magic_portal',
  'kite_fly',
  'laser_chase',
  'bug_hunt',
  'trampoline',
  'paper_plane',
  'tai_chi'
];

const MULTI_PLAY_SCRIPTS: readonly MascotSocialScriptKind[] = [
  'toss',
  'boop',
  'chase',
  'conga',
  'orbit_dance',
  'tug_of_war',
  'domino_hop',
  'group_photo',
  'code_review',
  'cheer_duo',
  'standup_meeting',
  'hot_potato',
  'pyramid_cheer',
  'musical_chairs',
  'bug_hunt',
  'laser_chase',
  'magic_portal',
  'campfire_story'
];

const TALENT_SHOW_SCRIPTS: readonly MascotSocialScriptKind[] = [
  'firework_show',
  'meteor_wish',
  'acrobatics',
  'rainbow_parade',
  'wave_jump',
  'sing',
  'hide_peek',
  'coffee_break',
  'nap_yawn',
  'stretch',
  'disco_party',
  'rainbow_bridge',
  'fishing_pond',
  'spotlight_solo',
  'kite_fly',
  'trampoline',
  'paper_plane',
  'tai_chi'
];

const WORKING_SOCIAL_SCRIPTS_MULTI: readonly MascotSocialScriptKind[] = [
  'cheer_duo',
  'code_review',
  'standup_meeting',
  'coffee_break',
  'meteor_wish',
  'tai_chi',
  'campfire_story',
  'stretch'
];

const WORKING_SOCIAL_SCRIPTS_SOLO: readonly MascotSocialScriptKind[] = [
  'coffee_break',
  'meteor_wish',
  'tai_chi',
  'fishing_pond',
  'stretch'
];

const BASE_SCALES_BY_COUNT: Record<number, readonly number[]> = {
  1: [1.04],
  2: [1.04, 0.92],
  3: [1.02, 0.92, 0.88],
  4: [0.98, 0.90, 0.86, 0.84],
  5: [0.94, 0.88, 0.85, 0.82, 0.80],
  6: [0.90, 0.85, 0.82, 0.80, 0.78, 0.76]
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function escHtml(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function pickCompanionSpecies(primary: MascotSpecies): MascotSpecies {
  const idx = ALL_SPECIES.indexOf(primary);
  return ALL_SPECIES[(idx + 1) % ALL_SPECIES.length];
}

/** 根据出战数量（1~6）与输入框可用宽度自适应计算舞台宽度、动态刚体间距与初始站位 */
export function computeMascotStageLayout(rosterSize: number, availableWidth?: number): MascotStageLayout {
  const count = clamp(Math.floor(rosterSize) || 1, 1, MAX_MASCOT_STAGE_ROSTER);
  const desiredW = count <= 2 ? STAGE_W_BASE : STAGE_W_BASE + (count - 2) * STAGE_W_STEP;
  let stageW = desiredW;
  if (typeof availableWidth === 'number' && Number.isFinite(availableWidth) && availableWidth > 0) {
    const maxAllowed = Math.max(160, Math.floor(availableWidth));
    stageW = Math.min(desiredW, maxAllowed);
  }
  const leftBound = 24;
  const rightBound = Math.max(leftBound + 40, stageW - 30);
  const usableSpan = rightBound - leftBound;
  const compressRatio = clamp(stageW / desiredW, 0.78, 1);
  const baseScales = BASE_SCALES_BY_COUNT[count] ?? BASE_SCALES_BY_COUNT[MAX_MASCOT_STAGE_ROSTER];

  const slots: Array<{ x: number; scale: number }> = [];
  if (count === 1) {
    const x = stageW >= STAGE_W_BASE ? 186 : Math.round(leftBound + usableSpan * 0.72);
    slots.push({ x: clamp(x, leftBound, rightBound), scale: Number((baseScales[0] * compressRatio).toFixed(2)) });
  } else if (count === 2 && stageW >= STAGE_W_BASE) {
    slots.push({ x: 178, scale: baseScales[0] });
    slots.push({ x: 92, scale: baseScales[1] });
  } else if (count === 3 && stageW >= STAGE_W_TRIO) {
    slots.push({ x: 236, scale: baseScales[0] });
    slots.push({ x: 152, scale: baseScales[1] });
    slots.push({ x: 68, scale: baseScales[2] });
  } else {
    const padX = Math.min(20, Math.max(4, Math.round(usableSpan * 0.06)));
    const spanStart = leftBound + padX;
    const spanEnd = Math.max(spanStart + 20, rightBound - padX);
    const step = (spanEnd - spanStart) / (count - 1);
    for (let idx = 0; idx < count; idx++) {
      const x = Math.round(spanEnd - idx * step);
      const scale = Number((baseScales[idx] * compressRatio).toFixed(2));
      slots.push({ x: clamp(x, leftBound, rightBound), scale });
    }
  }

  const maxSafeGap = count >= 2 ? Math.floor((usableSpan - 8) / (count - 1)) : 38;
  const minGap = clamp(Math.min(38, maxSafeGap), 16, 38);
  const boopGap = clamp(Math.min(28, maxSafeGap), 14, 28);
  return { stageW, minGap, boopGap, slots };
}

function resolveStageRoster(opts: Pick<MascotOptions, 'species' | 'duo' | 'roster'>): MascotSpecies[] {
  if (Array.isArray(opts.roster) && opts.roster.length > 0) {
    const out: MascotSpecies[] = [];
    for (const sp of opts.roster) {
      if (ALL_SPECIES.includes(sp) && !out.includes(sp)) {
        out.push(sp);
        if (out.length >= MAX_ROSTER) break;
      }
    }
    if (out.length > 0) return out;
  }
  const lead = ALL_SPECIES.includes(opts.species) ? opts.species : 'prism-sprite';
  return opts.duo ? [lead, pickCompanionSpecies(lead)] : [lead];
}

function isWorkingMood(m: MascotMoodState): boolean {
  return m === 'working' || m === 'thinking' || m === 'running_tool' || m === 'waiting_subagent';
}

/** 根据当前执行工具名与焦点文案识别专属演出道具类型 */
export function classifyMascotToolKind(toolName?: string, headline?: string): MascotToolVisualKind {
  const s = `${toolName || ''} ${headline || ''}`.toLowerCase();
  if (!s.trim()) return 'generic';
  if (/subagent|swarm|子代理|协作/.test(s)) return 'subagent';
  if (/edit|write|apply|patch|修改|写入|编辑|重构|生成/.test(s)) return 'code';
  if (/search|read|grep|outline|list|find|检索|搜索|读取|调研|排查/.test(s)) return 'search';
  if (/command|check|test|build|exec|terminal|构建|测试|验证|命令|编译/.test(s)) return 'command';
  return 'generic';
}

/**
 * 对比前后两帧对话进度快照，派生出应触发的里程碑演出事件与归一化进度比（0..1）
 */
export function deriveProgressMilestone(
  prev: MascotProgressCue | null,
  next: MascotProgressCue
): {
  event: MascotProgressEventKind;
  ratio: number | null;
  toolKind: MascotToolVisualKind;
  label: string;
} {
  const calcRatio = (c: MascotProgressCue | null): number | null => {
    if (!c) return null;
    if (typeof c.percent === 'number' && Number.isFinite(c.percent)) {
      return clamp(c.percent / 100, 0, 1);
    }
    if (c.totalSteps > 0) {
      return clamp(c.completedSteps / c.totalSteps, 0, 1);
    }
    return null;
  };

  const prevRatio = calcRatio(prev);
  const ratio = calcRatio(next);
  const toolKind =
    next.phase === 'waiting_subagent'
      ? 'subagent'
      : classifyMascotToolKind(next.toolName, next.headline);

  if (next.phase === 'completed' && prev && prev.phase !== 'completed') {
    return { event: 'grand_celebrate', ratio: 1, toolKind, label: cdpT('任务圆满完成 ✦', 'Task complete ✦') };
  }
  if (next.phase === 'error' && prev && prev.phase !== 'error') {
    return { event: 'error_comfort', ratio, toolKind, label: cdpT('稳住一起修', "Let's fix it") };
  }
  const prevCtx = prev?.contextUsagePercent ?? 0;
  const nextCtx = next.contextUsagePercent ?? 0;
  if (
    (next.isNewChat && prev && !prev.isNewChat) ||
    (prev && prevCtx >= 55 && nextCtx > 0 && prevCtx - nextCtx >= 25 && nextCtx <= 45)
  ) {
    return { event: 'context_fresh', ratio, toolKind, label: cdpT('焕然一新 ✦', 'Fresh start ✦') };
  }
  if (next.completedSteps > (prev?.completedSteps ?? 0)) {
    if ((prevRatio ?? 0) < 0.5 && (ratio ?? 0) >= 0.5 && (ratio ?? 0) < 1) {
      return { event: 'halfway', ratio, toolKind, label: cdpT('进度过半 ✦', 'Halfway ✦') };
    }
    if ((prevRatio ?? 0) < 0.8 && (ratio ?? 0) >= 0.8 && (ratio ?? 0) < 1) {
      return { event: 'sprint', ratio, toolKind, label: cdpT('冲刺收尾 ⚡', 'Final sprint ⚡') };
    }
    const stepLabel = next.totalSteps > 0 ? `${next.completedSteps}/${next.totalSteps}` : cdpT('+1 步', '+1 step');
    return { event: 'step_advance', ratio, toolKind, label: stepLabel };
  }
  const working =
    next.phase === 'thinking' || next.phase === 'running_tool' || next.phase === 'waiting_subagent';
  if (working && (next.streamingTps ?? 0) >= 75 && (prev?.streamingTps ?? 0) < 75) {
    return {
      event: 'turbo_stream',
      ratio,
      toolKind,
      label: `⚡ ${Math.round(next.streamingTps || 0)} tok/s`
    };
  }
  if (
    (next.generationCount ?? 0) > (prev?.generationCount ?? 0) &&
    (next.cacheHitRate ?? 0) >= 85
  ) {
    return {
      event: 'cache_boost',
      ratio,
      toolKind,
      label: cdpT('缓存 {pct}%', 'Cache {pct}%', { pct: Math.round(next.cacheHitRate || 0) })
    };
  }
  if (nextCtx >= 80 && prevCtx < 80) {
    return { event: 'context_high', ratio, toolKind, label: cdpT('水位 {pct}%', 'Ctx {pct}%', { pct: Math.round(nextCtx) }) };
  }
  return { event: 'none', ratio, toolKind, label: '' };
}

function readSavedDockSide(): DockSide {
  try {
    return window.localStorage?.getItem(MASCOT_DOCK_SIDE_KEY) === 'left' ? 'left' : 'right';
  } catch {
    return 'right';
  }
}

function saveDockSide(side: DockSide): void {
  try {
    window.localStorage?.setItem(MASCOT_DOCK_SIDE_KEY, side);
  } catch {
    // 忽略本地存储受限异常
  }
}

function isMascotOwnElement(el: Element | null, ownHost?: HTMLElement | null): boolean {
  if (!el) return false;
  if (ownHost && (el === ownHost || ownHost.contains(el))) return true;
  const htmlEl = el as HTMLElement;
  if (htmlEl.id === MASCOT_HOST_ID || htmlEl.id === MASCOT_CHAT_HOST_ID) return true;
  if (htmlEl.dataset?.agyPrismMascot === '1') return true;
  return Boolean(el.closest?.(`#${MASCOT_HOST_ID}, #${MASCOT_CHAT_HOST_ID}, [data-agy-prism-mascot="1"]`));
}

function isScrollableContainer(el: HTMLElement): boolean {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return false;
  const oy = window.getComputedStyle(el).overflowY;
  const scrollableOverflow = oy === 'auto' || oy === 'scroll' || oy === 'overlay';
  if (!scrollableOverflow) return false;
  if (el.scrollHeight > el.clientHeight + 8) return true;
  const r = el.getBoundingClientRect();
  return r.height > 200;
}

function isContentOrMessageElement(el: HTMLElement): boolean {
  const tag = el.tagName?.toUpperCase();
  if (tag && CONTENT_BLOCK_TAGS.has(tag)) return true;
  if (el.matches?.(MESSAGE_STREAM_SEL) || el.matches?.(CONTENT_BLOCK_SEL)) return true;
  if (Boolean(el.querySelector?.(MESSAGE_STREAM_SEL)) || Boolean(el.querySelector?.(CONTENT_BLOCK_SEL))) return true;
  if (Boolean(el.closest?.(CONTENT_BLOCK_SEL))) return true;
  return false;
}

function isInsideLargeMessageScroll(el: HTMLElement, composerEl: HTMLElement): boolean {
  const docBody = typeof document !== 'undefined' ? document.body : null;
  const docEl = typeof document !== 'undefined' ? document.documentElement : null;
  let cur: HTMLElement | null = el.parentElement;
  let depth = 0;
  // Electron/React 聊天正文（尤其是 Markdown 表格 tr/td）常深嵌 12~30 层，必须查透至共同祖先或 body
  while (cur && depth < 40) {
    if (cur === docBody || cur === docEl) break;
    if (cur.contains(composerEl)) break;
    if (
      isScrollableContainer(cur) ||
      cur.matches?.(MESSAGE_STREAM_SEL) ||
      cur.matches?.(CONTENT_BLOCK_SEL) ||
      CONTENT_BLOCK_TAGS.has(cur.tagName?.toUpperCase() || '')
    ) {
      return true;
    }
    cur = cur.parentElement;
    depth++;
  }
  return false;
}

function isVisualOrInteractiveCard(el: HTMLElement): boolean {
  if ((el.textContent || '').trim().length > 0) return true;
  if (el.querySelector?.(INTERACTIVE_UNDERLAY_SEL)) return true;
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const cs = window.getComputedStyle(el);
    const hasBg = Boolean(cs.backgroundColor && cs.backgroundColor !== 'transparent' && cs.backgroundColor !== 'rgba(0, 0, 0, 0)');
    const hasBorder = Number.parseFloat(cs.borderTopWidth || '0') > 0 || Number.parseFloat(cs.borderBottomWidth || '0') > 0;
    const hasShadow = Boolean(cs.boxShadow && cs.boxShadow !== 'none');
    return hasBg || hasBorder || hasShadow;
  }
  return false;
}

function isFloatingOverlayElement(el: HTMLElement): boolean {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return false;
  let cur: HTMLElement | null = el;
  for (let i = 0; i < 3 && cur; i++) {
    const pos = window.getComputedStyle(cur).position;
    if (pos === 'fixed' || pos === 'absolute' || pos === 'sticky') return true;
    cur = cur.parentElement;
  }
  return false;
}

function isDockedCardAbove(
  el: HTMLElement,
  composerEl: HTMLElement,
  composerRect: DOMRect,
  currentTop: number,
  maxLift: number,
  ownHost?: HTMLElement | null,
  requireFloatingInteractive = false
): boolean {
  if (isMascotOwnElement(el, ownHost)) return false;
  if (el === composerEl || el.contains(composerEl) || composerEl.contains(el)) return false;
  if (isContentOrMessageElement(el)) return false;
  if (isInsideLargeMessageScroll(el, composerEl)) return false;

  const r = el.getBoundingClientRect();
  if (r.width < Math.max(160, composerRect.width * 0.42)) return false;
  if (r.height < 24 || r.height > 220) return false;

  const overlapW = Math.min(r.right, composerRect.right) - Math.max(r.left, composerRect.left);
  if (overlapW < Math.min(composerRect.width, r.width) * 0.4) return false;

  // 允许卡片底边与当前锚点顶边轻微贴合重叠（最多 18px）或留有最多 28px 间距
  if (r.bottom > currentTop + 18 || r.bottom < currentTop - 28) return false;
  if (r.top >= currentTop - 8) return false;
  if (composerRect.top - r.top > maxLift) return false;

  if (isScrollableContainer(el)) return false;
  if (requireFloatingInteractive) {
    // 跨分支 elementsFromPoint 兜底只认真实带交互按钮的浮层停靠卡片，绝不误认聊天正文块
    if (!isFloatingOverlayElement(el)) return false;
    if (!el.querySelector?.(INTERACTIVE_UNDERLAY_SEL)) return false;
  }
  return isVisualOrInteractiveCard(el);
}

/**
 * 计算宠物停靠的有效顶边：若输入框正上方紧邻堆叠着 Queued Messages、审批栏、附件条等非滚动卡片，
 * 则自动将停靠基准抬升到最上方卡片顶边之外；严格排除聊天消息流及表格/代码块等正文内容。
 */
export function resolveEffectiveAnchorTop(
  composerEl: HTMLElement,
  ownHost?: HTMLElement | null
): { top: number; stackEls: HTMLElement[] } {
  const composerRect = composerEl.getBoundingClientRect();
  const winH = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 900;
  const maxLift = Math.min(240, Math.max(120, Math.round(winH * 0.32)));
  let effectiveTop = composerRect.top;
  const stackEls: HTMLElement[] = [];
  const seen = new Set<HTMLElement>();

  const docBody = typeof document !== 'undefined' ? document.body : null;
  const docEl = typeof document !== 'undefined' ? document.documentElement : null;

  // 最多连续抬升 2 层（如 附件栏 + Queued Messages）
  for (let round = 0; round < 2; round++) {
    let bestEl: HTMLElement | null = null;
    let bestTop = effectiveTop;

    // 通道 A：沿 composer 向上仅扫描紧凑的底部停靠容器（绝不越界进入包含整页聊天流的外层布局容器）
    let branch: HTMLElement | null = composerEl;
    for (let up = 0; up < 3 && branch?.parentElement; up++) {
      const parent: HTMLElement = branch.parentElement;
      if (parent === docBody || parent === docEl) break;
      const parentRect = parent.getBoundingClientRect();
      if (parentRect.height > composerRect.height + maxLift + 60) break;
      const children = Array.from(parent.children) as HTMLElement[];
      for (const child of children) {
        if (child === branch || seen.has(child)) continue;
        if (!isDockedCardAbove(child, composerEl, composerRect, effectiveTop, maxLift, ownHost, false)) continue;
        const cr = child.getBoundingClientRect();
        if (cr.top < bestTop) {
          bestTop = cr.top;
          bestEl = child;
        }
      }
      branch = parent;
    }

    // 通道 B：elementsFromPoint 仅兜底探测真实 fixed/absolute/sticky 且含交互控件的悬浮停靠卡片
    if (!bestEl && typeof document !== 'undefined' && typeof document.elementsFromPoint === 'function') {
      const probeY = effectiveTop - 16;
      if (probeY > 6) {
        const probeXs = [
          clamp(composerRect.right - 56, composerRect.left + 20, composerRect.right - 12),
          clamp(composerRect.right - 140, composerRect.left + 20, composerRect.right - 12),
          composerRect.left + composerRect.width * 0.5
        ];
        for (const px of probeXs) {
          const hitEls = document.elementsFromPoint(px, probeY);
          for (const raw of hitEls) {
            if (isMascotOwnElement(raw, ownHost)) continue;
            let cand: HTMLElement | null = raw as HTMLElement;
            for (let step = 0; step < 6 && cand; step++) {
              if (cand === docBody || cand === docEl) break;
              if (!seen.has(cand) && isDockedCardAbove(cand, composerEl, composerRect, effectiveTop, maxLift, ownHost, true)) {
                const cr = cand.getBoundingClientRect();
                if (cr.top < bestTop) {
                  bestTop = cr.top;
                  bestEl = cand;
                }
                break;
              }
              cand = cand.parentElement;
            }
            if (bestEl) break;
          }
          if (bestEl) break;
        }
      }
    }

    if (!bestEl) break;
    seen.add(bestEl);
    stackEls.push(bestEl);
    effectiveTop = bestTop;
  }

  return { top: effectiveTop, stackEls };
}

/**
 * 计算桌宠舞台在宿主层叠上下文中的安全 z-index，确保模型选择与思考等级弹窗始终置为最前。
 * 平时仅略高于输入框（默认 19），绝不以超高 z-index 压盖原生弹出层。
 */
export function computeSafeMascotZIndex(
  composerZ: number,
  overlayScan: Pick<VisibleOverlayScanResult, 'hasActiveOverlay' | 'minOverlayZ' | 'hasZeroOrAutoOverlay'>
): { zIndex: number; hideForZeroOverlay: boolean } {
  const safeComposerZ = Number.isFinite(composerZ) && composerZ > 0 ? Math.floor(composerZ) : 0;
  const baseZ = safeComposerZ >= 38 ? safeComposerZ + 1 : Math.max(19, Math.min(39, safeComposerZ + 2));
  if (!overlayScan.hasActiveOverlay) {
    return { zIndex: baseZ, hideForZeroOverlay: false };
  }
  if (overlayScan.hasZeroOrAutoOverlay) {
    return { zIndex: 0, hideForZeroOverlay: true };
  }
  if (overlayScan.minOverlayZ !== null) {
    if (overlayScan.minOverlayZ <= 0) {
      return { zIndex: 0, hideForZeroOverlay: true };
    }
    return { zIndex: Math.max(0, Math.min(baseZ, overlayScan.minOverlayZ - 1)), hideForZeroOverlay: false };
  }
  return { zIndex: baseZ, hideForZeroOverlay: false };
}

function resolveComposerMaxZ(composerEl: HTMLElement | null): number {
  if (!composerEl || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return 0;
  let maxZ = 0;
  let cur: HTMLElement | null = composerEl;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    const raw = window.getComputedStyle(cur)?.zIndex ?? '';
    const z = Number.parseInt(raw, 10);
    if (Number.isFinite(z) && z > maxZ) maxZ = z;
    cur = cur.parentElement;
  }
  return maxZ;
}

/**
 * 检测指定屏幕坐标下方（跳过宠物自身节点）是否存在原生可交互控件，
 * 若存在则宠物交互热区主动切入穿透避让态，确保原生按钮随时可悬停与点击。
 */
export function hasUnderlyingInteractiveControl(
  clientX: number,
  clientY: number,
  ownHost?: HTMLElement | null
): boolean {
  if (typeof document === 'undefined' || typeof document.elementsFromPoint !== 'function') return false;
  const els = document.elementsFromPoint(clientX, clientY);
  let checked = 0;
  for (const raw of els) {
    if (isMascotOwnElement(raw, ownHost)) continue;
    const el = raw as HTMLElement;
    checked++;
    if (checked > 8) break;

    const interactive = el.closest?.<HTMLElement>(INTERACTIVE_UNDERLAY_SEL);
    if (interactive && !isMascotOwnElement(interactive, ownHost)) {
      const tag = interactive.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || interactive.getAttribute?.('contenteditable') === 'true') {
        return true;
      }
      const r = interactive.getBoundingClientRect();
      // 过滤整页/整卡级别的超大点击壳层，只对真实按钮与紧凑操作项让路
      if (r.width > 0 && r.height > 0 && r.width <= 480 && r.height <= 140) {
        return true;
      }
    }

    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const cs = window.getComputedStyle(el);
      if (cs.cursor === 'pointer') {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.width <= 180 && r.height > 0 && r.height <= 64) {
          return true;
        }
      }
    }
  }
  return false;
}

interface MascotChatMessage {
  id: string;
  role: 'user' | 'pet' | 'partner';
  /** 消息正文（流式接收期间与模型实时增量 1:1 同步增长，零人为延迟） */
  text: string;
  /** 是否正处于模型实时流式输出中 */
  streaming?: boolean;
  meta?: string;
}

interface ChatStreamState {
  reqId: string;
  petMsgId: string;
  partnerMsgId: string | null;
  modelUsed?: string;
}

export class PrismMascotStage {
  private host: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private hitLayer: HTMLElement | null = null;
  private hitEls = new Map<number, HTMLButtonElement>();
  private hitTransformCache = new Map<number, string>();
  private chatBtn: HTMLButtonElement | null = null;
  private chatHost: HTMLElement | null = null;
  private menuHost: HTMLElement | null = null;
  private rafId: number | null = null;
  private destroyed = false;

  private opts: MascotOptions;
  private activeRoster: MascotSpecies[] = ['prism-sprite'];
  private stageW = STAGE_W_BASE;
  private minGap = 38;
  private boopGap = 28;
  private lastAvailableWidth: number | undefined;
  private mood: MascotMoodState = 'idle';
  private moodNote = '';
  private forceAwakeTaskRunning = false;
  private actors: PetActor[] = [];
  private sparks: SparkParticle[] = [];
  private rings: StageRing[] = [];
  private badges: FloatingBadge[] = [];
  private meteors: StageMeteor[] = [];
  private orb: EnergyOrb | null = null;
  private social: SocialScript | null = null;
  private socialSeq = 0;
  private recentSocialKinds: MascotSocialScriptKind[] = [];
  private nextSocialAt = Date.now() + 5500;
  private lastInteractAt = Date.now();
  private hovering = false;
  private pointerX = STAGE_W_BASE * 0.5;
  private pointerY = STAGE_H * 0.5;
  private draggingActor: PetActor | null = null;
  private dragHitEl: HTMLButtonElement | null = null;
  private dragPointerId: number | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragLastX = 0;
  private dragLastY = 0;
  private dragLastTs = 0;
  private dragThrowVx = 0;
  private dragThrowVy = 0;
  private dragMoved = false;
  private lastClickAt = 0;
  private celebrateUntil = 0;
  private anchorRect: DOMRect | null = null;
  private effectiveAnchorTop: number | null = null;
  private lastComposerEl: HTMLElement | null = null;
  private lastAnchorKey = '';
  private dockSide: DockSide = readSavedDockSide();
  private stackResizeObserver: ResizeObserver | null = null;
  private observedStackEls = new Set<HTMLElement>();
  private passThroughActive = false;
  private passThroughTimer: number | null = null;

  // 对话进度联动演出与无障碍减弱/暂停动效状态
  private lastProgressCue: MascotProgressCue | null = null;
  private activeToolKind: MascotToolVisualKind = 'generic';
  private isTurboStream = false;
  private isSprintPhase = false;
  private contextWaterlinePct = 0;
  private lastTypingNotifyAt = 0;
  private userPaused = false;
  private reducedMotion = false;
  private reducedMotionMql: MediaQueryList | null = null;

  // 聊汇微窗状态（含真流式实时同步、超时防锁死与已超时请求防晚到串台）
  private chatLoading = false;
  private pendingReqId = '';
  private chatTimeoutTimer: number | null = null;
  private timedOutReqIds = new Set<string>();
  private activeModel = 'auto';
  private activeEffort: AutoTitleEffort = 'low';
  private chatHistory: MascotChatMessage[] = [];
  private chatMsgSeq = 0;
  private chatStreamState: ChatStreamState | null = null;
  private lastMenuCtx: { actorId: number; clientX: number; clientY: number } | null = null;
  private trackedTimers = new Set<number>();
  private socialTimers = new Set<number>();
  private overlayBodyObserver: MutationObserver | null = null;
  private overlaySyncRaf: number | null = null;
  private overlayYieldHidden = false;
  private lastMascotZIndex = '19';

  constructor(opts: MascotOptions) {
    this.opts = { ...opts };
    this.activeModel = (opts.model || 'auto').trim() || 'auto';
    this.activeEffort = opts.effort || 'low';
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.reducedMotionMql = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = this.reducedMotionMql.matches;
      this.reducedMotionMql.addEventListener?.('change', this.onReducedMotionChange);
    }
    this.initActors();
    this.mount();
    document.addEventListener('visibilitychange', this.onVisibility);
    document.addEventListener('pointerdown', this.onGlobalPointerDown, true);
    document.addEventListener('click', this.onGlobalOverlayTrigger, true);
    document.addEventListener('keydown', this.onGlobalOverlayTrigger, true);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('blur', this.onWindowDragCancel);
      window.addEventListener('pointercancel', this.onWindowDragCancel, true);
    }
    if (typeof MutationObserver !== 'undefined' && document.body) {
      this.overlayBodyObserver = new MutationObserver(() => this.scheduleOverlayStackSync());
      this.overlayBodyObserver.observe(document.body, { childList: true });
    }
    if (this.isAnimationAllowed()) this.wake();
    else this.render();
  }

  private readonly onReducedMotionChange = (ev: MediaQueryListEvent) => {
    this.reducedMotion = ev.matches;
    if (this.chatHost && this.chatStreamState) {
      this.renderChatPopup();
    }
  };

  private isAnimationAllowed(): boolean {
    return !this.destroyed && this.opts.animated && !this.userPaused;
  }

  private getMaxSparks(): number {
    return Math.min(128, 56 + Math.max(0, this.actors.length - 3) * 18);
  }

  private getMaxRings(): number {
    return Math.min(20, 10 + Math.max(0, this.actors.length - 3) * 3);
  }

  private setActorBubble(actor: PetActor | undefined, text: string, durationMs: number, now = Date.now()): void {
    if (!actor || !text) return;
    actor.bubbleText = text;
    actor.bubbleUntil = now + durationMs;
    actor.bubbleAt = now;
  }

  private pickRandomSocialKind(pool: readonly MascotSocialScriptKind[]): MascotSocialScriptKind {
    if (pool.length <= 1) return pool[0] ?? 'wave_jump';
    const fresh = pool.filter((k) => !this.recentSocialKinds.includes(k));
    const candidates = fresh.length > 0 ? fresh : pool.filter((k) => k !== this.recentSocialKinds[this.recentSocialKinds.length - 1]);
    const finalPool = candidates.length > 0 ? candidates : pool;
    return finalPool[Math.floor(Math.random() * finalPool.length)];
  }

  private scheduleTimer(fn: () => void, ms: number, scope: 'stage' | 'social' = 'stage'): number | null {
    if (this.destroyed) return null;
    let id: number | null = null;
    id = window.setTimeout(() => {
      if (id !== null) {
        this.trackedTimers.delete(id);
        this.socialTimers.delete(id);
      }
      if (this.destroyed) return;
      fn();
    }, ms);
    this.trackedTimers.add(id);
    if (scope === 'social') {
      this.socialTimers.add(id);
    }
    return id;
  }

  private clearSocialTimers(): void {
    for (const id of this.socialTimers) {
      window.clearTimeout(id);
      this.trackedTimers.delete(id);
    }
    this.socialTimers.clear();
  }

  private clearChatTimeout(): void {
    if (this.chatTimeoutTimer !== null) {
      window.clearTimeout(this.chatTimeoutTimer);
      this.chatTimeoutTimer = null;
    }
  }

  private clearAllTimers(): void {
    this.clearChatTimeout();
    this.clearSocialTimers();
    for (const id of this.trackedTimers) {
      window.clearTimeout(id);
    }
    this.trackedTimers.clear();
  }

  private resolveChatTimeoutMs(): number {
    if (typeof this.opts.chatTimeoutMs === 'number' && Number.isFinite(this.opts.chatTimeoutMs) && this.opts.chatTimeoutMs >= 100) {
      return Math.round(this.opts.chatTimeoutMs);
    }
    // 略大于后端 agy CLI 超时（low 35s / medium 50s / high 75s），避免误杀正常长思考同时防止断链永久锁死
    if (this.activeEffort === 'low') return 45_000;
    if (this.activeEffort === 'medium') return 62_000;
    return 88_000;
  }

  private computeChairPositions(stageW: number, actorCount: number): number[] {
    const chairCount = Math.max(1, actorCount - 1);
    const chairs: number[] = [];
    if (chairCount === 1) {
      chairs.push(Math.round(stageW * 0.5));
      return chairs;
    }
    const edgePad = Math.min(48, Math.max(24, Math.round(stageW * 0.14)));
    const span = Math.max(24, stageW - edgePad * 2);
    for (let i = 0; i < chairCount; i++) {
      chairs.push(Math.round(edgePad + (span * i) / (chairCount - 1)));
    }
    return chairs;
  }

  private clampActivePropsToStage(prevStageW: number, nextStageW: number): void {
    const ratio = prevStageW > 0 ? nextStageW / prevStageW : 1;
    const sc = this.social;
    if (sc) {
      if (sc.kind === 'trampoline') {
        sc.propX = nextStageW * 0.5;
      } else if (sc.kind === 'musical_chairs' && sc.chairXs?.length) {
        sc.chairXs = this.computeChairPositions(nextStageW, Math.max(2, sc.chairXs.length + 1));
      } else if (typeof sc.propX === 'number') {
        const margin =
          sc.kind === 'bug_hunt'
            ? Math.min(38, Math.floor(nextStageW * 0.22))
            : sc.kind === 'laser_chase'
              ? Math.min(30, Math.floor(nextStageW * 0.18))
              : sc.kind === 'kite_fly'
                ? Math.min(24, Math.floor(nextStageW * 0.16))
                : sc.kind === 'paper_plane'
                  ? 20
                  : 18;
        const maxX = Math.max(margin, nextStageW - margin);
        sc.propX = clamp(sc.propX * ratio, margin, maxX);
      }
      if (sc.planeTrail && sc.planeTrail.length > 0) {
        const maxTrailX = Math.max(20, nextStageW - 20);
        for (const pt of sc.planeTrail) {
          pt.x = clamp(pt.x * ratio, 20, maxTrailX);
        }
      }
      if (sc.kind === 'tug_of_war') {
        const maxTug = Math.max(4, Math.min(14, nextStageW * 0.08));
        sc.tugOffset = clamp(sc.tugOffset, -maxTug, maxTug);
      }
    }
    if (this.orb) {
      const maxOrbX = Math.max(10, nextStageW - 10);
      this.orb.x = clamp(this.orb.x * ratio, 10, maxOrbX);
      for (const pt of this.orb.trail) {
        pt.x = clamp(pt.x * ratio, 10, maxOrbX);
      }
    }
    const maxBadgeX = Math.max(24, nextStageW - 24);
    for (const bg of this.badges) bg.x = clamp(bg.x, 24, maxBadgeX);
    const maxRingX = Math.max(12, nextStageW - 12);
    for (const rg of this.rings) rg.x = clamp(rg.x, 12, maxRingX);
    const maxSparkX = Math.max(6, nextStageW - 6);
    for (const sp of this.sparks) sp.x = clamp(sp.x, 6, maxSparkX);
    for (const m of this.meteors) m.x = clamp(m.x, 6, maxSparkX);
  }

  private syncStageDimensions(reanchor = true): void {
    const prevW = this.stageW;
    const layout = computeMascotStageLayout(this.activeRoster.length, this.lastAvailableWidth);
    const targetW = layout.stageW;
    this.stageW = targetW;
    this.minGap = layout.minGap;
    this.boopGap = layout.boopGap;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      const slot = layout.slots[i];
      if (slot) a.scale = slot.scale;
      a.x = clamp(a.x, 24, Math.max(24, targetW - 30));
    }
    if (targetW !== prevW) {
      this.clampActivePropsToStage(prevW, targetW);
    }
    if (this.host) {
      this.host.style.width = `${targetW}px`;
    }
    if (this.canvas) {
      if (this.canvas.width !== targetW * 2) {
        this.canvas.width = targetW * 2;
      }
      this.canvas.style.width = `${targetW}px`;
    }
    this.syncHitBoxes();
    if (reanchor && this.lastComposerEl) {
      this.lastAnchorKey = '';
      this.syncAnchor(this.lastComposerEl);
    }
  }

  private initActors(): void {
    if (this.draggingActor) {
      this.finishDrag(true);
    }
    const mk = (id: number, species: MascotSpecies, x: number, scale: number): PetActor => ({
      id,
      species,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      dir: id % 2 === 0 ? 1 : -1,
      phase: Math.random() * Math.PI * 2,
      blinkTimer: 2 + Math.random() * 3,
      pokeCount: 0,
      comboCount: 0,
      lastPokeAt: 0,
      sulkUntil: 0,
      happyUntil: 0,
      dragging: false,
      bubbleText: '',
      bubbleUntil: 0,
      bubbleAt: 0,
      scale,
      scaleX: 1,
      scaleY: 1,
      tilt: 0,
      spin: 0,
      spinVel: 0,
      shakeUntil: 0,
      petStrokeDist: 0,
      lastStrokeX: 0,
      lastStrokeAt: 0
    });
    this.activeRoster = resolveStageRoster(this.opts);
    const layout = computeMascotStageLayout(this.activeRoster.length, this.lastAvailableWidth);
    this.stageW = layout.stageW;
    this.minGap = layout.minGap;
    this.boopGap = layout.boopGap;
    this.actors = this.activeRoster.map((sp, idx) => {
      const slot = layout.slots[idx] ?? layout.slots[layout.slots.length - 1] ?? { x: 186, scale: 0.84 };
      return mk(idx, sp, slot.x, slot.scale);
    });
    this.clearSocialTimers();
    this.orb = null;
    this.social = null;
    this.socialSeq++;
    this.meteors = [];
    this.syncStageDimensions();
    this.rebuildHitButtons();
  }

  private mount(): void {
    document.getElementById(MASCOT_HOST_ID)?.remove();
    const host = document.createElement('div');
    host.id = MASCOT_HOST_ID;
    host.dataset.agyPrismMascot = '1';
    host.dataset.dockSide = this.dockSide;
    host.dataset.theme = this.opts.isDark ? 'dark' : 'light';
    host.style.cssText = `position:fixed;left:0;top:0;z-index:19;pointer-events:none;width:${this.stageW}px;height:${STAGE_H}px;opacity:0;transform:translate3d(-9999px,-9999px,0);will-change:transform;transition:opacity 180ms ease;`;
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { display:block; position:relative; pointer-events:none; }
        canvas {
          width: ${this.stageW}px;
          height: ${STAGE_H}px;
          display: block;
          pointer-events: none;
          background: transparent;
          transition: opacity 150ms ease;
        }
        :host([data-pass-through="1"]) canvas {
          opacity: 0.28;
        }
        :host([data-pass-through="1"]) .pet-hit,
        :host([data-pass-through="1"]) .chat-fab,
        :host([data-overlay-behind="1"]) .pet-hit,
        :host([data-overlay-behind="1"]) .chat-fab,
        :host([data-hidden="1"]) .pet-hit,
        :host([data-hidden="1"]) .chat-fab {
          pointer-events: none !important;
        }
        :host([data-pass-through="1"]) .chat-fab {
          opacity: 0.2;
        }
        .hit-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }
        .pet-hit {
          position: absolute;
          left: 0;
          top: 0;
          width: ${HIT_W}px;
          height: ${HIT_H}px;
          margin: 0;
          padding: 0;
          border: none;
          border-radius: 14px;
          background: transparent;
          pointer-events: auto;
          cursor: grab;
          touch-action: none;
          -webkit-user-select: none;
          user-select: none;
          outline: none;
        }
        .pet-hit.dragging {
          cursor: grabbing;
        }
        .pet-hit:focus-visible {
          box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.72);
        }
        .chat-fab {
          position: absolute;
          right: 2px;
          bottom: 10px;
          width: 20px;
          height: 20px;
          border-radius: 999px;
          border: 1px solid rgba(15,23,42,0.16);
          background: rgba(255,255,255,0.92);
          color: #0284c7;
          font-size: 10px;
          line-height: 1;
          display: grid;
          place-items: center;
          cursor: pointer;
          pointer-events: auto;
          opacity: 0.72;
          transition: transform 150ms ease, opacity 150ms ease, box-shadow 150ms ease, background 150ms ease, color 150ms ease, border-color 150ms ease;
          box-shadow: 0 3px 10px rgba(0,0,0,0.12);
          padding: 0;
          -webkit-user-select: none;
          user-select: none;
        }
        :host([data-theme="dark"]) .chat-fab {
          border-color: rgba(148,187,255,0.36);
          background: rgba(17,22,34,0.88);
          color: #7dd3fc;
          box-shadow: 0 3px 10px rgba(0,0,0,0.42);
        }
        :host([data-dock-side="left"]) .chat-fab {
          right: auto;
          left: 2px;
        }
        .chat-fab:hover {
          opacity: 1;
          transform: scale(1.14);
          box-shadow: 0 0 12px rgba(56,189,248,0.45);
        }
      </style>
      <canvas width="${this.stageW * 2}" height="${STAGE_H * 2}" aria-hidden="true"></canvas>
      <div class="hit-layer"></div>
      ${this.opts.quickChatEnabled !== false ? `<button type="button" class="chat-fab" title="${escHtml(cdpT('唤醒宠物小聊 & 最低模型快捷汇总', 'Open pet quick chat & low-cost summary'))}" aria-label="${escHtml(cdpT('打开宠物伴侣快聊', 'Open pet companion chat'))}">✦</button>` : ''}
    `;
    document.body.appendChild(host);
    this.host = host;
    this.shadow = shadow;
    this.canvas = shadow.querySelector('canvas');
    this.ctx = this.canvas?.getContext('2d') ?? null;
    this.hitLayer = shadow.querySelector('.hit-layer');
    this.chatBtn = shadow.querySelector('.chat-fab');
    this.rebuildHitButtons();

    this.chatBtn?.addEventListener('pointerenter', this.onChatFabPointerProbe);
    this.chatBtn?.addEventListener('pointermove', this.onChatFabPointerProbe);
    this.chatBtn?.addEventListener('click', (ev) => {
      if (hasUnderlyingInteractiveControl(ev.clientX, ev.clientY, this.host)) {
        this.enterPassThrough();
        return;
      }
      ev.stopPropagation();
      this.toggleChatPopup();
    });
  }

  public refreshLocale(): void {
    if (this.destroyed) return;
    if (this.chatBtn) {
      this.chatBtn.title = cdpT('唤醒宠物小聊 & 最低模型快捷汇总', 'Open pet quick chat & low-cost summary');
      this.chatBtn.setAttribute('aria-label', cdpT('打开宠物伴侣快聊', 'Open pet companion chat'));
    }
    const hitTitle = this.opts.quickChatEnabled !== false
      ? cdpT('左键戳一戳 · 双击打开宠物问答/汇总 · 右键菜单（投喂/互动/切换停靠侧） · 按住可拖拽', 'Click to poke · Double-click for chat/summary · Right-click menu · Drag to move')
      : cdpT('左键戳一戳 · 右键菜单（投喂/互动/切换停靠侧） · 按住可拖拽', 'Click to poke · Right-click menu · Drag to move');
    for (const actor of this.actors) {
      const btn = this.hitEls.get(actor.id);
      if (!btn) continue;
      btn.title = hitTitle;
      const role = actor.id === 0 ? cdpT('主宠物', 'Lead pet') : cdpT('伙伴宠物', 'Partner pet');
      btn.setAttribute(
        'aria-label',
        cdpT('{role}交互手柄：左键互动、按住拖动或聚焦后使用方向键移动，右键打开菜单', '{role} handle: click to interact, drag or use arrow keys to move, right-click for menu', { role })
      );
    }
    if (this.menuHost) this.closeMiniMenu();
    if (this.chatHost) this.renderChatPopup();
  }

  private rebuildHitButtons(): void {
    if (!this.hitLayer) return;
    this.hitLayer.innerHTML = '';
    this.hitEls.clear();
    this.hitTransformCache.clear();
    for (const actor of this.actors) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pet-hit';
      btn.dataset.actorId = String(actor.id);
      btn.title = this.opts.quickChatEnabled !== false
        ? cdpT('左键戳一戳 · 双击打开宠物问答/汇总 · 右键菜单（投喂/互动/切换停靠侧） · 按住可拖拽', 'Click to poke · Double-click for chat/summary · Right-click menu · Drag to move')
        : cdpT('左键戳一戳 · 右键菜单（投喂/互动/切换停靠侧） · 按住可拖拽', 'Click to poke · Right-click menu · Drag to move');
      const role = actor.id === 0 ? cdpT('主宠物', 'Lead pet') : cdpT('伙伴宠物', 'Partner pet');
      btn.setAttribute(
        'aria-label',
        cdpT('{role}交互手柄：左键互动、按住拖动或聚焦后使用方向键移动，右键打开菜单', '{role} handle: click to interact, drag or use arrow keys to move, right-click for menu', { role })
      );
      btn.addEventListener('pointerenter', (ev) => this.onActorEnter(actor, ev));
      btn.addEventListener('pointermove', (ev) => this.onActorMove(actor, btn, ev));
      btn.addEventListener('pointerleave', this.onLeave);
      btn.addEventListener('pointerdown', (ev) => this.onActorDown(actor, btn, ev));
      btn.addEventListener('pointerup', (ev) => this.onActorUp(btn, ev, false));
      btn.addEventListener('pointercancel', (ev) => this.onActorUp(btn, ev, true));
      btn.addEventListener('lostpointercapture', () => this.finishDrag(true));
      btn.addEventListener('contextmenu', (ev) => this.onActorContextMenu(actor, ev));
      btn.addEventListener('keydown', (ev) => this.onActorKeyDown(actor, ev));
      this.hitLayer.appendChild(btn);
      this.hitEls.set(actor.id, btn);
    }
    this.syncHitBoxes();
  }

  private syncHitBoxes(): void {
    for (const a of this.actors) {
      const btn = this.hitEls.get(a.id);
      if (!btn) continue;
      const left = Math.round(clamp(a.x - HIT_W / 2, 0, this.stageW - HIT_W));
      const top = Math.round(clamp(a.y - HIT_H + 2, 0, STAGE_H - HIT_H));
      const next = `translate3d(${left}px, ${top}px, 0)`;
      if (this.hitTransformCache.get(a.id) !== next) {
        this.hitTransformCache.set(a.id, next);
        btn.style.transform = next;
      }
    }
  }

  private clearStackObservers(): void {
    this.stackResizeObserver?.disconnect();
    this.stackResizeObserver = null;
    this.observedStackEls.clear();
  }

  private syncStackObservers(stackEls: HTMLElement[]): void {
    if (typeof ResizeObserver === 'undefined') return;
    let changed = stackEls.length !== this.observedStackEls.size;
    if (!changed) {
      for (const el of stackEls) {
        if (!this.observedStackEls.has(el)) {
          changed = true;
          break;
        }
      }
    }
    if (!changed) return;
    this.clearStackObservers();
    if (stackEls.length === 0) return;
    this.stackResizeObserver = new ResizeObserver(() => {
      if (!this.destroyed && this.lastComposerEl) {
        this.syncAnchor(this.lastComposerEl);
      }
    });
    for (const el of stackEls) {
      this.observedStackEls.add(el);
      this.stackResizeObserver.observe(el);
    }
  }

  public syncAnchor(composerEl: HTMLElement | null): void {
    if (!this.host) return;
    this.lastComposerEl = composerEl;
    if (!composerEl || !composerEl.isConnected) {
      this.host.setAttribute('data-hidden', '1');
      this.host.style.opacity = '0';
      this.lastAnchorKey = '';
      this.clearStackObservers();
      return;
    }
    const r = composerEl.getBoundingClientRect();
    if (r.width < 160 || r.height < 24) {
      this.host.setAttribute('data-hidden', '1');
      this.host.style.opacity = '0';
      this.lastAnchorKey = '';
      this.clearStackObservers();
      return;
    }
    this.host.removeAttribute('data-hidden');
    this.anchorRect = r;
    const composerAvail = r.width >= 220 ? r.width - 28 : Math.max(160, r.width - 12);
    const winAvail = Math.max(160, window.innerWidth - 24);
    const nextAvail = Math.floor(Math.min(composerAvail, winAvail));
    if (this.lastAvailableWidth === undefined || Math.abs(this.lastAvailableWidth - nextAvail) >= 4) {
      this.lastAvailableWidth = nextAvail;
      const expectedW = computeMascotStageLayout(this.activeRoster.length, nextAvail).stageW;
      if (expectedW !== this.stageW) {
        this.syncStageDimensions(false);
      }
    }

    const { top: effectiveTop, stackEls } = resolveEffectiveAnchorTop(composerEl, this.host);
    const prevEffectiveTop = this.effectiveAnchorTop;
    this.effectiveAnchorTop = effectiveTop;
    this.syncStackObservers(stackEls);

    const rawLeft = this.dockSide === 'left' ? r.left + 14 : r.right - this.stageW - 14;
    const left = Math.round(clamp(rawLeft, 12, Math.max(12, window.innerWidth - this.stageW - 12)));
    // 宠物脚底 GROUND_Y=58，STAGE_H=68，+8 使脚底稳站有效顶边外侧上方 2px，零压盖下方卡片内部控件
    const top = Math.round(Math.max(4, effectiveTop - STAGE_H + 8));
    const key = `${left},${top},${this.dockSide},${this.stageW}`;
    if (key !== this.lastAnchorKey) {
      this.lastAnchorKey = key;
      this.host.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    }
    this.syncOverlayStacking();
    if (!this.overlayYieldHidden && this.host.style.opacity !== '1') {
      this.host.style.opacity = '1';
    }
    if (this.chatHost && prevEffectiveTop !== null && Math.abs(prevEffectiveTop - effectiveTop) > 2) {
      this.renderChatPopup();
    }
  }

  private scheduleOverlayStackSync(): void {
    if (this.destroyed || this.overlaySyncRaf !== null || typeof window === 'undefined') return;
    this.overlaySyncRaf = window.requestAnimationFrame(() => {
      this.overlaySyncRaf = null;
      if (!this.destroyed) this.syncOverlayStacking();
    });
  }

  /**
   * 实时将桌宠舞台层级压在宿主模型选择、思考等级、右键菜单与对话框之下，
   * 并在弹层覆盖桌宠区域时禁用热区穿透，杜绝桌宠或气泡遮挡弹窗内容。
   */
  public syncOverlayStacking(): void {
    if (!this.host || this.destroyed) return;
    const scan = scanVisibleOverlayPortals({ includePluginOverlays: true });
    const composerZ = resolveComposerMaxZ(this.lastComposerEl);
    const { zIndex, hideForZeroOverlay } = computeSafeMascotZIndex(composerZ, scan);
    const nextZ = String(zIndex);
    if (nextZ !== this.lastMascotZIndex) {
      this.lastMascotZIndex = nextZ;
      this.host.style.zIndex = nextZ;
    }

    let overlapsStage = false;
    if (scan.hasActiveOverlay && scan.overlayRects.length > 0 && this.host.getAttribute('data-hidden') !== '1') {
      const hr = this.host.getBoundingClientRect();
      if (hr.width > 0 && hr.height > 0) {
        const pad = 8;
        for (const or of scan.overlayRects) {
          if (
            hr.right + pad > or.left &&
            hr.left - pad < or.right &&
            hr.bottom + pad > or.top &&
            hr.top - pad < or.bottom
          ) {
            overlapsStage = true;
            break;
          }
        }
      }
    }

    if (overlapsStage) {
      if (this.host.getAttribute('data-overlay-behind') !== '1') {
        this.host.setAttribute('data-overlay-behind', '1');
      }
    } else if (this.host.getAttribute('data-overlay-behind') === '1') {
      this.host.removeAttribute('data-overlay-behind');
    }

    const shouldYieldHide = hideForZeroOverlay && overlapsStage;
    if (shouldYieldHide !== this.overlayYieldHidden) {
      this.overlayYieldHidden = shouldYieldHide;
      if (this.host.getAttribute('data-hidden') !== '1') {
        this.host.style.opacity = shouldYieldHide ? '0' : '1';
      }
    }
  }

  /** 供定时器轻量复核上方卡片动画/折叠后的位置（坐标无变化时零 DOM 写入） */
  public recheckAnchor(): void {
    if (this.lastComposerEl && this.lastComposerEl.isConnected) {
      this.syncAnchor(this.lastComposerEl);
    }
  }

  /** 同步页面任务运行状态（运行期间强制清醒、绝不进入睡眠） */
  public setTaskRunning(running: boolean): void {
    this.forceAwakeTaskRunning = running;
    if (running) {
      this.lastInteractAt = Date.now();
      this.wake();
    }
  }

  /** 根据真实对话进度与遥测信号触发差异化舞台视觉演出 */
  public syncConversationProgress(cue: MascotProgressCue): void {
    const now = Date.now();
    const prev = this.lastProgressCue;
    const { event, ratio, toolKind, label } = deriveProgressMilestone(prev, cue);
    this.lastProgressCue = { ...cue };
    this.activeToolKind = toolKind;
    this.contextWaterlinePct = cue.contextUsagePercent ?? 0;

    const working =
      cue.phase === 'thinking' || cue.phase === 'running_tool' || cue.phase === 'waiting_subagent';
    this.isTurboStream = working && (cue.streamingTps ?? 0) >= 75;
    this.isSprintPhase = working && ratio !== null && ratio >= 0.8 && ratio < 1;

    if (!prev || event === 'none') {
      if (working) this.wake();
      return;
    }

    const lead = this.actors[0];
    this.lastInteractAt = now;

    if (event === 'step_advance' && lead) {
      this.launchJump(lead, -135, !this.reducedMotion);
      lead.happyUntil = now + 1800;
      this.emitRing(lead.x, GROUND_Y - 2, '#38bdf8', 26);
      this.emitSparks(lead.x, lead.y - 20, 6, toolKind === 'code' ? 'code' : 'star');
      if (label) this.emitBadge(lead.x, lead.y - 34, label, '#38bdf8');
    } else if (event === 'halfway') {
      this.actors.forEach((a, idx) => {
        this.scheduleTimer(() => {
          if (!this.actors.includes(a)) return;
          this.launchJump(a, -142, !this.reducedMotion);
          a.happyUntil = Date.now() + 2600;
          this.emitRing(a.x, GROUND_Y - 2, '#a78bfa', 28);
          this.emitSparks(a.x, a.y - 20, 6, 'petal');
        }, idx * 120);
      });
      if (lead) {
        lead.bubbleText = cdpT('过半啦！稳步推进 ✦', 'Halfway there! Steady pace ✦');
        lead.bubbleUntil = now + 2600;
        this.emitBadge(lead.x, lead.y - 36, label || '50% ✦', '#a78bfa');
      }
    } else if (event === 'sprint') {
      this.actors.forEach((a) => {
        this.launchJump(a, -120, false);
        this.emitSparks(a.x, a.y - 18, 5, 'bolt');
      });
      if (lead) {
        lead.bubbleText = cdpT('最后冲刺收尾 ⚡', 'Final sprint ⚡');
        lead.bubbleUntil = now + 2500;
        this.emitBadge(lead.x, lead.y - 35, label || cdpT('冲刺 ⚡', 'Sprint ⚡'), '#f59e0b');
      }
    } else if (event === 'turbo_stream' && lead) {
      this.emitRing(lead.x, GROUND_Y - 6, '#38bdf8', 30);
      this.emitSparks(lead.x - lead.dir * 8, lead.y - 16, 6, 'bolt');
      this.emitBadge(lead.x, lead.y - 34, label, '#0ea5e9');
    } else if (event === 'cache_boost' && lead) {
      this.emitRing(lead.x, GROUND_Y - 6, '#10b981', 32);
      this.emitSparks(lead.x, lead.y - 20, 6, 'star');
      this.emitBadge(lead.x, lead.y - 34, label, '#10b981');
    } else if (event === 'context_fresh') {
      this.actors.forEach((a, idx) => {
        this.launchJump(a, -108 - (idx % 3) * 8, false);
        a.sulkUntil = 0;
        a.happyUntil = now + 2400;
        this.emitRing(a.x, GROUND_Y - 4, '#2dd4bf', 30);
        this.emitSparks(a.x, a.y - 20, 6, 'bubble');
      });
      if (lead) {
        this.setActorBubble(lead, cdpT('清爽新局，满血出发 ✦', 'Fresh slate, full energy ✦'), 2400, now);
      }
    } else if (event === 'context_high' && lead) {
      this.emitRing(lead.x, GROUND_Y - 6, '#f59e0b', 28);
      this.emitSparks(lead.x, lead.y - 22, 4, 'sweat');
      this.emitBadge(lead.x, lead.y - 34, label, '#f59e0b');
    } else if (event === 'grand_celebrate') {
      this.playGrandCelebration();
    } else if (event === 'error_comfort') {
      const comfortLines = [
        cdpT('别慌，一起修 ♥', "Don't worry, let's fix it ♥"),
        cdpT('我来帮你看日志~', "I'll help check logs~"),
        cdpT('稳住能解决 ✦', 'Stay calm, we got this ✦')
      ];
      this.actors.forEach((a, idx) => {
        if (!this.reducedMotion) a.shakeUntil = now + 680;
        if (idx === 0) {
          this.emitSparks(a.x, a.y - 22, 5, 'sweat');
        } else {
          a.dir = lead && lead.x >= a.x ? 1 : -1;
          a.vx = a.dir * 42;
          if (idx <= 2) {
            this.setActorBubble(a, comfortLines[(idx - 1) % comfortLines.length], 3000, now);
          }
          this.emitSparks(a.x, a.y - 20, 4, 'heart');
        }
      });
    }
    this.wake();
  }

  /** 输入框打字与发送消息实时共鸣互动 */
  public notifyUserTyping(kind: 'type' | 'submit'): void {
    if (this.destroyed || this.actors.length === 0) return;
    const now = Date.now();
    this.lastInteractAt = now;
    if (kind === 'type') {
      if (now - this.lastTypingNotifyAt < 260) return;
      this.lastTypingNotifyAt = now;
      for (const a of this.actors) {
        if (a.dragging) continue;
        a.scaleX = 1.07;
        a.scaleY = 0.93;
        a.dir = this.dockSide === 'right' ? -1 : 1;
      }
      if (!this.reducedMotion && Math.random() < 0.32) {
        const lead = this.actors[0];
        this.emitSparks(lead.x, lead.y - 22, 1, 'star');
      }
      this.wake();
      return;
    }

    // 发送消息瞬间：兴奋跃起 + 天青起飞光环
    const lead = this.actors[0];
    this.launchJump(lead, -122, false);
    lead.happyUntil = now + 1600;
    lead.bubbleText = cdpT('收到！出发 ✦', 'Copy that! On it ✦');
    lead.bubbleUntil = now + 1700;
    this.emitRing(lead.x, GROUND_Y - 2, '#38bdf8', 28);
    this.emitSparks(lead.x, lead.y - 22, 5, 'star');
    if (this.actors[1] && !this.actors[1].dragging) {
      this.launchJump(this.actors[1], -96, false);
    }
    this.wake();
  }

  private launchJump(actor: PetActor, vy: number, withFlip: boolean): void {
    const amp = this.reducedMotion ? 0.55 : 1;
    actor.vy = vy * amp;
    actor.scaleX = 0.87;
    actor.scaleY = 1.15;
    if (withFlip && !this.reducedMotion) {
      actor.spinVel = (actor.dir >= 0 ? 1 : -1) * Math.PI * 5.2;
    }
  }

  private emitRing(x: number, y: number, color: string, maxR = 26): void {
    const limit = this.getMaxRings();
    while (this.rings.length >= limit) this.rings.shift();
    this.rings.push({ x, y, r: 4, maxR, color, life: 1 });
  }

  private emitBadge(x: number, y: number, text: string, color: string): void {
    if (this.badges.length >= 6) this.badges.shift();
    this.badges.push({
      x: clamp(x, 24, this.stageW - 24),
      y: Math.max(12, y),
      vy: -18,
      text,
      color,
      life: 1
    });
  }

  private emitFirework(cx: number, cy: number): void {
    const colors = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6'];
    const count = this.reducedMotion ? 5 : 11;
    const maxSparks = this.getMaxSparks();
    this.emitRing(cx, cy, colors[Math.floor(Math.random() * colors.length)], 24);
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= maxSparks) break;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = 28 + Math.random() * 34;
      this.sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 12,
        color: colors[i % colors.length],
        r: 1.8 + Math.random() * 1.2,
        life: 1,
        kind: i % 3 === 0 ? 'petal' : 'star'
      });
    }
  }

  private playGrandCelebration(): void {
    const now = Date.now();
    this.celebrateUntil = now + 4600;
    const ringPalette = ['#34d399', '#a78bfa', '#38bdf8', '#f472b6', '#fbbf24', '#2dd4bf'];
    const perPetConfetti = this.actors.length >= 5 ? 6 : 8;
    this.actors.forEach((a, idx) => {
      this.scheduleTimer(() => {
        if (!this.actors.includes(a)) return;
        this.launchJump(a, -144 + (idx % 3) * 8, !this.reducedMotion);
        a.happyUntil = Date.now() + 4000;
        this.emitRing(a.x, GROUND_Y - 2, ringPalette[idx % ringPalette.length], 30);
        this.emitSparks(a.x, a.y - 22, perPetConfetti, 'confetti');
      }, Math.min(idx * 105, 560));
    });
    this.emitFirework(this.stageW * 0.25, 18);
    this.scheduleTimer(() => {
      this.emitFirework(this.stageW * 0.55, 14);
    }, 260);
    this.scheduleTimer(() => {
      this.emitFirework(this.stageW * 0.8, 17);
    }, 520);
  }

  public setMood(next: MascotMoodState, note = ''): void {
    const prev = this.mood;
    const prevNote = this.moodNote;
    this.mood = next;
    this.moodNote = note;
    const now = Date.now();

    if (isWorkingMood(next)) {
      // 任务运行中：严禁睡眠，立刻唤醒并实时更新轻量工作气泡
      this.lastInteractAt = now;
      const lead = this.actors[0];
      if (lead && note && (note !== prevNote || prev !== next)) {
        this.setActorBubble(lead, note.length > 18 ? `${note.slice(0, 17)}…` : note, 3400, now);
        if (next === 'running_tool') {
          this.emitSparks(lead.x, lead.y - 18, 4, this.activeToolKind === 'code' ? 'code' : 'spark');
        }
      }
      if (this.actors.length >= 2 && prev !== next && Math.random() < 0.65) {
        const partnerIdx = 1 + Math.floor(Math.random() * (this.actors.length - 1));
        const partner = this.actors[partnerIdx] ?? this.actors[1];
        const pair = pickBilingualPair(WORK_DUO_LINES);
        this.setActorBubble(partner, pair[1], 2600, now);
        this.launchJump(partner, -82, false);
      }
      this.wake();
      return;
    }

    if (next === 'celebrate' && prev !== 'celebrate') {
      this.lastInteractAt = now;
      const celebrateExtras = [
        cdpT('太棒啦！击掌 🙌', 'Awesome! High five 🙌'),
        cdpT('完美收官 ✦', 'Clean finish ✦'),
        cdpT('全场欢呼 🎉', 'Cheers all around 🎉'),
        cdpT('实力拉满 ⚡', 'Full power ⚡'),
        cdpT('开心起飞~', 'Lifting off~')
      ];
      this.actors.forEach((a, idx) => {
        if (idx === 0) {
          this.setActorBubble(a, note || cdpT('大功告成 ✦', 'All done ✦'), 3200, now);
        } else if (idx <= 2) {
          this.setActorBubble(a, celebrateExtras[(idx - 1) % celebrateExtras.length], 3200, now);
        }
      });
      this.playGrandCelebration();
      if (this.actors.length >= 2) {
        this.triggerSocialInteraction(Math.random() > 0.45 ? 'boop' : 'wave_jump');
      }
      this.wake();
    } else if ((next === 'low_quota' || next === 'high_ctx') && (prev !== next || note !== prevNote)) {
      const lead = this.actors[0];
      if (lead) {
        this.setActorBubble(lead, note || (next === 'high_ctx' ? cdpT('🧪 建议压缩', '🧪 Compact soon') : cdpT('⚡ 额度偏低', '⚡ Low quota')), 4500, now);
        this.launchJump(lead, -85, false);
      }
      this.wake();
    } else if (next === 'error' && prev !== 'error') {
      const lead = this.actors[0];
      if (lead) {
        this.setActorBubble(lead, note || cdpT('出错啦，一起排查', 'Hit an error, checking'), 4000, now);
        if (!this.reducedMotion) lead.shakeUntil = now + 620;
        this.emitSparks(lead.x, lead.y - 22, 4, 'sweat');
      }
      if (this.actors[1]) {
        this.setActorBubble(this.actors[1], cdpT('别急，稳住！', 'Stay calm!'), 3200, now);
      }
      this.wake();
    }
  }

  private nextChatMsgId(): string {
    this.chatMsgSeq += 1;
    return `m-${this.chatMsgSeq}`;
  }

  private findChatMsg(id: string | null): MascotChatMessage | undefined {
    if (!id) return undefined;
    return this.chatHistory.find((m) => m.id === id);
  }

  private trimChatHistory(): void {
    if (this.chatHistory.length > 14) {
      this.chatHistory = this.chatHistory.slice(-14);
    }
  }

  /** 结束未收尾的流式状态标记，确保开启新一轮或超时后不会残留闪烁光标 */
  private finishActiveStream(): void {
    for (const m of this.chatHistory) {
      if (m.streaming) {
        m.streaming = false;
      }
    }
    this.chatStreamState = null;
  }

  private celebrateLeadReply(replyText: string, now = Date.now()): void {
    const lead = this.actors[0];
    if (!lead || !replyText) return;
    this.launchJump(lead, -110, false);
    lead.happyUntil = now + 3000;
    this.setActorBubble(lead, replyText.length > 18 ? `${replyText.slice(0, 17)}…` : replyText, 4800, now);
    this.emitSparks(lead.x, lead.y - 22, 6, 'star');
  }

  private celebratePartnerReply(partnerText: string): void {
    const partner = this.actors[1];
    if (!partner || !partnerText) return;
    const tNow = Date.now();
    this.launchJump(partner, -95, false);
    partner.happyUntil = tNow + 2600;
    this.setActorBubble(
      partner,
      partnerText.length > 16 ? `${partnerText.slice(0, 15)}…` : partnerText,
      4200,
      tNow
    );
    this.emitSparks(partner.x, partner.y - 20, 4, 'heart');
    this.wake();
  }

  /** 启动或续期快聊超时看门狗（活跃流收到增量时自动续期，防止长回答被误判超时） */
  private armChatTimeout(reqId: string): void {
    this.clearChatTimeout();
    const timeoutMs = this.resolveChatTimeoutMs();
    this.chatTimeoutTimer = window.setTimeout(() => {
      this.chatTimeoutTimer = null;
      if (this.destroyed || !this.chatLoading || this.pendingReqId !== reqId) return;
      this.timedOutReqIds.add(reqId);
      if (this.timedOutReqIds.size > 16) {
        const oldest = this.timedOutReqIds.values().next().value;
        if (oldest !== undefined) this.timedOutReqIds.delete(oldest);
      }
      this.chatLoading = false;
      this.pendingReqId = '';

      const st = this.chatStreamState;
      const partialPet = st && st.reqId === reqId ? this.findChatMsg(st.petMsgId) : undefined;
      if (partialPet && partialPet.text.trim()) {
        partialPet.streaming = false;
        partialPet.meta = 'timeout';
        this.finishActiveStream();
      } else {
        this.finishActiveStream();
        this.chatHistory.push({
          id: this.nextChatMsgId(),
          role: 'pet',
          text: cdpT(
            '响应超时未收到回复（可能 Sidecar 正在重连或模型繁忙），已自动解锁，请重试 ✦',
            'Response timed out (Sidecar may be reconnecting or the model is busy). Unlocked—please retry ✦'
          ),
          meta: 'timeout'
        });
        this.trimChatHistory();
      }
      const curLead = this.actors[0];
      if (curLead) {
        this.setActorBubble(curLead, cdpT('超时啦，点我再试一次~', 'Timed out, tap to retry~'), 3600);
      }
      this.renderChatPopup();
      this.wake();
    }, timeoutMs);
  }

  /**
   * 局部原地更新流式气泡 DOM，避免每次流式 chunk 重建整个 Shadow DOM 导致闪烁、丢焦点或抢滚动条。
   * 若弹窗未打开返回 true；若对应气泡节点尚不存在则返回 false 由调用方执行完整渲染。
   */
  private patchChatStreamDom(): boolean {
    const sh = this.chatHost?.shadowRoot;
    if (!sh) return true;
    const st = this.chatStreamState;
    if (!st) return false;

    const msgsToPatch: MascotChatMessage[] = [];
    const petMsg = this.findChatMsg(st.petMsgId);
    if (petMsg) msgsToPatch.push(petMsg);
    const partnerMsg = this.findChatMsg(st.partnerMsgId);
    if (partnerMsg) msgsToPatch.push(partnerMsg);
    if (msgsToPatch.length === 0) return false;

    const msgsEl = sh.querySelector<HTMLElement>('.msgs');
    const stickBottom = msgsEl
      ? msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 48
      : false;

    for (const m of msgsToPatch) {
      const msgEl = sh.querySelector<HTMLElement>(`.msg[data-msg-id="${m.id}"]`);
      if (!msgEl) return false;
      const txtEl = msgEl.querySelector<HTMLElement>('.txt');
      if (!txtEl) return false;
      txtEl.textContent = m.text;

      const isActiveStream = Boolean(m.streaming && !this.reducedMotion);
      msgEl.classList?.toggle('is-streaming', isActiveStream);

      const existingCaret = msgEl.querySelector<HTMLElement>('.tw-caret');
      if (isActiveStream) {
        if (!existingCaret && typeof document !== 'undefined') {
          const caret = document.createElement('span');
          caret.className = 'tw-caret';
          caret.setAttribute('aria-hidden', 'true');
          if (txtEl.nextSibling) msgEl.insertBefore(caret, txtEl.nextSibling);
          else msgEl.appendChild(caret);
        }
      } else if (existingCaret) {
        existingCaret.remove();
      }

      if (m.meta && !m.streaming) {
        let metaEl = msgEl.querySelector<HTMLElement>('.meta');
        if (!metaEl && typeof document !== 'undefined') {
          metaEl = document.createElement('div');
          metaEl.className = 'meta';
          msgEl.appendChild(metaEl);
        }
        if (metaEl) metaEl.textContent = m.meta;
      }
    }

    const loadingEl = sh.querySelector<HTMLElement>('.loading');
    if (loadingEl) loadingEl.remove();

    if (stickBottom && msgsEl) {
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }
    return true;
  }

  /**
   * 接收来自 Sidecar 的模型实时流式增量，零人为延迟直接与模型同步输出：
   * 模型吐出多少字，对话框与宠物头顶气泡就实时长出多少字；伙伴接梗一出现即同步流式渲染。
   */
  public receiveAssistantStream(payload: {
    requestId?: string;
    reply: string;
    partnerReply?: string;
    modelUsed?: string;
  }): void {
    if (this.destroyed) return;
    const reqId = payload.requestId || '';
    if (reqId && this.timedOutReqIds.has(reqId)) return;
    if (reqId && this.pendingReqId && reqId !== this.pendingReqId) return;

    const replyText = (payload.reply || '').trim();
    const partnerText = payload.partnerReply && this.actors[1] ? payload.partnerReply.trim() : '';
    if (!replyText && !partnerText) return;

    const now = Date.now();
    this.lastInteractAt = now;
    if (reqId && this.chatLoading && this.pendingReqId === reqId) {
      this.armChatTimeout(reqId);
    }

    let st = this.chatStreamState;
    let needsFullRender = false;
    if (!st || (reqId && st.reqId !== reqId)) {
      this.finishActiveStream();
      const petMsg: MascotChatMessage = {
        id: this.nextChatMsgId(),
        role: 'pet',
        text: replyText,
        streaming: !partnerText
      };
      this.chatHistory.push(petMsg);
      this.trimChatHistory();
      st = {
        reqId: reqId || `stream-${now}`,
        petMsgId: petMsg.id,
        partnerMsgId: null,
        modelUsed: payload.modelUsed
      };
      this.chatStreamState = st;
      needsFullRender = true;
    } else {
      const petMsg = this.findChatMsg(st.petMsgId);
      if (petMsg && replyText) {
        petMsg.text = replyText;
        petMsg.streaming = !partnerText;
      }
      if (payload.modelUsed) st.modelUsed = payload.modelUsed;
    }

    // 伙伴接梗一经模型流式吐出，立刻同步创建/原地增长伙伴气泡，光标平滑转移至伙伴
    if (partnerText && this.actors[1]) {
      let partnerMsg = this.findChatMsg(st.partnerMsgId);
      if (!partnerMsg) {
        partnerMsg = {
          id: this.nextChatMsgId(),
          role: 'partner',
          text: partnerText,
          streaming: true
        };
        this.chatHistory.push(partnerMsg);
        this.trimChatHistory();
        st.partnerMsgId = partnerMsg.id;
        needsFullRender = true;
      } else {
        partnerMsg.text = partnerText;
        partnerMsg.streaming = true;
      }
      const partner = this.actors[1];
      this.setActorBubble(
        partner,
        partnerText.length > 16 ? `${partnerText.slice(0, 15)}…` : partnerText,
        4200,
        now
      );
    }

    const lead = this.actors[0];
    if (lead && replyText) {
      this.setActorBubble(lead, replyText.length > 18 ? `${replyText.slice(0, 17)}…` : replyText, 5000, now);
    }

    if (needsFullRender || !this.patchChatStreamDom()) {
      this.renderChatPopup();
    }
    this.wake();
  }

  /** 接收来自 Sidecar 最低成本模型的最终回复，立即定格流式气泡（无模拟延迟）并触发宠物庆祝 */
  public receiveAssistantReply(payload: {
    requestId?: string;
    reply: string;
    partnerReply?: string;
    modelUsed?: string;
  }): void {
    if (this.destroyed) return;
    const reqId = payload.requestId || '';
    if (reqId && this.timedOutReqIds.has(reqId)) return;
    if (reqId && this.pendingReqId && reqId !== this.pendingReqId) return;
    this.clearChatTimeout();
    this.chatLoading = false;
    this.pendingReqId = '';
    const now = Date.now();
    this.lastInteractAt = now;

    const replyText = (payload.reply || '').trim();
    const partnerText = payload.partnerReply && this.actors[1] ? payload.partnerReply.trim() : '';
    const st = this.chatStreamState;
    const reusingStream = Boolean(st && (!reqId || st.reqId === reqId));
    this.chatStreamState = null;

    if (replyText) {
      const existingPet = reusingStream && st ? this.findChatMsg(st.petMsgId) : undefined;
      if (existingPet) {
        existingPet.text = replyText;
        existingPet.streaming = false;
        existingPet.meta = payload.modelUsed || st?.modelUsed;
      } else {
        this.chatHistory.push({
          id: this.nextChatMsgId(),
          role: 'pet',
          text: replyText,
          streaming: false,
          meta: payload.modelUsed
        });
      }
      this.celebrateLeadReply(replyText, now);
    }

    if (partnerText && this.actors[1]) {
      const existingPartner = reusingStream && st ? this.findChatMsg(st.partnerMsgId) : undefined;
      if (existingPartner) {
        existingPartner.text = partnerText;
        existingPartner.streaming = false;
      } else {
        this.chatHistory.push({
          id: this.nextChatMsgId(),
          role: 'partner',
          text: partnerText,
          streaming: false
        });
      }
      this.scheduleTimer(() => {
        this.celebratePartnerReply(partnerText);
      }, 220);
    }

    for (const m of this.chatHistory) {
      if (m.streaming) m.streaming = false;
    }
    this.trimChatHistory();
    this.renderChatPopup();
    this.wake();
  }

  /** 手动或定时触发单宠 / 多宠互动剧本（共 36 种丰富演出，完美适配 1~6 只宠物） */
  public triggerSocialInteraction(kind?: MascotSocialScriptKind): void {
    const now = Date.now();
    const pool = this.actors.length < 2 ? SOLO_SOCIAL_SCRIPTS : MASCOT_SOCIAL_SCRIPTS;
    const chosen: MascotSocialScriptKind =
      kind && (this.actors.length >= 2 || SOLO_SOCIAL_SCRIPTS.includes(kind))
        ? kind
        : this.pickRandomSocialKind(pool);

    this.recentSocialKinds.push(chosen);
    if (this.recentSocialKinds.length > 10) this.recentSocialKinds.shift();

    this.clearSocialTimers();
    const scriptId = ++this.socialSeq;
    const isAliveScript = () => !this.destroyed && this.social?.id === scriptId;
    const scheduleSocial = (fn: () => void, ms: number) =>
      this.scheduleTimer(() => {
        if (isAliveScript()) fn();
      }, ms, 'social');

    const durationByKind: Record<MascotSocialScriptKind, number> = {
      boop: 3500,
      toss: Math.min(6400, 3400 + this.actors.length * 480),
      chase: 3900,
      cheer_duo: 3600,
      wave_jump: 3200 + this.actors.length * 140,
      sing: 4400,
      stretch: 3200,
      firework_show: 3800,
      conga: 4300,
      orbit_dance: 4200,
      hide_peek: 3400,
      coffee_break: 3800,
      code_review: 4100,
      acrobatics: 3600,
      meteor_wish: 4500,
      rainbow_parade: 3800,
      domino_hop: 3600 + this.actors.length * 120,
      group_photo: 4100,
      tug_of_war: 4300,
      nap_yawn: 3600 + this.actors.length * 260,
      disco_party: 4400,
      rainbow_bridge: 4300,
      fishing_pond: 4200,
      spotlight_solo: 4400,
      campfire_story: 4500,
      magic_portal: 4400,
      kite_fly: 4300,
      laser_chase: 4200,
      standup_meeting: 4100,
      bug_hunt: 4100,
      hot_potato: Math.min(5400, 3200 + this.actors.length * 360),
      trampoline: 4400,
      pyramid_cheer: 4200,
      musical_chairs: 4400,
      paper_plane: 4200,
      tai_chi: 4600
    };

    // 随机选出 2 只贴贴主角（人数 >= 3 时也会轮换，让每只都有上镜机会）
    let pairIndices: [number, number] | undefined;
    if (this.actors.length >= 2) {
      const i0 = Math.floor(Math.random() * this.actors.length);
      let i1 = (i0 + 1 + Math.floor(Math.random() * (this.actors.length - 1))) % this.actors.length;
      if (i1 === i0) i1 = (i0 + 1) % this.actors.length;
      pairIndices = [i0, i1];
    }

    const paradeDir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
    const leaderIdx = this.actors.length > 0 ? Math.floor(Math.random() * this.actors.length) : 0;

    // 为抢椅子生成 n - 1 张均匀分布的发光小凳子坐标（随 stageW 自适应）
    const chairXs = chosen === 'musical_chairs' ? this.computeChairPositions(this.stageW, this.actors.length) : [];

    this.social = {
      id: scriptId,
      kind: chosen,
      untilMs: now + (durationByKind[chosen] ?? 3600),
      phase: 0,
      spoken: false,
      stage: 0,
      flashAlpha: 0,
      tugOffset: 0,
      tugSnapped: false,
      pairIndices,
      leaderIdx,
      paradeDir,
      propX: this.stageW * 0.5,
      propY: GROUND_Y - 8,
      propVx: paradeDir * 68,
      propVy: 0,
      propActive: true,
      propPhase: 0,
      chairXs: chairXs.length > 0 ? chairXs : undefined,
      portalCool: chosen === 'magic_portal' ? {} : undefined,
      planeTrail: chosen === 'paper_plane' ? [] : undefined
    };
    this.nextSocialAt = now + 7200 + Math.random() * 5200;

    const ringPalette = ['#38bdf8', '#a78bfa', '#34d399', '#f472b6', '#fbbf24', '#2dd4bf'];

    if (chosen === 'toss' && this.actors.length >= 2) {
      const from = this.actors[0];
      const to = this.actors[1];
      const dx = to.x - from.x;
      const flightT = clamp(Math.abs(dx) / 145, 0.48, 0.85);
      this.orb = {
        x: from.x,
        y: from.y - 20,
        vx: dx / flightT,
        vy: -135,
        targetActorIdx: 1,
        bouncesLeft: Math.max(3, this.actors.length + 1),
        color: '#38bdf8',
        trail: []
      };
      from.dir = dx >= 0 ? 1 : -1;
      to.dir = dx >= 0 ? -1 : 1;
      this.setActorBubble(from, cdpT('接住光球！', 'Catch the orb!'), 1900, now);
    } else if (chosen === 'cheer_duo' && this.actors.length >= 2) {
      const pair = pickBilingualPair(WORK_DUO_LINES);
      this.setActorBubble(this.actors[0], pair[0], 2200, now);
      this.launchJump(this.actors[0], -105, false);
      this.actors.slice(1).forEach((partner, idx) => {
        scheduleSocial(() => {
          if (partner.dragging) return;
          const tNow = Date.now();
          this.launchJump(partner, -110 - (idx % 2) * 10, false);
          partner.happyUntil = tNow + 2400;
          if (idx === 0) {
            this.setActorBubble(partner, pair[1], 2400, tNow);
            this.emitSparks(partner.x, partner.y - 20, 5, 'heart');
          } else if (idx === 1) {
            this.setActorBubble(
              partner,
              pickBilingualLine(SQUAD_CHEER_LINES, Math.floor(Math.random() * SQUAD_CHEER_LINES.length)),
              2200,
              tNow
            );
            this.emitSparks(partner.x, partner.y - 20, 4, 'star');
          } else {
            this.emitRing(partner.x, GROUND_Y - 2, ringPalette[(idx + 1) % ringPalette.length], 22);
            this.emitSparks(partner.x, partner.y - 20, 4, 'star');
          }
        }, 320 + idx * 180);
      });
    } else if (chosen === 'wave_jump') {
      // 按水平 x 坐标从左到右触发真正的体育场人浪后空翻
      const ordered = [...this.actors].sort((a, b) => a.x - b.x);
      const labels = [
        cdpT('一二跳 ✦', 'Jump! ✦'),
        cdpT('跟着起飞!', 'Lift off!'),
        cdpT('完美落地 ♪', 'Nailed it ♪'),
        cdpT('人浪来袭!', 'Wave time!'),
        cdpT('优雅空翻~', 'Smooth flip~'),
        cdpT('压轴起飞 ✦', 'Grand finale ✦')
      ];
      ordered.forEach((a, idx) => {
        scheduleSocial(() => {
          if (a.dragging) return;
          const tNow = Date.now();
          this.launchJump(a, -138, !this.reducedMotion);
          a.happyUntil = tNow + 2400;
          if (idx === 0 || idx === ordered.length - 1 || idx === Math.floor(ordered.length / 2)) {
            this.setActorBubble(a, labels[idx % labels.length], 1900, tNow);
          }
          this.emitRing(a.x, GROUND_Y - 2, ringPalette[idx % ringPalette.length], 24);
          this.emitSparks(a.x, a.y - 20, 5, 'note');
        }, idx * 120);
      });
    } else if (chosen === 'sing') {
      const startOffset = Math.floor(Math.random() * SING_LYRICS.length);
      this.actors.forEach((a, idx) => {
        a.happyUntil = now + 3800;
        scheduleSocial(() => {
          const tNow = Date.now();
          if (idx < 3 || idx === this.actors.length - 1) {
            this.setActorBubble(a, pickBilingualLine(SING_LYRICS, startOffset + idx), 2200, tNow);
          }
          this.emitSparks(a.x, a.y - 24, 4, 'note');
        }, idx * 320);
      });
    } else if (chosen === 'stretch') {
      for (const a of this.actors) {
        if (a.dragging) continue;
        a.scaleX = 0.82;
        a.scaleY = 1.24;
        a.happyUntil = now + 2200;
        this.emitSparks(a.x, a.y - 20, 4, 'bubble');
      }
      this.setActorBubble(this.actors[0], cdpT('伸个大懒腰~ ✦', 'Big stretch~ ✦'), 2200, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('肩颈放松一下~', 'Relax shoulders~'), 2000);
        }, 550);
      }
    } else if (chosen === 'firework_show') {
      this.actors.forEach((a, idx) => {
        this.launchJump(a, -118 - (idx % 3) * 10, false);
        a.happyUntil = now + 3200;
      });
      this.setActorBubble(this.actors[0], cdpT('看星火绽放 ✦', 'Watch the fireworks ✦'), 2400, now);
      const bursts = this.actors.length >= 4 ? [0.18, 0.42, 0.64, 0.84] : [0.28, 0.56, 0.78];
      bursts.forEach((ratio, idx) => {
        scheduleSocial(() => {
          this.emitFirework(this.stageW * ratio, 14 + (idx % 2) * 6);
        }, idx * 240);
      });
    } else if (chosen === 'conga' && this.actors.length >= 2) {
      this.setActorBubble(this.actors[0], cdpT('康加小火车发车啦 🚂', 'Conga train departing 🚂'), 2200, now);
      if (this.actors.length >= 2) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[this.actors.length - 1], cdpT('滴嘟滴嘟跟紧~ ♪', 'Choo choo, stay close~ ♪'), 2100);
        }, 520);
      }
      for (const a of this.actors) {
        a.happyUntil = now + 3800;
        this.emitSparks(a.x, a.y - 20, 3, 'note');
      }
    } else if (chosen === 'orbit_dance' && this.actors.length >= 2) {
      this.setActorBubble(this.actors[0], cdpT('优雅编花篮圆舞曲~', 'Waltz time~'), 2300, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('换个舞伴转圈圈 ♪', 'Spin with a partner ♪'), 2100);
        }, 700);
      }
      for (const a of this.actors) {
        a.happyUntil = now + 3800;
        this.emitSparks(a.x, a.y - 20, 4, 'petal');
      }
    } else if (chosen === 'hide_peek') {
      for (const a of this.actors) {
        if (a.dragging) continue;
        a.vx = 0;
        a.scaleX = 1.32;
        a.scaleY = 0.42;
      }
      this.setActorBubble(this.actors[0], cdpT('嘘…藏好啦 👀', 'Shh… hidden 👀'), 1150, now);
    } else if (chosen === 'coffee_break') {
      const startIdx = Math.floor(Math.random() * COFFEE_BREAK_LINES.length);
      this.actors.forEach((a, idx) => {
        a.happyUntil = now + 3200;
        this.emitSparks(a.x, a.y - 22, 3, 'bubble');
        if (idx < 3) {
          scheduleSocial(() => {
            this.setActorBubble(a, pickBilingualLine(COFFEE_BREAK_LINES, startIdx + idx), 2300);
            this.emitSparks(a.x, a.y - 22, 3, 'heart');
          }, idx * 450);
        }
      });
    } else if (chosen === 'code_review' && this.actors.length >= 2) {
      const reviewer = this.actors[leaderIdx] ?? this.actors[0];
      this.setActorBubble(reviewer, cdpT('开始萌宠代码评审 🔍', 'Pet code review time 🔍'), 1600, now);
      for (const a of this.actors) {
        this.emitSparks(a.x, a.y - 22, 3, 'code');
      }
    } else if (chosen === 'acrobatics') {
      for (const a of this.actors) {
        if (a.dragging) continue;
        a.vx = 0;
        a.scaleX = 1.24;
        a.scaleY = 0.68;
      }
      this.setActorBubble(this.actors[0], cdpT('杂技蓄力…三二一!', 'Acrobatics… 3, 2, 1!'), 700, now);
    } else if (chosen === 'meteor_wish') {
      const meteorCount = this.reducedMotion ? 3 : Math.min(9, 5 + this.actors.length);
      const colors = ['#7dd3fc', '#c4b5fd', '#fde68a', '#f9a8d4', '#6ee7b7'];
      for (let i = 0; i < meteorCount; i++) {
        scheduleSocial(() => {
          this.meteors.push({
            x: this.stageW * (0.18 + Math.random() * 0.76),
            y: 3 + Math.random() * 14,
            vx: -(115 + Math.random() * 75),
            vy: 34 + Math.random() * 26,
            len: 18 + Math.random() * 14,
            color: colors[i % colors.length],
            life: 1
          });
        }, i * 360);
      }
      const wishOffset = Math.floor(Math.random() * METEOR_WISH_LINES.length);
      this.actors.forEach((a, idx) => {
        a.vx = 0;
        a.happyUntil = now + 4000;
        if (idx < 3) {
          scheduleSocial(() => {
            this.setActorBubble(a, pickBilingualLine(METEOR_WISH_LINES, wishOffset + idx), 2400);
            this.emitSparks(a.x, a.y - 24, 4, 'star');
          }, 260 + idx * 520);
        }
      });
    } else if (chosen === 'rainbow_parade') {
      this.setActorBubble(this.actors[0], cdpT('极光涡轮冲刺 ⚡', 'Aurora turbo dash ⚡'), 2200, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('吃我七彩尾气 ✦', 'Eat my prism dust ✦'), 2000);
        }, 420);
      }
      for (const a of this.actors) {
        a.happyUntil = now + 3400;
      }
    } else if (chosen === 'domino_hop' && this.actors.length >= 2) {
      const ordered = [...this.actors].sort((a, b) => a.x - b.x);
      this.setActorBubble(ordered[0], cdpT('多米诺接力冲撞!', 'Domino chain hop!'), 1700, now);
      ordered.forEach((a, idx) => {
        scheduleSocial(() => {
          if (a.dragging) return;
          const tNow = Date.now();
          const isLast = idx === ordered.length - 1;
          a.dir = isLast ? -1 : 1;
          a.vx = isLast ? -35 : 68;
          this.launchJump(a, isLast ? -144 : -118, isLast && !this.reducedMotion);
          a.happyUntil = tNow + 2400;
          this.emitRing(a.x, GROUND_Y - 2, ringPalette[idx % ringPalette.length], 24);
          this.emitSparks(a.x, a.y - 18, 5, isLast ? 'confetti' : 'spark');
          if (isLast) {
            this.setActorBubble(a, cdpT('压轴连环空翻 ✦', 'Combo backflip ✦'), 2200, tNow);
          } else if (idx === 1) {
            this.setActorBubble(a, cdpT('哎呀弹飞啦~', 'Boing! Launched~'), 1600, tNow);
          }
        }, idx * 240);
      });
    } else if (chosen === 'group_photo' && this.actors.length >= 2) {
      this.setActorBubble(this.actors[0], cdpT('集合拍全家福 📸', 'Group photo time 📸'), 1500, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('C 位让给我~', 'Center spot is mine~'), 1200);
        }, 380);
      }
    } else if (chosen === 'tug_of_war' && this.actors.length >= 2) {
      const ordered = [...this.actors].sort((a, b) => a.x - b.x);
      this.setActorBubble(ordered[0], cdpT('一二拉！左边冲 ⚡', 'Heave! Left side ⚡'), 2000, now);
      this.setActorBubble(ordered[ordered.length - 1], cdpT('右边绝不认输!', 'Right never quits!'), 2000, now);
      for (const a of this.actors) {
        a.happyUntil = now + 3800;
      }
    } else if (chosen === 'nap_yawn') {
      const ordered = [...this.actors].sort((a, b) => a.x - b.x);
      const yawnLines = [
        cdpT('哈欠…有点困 🥱', 'Yawn… sleepy 🥱'),
        cdpT('被传染打哈欠了~', 'Contagious yawn~'),
        cdpT('我也困了…呼', 'Me too… zzz')
      ];
      ordered.forEach((a, idx) => {
        scheduleSocial(() => {
          if (a.dragging) return;
          const tNow = Date.now();
          a.scaleX = 0.88;
          a.scaleY = 1.18;
          a.vx = 0;
          if (idx < 3) {
            this.setActorBubble(a, yawnLines[idx % yawnLines.length], 1700, tNow);
          }
          this.emitSparks(a.x, a.y - 24, 3, 'zzz');
        }, idx * 360);
      });
      // 全员传染完后猛地一激灵集体清醒！
      scheduleSocial(() => {
        const tNow = Date.now();
        for (const a of this.actors) {
          if (a.dragging) continue;
          this.launchJump(a, -124, false);
          a.happyUntil = tNow + 2000;
          this.emitSparks(a.x, a.y - 20, 4, 'bolt');
        }
        this.setActorBubble(this.actors[0], cdpT('甩甩头瞬间清醒 ✦', 'Shake it off, wide awake ✦'), 2000, tNow);
      }, ordered.length * 360 + 520);
    } else if (chosen === 'disco_party') {
      const discoLines = [
        cdpT('灯光音响就位 🪩', 'Lights & beats ready 🪩'),
        cdpT('今夜不加班蹦迪!', 'No overtime, disco time!'),
        cdpT('DJ 切歌 ♪', 'DJ drop the beat ♪'),
        cdpT('赛博舞王在此 ✦', 'Cyber dance star ✦')
      ];
      this.setActorBubble(this.actors[0], discoLines[0], 2100, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], discoLines[1 + Math.floor(Math.random() * 3)], 2100);
        }, 620);
      }
      for (const a of this.actors) {
        a.happyUntil = now + 4200;
        this.emitSparks(a.x, a.y - 22, 4, 'confetti');
      }
    } else if (chosen === 'rainbow_bridge') {
      this.setActorBubble(this.actors[0], cdpT('彩虹拱桥出来啦 🌈', 'Rainbow bridge appears 🌈'), 2200, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('好运连连 ✦', 'Good vibes only ✦'), 2000);
        }, 700);
      }
      for (const a of this.actors) {
        a.happyUntil = now + 4000;
        this.emitSparks(a.x, a.y - 20, 4, 'petal');
      }
    } else if (chosen === 'fishing_pond') {
      this.setActorBubble(this.actors[0], cdpT('愿者上钩 🎣', 'Casting the line 🎣'), 1650, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('今天绝不空军~', 'Big catch incoming~'), 1400);
        }, 420);
      }
    } else if (chosen === 'spotlight_solo') {
      const star = this.actors[leaderIdx] ?? this.actors[0];
      this.setActorBubble(star, cdpT('今日 C 位登场 🌟', 'Spotlight solo 🌟'), 2200, now);
      const fan = this.actors.find((a) => a.id !== star.id);
      if (fan) {
        scheduleSocial(() => {
          this.setActorBubble(fan, cdpT('全场打 Call 安可 ♥', 'Encore! Bravo ♥'), 2200);
        }, 680);
      }
      for (const a of this.actors) a.happyUntil = now + 4000;
    } else if (chosen === 'campfire_story') {
      const storyLines = [
        cdpT('烤火聊个架构故事 🔥', 'Campfire architecture tales 🔥'),
        cdpT('听说零点上线不报错…', 'Legend of a midnight deploy…'),
        cdpT('烤棉花糖真香 ✦', 'Toasty marshmallows ✦'),
        cdpT('好暖和呀 ♥', 'So cozy ♥')
      ];
      this.setActorBubble(this.actors[0], storyLines[0], 2100, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], storyLines[1 + Math.floor(Math.random() * 3)], 2300);
        }, 900);
      }
      for (const a of this.actors) a.happyUntil = now + 4200;
    } else if (chosen === 'magic_portal') {
      this.setActorBubble(this.actors[0], cdpT('量子传送门启动 🌀', 'Quantum portal online 🌀'), 2100, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('咻—瞬间移动!', 'Zoop—teleported!'), 2000);
        }, 850);
      }
      for (const a of this.actors) a.happyUntil = now + 4000;
    } else if (chosen === 'kite_fly') {
      const lead = this.actors[0];
      if (this.social && lead) {
        this.social.propX = clamp(lead.x + 26, 24, Math.max(24, this.stageW - 24));
        this.social.propY = 16;
      }
      this.setActorBubble(lead, cdpT('趁着微风放风筝 🪁', 'Flying a kite in the breeze 🪁'), 2200, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('飞高高别挂树上~', 'Soar high, dodge trees~'), 2100);
        }, 680);
      }
      for (const a of this.actors) a.happyUntil = now + 4000;
    } else if (chosen === 'laser_chase') {
      if (this.social) {
        const margin = Math.min(30, Math.floor(this.stageW * 0.18));
        this.social.propX = clamp(this.stageW * (0.25 + Math.random() * 0.5), margin, Math.max(margin, this.stageW - margin));
        this.social.propY = GROUND_Y - 5;
      }
      this.setActorBubble(this.actors[0], cdpT('抓到那个小红点 🔴', 'Get that red dot 🔴'), 1900, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('别跑！这次必中!', "Don't run! Gotcha!"), 1600);
        }, 600);
      }
    } else if (chosen === 'standup_meeting' && this.actors.length >= 2) {
      const standupLines = [
        cdpT('每日站会 3 秒搞定 📋', '3-second daily standup 📋'),
        cdpT('昨日已提测，无阻塞 ✓', 'Shipped yesterday, no blockers ✓'),
        cdpT('今日继续丝滑交付 ⚡', 'Smooth shipping today ⚡'),
        cdpT('进度 100% 稳稳的!', '100% on track!')
      ];
      this.setActorBubble(this.actors[0], standupLines[0], 1700, now);
      const ordered = [...this.actors].sort((a, b) => a.x - b.x);
      ordered.forEach((a, idx) => {
        scheduleSocial(() => {
          if (a.dragging) return;
          const tNow = Date.now();
          this.launchJump(a, -94, false);
          this.emitSparks(a.x, a.y - 20, 3, 'code');
          if (idx === 1 || idx === ordered.length - 1) {
            this.setActorBubble(a, standupLines[1 + (idx % 3)], 1400, tNow);
          }
        }, 420 + idx * 240);
      });
    } else if (chosen === 'bug_hunt') {
      if (this.social) {
        this.social.propX = this.stageW * 0.5;
        this.social.propY = GROUND_Y - 7;
        this.social.propVx = paradeDir * 44;
      }
      this.setActorBubble(this.actors[0], cdpT('发现野生 Bug！冲 🐛', 'Wild bug spotted! Charge 🐛'), 1800, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('断点两面包抄 ⚡', 'Setting breakpoints ⚡'), 1500);
        }, 480);
      }
    } else if (chosen === 'hot_potato' && this.actors.length >= 2) {
      const from = this.actors[0];
      const to = this.actors[1];
      const dx = to.x - from.x;
      const flightT = clamp(Math.abs(dx) / 215, 0.26, 0.46);
      this.orb = {
        x: from.x,
        y: from.y - 20,
        vx: dx / flightT,
        vy: -118,
        targetActorIdx: 1,
        bouncesLeft: Math.max(4, this.actors.length + 2),
        color: '#ef4444',
        hot: true,
        trail: []
      };
      this.setActorBubble(from, cdpT('烫烫烫快接住 🔥', 'Hot! Catch it 🔥'), 1600, now);
    } else if (chosen === 'trampoline') {
      if (this.social) {
        this.social.propX = this.stageW * 0.5;
        this.social.propPhase = 0;
      }
      this.setActorBubble(this.actors[0], cdpT('弹簧床起飞 🤸', 'Trampoline launch 🤸'), 2100, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('弹弹弹太上头啦~', 'Bouncing is addictive~'), 2000);
        }, 720);
      }
      for (const a of this.actors) a.happyUntil = now + 4000;
    } else if (chosen === 'pyramid_cheer' && this.actors.length >= 2) {
      this.setActorBubble(this.actors[0], cdpT('叠罗汉开始！稳住 🎪', 'Pyramid stack! Hold steady 🎪'), 1800, now);
      for (const a of this.actors) a.happyUntil = now + 3800;
    } else if (chosen === 'musical_chairs' && this.actors.length >= 2) {
      this.setActorBubble(this.actors[0], cdpT('音乐停就抢凳子 🪑', 'Grab a chair when music stops 🪑'), 1800, now);
      for (const a of this.actors) {
        a.happyUntil = now + 3600;
        this.emitSparks(a.x, a.y - 22, 2, 'note');
      }
    } else if (chosen === 'paper_plane') {
      const lead = this.actors[0];
      const dir = paradeDir;
      if (this.social && lead) {
        const startX = clamp(lead.x, 20, Math.max(20, this.stageW - 20));
        this.social.propX = startX;
        this.social.propY = lead.y - 18;
        this.social.propVx = dir * 92;
        this.social.propVy = -28;
        this.social.planeTrail = [{ x: startX, y: lead.y - 18 }];
      }
      this.launchJump(lead, -92, false);
      this.setActorBubble(lead, cdpT('放飞梦想纸飞机 ✈️', 'Launching paper plane ✈️'), 2200, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('飞得好稳！划个大圈~', 'Gliding smooth! Big loop~'), 2000);
        }, 760);
      }
      for (const a of this.actors) a.happyUntil = now + 3800;
    } else if (chosen === 'tai_chi') {
      this.setActorBubble(this.actors[0], cdpT('吸气…呼气…放轻松 ☯', 'Inhale… exhale… zen ☯'), 2400, now);
      if (this.actors[1]) {
        scheduleSocial(() => {
          this.setActorBubble(this.actors[1], cdpT('以静制动写代码~', 'Calm mind, clean code~'), 2300);
        }, 1200);
      }
      for (const a of this.actors) {
        a.vx = 0;
        a.happyUntil = now + 4200;
      }
    }
    this.wake();
  }

  public setModelSelection(model: string, effort: AutoTitleEffort): void {
    const nextModel = (model || 'auto').trim() || 'auto';
    const nextEffort = effort || 'low';
    if (this.activeModel === nextModel && this.activeEffort === nextEffort) return;
    this.activeModel = nextModel;
    this.activeEffort = nextEffort;
    this.opts.model = nextModel;
    this.opts.effort = nextEffort;
    if (this.chatHost) {
      this.renderChatPopup();
    }
  }

  /** 仅轻量更新原生 /theme 环境光晕主色（O(1) 赋值，不触发宠物编队或快聊弹窗重绘） */
  public setHostAccentRgb(rgb: readonly [number, number, number] | null): void {
    this.opts.hostAccentRgb = rgb;
  }

  public updateOptions(next: Partial<MascotOptions>): void {
    const prevKey = this.activeRoster.join(',');
    const prevDark = this.opts.isDark;
    this.opts = { ...this.opts, ...next };
    if (typeof next.model === 'string') {
      this.activeModel = next.model.trim() || 'auto';
    }
    if (next.effort) {
      this.activeEffort = next.effort;
    }
    const themeChanged = typeof next.isDark === 'boolean' && next.isDark !== prevDark;
    if (themeChanged && this.host) {
      this.host.dataset.theme = this.opts.isDark ? 'dark' : 'light';
    }
    const nextRoster = resolveStageRoster(this.opts);
    if (nextRoster.join(',') !== prevKey) {
      this.initActors();
    }
    if (this.chatHost && (next.model !== undefined || next.effort !== undefined || next.isDark !== undefined)) {
      this.renderChatPopup();
    }
    if (themeChanged && this.menuHost && this.lastMenuCtx) {
      const target = this.actors.find((a) => a.id === this.lastMenuCtx!.actorId) ?? this.actors[0];
      if (target) {
        this.openMiniMenu(target, this.lastMenuCtx.clientX, this.lastMenuCtx.clientY);
      } else {
        this.closeMiniMenu();
      }
    }
    if (!this.isAnimationAllowed()) {
      this.stop();
      this.render();
    } else {
      if (themeChanged) this.render();
      this.wake();
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.stop();
    this.clearAllTimers();
    this.exitPassThrough();
    this.clearStackObservers();
    this.closeChatPopup();
    this.closeMiniMenu();
    this.chatLoading = false;
    this.pendingReqId = '';
    this.chatStreamState = null;
    this.timedOutReqIds.clear();
    this.reducedMotionMql?.removeEventListener?.('change', this.onReducedMotionChange);
    this.reducedMotionMql = null;
    this.overlayBodyObserver?.disconnect();
    this.overlayBodyObserver = null;
    if (this.overlaySyncRaf !== null) {
      window.cancelAnimationFrame(this.overlaySyncRaf);
      this.overlaySyncRaf = null;
    }
    document.removeEventListener('visibilitychange', this.onVisibility);
    document.removeEventListener('pointerdown', this.onGlobalPointerDown, true);
    document.removeEventListener('click', this.onGlobalOverlayTrigger, true);
    document.removeEventListener('keydown', this.onGlobalOverlayTrigger, true);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('blur', this.onWindowDragCancel);
      window.removeEventListener('pointercancel', this.onWindowDragCancel, true);
    }
    this.chatBtn?.removeEventListener('pointerenter', this.onChatFabPointerProbe);
    this.chatBtn?.removeEventListener('pointermove', this.onChatFabPointerProbe);
    this.hitEls.clear();
    this.hitTransformCache.clear();
    this.meteors = [];
    this.orb = null;
    this.social = null;
    this.host?.remove();
    this.host = null;
    this.shadow = null;
    this.canvas = null;
    this.ctx = null;
    this.hitLayer = null;
    this.chatBtn = null;
  }

  private readonly onWindowDragCancel = () => {
    if (this.draggingActor) {
      this.finishDrag(true);
    }
  };

  private readonly onGlobalOverlayTrigger = () => {
    this.scheduleOverlayStackSync();
    this.scheduleTimer(() => this.syncOverlayStacking(), 80);
  };

  private readonly onGlobalPointerDown = (ev: PointerEvent) => {
    this.scheduleOverlayStackSync();
    const t = ev.target as Node | null;
    if (this.menuHost && t !== this.menuHost && !this.menuHost.contains(t)) {
      this.closeMiniMenu();
    }
    if (
      this.chatHost &&
      t !== this.chatHost &&
      !this.chatHost.contains(t) &&
      t !== this.host &&
      !(this.host && this.host.contains(t))
    ) {
      this.closeChatPopup();
    }
  };

  private readonly onVisibility = () => {
    if (document.hidden) {
      this.stop();
    } else if (this.opts.animated && !this.destroyed) {
      this.wake();
    }
  };

  private toLocal(ev: PointerEvent | MouseEvent): { x: number; y: number } {
    const r = this.canvas?.getBoundingClientRect();
    if (!r) return { x: this.stageW / 2, y: STAGE_H / 2 };
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  private readonly onChatFabPointerProbe = (ev: PointerEvent) => {
    if (this.draggingActor) return;
    if (hasUnderlyingInteractiveControl(ev.clientX, ev.clientY, this.host)) {
      this.enterPassThrough();
    }
  };

  private enterPassThrough(evadedActor?: PetActor): void {
    if (!this.host) return;
    if (!this.passThroughActive) {
      this.passThroughActive = true;
      this.hovering = false;
      this.host.setAttribute('data-pass-through', '1');
      window.addEventListener('pointermove', this.onPassThroughWatch, { passive: true });
    }
    if (evadedActor && !evadedActor.dragging) {
      // 轻巧往相反侧挪开一点，减少视觉叠压
      const dodgeDir: 1 | -1 = evadedActor.x >= this.stageW * 0.5 ? -1 : 1;
      evadedActor.vx = dodgeDir * 68;
      evadedActor.dir = dodgeDir;
      this.wake();
    }
    if (this.passThroughTimer !== null) window.clearTimeout(this.passThroughTimer);
    this.passThroughTimer = window.setTimeout(() => {
      this.exitPassThrough();
    }, 1800);
  }

  private exitPassThrough(): void {
    if (this.passThroughTimer !== null) {
      window.clearTimeout(this.passThroughTimer);
      this.passThroughTimer = null;
    }
    if (!this.passThroughActive) return;
    this.passThroughActive = false;
    this.host?.removeAttribute('data-pass-through');
    window.removeEventListener('pointermove', this.onPassThroughWatch);
  }

  private readonly onPassThroughWatch = (ev: PointerEvent) => {
    if (!this.passThroughActive || !this.host) {
      this.exitPassThrough();
      return;
    }
    const r = this.host.getBoundingClientRect();
    const pad = 6;
    const insideStage =
      ev.clientX >= r.left - pad &&
      ev.clientX <= r.right + pad &&
      ev.clientY >= r.top - pad &&
      ev.clientY <= r.bottom + pad;
    if (!insideStage || !hasUnderlyingInteractiveControl(ev.clientX, ev.clientY, this.host)) {
      this.exitPassThrough();
      return;
    }
    if (this.passThroughTimer !== null) window.clearTimeout(this.passThroughTimer);
    this.passThroughTimer = window.setTimeout(() => {
      this.exitPassThrough();
    }, 1800);
  };

  private onActorEnter(actor: PetActor, ev: PointerEvent): void {
    if (!this.draggingActor && hasUnderlyingInteractiveControl(ev.clientX, ev.clientY, this.host)) {
      this.enterPassThrough(actor);
      return;
    }
    this.hovering = true;
    this.lastInteractAt = Date.now();
    this.wake();
  }

  private readonly onLeave = () => {
    if (!this.draggingActor) {
      this.hovering = false;
    }
  };

  private onActorMove(actor: PetActor, hitEl: HTMLButtonElement, ev: PointerEvent): void {
    if (!this.draggingActor && hasUnderlyingInteractiveControl(ev.clientX, ev.clientY, this.host)) {
      this.enterPassThrough(actor);
      return;
    }
    const pt = this.toLocal(ev);
    const now = Date.now();
    this.pointerX = pt.x;
    this.pointerY = pt.y;
    this.lastInteractAt = now;
    if (this.draggingActor === actor) {
      if (Math.hypot(pt.x - this.dragStartX, pt.y - this.dragStartY) > 4) {
        this.dragMoved = true;
        hitEl.classList.add('dragging');
      }
      if (this.dragMoved) {
        const dt = Math.max(0.008, (now - this.dragLastTs) / 1000);
        const instVx = (pt.x - this.dragLastX) / dt;
        const instVy = (pt.y - this.dragLastY) / dt;
        this.dragThrowVx = this.dragThrowVx * 0.45 + instVx * 0.55;
        this.dragThrowVy = this.dragThrowVy * 0.45 + instVy * 0.55;
        this.dragLastX = pt.x;
        this.dragLastY = pt.y;
        this.dragLastTs = now;
        actor.vx = clamp(this.dragThrowVx * 0.3, -120, 120);
        actor.x = clamp(pt.x, 24, this.stageW - 28);
        actor.y = clamp(pt.y + 10, 18, GROUND_Y);
        this.syncHitBoxes();
      }
    } else {
      // 鼠标在宠物身上轻柔来回划动触发“顺毛撒娇”互动（可顺便哄好生气状态）
      if (now - actor.lastStrokeAt > 550) {
        actor.petStrokeDist = 0;
      } else {
        actor.petStrokeDist += Math.abs(pt.x - actor.lastStrokeX);
      }
      actor.lastStrokeX = pt.x;
      actor.lastStrokeAt = now;
      if (actor.petStrokeDist >= 42) {
        actor.petStrokeDist = 0;
        actor.sulkUntil = 0;
        actor.pokeCount = 0;
        actor.happyUntil = now + 2600;
        actor.scaleX = 1.1;
        actor.scaleY = 0.91;
        this.emitSparks(actor.x, actor.y - 22, 4, 'heart');
        if (Math.random() < 0.5) {
          this.emitSparks(actor.x, actor.y - 20, 2, 'note');
        }
        if (now >= actor.bubbleUntil) {
          const purrs = [
            cdpT('呼噜噜~ ♥', 'Purr~ ♥'),
            cdpT('好舒服呀~', 'So comfy~'),
            cdpT('再摸摸头 ♥', 'More headpats ♥'),
            cdpT('满血治愈 ✦', 'Fully healed ✦')
          ];
          actor.bubbleText = purrs[Math.floor(Math.random() * purrs.length)];
          actor.bubbleUntil = now + 1900;
        }
      }
    }
    this.wake();
  }

  private onActorDown(actor: PetActor, hitEl: HTMLButtonElement, ev: PointerEvent): void {
    if (ev.button !== 0) return;
    if (hasUnderlyingInteractiveControl(ev.clientX, ev.clientY, this.host)) {
      this.enterPassThrough(actor);
      return;
    }
    const pt = this.toLocal(ev);
    const now = Date.now();
    ev.stopPropagation();
    this.closeMiniMenu();
    this.lastInteractAt = now;
    this.draggingActor = actor;
    this.dragHitEl = hitEl;
    this.dragPointerId = ev.pointerId;
    this.dragStartX = pt.x;
    this.dragStartY = pt.y;
    this.dragLastX = pt.x;
    this.dragLastY = pt.y;
    this.dragLastTs = now;
    this.dragThrowVx = 0;
    this.dragThrowVy = 0;
    this.dragMoved = false;
    actor.dragging = true;
    try {
      hitEl.setPointerCapture(ev.pointerId);
    } catch {
      // 忽略模拟指针或不支持 capture 的环境
    }
    this.wake();
  }

  private onActorUp(hitEl: HTMLButtonElement, ev: PointerEvent, cancelled: boolean): void {
    if (!this.draggingActor || (this.dragPointerId !== null && ev.pointerId !== this.dragPointerId)) return;
    try {
      if (hitEl.hasPointerCapture?.(ev.pointerId)) {
        hitEl.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // 忽略释放异常
    }
    this.finishDrag(cancelled);
  }

  private finishDrag(cancelled: boolean): void {
    if (!this.draggingActor) return;
    const actor = this.draggingActor;
    const hitEl = this.dragHitEl;
    const moved = this.dragMoved;
    const throwVx = this.dragThrowVx;
    const throwVy = this.dragThrowVy;
    actor.dragging = false;
    hitEl?.classList.remove('dragging');
    this.draggingActor = null;
    this.dragHitEl = null;
    this.dragPointerId = null;

    if (cancelled) {
      this.wake();
      return;
    }

    const now = Date.now();
    if (!moved) {
      // 双击直接唤起宠物聊汇微窗
      if (this.opts.quickChatEnabled !== false && now - this.lastClickAt < 320) {
        this.lastClickAt = 0;
        this.openChatPopup();
        return;
      }
      this.lastClickAt = now;
      this.pokeActor(actor, now);
    } else {
      // 物理甩手抛投：根据松手速度弹跳并附带星光轨迹
      actor.vx = clamp(throwVx * 0.55, -240, 240);
      actor.vy = clamp(Math.min(throwVy * 0.55, -75), -210, -65);
      actor.scaleX = 0.88;
      actor.scaleY = 1.14;
      if (Math.abs(throwVx) > 130 && !this.reducedMotion) {
        actor.spinVel = (throwVx >= 0 ? 1 : -1) * Math.PI * 4.5;
        actor.bubbleText = cdpT('起飞啦~ ✦', 'Wheee~ ✦');
        actor.bubbleUntil = now + 1500;
      }
      this.emitRing(actor.x, actor.y - 6, '#38bdf8', 22);
      this.emitSparks(actor.x, actor.y - 16, 5, 'star');
    }
    this.wake();
  }

  private pokeActor(actor: PetActor, now: number): void {
    actor.pokeCount++;
    actor.comboCount = now - actor.lastPokeAt < 1300 ? actor.comboCount + 1 : 1;
    actor.lastPokeAt = now;
    const isComboFlip = actor.comboCount >= 3 && actor.pokeCount < 5;
    this.launchJump(actor, isComboFlip ? -152 : -135, isComboFlip);
    this.emitRing(actor.x, GROUND_Y - 2, isComboFlip ? '#f472b6' : '#38bdf8', 24);
    const other = this.actors.find((p) => p.id !== actor.id);
    if (actor.pokeCount >= 5) {
      actor.sulkUntil = now + 7000;
      actor.bubbleText = cdpT('哼！顺毛或投喂哄我', 'Hmph! Pet or feed me');
      actor.bubbleUntil = now + 3200;
      if (other) {
        other.dir = actor.x >= other.x ? 1 : -1;
        other.bubbleText = cdpT('别气啦摸摸头~', 'There there, calm down~');
        other.bubbleUntil = now + 2600;
      }
    } else if (isComboFlip) {
      actor.happyUntil = now + 2600;
      actor.bubbleText = cdpT('看我后空翻 ✦', 'Watch this backflip ✦');
      actor.bubbleUntil = now + 2000;
      this.emitSparks(actor.x, actor.y - 22, 7, 'note');
      this.emitBadge(actor.x, actor.y - 34, `${actor.comboCount}x ✦`, '#f472b6');
    } else {
      actor.happyUntil = now + 2000;
      const lines = [
        cdpT('在呢 ✦', 'Here ✦'),
        cdpT('灵感满满!', 'Full of ideas!'),
        this.opts.quickChatEnabled !== false
          ? cdpT('摸摸我或双击快聊~', 'Pet me or double-click to chat~')
          : cdpT('摸摸我吧~', 'Pet me~')
      ];
      actor.bubbleText = lines[(actor.pokeCount - 1) % lines.length];
      actor.bubbleUntil = now + 1900;
      this.emitSparks(actor.x, actor.y - 22, 5, 'star');
      if (other && Math.random() < 0.7) {
        other.dir = actor.x >= other.x ? 1 : -1;
        this.launchJump(other, -85, false);
        other.bubbleText = cdpT('我也在哦 ✦', "I'm here too ✦");
        other.bubbleUntil = now + 1700;
      }
    }
  }

  private onActorKeyDown(actor: PetActor, ev: KeyboardEvent): void {
    const step = 15;
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      actor.x = clamp(actor.x - step, 24, this.stageW - 28);
      actor.dir = -1;
      this.syncHitBoxes();
      this.wake();
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      actor.x = clamp(actor.x + step, 24, this.stageW - 28);
      actor.dir = 1;
      this.syncHitBoxes();
      this.wake();
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      actor.vy = -120;
      this.wake();
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      actor.y = GROUND_Y;
      this.syncHitBoxes();
      this.wake();
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      this.lastInteractAt = Date.now();
      this.pokeActor(actor, Date.now());
      this.wake();
    }
  }

  private closeMiniMenu(): void {
    this.menuHost?.remove();
    this.menuHost = null;
    this.lastMenuCtx = null;
  }

  private onActorContextMenu(actor: PetActor, ev: MouseEvent): void {
    if (hasUnderlyingInteractiveControl(ev.clientX, ev.clientY, this.host)) {
      this.enterPassThrough(actor);
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    this.lastInteractAt = Date.now();
    this.openMiniMenu(actor, ev.clientX, ev.clientY);
  }

  private openMiniMenu(target: PetActor, clientX: number, clientY: number): void {
    this.closeMiniMenu();
    this.lastMenuCtx = { actorId: target.id, clientX, clientY };
    const dark = this.opts.isDark;
    const host = document.createElement('div');
    host.dataset.agyPrismMascot = '1';
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483615;';
    const sh = host.attachShadow({ mode: 'open' });
    const left = clamp(clientX, 10, window.innerWidth - 238);
    const top = clamp(clientY - 306, 10, window.innerHeight - 314);
    const nextDockLabel = this.dockSide === 'right' ? cdpT('左侧', 'left side') : cdpT('右侧', 'right side');
    const playLabel =
      this.actors.length >= 3
        ? cdpT('{count} 宠派对 / 随机剧本', '{count}-pet party / random skit', { count: this.actors.length })
        : this.actors.length === 2
          ? cdpT('双宠贴贴 / 趣味互动', 'Duo boop / fun skit')
          : cdpT('原地开心转圈', 'Happy spin');
    sh.innerHTML = `
      <style>
        .m {
          position:fixed;left:${left}px;top:${top}px;pointer-events:auto;min-width:228px;padding:6px;border-radius:14px;
          background:${dark ? 'rgba(16,20,30,0.96)' : 'rgba(255,255,255,0.98)'};
          border:1px solid ${dark ? 'rgba(148,187,255,0.18)' : 'rgba(15,23,42,0.12)'};
          box-shadow:0 20px 48px rgba(0,0,0,${dark ? '0.62' : '0.16'}), 0 1px 0 rgba(255,255,255,${dark ? '0.06' : '0.9'}) inset;
          color:${dark ? '#eceff6' : '#0f172a'};
          font:500 12px/1.35 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;
          backdrop-filter:blur(16px);
        }
        button {
          width:100%;border:none;background:transparent;color:inherit;text-align:left;
          padding:6px 8px;border-radius:9px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;font:inherit;
          transition:background 130ms ease, color 130ms ease;
        }
        button:hover, button:focus-visible {
          outline:none;
          background:${dark ? 'rgba(56,189,248,0.14)' : 'rgba(14,165,233,0.09)'};
          color:${dark ? '#e0f2fe' : '#0c4a6e'};
        }
        .mi-l { display:inline-flex;align-items:center;gap:8px;min-width:0; }
        .mi-ic {
          width:22px;height:22px;border-radius:7px;flex-shrink:0;display:grid;place-items:center;
          background:${dark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.04)'};
          border:1px solid ${dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)'};
        }
        .mi-ic.ic-summary { background:${dark ? 'rgba(14,165,233,0.14)' : 'rgba(14,165,233,0.09)'}; border-color:${dark ? 'rgba(56,189,248,0.28)' : 'rgba(14,165,233,0.2)'}; }
        .mi-ic.ic-usage { background:${dark ? 'rgba(16,185,129,0.14)' : 'rgba(16,185,129,0.09)'}; border-color:${dark ? 'rgba(52,211,153,0.28)' : 'rgba(16,185,129,0.2)'}; }
        .mi-ic.ic-feed { background:${dark ? 'rgba(251,146,60,0.14)' : 'rgba(251,146,60,0.09)'}; border-color:${dark ? 'rgba(251,146,60,0.26)' : 'rgba(251,146,60,0.2)'}; }
        .mi-ic.ic-play { background:${dark ? 'rgba(168,85,247,0.14)' : 'rgba(168,85,247,0.09)'}; border-color:${dark ? 'rgba(168,85,247,0.26)' : 'rgba(168,85,247,0.2)'}; }
        .mi-ic.ic-talent { background:${dark ? 'rgba(244,114,182,0.14)' : 'rgba(244,114,182,0.09)'}; border-color:${dark ? 'rgba(244,114,182,0.26)' : 'rgba(244,114,182,0.2)'}; }
        .mi-ic.ic-chat { background:${dark ? 'rgba(99,102,241,0.14)' : 'rgba(99,102,241,0.09)'}; border-color:${dark ? 'rgba(129,140,248,0.26)' : 'rgba(99,102,241,0.2)'}; }
        .mi-tag {
          font-size:10px;font-weight:600;padding:1.5px 6px;border-radius:999px;flex-shrink:0;
          color:${dark ? '#94a3b8' : '#64748b'};
          background:${dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)'};
        }
        .pm-svg-ico { display:block; flex-shrink:0; }
        hr { border:none;border-top:1px solid ${dark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.09)'}; margin:5px 4px; }
      </style>
      <div class="m" role="menu" aria-label="${escHtml(cdpT('宠物互动快捷菜单', 'Pet companion quick menu'))}">
        <button type="button" role="menuitem" data-a="feed"><span class="mi-l"><span class="mi-ic ic-feed">${renderMascotUiIcon('feed', 'menu', 14)}</span><span>${escHtml(cdpT('投喂星糖 / 咖啡', 'Feed star candy / coffee'))}</span></span><span class="mi-tag">${escHtml(cdpT('消气', 'Cheer'))}</span></button>
        <button type="button" role="menuitem" data-a="play"><span class="mi-l"><span class="mi-ic ic-play">${renderMascotUiIcon('play', 'menu', 14)}</span><span>${escHtml(playLabel)}</span></span><span class="mi-tag">${escHtml(cdpT('互动', 'Play'))}</span></button>
        <button type="button" role="menuitem" data-a="talent"><span class="mi-l"><span class="mi-ic ic-talent">${renderMascotUiIcon('talent', 'menu', 14)}</span><span>${escHtml(cdpT('才艺秀 / 随机剧场', 'Talent show / random skit'))}</span></span><span class="mi-tag">${escHtml(cdpT('36剧', '36'))}</span></button>
        <button type="button" role="menuitem" data-a="dock"><span class="mi-l"><span class="mi-ic">${renderMascotUiIcon('dock', 'menu', 14)}</span><span>${escHtml(cdpT('移到输入框{side}', 'Move to composer {side}', { side: nextDockLabel }))}</span></span><span class="mi-tag">${escHtml(cdpT('避让', 'Dock'))}</span></button>
        <button type="button" role="menuitem" data-a="pause"><span class="mi-l"><span class="mi-ic">${renderMascotUiIcon(this.userPaused ? 'resume' : 'pause', 'menu', 14)}</span><span>${escHtml(this.userPaused ? cdpT('恢复宠物动效', 'Resume pet motion') : cdpT('暂停宠物动效', 'Pause pet motion'))}</span></span><span class="mi-tag">${escHtml(this.userPaused ? cdpT('静止', 'Paused') : cdpT('运行', 'Live'))}</span></button>
        ${this.opts.quickChatEnabled !== false ? `<hr />
        <button type="button" role="menuitem" data-a="summary"><span class="mi-l"><span class="mi-ic ic-summary">${renderMascotUiIcon('summary', 'menu', 14)}</span><span>${escHtml(cdpT('总结当前会话进度', 'Summarize session progress'))}</span></span><span class="mi-tag">Flash</span></button>
        <button type="button" role="menuitem" data-a="today"><span class="mi-l"><span class="mi-ic ic-usage">${renderMascotUiIcon('usage', 'menu', 14)}</span><span>${escHtml(cdpT('今日用量与额度快报', "Today's usage & quota brief"))}</span></span><span class="mi-tag">Flash</span></button>
        <button type="button" role="menuitem" data-a="chat"><span class="mi-l"><span class="mi-ic ic-chat">${renderMascotUiIcon('chat', 'menu', 14)}</span><span>${escHtml(cdpT('打开宠物小聊窗口…', 'Open pet quick chat…'))}</span></span><span class="mi-tag">${escHtml(cdpT('问答', 'Chat'))}</span></button>
        ` : ''}
      </div>
    `;
    document.body.appendChild(host);
    this.menuHost = host;
    const menuEl = sh.querySelector<HTMLElement>('.m');
    menuEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.closeMiniMenu();
      }
    });
    menuEl?.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('button[data-a]');
      if (!btn) return;
      const act = btn.dataset.a;
      this.closeMiniMenu();
      if (act === 'feed') {
        const now = Date.now();
        for (const a of this.actors) {
          a.pokeCount = 0;
          a.sulkUntil = 0;
          a.happyUntil = now + 3600;
          this.launchJump(a, -125, false);
          this.emitRing(a.x, GROUND_Y - 2, '#fb7185', 24);
          this.emitSparks(a.x, a.y - 22, 6, 'heart');
        }
        this.setActorBubble(target, Math.random() > 0.5 ? cdpT('☕ 真香~', '☕ Tasty~') : cdpT('满血复活 ✦', 'Full energy ✦'), 2600, now);
        const feedExtras = [
          cdpT('分我一颗~ ♥', 'Save me one~ ♥'),
          cdpT('能量拉满 ✦', 'Energy maxed ✦'),
          cdpT('超好吃的!', 'So yummy!'),
          cdpT('干饭真快乐 ♪', 'Snack time joy ♪')
        ];
        const others = this.actors.filter((a) => a.id !== target.id);
        others.slice(0, 2).forEach((other, idx) => {
          this.setActorBubble(other, feedExtras[idx % feedExtras.length], 2400, now);
        });
        this.wake();
      } else if (act === 'play') {
        const pool = this.actors.length >= 2 ? MULTI_PLAY_SCRIPTS : SOLO_SOCIAL_SCRIPTS;
        this.triggerSocialInteraction(this.pickRandomSocialKind(pool));
      } else if (act === 'talent') {
        this.triggerSocialInteraction(this.pickRandomSocialKind(TALENT_SHOW_SCRIPTS));
      } else if (act === 'pause') {
        this.userPaused = !this.userPaused;
        if (this.userPaused) {
          this.stop();
          this.render();
        } else {
          this.wake();
        }
      } else if (act === 'dock') {
        this.dockSide = this.dockSide === 'right' ? 'left' : 'right';
        saveDockSide(this.dockSide);
        if (this.host) this.host.dataset.dockSide = this.dockSide;
        this.lastAnchorKey = '';
        this.syncAnchor(this.lastComposerEl);
      } else if (act === 'summary') {
        this.openChatPopup();
        this.dispatchAsk('session_summary');
      } else if (act === 'today') {
        this.openChatPopup();
        this.dispatchAsk('today_brief');
      } else if (act === 'chat') {
        this.openChatPopup();
      }
    });
  }

  private toggleChatPopup(): void {
    if (this.chatHost) this.closeChatPopup();
    else this.openChatPopup();
  }

  private closeChatPopup(): void {
    this.chatHost?.remove();
    this.chatHost = null;
  }

  private openChatPopup(): void {
    if (this.opts.quickChatEnabled === false) return;
    this.opts.onWarmupAssistant?.({ model: this.activeModel, effort: this.activeEffort });
    if (this.chatHost) {
      this.renderChatPopup();
      return;
    }
    const host = document.createElement('div');
    host.id = MASCOT_CHAT_HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483608;';
    host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    this.chatHost = host;
    this.renderChatPopup();
  }

  private dispatchAsk(kind: MascotQuickAskKind, question?: string): void {
    if (this.opts.quickChatEnabled === false || this.chatLoading) return;
    this.finishActiveStream();
    const reqId = `mreq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.pendingReqId = reqId;
    this.chatLoading = true;
    this.lastInteractAt = Date.now();

    const userLabel =
      kind === 'session_summary'
        ? cdpT('帮我总结一下当前会话进度', 'Summarize my current session progress')
        : kind === 'today_brief'
          ? cdpT('播报一下今天的用量与额度', "Give me today's usage and quota brief")
          : kind === 'cheer'
            ? cdpT('给我打打气聊两句', 'Cheer me up with a quick chat')
            : question || '';
    if (userLabel) {
      this.chatHistory.push({ id: this.nextChatMsgId(), role: 'user', text: userLabel });
      this.trimChatHistory();
    }
    const lead = this.actors[0];
    if (lead) {
      this.setActorBubble(lead, cdpT('思考回答中…', 'Thinking…'), 8000);
      lead.vy = -80;
    }
    this.renderChatPopup();
    this.wake();

    this.armChatTimeout(reqId);

    if (this.opts.onAskAssistant) {
      try {
        this.opts.onAskAssistant({
          requestId: reqId,
          kind,
          species: this.activeRoster[0] || this.opts.species,
          duo: this.activeRoster.length >= 2,
          roster: [...this.activeRoster],
          question,
          model: this.activeModel,
          effort: this.activeEffort
        });
      } catch {
        this.receiveAssistantReply({
          requestId: reqId,
          reply: cdpT('发送请求时发生异常，已自动解锁，请重试 ✦', 'Request error. Input unlocked—please retry ✦'),
          modelUsed: 'error'
        });
      }
    } else {
      this.scheduleTimer(() => {
        this.receiveAssistantReply({
          requestId: reqId,
          reply: cdpT('宠物助理通道未连接，打开增强模式后即可使用最低成本模型汇总问答 ✦', 'Pet assistant bridge offline. Enable Enhanced Mode to use low-cost summaries ✦'),
          modelUsed: 'offline'
        });
      }, 240);
    }
  }

  private renderChatPopup(): void {
    if (!this.chatHost?.shadowRoot) return;
    const dark = this.opts.isDark;
    const anchor = this.anchorRect;
    const baseTop = this.effectiveAnchorTop ?? anchor?.top ?? null;
    const popW = 342;
    const left = anchor
      ? clamp(
          this.dockSide === 'left' ? anchor.left + 10 : anchor.right - popW - 10,
          12,
          window.innerWidth - popW - 12
        )
      : Math.max(12, window.innerWidth - popW - 24);
    const bottom = baseTop !== null ? Math.max(76, window.innerHeight - baseTop + 66) : 96;

    const isAutoModel = this.activeModel.toLowerCase() === 'auto';
    const resolvedModel = resolveCliModelAndEffort(
      isAutoModel ? 'gemini-4-hydrogen' : this.activeModel,
      this.activeEffort
    );
    const effortTag =
      resolvedModel.effectiveEffort === 'xhigh'
        ? 'XHigh'
        : resolvedModel.effectiveEffort[0].toUpperCase() + resolvedModel.effectiveEffort.slice(1);
    const modelDisplay = resolvedModel.preset ? resolvedModel.preset.label : resolvedModel.cliModel;
    const modelPrefix = cdpT('当前模型：', 'Model: ');
    const subLabel = isAutoModel
      ? `${modelPrefix}${modelDisplay} · ${effortTag}${cdpT('（自动优选）', ' (Auto)')}`
      : `${modelPrefix}${modelDisplay} · ${effortTag}`;

    const visibleHistory = this.chatHistory.slice(-6);
    const hasActiveStreamBubble = Boolean(
      this.chatStreamState &&
        this.chatLoading &&
        visibleHistory.some((m) => m.id === this.chatStreamState?.petMsgId)
    );
    const msgsHtml =
      visibleHistory.length > 0
        ? visibleHistory
            .map((m) => {
              const cls = m.role === 'user' ? 'msg-u' : m.role === 'partner' ? 'msg-p2' : 'msg-p';
              const tag = m.role === 'user' ? cdpT('你', 'You') : m.role === 'partner' ? cdpT('伙伴', 'Buddy') : cdpT('主宠', 'Pet');
              const isStreaming = Boolean(m.streaming && !this.reducedMotion);
              const caretHtml = isStreaming ? '<span class="tw-caret" aria-hidden="true"></span>' : '';
              const metaHtml = m.meta && !m.streaming ? `<div class="meta">${escHtml(m.meta)}</div>` : '';
              return `<div class="msg ${cls}${isStreaming ? ' is-streaming' : ''}" data-msg-id="${escHtml(m.id)}"><span class="tag">${escHtml(tag)}</span><span class="txt">${escHtml(m.text)}</span>${caretHtml}${metaHtml}</div>`;
            })
            .join('')
        : `<div class="empty">${escHtml(cdpT('点上方快捷卡片，或直接和我聊两句 ✦', 'Pick a quick prompt above, or just say hi ✦'))}</div>`;

    this.chatHost.shadowRoot.innerHTML = `
      <style>
        *, *::before, *::after { box-sizing: border-box; }
        .card {
          position: fixed; left: ${left}px; bottom: ${bottom}px; width: ${popW}px; pointer-events: auto;
          border-radius: 15px; padding: 12px 13px;
          background: ${dark ? 'rgba(15, 19, 30, 0.96)' : 'rgba(255, 255, 255, 0.98)'};
          border: 1px solid ${dark ? 'rgba(125, 211, 252, 0.22)' : 'rgba(15, 23, 42, 0.12)'};
          box-shadow: 0 22px 54px rgba(0, 0, 0, ${dark ? '0.64' : '0.16'}), 0 1px 0 rgba(255,255,255,${dark ? '0.06' : '0.9'}) inset;
          color: ${dark ? '#e2e8f0' : '#0f172a'};
          font: 500 12px/1.45 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
          backdrop-filter: blur(16px);
        }
        .head { display:flex; align-items:flex-start; justify-content:space-between; gap:8px; margin-bottom:9px; }
        .head-l { display:flex; align-items:center; gap:8px; min-width:0; }
        .brand-ic {
          width:26px; height:26px; border-radius:8px; flex-shrink:0; display:grid; place-items:center;
          background:${dark ? 'linear-gradient(135deg, rgba(56,189,248,0.18), rgba(129,140,248,0.22))' : 'linear-gradient(135deg, rgba(14,165,233,0.12), rgba(99,102,241,0.14))'};
          border:1px solid ${dark ? 'rgba(125,211,252,0.26)' : 'rgba(56,189,248,0.26)'};
        }
        .title { font-weight:700; font-size:12.5px; line-height:1.25; }
        .sub { font-size:10px; color:${dark ? '#94a3b8' : '#64748b'}; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:254px; }
        .x { border:none; background:transparent; color:inherit; cursor:pointer; font-size:16px; line-height:1; opacity:0.65; padding:2px 5px; border-radius:6px; }
        .x:hover { opacity:1; background:${dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)'}; }
        .chips { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:9px; }
        .chip {
          display:inline-flex; align-items:center; gap:5px;
          border:1px solid ${dark ? 'rgba(56,189,248,0.26)' : 'rgba(14,165,233,0.24)'};
          background:${dark ? 'linear-gradient(180deg, rgba(30,41,59,0.78), rgba(15,23,42,0.88))' : 'linear-gradient(180deg, #ffffff, #f8fbff)'};
          color:${dark ? '#e0f2fe' : '#0f172a'};
          border-radius:10px; padding:4.5px 9px 4.5px 7px; font-size:11px; font-weight:600; cursor:pointer;
          box-shadow:0 1px 2px rgba(15,23,42,${dark ? '0.28' : '0.06'});
          transition:transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
        }
        .chip[data-k="session_summary"] {
          border-color:${dark ? 'rgba(56,189,248,0.32)' : 'rgba(14,165,233,0.28)'};
        }
        .chip[data-k="today_brief"] {
          border-color:${dark ? 'rgba(52,211,153,0.30)' : 'rgba(16,185,129,0.28)'};
        }
        .chip[data-k="cheer"] {
          border-color:${dark ? 'rgba(251,191,36,0.30)' : 'rgba(245,158,11,0.28)'};
        }
        .chip:hover:not(:disabled) {
          transform:translateY(-1px);
          border-color:${dark ? 'rgba(125,211,252,0.55)' : 'rgba(14,165,233,0.52)'};
          box-shadow:0 4px 12px rgba(14,165,233,${dark ? '0.20' : '0.14'});
        }
        .chip:disabled { opacity:0.5; cursor:wait; }
        .pm-svg-ico { display:block; flex-shrink:0; }
        .msgs { min-height:112px; max-height:260px; overflow-y:auto; display:flex; flex-direction:column; gap:6px; margin-bottom:10px; padding-right:2px; }
        .empty { flex:1; display:flex; align-items:center; justify-content:center; font-size:11.5px; color:${dark ? '#94a3b8' : '#64748b'}; padding:16px 8px; text-align:center; }
        .msg { padding:6px 8.5px; border-radius:9px; font-size:11.5px; word-break:break-word; border:1px solid transparent; transition:border-color 180ms ease; }
        .msg-u { align-self:flex-end; background:${dark ? 'rgba(139,92,246,0.22)' : 'rgba(99,102,241,0.12)'}; max-width:86%; }
        .msg-p { align-self:flex-start; background:${dark ? 'rgba(255,255,255,0.06)' : '#f1f5f9'}; max-width:92%; }
        .msg-p2 { align-self:flex-start; background:${dark ? 'rgba(45,212,191,0.12)' : 'rgba(20,184,166,0.10)'}; max-width:88%; }
        .msg.is-streaming { border-color:${dark ? 'rgba(56,189,248,0.28)' : 'rgba(14,165,233,0.26)'}; }
        .tag { font-size:9.5px; font-weight:700; opacity:0.7; margin-right:5px; }
        .txt { white-space:pre-wrap; }
        .tw-caret {
          display:inline-block; width:2px; height:12px; margin-left:2px; border-radius:1px; vertical-align:-1.5px;
          background:${dark ? '#38bdf8' : '#0284c7'};
          box-shadow:0 0 6px ${dark ? 'rgba(56,189,248,0.65)' : 'rgba(2,132,199,0.35)'};
          animation:tw-blink 0.85s ease-in-out infinite;
        }
        @keyframes tw-blink {
          0%, 45% { opacity: 1; }
          60%, 100% { opacity: 0.14; }
        }
        .meta { font-size:9.5px; opacity:0.58; margin-top:2px; }
        .loading { font-size:11px; color:#38bdf8; padding:4px 2px; }
        .form { display:flex; gap:6px; }
        .inp {
          flex:1; min-width:0; border-radius:9px; padding:6px 9px; font:inherit; font-size:11.5px; outline:none;
          border:1px solid ${dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.15)'};
          background:${dark ? 'rgba(255,255,255,0.06)' : '#f8fafc'}; color:inherit;
        }
        .inp:focus { border-color:#38bdf8; }
        .send {
          border:none; border-radius:9px; padding:0 12px; font-weight:600; font-size:11.5px; cursor:pointer;
          background:linear-gradient(135deg,#0ea5e9,#8b5cf6); color:#fff;
        }
        .send:disabled { opacity:0.5; cursor:wait; }
      </style>
      <div class="card">
        <div class="head">
          <div class="head-l">
            <span class="brand-ic">${renderMascotUiIcon('brand', 'chat', 16)}</span>
            <div>
              <div class="title">${escHtml(cdpT('宠物伴侣快聊', 'Pet Companion Chat'))}</div>
              <div class="sub" title="${escHtml(subLabel)}">${escHtml(subLabel)}</div>
            </div>
          </div>
          <button type="button" class="x" aria-label="${escHtml(cdpT('关闭', 'Close'))}">×</button>
        </div>
        <div class="chips">
          <button type="button" class="chip" data-k="session_summary" ${this.chatLoading ? 'disabled' : ''}>${renderMascotUiIcon('summary', 'chip', 15)}<span>${escHtml(cdpT('总结当前进度', 'Session Summary'))}</span></button>
          <button type="button" class="chip" data-k="today_brief" ${this.chatLoading ? 'disabled' : ''}>${renderMascotUiIcon('usage', 'chip', 15)}<span>${escHtml(cdpT('今日用量快报', "Today's Usage"))}</span></button>
          <button type="button" class="chip" data-k="cheer" ${this.chatLoading ? 'disabled' : ''}>${renderMascotUiIcon('cheer', 'chip', 15)}<span>${escHtml(cdpT('打气互动', 'Cheer Up'))}</span></button>
        </div>
        <div class="msgs">
          ${msgsHtml}
          ${this.chatLoading && !hasActiveStreamBubble ? `<div class="loading">${escHtml(cdpT('✦ 宠物正在调用 {model} 整理中…', '✦ Asking {model}…', { model: modelDisplay }))}</div>` : ''}
        </div>
        <div class="form">
          <input class="inp" type="text" placeholder="${escHtml(cdpT('问宠物进度、用量或随便聊一句…', 'Ask about progress, usage, or chat…'))}" ${this.chatLoading ? 'disabled' : ''} />
          <button type="button" class="send" ${this.chatLoading ? 'disabled' : ''}>${escHtml(cdpT('发送', 'Send'))}</button>
        </div>
      </div>
    `;

    const sh = this.chatHost.shadowRoot;
    sh.querySelector('.x')?.addEventListener('click', () => this.closeChatPopup());
    for (const chip of sh.querySelectorAll<HTMLButtonElement>('.chip')) {
      chip.addEventListener('click', () => {
        const k = chip.dataset.k as MascotQuickAskKind | undefined;
        if (k) this.dispatchAsk(k);
      });
    }
    const inp = sh.querySelector<HTMLInputElement>('.inp');
    const submit = () => {
      const q = inp?.value.trim() || '';
      if (!q) return;
      this.dispatchAsk('custom', q);
    };
    sh.querySelector('.send')?.addEventListener('click', submit);
    inp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        submit();
      } else if (e.key === 'Escape') {
        this.closeChatPopup();
      }
    });
    const msgsEl = sh.querySelector<HTMLElement>('.msgs');
    if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  private emitSparks(x: number, y: number, count: number, kind: SparkParticle['kind']): void {
    const actualCount = this.reducedMotion ? Math.max(1, Math.ceil(count * 0.4)) : count;
    const palette =
      kind === 'heart'
        ? ['#fb7185', '#f472b6']
        : kind === 'spark' || kind === 'bolt'
          ? ['#fbbf24', '#f97316', '#fde047']
          : kind === 'sweat'
            ? ['#38bdf8', '#93c5fd']
            : kind === 'note'
              ? ['#38bdf8', '#a78bfa', '#f472b6', '#34d399']
              : kind === 'code'
                ? ['#38bdf8', '#818cf8', '#2dd4bf']
                : kind === 'petal'
                  ? ['#f9a8d4', '#c4b5fd', '#7dd3fc', '#fde68a']
                  : kind === 'confetti'
                    ? ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6']
                    : ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24'];
    const codeGlyphs = ['{}', '</>', '=>', '✦'];
    const noteGlyphs = ['♪', '♬'];
    const maxSparks = this.getMaxSparks();
    for (let i = 0; i < actualCount; i++) {
      if (this.sparks.length >= maxSparks) break;
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * (kind === 'confetti' ? 88 : kind === 'note' ? 30 : 52),
        vy: -(24 + Math.random() * (kind === 'confetti' ? 68 : kind === 'note' ? 22 : 38)),
        color: palette[i % palette.length],
        r: 1.9 + Math.random() * 1.5,
        life: 1,
        kind,
        glyph:
          kind === 'code'
            ? codeGlyphs[i % codeGlyphs.length]
            : kind === 'note'
              ? noteGlyphs[i % noteGlyphs.length]
              : undefined
      });
    }
  }

  private stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /** 任务运行时（无论白天还是深夜）绝对禁止进入睡眠！ */
  private isSleeping(now: number): boolean {
    if (
      this.forceAwakeTaskRunning ||
      isWorkingMood(this.mood) ||
      this.chatLoading ||
      Boolean(this.chatHost) ||
      this.hovering ||
      Boolean(this.draggingActor) ||
      now < this.celebrateUntil ||
      Boolean(this.social) ||
      Boolean(this.orb)
    ) {
      return false;
    }
    const hour = new Date(now).getHours();
    const idleLimit = hour >= 23 || hour < 5 ? 60_000 : 95_000;
    return now - this.lastInteractAt > idleLimit;
  }

  private wake(): void {
    if (!this.isAnimationAllowed() || document.hidden || this.rafId !== null) return;
    let last = performance.now();
    const tick = (nowPerf: number) => {
      if (!this.isAnimationAllowed() || document.hidden) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.004, (nowPerf - last) / 1000));
      last = nowPerf;
      this.step(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private step(dt: number): void {
    const now = Date.now();
    const working = this.forceAwakeTaskRunning || isWorkingMood(this.mood) || this.chatLoading;
    const sleeping = this.isSleeping(now);
    const isNight = (() => {
      const h = new Date(now).getHours();
      return h >= 23 || h < 5;
    })();

    // 自动周期性触发单宠 / 多宠社交互动（非睡眠、非拖拽状态）
    if (!sleeping && !this.draggingActor && !this.social && !this.orb && now >= this.nextSocialAt) {
      if (this.actors.length >= 2) {
        const workPick = working ? this.pickRandomSocialKind(WORKING_SOCIAL_SCRIPTS_MULTI) : undefined;
        this.triggerSocialInteraction(workPick);
      } else if (!working) {
        this.triggerSocialInteraction();
      } else {
        const workPick = this.pickRandomSocialKind(WORKING_SOCIAL_SCRIPTS_SOLO);
        this.triggerSocialInteraction(workPick);
      }
    }
    if (this.social && now >= this.social.untilMs) {
      this.clearSocialTimers();
      this.social = null;
    }

    // 执行 20 种单宠 / 多宠社交剧本实时物理与状态机
    if (this.social) {
      const sc = this.social;
      sc.phase += dt;
      if (sc.flashAlpha > 0) {
        sc.flashAlpha = Math.max(0, sc.flashAlpha - dt * 1.9);
      }

      if (sc.kind === 'sing') {
        for (const a of this.actors) {
          if (a.dragging) continue;
          a.vx *= Math.pow(0.08, dt);
          const dirSign = a.id % 2 === 0 ? 1 : -1;
          a.tilt = Math.sin(sc.phase * 4.5 + a.id * 0.7) * dirSign * (this.reducedMotion ? 0.04 : 0.15);
          if (Math.random() < dt * 1.1) {
            this.emitSparks(a.x, a.y - 24, 1, 'note');
          }
        }
      } else if (sc.kind === 'hide_peek') {
        if (sc.stage === 0 && sc.phase < 1.2) {
          for (const a of this.actors) {
            if (a.dragging) continue;
            a.vx = 0;
            a.scaleX += (1.32 - a.scaleX) * Math.min(1, dt * 14);
            a.scaleY += (0.42 - a.scaleY) * Math.min(1, dt * 14);
          }
        } else if (sc.stage === 0) {
          sc.stage = 1;
          const peekLines = [
            cdpT('哇！抓到你了 ✦', 'Boo! Found you ✦'),
            cdpT('吓你一跳哈哈!', 'Gotcha haha!'),
            cdpT('躲猫猫大成功 ♥', 'Peek-a-boo win ♥')
          ];
          this.actors.forEach((a, idx) => {
            if (a.dragging) return;
            this.launchJump(a, -142 - (idx % 2) * 10, !this.reducedMotion);
            a.happyUntil = now + 2400;
            this.emitRing(a.x, GROUND_Y - 2, idx % 2 === 0 ? '#f472b6' : '#38bdf8', 26);
            this.emitSparks(a.x, a.y - 20, 6, 'confetti');
            if (idx < 2) this.setActorBubble(a, peekLines[idx % peekLines.length], 2000, now);
          });
        }
      } else if (sc.kind === 'acrobatics') {
        if (sc.stage === 0 && sc.phase < 0.55) {
          for (const a of this.actors) {
            if (a.dragging) continue;
            a.vx = 0;
            a.scaleX += (1.26 - a.scaleX) * Math.min(1, dt * 14);
            a.scaleY += (0.64 - a.scaleY) * Math.min(1, dt * 14);
          }
        } else if (sc.stage === 0) {
          sc.stage = 1;
          const ringPalette = ['#38bdf8', '#a78bfa', '#34d399', '#f472b6', '#fbbf24', '#2dd4bf'];
          this.actors.forEach((a, idx) => {
            if (a.dragging) return;
            this.launchJump(a, -152, !this.reducedMotion);
            if (!this.reducedMotion) {
              a.spinVel = (idx % 2 === 0 ? 1 : -1) * Math.PI * 7.2;
            }
            a.happyUntil = now + 2600;
            this.emitRing(a.x, GROUND_Y - 2, ringPalette[idx % ringPalette.length], 28);
            this.emitSparks(a.x, a.y - 22, 7, 'confetti');
          });
          this.setActorBubble(this.actors[0], cdpT('满分 10.0 大风车 ✦', '10.0 pinwheel flip ✦'), 2200, now);
          if (this.actors[1]) this.setActorBubble(this.actors[1], cdpT('杂技团起飞 🎪', 'Circus lift-off 🎪'), 2000, now);
        }
      } else if (sc.kind === 'coffee_break') {
        const centerX = this.stageW * 0.5;
        for (const a of this.actors) {
          if (a.dragging) continue;
          const dist = centerX - a.x;
          a.vx = Math.abs(dist) > 46 ? Math.sign(dist) * 24 : a.vx * Math.pow(0.1, dt);
          a.dir = dist >= 0 ? 1 : -1;
          if (Math.random() < dt * 0.85) {
            this.emitSparks(a.x, a.y - 22, 1, 'bubble');
          }
        }
      } else if (sc.kind === 'meteor_wish') {
        for (const a of this.actors) {
          if (a.dragging) continue;
          a.vx *= Math.pow(0.08, dt);
          a.tilt = -0.06 * a.dir;
          if (Math.random() < dt * 0.7) {
            this.emitSparks(a.x, a.y - 24, 1, 'star');
          }
        }
      } else if (sc.kind === 'rainbow_parade') {
        const dir = sc.paradeDir ?? 1;
        const speed = this.reducedMotion ? 56 : 112;
        const trailKinds: Array<SparkParticle['kind']> = ['star', 'petal', 'bolt', 'spark'];
        let hitEdge = false;
        for (const a of this.actors) {
          if (a.dragging) continue;
          a.vx = dir * speed;
          a.dir = dir;
          if ((dir > 0 && a.x >= this.stageW - 32) || (dir < 0 && a.x <= 26)) {
            hitEdge = true;
          }
          if (Math.random() < dt * 3.8) {
            this.emitSparks(a.x - dir * 10, a.y - 12, 1, trailKinds[a.id % trailKinds.length]);
          }
        }
        if (hitEdge) {
          sc.paradeDir = (dir * -1) as 1 | -1;
        }
      } else if (sc.kind === 'conga' && this.actors.length >= 2) {
        const dir = sc.paradeDir ?? 1;
        const speed = this.reducedMotion ? 32 : 52;
        const ordered = [...this.actors].sort((a, b) => (dir > 0 ? b.x - a.x : a.x - b.x));
        const lead = ordered[0];
        if (lead && !lead.dragging) {
          lead.vx = dir * speed;
          lead.dir = dir;
          if ((dir > 0 && lead.x >= this.stageW - 34) || (dir < 0 && lead.x <= 28)) {
            sc.paradeDir = (dir * -1) as 1 | -1;
          }
        }
        const hopBeat = Math.floor(sc.phase * 3.6);
        ordered.forEach((a, idx) => {
          if (a.dragging) return;
          if (idx > 0) {
            const front = ordered[idx - 1];
            const targetX = front.x - dir * Math.max(24, this.minGap);
            const dx = targetX - a.x;
            a.vx = clamp(dx * 3.6, -78, 78);
            a.dir = dir;
          }
          if (a.y >= GROUND_Y && (hopBeat + idx) % 2 === 0 && Math.random() < dt * 4.5) {
            this.launchJump(a, -76, false);
            this.emitSparks(a.x, a.y - 22, 1, idx % 2 === 0 ? 'note' : 'petal');
          }
        });
      } else if (sc.kind === 'orbit_dance' && this.actors.length >= 2) {
        const centerX = this.stageW * 0.5;
        const amp = Math.max(28, (this.stageW - 72) * 0.44);
        const count = this.actors.length;
        this.actors.forEach((a, idx) => {
          if (a.dragging) return;
          const phaseOff = (idx * Math.PI * 2) / count;
          const targetX = centerX + Math.sin(sc.phase * 2.1 + phaseOff) * amp;
          const dx = targetX - a.x;
          a.vx = clamp(dx * 3.4, -95, 95);
          a.dir = Math.abs(a.vx) > 4 ? (a.vx >= 0 ? 1 : -1) : a.dir;
          if (Math.random() < dt * 1.1) {
            this.emitSparks(a.x, a.y - 18, 1, idx % 2 === 0 ? 'petal' : 'star');
          }
        });
      } else if (sc.kind === 'code_review' && this.actors.length >= 2) {
        const revIdx = sc.leaderIdx ?? 0;
        const reviewer = this.actors[revIdx] ?? this.actors[0];
        const peers = this.actors.filter((a) => a.id !== reviewer.id);
        const leftSpot = 32;
        const rightSpot = this.stageW - 36;
        if (!reviewer.dragging) {
          reviewer.vx = clamp((rightSpot - reviewer.x) * 3.2, -72, 72);
          reviewer.dir = -1;
        }
        const peerSpan = Math.max(40, rightSpot - leftSpot - 46);
        peers.forEach((p, idx) => {
          if (p.dragging) return;
          const slotX = peers.length === 1 ? leftSpot + peerSpan * 0.5 : leftSpot + (peerSpan * idx) / (peers.length - 1);
          p.vx = clamp((slotX - p.x) * 3.2, -72, 72);
          p.dir = 1;
          if (Math.random() < dt * 0.9) {
            this.emitSparks(p.x, p.y - 22, 1, 'code');
          }
        });
        if (sc.stage === 0 && sc.phase >= 1.55) {
          sc.stage = 1;
          const revOffset = Math.floor(Math.random() * CODE_REVIEW_LINES.length);
          this.setActorBubble(reviewer, pickBilingualLine(CODE_REVIEW_LINES, revOffset), 2200, now);
          if (peers[0]) {
            this.setActorBubble(peers[0], cdpT('LGTM 全票通过 ✓', 'Unanimous LGTM ✓'), 2200, now);
          }
          for (const a of this.actors) {
            if (a.dragging) continue;
            this.launchJump(a, -118, false);
            a.happyUntil = now + 2400;
            this.emitRing(a.x, GROUND_Y - 2, '#10b981', 24);
            this.emitSparks(a.x, a.y - 20, 4, 'star');
          }
        }
      } else if (sc.kind === 'group_photo' && this.actors.length >= 2) {
        const centerX = this.stageW * 0.5;
        const gap = Math.min(34, Math.max(20, Math.floor((this.stageW - 64) / Math.max(1, this.actors.length - 1))));
        const startX = centerX - (gap * (this.actors.length - 1)) * 0.5;
        this.actors.forEach((a, idx) => {
          if (a.dragging) return;
          const targetX = clamp(startX + idx * gap, 24, this.stageW - 30);
          a.vx = clamp((targetX - a.x) * 4.2, -88, 88);
          if (sc.phase >= 0.85) {
            a.tilt = (idx % 2 === 0 ? 1 : -1) * (this.reducedMotion ? 0.04 : 0.12);
          }
        });
        if (sc.stage === 0 && sc.phase >= 1.6) {
          sc.stage = 1;
          sc.flashAlpha = this.reducedMotion ? 0.22 : 0.72;
          this.setActorBubble(this.actors[0], cdpT('3、2、1 茄子 📸', '3, 2, 1 cheese 📸'), 2200, now);
          if (this.actors.length >= 2) {
            this.setActorBubble(this.actors[this.actors.length - 1], cdpT('绝美全家福 ♥', 'Picture perfect ♥'), 2100, now);
          }
          for (const a of this.actors) {
            if (a.dragging) continue;
            this.launchJump(a, -110, false);
            a.happyUntil = now + 2600;
            this.emitSparks(a.x, a.y - 22, 5, 'heart');
          }
        }
      } else if (sc.kind === 'tug_of_war' && this.actors.length >= 2) {
        const ordered = [...this.actors].sort((a, b) => a.x - b.x);
        const mid = Math.ceil(ordered.length / 2);
        const leftTeam = ordered.slice(0, mid);
        const rightTeam = ordered.slice(mid);
        const centerX = this.stageW * 0.5;
        if (!sc.tugSnapped) {
          sc.tugOffset = Math.sin(sc.phase * 5.2) * (this.reducedMotion ? 5 : 14);
          const teamGap = Math.max(18, Math.min(28, Math.floor((this.stageW * 0.34) / Math.max(1, mid))));
          leftTeam.forEach((a, idx) => {
            if (a.dragging) return;
            const tx = clamp(centerX - 24 - (leftTeam.length - 1 - idx) * teamGap + sc.tugOffset, 24, centerX - 18);
            a.vx = clamp((tx - a.x) * 5.5, -90, 90);
            a.dir = 1;
            a.tilt = -0.14;
          });
          rightTeam.forEach((a, idx) => {
            if (a.dragging) return;
            const tx = clamp(centerX + 24 + idx * teamGap + sc.tugOffset, centerX + 18, this.stageW - 30);
            a.vx = clamp((tx - a.x) * 5.5, -90, 90);
            a.dir = -1;
            a.tilt = 0.14;
          });
          if (Math.random() < dt * 3.2) {
            this.emitSparks(centerX + sc.tugOffset, GROUND_Y - 12, 1, 'spark');
          }
          if (sc.phase >= 2.25) {
            sc.tugSnapped = true;
            this.emitRing(centerX + sc.tugOffset, GROUND_Y - 12, '#f472b6', 32);
            this.emitSparks(centerX + sc.tugOffset, GROUND_Y - 14, 12, 'confetti');
            leftTeam.forEach((a) => {
              if (a.dragging) return;
              a.vx = -65;
              this.launchJump(a, -118, !this.reducedMotion);
              a.happyUntil = now + 2200;
            });
            rightTeam.forEach((a) => {
              if (a.dragging) return;
              a.vx = 65;
              this.launchJump(a, -118, !this.reducedMotion);
              a.happyUntil = now + 2200;
            });
            this.setActorBubble(leftTeam[0], cdpT('哎呀绳子断啦哈哈', 'Oops rope snapped!'), 2000, now);
            this.setActorBubble(rightTeam[rightTeam.length - 1], cdpT('平局！再来一局 ✦', 'Tie! Rematch ✦'), 2000, now);
          }
        }
      } else if (this.actors.length >= 2) {
        if (sc.kind === 'boop') {
          const [i0, i1] = sc.pairIndices ?? [0, 1];
          const a0 = this.actors[i0] ?? this.actors[0];
          const a1 = this.actors[i1] ?? this.actors[1];
          if (a0 && a1 && !a0.dragging && !a1.dragging) {
            const midX = (a0.x + a1.x) * 0.5;
            const dx = a1.x - a0.x;
            const dist = Math.abs(dx);
            if (dist > this.boopGap + 2) {
              const sign = dx >= 0 ? 1 : -1;
              a0.vx = sign * 50;
              a1.vx = -sign * 50;
              a0.dir = sign;
              a1.dir = -sign as 1 | -1;
            } else {
              a0.vx = 0;
              a1.vx = 0;
              if (!sc.spoken) {
                sc.spoken = true;
                this.launchJump(a0, -115, false);
                this.launchJump(a1, -115, false);
                a0.happyUntil = now + 2600;
                a1.happyUntil = now + 2600;
                const pair = pickBilingualPair(DUO_BANTER_PAIRS);
                this.setActorBubble(a0, pair[0], 2200, now);
                const scriptIdSnap = sc.id;
                this.scheduleTimer(() => {
                  if (this.social?.id === scriptIdSnap) {
                    this.setActorBubble(a1, pair[1], 2300);
                  }
                }, 340, 'social');
                // 其余在场宠物全部面向中心跃起喝彩，第 3~6 只不再站着发呆
                const bystanders = this.actors.filter((p) => p.id !== a0.id && p.id !== a1.id);
                bystanders.forEach((b, bIdx) => {
                  if (b.dragging) return;
                  this.launchJump(b, -102 - (bIdx % 2) * 10, false);
                  b.dir = midX >= b.x ? 1 : -1;
                  b.happyUntil = now + 2600;
                  if (bIdx === 0) {
                    this.setActorBubble(b, cdpT('带上大家一起贴贴 ♥', 'Group boop ♥'), 2100, now);
                  }
                  this.emitSparks(b.x, b.y - 20, 3, 'heart');
                });
                this.emitRing(midX, GROUND_Y - 12, '#f472b6', 28);
                this.emitSparks(midX, GROUND_Y - 24, 8, 'heart');
              }
            }
          }
        } else if (sc.kind === 'chase') {
          const chaseDir = Math.sin(sc.phase * 1.4) >= 0 ? 1 : -1;
          const lead = this.actors[0];
          if (lead && !lead.dragging) {
            lead.vx = chaseDir * 58;
            lead.dir = chaseDir;
          }
          // 全体宠物依次追随前一只，形成 2~6 宠老鹰捉小鸡长龙
          for (let i = 1; i < this.actors.length; i++) {
            const cur = this.actors[i];
            const prevActor = this.actors[i - 1];
            if (cur.dragging || !prevActor) continue;
            const followDir: 1 | -1 = prevActor.x >= cur.x ? 1 : -1;
            const followSpeed = Math.max(38, 52 - i * 2);
            cur.vx = followDir * followSpeed;
            cur.dir = followDir;
          }
          if (lead && Math.random() < dt * 2.5) {
            this.emitSparks(lead.x - chaseDir * 8, GROUND_Y - 4, 1, 'star');
          }
        }
      }

      // 新增 16 种原创趣味剧本实时物理状态机（同时支持单宠与最多 6 宠）
      if (sc.kind === 'disco_party') {
        const beat = Math.floor(sc.phase * 4.4);
        for (const a of this.actors) {
          if (a.dragging) continue;
          a.vx = Math.sin(sc.phase * 3.2 + a.id) * (this.reducedMotion ? 10 : 24);
          a.tilt = Math.sin(sc.phase * 7.2 + a.id * 1.1) * (this.reducedMotion ? 0.05 : 0.18);
          if (a.y >= GROUND_Y && (beat + a.id) % 2 === 0 && Math.random() < dt * 5.2) {
            this.launchJump(a, -88 - (a.id % 2) * 16, false);
            this.emitSparks(a.x, a.y - 22, 1, a.id % 2 === 0 ? 'note' : 'confetti');
          }
        }
      } else if (sc.kind === 'rainbow_bridge') {
        const dir = sc.paradeDir ?? 1;
        for (const a of this.actors) {
          if (a.dragging) continue;
          a.vx = dir * (this.reducedMotion ? 26 : 44);
          a.dir = dir;
          if (a.y >= GROUND_Y && Math.random() < dt * 2.4) {
            this.launchJump(a, -104, false);
            this.emitSparks(a.x, a.y - 22, 2, 'petal');
          }
        }
        if (this.actors.some((a) => (dir > 0 && a.x >= this.stageW - 34) || (dir < 0 && a.x <= 28))) {
          sc.paradeDir = (dir * -1) as 1 | -1;
        }
      } else if (sc.kind === 'fishing_pond') {
        if (sc.stage === 0) {
          for (const a of this.actors) {
            if (a.dragging) continue;
            a.vx *= Math.pow(0.08, dt);
            a.dir = 1;
            a.tilt = Math.sin(sc.phase * 2.6 + a.id) * 0.05;
          }
          if (sc.phase >= 1.75) {
            sc.stage = 1;
            const lead = this.actors[0];
            sc.propX = clamp((lead?.x ?? this.stageW * 0.5) + 18, 30, this.stageW - 24);
            sc.propY = GROUND_Y - 4;
            sc.propVx = -18;
            sc.propVy = -148;
            this.emitRing(sc.propX, GROUND_Y - 2, '#38bdf8', 28);
            this.emitSparks(sc.propX, GROUND_Y - 8, 8, 'star');
            for (const a of this.actors) {
              if (a.dragging) continue;
              this.launchJump(a, -120, false);
              a.happyUntil = now + 2400;
            }
            this.setActorBubble(this.actors[0], cdpT('上大货了！超级锦鲤 ✨', 'Huge catch! Lucky koi ✨'), 2300, now);
            if (this.actors[1]) this.setActorBubble(this.actors[1], cdpT('今晚加餐啦 ♥', 'Feast tonight ♥'), 2000, now);
          }
        } else {
          sc.propVy = (sc.propVy ?? 0) + 290 * dt;
          sc.propX = clamp((sc.propX ?? this.stageW * 0.5) + (sc.propVx ?? 0) * dt, 18, this.stageW - 18);
          sc.propY = clamp((sc.propY ?? GROUND_Y - 12) + (sc.propVy ?? 0) * dt, 8, GROUND_Y - 4);
        }
      } else if (sc.kind === 'spotlight_solo') {
        const star = this.actors[sc.leaderIdx ?? 0] ?? this.actors[0];
        const centerX = this.stageW * 0.5;
        if (star && !star.dragging) {
          sc.propX = star.x;
          const dx = centerX - star.x;
          star.vx = Math.abs(dx) > 10 ? clamp(dx * 3.4, -76, 76) : Math.sin(sc.phase * 4.5) * 18;
          star.dir = Math.sin(sc.phase * 3) >= 0 ? 1 : -1;
          if (star.y >= GROUND_Y && Math.random() < dt * 2.8) {
            this.launchJump(star, -132, !this.reducedMotion);
            this.emitSparks(star.x, star.y - 22, 4, 'star');
          }
        }
        const fans = this.actors.filter((a) => a.id !== star?.id);
        fans.forEach((f, idx) => {
          if (f.dragging) return;
          const side = idx % 2 === 0 ? -1 : 1;
          const rank = Math.floor(idx / 2) + 1;
          const targetX = clamp(centerX + side * (36 + rank * 26), 26, this.stageW - 32);
          f.vx = clamp((targetX - f.x) * 3.2, -70, 70);
          f.dir = star && star.x >= f.x ? 1 : -1;
          f.tilt = Math.sin(sc.phase * 5.2 + idx) * (this.reducedMotion ? 0.04 : 0.12);
          if (Math.random() < dt * 1.1) this.emitSparks(f.x, f.y - 22, 1, 'heart');
        });
      } else if (sc.kind === 'campfire_story') {
        const fireX = this.stageW * 0.5;
        this.actors.forEach((a, idx) => {
          if (a.dragging) return;
          const side = idx % 2 === 0 ? -1 : 1;
          const ringStep = Math.floor(idx / 2);
          const targetX = clamp(fireX + side * (28 + ringStep * 26), 24, this.stageW - 30);
          a.vx = clamp((targetX - a.x) * 3.0, -64, 64);
          a.dir = fireX >= a.x ? 1 : -1;
          a.tilt = Math.sin(sc.phase * 2.2 + idx) * 0.06;
        });
        if (Math.random() < dt * 3.2) {
          this.emitSparks(fireX + (Math.random() - 0.5) * 8, GROUND_Y - 14, 1, 'spark');
        }
      } else if (sc.kind === 'magic_portal') {
        const leftPortal = 28;
        const rightPortal = this.stageW - 34;
        const cool = sc.portalCool ?? (sc.portalCool = {});
        for (const a of this.actors) {
          if (a.dragging) continue;
          const dir = sc.paradeDir ?? -1;
          a.vx = dir * (this.reducedMotion ? 58 : 94);
          a.dir = dir;
          const readyAt = cool[a.id] ?? 0;
          if (now >= readyAt) {
            if (dir < 0 && a.x <= leftPortal + 4) {
              a.x = rightPortal - 4;
              cool[a.id] = now + 900;
              this.launchJump(a, -96, !this.reducedMotion);
              this.emitRing(leftPortal, GROUND_Y - 12, '#38bdf8', 20);
              this.emitRing(rightPortal, GROUND_Y - 12, '#fb923c', 22);
              this.emitSparks(rightPortal, GROUND_Y - 14, 5, 'star');
            } else if (dir > 0 && a.x >= rightPortal - 4) {
              a.x = leftPortal + 4;
              cool[a.id] = now + 900;
              this.launchJump(a, -96, !this.reducedMotion);
              this.emitRing(rightPortal, GROUND_Y - 12, '#fb923c', 20);
              this.emitRing(leftPortal, GROUND_Y - 12, '#38bdf8', 22);
              this.emitSparks(leftPortal, GROUND_Y - 14, 5, 'star');
            }
          }
        }
      } else if (sc.kind === 'kite_fly') {
        const lead = this.actors[0];
        if (lead && !lead.dragging) {
          const runDir = Math.sin(sc.phase * 1.55) >= 0 ? 1 : -1;
          lead.vx = runDir * (this.reducedMotion ? 28 : 52);
          lead.dir = runDir;
          const kiteTargetX = clamp(lead.x - runDir * 28 + Math.sin(sc.phase * 3.1) * 14, 24, this.stageW - 24);
          const kiteTargetY = 14 + Math.sin(sc.phase * 3.6) * 4;
          sc.propX = (sc.propX ?? kiteTargetX) + (kiteTargetX - (sc.propX ?? kiteTargetX)) * Math.min(1, dt * 4.5);
          sc.propY = (sc.propY ?? kiteTargetY) + (kiteTargetY - (sc.propY ?? kiteTargetY)) * Math.min(1, dt * 4.5);
        }
        for (let i = 1; i < this.actors.length; i++) {
          const a = this.actors[i];
          if (a.dragging) continue;
          const kx = sc.propX ?? this.stageW * 0.5;
          a.vx = clamp((kx - a.x) * 2.2, -58, 58);
          a.dir = kx >= a.x ? 1 : -1;
          if (a.y >= GROUND_Y && Math.random() < dt * 1.8) this.launchJump(a, -86, false);
        }
      } else if (sc.kind === 'laser_chase') {
        if (sc.phase < 3.1) {
          if (Math.floor(sc.phase * 1.7) > sc.stage) {
            sc.stage = Math.floor(sc.phase * 1.7);
            sc.propX = clamp(32 + Math.random() * (this.stageW - 64), 30, this.stageW - 30);
            sc.propY = GROUND_Y - (4 + Math.random() * 14);
          }
          const lx = sc.propX ?? this.stageW * 0.5;
          for (const a of this.actors) {
            if (a.dragging) continue;
            const dx = lx - a.x;
            a.dir = dx >= 0 ? 1 : -1;
            a.vx = Math.abs(dx) > 10 ? a.dir * (this.reducedMotion ? 52 : 96) : 0;
            if (Math.abs(dx) < 20 && a.y >= GROUND_Y && Math.random() < dt * 5) {
              this.launchJump(a, -96, false);
            }
          }
        } else if (sc.propActive) {
          sc.propActive = false;
          for (const a of this.actors) {
            if (a.dragging) continue;
            a.vx = 0;
            this.emitSparks(a.x, a.y - 24, 2, 'sweat');
          }
          this.setActorBubble(this.actors[0], cdpT('诶？小红点咋没了？', 'Huh? Where did the dot go?'), 1600, now);
        }
      } else if (sc.kind === 'standup_meeting' && this.actors.length >= 2) {
        const centerX = this.stageW * 0.5;
        const gap = Math.min(36, Math.max(22, Math.floor((this.stageW - 68) / Math.max(1, this.actors.length - 1))));
        const startX = centerX - (gap * (this.actors.length - 1)) * 0.5;
        if (sc.phase < 2.2) {
          this.actors.forEach((a, idx) => {
            if (a.dragging) return;
            const tx = clamp(startX + idx * gap, 24, this.stageW - 30);
            a.vx = clamp((tx - a.x) * 4.5, -80, 80);
          });
        } else if (sc.stage === 0) {
          sc.stage = 1;
          this.setActorBubble(this.actors[0], cdpT('散会！干饭写代码 ✦', 'Adjourned! Back to coding ✦'), 1900, now);
          this.actors.forEach((a, idx) => {
            if (a.dragging) return;
            a.vx = (idx % 2 === 0 ? -1 : 1) * 66;
            this.launchJump(a, -118, false);
            a.happyUntil = now + 2000;
            this.emitSparks(a.x, a.y - 20, 4, 'star');
          });
        }
      } else if (sc.kind === 'bug_hunt') {
        if (sc.propActive) {
          sc.propX = (sc.propX ?? this.stageW * 0.5) + (sc.propVx ?? 44) * dt;
          if (sc.propX <= 38 || sc.propX >= this.stageW - 38) {
            sc.propVx = -(sc.propVx ?? 44);
            sc.propX = clamp(sc.propX, 38, this.stageW - 38);
          }
          sc.propY = GROUND_Y - 7 - Math.abs(Math.sin(sc.phase * 9)) * 6;
          for (const a of this.actors) {
            if (a.dragging) continue;
            const dx = sc.propX - a.x;
            a.dir = dx >= 0 ? 1 : -1;
            a.vx = a.dir * (this.reducedMotion ? 44 : 78);
            if (Math.abs(dx) < 28 && Math.random() < dt * 4) {
              this.emitSparks(sc.propX, sc.propY, 2, 'bolt');
            }
          }
          if (sc.phase >= 2.05) {
            sc.propActive = false;
            sc.stage = 1;
            this.emitRing(sc.propX, GROUND_Y - 8, '#10b981', 32);
            this.emitSparks(sc.propX, GROUND_Y - 12, 12, 'confetti');
            this.emitBadge(sc.propX, GROUND_Y - 30, 'FIXED ✓', '#10b981');
            for (const a of this.actors) {
              if (a.dragging) continue;
              a.vx = 0;
              this.launchJump(a, -126, !this.reducedMotion);
              a.happyUntil = now + 2200;
            }
            this.setActorBubble(this.actors[0], cdpT('Bug 已修复 ✓ 真爽!', 'Bug squashed ✓ Nice!'), 2100, now);
          }
        }
      } else if (sc.kind === 'trampoline') {
        const bedX = sc.propX ?? this.stageW * 0.5;
        sc.propPhase = Math.max(0, (sc.propPhase ?? 0) - dt * 5.2);
        const jumperIdx = Math.floor(sc.phase * 1.15) % this.actors.length;
        this.actors.forEach((a, idx) => {
          if (a.dragging) return;
          if (idx === jumperIdx) {
            const dx = bedX - a.x;
            a.vx = clamp(dx * 3.8, -88, 88);
            a.dir = dx >= 0 ? 1 : -1;
            if (Math.abs(dx) < 22 && a.y >= GROUND_Y) {
              sc.propPhase = 1;
              this.launchJump(a, -152, !this.reducedMotion);
              this.emitRing(bedX, GROUND_Y - 2, '#38bdf8', 26);
              this.emitSparks(bedX, GROUND_Y - 10, 5, 'star');
            }
          } else {
            const side = idx % 2 === 0 ? -1 : 1;
            const tx = clamp(bedX + side * (42 + (idx % 3) * 24), 26, this.stageW - 32);
            a.vx = clamp((tx - a.x) * 2.5, -52, 52);
            a.dir = bedX >= a.x ? 1 : -1;
          }
        });
      } else if (sc.kind === 'pyramid_cheer' && this.actors.length >= 2) {
        const centerX = this.stageW * 0.5;
        const topCount = this.actors.length >= 5 ? 2 : 1;
        const baseActors = this.actors.slice(0, this.actors.length - topCount);
        const topActors = this.actors.slice(this.actors.length - topCount);
        if (sc.phase < 2.6) {
          const baseGap = 28;
          const baseStart = centerX - (baseGap * (baseActors.length - 1)) * 0.5;
          baseActors.forEach((a, idx) => {
            if (a.dragging) return;
            const tx = clamp(baseStart + idx * baseGap, 26, this.stageW - 32);
            a.vx = clamp((tx - a.x) * 4.6, -80, 80);
            if (sc.phase >= 0.65) {
              a.scaleX += (1.1 - a.scaleX) * Math.min(1, dt * 10);
              a.scaleY += (0.88 - a.scaleY) * Math.min(1, dt * 10);
            }
          });
          const topStart = centerX - (26 * (topActors.length - 1)) * 0.5;
          topActors.forEach((a, idx) => {
            if (a.dragging) return;
            const tx = clamp(topStart + idx * 26, 26, this.stageW - 32);
            a.vx = clamp((tx - a.x) * 4.8, -90, 90);
            if (sc.phase >= 0.65) {
              a.y += (GROUND_Y - 19 - a.y) * Math.min(1, dt * 12);
              a.vy = 0;
              a.tilt = Math.sin(sc.phase * 4.5 + idx) * 0.1;
            }
          });
          if (sc.stage === 0 && sc.phase >= 0.85) {
            sc.stage = 1;
            this.setActorBubble(topActors[0], cdpT('站高点比耶 ✌️', 'Top view, peace ✌️'), 1800, now);
            this.emitSparks(centerX, GROUND_Y - 34, 6, 'star');
          }
        } else if (sc.stage < 2) {
          sc.stage = 2;
          this.setActorBubble(this.actors[0], cdpT('叠罗汉大成功 ✦', 'Pyramid success ✦'), 1800, now);
          this.actors.forEach((a, idx) => {
            if (a.dragging) return;
            a.vx = (idx % 2 === 0 ? -1 : 1) * 58;
            this.launchJump(a, -118, false);
            this.emitSparks(a.x, a.y - 20, 4, 'confetti');
          });
        }
      } else if (sc.kind === 'musical_chairs' && this.actors.length >= 2 && sc.chairXs?.length) {
        const chairs = sc.chairXs;
        if (sc.phase < 1.8) {
          const leftLim = Math.max(26, chairs[0] - 14);
          const rightLim = Math.min(this.stageW - 32, chairs[chairs.length - 1] + 14);
          const span = Math.max(40, rightLim - leftLim);
          this.actors.forEach((a, idx) => {
            if (a.dragging) return;
            const p = ((sc.phase * 0.55 + idx / this.actors.length) % 1) * 2;
            const norm = p <= 1 ? p : 2 - p;
            const tx = leftLim + norm * span;
            a.vx = clamp((tx - a.x) * 5.2, -92, 92);
            a.dir = a.vx >= 0 ? 1 : -1;
            if (Math.random() < dt * 0.9) this.emitSparks(a.x, a.y - 22, 1, 'note');
          });
        } else {
          if (sc.stage === 0) {
            sc.stage = 1;
            const loser = this.actors[this.actors.length - 1];
            this.setActorBubble(this.actors[0], cdpT('抢到凳子啦！耶 ♪', 'Got a seat! Yay ♪'), 2100, now);
            if (loser) {
              this.setActorBubble(loser, cdpT('哎呀慢了半拍 😅', 'Too slow 😅'), 2100, now);
              if (!this.reducedMotion) loser.shakeUntil = now + 680;
              this.emitSparks(loser.x, loser.y - 22, 4, 'sweat');
            }
          }
          this.actors.forEach((a, idx) => {
            if (a.dragging) return;
            if (idx < chairs.length) {
              const cx = chairs[idx];
              a.vx = clamp((cx - a.x) * 6.5, -110, 110);
              a.scaleX += (1.14 - a.scaleX) * Math.min(1, dt * 10);
              a.scaleY += (0.86 - a.scaleY) * Math.min(1, dt * 10);
            } else {
              a.vx *= Math.pow(0.1, dt);
            }
          });
        }
      } else if (sc.kind === 'paper_plane') {
        const px = sc.propX ?? this.stageW * 0.5;
        const py = sc.propY ?? 22;
        const dir = sc.paradeDir ?? 1;
        const nextX = px + (sc.propVx ?? dir * 90) * dt;
        const nextY = clamp(16 + Math.sin(sc.phase * 2.6) * 9, 8, 34);
        let nextVx = sc.propVx ?? dir * 90;
        if (nextX <= 20 || nextX >= this.stageW - 20) {
          nextVx = -nextVx;
        }
        sc.propX = clamp(nextX, 20, this.stageW - 20);
        sc.propY = nextY;
        sc.propVx = nextVx;
        sc.propVy = (nextY - py) / Math.max(0.01, dt);
        const trail = sc.planeTrail ?? (sc.planeTrail = []);
        trail.push({ x: sc.propX, y: sc.propY });
        if (trail.length > 18) trail.shift();
        for (const a of this.actors) {
          if (a.dragging) continue;
          const dx = sc.propX - a.x;
          a.dir = dx >= 0 ? 1 : -1;
          a.vx = Math.abs(dx) > 16 ? clamp(dx * 1.9, -62, 62) : 0;
        }
      } else if (sc.kind === 'tai_chi') {
        const sway = Math.sin(sc.phase * 1.65);
        for (const a of this.actors) {
          if (a.dragging) continue;
          a.vx = sway * 16;
          a.dir = sway >= 0 ? 1 : -1;
          a.tilt = sway * (this.reducedMotion ? 0.03 : 0.09);
          a.scaleY = 1 + Math.sin(sc.phase * 2.1) * 0.07;
          a.scaleX = 1 - Math.sin(sc.phase * 2.1) * 0.05;
          if (Math.random() < dt * 0.55) {
            this.emitSparks(a.x, a.y - 22, 1, 'petal');
          }
        }
      }
    }

    // 更新抛接光学能量球 / 烫手火球物理（支持 2~6 宠全员接力传球）
    if (this.orb && this.actors.length >= 2) {
      const o = this.orb;
      o.trail.push({ x: o.x, y: o.y });
      if (o.trail.length > 10) o.trail.shift();
      o.vy += (o.hot ? 460 : 380) * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      const catcher = this.actors[o.targetActorIdx];
      if (catcher && Math.hypot(o.x - catcher.x, o.y - (catcher.y - 16)) <= 22) {
        this.launchJump(catcher, o.hot ? -115 : -105, false);
        catcher.happyUntil = now + 1800;
        this.emitRing(o.x, o.y, o.color, 20);
        this.emitSparks(o.x, o.y, 6, o.hot ? 'spark' : 'star');
        if (o.bouncesLeft > 0) {
          const nextIdx = (o.targetActorIdx + 1) % this.actors.length;
          const nextTarget = this.actors[nextIdx];
          const dx = nextTarget.x - catcher.x;
          const flightT = o.hot
            ? clamp(Math.abs(dx) / (215 + (6 - Math.min(6, o.bouncesLeft)) * 18), 0.24, 0.44)
            : clamp(Math.abs(dx) / 145, 0.48, 0.85);
          const orbColors = o.hot
            ? ['#ef4444', '#f97316', '#fbbf24', '#fb7185']
            : ['#38bdf8', '#a78bfa', '#34d399', '#f472b6', '#fbbf24', '#2dd4bf', '#818cf8', '#fb7185'];
          const catchLines = o.hot
            ? [cdpT('好烫快传 🔥', 'Hot! Pass it 🔥'), cdpT('接稳别炸!', "Don't drop it!"), cdpT('甩给你啦!', 'Over to you!'), cdpT('快要爆了 ⚡', 'About to blow ⚡')]
            : [cdpT('接招~', 'Heads up~'), cdpT('漂亮接杀 ✦', 'Nice catch ✦'), cdpT('空中接力!', 'Air relay!'), cdpT('反手扣球 ⚡', 'Spike pass ⚡')];
          o.vx = dx / flightT;
          o.vy = o.hot ? -118 : -135;
          o.targetActorIdx = nextIdx;
          o.bouncesLeft--;
          o.color = orbColors[nextIdx % orbColors.length];
          catcher.dir = dx >= 0 ? 1 : -1;
          this.setActorBubble(
            catcher,
            o.bouncesLeft === 0
              ? (o.hot ? cdpT('小心最后一下!', 'Watch the last pass!') : cdpT('完美收球 ✦', 'Clean catch ✦'))
              : catchLines[o.bouncesLeft % catchLines.length],
            1400,
            now
          );
        } else {
          if (o.hot) {
            this.emitRing(catcher.x, catcher.y - 16, '#ef4444', 32);
            this.emitSparks(catcher.x, catcher.y - 20, 10, 'confetti');
            this.emitSparks(catcher.x, catcher.y - 24, 4, 'sweat');
            if (!this.reducedMotion) catcher.shakeUntil = now + 680;
            this.setActorBubble(catcher, cdpT('哎呀在我手里爆啦 😅', 'Boom! Blew up on me 😅'), 2200, now);
          }
          this.orb = null;
        }
      } else if (o.y > GROUND_Y + 6 || o.x < 4 || o.x > this.stageW - 4) {
        this.orb = null;
      }
    }

    // 更新流星雨粒子
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life -= dt * 0.95;
      if (m.life <= 0 || m.x < -30 || m.y > STAGE_H) {
        this.meteors.splice(i, 1);
      }
    }

    for (const a of this.actors) {
      const rateMult = this.reducedMotion ? 0.55 : this.isTurboStream ? 1.35 : this.isSprintPhase ? 1.2 : 1;
      a.phase += dt * (working ? 6.2 : sleeping ? 1.4 : 3.5) * rateMult;
      a.blinkTimer -= dt;
      if (a.blinkTimer <= -0.14) {
        a.blinkTimer = 2.2 + Math.random() * 3.6;
      }

      // 果冻挤压拉伸弹性回正与姿态微倾平滑收敛
      a.scaleX += (1 - a.scaleX) * Math.min(1, dt * 11);
      a.scaleY += (1 - a.scaleY) * Math.min(1, dt * 11);
      if (Math.abs(a.spinVel) > 0.1 || Math.abs(a.spin) > 0.02) {
        a.spin += a.spinVel * dt;
        if (Math.abs(a.spin) >= Math.PI * 2) {
          a.spin = 0;
          a.spinVel = 0;
        }
      }
      const keepSocialTilt =
        this.social?.kind === 'sing' ||
        this.social?.kind === 'meteor_wish' ||
        this.social?.kind === 'group_photo' ||
        this.social?.kind === 'disco_party' ||
        this.social?.kind === 'fishing_pond' ||
        this.social?.kind === 'spotlight_solo' ||
        this.social?.kind === 'campfire_story' ||
        this.social?.kind === 'pyramid_cheer' ||
        this.social?.kind === 'tai_chi' ||
        (this.social?.kind === 'tug_of_war' && !this.social.tugSnapped);
      if (!keepSocialTilt) {
        const targetTilt = this.reducedMotion
          ? 0
          : a.dragging
            ? clamp(a.vx * 0.002, -0.22, 0.22)
            : this.isTurboStream || this.isSprintPhase
              ? a.dir * 0.11
              : clamp(a.vx * 0.0024, -0.14, 0.14);
        a.tilt += (targetTilt - a.tilt) * Math.min(1, dt * 9);
      }

      if (a.dragging) continue;

      // 重力与弹性落地挤压形变（叠罗汉顶层短暂悬空时豁免重力）
      const isPyramidTop =
        this.social?.kind === 'pyramid_cheer' &&
        this.social.phase >= 0.65 &&
        this.social.phase < 2.6 &&
        a.id >= this.actors.length - (this.actors.length >= 5 ? 2 : 1);
      if (!isPyramidTop && (a.y < GROUND_Y || a.vy < 0)) {
        a.vy += 440 * dt;
        a.y += a.vy * dt;
        if (a.y >= GROUND_Y) {
          a.y = GROUND_Y;
          if (Math.abs(a.vy) > 65) {
            a.scaleX = 1.18;
            a.scaleY = 0.83;
            a.vy = -a.vy * 0.34;
          } else {
            a.scaleX = 1.07;
            a.scaleY = 0.94;
            a.vy = 0;
          }
          a.spin = 0;
          a.spinVel = 0;
        }
      }

      const passiveSocial =
        !this.social ||
        this.social.kind === 'toss' ||
        this.social.kind === 'hot_potato' ||
        this.social.kind === 'cheer_duo' ||
        this.social.kind === 'wave_jump' ||
        this.social.kind === 'stretch' ||
        this.social.kind === 'firework_show' ||
        this.social.kind === 'domino_hop' ||
        this.social.kind === 'nap_yawn' ||
        (this.social.kind === 'hide_peek' && this.social.stage > 0) ||
        (this.social.kind === 'acrobatics' && this.social.stage > 0) ||
        (this.social.kind === 'bug_hunt' && !this.social.propActive) ||
        (this.social.kind === 'standup_meeting' && this.social.stage > 0) ||
        (this.social.kind === 'pyramid_cheer' && this.social.stage >= 2) ||
        (this.social.kind === 'tug_of_war' && this.social.tugSnapped);
      if (passiveSocial) {
        if (sleeping) {
          a.vx *= Math.pow(0.1, dt);
          if (Math.random() < dt * 0.85) {
            this.sparks.push({
              x: a.x + 8,
              y: a.y - 24,
              vx: 6,
              vy: -14,
              color: this.opts.isDark ? '#93c5fd' : '#6366f1',
              r: 2.2,
              life: 1,
              kind: isNight ? 'bubble' : 'zzz'
            });
          }
        } else if (working) {
          a.vx *= Math.pow(0.1, dt);
          // 按工具类型发射差异化微粒子
          if (this.mood === 'running_tool') {
            if (this.activeToolKind === 'code' && Math.random() < dt * 2.1) {
              this.emitSparks(a.x + a.dir * 8, a.y - 20, 1, 'code');
            } else if (this.activeToolKind === 'search' && Math.random() < dt * 1.4) {
              this.emitSparks(a.x + a.dir * 6, a.y - 22, 1, 'star');
            } else if (Math.random() < dt * 2.8) {
              this.emitSparks(a.x + a.dir * 8, a.y - 18, 1, 'spark');
            }
          } else if (this.mood === 'thinking' && Math.random() < dt * 1.5) {
            this.emitSparks(a.x, a.y - 28, 1, 'star');
          }
          if (this.isTurboStream && Math.random() < dt * 2.2) {
            this.emitSparks(a.x - a.dir * 10, a.y - 12, 1, 'bolt');
          }
        } else if (this.hovering) {
          a.dir = this.pointerX >= a.x ? 1 : -1;
          a.vx *= Math.pow(0.15, dt);
        } else {
          if (a.y >= GROUND_Y && Math.abs(a.vx) > 45) {
            a.vx *= Math.pow(0.18, dt);
          } else if (Math.random() < dt * 0.48) {
            const roll = Math.random();
            if (roll < 0.45) {
              a.vx = (Math.random() > 0.5 ? 1 : -1) * (16 + Math.random() * 16);
              a.dir = a.vx >= 0 ? 1 : -1;
            } else {
              a.vx = 0;
            }
          }
        }
      }

      a.x += a.vx * dt;
      if (a.x < 24) {
        a.x = 24;
        a.vx = Math.abs(a.vx) * 0.72;
        a.scaleX = 0.88;
        a.scaleY = 1.12;
        a.dir = 1;
      } else if (a.x > this.stageW - 30) {
        a.x = this.stageW - 30;
        a.vx = -Math.abs(a.vx) * 0.72;
        a.scaleX = 0.88;
        a.scaleY = 1.12;
        a.dir = -1;
      }
    }

    // 多宠自适应刚体防重叠（支持 2~6 只并按舞台宽度自动缩放安全间距，杜绝窄窗抖动）
    const skipStrictGap =
      this.social?.kind === 'orbit_dance' ||
      this.social?.kind === 'group_photo' ||
      this.social?.kind === 'pyramid_cheer' ||
      this.social?.kind === 'musical_chairs' ||
      this.social?.kind === 'campfire_story' ||
      this.social?.kind === 'magic_portal' ||
      (this.social?.kind === 'tug_of_war' && !this.social.tugSnapped);
    if (this.actors.length >= 2 && !skipStrictGap) {
      const gap = this.social?.kind === 'boop' || this.social?.kind === 'conga' ? this.boopGap : this.minGap;
      const rightEdge = Math.max(24, this.stageW - 30);
      for (let i = 0; i < this.actors.length; i++) {
        for (let j = i + 1; j < this.actors.length; j++) {
          const a = this.actors[i];
          const b = this.actors[j];
          if (a.dragging || b.dragging) continue;
          const dx = b.x - a.x;
          if (Math.abs(dx) < gap) {
            const sign = dx === 0 ? (i % 2 === 0 ? 1 : -1) : dx > 0 ? 1 : -1;
            const push = (gap - Math.abs(dx)) * 0.5 * sign;
            a.x = clamp(a.x - push, 24, rightEdge);
            b.x = clamp(b.x + push, 24, rightEdge);
          }
        }
      }
    }

    // 更新粒子、光环与漂浮里程碑标签
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (sp.kind === 'star' || sp.kind === 'confetti' || sp.kind === 'spark' || sp.kind === 'petal') {
        sp.vy += (sp.kind === 'petal' ? 35 : 85) * dt;
      }
      if (sp.kind === 'sweat') sp.vy += 120 * dt;
      const decay =
        sp.kind === 'zzz' || sp.kind === 'bubble' || sp.kind === 'note'
          ? 0.58
          : sp.kind === 'code' || sp.kind === 'petal'
            ? 0.85
            : sp.kind === 'confetti'
              ? 0.95
              : 1.45;
      sp.life -= dt * decay;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 6.5);
      rg.life -= dt * 1.9;
      if (rg.life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.badges.length - 1; i >= 0; i--) {
      const bg = this.badges[i];
      bg.y += bg.vy * dt;
      bg.vy *= Math.pow(0.25, dt);
      bg.life -= dt * 0.72;
      if (bg.life <= 0) this.badges.splice(i, 1);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, this.stageW, STAGE_H);

    const now = Date.now();
    const sleeping = this.isSleeping(now);

    // 绘制流星雨流光尾迹
    for (const m of this.meteors) {
      ctx.save();
      ctx.globalAlpha = clamp(m.life, 0, 1);
      const speed = Math.hypot(m.vx, m.vy) || 1;
      const tailX = m.x - (m.vx / speed) * m.len;
      const tailY = m.y - (m.vy / speed) * m.len;
      const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, m.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 绘制柔光冲击环
    for (const rg of this.rings) {
      ctx.save();
      ctx.globalAlpha = clamp(rg.life * 0.65, 0, 0.65);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(rg.x, rg.y, rg.r, rg.r * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 绘制光绳拔河剧本中的实时发光能量绳与中心能量结
    if (this.social?.kind === 'tug_of_war' && !this.social.tugSnapped && this.actors.length >= 2) {
      const xs = this.actors.map((a) => a.x);
      const leftX = Math.min(...xs);
      const rightX = Math.max(...xs);
      const ropeY = GROUND_Y - 10;
      const knotX = this.stageW * 0.5 + this.social.tugOffset;
      ctx.save();
      const grad = ctx.createLinearGradient(leftX, ropeY, rightX, ropeY);
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(0.5, '#f472b6');
      grad.addColorStop(1, '#a78bfa');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(leftX, ropeY);
      ctx.quadraticCurveTo(knotX, ropeY + Math.sin(this.social.phase * 14) * 2.2, rightX, ropeY);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(knotX, ropeY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // 绘制背景层专属舞台道具（位于宠物后方，绝不遮挡宠物正脸）
    this.renderSocialBackdropProps(ctx);

    for (const a of this.actors) {
      this.drawActor(ctx, a, now, sleeping);
    }

    // 柔和棱镜环境顶缘反光（仅叠加于已有角色非透明像素，零额外定时器、绝不破坏 0fps 休眠）
    if (this.actors.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const rimGrad = ctx.createLinearGradient(0, 0, 0, STAGE_H);
      if (this.opts.isDark) {
        rimGrad.addColorStop(0, 'rgba(186, 230, 253, 0.22)');
        rimGrad.addColorStop(0.32, 'rgba(196, 181, 253, 0.08)');
        rimGrad.addColorStop(0.62, 'rgba(255, 255, 255, 0)');
        rimGrad.addColorStop(1, 'rgba(15, 23, 42, 0.10)');
      } else {
        rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
        rimGrad.addColorStop(0.35, 'rgba(125, 211, 252, 0.08)');
        rimGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0)');
        rimGrad.addColorStop(1, 'rgba(15, 23, 42, 0.05)');
      }
      ctx.fillStyle = rimGrad;
      ctx.fillRect(0, 0, this.stageW, STAGE_H);
      ctx.restore();
    }

    // 绘制前景层专属舞台道具（钓竿锦鲤、风筝、激光点、野生 Bug、折纸飞机）
    this.renderSocialForegroundProps(ctx);

    this.renderBubbles(ctx, now);
    this.syncHitBoxes();

    // 绘制全家福合影柔和快门闪光
    if (this.social && this.social.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = clamp(this.social.flashAlpha * 0.55, 0, 0.45);
      ctx.fillStyle = this.opts.isDark ? '#e0f2fe' : '#ffffff';
      ctx.beginPath();
      ctx.roundRect(6, 4, this.stageW - 12, STAGE_H - 8, 12);
      ctx.fill();
      ctx.restore();
    }

    // 绘制多宠抛接的光学能量球 / 烫手火球及流光尾迹
    if (this.orb) {
      const o = this.orb;
      ctx.save();
      for (let i = 0; i < o.trail.length; i++) {
        const t = (i + 1) / o.trail.length;
        ctx.fillStyle = o.color;
        ctx.globalAlpha = t * 0.35;
        ctx.beginPath();
        ctx.arc(o.trail[i].x, o.trail[i].y, 1.5 + t * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(o.x - 1, o.y - 1, 0.5, o.x, o.y, 5.5);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.55, o.color);
      g.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(o.x, o.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 绘制丰富粒子层
    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = clamp(sp.life, 0, 1);
      ctx.fillStyle = sp.color;
      if (sp.kind === 'zzz') {
        ctx.font = '700 9px -apple-system, sans-serif';
        ctx.fillText('z', sp.x, sp.y);
      } else if (sp.kind === 'note') {
        ctx.font = '700 10.5px -apple-system, sans-serif';
        ctx.fillText(sp.glyph || '♪', sp.x - 3, sp.y + 3);
      } else if (sp.kind === 'code') {
        ctx.font = '700 8px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(sp.glyph || '</>', sp.x - 5, sp.y + 2);
      } else if (sp.kind === 'bubble') {
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r + 0.8, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sp.kind === 'heart') {
        ctx.font = '700 10px -apple-system, sans-serif';
        ctx.fillText('♥', sp.x - 3, sp.y + 3);
      } else if (sp.kind === 'confetti') {
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.life * 6);
        ctx.fillRect(-sp.r, -sp.r * 0.55, sp.r * 2, sp.r * 1.1);
      } else if (sp.kind === 'petal') {
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.life * 4);
        ctx.beginPath();
        ctx.ellipse(0, 0, sp.r * 1.25, sp.r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (sp.kind === 'bolt') {
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sp.x + 1.5, sp.y - 3.5);
        ctx.lineTo(sp.x - 1.2, sp.y);
        ctx.lineTo(sp.x + 1.2, sp.y);
        ctx.lineTo(sp.x - 1.5, sp.y + 3.5);
        ctx.stroke();
      } else if (sp.kind === 'sweat') {
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, 1.6, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 绘制里程碑漂浮微标
    for (const bg of this.badges) {
      ctx.save();
      ctx.globalAlpha = clamp(bg.life * 1.25, 0, 1);
      ctx.font = '700 9px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bg.color;
      ctx.fillText(bg.text, bg.x, bg.y);
      ctx.restore();
    }
  }

  /** 绘制背景层互动剧本专属道具（霓虹迪斯科、彩虹拱桥、聚光灯、星夜篝火、传送门、弹簧床、抢椅子、太极光晕） */
  private renderSocialBackdropProps(ctx: CanvasRenderingContext2D): void {
    const sc = this.social;
    if (!sc) return;
    const cx = this.stageW * 0.5;

    if (sc.kind === 'disco_party') {
      ctx.save();
      const beamColors = ['rgba(56,189,248,0.16)', 'rgba(244,114,182,0.16)', 'rgba(167,139,250,0.16)', 'rgba(251,191,36,0.15)'];
      const speed = this.reducedMotion ? 0.6 : 2.1;
      for (let i = 0; i < 4; i++) {
        const ang = Math.sin(sc.phase * speed + i * 1.57) * 0.95;
        const tx = cx + Math.sin(ang) * (this.stageW * 0.48);
        ctx.fillStyle = beamColors[i];
        ctx.beginPath();
        ctx.moveTo(cx, 12);
        ctx.lineTo(tx - 16, GROUND_Y + 2);
        ctx.lineTo(tx + 16, GROUND_Y + 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(148,163,184,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, 8);
      ctx.stroke();
      const ballGrad = ctx.createRadialGradient(cx - 2, 10, 1, cx, 12, 6.5);
      ballGrad.addColorStop(0, '#ffffff');
      ballGrad.addColorStop(0.55, '#93c5fd');
      ballGrad.addColorStop(1, '#6366f1');
      ctx.fillStyle = ballGrad;
      ctx.beginPath();
      ctx.arc(cx, 12, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (sc.kind === 'rainbow_bridge') {
      const colors = ['#f43f5e', '#fb923c', '#facc15', '#34d399', '#38bdf8', '#a78bfa'];
      const reveal = clamp(sc.phase / 1.1, 0.1, 1);
      const rx = Math.max(44, Math.min(this.stageW * 0.44, this.stageW * 0.5 - 10));
      ctx.save();
      ctx.globalAlpha = this.opts.isDark ? 0.38 : 0.44;
      colors.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(cx, GROUND_Y + 2, Math.max(12, rx - i * 3), 44 - i * 2.4, 0, Math.PI, Math.PI + Math.PI * reveal);
        ctx.stroke();
      });
      ctx.restore();
    } else if (sc.kind === 'spotlight_solo') {
      const sx = clamp(sc.propX ?? cx, 24, Math.max(24, this.stageW - 24));
      ctx.save();
      const grad = ctx.createLinearGradient(sx, 0, sx, GROUND_Y + 4);
      grad.addColorStop(0, 'rgba(253,224,71,0.30)');
      grad.addColorStop(1, 'rgba(253,224,71,0.04)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx - 8, 0);
      ctx.lineTo(sx + 8, 0);
      ctx.lineTo(sx + 28, GROUND_Y + 2);
      ctx.lineTo(sx - 28, GROUND_Y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(251,191,36,0.22)';
      ctx.beginPath();
      ctx.ellipse(sx, GROUND_Y + 1, 20, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (sc.kind === 'campfire_story') {
      const flick = Math.sin(sc.phase * 14) * 1.6;
      ctx.save();
      const glow = ctx.createRadialGradient(cx, GROUND_Y - 8, 2, cx, GROUND_Y - 8, 28);
      glow.addColorStop(0, 'rgba(251,146,60,0.34)');
      glow.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, GROUND_Y - 8, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 8, GROUND_Y);
      ctx.lineTo(cx + 8, GROUND_Y - 4);
      ctx.moveTo(cx + 8, GROUND_Y);
      ctx.lineTo(cx - 8, GROUND_Y - 4);
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(cx - 6, GROUND_Y - 3);
      ctx.quadraticCurveTo(cx - 4, GROUND_Y - 16 - flick, cx, GROUND_Y - 19 - flick);
      ctx.quadraticCurveTo(cx + 4, GROUND_Y - 16 - flick, cx + 6, GROUND_Y - 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(cx - 3, GROUND_Y - 3);
      ctx.quadraticCurveTo(cx, GROUND_Y - 13 + flick * 0.5, cx + 3, GROUND_Y - 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (sc.kind === 'magic_portal') {
      const portals: Array<{ x: number; c1: string; c2: string }> = [
        { x: 18, c1: '#38bdf8', c2: '#6366f1' },
        { x: Math.max(36, this.stageW - 22), c1: '#fb923c', c2: '#f43f5e' }
      ];
      ctx.save();
      for (const p of portals) {
        const pulse = 1 + Math.sin(sc.phase * 7) * 0.08;
        ctx.strokeStyle = p.c1;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(p.x, GROUND_Y - 13, 6.5 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = p.c2;
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.ellipse(p.x, GROUND_Y - 13, 5 * pulse, 12.5 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    } else if (sc.kind === 'trampoline') {
      const bx = clamp(sc.propX ?? cx, 28, Math.max(28, this.stageW - 28));
      const dip = (sc.propPhase ?? 0) * 4.5;
      ctx.save();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bx - 22, GROUND_Y - 4);
      ctx.lineTo(bx - 24, GROUND_Y + 2);
      ctx.moveTo(bx + 22, GROUND_Y - 4);
      ctx.lineTo(bx + 24, GROUND_Y + 2);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx - 24, GROUND_Y - 4);
      ctx.quadraticCurveTo(bx, GROUND_Y - 4 + dip, bx + 24, GROUND_Y - 4);
      ctx.stroke();
      ctx.restore();
    } else if (sc.kind === 'musical_chairs' && sc.chairXs) {
      ctx.save();
      for (const rawX of sc.chairXs) {
        const x = clamp(rawX, 16, Math.max(16, this.stageW - 16));
        ctx.fillStyle = this.opts.isDark ? 'rgba(167,139,250,0.42)' : 'rgba(99,102,241,0.34)';
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(x - 8, GROUND_Y - 4, 16, 5, 2.5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } else if (sc.kind === 'tai_chi') {
      ctx.save();
      ctx.translate(cx, GROUND_Y - 22);
      ctx.rotate(sc.phase * (this.reducedMotion ? 0.35 : 0.95));
      ctx.globalAlpha = this.opts.isDark ? 0.28 : 0.22;
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.arc(0, 0, 15, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.arc(0, 7.5, 7.5, Math.PI * 0.5, -Math.PI * 0.5, true);
      ctx.arc(0, -7.5, 7.5, Math.PI * 0.5, -Math.PI * 0.5, false);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -7.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f766e';
      ctx.beginPath();
      ctx.arc(0, 7.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** 绘制前景层互动剧本专属道具（星海钓鱼、放风筝、激光红点、野生 Bug、折纸飞机） */
  private renderSocialForegroundProps(ctx: CanvasRenderingContext2D): void {
    const sc = this.social;
    if (!sc) return;

    if (sc.kind === 'fishing_pond') {
      const lead = this.actors[0];
      if (!lead) return;
      ctx.save();
      const tipX = clamp(lead.x + 17, 16, this.stageW - 14);
      const tipY = lead.y - 25 + (sc.stage >= 1 ? -6 : Math.sin(sc.phase * 4) * 1.5);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lead.x + 4, lead.y - 10);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      const bobX = clamp(
        sc.stage >= 1 ? (sc.propX ?? tipX) : tipX + Math.sin(sc.phase * 3.5) * 2,
        12,
        Math.max(12, this.stageW - 12)
      );
      const bobY = sc.stage >= 1 ? (sc.propY ?? GROUND_Y - 14) : GROUND_Y - 3 + Math.sin(sc.phase * 5) * 1.4;
      ctx.strokeStyle = 'rgba(186,230,253,0.75)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();
      if (sc.stage === 0) {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(bobX, bobY, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.ellipse(bobX, bobY, 5.5, 3.1, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.moveTo(bobX + 4.5, bobY + 1);
        ctx.lineTo(bobX + 8.5, bobY - 1.5);
        ctx.lineTo(bobX + 8.2, bobY + 3.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (sc.kind === 'kite_fly') {
      const lead = this.actors[0];
      const kx = clamp(sc.propX ?? this.stageW * 0.5, 16, Math.max(16, this.stageW - 16));
      const ky = sc.propY ?? 15;
      ctx.save();
      if (lead) {
        ctx.strokeStyle = 'rgba(148,163,184,0.65)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(lead.x, lead.y - 12);
        ctx.quadraticCurveTo((lead.x + kx) * 0.5, (lead.y + ky) * 0.5 + 8, kx, ky + 5);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(kx, ky + 5);
      ctx.quadraticCurveTo(kx - 6, ky + 10 + Math.sin(sc.phase * 8) * 2, kx - 12, ky + 13);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(kx, ky - 6);
      ctx.lineTo(kx + 5.5, ky);
      ctx.lineTo(kx, ky + 6);
      ctx.lineTo(kx - 5.5, ky);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(kx, ky - 6);
      ctx.lineTo(kx + 5.5, ky);
      ctx.lineTo(kx, ky);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (sc.kind === 'laser_chase' && sc.propActive) {
      const lx = clamp(sc.propX ?? this.stageW * 0.5, 10, Math.max(10, this.stageW - 10));
      const ly = sc.propY ?? GROUND_Y - 5;
      ctx.save();
      ctx.fillStyle = 'rgba(239,68,68,0.34)';
      ctx.beginPath();
      ctx.arc(lx, ly, 5.5 + Math.sin(sc.phase * 22) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lx, ly, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (sc.kind === 'bug_hunt' && sc.propActive) {
      const bx = clamp(sc.propX ?? this.stageW * 0.5, 12, Math.max(12, this.stageW - 12));
      const by = sc.propY ?? GROUND_Y - 7;
      ctx.save();
      ctx.fillStyle = '#c026d3';
      ctx.beginPath();
      ctx.ellipse(bx, by, 5.2, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f0abfc';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx - 2, by - 3);
      ctx.lineTo(bx - 4.5, by - 6.5);
      ctx.moveTo(bx + 2, by - 3);
      ctx.lineTo(bx + 4.5, by - 6.5);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx - 1.6, by - 0.5, 0.9, 0, Math.PI * 2);
      ctx.arc(bx + 1.6, by - 0.5, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (sc.kind === 'paper_plane') {
      const px = clamp(sc.propX ?? this.stageW * 0.5, 12, Math.max(12, this.stageW - 12));
      const py = sc.propY ?? 18;
      const trail = sc.planeTrail ?? [];
      ctx.save();
      if (trail.length >= 2) {
        ctx.strokeStyle = this.opts.isDark ? 'rgba(125,211,252,0.48)' : 'rgba(14,165,233,0.42)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(trail[0].x, trail[0].y);
        for (let i = 1; i < trail.length; i++) {
          ctx.lineTo(trail[i].x, trail[i].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const ang = Math.atan2(sc.propVy ?? 0, sc.propVx ?? 1);
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-6, -4.5);
      ctx.lineTo(-3.2, 0);
      ctx.lineTo(-6, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawActor(ctx: CanvasRenderingContext2D, a: PetActor, now: number, sleeping: boolean): void {
    const isSulking = now < a.sulkUntil;
    const isHappy = now < a.happyUntil || now < this.celebrateUntil;
    const working = this.forceAwakeTaskRunning || isWorkingMood(this.mood) || this.chatLoading;
    const bobAmp = this.reducedMotion ? 0.35 : 1;
    const bob = a.dragging
      ? Math.sin(a.phase * 2) * 1.6 * bobAmp
      : sleeping
        ? Math.sin(a.phase) * 0.6 * bobAmp
        : Math.abs(Math.sin(a.phase)) * (working ? -4.2 : a.vx !== 0 ? -2.8 : -1.3) * bobAmp;
    const shakeX = now < a.shakeUntil && !this.reducedMotion ? Math.sin(now * 0.055) * 2.2 : 0;

    ctx.save();
    ctx.translate(a.x + shakeX, a.y + bob);

    // 落地投影（位于旋转/挤压变换外，保持贴地稳固）
    ctx.fillStyle = this.opts.isDark ? 'rgba(0,0,0,0.36)' : 'rgba(15,23,42,0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 2 - bob * 0.4, 11.5 * a.scale, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 原生 /theme 主色柔和环境光晕（无 shadowBlur，零帧率损耗，自然融入宿主配色）
    const hostRgb = this.opts.hostAccentRgb;
    if (!sleeping && Array.isArray(hostRgb) && hostRgb.length === 3) {
      const [hr, hg, hb] = hostRgb;
      const auraR = 17.5 * a.scale;
      const auraGrad = ctx.createRadialGradient(0, -10 * a.scale, 2, 0, -10 * a.scale, auraR);
      const peakA = this.opts.isDark ? 0.24 : 0.15;
      auraGrad.addColorStop(0, `rgba(${hr},${hg},${hb},${peakA})`);
      auraGrad.addColorStop(0.65, `rgba(${hr},${hg},${hb},${(peakA * 0.35).toFixed(3)})`);
      auraGrad.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, -10 * a.scale, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 高速流式输出冲浪速度线（>= 75 tok/s）
    if (working && (this.isTurboStream || this.isSprintPhase) && !this.reducedMotion) {
      ctx.save();
      ctx.strokeStyle = this.isTurboStream ? 'rgba(56, 189, 248, 0.55)' : 'rgba(245, 158, 11, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const ly = -5 - i * 5.2;
        const len = 7 + ((Math.sin(a.phase * 1.4 + i) + 1) * 3.5);
        ctx.beginPath();
        ctx.moveTo(-a.dir * 12, ly);
        ctx.lineTo(-a.dir * (12 + len), ly);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.scale(a.scale * a.scaleX, a.scale * a.scaleY);
    if (a.tilt !== 0 || a.spin !== 0) {
      ctx.translate(0, -11);
      ctx.rotate(a.tilt + a.spin);
      ctx.translate(0, 11);
    }

    // 细粒度对话进度 & 工具类型专属光环道具
    if (working) {
      ctx.save();
      if (this.mood === 'waiting_subagent' || this.activeToolKind === 'subagent') {
        // 子代理协同：双层紫罗兰雷达脉冲弧
        for (const offset of [0, 0.5]) {
          const pulse = (a.phase * 0.38 + offset) % 1;
          ctx.strokeStyle = `rgba(167, 139, 250, ${(1 - pulse) * 0.85})`;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(0, -24, 4 + pulse * 11, Math.PI * 1.18, Math.PI * 1.82);
          ctx.stroke();
        }
      } else if (this.mood === 'running_tool' && this.activeToolKind === 'search') {
        // 搜索 / 读文件：环绕光学放大镜扫描微徽
        const mx = Math.sin(a.phase * 0.85) * 6.5;
        const my = -27 + Math.cos(a.phase * 0.85) * 1.6;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.arc(mx, my, 3.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(mx + 2.6, my + 2.6);
        ctx.lineTo(mx + 5.1, my + 5.1);
        ctx.stroke();
      } else if (this.mood === 'running_tool' && this.activeToolKind === 'code') {
        // 写代码 / 改文件：蓝紫双色微光代码括号环
        ctx.strokeStyle = '#818cf8';
        ctx.lineWidth = 1.45;
        ctx.lineCap = 'round';
        const lift = Math.sin(a.phase * 1.1) * 1.4;
        ctx.beginPath();
        ctx.moveTo(-6, -29 + lift);
        ctx.lineTo(-9, -26.5 + lift);
        ctx.lineTo(-6, -24 + lift);
        ctx.moveTo(6, -29 - lift);
        ctx.lineTo(9, -26.5 - lift);
        ctx.lineTo(6, -24 - lift);
        ctx.stroke();
      } else if (this.mood === 'running_tool') {
        // 命令执行 / 通用工具：金色高速充能环
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.ellipse(0, -26, 10, 3.2, a.phase * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // 思考态：三颗公转晶莹棱镜卫星
        const colors = ['#38bdf8', '#a78bfa', '#34d399'];
        for (let i = 0; i < 3; i++) {
          const ang = a.phase * 0.55 + (i * Math.PI * 2) / 3;
          const ox = Math.cos(ang) * 9.5;
          const oy = -26.5 + Math.sin(ang) * 2.8;
          ctx.fillStyle = colors[i];
          ctx.beginPath();
          ctx.arc(ox, oy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (this.mood === 'low_quota' || this.mood === 'high_ctx' || this.contextWaterlinePct >= 80) {
      // 低额度 / 高上下文琥珀色提示棱晶
      const cy = -28 + Math.sin(a.phase * 1.4) * 1.5;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(0, cy - 3);
      ctx.lineTo(2.4, cy);
      ctx.lineTo(0, cy + 3);
      ctx.lineTo(-2.4, cy);
      ctx.closePath();
      ctx.fill();
    }

    const blink = a.blinkTimer <= 0 || sleeping;
    if (a.species === 'prism-sprite') {
      this.drawPrismSprite(ctx, a, blink, isSulking, isHappy);
    } else if (a.species === 'quantum-fox') {
      this.drawQuantumFox(ctx, a, blink, isSulking, isHappy);
    } else if (a.species === 'astro-owl') {
      this.drawAstroOwl(ctx, a, blink, isSulking, isHappy);
    } else if (a.species === 'nebula-cat') {
      this.drawNebulaCat(ctx, a, blink, isSulking, isHappy);
    } else if (a.species === 'cyber-shiba') {
      this.drawCyberShiba(ctx, a, blink, isSulking, isHappy);
    } else if (a.species === 'aurora-dragon') {
      this.drawAuroraDragon(ctx, a, blink, isSulking, isHappy);
    } else if (a.species === 'star-bunny') {
      this.drawStarBunny(ctx, a, blink, isSulking, isHappy);
    } else if (a.species === 'quad-star') {
      this.drawQuadStar(ctx, a, blink, isSulking, isHappy);
    } else {
      this.drawCrystalSlime(ctx, a, blink, isSulking, isHappy);
    }

    ctx.restore();
  }

  /** 统一绘制宠物状态气泡：多宠智能限流（最多同屏 3~4 条）+ 水平错位与溢出跳过，杜绝 6 宠同台糊块 */
  private renderBubbles(ctx: CanvasRenderingContext2D, now: number): void {
    const active = this.actors.filter((a) => a.bubbleText && now < a.bubbleUntil);
    if (active.length === 0) return;

    const maxConcurrent = this.stageW >= 400 ? 4 : 3;
    const prioritized = [...active]
      .sort((a, b) => (b.bubbleAt || b.bubbleUntil) - (a.bubbleAt || a.bubbleUntil) || a.id - b.id)
      .slice(0, maxConcurrent)
      .sort((a, b) => a.x - b.x);

    const placed: Array<{ left: number; right: number; top: number; bottom: number }> = [];
    ctx.save();
    ctx.font = '600 9.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    for (const a of prioritized) {
      const tw = ctx.measureText(a.bubbleText).width;
      const bw = Math.min(this.stageW - 10, tw + 12);
      const bh = 17;
      let bx = clamp(a.x - bw / 2, 4, this.stageW - bw - 4);
      let by = Math.max(2, a.y - 49);
      let clipped = false;

      for (const prev of placed) {
        const horizOverlap = bx < prev.right + 4 && bx + bw > prev.left - 4;
        const vertOverlap = by < prev.bottom + 2 && by + bh > prev.top - 2;
        if (horizOverlap && vertOverlap) {
          const shiftedX = clamp(prev.right + 4, 4, this.stageW - bw - 4);
          if (shiftedX >= prev.right + 2 && shiftedX + bw <= this.stageW - 4) {
            bx = shiftedX;
          } else if (prev.top - bh - 2 >= 1) {
            by = prev.top - bh - 2;
          } else {
            clipped = true;
            break;
          }
        }
      }
      if (clipped) continue;
      placed.push({ left: bx, right: bx + bw, top: by, bottom: by + bh });

      ctx.fillStyle = this.opts.isDark ? 'rgba(17, 22, 34, 0.94)' : 'rgba(255, 255, 255, 0.96)';
      ctx.strokeStyle = this.opts.isDark ? 'rgba(125, 211, 252, 0.42)' : 'rgba(15, 23, 42, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.opts.isDark ? '#e2e8f0' : '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.bubbleText, bx + bw / 2, by + bh / 2 + 0.5, bw - 8);
    }
    ctx.restore();
  }

  private drawEyes(ctx: CanvasRenderingContext2D, blink: boolean, sulk: boolean, happy: boolean, yOff: number): void {
    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    for (const sx of [-3.6, 3.6]) {
      if (blink) {
        ctx.beginPath();
        ctx.moveTo(sx - 2, yOff);
        ctx.lineTo(sx + 2, yOff);
        ctx.stroke();
      } else if (happy) {
        ctx.beginPath();
        ctx.arc(sx, yOff + 1, 2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(sx, yOff, 1.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx + 0.45, yOff - 0.5, 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
      }
    }
    if (sulk) {
      ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.beginPath();
      ctx.arc(-6.5, yOff + 2.5, 2, 0, Math.PI * 2);
      ctx.arc(6.5, yOff + 2.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPrismSprite(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const wing = Math.sin(a.phase * 2.2) * 3.2;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.58)';
    ctx.beginPath();
    ctx.moveTo(-10, -13);
    ctx.lineTo(-18, -19 + wing);
    ctx.lineTo(-12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(167, 139, 250, 0.58)';
    ctx.beginPath();
    ctx.moveTo(10, -13);
    ctx.lineTo(18, -19 - wing);
    ctx.lineTo(12, -8);
    ctx.closePath();
    ctx.fill();

    const g = ctx.createLinearGradient(-10, -24, 10, -2);
    g.addColorStop(0, '#7dd3fc');
    g.addColorStop(0.55, '#a78bfa');
    g.addColorStop(1, '#34d399');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(11, -12);
    ctx.lineTo(7, -2);
    ctx.lineTo(-7, -2);
    ctx.lineTo(-11, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    this.drawEyes(ctx, blink, sulk, happy, -11);
  }

  private drawQuantumFox(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const wag = Math.sin(a.phase * 1.9) * 3.8;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(-10 * a.dir, -7 + wag * 0.4, 7.2, 4.3, -0.4 * a.dir, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-15.2 * a.dir, -8 + wag * 0.5, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.roundRect(-9, -15, 18, 14, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.lineTo(-10, -23);
    ctx.lineTo(-2, -16);
    ctx.moveTo(8, -14);
    ctx.lineTo(10, -23);
    ctx.lineTo(2, -16);
    ctx.fill();
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.ellipse(0, -6.5, 7, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    this.drawEyes(ctx, blink, sulk, happy, -10.5);
  }

  private drawAstroOwl(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const g = ctx.createLinearGradient(0, -23, 0, -1);
    g.addColorStop(0, '#6366f1');
    g.addColorStop(1, '#312e81');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -11, 10.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-7, -19);
    ctx.lineTo(-10, -24);
    ctx.lineTo(-3, -21);
    ctx.moveTo(7, -19);
    ctx.lineTo(10, -24);
    ctx.lineTo(3, -21);
    ctx.fill();
    ctx.fillStyle = '#e0e7ff';
    ctx.beginPath();
    ctx.ellipse(0, -6.5, 6.2, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3.6, -13, 3.2, 0, Math.PI * 2);
    ctx.arc(3.6, -13, 3.2, 0, Math.PI * 2);
    ctx.fill();
    this.drawEyes(ctx, blink, sulk, happy, -13);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-1.8, -10.5);
    ctx.lineTo(1.8, -10.5);
    ctx.lineTo(0, -8.2);
    ctx.closePath();
    ctx.fill();
  }

  private drawCrystalSlime(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const squish = Math.sin(a.phase * 1.6) * 0.085;
    ctx.save();
    ctx.scale(1 + squish, 1 - squish);
    const g = ctx.createRadialGradient(-3, -15, 2, 0, -9, 13);
    g.addColorStop(0, '#a5f3fc');
    g.addColorStop(0.55, '#2dd4bf');
    g.addColorStop(1, '#0284c7');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.quadraticCurveTo(-12, -16, 0, -21);
    ctx.quadraticCurveTo(12, -16, 11, -3);
    ctx.quadraticCurveTo(0, 0, -11, -3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.ellipse(-4.5, -14, 2.5, 1.4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    this.drawEyes(ctx, blink, sulk, happy, -9.5);
    ctx.restore();
  }

  /** 星云小猫：紫霜渐变圆润身躯、粉桃内耳、星环项圈金铃与轻摇曲线猫尾 */
  private drawNebulaCat(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const sway = Math.sin(a.phase * 1.8) * 3.4;
    ctx.save();
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 3.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7.5 * a.dir, -4.5);
    ctx.quadraticCurveTo(-15.5 * a.dir, -8 + sway * 0.4, -14.2 * a.dir, -16 + sway * 0.7);
    ctx.stroke();
    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.arc(-14.2 * a.dir, -16 + sway * 0.7, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#9333ea';
    ctx.beginPath();
    ctx.moveTo(-8.5, -14.5);
    ctx.lineTo(-10.2, -23.5);
    ctx.lineTo(-2.8, -17.5);
    ctx.moveTo(8.5, -14.5);
    ctx.lineTo(10.2, -23.5);
    ctx.lineTo(2.8, -17.5);
    ctx.fill();
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.moveTo(-7.6, -15.6);
    ctx.lineTo(-8.8, -21);
    ctx.lineTo(-4.2, -17.2);
    ctx.moveTo(7.6, -15.6);
    ctx.lineTo(8.8, -21);
    ctx.lineTo(4.2, -17.2);
    ctx.fill();

    const g = ctx.createLinearGradient(0, -20, 0, -1);
    g.addColorStop(0, '#c084fc');
    g.addColorStop(0.6, '#e9d5ff');
    g.addColorStop(1, '#faf5ff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-9.5, -17.5, 19, 16.2, 8.2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(147, 51, 234, 0.25)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6.2, -4.4);
    ctx.quadraticCurveTo(0, -2.2, 6.2, -4.4);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, -3, 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(107, 33, 168, 0.45)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-7.2, -9.8);
    ctx.lineTo(-11.2, -10.5);
    ctx.moveTo(-7.2, -8.2);
    ctx.lineTo(-11, -8);
    ctx.moveTo(7.2, -9.8);
    ctx.lineTo(11.2, -10.5);
    ctx.moveTo(7.2, -8.2);
    ctx.lineTo(11, -8);
    ctx.stroke();

    this.drawEyes(ctx, blink, sulk, happy, -11.4);
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(-1.3, -9);
    ctx.lineTo(1.3, -9);
    ctx.lineTo(0, -7.8);
    ctx.closePath();
    ctx.fill();
  }

  /** 赛博柴犬：琥珀金与奶白柴脸、豆豆眉、摇摆卷尾与霓虹冰蓝小领结 */
  private drawCyberShiba(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const wag = Math.sin(a.phase * 2.4) * 2.6;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(-10.5 * a.dir, -9.5 + wag * 0.45, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-10.5 * a.dir, -9.5 + wag * 0.45, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(-8.4, -15);
    ctx.lineTo(-9.6, -23.2);
    ctx.lineTo(-2.5, -17.6);
    ctx.moveTo(8.4, -15);
    ctx.lineTo(9.6, -23.2);
    ctx.lineTo(2.5, -17.6);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(-7.3, -15.8);
    ctx.lineTo(-8.2, -20.6);
    ctx.lineTo(-4.1, -17.3);
    ctx.moveTo(7.3, -15.8);
    ctx.lineTo(8.2, -20.6);
    ctx.lineTo(4.1, -17.3);
    ctx.fill();

    const g = ctx.createLinearGradient(0, -19, 0, -1);
    g.addColorStop(0, '#f59e0b');
    g.addColorStop(1, '#ea580c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-10, -17.5, 20, 16.2, 8.2);
    ctx.fill();

    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(0, -6.2, 7.6, 5.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-4.6, -9.2, 3.6, 2.8, -0.25, 0, Math.PI * 2);
    ctx.ellipse(4.6, -9.2, 3.6, 2.8, 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(-3.6, -14.4, 1.6, 0.95, -0.15, 0, Math.PI * 2);
    ctx.ellipse(3.6, -14.4, 1.6, 0.95, 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.moveTo(-3.8, -3.8);
    ctx.lineTo(0, -2.5);
    ctx.lineTo(-3.8, -1.2);
    ctx.moveTo(3.8, -3.8);
    ctx.lineTo(0, -2.5);
    ctx.lineTo(3.8, -1.2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(0, -2.5, 1.15, 0, Math.PI * 2);
    ctx.fill();

    this.drawEyes(ctx, blink, sulk, happy, -11.3);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(0, -8.8, 1.5, 1.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.arc(-1.1, -7.4, 1.2, 0, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1.1, -7.4, 1.2, Math.PI * 0.15, Math.PI);
    ctx.stroke();
  }

  /** 极光幼龙：翡翠青流光身躯、动态扑扇透明棱镜翼、暖金小龙角与星芒尾 */
  private drawAuroraDragon(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const flap = Math.sin(a.phase * 2.2) * 3.2;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.48)';
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.85)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-8.5, -12.5);
    ctx.lineTo(-17.8, -19.5 + flap);
    ctx.lineTo(-14.2, -9.8 + flap * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(8.5, -12.5);
    ctx.lineTo(17.8, -19.5 - flap);
    ctx.lineTo(14.2, -9.8 - flap * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const tailY = -6 + Math.sin(a.phase * 1.7) * 2.4;
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7.8 * a.dir, -4.2);
    ctx.quadraticCurveTo(-13.5 * a.dir, -3.5, -15.5 * a.dir, tailY);
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.moveTo(-15.5 * a.dir, tailY - 2.6);
    ctx.lineTo(-18 * a.dir, tailY);
    ctx.lineTo(-15.5 * a.dir, tailY + 2.6);
    ctx.lineTo(-13.5 * a.dir, tailY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5.2, -18.5);
    ctx.quadraticCurveTo(-8, -23.5, -6, -24.5);
    ctx.moveTo(5.2, -18.5);
    ctx.quadraticCurveTo(8, -23.5, 6, -24.5);
    ctx.stroke();

    const g = ctx.createLinearGradient(-8, -20, 8, -1);
    g.addColorStop(0, '#34d399');
    g.addColorStop(0.55, '#10b981');
    g.addColorStop(1, '#0ea5e9');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-9.2, -19, 18.4, 17.8, 8);
    ctx.fill();

    ctx.fillStyle = '#ecfdf5';
    ctx.beginPath();
    ctx.ellipse(0, -6.2, 5.5, 4.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-3.6, -7.2);
    ctx.lineTo(3.6, -7.2);
    ctx.moveTo(-3.8, -5);
    ctx.lineTo(3.8, -5);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(0, -17.4);
    ctx.lineTo(1.5, -15.6);
    ctx.lineTo(0, -13.8);
    ctx.lineTo(-1.5, -15.6);
    ctx.closePath();
    ctx.fill();

    this.drawEyes(ctx, blink, sulk, happy, -11.5);
  }

  /** 星糖月兔：珍珠月白软糯身躯、交替轻晃长兔耳、樱花粉内耳与蓬松小圆尾 */
  private drawStarBunny(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const earSwing = Math.sin(a.phase * 1.9) * 0.12;
    ctx.fillStyle = '#fce7f3';
    ctx.beginPath();
    ctx.arc(-9.6 * a.dir, -5.8, 3.3, 0, Math.PI * 2);
    ctx.fill();

    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(side * 3.8, -16.2);
      ctx.rotate(side * (0.14 + earSwing * side));
      ctx.fillStyle = '#fff5f9';
      ctx.strokeStyle = 'rgba(236, 72, 153, 0.26)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(0, -6.2, 2.7, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath();
      ctx.ellipse(0, -6.0, 1.35, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const g = ctx.createLinearGradient(0, -18, 0, -1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.65, '#fdf2f8');
    g.addColorStop(1, '#fbcfe8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -9.6, 9.6, 8.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.24)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.fillStyle = 'rgba(244, 114, 182, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-5.8, -8.5, 2, 1.2, 0, 0, Math.PI * 2);
    ctx.ellipse(5.8, -8.5, 2, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();

    this.drawEyes(ctx, blink, sulk, happy, -10.8);
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(0, -8.6, 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#db2777';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.arc(-1, -7.4, 1.05, 0, Math.PI * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1, -7.4, 1.05, Math.PI * 0.1, Math.PI);
    ctx.stroke();
  }

  /** 四芒星灵：悬浮内凹光学四芒星身躯、十字星脊高光、伴生微星与灵动双眸 */
  private drawQuadStar(ctx: CanvasRenderingContext2D, a: PetActor, blink: boolean, sulk: boolean, happy: boolean): void {
    const cy = -12.4;
    const pulse = Math.sin(a.phase * 1.85);
    const rx = 13.4 + pulse * 0.45;
    const ryTop = 13.0 + pulse * 0.45;
    const ryBot = 11.8 + pulse * 0.3;
    const ctrl = 2.75;

    // 外层柔和星辉光晕（无 shadowBlur，保持 6 宠同台高帧率）
    const aura = ctx.createRadialGradient(0, cy, 2.5, 0, cy, 16.5 + pulse * 1.1);
    aura.addColorStop(0, 'rgba(96, 165, 250, 0.36)');
    aura.addColorStop(0.55, 'rgba(167, 139, 250, 0.16)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, cy, 16.5 + pulse * 1.1, 0, Math.PI * 2);
    ctx.fill();

    // 两颗交替闪烁的伴生迷你四芒微星
    const drawMiniFourStar = (mx: number, my: number, r: number, color: string, alpha: number) => {
      if (r <= 0.4 || alpha <= 0.05) return;
      const c = r * 0.24;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(mx, my - r);
      ctx.quadraticCurveTo(mx + c, my - c, mx + r, my);
      ctx.quadraticCurveTo(mx + c, my + c, mx, my + r);
      ctx.quadraticCurveTo(mx - c, my + c, mx - r, my);
      ctx.quadraticCurveTo(mx - c, my - c, mx, my - r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    const tw1 = 0.5 + 0.5 * Math.sin(a.phase * 2.4);
    const tw2 = 0.5 + 0.5 * Math.sin(a.phase * 2.4 + Math.PI * 0.9);
    drawMiniFourStar(-11.4, -20.8 + pulse * 0.8, 2.1 + tw1 * (happy ? 1.5 : 1.0), happy ? '#fde047' : '#7dd3fc', 0.55 + tw1 * 0.45);
    drawMiniFourStar(11.6, -5.2 - pulse * 0.7, 1.8 + tw2 * (happy ? 1.4 : 0.9), '#c4b5fd', 0.48 + tw2 * 0.46);

    // 内凹光学四芒星主体轮廓
    const traceStarPath = () => {
      ctx.beginPath();
      ctx.moveTo(0, cy - ryTop);
      ctx.quadraticCurveTo(ctrl, cy - ctrl, rx, cy);
      ctx.quadraticCurveTo(ctrl, cy + ctrl, 0, cy + ryBot);
      ctx.quadraticCurveTo(-ctrl, cy + ctrl, -rx, cy);
      ctx.quadraticCurveTo(-ctrl, cy - ctrl, 0, cy - ryTop);
      ctx.closePath();
    };

    const g = ctx.createLinearGradient(-rx, cy - ryTop, rx, cy + ryBot);
    g.addColorStop(0, '#bae6fd');
    g.addColorStop(0.32, '#60a5fa');
    g.addColorStop(0.7, '#818cf8');
    g.addColorStop(1, '#c084fc');
    ctx.fillStyle = g;
    traceStarPath();
    ctx.fill();

    // 中心柔白星核高光（增强面庞层次与双眼对比度）
    const core = ctx.createRadialGradient(0, cy - 0.6, 0.8, 0, cy, 8.6);
    core.addColorStop(0, 'rgba(255, 255, 255, 0.86)');
    core.addColorStop(0.62, 'rgba(224, 242, 254, 0.42)');
    core.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = core;
    traceStarPath();
    ctx.fill();

    // 十字立体星脊高光与洁净描边
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.46)';
    ctx.lineWidth = 0.85;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, cy - ryTop + 2.2);
    ctx.lineTo(0, cy - 5.4);
    ctx.moveTo(0, cy + 5.2);
    ctx.lineTo(0, cy + ryBot - 2.0);
    ctx.moveTo(-rx + 2.2, cy);
    ctx.lineTo(-6.2, cy);
    ctx.moveTo(6.2, cy);
    ctx.lineTo(rx - 2.2, cy);
    ctx.stroke();

    traceStarPath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 1.05;
    ctx.stroke();
    ctx.restore();

    // 柔粉双颊与灵动表情
    if (!sulk) {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.28)';
      ctx.beginPath();
      ctx.ellipse(-5.4, cy + 2.1, 1.5, 0.9, 0, 0, Math.PI * 2);
      ctx.ellipse(5.4, cy + 2.1, 1.5, 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    this.drawEyes(ctx, blink, sulk, happy, cy + 0.2);

    if (!sulk) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 0.95;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (happy) {
        ctx.arc(0, cy + 2.2, 1.7, 0.15 * Math.PI, 0.85 * Math.PI);
      } else {
        ctx.arc(0, cy + 2.1, 1.25, 0.2 * Math.PI, 0.8 * Math.PI);
      }
      ctx.stroke();
    }
  }
}
