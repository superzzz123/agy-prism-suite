// 原创桌面光学宠物伴侣（Prism Mascot v2）
// 100% 独立原创 2D Canvas 角色绘制（4 物种 + 单/双宠深度社交互动），Shadow DOM 物理隔离，停靠输入框正上沿安全区
// 升级亮点：
// 1. 任务运行期间（thinking / running_tool / waiting_subagent / working）强制保持清醒、绝不进入睡眠！
// 2. 细粒度会话任务状态实时可视化回馈（思考轨道、工具火花、雷达信号、庆祝高跳礼花、低额度/高上下文预警、报错安抚）
// 3. 多宠真社交互动：靠近贴贴碰头、空中抛接光学能量球、追逐玩耍、工作态协同打气与双宠接力对白
// 4. 内置轻量宠物聊汇微窗（双击或点 💬 按钮/右键菜单唤起）：支持调用最低成本默认模型汇总当前进度、今日用量快报或自由互动对话

import { resolveCliModelAndEffort } from '../shared/auto-title-presets.js';
import type { AutoTitleEffort, MascotSpecies } from '../shared/types.js';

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
  phase: 'idle' | 'thinking' | 'running_tool' | 'waiting_subagent' | 'completed' | 'error';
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
  trail: Array<{ x: number; y: number }>;
}

interface SocialScript {
  kind: 'boop' | 'toss' | 'chase' | 'cheer_duo' | 'wave_jump' | 'sing' | 'stretch' | 'firework_show';
  untilMs: number;
  phase: number;
  spoken: boolean;
}

const ALL_SPECIES: MascotSpecies[] = [
  'prism-sprite',
  'quantum-fox',
  'astro-owl',
  'crystal-slime',
  'nebula-cat',
  'cyber-shiba',
  'aurora-dragon',
  'star-bunny'
];
const MAX_ROSTER = 3;
const MASCOT_HOST_ID = 'agy-prism-l2-mascot-host';
const MASCOT_CHAT_HOST_ID = 'agy-prism-l2-mascot-chat';
const MASCOT_DOCK_SIDE_KEY = 'agy-prism-mascot-dock-side';
const STAGE_W_BASE = 264;
const STAGE_W_TRIO = 316;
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

const DUO_BANTER_PAIRS: Array<[string, string]> = [
  ['贴贴充电 ✦', '能量 +100%!'],
  ['今天手感真好', '缓存也拉满啦~'],
  ['来接光球！', '稳稳接住 ✦'],
  ['思路超顺畅', '一起冲冲冲!'],
  ['喝口水吧 ☕', '护眼最重要~']
];

