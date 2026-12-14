// 净室紧凑版 118 格标准元素周期表模型与思考等级选择器（Model Lab）
// 特性：
// 1. 紧凑单面板 548px 精致体量，去除冗余外框条，自适应浅/深双主题
// 2. 实时同步宿主全部真实 modelOptions，将每个模型家族精准映射到对应化学元素（含 Orchestrator 组合反应）
// 3. 支持通过选择模型元素 + 思考催化剂元素（或 Heat 4 档按钮）切换真实模型与思考等级，实时预览精确目标模型全称
// 4. 支持双击核心模型元素极速切换，并保留格点涟漪、抛物线液滴、星屑与不稳定过载炸炉彩蛋

import {
  ALKALI_SYMBOLS,
  ALL_ELEMENTS,
  EXTRA_MODEL_FALLBACK_SYMBOLS,
  FEATURED_BY_SYMBOL,
  FEATURED_MODEL_ELEMENTS,
  FEATURED_SYMBOL_SET,
  HALOGEN_SYMBOLS,
  HEAT_SPECS,
  THINKING_CATALYST_MAP,
  getCatalystLabel,
  getElementDisplayName,
  getElementFamilyLabel,
  getElementIntro,
  getFeaturedModelDisplayName,
  getHeatSpecDesc,
  type ElementInfo,
  type HeatLevel
} from '../shared/elements-catalog.js';
import { normalizePluginLocale, pickLocaleText } from '../i18n/locale-utils.js';
import type { ModelQuotaItem } from '../shared/types.js';
import { ErlenmeyerFlaskController } from './flask-vial.js';

export type { HeatLevel };

export interface HostModelChoice {
  label: string;
  modelId?: string;
  tagTitle?: string;
  remainingPercent?: number | null;
  remainingAmount?: number | null;
  amountUnit?: string;
  quotaState?: ModelQuotaItem['state'];
}

interface ModelFamilyBinding {
  symbol: string;
  familyLabel: string;
  tone: 'mint' | 'violet' | 'coral' | 'amber' | 'sky';
  color: string;
  accent: string;
  variants: Array<{
    choice: HostModelChoice;
    heat: HeatLevel | null;
    subVariant?: string;
  }>;
  supportedHeats: HeatLevel[];
}

interface StabilityAnalysis {
  unstable: boolean;
  level: 'calm' | 'volatile' | 'critical';
  reason: string;
}

interface BrewOutcome {
  symbol: string;
  name: string;
  modelId?: string;
  appliedHeat: HeatLevel;
  tone: 'mint' | 'violet' | 'coral' | 'amber' | 'sky';
  color: string;
  accent: string;
  remainingPercent?: number | null;
  explosive?: boolean;
  explodeReason?: string;
}

const HEAT_ORDER: HeatLevel[] = ['low', 'medium', 'high', 'xhigh'];
const MAX_RECIPE_SLOTS = 6;

const NON_SUBVARIANT_PAREN_RE = /^(?:low|medium|med|high|xhigh|new|preview|beta|fast|thinking|default|legacy|experimental)$/i;

/** 解析 Orchestrator 编排器子变体（优先识别已知子变体关键字，忽略思考档位/状态括号，裸 gemini-pro-orchestrator 归属 carbon） */
export function resolveOrchestratorSubVariant(choice: Pick<HostModelChoice, 'label' | 'modelId'>): string | undefined {
  const joined = `${choice.modelId || ''} ${choice.label}`.toLowerCase();
  if (/\bneon\b|orchestrator[-_]?neon/i.test(joined)) return 'neon';
  if (/\bargon\b|orchestrator[-_]?argon/i.test(joined)) return 'argon';
  if (/\bcarbon\b|orchestrator[-_]?carbon/i.test(joined)) return 'carbon';
  if (/\bhydrogen\b|orchestrator[-_]?hydrogen/i.test(joined)) return 'hydrogen';
  const parenMatches = choice.label.matchAll(/\(([^)]+)\)/g);
  for (const m of parenMatches) {
    const token = m[1]?.trim().toLowerCase();
    if (token && !NON_SUBVARIANT_PAREN_RE.test(token)) return token;
  }
  if (/^gemini-pro-orchestrator(?:-(?:low|medium|high|xhigh))?$/i.test((choice.modelId || '').trim())) return 'carbon';
  return undefined;
}

interface CodexStarSpec {
  left: string;
  top: string;
  size: number;
  delay: string;
  dur: string;
  dx: number;
  dy: number;
  bright?: boolean;
}

/** Codex Ultra 风格持续星云粒子坐标与相位表（16 颗星河漂流微粒，速度随 --star-speed 随等级递进加快） */
const CODEX_STAR_SPECS: readonly CodexStarSpec[] = [
  { left: '6%', top: '32%', size: 1.5, delay: '-0.2s', dur: '2.4s', dx: 12, dy: -1.4 },
  { left: '12%', top: '66%', size: 2.2, delay: '-1.1s', dur: '2.9s', dx: 15, dy: 1.4, bright: true },
  { left: '18%', top: '42%', size: 1.3, delay: '-0.6s', dur: '2.1s', dx: 11, dy: -1.1 },
  { left: '24%', top: '60%', size: 1.8, delay: '-1.6s', dur: '2.6s', dx: 16, dy: 1.3 },
  { left: '30%', top: '34%', size: 2.3, delay: '-0.4s', dur: '3.1s', dx: 14, dy: -1.5, bright: true },
  { left: '37%', top: '66%', size: 1.5, delay: '-1.3s', dur: '2.2s', dx: 13, dy: 1.2 },
  { left: '43%', top: '46%', size: 1.9, delay: '-0.9s', dur: '2.7s', dx: 15, dy: -1.3 },
  { left: '49%', top: '56%', size: 1.5, delay: '-1.8s', dur: '2.3s', dx: 16, dy: 1.4 },
  { left: '56%', top: '36%', size: 2.3, delay: '-0.5s', dur: '3.0s', dx: 15, dy: -1.4, bright: true },
  { left: '62%', top: '64%', size: 1.6, delay: '-1.4s', dur: '2.5s', dx: 13, dy: 1.2 },
  { left: '68%', top: '42%', size: 2.0, delay: '-0.3s', dur: '2.8s', dx: 14, dy: -1.3 },
  { left: '74%', top: '58%', size: 1.4, delay: '-1.2s', dur: '2.2s', dx: 12, dy: 1.1 },
  { left: '80%', top: '38%', size: 2.4, delay: '-0.8s', dur: '3.1s', dx: 13, dy: -1.4, bright: true },
  { left: '86%', top: '62%', size: 1.6, delay: '-1.5s', dur: '2.5s', dx: 11, dy: 1.2 },
  { left: '91%', top: '46%', size: 1.5, delay: '-0.7s', dur: '2.3s', dx: 10, dy: -1.0 },
  { left: '95%', top: '54%', size: 2.0, delay: '-1.9s', dur: '2.7s', dx: 9, dy: 1.0, bright: true }
];

const HEAT_CODEX_META: Record<HeatLevel, { title: string; short: string; badge: string; badgeTw: string; badgeEn: string }> = {
  low: { title: 'Low', short: 'Low', badge: '极速低延迟', badgeTw: '極速低延遲', badgeEn: 'Fast & light' },
  medium: { title: 'Medium', short: 'Med', badge: '均衡日常', badgeTw: '均衡日常', badgeEn: 'Balanced' },
  high: { title: 'High', short: 'High', badge: '深度推理', badgeTw: '深度推理', badgeEn: 'Deep reasoning' },
  xhigh: { title: 'Extra High', short: 'XHigh', badge: '极限星云', badgeTw: '極限星雲', badgeEn: 'Max reasoning' }
};

function heatCodexBadge(level: HeatLevel, locale?: string): string {
  const m = HEAT_CODEX_META[level];
  const norm = normalizePluginLocale(locale);
  return norm === 'en' ? m.badgeEn : norm === 'zh-TW' ? m.badgeTw : m.badge;
}

/** 标准 Gemini 标志内凹四芒星几何路径（viewBox 0 0 28 28，四对称四分之一圆弧） */
export const GEMINI_FOUR_POINT_STAR_PATH =
  'M14 0C14 7.732 20.268 14 28 14C20.268 14 14 20.268 14 28C14 20.268 7.732 14 0 14C7.732 14 14 7.732 14 0Z';

const GEMINI_STAR_CORE_PATH =
  'M14 5.8C14 10.33 17.67 14 22.2 14C17.67 14 14 17.67 14 22.2C14 17.67 10.33 14 5.8 14C10.33 14 14 10.33 14 5.8Z';

/**
 * 渲染零 url(#id) 依赖的 8 切面立体紫水晶 Gemini 标志四芒星 SVG：
 * 主色调为宝石紫，按左上 45° 顶光划分亮紫/星云紫/深紫水晶 8 个棱锥晶面 + 十字脊线高光，立体感强且在任何 Shadow DOM 下 100% 锐利显色。
 */
export function renderGeminiStarSvg(className = 'mlab-gemini-star', _gradId?: string): string {
  return [
    `<svg class="${className}" viewBox="0 0 28 28" aria-hidden="true" focusable="false">`,
    // 外层深紫水晶轮廓底座（奠定清晰轮廓与立体背光边）
    `<path d="${GEMINI_FOUR_POINT_STAR_PATH}" fill="#5B21B6"/>`,
    // 8 个 3D 宝石切面：左上受光最亮（浅薰衣草紫），右下背光最深（暗紫晶），自然形成立起的中轴棱脊
    `<path d="M14 0C14 7.732 7.732 14 0 14L14 14Z" fill="#DDD6FE"/>`,
    `<path d="M14 0C14 7.732 20.268 14 28 14L14 14Z" fill="#A855F7"/>`,
    `<path d="M0 14C7.732 14 14 20.268 14 28L14 14Z" fill="#9333EA"/>`,
    `<path d="M28 14C20.268 14 14 20.268 14 28L14 14Z" fill="#581C87"/>`,
    // 上下左右 4 条二次细切棱面（增强钻石般多面体折光与体积感）
    `<path d="M14 0L16.8 11.2L14 14L11.2 11.2Z" fill="#F3E8FF" fill-opacity="0.72"/>`,
    `<path d="M0 14L11.2 11.2L14 14L11.2 16.8Z" fill="#C4B5FD" fill-opacity="0.62"/>`,
    `<path d="M28 14L16.8 11.2L14 14L16.8 16.8Z" fill="#7E22CE" fill-opacity="0.72"/>`,
    `<path d="M14 28L16.8 16.8L14 14L11.2 16.8Z" fill="#4C1D95" fill-opacity="0.78"/>`,
    // 中心凸起星核高光 + 四向锐利晶脊反光
    `<path d="${GEMINI_STAR_CORE_PATH}" fill="#FAF5FF" fill-opacity="0.66"/>`,
    `<path d="M14 1.6L14.65 13.35L26.4 14L14.65 14.65L14 26.4L13.35 14.65L1.6 14L13.35 13.35Z" fill="#FFFFFF" fill-opacity="0.58"/>`,
    `<path d="${GEMINI_FOUR_POINT_STAR_PATH}" fill="none" stroke="#EDE9FE" stroke-opacity="0.52" stroke-width="0.55"/>`,
    `</svg>`
  ].join('');
}