const WORK_DUO_LINES: Array<[string, string]> = [
  ['正在冲刺中⚡', '我来递咖啡 ☕'],
  ['专注推演中…', '稳住，能搞定!'],
  ['代码飞速产出', '加油加油 ✦']
];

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
    return { event: 'grand_celebrate', ratio: 1, toolKind, label: '任务圆满完成 ✦' };
  }
  if (next.phase === 'error' && prev && prev.phase !== 'error') {
    return { event: 'error_comfort', ratio, toolKind, label: '稳住一起修' };
  }
  const prevCtx = prev?.contextUsagePercent ?? 0;
  const nextCtx = next.contextUsagePercent ?? 0;
  if (
    (next.isNewChat && prev && !prev.isNewChat) ||
    (prev && prevCtx >= 55 && nextCtx > 0 && prevCtx - nextCtx >= 25 && nextCtx <= 45)
  ) {
    return { event: 'context_fresh', ratio, toolKind, label: '焕然一新 ✦' };
  }
  if (next.completedSteps > (prev?.completedSteps ?? 0)) {
    if ((prevRatio ?? 0) < 0.5 && (ratio ?? 0) >= 0.5 && (ratio ?? 0) < 1) {
      return { event: 'halfway', ratio, toolKind, label: '进度过半 ✦' };
    }
    if ((prevRatio ?? 0) < 0.8 && (ratio ?? 0) >= 0.8 && (ratio ?? 0) < 1) {
      return { event: 'sprint', ratio, toolKind, label: '冲刺收尾 ⚡' };
    }
    const stepLabel = next.totalSteps > 0 ? `${next.completedSteps}/${next.totalSteps}` : '+1 步';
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
      label: `缓存 ${Math.round(next.cacheHitRate || 0)}%`
    };
  }
  if (nextCtx >= 80 && prevCtx < 80) {
    return { event: 'context_high', ratio, toolKind, label: `水位 ${Math.round(nextCtx)}%` };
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
  private mood: MascotMoodState = 'idle';
  private moodNote = '';
  private forceAwakeTaskRunning = false;
  private actors: PetActor[] = [];
  private sparks: SparkParticle[] = [];
  private rings: StageRing[] = [];
  private badges: FloatingBadge[] = [];
  private orb: EnergyOrb | null = null;
  private social: SocialScript | null = null;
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

  // 聊汇微窗状态
  private chatLoading = false;
  private pendingReqId = '';
  private activeModel = 'auto';
  private activeEffort: AutoTitleEffort = 'low';
  private chatHistory: Array<{ role: 'user' | 'pet' | 'partner'; text: string; meta?: string }> = [];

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
    if (this.isAnimationAllowed()) this.wake();
    else this.render();
  }

  private readonly onReducedMotionChange = (ev: MediaQueryListEvent) => {
    this.reducedMotion = ev.matches;
  };

  private isAnimationAllowed(): boolean {
    return !this.destroyed && this.opts.animated && !this.userPaused;
  }

  private syncStageDimensions(): void {
    const targetW = this.activeRoster.length >= 3 ? STAGE_W_TRIO : STAGE_W_BASE;
    this.stageW = targetW;
    if (this.host) {
      this.host.style.width = `${targetW}px`;
    }
    if (this.canvas) {
      if (this.canvas.width !== targetW * 2) {
        this.canvas.width = targetW * 2;
      }
      this.canvas.style.width = `${targetW}px`;
    }
    if (this.lastComposerEl) {
      this.lastAnchorKey = '';
      this.syncAnchor(this.lastComposerEl);
    }
  }

  private initActors(): void {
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
    this.stageW = this.activeRoster.length >= 3 ? STAGE_W_TRIO : STAGE_W_BASE;
    const layouts: Record<number, Array<{ x: number; scale: number }>> = {
      1: [{ x: 186, scale: 1.04 }],
      2: [
        { x: 178, scale: 1.04 },
        { x: 92, scale: 0.92 }
      ],
      3: [
        { x: 236, scale: 1.02 },
        { x: 152, scale: 0.92 },
        { x: 68, scale: 0.88 }
      ]
    };
    const slots = layouts[this.activeRoster.length] ?? layouts[3];
    this.actors = this.activeRoster.map((sp, idx) => mk(idx, sp, slots[idx].x, slots[idx].scale));
    this.orb = null;
    this.social = null;
    this.syncStageDimensions();
    this.rebuildHitButtons();
  }

  private mount(): void {
    document.getElementById(MASCOT_HOST_ID)?.remove();
    const host = document.createElement('div');
    host.id = MASCOT_HOST_ID;
    host.dataset.agyPrismMascot = '1';
    host.dataset.dockSide = this.dockSide;
    host.style.cssText = `position:fixed;left:0;top:0;z-index:2147482600;pointer-events:none;width:${this.stageW}px;height:${STAGE_H}px;opacity:0;transform:translate3d(-9999px,-9999px,0);will-change:transform;transition:opacity 180ms ease;`;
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
          border: 1px solid ${this.opts.isDark ? 'rgba(148,187,255,0.36)' : 'rgba(15,23,42,0.16)'};
          background: ${this.opts.isDark ? 'rgba(17,22,34,0.88)' : 'rgba(255,255,255,0.92)'};
          color: ${this.opts.isDark ? '#7dd3fc' : '#0284c7'};
          font-size: 10px;
          line-height: 1;
          display: grid;
          place-items: center;
          cursor: pointer;
          pointer-events: auto;
          opacity: 0.72;
          transition: transform 150ms ease, opacity 150ms ease, box-shadow 150ms ease;
          box-shadow: 0 3px 10px rgba(0,0,0,${this.opts.isDark ? '0.42' : '0.12'});
          padding: 0;
          -webkit-user-select: none;
          user-select: none;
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
      <button type="button" class="chat-fab" title="唤醒宠物小聊 & 最低模型快捷汇总" aria-label="打开宠物伴侣快聊">✦</button>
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
      btn.title = '左键戳一戳 · 双击打开宠物问答/汇总 · 右键菜单（投喂/互动/切换停靠侧） · 按住可拖拽';
      btn.setAttribute(
        'aria-label',
        `${actor.id === 0 ? '主宠物' : '伙伴宠物'}交互手柄：左键互动、按住拖动或聚焦后使用方向键移动，右键打开菜单`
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
    if (this.host.style.opacity !== '1') {
      this.host.style.opacity = '1';
    }
    if (this.chatHost && prevEffectiveTop !== null && Math.abs(prevEffectiveTop - effectiveTop) > 2) {
      this.renderChatPopup();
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
        window.setTimeout(() => {
          if (this.destroyed) return;
          this.launchJump(a, -142, !this.reducedMotion);
          a.happyUntil = Date.now() + 2600;
          this.emitRing(a.x, GROUND_Y - 2, '#a78bfa', 28);
          this.emitSparks(a.x, a.y - 20, 6, 'petal');
        }, idx * 120);
      });
      if (lead) {
        lead.bubbleText = '过半啦！稳步推进 ✦';
        lead.bubbleUntil = now + 2600;
        this.emitBadge(lead.x, lead.y - 36, label || '50% ✦', '#a78bfa');
      }
    } else if (event === 'sprint') {
      this.actors.forEach((a) => {
        this.launchJump(a, -120, false);
        this.emitSparks(a.x, a.y - 18, 5, 'bolt');
      });
      if (lead) {
        lead.bubbleText = '最后冲刺收尾 ⚡';
        lead.bubbleUntil = now + 2500;
        this.emitBadge(lead.x, lead.y - 35, label || '冲刺 ⚡', '#f59e0b');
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
        this.launchJump(a, -108 - idx * 8, false);
        a.sulkUntil = 0;
        a.happyUntil = now + 2400;
        this.emitRing(a.x, GROUND_Y - 4, '#2dd4bf', 32);
        this.emitSparks(a.x, a.y - 20, 7, 'bubble');
      });
      if (lead) {
        lead.bubbleText = '清爽新局，满血出发 ✦';
        lead.bubbleUntil = now + 2400;
      }
    } else if (event === 'context_high' && lead) {
      this.emitRing(lead.x, GROUND_Y - 6, '#f59e0b', 28);
      this.emitSparks(lead.x, lead.y - 22, 4, 'sweat');
      this.emitBadge(lead.x, lead.y - 34, label, '#f59e0b');
    } else if (event === 'grand_celebrate') {
      this.playGrandCelebration();
    } else if (event === 'error_comfort') {
      this.actors.forEach((a, idx) => {
        if (!this.reducedMotion) a.shakeUntil = now + 680;
        if (idx === 0) {
          this.emitSparks(a.x, a.y - 22, 5, 'sweat');
        } else {
          a.dir = lead && lead.x >= a.x ? 1 : -1;
          a.vx = a.dir * 42;
          a.bubbleText = '别慌，一起修 ♥';
          a.bubbleUntil = now + 3000;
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
    lead.bubbleText = '收到！出发 ✦';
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
    if (this.rings.length >= 10) this.rings.shift();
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
    this.emitRing(cx, cy, colors[Math.floor(Math.random() * colors.length)], 24);
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= 56) break;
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
    this.actors.forEach((a, idx) => {
      window.setTimeout(() => {
        if (this.destroyed) return;
        this.launchJump(a, -158 + idx * 8, !this.reducedMotion);
        a.happyUntil = Date.now() + 4000;
        this.emitRing(a.x, GROUND_Y - 2, idx === 0 ? '#34d399' : '#a78bfa', 32);
        this.emitSparks(a.x, a.y - 22, 8, 'confetti');
      }, idx * 140);
    });
    this.emitFirework(this.stageW * 0.3, 18);
    window.setTimeout(() => {
      if (!this.destroyed) this.emitFirework(this.stageW * 0.72, 16);
    }, 340);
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
        lead.bubbleText = note.length > 18 ? `${note.slice(0, 17)}…` : note;
        lead.bubbleUntil = now + 3400;
        if (next === 'running_tool') {
          this.emitSparks(lead.x, lead.y - 18, 4, this.activeToolKind === 'code' ? 'code' : 'spark');
        }
      }
      if (this.actors.length >= 2 && prev !== next && Math.random() < 0.65) {
        const partner = this.actors[1];
        const pair = WORK_DUO_LINES[Math.floor(Math.random() * WORK_DUO_LINES.length)];
        partner.bubbleText = pair[1];
        partner.bubbleUntil = now + 2600;
        this.launchJump(partner, -82, false);
      }
      this.wake();
      return;
    }

    if (next === 'celebrate' && prev !== 'celebrate') {
      this.lastInteractAt = now;
      this.actors.forEach((a, idx) => {
        a.bubbleText = idx === 0 ? note || '大功告成 ✦' : idx === 1 ? '太棒啦！击掌 🙌' : '完美收官 ✦';
        a.bubbleUntil = now + 3200;
      });
      this.playGrandCelebration();
      if (this.actors.length >= 2) {
        this.triggerSocialInteraction('boop');
      }
      this.wake();
    } else if ((next === 'low_quota' || next === 'high_ctx') && (prev !== next || note !== prevNote)) {
      const lead = this.actors[0];
      if (lead) {
        lead.bubbleText = note || (next === 'high_ctx' ? '🧪 建议压缩' : '⚡ 额度偏低');
        lead.bubbleUntil = now + 4500;
        this.launchJump(lead, -85, false);
      }
      this.wake();
    } else if (next === 'error' && prev !== 'error') {
      const lead = this.actors[0];
      if (lead) {
        lead.bubbleText = note || '出错啦，一起排查';
        lead.bubbleUntil = now + 4000;
        if (!this.reducedMotion) lead.shakeUntil = now + 620;
        this.emitSparks(lead.x, lead.y - 22, 4, 'sweat');
      }
      if (this.actors[1]) {
        this.actors[1].bubbleText = '别急，稳住！';
        this.actors[1].bubbleUntil = now + 3200;
      }
      this.wake();
    }
  }

  /** 接收来自 Sidecar 最低成本模型的回复，更新聊汇窗并在宠物头顶冒泡展示 */
  public receiveAssistantReply(payload: {
    requestId?: string;
    reply: string;
    partnerReply?: string;
    modelUsed?: string;
  }): void {
    if (payload.requestId && this.pendingReqId && payload.requestId !== this.pendingReqId) return;
    this.chatLoading = false;
    this.pendingReqId = '';
    const now = Date.now();
    this.lastInteractAt = now;

    if (payload.reply) {
      this.chatHistory.push({ role: 'pet', text: payload.reply, meta: payload.modelUsed });
      const lead = this.actors[0];
      if (lead) {
        this.launchJump(lead, -110, false);
        lead.happyUntil = now + 3000;
        lead.bubbleText = payload.reply.length > 18 ? `${payload.reply.slice(0, 17)}…` : payload.reply;
        lead.bubbleUntil = now + 4800;
        this.emitSparks(lead.x, lead.y - 22, 6, 'star');
      }
    }
    if (payload.partnerReply && this.actors[1]) {
      this.chatHistory.push({ role: 'partner', text: payload.partnerReply });
      const partner = this.actors[1];
      window.setTimeout(() => {
        if (this.destroyed) return;
        this.launchJump(partner, -95, false);
        partner.happyUntil = Date.now() + 2600;
        partner.bubbleText = payload.partnerReply!.length > 16 ? `${payload.partnerReply!.slice(0, 15)}…` : payload.partnerReply!;
        partner.bubbleUntil = Date.now() + 4200;
        this.emitSparks(partner.x, partner.y - 20, 4, 'heart');
        this.wake();
      }, 420);
    }
    if (this.chatHistory.length > 14) {
      this.chatHistory = this.chatHistory.slice(-14);
    }
    this.renderChatPopup();
    this.wake();
  }

  /** 手动或定时触发单宠 / 多宠互动剧本（共 8 种演出） */
  public triggerSocialInteraction(kind?: SocialScript['kind']): void {
    const now = Date.now();
    const soloChoices: SocialScript['kind'][] = ['wave_jump', 'sing', 'stretch', 'firework_show'];
    const multiChoices: SocialScript['kind'][] = [
      'boop',
      'toss',
      'chase',
      'cheer_duo',
      'wave_jump',
      'sing',
      'stretch',
      'firework_show'
    ];
    const pool = this.actors.length < 2 ? soloChoices : multiChoices;
    const chosen: SocialScript['kind'] =
      kind && (this.actors.length >= 2 || soloChoices.includes(kind))
        ? kind
        : pool[Math.floor(Math.random() * pool.length)];

    this.social = {
      kind: chosen,
      untilMs: now + (chosen === 'toss' || chosen === 'sing' ? 4200 : 3400),
      phase: 0,
      spoken: false
    };
    this.nextSocialAt = now + 7500 + Math.random() * 5500;

    if (chosen === 'toss' && this.actors.length >= 2) {
      const from = this.actors[0];
      const to = this.actors[1];
      const dx = to.x - from.x;
      this.orb = {
        x: from.x,
        y: from.y - 20,
        vx: dx / 0.72,
        vy: -135,
        targetActorIdx: 1,
        bouncesLeft: this.actors.length >= 3 ? 4 : 3,
        color: '#38bdf8',
        trail: []
      };
      from.dir = dx >= 0 ? 1 : -1;
      to.dir = dx >= 0 ? -1 : 1;
      from.bubbleText = '接住光球！';
      from.bubbleUntil = now + 1900;
    } else if (chosen === 'cheer_duo' && this.actors.length >= 2) {
      const pair = WORK_DUO_LINES[Math.floor(Math.random() * WORK_DUO_LINES.length)];
      this.actors[0].bubbleText = pair[0];
      this.actors[0].bubbleUntil = now + 2200;
      this.launchJump(this.actors[0], -105, false);
      window.setTimeout(() => {
        if (this.destroyed || this.actors.length < 2) return;
        this.actors[1].bubbleText = pair[1];
        this.actors[1].bubbleUntil = Date.now() + 2400;
        this.launchJump(this.actors[1], -115, false);
        this.emitSparks(this.actors[1].x, this.actors[1].y - 20, 5, 'heart');
        if (this.actors[2]) {
          this.launchJump(this.actors[2], -105, false);
          this.actors[2].bubbleText = '三宠助威 ✦';
          this.actors[2].bubbleUntil = Date.now() + 2200;
          this.emitSparks(this.actors[2].x, this.actors[2].y - 20, 4, 'star');
        }
      }, 420);
    } else if (chosen === 'wave_jump') {
      const labels = ['一二跳 ✦', '跟着起飞!', '完美落地 ♪'];
      this.actors.forEach((a, idx) => {
        window.setTimeout(() => {
          if (this.destroyed || a.dragging) return;
          this.launchJump(a, -142, !this.reducedMotion);
          a.happyUntil = Date.now() + 2400;
          a.bubbleText = labels[idx % labels.length];
          a.bubbleUntil = Date.now() + 1900;
          this.emitRing(a.x, GROUND_Y - 2, idx === 0 ? '#38bdf8' : idx === 1 ? '#a78bfa' : '#34d399', 24);
          this.emitSparks(a.x, a.y - 20, 5, 'note');
        }, idx * 150);
      });
    } else if (chosen === 'sing') {
      const lyrics = ['♪ 写代码真快乐~', '♬ 零 Bug 协奏曲', '♪ 节奏超稳哒'];
      this.actors.forEach((a, idx) => {
        a.happyUntil = now + 3600;
        window.setTimeout(() => {
          if (this.destroyed) return;
          a.bubbleText = lyrics[idx % lyrics.length];
          a.bubbleUntil = Date.now() + 2300;
          this.emitSparks(a.x, a.y - 24, 4, 'note');
        }, idx * 360);
      });
    } else if (chosen === 'stretch') {
      for (const a of this.actors) {
        if (a.dragging) continue;
        a.scaleX = 0.84;
        a.scaleY = 1.2;
        a.happyUntil = now + 2200;
        this.emitSparks(a.x, a.y - 20, 4, 'bubble');
      }
      if (this.actors[0]) {
        this.actors[0].bubbleText = '伸个大懒腰~ ✦';
        this.actors[0].bubbleUntil = now + 2200;
      }
    } else if (chosen === 'firework_show') {
      this.actors.forEach((a, idx) => {
        this.launchJump(a, -125 - idx * 8, false);
        a.happyUntil = now + 3200;
      });
      if (this.actors[0]) {
        this.actors[0].bubbleText = '看星火绽放 ✦';
        this.actors[0].bubbleUntil = now + 2400;
      }
      this.emitFirework(this.stageW * 0.28, 18);
      window.setTimeout(() => {
        if (!this.destroyed) this.emitFirework(this.stageW * 0.56, 14);
      }, 260);
      window.setTimeout(() => {
        if (!this.destroyed) this.emitFirework(this.stageW * 0.78, 20);
      }, 540);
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

  public updateOptions(next: Partial<MascotOptions>): void {
    const prevKey = this.activeRoster.join(',');
    this.opts = { ...this.opts, ...next };
    if (typeof next.model === 'string') {
      this.activeModel = next.model.trim() || 'auto';
    }
    if (next.effort) {
      this.activeEffort = next.effort;
    }
    const nextRoster = resolveStageRoster(this.opts);
    if (nextRoster.join(',') !== prevKey) {
      this.initActors();
    }
    if (this.chatHost && (next.model !== undefined || next.effort !== undefined || next.isDark !== undefined)) {
      this.renderChatPopup();
    }
    if (!this.isAnimationAllowed()) {
      this.stop();
      this.render();
    } else {
      this.wake();
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.stop();
    this.exitPassThrough();
    this.clearStackObservers();
    this.closeChatPopup();
    this.closeMiniMenu();
    this.reducedMotionMql?.removeEventListener?.('change', this.onReducedMotionChange);
    this.reducedMotionMql = null;
    document.removeEventListener('visibilitychange', this.onVisibility);
    document.removeEventListener('pointerdown', this.onGlobalPointerDown, true);
    this.chatBtn?.removeEventListener('pointerenter', this.onChatFabPointerProbe);
    this.chatBtn?.removeEventListener('pointermove', this.onChatFabPointerProbe);
    this.hitEls.clear();
    this.hitTransformCache.clear();
    this.host?.remove();
    this.host = null;
    this.shadow = null;
    this.canvas = null;
    this.ctx = null;
    this.hitLayer = null;
    this.chatBtn = null;
  }

  private readonly onGlobalPointerDown = (ev: PointerEvent) => {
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
          const purrs = ['呼噜噜~ ♥', '好舒服呀~', '再摸摸头 ♥', '满血治愈 ✦'];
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
      if (now - this.lastClickAt < 320) {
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
        actor.bubbleText = '起飞啦~ ✦';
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
      actor.bubbleText = '哼！顺毛或投喂哄我';
      actor.bubbleUntil = now + 3200;
      if (other) {
        other.dir = actor.x >= other.x ? 1 : -1;
        other.bubbleText = '别气啦摸摸头~';
        other.bubbleUntil = now + 2600;
      }
    } else if (isComboFlip) {
      actor.happyUntil = now + 2600;
      actor.bubbleText = '看我后空翻 ✦';
      actor.bubbleUntil = now + 2000;
      this.emitSparks(actor.x, actor.y - 22, 7, 'note');
      this.emitBadge(actor.x, actor.y - 34, `${actor.comboCount}x ✦`, '#f472b6');
    } else {
      actor.happyUntil = now + 2000;
      const lines = ['在呢 ✦', '灵感满满!', '摸摸我或双击快聊~'];
      actor.bubbleText = lines[(actor.pokeCount - 1) % lines.length];
      actor.bubbleUntil = now + 1900;
      this.emitSparks(actor.x, actor.y - 22, 5, 'star');
      if (other && Math.random() < 0.7) {
        other.dir = actor.x >= other.x ? 1 : -1;
        this.launchJump(other, -85, false);
        other.bubbleText = '我也在哦 ✦';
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
    const dark = this.opts.isDark;
    const host = document.createElement('div');
    host.dataset.agyPrismMascot = '1';
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483615;';
    const sh = host.attachShadow({ mode: 'open' });
    const left = clamp(clientX, 10, window.innerWidth - 238);
    const top = clamp(clientY - 306, 10, window.innerHeight - 314);
    const nextDockLabel = this.dockSide === 'right' ? '左侧' : '右侧';
    const playLabel =
      this.actors.length >= 3
        ? '三宠接力 / 抛光球'
        : this.actors.length === 2
          ? '双宠贴贴 / 抛光球'
          : '原地开心转圈';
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
      <div class="m" role="menu" aria-label="宠物互动快捷菜单">
        <button type="button" role="menuitem" data-a="feed"><span class="mi-l"><span class="mi-ic ic-feed">${renderMascotUiIcon('feed', 'menu', 14)}</span><span>投喂星糖 / 咖啡</span></span><span class="mi-tag">消气</span></button>
        <button type="button" role="menuitem" data-a="play"><span class="mi-l"><span class="mi-ic ic-play">${renderMascotUiIcon('play', 'menu', 14)}</span><span>${playLabel}</span></span><span class="mi-tag">互动</span></button>
        <button type="button" role="menuitem" data-a="talent"><span class="mi-l"><span class="mi-ic ic-talent">${renderMascotUiIcon('talent', 'menu', 14)}</span><span>才艺表演 / 放星火</span></span><span class="mi-tag">特效</span></button>
        <button type="button" role="menuitem" data-a="dock"><span class="mi-l"><span class="mi-ic">${renderMascotUiIcon('dock', 'menu', 14)}</span><span>移到输入框${nextDockLabel}</span></span><span class="mi-tag">避让</span></button>
        <button type="button" role="menuitem" data-a="pause"><span class="mi-l"><span class="mi-ic">${renderMascotUiIcon(this.userPaused ? 'resume' : 'pause', 'menu', 14)}</span><span>${this.userPaused ? '恢复宠物动效' : '暂停宠物动效'}</span></span><span class="mi-tag">${this.userPaused ? '静止' : '运行'}</span></button>
        <hr />
        <button type="button" role="menuitem" data-a="summary"><span class="mi-l"><span class="mi-ic ic-summary">${renderMascotUiIcon('summary', 'menu', 14)}</span><span>总结当前会话进度</span></span><span class="mi-tag">Flash</span></button>
        <button type="button" role="menuitem" data-a="today"><span class="mi-l"><span class="mi-ic ic-usage">${renderMascotUiIcon('usage', 'menu', 14)}</span><span>今日用量与额度快报</span></span><span class="mi-tag">Flash</span></button>
        <button type="button" role="menuitem" data-a="chat"><span class="mi-l"><span class="mi-ic ic-chat">${renderMascotUiIcon('chat', 'menu', 14)}</span><span>打开宠物小聊窗口…</span></span><span class="mi-tag">问答</span></button>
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
        target.bubbleText = Math.random() > 0.5 ? '☕ 真香~' : '满血复活 ✦';
        target.bubbleUntil = now + 2600;
        const others = this.actors.filter((a) => a.id !== target.id);
        others.forEach((other, idx) => {
          other.bubbleText = idx === 0 ? '分我一颗~ ♥' : '能量拉满 ✦';
          other.bubbleUntil = now + 2400;
        });
        this.wake();
      } else if (act === 'play') {
        this.triggerSocialInteraction(this.actors.length >= 2 ? (Math.random() > 0.45 ? 'toss' : 'boop') : 'wave_jump');
      } else if (act === 'talent') {
        const shows: SocialScript['kind'][] = ['firework_show', 'wave_jump', 'sing'];
        this.triggerSocialInteraction(shows[Math.floor(Math.random() * shows.length)]);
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
    if (this.chatLoading) return;
    const reqId = `mreq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.pendingReqId = reqId;
    this.chatLoading = true;
    this.lastInteractAt = Date.now();

    const userLabel =
      kind === 'session_summary'
        ? '帮我总结一下当前会话进度'
        : kind === 'today_brief'
          ? '播报一下今天的用量与额度'
          : kind === 'cheer'
            ? '给我打打气聊两句'
            : question || '';
    if (userLabel) {
      this.chatHistory.push({ role: 'user', text: userLabel });
    }
    const lead = this.actors[0];
    if (lead) {
      lead.bubbleText = '思考回答中…';
      lead.bubbleUntil = Date.now() + 8000;
      lead.vy = -80;
    }
    this.renderChatPopup();
    this.wake();

    if (this.opts.onAskAssistant) {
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
    } else {
      window.setTimeout(() => {
        this.receiveAssistantReply({
          requestId: reqId,
          reply: '宠物助理通道未连接，打开增强模式后即可使用最低成本模型汇总问答 ✦',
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
      isAutoModel ? 'gemini-3.8-flash' : this.activeModel,
      this.activeEffort
    );
    const effortTag =
      resolvedModel.effectiveEffort === 'xhigh'
        ? 'XHigh'
        : resolvedModel.effectiveEffort[0].toUpperCase() + resolvedModel.effectiveEffort.slice(1);
    const modelDisplay = resolvedModel.preset ? resolvedModel.preset.label : resolvedModel.cliModel;
    const subLabel = isAutoModel
      ? `当前模型：${modelDisplay} · ${effortTag}（自动优选）`
      : `当前模型：${modelDisplay} · ${effortTag}`;

    const msgsHtml =
      this.chatHistory.length > 0
        ? this.chatHistory
            .slice(-6)
            .map((m) => {
              const cls = m.role === 'user' ? 'msg-u' : m.role === 'partner' ? 'msg-p2' : 'msg-p';
              const tag = m.role === 'user' ? '你' : m.role === 'partner' ? '伙伴' : '主宠';
              return `<div class="msg ${cls}"><span class="tag">${tag}</span><span class="txt">${escHtml(m.text)}</span>${m.meta ? `<div class="meta">${escHtml(m.meta)}</div>` : ''}</div>`;
            })
            .join('')
        : `<div class="empty">点上方快捷卡片，或直接和我聊两句 ✦</div>`;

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
        .msg { padding:6px 8.5px; border-radius:9px; font-size:11.5px; word-break:break-word; }
        .msg-u { align-self:flex-end; background:${dark ? 'rgba(139,92,246,0.22)' : 'rgba(99,102,241,0.12)'}; max-width:86%; }
        .msg-p { align-self:flex-start; background:${dark ? 'rgba(255,255,255,0.06)' : '#f1f5f9'}; max-width:92%; }
        .msg-p2 { align-self:flex-start; background:${dark ? 'rgba(45,212,191,0.12)' : 'rgba(20,184,166,0.10)'}; max-width:88%; }
        .tag { font-size:9.5px; font-weight:700; opacity:0.7; margin-right:5px; }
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
              <div class="title">宠物伴侣快聊</div>
              <div class="sub" title="${escHtml(subLabel)}">${escHtml(subLabel)}</div>
            </div>
          </div>
          <button type="button" class="x" aria-label="关闭">×</button>
        </div>
        <div class="chips">
          <button type="button" class="chip" data-k="session_summary" ${this.chatLoading ? 'disabled' : ''}>${renderMascotUiIcon('summary', 'chip', 15)}<span>总结当前进度</span></button>
          <button type="button" class="chip" data-k="today_brief" ${this.chatLoading ? 'disabled' : ''}>${renderMascotUiIcon('usage', 'chip', 15)}<span>今日用量快报</span></button>
          <button type="button" class="chip" data-k="cheer" ${this.chatLoading ? 'disabled' : ''}>${renderMascotUiIcon('cheer', 'chip', 15)}<span>打气互动</span></button>
        </div>
        <div class="msgs">
          ${msgsHtml}
          ${this.chatLoading ? `<div class="loading">✦ 宠物正在调用 ${escHtml(modelDisplay)} 整理中…</div>` : ''}
        </div>
        <div class="form">
          <input class="inp" type="text" placeholder="问宠物进度、用量或随便聊一句…" ${this.chatLoading ? 'disabled' : ''} />
          <button type="button" class="send" ${this.chatLoading ? 'disabled' : ''}>发送</button>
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
      if (e.key === 'Enter') {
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
    for (let i = 0; i < actualCount; i++) {
      if (this.sparks.length >= 56) break;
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
        this.triggerSocialInteraction(working ? 'cheer_duo' : undefined);
      } else if (!working) {
        this.triggerSocialInteraction();
      } else {
        this.nextSocialAt = now + 9000;
      }
    }
    if (this.social && now >= this.social.untilMs) {
      this.social = null;
    }

    // 执行多宠 / 单宠社交脚本运动
    if (this.social) {
      this.social.phase += dt;
      if (this.social.kind === 'sing') {
        for (const a of this.actors) {
          if (a.dragging) continue;
          a.vx *= Math.pow(0.08, dt);
          a.tilt = Math.sin(this.social.phase * 4.2 + a.id) * (this.reducedMotion ? 0.04 : 0.14);
          if (Math.random() < dt * 1.4) {
            this.emitSparks(a.x, a.y - 24, 1, 'note');
          }
        }
      } else if (this.actors.length >= 2 && !this.actors[0].dragging && !this.actors[1].dragging) {
        const [a0, a1, a2] = this.actors;
        if (this.social.kind === 'boop') {
          const midX = (a0.x + a1.x) * 0.5;
          const dx = a1.x - a0.x;
          const dist = Math.abs(dx);
          if (dist > 30) {
            const sign = dx >= 0 ? 1 : -1;
            a0.vx = sign * 48;
            a1.vx = -sign * 48;
            a0.dir = sign;
            a1.dir = -sign as 1 | -1;
          } else {
            a0.vx = 0;
            a1.vx = 0;
            if (!this.social.spoken) {
              this.social.spoken = true;
              this.launchJump(a0, -115, false);
              this.launchJump(a1, -115, false);
              a0.happyUntil = now + 2600;
              a1.happyUntil = now + 2600;
              const pair = DUO_BANTER_PAIRS[Math.floor(Math.random() * DUO_BANTER_PAIRS.length)];
              a0.bubbleText = pair[0];
              a0.bubbleUntil = now + 2200;
              window.setTimeout(() => {
                if (!this.destroyed && this.actors[1]) {
                  this.actors[1].bubbleText = pair[1];
                  this.actors[1].bubbleUntil = Date.now() + 2300;
                }
              }, 340);
              if (a2 && !a2.dragging) {
                this.launchJump(a2, -110, false);
                a2.dir = midX >= a2.x ? 1 : -1;
                a2.happyUntil = now + 2600;
                a2.bubbleText = '带上我~ ♥';
                a2.bubbleUntil = now + 2100;
              }
              this.emitRing(midX, GROUND_Y - 12, '#f472b6', 28);
              this.emitSparks(midX, GROUND_Y - 24, 8, 'heart');
            }
          }
        } else if (this.social.kind === 'chase') {
          const chaseDir = Math.sin(this.social.phase * 1.4) >= 0 ? 1 : -1;
          a0.vx = chaseDir * 56;
          a0.dir = chaseDir;
          const followDir = a0.x >= a1.x ? 1 : -1;
          a1.vx = followDir * 50;
          a1.dir = followDir;
          if (a2 && !a2.dragging) {
            const follow2Dir = a1.x >= a2.x ? 1 : -1;
            a2.vx = follow2Dir * 46;
            a2.dir = follow2Dir;
          }
          if (Math.random() < dt * 2.5) {
            this.emitSparks(a0.x - chaseDir * 8, GROUND_Y - 4, 1, 'star');
          }
        }
      }
    }

    // 更新抛接光学能量球物理（支持 2~3 宠接力传球）
    if (this.orb && this.actors.length >= 2) {
      const o = this.orb;
      o.trail.push({ x: o.x, y: o.y });
      if (o.trail.length > 10) o.trail.shift();
      o.vy += 380 * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      const catcher = this.actors[o.targetActorIdx];
      if (catcher && Math.hypot(o.x - catcher.x, o.y - (catcher.y - 16)) <= 22) {
        this.launchJump(catcher, -105, false);
        catcher.happyUntil = now + 1800;
        this.emitRing(o.x, o.y, o.color, 20);
        this.emitSparks(o.x, o.y, 6, 'star');
        if (o.bouncesLeft > 0) {
          const nextIdx = (o.targetActorIdx + 1) % this.actors.length;
          const nextTarget = this.actors[nextIdx];
          const dx = nextTarget.x - catcher.x;
          const orbColors = ['#38bdf8', '#a78bfa', '#34d399', '#f472b6'];
          o.vx = dx / 0.72;
          o.vy = -135;
          o.targetActorIdx = nextIdx;
          o.bouncesLeft--;
          o.color = orbColors[nextIdx % orbColors.length];
          catcher.dir = dx >= 0 ? 1 : -1;
          catcher.bubbleText = o.bouncesLeft === 0 ? '漂亮！✦' : '接招~';
          catcher.bubbleUntil = now + 1500;
        } else {
          this.orb = null;
        }
      } else if (o.y > GROUND_Y + 6 || o.x < 4 || o.x > this.stageW - 4) {
        this.orb = null;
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
      if (this.social?.kind !== 'sing') {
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

      // 重力与弹性落地挤压形变
      if (a.y < GROUND_Y || a.vy < 0) {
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
        this.social.kind === 'cheer_duo' ||
        this.social.kind === 'wave_jump' ||
        this.social.kind === 'stretch' ||
        this.social.kind === 'firework_show';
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

    // 多宠轻量刚体防重叠（支持 2~3 只两两配对推开）
    if (this.actors.length >= 2) {
      const minGap = this.social?.kind === 'boop' ? 28 : 38;
      for (let i = 0; i < this.actors.length; i++) {
        for (let j = i + 1; j < this.actors.length; j++) {
          const a = this.actors[i];
          const b = this.actors[j];
          if (a.dragging || b.dragging) continue;
          const dx = b.x - a.x;
          if (Math.abs(dx) < minGap) {
            const sign = dx === 0 ? (i % 2 === 0 ? 1 : -1) : dx > 0 ? 1 : -1;
            const push = (minGap - Math.abs(dx)) * 0.5 * sign;
            a.x = clamp(a.x - push, 24, this.stageW - 30);
            b.x = clamp(b.x + push, 24, this.stageW - 30);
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

    for (const a of this.actors) {
      this.drawActor(ctx, a, now, sleeping);
    }
    this.renderBubbles(ctx, now);
    this.syncHitBoxes();

    // 绘制双宠/三宠抛接的光学能量球及流光尾迹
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
    } else {
      this.drawCrystalSlime(ctx, a, blink, isSulking, isHappy);
    }

    ctx.restore();
  }

  /** 统一绘制全部宠物的状态气泡，并对多宠并发气泡做水平错位防重叠 */
  private renderBubbles(ctx: CanvasRenderingContext2D, now: number): void {
    const placed: Array<{ left: number; right: number; top: number; bottom: number }> = [];
    const speaking = this.actors.filter((a) => a.bubbleText && now < a.bubbleUntil).sort((a, b) => a.x - b.x);
    if (speaking.length === 0) return;

    ctx.save();
    ctx.font = '600 9.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    for (const a of speaking) {
      const tw = ctx.measureText(a.bubbleText).width;
      const bw = Math.min(this.stageW - 10, tw + 12);
      const bh = 17;
      let bx = clamp(a.x - bw / 2, 4, this.stageW - bw - 4);
      let by = Math.max(2, a.y - 49);

      for (const prev of placed) {
        const horizOverlap = bx < prev.right + 4 && bx + bw > prev.left - 4;
        const vertOverlap = by < prev.bottom + 2 && by + bh > prev.top - 2;
        if (horizOverlap && vertOverlap) {
          const shiftedX = clamp(prev.right + 4, 4, this.stageW - bw - 4);
          if (shiftedX >= prev.right + 2) {
            bx = shiftedX;
          } else {
            by = Math.max(1, prev.top - bh - 2);
          }
        }
      }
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
}