/** 渲染 3D 立体四芒星夹层厚晶壁 SVG（用于 preserve-3d 多层堆叠，使侧转 90° 时依然呈现厚实紫水晶立体边缘） */
export function renderGeminiStarDepthSvg(className = 'gfly-depth-svg', fill = '#6D28D9'): string {
  return [
    `<svg class="${className}" viewBox="0 0 28 28" aria-hidden="true" focusable="false">`,
    `<path d="${GEMINI_FOUR_POINT_STAR_PATH}" fill="${fill}" stroke="#C4B5FD" stroke-opacity="0.42" stroke-width="0.9"/>`,
    `</svg>`
  ].join('');
}

function detectHeatFromLabel(label: string): HeatLevel | null {
  if (/\bxhigh\b|extra\s*high|\bmax\b/i.test(label)) return 'xhigh';
  if (/(?<!extra\s)\bhigh\b/i.test(label)) return 'high';
  if (/\bmedium\b|\bmed\b/i.test(label)) return 'medium';
  if (/\blow\b|minimal/i.test(label)) return 'low';
  return null;
}

function stripEffortFromLabel(label: string): string {
  return label
    .replace(/\((?:extra\s*high|xhigh|high|medium|med|low|minimal|max)\)/gi, '')
    .replace(/\b(?:extra\s*high|xhigh|high|medium|low)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export class ModelLabWidget {
  private quotaModels: ModelQuotaItem[] = [];
  private hostChoices: HostModelChoice[] = [];
  private currentSelectedLabel = '';
  private bindingBySymbol = new Map<string, ModelFamilyBinding>();
  private slots: ElementInfo[] = [];
  private heat: HeatLevel = 'medium';
  private brewing = false;
  private activeBadgeSymbol = 'Ne';
  private activeModelTitle = 'Gemini 4 Neon';
  private flask: ErlenmeyerFlaskController | null = null;
  private vialAnimated = true;
  private autoCloseTimer: number | null = null;
  private switchRaf: number | null = null;
  private switchGuardTimer: number | null = null;
  private overloadTimer: number | null = null;
  private overloadSplashTimer: number | null = null;
  private starPulseTimer: number | null = null;
  private flaskRecvTimer: number | null = null;
  private spotlightRaf: number | null = null;
  private pendingPointerPos: { x: number; y: number } | null = null;
  private pendingCommitOutcome: BrewOutcome | null = null;
  private cellByCoord = new Map<string, HTMLButtonElement>();
  private cellBySymbol = new Map<string, HTMLButtonElement>();

  private readonly panelEl: HTMLElement;
  private readonly topProgressEl: HTMLElement;
  private readonly topProgressFillEl: HTMLElement;
  private readonly sparkleEl: HTMLElement;
  private readonly activePillEl: HTMLElement;
  private readonly activeSymEl: HTMLElement;
  private readonly activeNameEl: HTMLElement;
  private readonly stabilityPillEl: HTMLElement;
  private readonly tableWrapEl: HTMLElement;
  private readonly recessIdleEl: HTMLElement;
  private readonly recessTitleEl: HTMLElement;
  private readonly recessSubEl: HTMLElement;
  private readonly recessHeatChipEl: HTMLElement;
  private readonly bioCardEl: HTMLElement;
  private readonly switchHudEl: HTMLElement;
  private readonly slotsEl: HTMLElement;
  private readonly targetPreviewEl: HTMLElement;
  private readonly effortDeckEl: HTMLElement;
  private readonly effortSliderEl: HTMLElement;
  private readonly effortRangeEl: HTMLInputElement;
  private readonly effortNameBtnEl: HTMLButtonElement;
  private readonly brewBtnEl: HTMLButtonElement;
  private readonly toastEl: HTMLElement;
  private readonly flaskSlotEl: HTMLElement;

  private readonly actionLabel: string;
  private readonly locale: string;

  private t(cn: string, en: string): string {
    return pickLocaleText(this.locale, cn, en);
  }

  constructor(
    container: HTMLElement,
    private readonly callbacks?: {
      onModelPicked?: (
        modelLabel: string,
        heat: HeatLevel,
        symbol: string,
        modelId?: string
      ) => { ok?: boolean; appliedLabel?: string } | void;
      onClose?: () => void;
      actionLabel?: string;
      modeHint?: string;
      locale?: string;
    }
  ) {
    this.locale = callbacks?.locale || 'zh-CN';
    this.actionLabel = callbacks?.actionLabel || this.t('切换', 'Switch');
    const topTip = callbacks?.modeHint || this.t(
      '点发光格选模型 · 双击秒切 · 投金属/点档切思考',
      'Click glowing tiles for models · Double-click to switch · Catalysts or slider for effort'
    );
    const medSpec = HEAT_SPECS[1];
    container.innerHTML = `
      <div class="mlab-panel" data-heat="medium" data-stability="calm" data-fx-paused="false" data-tone="coral">
        <div class="mlab-ambient-glow" aria-hidden="true"></div>
        <div class="mlab-top-progress" aria-hidden="true">
          <div class="mlab-top-progress-fill"></div>
        </div>
        <div class="mlab-top-bar">
          <div class="mlab-top-left">
            <span class="mlab-sparkle" aria-hidden="true" title="${esc(this.t('Gemini 紫水晶星标', 'Gemini Amethyst Star'))}">
              ${renderGeminiStarSvg('mlab-gemini-star')}
              <span class="mlab-star-glint" aria-hidden="true"></span>
              <span class="mlab-star-landing-ring" aria-hidden="true"></span>
            </span>
            <span class="mlab-cur-pill tone-coral" title="${esc(this.t('当前生效模型', 'Active model'))}">
              <span class="mlab-cur-sym tone-coral">Ne</span>
              <span class="mlab-cur-name">Model Lab</span>
            </span>
            <span class="mlab-stability-pill is-calm">${this.t('稳定', 'Stable')}</span>
          </div>
          <div class="mlab-top-right">
            <span class="mlab-top-tip">${esc(topTip)}</span>
            ${callbacks?.onClose ? `<button type="button" class="mlab-close-btn" title="${esc(this.t('收起', 'Close'))}">×</button>` : ''}
          </div>
        </div>

        <div class="mlab-table-wrap">
          <div class="mlab-spotlight" aria-hidden="true"></div>
          <div class="mlab-grid mlab-main-grid">
            <div class="mlab-recess">
              <div class="mlab-recess-idle">
                <div class="mlab-recess-head">
                  <div class="mlab-recess-brand">Model Lab</div>
                  <span class="mlab-recess-heat-chip" data-heat="medium"><span class="mlab-heat-chip-k">${this.t('思考', 'Effort')}</span><span class="mlab-heat-chip-v">✦ Med · ${esc(heatCodexBadge('medium', this.locale))}</span></span>
                </div>
                <div class="mlab-recess-sub">${this.t('高亮元素绑定真实模型 · 催化剂或下方档位切思考等级', 'Glowing elements map to real models · Use catalysts or slider for thinking effort')}</div>
                <div class="mlab-recess-legend" aria-hidden="true">
                  <span class="mlab-legend-pill is-model"><i class="mlab-legend-box"></i>${this.t('核心模型', 'Models')}</span>
                  <span class="mlab-legend-pill is-current"><i class="mlab-legend-star">✦</i>${this.t('当前生效', 'Active')}</span>
                  <span class="mlab-legend-pill is-cat"><i class="mlab-legend-dot"></i>${this.t('思考催化剂', 'Catalysts')}</span>
                </div>
              </div>
              <div class="mlab-bio-card" hidden></div>
              <div class="mlab-switch-hud" hidden></div>
            </div>
          </div>
          <div class="mlab-grid mlab-f-grid"></div>
        </div>

        <div class="mlab-console">
          <div class="mlab-flask-slot" data-heat="medium">
            <div class="mlab-burner-ring" aria-hidden="true"></div>
            <div class="mlab-burner-glow" aria-hidden="true"></div>
            <div class="mlab-flask-mount"></div>
          </div>
          <div class="mlab-controls">
            <div class="mlab-slots-line">
              <div class="mlab-slots-row" aria-label="${esc(this.t('元素配方槽位', 'Element recipe slots'))}"></div>
              <div class="mlab-target-preview" title="${esc(this.t('点击右下角按钮立即应用该模型与思考等级', 'Click the button to apply this model and effort'))}"></div>
              <div class="mlab-utility-group">
                <button type="button" class="mlab-chaos-btn" title="${esc(this.t('随机投入 6 颗不稳定元素触发炸炉彩蛋', 'Drop 6 unstable elements for an overload easter egg'))}">${this.t('乱配', 'Chaos')}</button>
                <span class="mlab-utility-sep" aria-hidden="true"></span>
                <button type="button" class="mlab-clear-btn" title="${esc(this.t('清空配方槽', 'Clear recipe slots'))}">${this.t('清空', 'Clear')}</button>
              </div>
            </div>
            <div class="mlab-heat-row">
              <div class="mlab-effort-deck" data-heat="medium" data-fx-paused="false">
                <span class="mlab-effort-bolt" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9.4 1.6L3.6 9h4.1l-1.1 5.4L12.4 7H8.3l1.1-5.4z"/>
                  </svg>
                </span>
                <div class="mlab-codex-slider" data-heat="medium" style="--slider-ratio:0.3333;--slider-progress:33.33%;">
                  <div class="mlab-codex-aura" aria-hidden="true"></div>
                  <div class="mlab-codex-track" aria-hidden="true">
                    <div class="mlab-codex-fill">
                      <div class="mlab-codex-aurora"></div>
                      <div class="mlab-codex-stream"></div>
                      <div class="mlab-codex-flow"></div>
                      <div class="mlab-codex-flow mlab-codex-flow-b"></div>
                      <div class="mlab-codex-stars">
                        ${CODEX_STAR_SPECS.map(
                          (s) =>
                            `<span class="mlab-codex-star${s.bright ? ' is-bright' : ''}" style="left:${s.left};top:${s.top};width:${s.size}px;height:${s.size}px;--sd:${s.delay};--st:${s.dur};--sx:${s.dx}px;--sy:${s.dy}px;"></span>`
                        ).join('')}
                      </div>
                    </div>
                    <div class="mlab-codex-dots">
                      ${HEAT_SPECS.map(
                        (h, idx) =>
                          `<span class="mlab-codex-dot${idx <= 1 ? ' is-passed' : ''}${h.id === 'medium' ? ' is-active' : ''}" data-heat="${h.id}" style="--stop-ratio:${(idx / (HEAT_SPECS.length - 1)).toFixed(4)};"></span>`
                      ).join('')}
                    </div>
                    <div class="mlab-codex-thumb">
                      <span class="mlab-codex-thumb-ring"></span>
                    </div>
                  </div>
                  <input
                    type="range"
                    class="mlab-effort-range"
                    min="0"
                    max="${HEAT_SPECS.length - 1}"
                    step="1"
                    value="1"
                    aria-label="${esc(this.t('思考等级', 'Thinking effort'))}"
                    aria-valuetext="${esc(`${medSpec.label}: ${getHeatSpecDesc(medSpec, this.locale)}`)}"
                  />
                </div>
                <button type="button" class="mlab-effort-name" title="${esc(this.t('点击循环切换思考等级', 'Click to cycle thinking effort'))}">Med</button>
              </div>
              <div class="mlab-action-col">
                <button type="button" class="mlab-brew-btn" data-heat="medium">${esc(this.actionLabel)}</button>
              </div>
            </div>
          </div>
        </div>

        <div class="mlab-birth-toast" hidden></div>
      </div>
    `;

    this.panelEl = container.querySelector('.mlab-panel') as HTMLElement;
    this.topProgressEl = container.querySelector('.mlab-top-progress') as HTMLElement;
    this.topProgressFillEl = container.querySelector('.mlab-top-progress-fill') as HTMLElement;
    this.sparkleEl = container.querySelector('.mlab-sparkle') as HTMLElement;
    this.activePillEl = container.querySelector('.mlab-cur-pill') as HTMLElement;
    this.activeSymEl = container.querySelector('.mlab-cur-sym') as HTMLElement;
    this.activeNameEl = container.querySelector('.mlab-cur-name') as HTMLElement;
    this.stabilityPillEl = container.querySelector('.mlab-stability-pill') as HTMLElement;
    this.tableWrapEl = container.querySelector('.mlab-table-wrap') as HTMLElement;
    this.recessIdleEl = container.querySelector('.mlab-recess-idle') as HTMLElement;
    this.recessTitleEl = container.querySelector('.mlab-recess-brand') as HTMLElement;
    this.recessSubEl = container.querySelector('.mlab-recess-sub') as HTMLElement;
    this.recessHeatChipEl = container.querySelector('.mlab-recess-heat-chip') as HTMLElement;
    this.bioCardEl = container.querySelector('.mlab-bio-card') as HTMLElement;
    this.switchHudEl = container.querySelector('.mlab-switch-hud') as HTMLElement;
    this.slotsEl = container.querySelector('.mlab-slots-row') as HTMLElement;
    this.targetPreviewEl = container.querySelector('.mlab-target-preview') as HTMLElement;
    this.effortDeckEl = container.querySelector('.mlab-effort-deck') as HTMLElement;
    this.effortSliderEl = container.querySelector('.mlab-codex-slider') as HTMLElement;
    this.effortRangeEl = container.querySelector('.mlab-effort-range') as HTMLInputElement;
    this.effortNameBtnEl = container.querySelector('.mlab-effort-name') as HTMLButtonElement;
    this.brewBtnEl = container.querySelector('.mlab-brew-btn') as HTMLButtonElement;
    this.toastEl = container.querySelector('.mlab-birth-toast') as HTMLElement;
    this.flaskSlotEl = container.querySelector('.mlab-flask-slot') as HTMLElement;

    const flaskMount = container.querySelector('.mlab-flask-mount') as HTMLElement;
    this.flask = new ErlenmeyerFlaskController(flaskMount, 'mlab');

    this.panelEl.querySelector('.mlab-close-btn')?.addEventListener('click', () => {
      this.callbacks?.onClose?.();
    });
    this.sparkleEl.addEventListener('click', () => this.triggerStarResonance());

    this.buildGrid();
    this.bindSpotlightPointer();
    this.rebuildBindings();
    this.renderSlots();
    this.bindControls();
    this.applyHeatUi(this.heat, false);
    this.updateActivePill();
  }

  setAnimated(enabled: boolean): void {
    this.vialAnimated = enabled;
    this.flask?.setAnimated(enabled);
    this.syncEffortFxState();
  }

  setModels(models: ModelQuotaItem[]): void {
    this.quotaModels = models;
    this.rebuildBindings();
    this.refreshPreviewAndHeatSupport();
  }

  /** 回显外部已保存的默认模型与思考强度 */
  setActiveModelPreview(modelLabel: string, symbol?: string, effort?: string): void {
    if (modelLabel) {
      this.currentSelectedLabel = modelLabel;
      this.activeModelTitle = modelLabel;
    }
    if (symbol) {
      this.activeBadgeSymbol = symbol;
    }
    if (effort === 'low' || effort === 'medium' || effort === 'high' || effort === 'xhigh') {
      this.applyHeatUi(effort, false);
    }
    this.updateActivePill();
  }

  setHostModelChoices(choices: HostModelChoice[], currentLabel?: string): void {
    this.hostChoices = choices.filter((c) => Boolean(c.label));
    if (currentLabel) {
      this.currentSelectedLabel = currentLabel;
      const detectedHeat = detectHeatFromLabel(currentLabel);
      if (detectedHeat) {
        this.applyHeatUi(detectedHeat, false);
      }
    }
    this.rebuildBindings();
    this.syncActiveBadgeFromCurrent();
    this.refreshPreviewAndHeatSupport();
  }

  destroy(): void {
    // 若用户在切换进度动画尚未结束前提前关闭面板，立即保底落盘切模，绝不丢失切换
    if (this.pendingCommitOutcome) {
      const pending = this.pendingCommitOutcome;
      this.pendingCommitOutcome = null;
      this.callbacks?.onModelPicked?.(pending.name, pending.appliedHeat, pending.symbol, pending.modelId);
    }
    this.stopSwitchAnim();
    this.cancelAutoClose();
    if (this.starPulseTimer !== null) {
      window.clearTimeout(this.starPulseTimer);
      this.starPulseTimer = null;
    }
    if (this.flaskRecvTimer !== null) {
      window.clearTimeout(this.flaskRecvTimer);
      this.flaskRecvTimer = null;
    }
    if (this.spotlightRaf !== null) {
      cancelAnimationFrame(this.spotlightRaf);
      this.spotlightRaf = null;
    }
    this.flask?.destroy();
    for (const el of document.querySelectorAll('.mlab-fly-drop, .mlab-boom-canvas')) {
      el.remove();
    }
  }

  private setRecessIdleVisible(visible: boolean): void {
    this.recessIdleEl.hidden = !visible;
    this.recessTitleEl.hidden = !visible;
    this.recessSubEl.hidden = !visible;
  }

  private triggerStarResonance(): void {
    if (this.starPulseTimer !== null) {
      window.clearTimeout(this.starPulseTimer);
      this.starPulseTimer = null;
    }
    this.sparkleEl.classList.remove('is-pulse-ring');
    // 强制重排以重启星环扩散动画
    void this.sparkleEl.offsetWidth;
    this.sparkleEl.classList.add('is-pulse-ring');
    this.starPulseTimer = window.setTimeout(() => {
      this.starPulseTimer = null;
      this.sparkleEl.classList.remove('is-pulse-ring');
    }, 660);
  }

  private bindSpotlightPointer(): void {
    this.tableWrapEl.addEventListener('pointermove', (ev: PointerEvent) => {
      if (!this.vialAnimated) return;
      const rect = this.tableWrapEl.getBoundingClientRect();
      this.pendingPointerPos = {
        x: Math.round(ev.clientX - rect.left),
        y: Math.round(ev.clientY - rect.top)
      };
      if (this.spotlightRaf !== null) return;
      this.spotlightRaf = requestAnimationFrame(() => {
        this.spotlightRaf = null;
        if (!this.pendingPointerPos) return;
        this.tableWrapEl.style.setProperty('--mlab-mx', `${this.pendingPointerPos.x}px`);
        this.tableWrapEl.style.setProperty('--mlab-my', `${this.pendingPointerPos.y}px`);
        this.tableWrapEl.classList.add('is-pointer-active');
      });
    });
    this.tableWrapEl.addEventListener('pointerleave', () => {
      this.pendingPointerPos = null;
      this.tableWrapEl.classList.remove('is-pointer-active');
    });
  }

  private stopSwitchAnim(): void {
    if (this.switchRaf !== null) {
      cancelAnimationFrame(this.switchRaf);
      this.switchRaf = null;
    }
    if (this.switchGuardTimer !== null) {
      window.clearTimeout(this.switchGuardTimer);
      this.switchGuardTimer = null;
    }
    if (this.overloadTimer !== null) {
      window.clearTimeout(this.overloadTimer);
      this.overloadTimer = null;
    }
    if (this.overloadSplashTimer !== null) {
      window.clearTimeout(this.overloadSplashTimer);
      this.overloadSplashTimer = null;
    }
    this.panelEl.classList.remove('is-overload-shake', 'is-detonating');
    this.flaskSlotEl.classList.remove('is-detonating');
  }

  private cancelAutoClose(): void {
    if (this.autoCloseTimer !== null) {
      window.clearTimeout(this.autoCloseTimer);
      this.autoCloseTimer = null;
    }
    this.panelEl.classList.remove('is-closing', 'is-switch-done');
    if (!this.brewing && !this.switchHudEl.hidden) {
      this.switchHudEl.hidden = true;
      this.setRecessIdleVisible(true);
      this.topProgressEl.classList.remove('is-active', 'is-done');
      this.topProgressFillEl.style.width = '0%';
      this.refreshPreviewAndHeatSupport();
    }
  }

  private lookupQuotaModel(label: string, modelId?: string): ModelQuotaItem | null {
    const lowerLbl = label.toLowerCase().trim();
    const lowerId = (modelId || '').toLowerCase().trim();
    const baseLbl = stripEffortFromLabel(lowerLbl).trim();
    const hit = this.quotaModels.find((m) => {
      const ml = m.label.toLowerCase().trim();
      const mi = m.modelId.toLowerCase().trim();
      if (lowerId && mi === lowerId) return true;
      if (ml === lowerLbl) return true;
      if (!lowerId && baseLbl && stripEffortFromLabel(ml).trim() === baseLbl) return true;
      return false;
    });
    return hit ?? null;
  }

  private rebuildBindings(): void {
    this.bindingBySymbol.clear();

    // 优先使用宿主实时 modelOptions，若在离线 MCP 面板则回退到 quotaModels
    const sourceChoices: HostModelChoice[] =
      this.hostChoices.length > 0
        ? this.hostChoices.map((c) => {
            const qm = this.lookupQuotaModel(c.label, c.modelId);
            return {
              ...c,
              remainingPercent: c.remainingPercent ?? qm?.remainingPercent ?? null,
              remainingAmount: c.remainingAmount ?? qm?.remainingAmount ?? null,
              amountUnit: c.amountUnit ?? qm?.amountUnit,
              quotaState: c.quotaState ?? qm?.state
            };
          })
        : this.quotaModels.map((m) => ({
            label: m.label,
            modelId: m.modelId,
            tagTitle: m.tagTitle,
            remainingPercent: m.remainingPercent,
            remainingAmount: m.remainingAmount ?? null,
            amountUnit: m.amountUnit,
            quotaState: m.state
          }));

    const assigned = new Set<HostModelChoice>();

    // 第一轮：按核心元素表精准匹配每个真实模型族
    for (const spec of FEATURED_MODEL_ELEMENTS) {
      const matched = sourceChoices.filter((c) => {
        if (assigned.has(c)) return false;
        const text = `${c.label} ${c.modelId || ''}`;
        if (!spec.matchRegex.test(text)) return false;
        if (spec.excludeRegex && spec.excludeRegex.test(text)) return false;
        return true;
      });
      if (matched.length === 0) continue;
      for (const m of matched) assigned.add(m);

      const variants = matched.map((choice) => ({
        choice,
        heat: detectHeatFromLabel(choice.label),
        subVariant: spec.symbol === 'O' ? resolveOrchestratorSubVariant(choice) : undefined
      }));
      const supportedHeats = Array.from(
        new Set(variants.map((v) => v.heat).filter((h): h is HeatLevel => h !== null))
      ).sort((a, b) => HEAT_ORDER.indexOf(a) - HEAT_ORDER.indexOf(b));

      this.bindingBySymbol.set(spec.symbol, {
        symbol: spec.symbol,
        familyLabel: stripEffortFromLabel(matched[0].label) || getFeaturedModelDisplayName(spec, this.locale),
        tone: spec.tone,
        color: spec.color,
        accent: spec.accent,
        variants,
        supportedHeats
      });
    }

    // 第二轮：将宿主可能新增的未归类模型族动态分配给备选元素，绝不遗漏任何模型
    const leftovers = sourceChoices.filter((c) => !assigned.has(c));
    if (leftovers.length > 0) {
      const byBase = new Map<string, HostModelChoice[]>();
      for (const c of leftovers) {
        const base = stripEffortFromLabel(c.label) || c.label;
        const list = byBase.get(base) || [];
        list.push(c);
        byBase.set(base, list);
      }
      let extraIdx = 0;
      for (const [base, list] of byBase.entries()) {
        while (
          extraIdx < EXTRA_MODEL_FALLBACK_SYMBOLS.length &&
          this.bindingBySymbol.has(EXTRA_MODEL_FALLBACK_SYMBOLS[extraIdx])
        ) {
          extraIdx++;
        }
        const sym = EXTRA_MODEL_FALLBACK_SYMBOLS[extraIdx++];
        if (!sym) break;
        const variants = list.map((choice) => ({ choice, heat: detectHeatFromLabel(choice.label) }));
        const supportedHeats = Array.from(
          new Set(variants.map((v) => v.heat).filter((h): h is HeatLevel => h !== null))
        ).sort((a, b) => HEAT_ORDER.indexOf(a) - HEAT_ORDER.indexOf(b));
        this.bindingBySymbol.set(sym, {
          symbol: sym,
          familyLabel: base,
          tone: 'sky',
          color: '#38bdf8',
          accent: '#7dd3fc',
          variants,
          supportedHeats
        });
      }
    }

    this.refreshElementBadges();
  }

  private syncActiveBadgeFromCurrent(): void {
    if (!this.currentSelectedLabel) return;
    const lower = this.currentSelectedLabel.toLowerCase();
    for (const [sym, bind] of this.bindingBySymbol.entries()) {
      const hit = bind.variants.find((v) => v.choice.label.toLowerCase() === lower);
      if (hit) {
        this.activeBadgeSymbol = sym;
        this.activeModelTitle = hit.choice.label;
        this.updateActivePill();
        return;
      }
    }
    this.activeModelTitle = this.currentSelectedLabel;
    this.updateActivePill();
  }

  private evaluateStability(): StabilityAnalysis {
    const count = this.slots.length;
    if (count === 0) return { unstable: false, level: 'calm', reason: this.t('就绪', 'Ready') };

    const radioCount = this.slots.filter((e) => e.radioactive).length;
    const nonBoundCount = this.slots.filter(
      (e) => !this.bindingBySymbol.has(e.symbol) && !FEATURED_SYMBOL_SET.has(e.symbol) && !THINKING_CATALYST_MAP[e.symbol]
    ).length;
    const hasAlkali = this.slots.some((e) => ALKALI_SYMBOLS.has(e.symbol));
    const hasHalogenOrWater = this.slots.some(
      (e) => HALOGEN_SYMBOLS.has(e.symbol) && !this.bindingBySymbol.has(e.symbol)
    );
    const highEnergy = this.heat === 'high' || this.heat === 'xhigh';

    if (radioCount >= 2 || (radioCount >= 1 && highEnergy && count >= 2)) {
      return { unstable: true, level: 'critical', reason: this.t('放射性临界过载', 'Critical radioactive overload') };
    }
    if (hasAlkali && (hasHalogenOrWater || this.slots.some((e) => e.symbol === 'Cl' || e.symbol === 'Br'))) {
      return { unstable: true, level: 'critical', reason: this.t('碱金属卤素剧烈放热', 'Alkali-halogen thermal runaway') };
    }
    if (nonBoundCount >= 3 || (count >= 4 && nonBoundCount >= 2)) {
      return { unstable: true, level: 'critical', reason: this.t('未知杂质晶格坍塌', 'Impurity lattice collapse') };
    }
    if (nonBoundCount >= 2 || radioCount === 1) {
      return { unstable: false, level: 'volatile', reason: this.t('反应活跃', 'Volatile') };
    }
    return { unstable: false, level: 'calm', reason: this.t('配方稳定', 'Stable') };
  }

  private updateStabilityUi(): StabilityAnalysis {
    const st = this.evaluateStability();
    this.panelEl.dataset.stability = st.level;
    this.brewBtnEl.classList.toggle('is-danger', st.unstable);
    if (!this.brewing) {
      this.brewBtnEl.textContent = st.unstable ? this.t('引爆 ⚡', 'Detonate ⚡') : this.actionLabel;
    }
    const pillClass = st.level === 'calm' && this.slots.length === 0 ? 'is-idle' : `is-${st.level}`;
    this.stabilityPillEl.className = `mlab-stability-pill ${pillClass}`;
    this.stabilityPillEl.textContent = st.level === 'critical' ? `⚠ ${st.reason}` : st.reason;
    return st;
  }

  private buildGrid(): void {
    const mainGrid = this.panelEl.querySelector('.mlab-main-grid') as HTMLElement;
    const fGrid = this.panelEl.querySelector('.mlab-f-grid') as HTMLElement;

    for (const m of [
      { row: 6, col: 3, text: '57-71' },
      { row: 7, col: 3, text: '89-103' }
    ]) {
      const span = document.createElement('div');
      span.className = 'mlab-range-marker';
      span.style.gridRow = String(m.row);
      span.style.gridColumn = String(m.col);
      span.textContent = m.text;
      mainGrid.appendChild(span);
    }

    for (const el of ALL_ELEMENTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mlab-cell';
      btn.dataset.symbol = el.symbol;
      btn.dataset.family = el.family;
      btn.style.setProperty('--cell-phase', `${((el.z * 0.43 + el.col * 0.27) % 5.2).toFixed(2)}s`);
      btn.innerHTML = `<span class="mlab-cell-z" aria-hidden="true">${el.z}</span><span class="mlab-cell-cur" aria-hidden="true">✦</span><span class="mlab-cell-sym">${el.symbol}</span><span class="mlab-cell-bar" aria-hidden="true"></span>`;

      if (el.radioactive) btn.classList.add('is-radioactive');
      if (THINKING_CATALYST_MAP[el.symbol]) btn.classList.add('is-catalyst');

      if (el.row <= 7) {
        btn.style.gridRow = String(el.row);
        btn.style.gridColumn = String(el.col);
        mainGrid.appendChild(btn);
      } else {
        btn.style.gridRow = String(el.row - 7);
        btn.style.gridColumn = String(el.col);
        fGrid.appendChild(btn);
      }

      this.cellByCoord.set(`${el.row}:${el.col}`, btn);
      this.cellBySymbol.set(el.symbol, btn);
      btn.addEventListener('mouseenter', () => this.onHoverElement(el));
      btn.addEventListener('focus', () => this.onHoverElement(el));
      btn.addEventListener('click', () => this.onPickElement(el, btn));
      btn.addEventListener('dblclick', (ev) => {
        ev.preventDefault();
        if (this.brewing || !this.bindingBySymbol.has(el.symbol)) return;
        this.slots = [el];
        this.renderSlots();
        this.syncFlaskFromSlots(true);
        this.refreshPreviewAndHeatSupport();
        this.runBrew(true);
      });
    }

    this.tableWrapEl.addEventListener('mouseleave', () => {
      if (this.brewing || !this.switchHudEl.hidden) return;
      this.bioCardEl.hidden = true;
      this.setRecessIdleVisible(true);
      this.refreshRecessDefault();
    });
  }

  private refreshRecessDefault(): void {
    const st = this.evaluateStability();
    if (st.level === 'critical') {
      this.recessTitleEl.textContent = this.t('⚡ 配方失稳预警', '⚡ Instability Warning');
      this.recessSubEl.textContent = this.t(
        `${st.reason} · 点击「引爆 ⚡」触发过载重置`,
        `${st.reason} · Click "Detonate ⚡" for overload reset`
      );
      return;
    }
    const boundCount = this.bindingBySymbol.size;
    this.recessTitleEl.textContent = 'Model Lab';
    const totalTiers = this.hostChoices.length || this.quotaModels.length;
    this.recessSubEl.textContent =
      boundCount > 0
        ? this.t(
            `已绑定 ${boundCount} 组真实模型（共 ${totalTiers} 档）· 滑过查看元素与对应模型`,
            `${boundCount} model families (${totalTiers} tiers) bound · Hover tiles for details`
          )
        : this.t(
            '高亮元素选模型 · 催化剂或下方档位切思考等级',
            'Pick glowing elements for models · Catalysts or slider for effort'
          );
  }

  private syncCurrentModelCell(): void {
    for (const [sym, cell] of this.cellBySymbol.entries()) {
      const isCurrent = Boolean(this.activeBadgeSymbol && sym === this.activeBadgeSymbol);
      cell.classList.toggle('is-current-model', isCurrent);
    }
  }

  private refreshElementBadges(): void {
    for (const [sym, cell] of this.cellBySymbol.entries()) {
      cell.classList.remove('is-featured', 'tone-mint', 'tone-violet', 'tone-coral', 'tone-amber', 'tone-sky');
      cell.style.removeProperty('--quota-pct');
      const bind = this.bindingBySymbol.get(sym);
      const spec = FEATURED_BY_SYMBOL.get(sym);
      const catalyst = THINKING_CATALYST_MAP[sym];
      const info = ALL_ELEMENTS.find((e) => e.symbol === sym);
      const elName = info ? getElementDisplayName(info, this.locale) : sym;

      cell.removeAttribute('title');
      if (bind) {
        cell.classList.add('is-featured', `tone-${bind.tone}`);
        const firstChoice = bind.variants[0]?.choice;
        const firstPct = firstChoice?.remainingPercent;
        const firstAmt = firstChoice?.remainingAmount;
        const isExhausted =
          firstChoice?.quotaState === 'exhausted' ||
          (typeof firstAmt === 'number' && Number.isFinite(firstAmt) && firstAmt <= 0);
        const pctWidth =
          firstPct !== null && firstPct !== undefined
            ? Math.max(firstPct <= 0 ? 0 : 8, Math.min(100, Math.round(firstPct)))
            : isExhausted
              ? 0
              : 100;
        cell.style.setProperty('--quota-pct', `${pctWidth}%`);
        const heats = bind.supportedHeats.length > 0 ? bind.supportedHeats.map((h) => h.toUpperCase()).join('/') : this.t('默认', 'Default');
        cell.setAttribute('aria-label', `${elName} (${sym}) → ${bind.familyLabel} [${heats}]${this.t('（双击秒切）', ' (Double-click to switch)')}`);
      } else if (spec && this.hostChoices.length === 0 && this.quotaModels.length === 0) {
        cell.classList.add('is-featured', `tone-${spec.tone}`);
        cell.style.setProperty('--quota-pct', '100%');
        cell.setAttribute('aria-label', `${elName} (${sym}) → ${getFeaturedModelDisplayName(spec, this.locale)}`);
      } else if (catalyst && info) {
        cell.setAttribute('aria-label', `${elName} (${sym}) · ${this.t('思考催化剂：', 'Catalyst: ')}${getCatalystLabel(sym, this.locale) || catalyst.label}`);
      } else if (info) {
        cell.setAttribute('aria-label', normalizePluginLocale(this.locale) === 'en' ? `#${info.z} ${info.enName} (${sym})` : `#${info.z} ${info.zhName} (${info.enName})`);
      }
    }
    this.syncCurrentModelCell();
    this.refreshRecessDefault();
  }

  private onHoverElement(el: ElementInfo): void {
    if (this.brewing || !this.switchHudEl.hidden) return;
    const bind = this.bindingBySymbol.get(el.symbol);
    const catalyst = THINKING_CATALYST_MAP[el.symbol];
    const isEn = normalizePluginLocale(this.locale) === 'en';
    const toneClass = el.radioactive
      ? 'tone-radio'
      : bind
        ? `tone-${bind.tone}`
        : catalyst
          ? 'tone-amber'
          : 'tone-neutral';

    let extraLine = '';
    if (bind) {
      const heatsTxt =
        bind.supportedHeats.length > 0
          ? bind.supportedHeats
              .map((h) => HEAT_SPECS.find((s) => s.id === h)?.shortLabel || h)
              .join('/')
          : this.t('标准', 'Standard');
      const firstChoice = bind.variants[0]?.choice;
      const firstPct = firstChoice?.remainingPercent;
      const firstAmt = firstChoice?.remainingAmount;
      const hasPct = typeof firstPct === 'number' && Number.isFinite(firstPct);
      const hasAmt = typeof firstAmt === 'number' && Number.isFinite(firstAmt);
      const unitSuffix = firstChoice?.amountUnit ? ` ${firstChoice.amountUnit}` : '';
      const meterClass = hasPct
        ? (firstPct <= 25 ? 'is-low' : firstPct <= 55 ? 'is-mid' : 'is-high')
        : hasAmt && firstAmt <= 0
          ? 'is-low'
          : 'is-high';
      const meterHtml = hasPct
        ? `<div class="mlab-bio-quota-group ${meterClass}"><span class="mlab-bio-pct">${this.t(`剩余 ${firstPct}%`, `${firstPct}% left`)}</span><span class="mlab-bio-meter" aria-hidden="true"><span class="mlab-bio-meter-fill" style="width:${Math.max(firstPct <= 0 ? 0 : 4, Math.min(100, firstPct))}%"></span></span></div>`
        : hasAmt
          ? `<div class="mlab-bio-quota-group ${meterClass}"><span class="mlab-bio-pct">${firstAmt <= 0 ? this.t('已耗尽', 'Exhausted') : this.t(`剩余 ${firstAmt}${unitSuffix}`, `${firstAmt}${unitSuffix} left`)}</span><span class="mlab-bio-meter" aria-hidden="true"><span class="mlab-bio-meter-fill" style="width:${firstAmt <= 0 ? 0 : 100}%"></span></span></div>`
          : '';
      extraLine = `<div class="mlab-bio-quota"><span class="mlab-bio-model-line">✦ <strong class="mlab-bio-model-name">${esc(bind.familyLabel)}</strong><span class="mlab-bio-heats">· ${heatsTxt}</span></span>${meterHtml}</div>`;
    } else if (catalyst) {
      extraLine = `<div class="mlab-bio-quota is-cat"><span>⚡ ${this.t('思考催化剂：', 'Catalyst: ')}${esc(getCatalystLabel(el.symbol, this.locale) || catalyst.label)}</span></div>`;
    }

    this.setRecessIdleVisible(false);
    this.bioCardEl.hidden = false;
    this.bioCardEl.className = `mlab-bio-card ${toneClass}`;
    this.bioCardEl.innerHTML = `
      <div class="mlab-bio-badge ${toneClass}">
        <span class="mlab-bio-z">${el.z}</span>
        <span class="mlab-bio-sym">${el.symbol}</span>
      </div>
      <div class="mlab-bio-body">
        <div class="mlab-bio-head">
          <strong>${esc(getElementDisplayName(el, this.locale))}</strong>
          ${isEn ? '' : `<span class="mlab-bio-en">${el.enName}</span>`}
          <span class="mlab-bio-tag">${esc(getElementFamilyLabel(el, this.locale))}</span>
          <span class="mlab-bio-mass">${el.mass}</span>
        </div>
        <div class="mlab-bio-intro">${esc(getElementIntro(el, this.locale))}</div>
        ${extraLine}
      </div>
    `;
  }

  private triggerGridRipple(origin: ElementInfo): void {
    if (!this.vialAnimated) return;
    const bind = this.bindingBySymbol.get(origin.symbol);
    const catalyst = THINKING_CATALYST_MAP[origin.symbol];
    const rippleColor = origin.radioactive
      ? '#c8c946'
      : bind?.color || (catalyst ? '#f59e0b' : origin.family === 'alkali' ? '#fb7185' : '#38bdf8');
    for (const el of ALL_ELEMENTS) {
      if (el.symbol === origin.symbol) continue;
      const dist = Math.hypot(el.row - origin.row, el.col - origin.col);
      if (dist > 3.0) continue;
      const targetBtn = this.cellByCoord.get(`${el.row}:${el.col}`);
      if (!targetBtn) continue;
      const delay = Math.round(dist * 36);
      window.setTimeout(() => {
        targetBtn.style.setProperty('--ripple-color', rippleColor);
        targetBtn.classList.add('is-ripple-pulse');
        window.setTimeout(() => targetBtn.classList.remove('is-ripple-pulse'), 250);
      }, delay);
    }
  }

  private syncEffortFxState(): void {
    const paused = this.vialAnimated ? 'false' : 'true';
    this.effortDeckEl.dataset.fxPaused = paused;
    this.panelEl.dataset.fxPaused = paused;
  }

  private syncCodexEffortVisual(next: HeatLevel): void {
    const idx = Math.max(0, HEAT_ORDER.indexOf(next));
    const maxIdx = HEAT_ORDER.length - 1;
    const ratio = maxIdx > 0 ? idx / maxIdx : 0;
    const pct = `${(ratio * 100).toFixed(2)}%`;
    const spec = HEAT_SPECS.find((h) => h.id === next) || HEAT_SPECS[1];
    const meta = HEAT_CODEX_META[next];

    this.effortDeckEl.dataset.heat = next;
    this.effortSliderEl.dataset.heat = next;
    this.effortSliderEl.style.setProperty('--slider-ratio', ratio.toFixed(4));
    this.effortSliderEl.style.setProperty('--slider-progress', pct);

    // 同步中央凹槽思考档位芯片
    const badgeText = heatCodexBadge(next, this.locale);
    this.recessHeatChipEl.dataset.heat = next;
    this.recessHeatChipEl.innerHTML = `<span class="mlab-heat-chip-k">${this.t('思考', 'Effort')}</span><span class="mlab-heat-chip-v">✦ ${meta.short} · ${esc(badgeText)}</span>`;

    // 同步原生 <input type="range"> 属性与 CSS 变量（兼容无 typed attr()/progress() 环境）
    this.effortRangeEl.value = String(idx);
    this.effortRangeEl.setAttribute('aria-valuetext', `${spec.label}: ${getHeatSpecDesc(spec, this.locale)}`);
    this.effortRangeEl.style.setProperty('--attr-min', '0');
    this.effortRangeEl.style.setProperty('--attr-max', String(maxIdx));
    this.effortRangeEl.style.setProperty('--control-value', String(idx));

    this.effortNameBtnEl.textContent = meta.short;
    this.effortNameBtnEl.title = this.t(
      `${meta.title}（${badgeText}）· 点击切换下一档`,
      `${meta.title} (${badgeText}) · Click for next tier`
    );

    for (const dot of this.effortSliderEl.querySelectorAll<HTMLElement>('.mlab-codex-dot')) {
      const dh = dot.dataset.heat as HeatLevel;
      const dIdx = HEAT_ORDER.indexOf(dh);
      dot.classList.toggle('is-passed', dIdx <= idx);
      dot.classList.toggle('is-active', dh === next);
    }
    this.syncEffortFxState();
  }

  private applyHeatUi(next: HeatLevel, syncFlask = true): void {
    this.heat = next;
    this.panelEl.dataset.heat = next;
    this.brewBtnEl.dataset.heat = next;
    this.flaskSlotEl.dataset.heat = next;
    this.syncCodexEffortVisual(next);
    if (syncFlask) this.syncFlaskFromSlots(false);
    this.refreshPreviewAndHeatSupport();
  }

  private onPickElement(el: ElementInfo, cellBtn: HTMLButtonElement): void {
    this.cancelAutoClose();
    if (this.brewing) return;
    if (this.slots.length >= MAX_RECIPE_SLOTS) this.slots.shift();
    this.slots.push(el);

    cellBtn.classList.add('is-picked-flash');
    window.setTimeout(() => cellBtn.classList.remove('is-picked-flash'), 220);
    this.triggerGridRipple(el);

    // 思考催化剂自动联动思考等级；连投同款核心模型元素（2 颗及以上）激发升档；若新模型不支持当前思考档则自动就近对齐
    const catalyst = THINKING_CATALYST_MAP[el.symbol];
    if (catalyst) {
      this.applyHeatUi(catalyst.heat, false);
    } else if (this.bindingBySymbol.has(el.symbol)) {
      const sameCount = this.slots.filter((s) => s.symbol === el.symbol).length;
      const bind = this.bindingBySymbol.get(el.symbol)!;
      if (sameCount >= 2) {
        const topHeat = bind.supportedHeats.includes('xhigh')
          ? 'xhigh'
          : bind.supportedHeats[bind.supportedHeats.length - 1] || 'high';
        this.applyHeatUi(topHeat, false);
      } else if (bind.supportedHeats.length > 0 && !bind.supportedHeats.includes(this.heat)) {
        const aligned = this.pickVariantForHeat(bind, this.heat).actualHeat;
        this.applyHeatUi(aligned, false);
      }
    }

    const bind = this.bindingBySymbol.get(el.symbol);
    const dropColor = el.radioactive
      ? '#c8c946'
      : bind?.color || (catalyst ? '#f59e0b' : el.family === 'alkali' ? '#fb7185' : '#60a5fa');

    if (this.vialAnimated) {
      this.launchParabolaDrop(cellBtn, el.symbol, dropColor, () => {
        this.syncFlaskFromSlots(true);
        this.pulseFlaskReceive();
      });
    } else {
      this.syncFlaskFromSlots(false);
    }

    this.renderSlots();
    this.refreshPreviewAndHeatSupport();
  }

  private pulseFlaskReceive(): void {
    if (this.flaskRecvTimer !== null) {
      window.clearTimeout(this.flaskRecvTimer);
      this.flaskRecvTimer = null;
    }
    this.flaskSlotEl.classList.remove('is-receiving');
    void this.flaskSlotEl.offsetWidth;
    this.flaskSlotEl.classList.add('is-receiving');
    this.flaskRecvTimer = window.setTimeout(() => {
      this.flaskRecvTimer = null;
      this.flaskSlotEl.classList.remove('is-receiving');
    }, 300);
  }

  private fillRandomChaos(): void {
    if (this.brewing) return;
    this.slots = [];
    const pool = ALL_ELEMENTS.filter(
      (e) => !this.bindingBySymbol.has(e.symbol) && !THINKING_CATALYST_MAP[e.symbol]
    );
    const picks: ElementInfo[] = [];
    for (let i = 0; i < MAX_RECIPE_SLOTS; i++) {
      picks.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    picks.forEach((el, idx) => {
      window.setTimeout(() => {
        if (this.brewing) return;
        const btn = this.cellByCoord.get(`${el.row}:${el.col}`);
        if (btn) this.onPickElement(el, btn);
      }, idx * 75);
    });
  }

  private launchParabolaDrop(
    sourceEl: HTMLElement,
    symbol: string,
    color: string,
    onLand: () => void
  ): void {
    if (!this.flask) {
      onLand();
      return;
    }
    const startRect = sourceEl.getBoundingClientRect();
    const sx = startRect.left + startRect.width / 2;
    const sy = startRect.top + startRect.height / 2;
    const mouth = this.flask.getMouthClientPoint();
    const tx = mouth.x;
    const ty = mouth.y;

    const flyer = document.createElement('div');
    flyer.className = 'mlab-fly-drop';
    flyer.textContent = symbol;
    flyer.style.left = `${sx}px`;
    flyer.style.top = `${sy}px`;
    flyer.style.setProperty('--drop-color', color);
    document.body.appendChild(flyer);

    const startTs = performance.now();
    const totalMs = 310;
    const ctrlX = (sx + tx) * 0.5;
    const ctrlY = Math.min(sy, ty) - 42;

    const animate = (now: number) => {
      const t = Math.min(1, (now - startTs) / totalMs);
      if (t < 0.22) {
        const p = t / 0.22;
        flyer.style.transform = `translate(-50%, -50%) scale(${1 + p * 0.16}) rotate(${p * 12}deg)`;
        flyer.style.borderRadius = '5px';
      } else {
        const u = (t - 0.22) / 0.78;
        const ease = 1 - Math.pow(1 - u, 2.2);
        const inv = 1 - ease;
        const x = inv * inv * sx + 2 * inv * ease * ctrlX + ease * ease * tx;
        const y = inv * inv * sy + 2 * inv * ease * ctrlY + ease * ease * ty;
        flyer.style.left = `${x}px`;
        flyer.style.top = `${y}px`;
        flyer.style.transform = `translate(-50%, -50%) scale(${1.16 - ease * 0.72})`;
        flyer.style.borderRadius = `${5 + ease * 18}px`;
        if (ease > 0.35) flyer.textContent = '';
      }
      if (t < 1 && flyer.isConnected) requestAnimationFrame(animate);
      else if (flyer.isConnected) {
        flyer.remove();
        onLand();
      }
    };
    window.setTimeout(() => {
      if (flyer.isConnected) {
        flyer.remove();
        onLand();
      }
    }, totalMs + 160);
    requestAnimationFrame(animate);
  }

  private syncFlaskFromSlots(withSplash: boolean): void {
    const count = this.slots.length;
    const st = this.evaluateStability();
    const level = count === 0 ? 0.18 : Math.min(0.78, 0.20 + count * 0.11);
    const outcome = this.resolveBrewOutcome();

    let color = outcome.color;
    let accent = outcome.accent;
    if (st.level === 'critical') {
      color = '#d9c638';
      accent = '#f7fa8c';
    } else if (st.level === 'volatile') {
      color = '#f59e0b';
      accent = '#fde68a';
    }

    const heatAgitation =
      this.heat === 'xhigh' ? 0.34 : this.heat === 'high' ? 0.24 : this.heat === 'medium' ? 0.15 : 0.08;
    const heatBubble =
      this.heat === 'xhigh' ? 0.46 : this.heat === 'high' ? 0.32 : this.heat === 'medium' ? 0.20 : 0.10;
    const heatSteam =
      this.heat === 'xhigh' ? 0.32 : this.heat === 'high' ? 0.16 : this.heat === 'medium' ? 0.05 : 0;

    this.flask?.update(
      {
        level,
        color,
        accentColor: accent,
        agitation: st.level === 'critical' ? 0.72 : st.level === 'volatile' ? Math.max(0.38, heatAgitation) : heatAgitation,
        bubbleRate: st.level === 'critical' ? 0.90 : st.level === 'volatile' ? Math.max(0.48, heatBubble) : heatBubble,
        steamRate: st.level === 'critical' ? 0.78 : st.level === 'volatile' ? Math.max(0.24, heatSteam) : heatSteam
      },
      withSplash ? 0.75 : 0
    );
    if (withSplash) this.flask?.splash(0.8);
  }

  private renderSlots(): void {
    const html: string[] = [];
    const slotCountBySym = new Map<string, number>();
    for (const item of this.slots) {
      slotCountBySym.set(item.symbol, (slotCountBySym.get(item.symbol) || 0) + 1);
    }
    for (let i = 0; i < MAX_RECIPE_SLOTS; i++) {
      const item = this.slots[i];
      if (!item) {
        html.push(`<div class="mlab-slot is-empty"><span class="mlab-slot-idx" aria-hidden="true">${i + 1}</span></div>`);
      } else {
        const bind = this.bindingBySymbol.get(item.symbol);
        const cat = THINKING_CATALYST_MAP[item.symbol];
        const cls = item.radioactive
          ? 'tone-radio'
          : bind
            ? `tone-${bind.tone}`
            : cat
              ? 'tone-amber'
              : item.family === 'alkali'
                ? 'tone-coral'
                : 'tone-neutral';
        html.push(
          `<button type="button" class="mlab-slot is-filled ${cls}" data-slot-idx="${i}" title="${esc(this.t(`点击移除 ${item.zhName} (${item.symbol})`, `Click to remove ${item.enName} (${item.symbol})`))}">${item.symbol}</button>`
        );
      }
    }
    this.slotsEl.innerHTML = html.join('');
    for (const [sym, cell] of this.cellBySymbol.entries()) {
      const cnt = slotCountBySym.get(sym) || 0;
      cell.classList.toggle('is-in-slot', cnt > 0);
      if (cnt >= 1) cell.dataset.slotCount = `×${cnt}`;
      else delete cell.dataset.slotCount;
    }
    for (const btn of this.slotsEl.querySelectorAll<HTMLButtonElement>('.mlab-slot.is-filled')) {
      btn.addEventListener('click', () => {
        if (this.brewing) return;
        const idx = Number(btn.dataset.slotIdx);
        if (Number.isInteger(idx)) {
          this.slots.splice(idx, 1);
          this.renderSlots();
          this.syncFlaskFromSlots(false);
          this.refreshPreviewAndHeatSupport();
        }
      });
    }
  }

  private bindControls(): void {
    // 仅键盘导航时显示柔和焦环，避免鼠标点击滑块出现生硬蓝色聚焦框
    this.effortRangeEl.addEventListener('pointerdown', () => {
      this.effortSliderEl.classList.remove('is-kb-focus');
    });
    this.effortRangeEl.addEventListener('keydown', () => {
      this.effortSliderEl.classList.add('is-kb-focus');
    });
    this.effortRangeEl.addEventListener('blur', () => {
      this.effortSliderEl.classList.remove('is-kb-focus');
    });

    // 原生 range 滑块实时联动（完整保留拖拽、点击轨道跳转、键盘方向键与无障碍支持）
    this.effortRangeEl.addEventListener('input', () => {
      if (this.brewing) {
        this.effortRangeEl.value = String(Math.max(0, HEAT_ORDER.indexOf(this.heat)));
        return;
      }
      const rawIdx = Number(this.effortRangeEl.value);
      const next = HEAT_ORDER[Math.max(0, Math.min(HEAT_ORDER.length - 1, Math.round(rawIdx)))] || 'medium';
      if (next !== this.heat) {
        this.applyHeatUi(next, true);
      } else {
        this.syncCodexEffortVisual(next);
      }
    });

    // 点击彩色档位名快速循环切换下一思考等级
    this.effortNameBtnEl.addEventListener('click', () => {
      if (this.brewing) return;
      const curIdx = Math.max(0, HEAT_ORDER.indexOf(this.heat));
      const next = HEAT_ORDER[(curIdx + 1) % HEAT_ORDER.length];
      this.applyHeatUi(next, true);
    });

    this.panelEl.querySelector('.mlab-chaos-btn')?.addEventListener('click', () => this.fillRandomChaos());
    this.panelEl.querySelector('.mlab-clear-btn')?.addEventListener('click', () => {
      if (this.brewing) return;
      this.slots = [];
      this.renderSlots();
      this.syncFlaskFromSlots(false);
      this.refreshPreviewAndHeatSupport();
    });
    this.brewBtnEl.addEventListener('click', () => {
      if (!this.brewing) this.runBrew(false);
    });
  }

  /** 按当前所选元素（优先最后投入的绑定模型元素，特殊支持 O+Ne/C/Ar 编排器合成）+ Heat 精确匹配目标模型 */
  private resolveActiveBinding(): { binding: ModelFamilyBinding | null; subHint?: string } {
    const symbols = this.slots.map((s) => s.symbol);

    // 化学组合彩蛋：O（Orchestrator）+ Ne / C / Ar / H 精准锁定对应编排器变体
    if (symbols.includes('O') && this.bindingBySymbol.has('O')) {
      const sub = symbols.includes('Ne')
        ? 'neon'
        : symbols.includes('C')
          ? 'carbon'
          : symbols.includes('Ar')
            ? 'argon'
            : symbols.includes('H')
              ? 'hydrogen'
              : undefined;
      return { binding: this.bindingBySymbol.get('O')!, subHint: sub };
    }

    // 从最新投入的元素倒序查找绑定的模型家族
    for (let i = this.slots.length - 1; i >= 0; i--) {
      const b = this.bindingBySymbol.get(this.slots[i].symbol);
      if (b) return { binding: b };
    }

    // 配方槽为空或仅投了催化剂元素时：保留当前正在使用的模型族，方便用户仅调整思考等级！
    if (this.bindingBySymbol.has(this.activeBadgeSymbol)) {
      return { binding: this.bindingBySymbol.get(this.activeBadgeSymbol)! };
    }
    const first = this.bindingBySymbol.values().next().value as ModelFamilyBinding | undefined;
    return { binding: first ?? null };
  }

  private pickVariantForHeat(
    binding: ModelFamilyBinding,
    desiredHeat: HeatLevel,
    subHint?: string
  ): { choice: HostModelChoice; actualHeat: HeatLevel } {
    let candidates = binding.variants;
    if (subHint) {
      const subPool = binding.variants.filter(
        (v) =>
          v.subVariant === subHint ||
          v.choice.label.toLowerCase().includes(subHint) ||
          (v.choice.modelId || '').toLowerCase().includes(subHint)
      );
      if (subPool.length > 0) candidates = subPool;
    }
    const exact = candidates.find((v) => v.heat === desiredHeat);
    if (exact) return { choice: exact.choice, actualHeat: desiredHeat };

    // 若所选模型不支持所求档位（例如不支持 XHigh），就近回退至最接近的可用思考档位
    const wantIdx = HEAT_ORDER.indexOf(desiredHeat);
    let best = candidates[0];
    let bestDist = 99;
    for (const v of candidates) {
      const idx = v.heat ? HEAT_ORDER.indexOf(v.heat) : 1;
      const dist = Math.abs(idx - wantIdx);
      if (dist < bestDist) {
        bestDist = dist;
        best = v;
      }
    }
    return { choice: best.choice, actualHeat: best.heat ?? desiredHeat };
  }

  private resolveBrewOutcome(): BrewOutcome {
    const st = this.evaluateStability();
    if (st.unstable) {
      return {
        symbol: 'H',
        name: this.t('实验室过载重置', 'Lab overload reset'),
        appliedHeat: 'low',
        tone: 'mint',
        color: '#dec952',
        accent: '#f7fa8c',
        explosive: true,
        explodeReason: st.reason
      };
    }

    const { binding, subHint } = this.resolveActiveBinding();
    if (binding) {
      const { choice, actualHeat } = this.pickVariantForHeat(binding, this.heat, subHint);
      return {
        symbol: binding.symbol,
        name: choice.label,
        modelId: choice.modelId,
        appliedHeat: actualHeat,
        tone: binding.tone,
        color: binding.color,
        accent: binding.accent,
        remainingPercent: choice.remainingPercent
      };
    }

    const spec = FEATURED_BY_SYMBOL.get('Ne')!;
    const heatLbl = HEAT_SPECS.find((h) => h.id === this.heat)?.label || 'Medium';
    return {
      symbol: spec.symbol,
      name: `${spec.displayName} (${heatLbl})`,
      appliedHeat: this.heat,
      tone: spec.tone,
      color: spec.color,
      accent: spec.accent
    };
  }

  private refreshPreviewAndHeatSupport(): void {
    const st = this.updateStabilityUi();
    const { binding } = this.resolveActiveBinding();

    // 标示当前所选模型真实支持的思考档位（不支持的档位以柔淡虚线圆点提示）
    for (const dot of this.effortSliderEl.querySelectorAll<HTMLElement>('.mlab-codex-dot')) {
      const h = dot.dataset.heat as HeatLevel;
      const supported = !binding || binding.supportedHeats.length === 0 || binding.supportedHeats.includes(h);
      dot.classList.toggle('is-dim', !supported);
    }

    const curSupported = !binding || binding.supportedHeats.length === 0 || binding.supportedHeats.includes(this.heat);
    const meta = HEAT_CODEX_META[this.heat];
    const badgeText = heatCodexBadge(this.heat, this.locale);
    if (!curSupported && binding) {
      const fallbackHeat = this.pickVariantForHeat(binding, this.heat).actualHeat;
      const fallbackLbl = HEAT_SPECS.find((h) => h.id === fallbackHeat)?.shortLabel || fallbackHeat;
      this.effortNameBtnEl.textContent = `${meta.short}→${fallbackLbl}`;
      this.effortNameBtnEl.classList.add('is-fallback');
      this.effortNameBtnEl.title = this.t(
        `当前模型不支持 ${meta.title}，将自动回退 ${fallbackLbl}`,
        `${meta.title} unsupported by this model; falls back to ${fallbackLbl}`
      );
    } else {
      this.effortNameBtnEl.textContent = meta.short;
      this.effortNameBtnEl.classList.remove('is-fallback');
      this.effortNameBtnEl.title = this.t(
        `${meta.title}（${badgeText}）· 点击切换下一档`,
        `${meta.title} (${badgeText}) · Click for next tier`
      );
    }

    if (st.unstable) {
      this.targetPreviewEl.innerHTML = `<span class="mlab-prev-warn">⚠ ${esc(st.reason)}</span>`;
      return;
    }
    const outcome = this.resolveBrewOutcome();
    this.targetPreviewEl.innerHTML = `<span class="mlab-prev-arrow">→</span><strong title="${esc(outcome.name)}">${esc(outcome.name)}</strong>`;
  }

  private runBrew(instant: boolean): void {
    this.stopSwitchAnim();
    this.cancelAutoClose();
    this.brewing = true;
    const outcome = this.resolveBrewOutcome();
    const isXHigh = outcome.appliedHeat === 'xhigh';
    const isHigh = outcome.appliedHeat === 'high' || isXHigh;

    if (outcome.explosive) {
      this.brewBtnEl.textContent = this.t('过载!!', 'Overload!!');
      this.brewBtnEl.classList.add('is-brewing');
      this.panelEl.classList.add('is-overload-shake', 'is-detonating');
      this.flaskSlotEl.classList.add('is-detonating');
      this.flask?.update(
        {
          level: Math.max(0.54, Math.min(0.82, 0.38 + this.slots.length * 0.09)),
          color: '#ef4444',
          accentColor: '#facc15',
          agitation: 1.0,
          bubbleRate: 1.0,
          steamRate: 1.0
        },
        1.2
      );
      this.flask?.splash(1.35);
      this.overloadSplashTimer = window.setTimeout(() => {
        this.overloadSplashTimer = null;
        this.flask?.splash(1.25);
      }, 360);
      this.overloadTimer = window.setTimeout(() => {
        this.overloadTimer = null;
        this.panelEl.classList.remove('is-overload-shake', 'is-detonating');
        this.flaskSlotEl.classList.remove('is-detonating');
        this.triggerExplosiveReset(outcome.explodeReason || this.t('未知不稳定反应', 'Unstable reaction'));
      }, 840);
      return;
    }

    // 记录待落盘目标，确保哪怕用户中途提前关窗也能 100% 写入宿主模型
    this.pendingCommitOutcome = outcome;

    const swColor = isXHigh ? '#a855f7' : isHigh ? '#f97316' : outcome.color;
    const swAccent = isXHigh ? '#ec4899' : isHigh ? '#f59e0b' : outcome.accent;
    const heatLabel = HEAT_SPECS.find((h) => h.id === outcome.appliedHeat)?.label || outcome.appliedHeat;
    const durationMs = instant ? 820 : 1220;

    this.panelEl.style.setProperty('--sw-color', swColor);
    this.panelEl.style.setProperty('--sw-accent', swAccent);
    this.panelEl.classList.remove('is-switch-done', 'is-closing');
    this.panelEl.classList.add('is-switching');

    // 1. 激活顶部全宽光学棱镜流光进度条
    this.topProgressEl.classList.remove('is-done');
    this.topProgressEl.classList.add('is-active');
    this.topProgressFillEl.style.width = '0%';

    // 2. 中央凹槽化身为醒目「模型切换进度仪表卡」
    this.bioCardEl.hidden = true;
    this.setRecessIdleVisible(false);
    this.switchHudEl.hidden = false;
    this.switchHudEl.className = 'mlab-switch-hud is-running';
    this.switchHudEl.innerHTML = `
      <div class="mlab-hud-badge tone-${outcome.tone}">
        <span class="mlab-hud-sym">${esc(outcome.symbol)}</span>
      </div>
      <div class="mlab-hud-body">
        <div class="mlab-hud-top">
          <strong class="mlab-hud-name" title="${esc(outcome.name)}">${esc(outcome.name)}</strong>
          <span class="mlab-hud-stage">${this.t('汇聚元素…', 'Channeling…')}</span>
          <span class="mlab-hud-pct">0%</span>
        </div>
        <div class="mlab-hud-track">
          <div class="mlab-hud-fill"></div>
        </div>
      </div>
    `;

    // 3. 底部目标预览区同步显示进度条与阶段提示
    this.targetPreviewEl.classList.add('is-switching');
    this.targetPreviewEl.innerHTML = `
      <div class="mlab-mini-prog">
        <div class="mlab-mini-prog-top">
          <span class="mlab-mini-prog-lbl">${this.t('切换中', 'Switching')} → ${esc(outcome.name)}</span>
          <span class="mlab-mini-prog-pct">0%</span>
        </div>
        <div class="mlab-mini-prog-track"><div class="mlab-mini-prog-fill"></div></div>
      </div>
    `;

    // 4. 切换按钮化身为实时填充进度胶囊
    this.brewBtnEl.classList.remove('is-done');
    this.brewBtnEl.classList.add('is-brewing', 'is-progressing');
    this.brewBtnEl.innerHTML = `<span class="mlab-brew-fill"></span><span class="mlab-brew-lbl">${this.t('切换 0%', 'Switch 0%')}</span>`;

    const hudStageEl = this.switchHudEl.querySelector<HTMLElement>('.mlab-hud-stage');
    const hudPctEl = this.switchHudEl.querySelector<HTMLElement>('.mlab-hud-pct');
    const hudFillEl = this.switchHudEl.querySelector<HTMLElement>('.mlab-hud-fill');
    const miniPctEl = this.targetPreviewEl.querySelector<HTMLElement>('.mlab-mini-prog-pct');
    const miniFillEl = this.targetPreviewEl.querySelector<HTMLElement>('.mlab-mini-prog-fill');
    const miniLblEl = this.targetPreviewEl.querySelector<HTMLElement>('.mlab-mini-prog-lbl');
    const btnFillEl = this.brewBtnEl.querySelector<HTMLElement>('.mlab-brew-fill');
    const btnLblEl = this.brewBtnEl.querySelector<HTMLElement>('.mlab-brew-lbl');
    const filledSlots = Array.from(this.slotsEl.querySelectorAll<HTMLElement>('.mlab-slot.is-filled'));

    const startLevel = Math.max(0.28, Math.min(0.56, 0.22 + this.slots.length * 0.08));
    let committed = false;

    const renderProgress = (rawP: number) => {
      const p = Math.max(0, Math.min(1, rawP));
      // 非线性光学进度曲线：起速轻盈、中段稳健蓄能、末段流畅冲线
      const eased = p < 0.72 ? (p / 0.72) * 0.78 : 0.78 + Math.pow((p - 0.72) / 0.28, 0.82) * 0.22;
      const pct = Math.min(100, Math.round(eased * 100));
      const pctStr = `${pct}%`;

      this.topProgressFillEl.style.width = pctStr;
      if (hudFillEl) hudFillEl.style.width = pctStr;
      if (hudPctEl) hudPctEl.textContent = pctStr;
      if (miniFillEl) miniFillEl.style.width = pctStr;
      if (miniPctEl) miniPctEl.textContent = pctStr;
      if (btnFillEl) btnFillEl.style.width = pctStr;

      const stageTxt =
        pct < 36
          ? this.t('汇聚元素…', 'Channeling…')
          : pct < 74
            ? this.t(`熔炼调频 · ${heatLabel}`, `Tuning · ${heatLabel}`)
            : pct < 100
              ? this.t('写入宿主模型…', 'Applying model…')
              : this.t('已切换生效 ✓', 'Switched ✓');
      if (hudStageEl) hudStageEl.textContent = stageTxt;
      if (btnLblEl) btnLblEl.textContent = pct < 100 ? this.t(`切换 ${pctStr}`, `Switch ${pctStr}`) : this.t('已切换 ✓', 'Done ✓');

      // 按进度依次点亮槽位元素能量脉冲
      filledSlots.forEach((slotEl, idx) => {
        const threshold = (idx + 0.3) / Math.max(1, filledSlots.length);
        slotEl.classList.toggle('is-channeling', p >= threshold * 0.75);
      });

      // 烧瓶液面与沸腾气泡随进度实时攀升
      this.flask?.update(
        {
          level: Math.min(0.84, startLevel + eased * 0.34),
          color: swColor,
          accentColor: swAccent,
          agitation: 0.35 + eased * (isXHigh ? 0.65 : isHigh ? 0.55 : 0.38),
          bubbleRate: 0.4 + eased * 0.58,
          steamRate: eased > 0.35 ? (isHigh ? 0.82 : 0.42) * eased : 0.12
        },
        p === 0 ? 0.9 : 0
      );
    };

    const finishSwitch = () => {
      if (committed) return;
      committed = true;
      this.stopSwitchAnim();
      renderProgress(1);

      const target = this.pendingCommitOutcome || outcome;
      this.pendingCommitOutcome = null;
      const cbRes = this.callbacks?.onModelPicked?.(target.name, target.appliedHeat, target.symbol, target.modelId);
      const appliedOk = cbRes ? cbRes.ok !== false : true;
      const finalLabel = cbRes?.appliedLabel || target.name;

      this.brewing = false;
      this.panelEl.classList.remove('is-switching');
      this.panelEl.classList.toggle('is-switch-done', appliedOk);
      this.topProgressEl.classList.add('is-done');
      this.switchHudEl.classList.remove('is-running');
      this.switchHudEl.classList.add(appliedOk ? 'is-done' : 'is-fail');
      this.brewBtnEl.classList.remove('is-brewing');
      this.brewBtnEl.classList.toggle('is-done', appliedOk);
      filledSlots.forEach((s) => s.classList.remove('is-channeling'));

      if (hudStageEl) hudStageEl.textContent = appliedOk ? this.t(`已切换生效 · ${heatLabel}`, `Applied · ${heatLabel}`) : this.t('写入未生效', 'Not applied');
      if (miniLblEl) miniLblEl.textContent = appliedOk ? this.t(`✓ 已切换至 ${finalLabel}`, `✓ Switched to ${finalLabel}`) : this.t('切换未生效，请重试', 'Switch failed, please retry');
      if (btnLblEl) btnLblEl.textContent = appliedOk ? this.t('已生效 ✓', 'Applied ✓') : this.t('未生效', 'Failed');

      if (appliedOk) {
        this.currentSelectedLabel = finalLabel;
        this.activeBadgeSymbol = target.symbol;
        this.activeModelTitle = finalLabel;
        this.updateActivePill();
        this.triggerStarResonance();
      }

      const statusNote = !appliedOk
        ? this.t('未能写入宿主模型状态（请重试或改用原生列表）', 'Could not apply model to host (retry or use native menu)')
        : this.t(`已切换生效 · 思考：${heatLabel}`, `Applied · Effort: ${heatLabel}`);
      this.showBirthToast({ ...target, name: finalLabel }, statusNote);

      this.flask?.update(
        {
          level: 0.56,
          color: target.color,
          accentColor: target.accent,
          agitation: 0.18,
          bubbleRate: 0.25,
          steamRate: 0
        },
        appliedOk ? 1.0 : 0
      );
      if (appliedOk && this.vialAnimated) this.launchPrismSparkles(swColor, swAccent);

      // 完成态停留展示（720ms / 双击 560ms）后以 220ms 优雅淡出自动关闭
      if (appliedOk && this.callbacks?.onClose) {
        this.autoCloseTimer = window.setTimeout(() => {
          this.panelEl.classList.add('is-closing');
          this.autoCloseTimer = window.setTimeout(() => {
            this.autoCloseTimer = null;
            this.callbacks?.onClose?.();
          }, 220);
        }, instant ? 560 : 760);
      } else {
        this.autoCloseTimer = window.setTimeout(() => {
          this.autoCloseTimer = null;
          this.brewBtnEl.classList.remove('is-progressing', 'is-done');
          this.brewBtnEl.textContent = this.actionLabel;
          this.targetPreviewEl.classList.remove('is-switching');
          this.cancelAutoClose();
        }, 1200);
      }
    };

    const startTs = performance.now();
    renderProgress(0);
    // 定时器兜底保证低帧率或无头环境下也必准时冲线完成
    this.switchGuardTimer = window.setTimeout(() => finishSwitch(), durationMs + 40);

    const step = (now: number) => {
      if (committed) return;
      const p = (now - startTs) / durationMs;
      if (p >= 1) {
        finishSwitch();
        return;
      }
      renderProgress(p);
      this.switchRaf = requestAnimationFrame(step);
    };
    this.switchRaf = requestAnimationFrame(step);
  }

  private launchPrismSparkles(primary: string, secondary: string): void {
    const mouth = this.flask?.getMouthClientPoint();
    if (!mouth) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'mlab-boom-canvas';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return;
    }

    const palette = [primary, secondary, '#ffffff', '#38bdf8', '#c084fc'];
    const particles = Array.from({ length: 44 }, () => {
      const ang = -Math.PI * 0.12 - Math.random() * Math.PI * 0.76;
      const spd = 130 + Math.random() * 260;
      return {
        x: mouth.x + (Math.random() - 0.5) * 20,
        y: mouth.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: 2.2 + Math.random() * 3.6,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 1
      };
    });

    const startTs = performance.now();
    let lastTs = startTs;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      let alive = 0;
      for (const p of particles) {
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= 1.2 * dt;
        if (p.life <= 0) continue;
        alive++;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (alive > 0 && now - startTs < 1100) requestAnimationFrame(tick);
      else canvas.remove();
    };
    requestAnimationFrame(tick);
  }

  private updateActivePill(): void {
    this.activeSymEl.textContent = this.activeBadgeSymbol;
    this.activeNameEl.textContent = this.activeModelTitle;
    const tone =
      this.bindingBySymbol.get(this.activeBadgeSymbol)?.tone ||
      FEATURED_BY_SYMBOL.get(this.activeBadgeSymbol)?.tone ||
      'mint';
    this.activeSymEl.className = `mlab-cur-sym tone-${tone}`;
    this.activePillEl.className = `mlab-cur-pill tone-${tone}`;
    this.panelEl.dataset.tone = tone;
    this.syncCurrentModelCell();
  }

  private showBirthToast(outcome: BrewOutcome, customSub?: string): void {
    const heatName = HEAT_SPECS.find((h) => h.id === outcome.appliedHeat)?.label || outcome.appliedHeat;
    const sub = customSub || this.t(`思考等级：${heatName}`, `Thinking effort: ${heatName}`);

    this.toastEl.innerHTML = `
      <div class="mlab-toast-badge tone-${outcome.tone}">${outcome.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${esc(outcome.name)}</div>
        <div class="mlab-toast-sub">${esc(sub)}</div>
      </div>
    `;
    this.toastEl.hidden = false;
    this.toastEl.classList.add('is-visible');
    window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
      window.setTimeout(() => {
        this.toastEl.hidden = true;
      }, 240);
    }, 2200);
  }

  private triggerExplosiveReset(reason: string): void {
    const panelRect = this.panelEl.getBoundingClientRect();
    const shards: Array<{
      x: number; y: number; w: number; h: number;
      vx: number; vy: number; rot: number; vrot: number; tilt: number; vtilt: number;
      color: string; text: string;
    }> = [];

    const cx = panelRect.left + panelRect.width * 0.5;
    const cy = panelRect.top + panelRect.height * 0.58;

    for (const node of this.panelEl.querySelectorAll<HTMLElement>('.mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn')) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const dx = r.left + r.width / 2 - cx;
      const dy = r.top + r.height / 2 - cy;
      const dist = Math.max(18, Math.hypot(dx, dy));
      const speed = 360 + Math.random() * 560;
      shards.push({
        x: r.left, y: r.top, w: r.width, h: r.height,
        vx: (dx / dist) * speed + (Math.random() - 0.5) * 220,
        vy: (dy / dist) * speed - 240 - Math.random() * 240,
        rot: 0, vrot: (Math.random() - 0.5) * 14,
        tilt: Math.random() * Math.PI, vtilt: 6 + Math.random() * 10,
        color: getComputedStyle(node).backgroundColor || '#22242b',
        text: (node.textContent || '').trim().slice(0, 6)
      });
    }

    const sparks = Array.from({ length: 64 }, () => {
      const ang = Math.random() * Math.PI * 2;
      const spd = 200 + Math.random() * 680;
      return {
        x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 120,
        life: 0.7 + Math.random() * 0.65,
        color: Math.random() > 0.4 ? '#fde047' : '#fb7185'
      };
    });

    const smokes = Array.from({ length: 28 }, () => ({
      x: cx + (Math.random() - 0.5) * 200, y: cy + (Math.random() - 0.5) * 90,
      vx: (Math.random() - 0.5) * 50, vy: -26 - Math.random() * 52,
      r: 34 + Math.random() * 68, alpha: 0.42 + Math.random() * 0.28, warm: Math.random() > 0.65
    }));

    const canvas = document.createElement('canvas');
    canvas.className = 'mlab-boom-canvas';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    this.panelEl.style.transition = 'none';
    this.panelEl.style.opacity = '0';

    if (!ctx) {
      this.finishExplosiveReset(reason);
      canvas.remove();
      return;
    }

    const startTs = performance.now();
    let lastTs = startTs;
    const totalMs = 1350;

    const tick = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (elapsed < 180) {
        const a = (1 - elapsed / 180) * 0.45;
        const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 240);
        g.addColorStop(0, `rgba(255, 248, 210, ${a})`);
        g.addColorStop(0.4, `rgba(251, 113, 133, ${a * 0.7})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
      }

      for (const sm of smokes) {
        sm.x += sm.vx * dt;
        sm.y += sm.vy * dt;
        sm.r += 34 * dt;
        sm.alpha = Math.max(0, sm.alpha - 0.36 * dt);
        if (sm.alpha <= 0) continue;
        const g = ctx.createRadialGradient(sm.x, sm.y, 2, sm.x, sm.y, sm.r);
        g.addColorStop(0, sm.warm ? `rgba(251, 146, 60, ${sm.alpha * 0.65})` : `rgba(120, 128, 148, ${sm.alpha})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const fade = elapsed > 900 ? Math.max(0, 1 - (elapsed - 900) / 450) : 1;
      for (const s of shards) {
        s.vy += 1180 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vrot * dt;
        s.tilt += s.vtilt * dt;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
        ctx.rotate(s.rot);
        ctx.scale(1, Math.max(0.25, Math.abs(Math.cos(s.tilt))));
        ctx.fillStyle = s.color;
        ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);
        if (s.text) {
          ctx.fillStyle = '#fff';
          ctx.font = '600 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(s.text, 0, 0);
        }
        ctx.restore();
      }

      for (const sp of sparks) {
        sp.vy += 680 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= 1.25 * dt;
        if (sp.life <= 0) continue;
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      if (elapsed < totalMs) {
        requestAnimationFrame(tick);
      } else {
        canvas.remove();
        this.finishExplosiveReset(reason);
      }
    };
    requestAnimationFrame(tick);
  }

  private finishExplosiveReset(reason: string): void {
    this.slots = [];
    this.brewing = false;
    this.renderSlots();
    this.applyHeatUi('low', false);
    this.syncFlaskFromSlots(false);
    this.panelEl.classList.remove('is-overload-shake', 'is-detonating');
    this.flaskSlotEl.classList.remove('is-detonating');
    this.panelEl.style.transition = 'opacity 260ms ease';
    this.panelEl.style.opacity = '1';
    this.brewBtnEl.textContent = this.actionLabel;
    this.brewBtnEl.classList.remove('is-brewing');
    this.refreshPreviewAndHeatSupport();
    this.showBirthToast(
      {
        symbol: 'H',
        name: this.t('实验台过载重置', 'Lab overload reset'),
        appliedHeat: 'low',
        tone: 'mint',
        color: '#3cc69e',
        accent: '#7be8c7'
      },
      this.t(`触发原因：${reason} · 已安全清空配方`, `Cause: ${reason} · Recipe safely cleared`)
    );
  }
}
