// 净室复刻并增强 Gemini 4 Model Lab 118 格标准元素周期表炼金选择器
// 特性：格点涟漪波、抛物线液滴、Heat 炉火色温联动、成功星屑粒子、乱选/失稳配方多阶段 2D Canvas 爆炸特效

import type { ModelQuotaItem } from '../shared/types.js';
import { ErlenmeyerFlaskController } from './flask-vial.js';

export type HeatLevel = 'low' | 'medium' | 'high';

interface ChemicalElement {
  z: number;
  symbol: string;
  name: string;
  row: number; // 1..7 主表, 8=镧系, 9=锕系
  col: number; // 1..18
  family: 'core' | 'alkali' | 'halogen' | 'noble' | 'radioactive' | 'metal' | 'other';
  radioactive?: boolean;
  heavy?: boolean;
}

export interface FeaturedElementSpec {
  symbol: string;
  tone: 'mint' | 'violet' | 'coral' | 'amber';
  color: string;
  accent: string;
  displayName: string;
  matchRegex: RegExp;
}

const FEATURED_SPECS: FeaturedElementSpec[] = [
  { symbol: 'H', tone: 'mint', color: '#3cc69e', accent: '#7be8c7', displayName: 'Hydrogen · Flash Lite', matchRegex: /flash[-_\s]?lite|hydrogen/i },
  { symbol: 'He', tone: 'mint', color: '#22d3ee', accent: '#7dd3fc', displayName: 'Helium · Fast', matchRegex: /helium|2\.5.*flash/i },
  { symbol: 'C', tone: 'violet', color: '#a46ff2', accent: '#d2b4ff', displayName: 'Carbon · Claude', matchRegex: /claude|sonnet|opus/i },
  { symbol: 'Ne', tone: 'coral', color: '#e36e45', accent: '#f7a588', displayName: 'Neon · Gemini 4 Pro', matchRegex: /neon|pro/i },
  { symbol: 'Ar', tone: 'mint', color: '#3cc69e', accent: '#7be8c7', displayName: 'Argon · Gemini 4 Flash', matchRegex: /argon|flash/i },
  { symbol: 'Kr', tone: 'violet', color: '#a478f0', accent: '#cfb6ff', displayName: 'Krypton · Reasoning', matchRegex: /krypton|opus|thinking|high/i },
  { symbol: 'Xe', tone: 'amber', color: '#f4c86a', accent: '#fae0a0', displayName: 'Xenon · GPT / 3P', matchRegex: /gpt|o3|o4|xenon/i }
];

const FEATURED_SYMBOLS = new Set(FEATURED_SPECS.map((s) => s.symbol));
const ALKALI_SYMBOLS = new Set(['Li', 'Na', 'K', 'Rb', 'Cs', 'Fr']);
const HALOGEN_SYMBOLS = new Set(['F', 'Cl', 'Br', 'I', 'At', 'Ts']);
const NOBLE_SYMBOLS = new Set(['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn', 'Og']);
const RADIOACTIVE_SYMBOLS = new Set(['U', 'Pu', 'Th', 'Ra', 'Po', 'Rn', 'Ac', 'Np', 'Am', 'Cm', 'Bk', 'Cf', 'Es', 'Fm', 'Md', 'No', 'Lr', 'Fr', 'Rf', 'Db', 'Sg', 'Bh', 'Hs', 'Mt', 'Ds', 'Rg', 'Cn', 'Nh', 'Fl', 'Mc', 'Lv', 'Ts', 'Og']);
const HEAVY_CATALYSTS = new Set(['Au', 'Fe', 'Pt', 'Hg', 'Pb', 'Os', 'Ir', 'W', 'Cu', 'Zn']);

function classifyFamily(s: string): ChemicalElement['family'] {
  if (RADIOACTIVE_SYMBOLS.has(s)) return 'radioactive';
  if (FEATURED_SYMBOLS.has(s)) return 'core';
  if (ALKALI_SYMBOLS.has(s)) return 'alkali';
  if (HALOGEN_SYMBOLS.has(s)) return 'halogen';
  if (NOBLE_SYMBOLS.has(s)) return 'noble';
  if (HEAVY_CATALYSTS.has(s)) return 'metal';
  return 'other';
}

function mk(z: number, symbol: string, name: string, row: number, col: number): ChemicalElement {
  return {
    z,
    symbol,
    name,
    row,
    col,
    family: classifyFamily(symbol),
    radioactive: RADIOACTIVE_SYMBOLS.has(symbol),
    heavy: HEAVY_CATALYSTS.has(symbol)
  };
}

const ELEMENTS: ChemicalElement[] = [
  mk(1, 'H', 'Hydrogen', 1, 1),
  mk(2, 'He', 'Helium', 1, 18),
  mk(3, 'Li', 'Lithium', 2, 1),
  mk(4, 'Be', 'Beryllium', 2, 2),
  mk(5, 'B', 'Boron', 2, 13),
  mk(6, 'C', 'Carbon', 2, 14),
  mk(7, 'N', 'Nitrogen', 2, 15),
  mk(8, 'O', 'Oxygen', 2, 16),
  mk(9, 'F', 'Fluorine', 2, 17),
  mk(10, 'Ne', 'Neon', 2, 18),
  mk(11, 'Na', 'Sodium', 3, 1),
  mk(12, 'Mg', 'Magnesium', 3, 2),
  mk(13, 'Al', 'Aluminium', 3, 13),
  mk(14, 'Si', 'Silicon', 3, 14),
  mk(15, 'P', 'Phosphorus', 3, 15),
  mk(16, 'S', 'Sulfur', 3, 16),
  mk(17, 'Cl', 'Chlorine', 3, 17),
  mk(18, 'Ar', 'Argon', 3, 18),
  ...(['K','Ca','Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr'] as const).map((s, i) => mk(19 + i, s, s, 4, i + 1)),
  ...(['Rb','Sr','Y','Zr','Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe'] as const).map((s, i) => mk(37 + i, s, s, 5, i + 1)),
  mk(55, 'Cs', 'Cesium', 6, 1),
  mk(56, 'Ba', 'Barium', 6, 2),
  ...(['Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl','Pb','Bi','Po','At','Rn'] as const).map((s, i) => mk(72 + i, s, s, 6, i + 4)),
  mk(87, 'Fr', 'Francium', 7, 1),
  mk(88, 'Ra', 'Radium', 7, 2),
  ...(['Rf','Db','Sg','Bh','Hs','Mt','Ds','Rg','Cn','Nh','Fl','Mc','Lv','Ts','Og'] as const).map((s, i) => mk(104 + i, s, s, 7, i + 4)),
  ...(['La','Ce','Pr','Nd','Pm','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu'] as const).map((s, i) => mk(57 + i, s, s, 8, i + 3)),
  ...(['Ac','Th','Pa','U','Np','Pu','Am','Cm','Bk','Cf','Es','Fm','Md','No','Lr'] as const).map((s, i) => mk(89 + i, s, s, 9, i + 3))
];

const FEATURED_BY_SYMBOL = new Map(FEATURED_SPECS.map((s) => [s.symbol, s]));

interface StabilityAnalysis {
  unstable: boolean;
  level: 'calm' | 'volatile' | 'critical';
  reason: string;
}

interface BrewOutcome {
  symbol: string;
  name: string;
  tone: 'mint' | 'violet' | 'coral' | 'amber';
  color: string;
  accent: string;
  matchedModel?: ModelQuotaItem;
  explosive?: boolean;
  explodeReason?: string;
}

export class ModelLabWidget {
  private models: ModelQuotaItem[] = [];
  private modelBySymbol = new Map<string, ModelQuotaItem>();
  private slots: ChemicalElement[] = [];
  private heat: HeatLevel = 'low';
  private brewing = false;
  private activeBadgeSymbol = 'H';
  private activeModelTitle = 'Hydrogen';
  private flask: ErlenmeyerFlaskController | null = null;
  private vialAnimated = true;
  private cellByCoord = new Map<string, HTMLButtonElement>();

  private readonly panelEl: HTMLElement;
  private readonly badgeBtnEl: HTMLButtonElement;
  private readonly recessSubEl: HTMLElement;
  private readonly recessTitleEl: HTMLElement;
  private readonly slotsEl: HTMLElement;
  private readonly brewBtnEl: HTMLButtonElement;
  private readonly toastEl: HTMLElement;
  private readonly stabilityPillEl: HTMLElement;
  private readonly flaskSlotEl: HTMLElement;

  constructor(
    container: HTMLElement,
    private readonly callbacks?: {
      onModelPicked?: (modelName: string, heat: HeatLevel) => void;
    }
  ) {
    container.innerHTML = `
      <div class="mlab-shell">
        <div class="mlab-trigger-bar">
          <div class="mlab-trigger-left">
            <span class="mlab-sparkle" aria-hidden="true">✦</span>
            <span class="mlab-trigger-label">Model lab · 118 格元素周期表配额实验台</span>
          </div>
          <div class="mlab-trigger-right">
            <span class="mlab-stability-pill is-calm">状态：稳定</span>
            <button type="button" class="mlab-active-pill" title="当前实验台激活模型">
              <span class="mlab-pill-sym">H</span>
              <span class="mlab-pill-name">Hydrogen</span>
              <span class="mlab-pill-caret">∨</span>
            </button>
          </div>
        </div>

        <div class="mlab-panel" data-heat="low" data-stability="calm">
          <div class="mlab-panel-head">
            <span class="mlab-sparkle">✦</span>
            <span class="mlab-head-title">Model lab</span>
            <span class="mlab-head-hint">亮色元素对应本机真实模型余量 · 乱选多颗或剧烈组合点 Brew 将引爆实验台</span>
          </div>

          <div class="mlab-table-wrap">
            <div class="mlab-grid mlab-main-grid">
              <div class="mlab-recess">
                <div class="mlab-recess-brand">Gemini 4</div>
                <div class="mlab-recess-sub">悬停亮色元素查看真实模型额度 · 点击元素激发涟漪并投料</div>
              </div>
            </div>
            <div class="mlab-grid mlab-f-grid"></div>
          </div>

          <div class="mlab-console">
            <div class="mlab-flask-slot" data-heat="low">
              <div class="mlab-burner-glow" aria-hidden="true"></div>
              <div class="mlab-flask-mount"></div>
            </div>
            <div class="mlab-controls">
              <div class="mlab-slots-row" aria-label="元素配方槽位"></div>
              <div class="mlab-heat-row">
                <span class="mlab-heat-label">Heat</span>
                <div class="mlab-heat-seg" role="group" aria-label="推理力度">
                  <button type="button" class="mlab-heat-btn is-active" data-heat="low">Low</button>
                  <button type="button" class="mlab-heat-btn" data-heat="medium">Medium</button>
                  <button type="button" class="mlab-heat-btn" data-heat="high">High</button>
                </div>
                <button type="button" class="mlab-chaos-btn" title="随机乱选 5 颗不稳定元素触发炸炉">🎲 乱配</button>
                <button type="button" class="mlab-clear-btn" title="清空配方槽">清空</button>
              </div>
            </div>
            <div class="mlab-action-col">
              <button type="button" class="mlab-brew-btn" data-heat="low">Brew</button>
            </div>
          </div>

          <div class="mlab-birth-toast" hidden></div>
        </div>
      </div>
    `;

    this.panelEl = container.querySelector('.mlab-panel') as HTMLElement;
    this.badgeBtnEl = container.querySelector('.mlab-active-pill') as HTMLButtonElement;
    this.stabilityPillEl = container.querySelector('.mlab-stability-pill') as HTMLElement;
    this.recessTitleEl = container.querySelector('.mlab-recess-brand') as HTMLElement;
    this.recessSubEl = container.querySelector('.mlab-recess-sub') as HTMLElement;
    this.slotsEl = container.querySelector('.mlab-slots-row') as HTMLElement;
    this.brewBtnEl = container.querySelector('.mlab-brew-btn') as HTMLButtonElement;
    this.toastEl = container.querySelector('.mlab-birth-toast') as HTMLElement;
    this.flaskSlotEl = container.querySelector('.mlab-flask-slot') as HTMLElement;

    const flaskMount = container.querySelector('.mlab-flask-mount') as HTMLElement;
    this.flask = new ErlenmeyerFlaskController(flaskMount, 'mlab');

    this.buildGrid();
    this.renderSlots();
    this.bindControls();
  }

  setAnimated(enabled: boolean): void {
    this.vialAnimated = enabled;
    this.flask?.setAnimated(enabled);
  }

  setModels(models: ModelQuotaItem[]): void {
    this.models = models;
    this.modelBySymbol.clear();
    for (const spec of FEATURED_SPECS) {
      const hit = models.find((m) => spec.matchRegex.test(`${m.label} ${m.modelId}`));
      if (hit) this.modelBySymbol.set(spec.symbol, hit);
    }
    this.refreshElementBadges();
  }

  destroy(): void {
    this.flask?.destroy();
  }

  private evaluateStability(): StabilityAnalysis {
    const count = this.slots.length;
    if (count === 0) {
      return { unstable: false, level: 'calm', reason: '稳定' };
    }

    const radioCount = this.slots.filter((e) => e.radioactive).length;
    const nonCoreCount = this.slots.filter((e) => !FEATURED_SYMBOLS.has(e.symbol)).length;
    const hasAlkali = this.slots.some((e) => ALKALI_SYMBOLS.has(e.symbol));
    const hasHalogenOrWater = this.slots.some((e) => HALOGEN_SYMBOLS.has(e.symbol) || e.symbol === 'H' || e.symbol === 'O');
    const uniqueSymbols = new Set(this.slots.map((e) => e.symbol)).size;
    const uniqueFamilies = new Set(this.slots.map((e) => e.family)).size;

    // 1. 强剧烈化学反应 / 放射性临界
    if (radioCount >= 2 || (radioCount >= 1 && this.heat === 'high' && count >= 2)) {
      return { unstable: true, level: 'critical', reason: '放射性临界过载' };
    }
    if (hasAlkali && hasHalogenOrWater) {
      return { unstable: true, level: 'critical', reason: '碱金属与卤素/氢氧剧烈放热' };
    }
    // 2. 乱选多颗混杂元素（核心用户诉求：乱选即可触发爆炸！）
    if (nonCoreCount >= 3 || (count >= 4 && uniqueSymbols >= 3 && nonCoreCount >= 2)) {
      return { unstable: true, level: 'critical', reason: '混杂元素晶格坍塌' };
    }
    if (count >= 4 && uniqueFamilies >= 3) {
      return { unstable: true, level: 'critical', reason: '多族元素交叉失稳' };
    }
    if (nonCoreCount >= 2 || radioCount === 1) {
      return { unstable: false, level: 'volatile', reason: '反应活跃 · 再添异族元素将失稳' };
    }
    return { unstable: false, level: 'calm', reason: '配方稳定' };
  }

  private updateStabilityUi(): StabilityAnalysis {
    const st = this.evaluateStability();
    this.panelEl.dataset.stability = st.level;
    this.brewBtnEl.classList.toggle('is-danger', st.unstable);

    if (!this.brewing) {
      this.brewBtnEl.textContent = st.unstable ? 'Brew ⚡' : 'Brew';
    }

    this.stabilityPillEl.className = `mlab-stability-pill is-${st.level}`;
    if (st.level === 'critical') {
      this.stabilityPillEl.textContent = `⚠ 失稳：${st.reason}`;
      this.recessTitleEl.textContent = '⚡ 警告：配方失稳';
      this.recessSubEl.textContent = `${st.reason} · 点击 Brew 将触发实验台爆炸！`;
    } else if (st.level === 'volatile') {
      this.stabilityPillEl.textContent = `状态：${st.reason}`;
    } else {
      this.stabilityPillEl.textContent = `状态：${st.reason}`;
    }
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

    for (const el of ELEMENTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mlab-cell';
      btn.dataset.symbol = el.symbol;
      btn.textContent = el.symbol;

      const spec = FEATURED_BY_SYMBOL.get(el.symbol);
      if (spec && (el.symbol === 'H' || el.symbol === 'C' || el.symbol === 'Ar' || el.symbol === 'Ne' || el.symbol === 'Kr')) {
        btn.classList.add('is-featured', `tone-${spec.tone}`);
      } else if (el.radioactive) {
        btn.classList.add('is-radioactive');
      }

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
      btn.addEventListener('mouseenter', () => this.onHoverElement(el));
      btn.addEventListener('focus', () => this.onHoverElement(el));
      btn.addEventListener('click', () => this.onPickElement(el, btn));
    }

    this.panelEl.querySelector('.mlab-table-wrap')?.addEventListener('mouseleave', () => {
      const st = this.evaluateStability();
      if (st.level === 'critical') {
        this.recessTitleEl.textContent = '⚡ 警告：配方失稳';
        this.recessSubEl.textContent = `${st.reason} · 点击 Brew 将触发实验台爆炸！`;
      } else {
        this.recessTitleEl.textContent = 'Gemini 4';
        this.recessSubEl.textContent = this.models.length > 0
          ? `已同步本机 ${this.models.length} 个模型真实余量 · 悬停元素查看`
          : '悬停亮色元素查看模型 · 乱选多颗元素可触发炸炉';
      }
    });
  }

  private refreshElementBadges(): void {
    const cells = this.panelEl.querySelectorAll<HTMLButtonElement>('.mlab-cell');
    for (const cell of cells) {
      const sym = cell.dataset.symbol || '';
      const matched = this.modelBySymbol.get(sym);
      if (matched) {
        const pct = matched.remainingPercent !== null ? `${matched.remainingPercent}%` : '未知';
        cell.title = `${sym} → ${matched.label} (剩余 ${pct})`;
      } else {
        cell.title = sym;
      }
    }
    this.recessSubEl.textContent = this.models.length > 0
      ? `已同步本机 ${this.models.length} 个模型真实余量 · 乱选多颗元素点 Brew 可引爆`
      : '点击任意元素投料至下方烧瓶';
  }

  private triggerGridRipple(origin: ChemicalElement): void {
    if (!this.vialAnimated) return;
    for (const el of ELEMENTS) {
      if (el.symbol === origin.symbol) continue;
      const dist = Math.hypot(el.row - origin.row, el.col - origin.col);
      if (dist > 3.2) continue;
      const targetBtn = this.cellByCoord.get(`${el.row}:${el.col}`);
      if (!targetBtn) continue;
      const delay = Math.round(dist * 42);
      window.setTimeout(() => {
        targetBtn.classList.add('is-ripple-pulse');
        window.setTimeout(() => targetBtn.classList.remove('is-ripple-pulse'), 280);
      }, delay);
    }
  }

  private onHoverElement(el: ChemicalElement): void {
    const spec = FEATURED_BY_SYMBOL.get(el.symbol);
    const matched = this.modelBySymbol.get(el.symbol);
    if (matched) {
      const pctText = matched.remainingPercent !== null ? `剩余 ${matched.remainingPercent}%` : '余量未知';
      this.recessTitleEl.textContent = `${el.symbol} · ${matched.label}`;
      this.recessSubEl.textContent = `${pctText}${matched.tagTitle ? ` · ${matched.tagTitle}` : ''}`;
    } else if (spec) {
      this.recessTitleEl.textContent = `${el.symbol} · ${spec.displayName}`;
      this.recessSubEl.textContent = '推荐核心元素 · 点击投入配方槽';
    } else if (el.radioactive) {
      this.recessTitleEl.textContent = `${el.symbol} · #${el.z} ${el.name}`;
      this.recessSubEl.textContent = '☢ 放射性超重元素 · 极易引发临界炸炉';
    } else if (el.family === 'alkali' || el.family === 'halogen') {
      this.recessTitleEl.textContent = `${el.symbol} · #${el.z} ${el.name}`;
      this.recessSubEl.textContent = '🔥 高活性元素 · 混配易产生剧烈爆炸反应';
    } else {
      this.recessTitleEl.textContent = `${el.symbol} · #${el.z} ${el.name}`;
      this.recessSubEl.textContent = '点击投料 · 乱选 3+ 颗杂乱元素可触发爆炸特效';
    }
  }

  private onPickElement(el: ChemicalElement, cellBtn: HTMLButtonElement): void {
    if (this.brewing) return;
    if (this.slots.length >= 5) {
      this.slots.shift();
    }
    this.slots.push(el);

    cellBtn.classList.add('is-picked-flash');
    window.setTimeout(() => cellBtn.classList.remove('is-picked-flash'), 240);
    this.triggerGridRipple(el);

    const spec = FEATURED_BY_SYMBOL.get(el.symbol);
    const dropColor = el.radioactive
      ? '#c8c946'
      : el.family === 'alkali'
        ? '#fb7185'
        : el.family === 'halogen'
          ? '#38bdf8'
          : spec?.color || '#8aa4d6';

    if (this.vialAnimated) {
      this.launchParabolaDrop(cellBtn, el.symbol, dropColor, () => {
        this.syncFlaskFromSlots(true);
      });
    } else {
      this.syncFlaskFromSlots(false);
    }

    this.renderSlots();
    this.updateStabilityUi();
  }

  private fillRandomChaos(): void {
    if (this.brewing) return;
    this.slots = [];
    const pool = ELEMENTS.filter((e) => !FEATURED_SYMBOLS.has(e.symbol));
    const picks: ChemicalElement[] = [];
    for (let i = 0; i < 5; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      picks.push(pool[idx]);
    }
    // 依次错峰投料飞入烧瓶
    picks.forEach((el, idx) => {
      window.setTimeout(() => {
        if (this.brewing) return;
        const btn = this.cellByCoord.get(`${el.row}:${el.col}`);
        if (btn) this.onPickElement(el, btn);
      }, idx * 95);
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
    const totalMs = 370;
    const ctrlX = (sx + tx) * 0.5;
    const ctrlY = Math.min(sy, ty) - 48;

    const animate = (now: number) => {
      const t = Math.min(1, (now - startTs) / totalMs);
      if (t < 0.24) {
        const p = t / 0.24;
        flyer.style.transform = `translate(-50%, -50%) scale(${1 + p * 0.18}) rotate(${p * 14}deg)`;
        flyer.style.borderRadius = '6px';
      } else {
        const u = (t - 0.24) / 0.76;
        const ease = 1 - Math.pow(1 - u, 2.2);
        const inv = 1 - ease;
        const x = inv * inv * sx + 2 * inv * ease * ctrlX + ease * ease * tx;
        const y = inv * inv * sy + 2 * inv * ease * ctrlY + ease * ease * ty;
        const scale = 1.18 - ease * 0.72;
        flyer.style.left = `${x}px`;
        flyer.style.top = `${y}px`;
        flyer.style.transform = `translate(-50%, -50%) scale(${scale})`;
        flyer.style.borderRadius = `${6 + ease * 20}px`;
        if (ease > 0.35) flyer.textContent = '';
      }

      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        flyer.remove();
        onLand();
      }
    };
    requestAnimationFrame(animate);
  }

  private syncFlaskFromSlots(withSplash: boolean): void {
    const count = this.slots.length;
    const st = this.evaluateStability();
    const level = count === 0 ? 0.14 : Math.min(0.78, 0.16 + count * 0.115);

    let color = '#3cc69e';
    let accent = '#7be8c7';
    if (st.level === 'critical') {
      color = '#d9c638';
      accent = '#f7fa8c';
    } else if (st.level === 'volatile') {
      color = '#f59e0b';
      accent = '#fde68a';
    } else if (count > 0) {
      const last = this.slots[count - 1];
      const spec = FEATURED_BY_SYMBOL.get(last.symbol);
      if (spec) {
        color = spec.color;
        accent = spec.accent;
      } else {
        color = '#6e8ec8';
        accent = '#a4c2f4';
      }
    }

    this.flask?.update(
      {
        level,
        color,
        accentColor: accent,
        agitation: st.level === 'critical' ? 0.65 : st.level === 'volatile' ? 0.35 : 0.14,
        bubbleRate: st.level === 'critical' ? 0.85 : st.level === 'volatile' ? 0.45 : 0.16,
        steamRate: st.level === 'critical' ? 0.72 : st.level === 'volatile' ? 0.28 : 0
      },
      withSplash ? 0.8 : 0
    );
    if (withSplash) this.flask?.splash(0.85);
  }

  private renderSlots(): void {
    const html: string[] = [];
    for (let i = 0; i < 5; i++) {
      const item = this.slots[i];
      if (!item) {
        html.push('<div class="mlab-slot is-empty"></div>');
      } else {
        const spec = FEATURED_BY_SYMBOL.get(item.symbol);
        const cls = item.radioactive
          ? 'tone-radio'
          : spec
            ? `tone-${spec.tone}`
            : item.family === 'alkali'
              ? 'tone-coral'
              : 'tone-neutral';
        html.push(
          `<button type="button" class="mlab-slot is-filled ${cls}" data-slot-idx="${i}" title="点击移除 ${item.symbol}">${item.symbol}</button>`
        );
      }
    }
    this.slotsEl.innerHTML = html.join('');
    for (const btn of this.slotsEl.querySelectorAll<HTMLButtonElement>('.mlab-slot.is-filled')) {
      btn.addEventListener('click', () => {
        if (this.brewing) return;
        const idx = Number(btn.dataset.slotIdx);
        if (Number.isInteger(idx)) {
          this.slots.splice(idx, 1);
          this.renderSlots();
          this.syncFlaskFromSlots(false);
          this.updateStabilityUi();
        }
      });
    }
  }

  private bindControls(): void {
    const heatButtons = this.panelEl.querySelectorAll<HTMLButtonElement>('.mlab-heat-btn');
    for (const btn of heatButtons) {
      btn.addEventListener('click', () => {
        if (this.brewing) return;
        const next = (btn.dataset.heat as HeatLevel) || 'low';
        this.heat = next;
        this.panelEl.dataset.heat = next;
        this.brewBtnEl.dataset.heat = next;
        this.flaskSlotEl.dataset.heat = next;
        for (const b of heatButtons) {
          b.classList.toggle('is-active', b.dataset.heat === next);
        }
        this.syncFlaskFromSlots(false);
        this.updateStabilityUi();
      });
    }

    this.panelEl.querySelector('.mlab-chaos-btn')?.addEventListener('click', () => {
      this.fillRandomChaos();
    });

    this.panelEl.querySelector('.mlab-clear-btn')?.addEventListener('click', () => {
      if (this.brewing) return;
      this.slots = [];
      this.renderSlots();
      this.syncFlaskFromSlots(false);
      this.updateStabilityUi();
    });

    this.brewBtnEl.addEventListener('click', () => {
      if (this.brewing) return;
      this.runBrew();
    });
  }

  private resolveBrewOutcome(): BrewOutcome {
    const st = this.evaluateStability();
    if (st.unstable) {
      return {
        symbol: 'H',
        name: '实验室紧急重置 · Hydrogen',
        tone: 'mint',
        color: '#dec952',
        accent: '#f7fa8c',
        explosive: true,
        explodeReason: st.reason
      };
    }

    const symbols = this.slots.map((s) => s.symbol);
    if (symbols.includes('Ar') && this.heat === 'high') {
      const m = this.modelBySymbol.get('Kr') || this.modelBySymbol.get('C');
      return {
        symbol: 'Kr',
        name: m?.label || 'Gemini 4 Krypton',
        tone: 'violet',
        color: '#a07df2',
        accent: '#d0bcff',
        matchedModel: m
      };
    }

    if (symbols.includes('C') || symbols.includes('Ne')) {
      const m = this.modelBySymbol.get('Ne') || this.modelBySymbol.get('C');
      return {
        symbol: 'Ne',
        name: m?.label || 'Gemini 4 Neon',
        tone: 'coral',
        color: '#de663e',
        accent: '#f7a588',
        matchedModel: m
      };
    }

    if (symbols.includes('Xe')) {
      const m = this.modelBySymbol.get('Xe');
      return {
        symbol: 'Xe',
        name: m?.label || 'Xenon · 3P Pool',
        tone: 'amber',
        color: '#e6b85c',
        accent: '#fae0a0',
        matchedModel: m
      };
    }

    const fallback = this.modelBySymbol.get('Ar') || this.modelBySymbol.get('H');
    return {
      symbol: this.heat === 'high' ? 'Ne' : 'Ar',
      name: fallback?.label || (this.heat === 'high' ? 'Gemini 4 Neon' : 'Gemini 4 Argon'),
      tone: this.heat === 'high' ? 'coral' : 'mint',
      color: this.heat === 'high' ? '#de663e' : '#3cc69e',
      accent: this.heat === 'high' ? '#f7a588' : '#7be8c7',
      matchedModel: fallback
    };
  }

  private runBrew(): void {
    this.brewing = true;
    const outcome = this.resolveBrewOutcome();
    const isHigh = this.heat === 'high';

    this.brewBtnEl.textContent = outcome.explosive ? 'Overloading!!' : 'Brewing...';
    this.brewBtnEl.classList.add('is-brewing');

    if (outcome.explosive) {
      this.panelEl.classList.add('is-overload-shake');
    }

    this.flask?.update(
      {
        level: Math.max(0.48, Math.min(0.78, 0.3 + this.slots.length * 0.095)),
        color: outcome.explosive ? '#ef4444' : isHigh ? '#88b3e8' : '#e57a96',
        accentColor: outcome.explosive ? '#facc15' : isHigh ? '#c2dcff' : '#f8b4c7',
        agitation: outcome.explosive ? 1.0 : isHigh ? 0.92 : 0.48,
        bubbleRate: outcome.explosive ? 1.0 : isHigh ? 0.95 : 0.62,
        steamRate: outcome.explosive ? 1.0 : isHigh ? 0.9 : 0.14
      },
      1.0
    );

    const durationMs = outcome.explosive ? 900 : 1350;
    window.setTimeout(() => {
      if (outcome.explosive) {
        this.panelEl.classList.remove('is-overload-shake');
        this.triggerExplosiveReset(outcome.explodeReason || '未知不稳定反应');
        return;
      }

      this.brewing = false;
      this.brewBtnEl.textContent = 'Brew';
      this.brewBtnEl.classList.remove('is-brewing');

      this.flask?.update({
        color: outcome.color,
        accentColor: outcome.accent,
        agitation: 0.12,
        bubbleRate: 0.18,
        steamRate: 0
      });

      this.activeBadgeSymbol = outcome.symbol;
      this.activeModelTitle = outcome.name;
      this.updateActivePill();
      this.showBirthToast(outcome);
      if (this.vialAnimated) {
        this.launchPrismSparkles(outcome.color, outcome.accent);
      }
      this.callbacks?.onModelPicked?.(outcome.name, this.heat);
    }, durationMs);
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
    const particles = Array.from({ length: 34 }, () => {
      const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const spd = 120 + Math.random() * 260;
      return {
        x: mouth.x + (Math.random() - 0.5) * 18,
        y: mouth.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: 2.2 + Math.random() * 3.5,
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
        p.life -= 1.05 * dt;
        if (p.life <= 0) continue;
        alive++;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (alive > 0 && now - startTs < 1400) {
        requestAnimationFrame(tick);
      } else {
        canvas.remove();
      }
    };
    requestAnimationFrame(tick);
  }

  private updateActivePill(): void {
    const symEl = this.badgeBtnEl.querySelector('.mlab-pill-sym');
    const nameEl = this.badgeBtnEl.querySelector('.mlab-pill-name');
    if (symEl) symEl.textContent = this.activeBadgeSymbol;
    if (nameEl) nameEl.textContent = this.activeModelTitle;
  }

  private showBirthToast(outcome: BrewOutcome, customSub?: string): void {
    const pct = outcome.matchedModel?.remainingPercent;
    const sub = customSub || (
      pct !== null && pct !== undefined
        ? `本机实时剩余 ${pct}% · Heat: ${this.heat.toUpperCase()}`
        : `Heat: ${this.heat.toUpperCase()}`
    );

    this.toastEl.innerHTML = `
      <div class="mlab-toast-badge tone-${outcome.tone}">${outcome.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${outcome.name}</div>
        <div class="mlab-toast-sub">${sub}</div>
      </div>
    `;
    this.toastEl.hidden = false;
    this.toastEl.classList.add('is-visible');
    window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
      window.setTimeout(() => {
        this.toastEl.hidden = true;
      }, 280);
    }, 2600);
  }

  private triggerExplosiveReset(reason: string): void {
    const panelRect = this.panelEl.getBoundingClientRect();
    const shards: Array<{
      x: number;
      y: number;
      w: number;
      h: number;
      vx: number;
      vy: number;
      rot: number;
      vrot: number;
      tilt: number;
      vtilt: number;
      color: string;
      text: string;
    }> = [];

    const cx = panelRect.left + panelRect.width * 0.5;
    const cy = panelRect.top + panelRect.height * 0.58;

    for (const node of this.panelEl.querySelectorAll<HTMLElement>('.mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn')) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const dx = r.left + r.width / 2 - cx;
      const dy = r.top + r.height / 2 - cy;
      const dist = Math.max(18, Math.hypot(dx, dy));
      const speed = 380 + Math.random() * 620;
      shards.push({
        x: r.left,
        y: r.top,
        w: r.width,
        h: r.height,
        vx: (dx / dist) * speed + (Math.random() - 0.5) * 240,
        vy: (dy / dist) * speed - 260 - Math.random() * 280,
        rot: 0,
        vrot: (Math.random() - 0.5) * 14,
        tilt: Math.random() * Math.PI,
        vtilt: 6 + Math.random() * 10,
        color: getComputedStyle(node).backgroundColor || '#22242b',
        text: (node.textContent || '').trim().slice(0, 6)
      });
    }

    // 72 颗高速炽热拖尾火花
    const sparks = Array.from({ length: 72 }, () => {
      const ang = Math.random() * Math.PI * 2;
      const spd = 220 + Math.random() * 760;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 140,
        life: 0.7 + Math.random() * 0.7,
        maxLife: 1.4,
        color: Math.random() > 0.4 ? '#fde047' : '#fb7185'
      };
    });

    // 36 团多层体积烟雾
    const smokes = Array.from({ length: 36 }, () => ({
      x: cx + (Math.random() - 0.5) * 240,
      y: cy + (Math.random() - 0.5) * 110,
      vx: (Math.random() - 0.5) * 56,
      vy: -28 - Math.random() * 60,
      r: 40 + Math.random() * 82,
      alpha: 0.45 + Math.random() * 0.3,
      warm: Math.random() > 0.65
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

    const startTs = performance.now();
    const totalMs = 2650;
    let lastTs = startTs;

    const frame = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        // 阶段 1：瞬态核心闪光
        if (elapsed < 220) {
          const flash = 1 - elapsed / 220;
          const fg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 240);
          fg.addColorStop(0, `rgba(255, 250, 220, ${flash * 0.9})`);
          fg.addColorStop(0.5, `rgba(251, 146, 60, ${flash * 0.48})`);
          fg.addColorStop(1, 'rgba(251, 146, 60, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(cx, cy, 240, 0, Math.PI * 2);
          ctx.fill();
        }

        // 双层扩散冲击波光环
        if (elapsed < 560) {
          const p = elapsed / 560;
          ctx.beginPath();
          ctx.arc(cx, cy, 24 + p * 430, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - p) * 0.78})`;
          ctx.lineWidth = 12 * (1 - p) + 1;
          ctx.stroke();

          if (elapsed > 70) {
            const p2 = Math.min(1, (elapsed - 70) / 490);
            ctx.beginPath();
            ctx.arc(cx, cy, 16 + p2 * 340, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(251, 113, 133, ${(1 - p2) * 0.55})`;
            ctx.lineWidth = 6 * (1 - p2) + 1;
            ctx.stroke();
          }
        }

        // 多层景深体积灰烟
        for (const sm of smokes) {
          sm.x += sm.vx * dt;
          sm.y += sm.vy * dt;
          sm.r += 28 * dt;
          sm.alpha = Math.max(0, sm.alpha - 0.2 * dt);
          if (sm.alpha <= 0.01) continue;
          const g = ctx.createRadialGradient(sm.x, sm.y, 4, sm.x, sm.y, sm.r);
          const coreRgb = sm.warm && elapsed < 900 ? '196, 132, 92' : '126, 132, 146';
          g.addColorStop(0, `rgba(${coreRgb}, ${sm.alpha})`);
          g.addColorStop(1, 'rgba(20, 22, 28, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 拖尾火花粒子
        for (const sp of sparks) {
          sp.vy += 680 * dt;
          sp.vx *= Math.pow(0.45, dt);
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt;
          if (sp.life <= 0) continue;
          ctx.globalAlpha = Math.max(0, Math.min(1, sp.life / 0.8));
          ctx.strokeStyle = sp.color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(sp.x - sp.vx * 0.028, sp.y - sp.vy * 0.028);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // 118 格周期表与按钮 3D 翻滚刚体碎块
        for (const s of shards) {
          s.vy += 1350 * dt;
          s.vx *= Math.pow(0.88, dt);
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.rot += s.vrot * dt;
          s.tilt += s.vtilt * dt;
          const flipY = Math.max(0.18, Math.abs(Math.cos(s.tilt)));
          ctx.save();
          ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
          ctx.rotate(s.rot);
          ctx.scale(1, flipY);
          ctx.fillStyle = s.color;
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(-s.w / 2, -s.h / 2, s.w, s.h, 6);
          ctx.fill();
          ctx.stroke();
          if (s.text) {
            ctx.fillStyle = '#f3f4f6';
            ctx.font = '600 10px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(s.text, 0, 0);
          }
          ctx.restore();
        }

        ctx.restore();
      }

      if (elapsed < totalMs) {
        requestAnimationFrame(frame);
      } else {
        canvas.remove();
        this.slots = [];
        this.heat = 'low';
        this.brewing = false;
        this.panelEl.dataset.heat = 'low';
        this.brewBtnEl.dataset.heat = 'low';
        this.flaskSlotEl.dataset.heat = 'low';
        this.brewBtnEl.textContent = 'Brew';
        this.brewBtnEl.classList.remove('is-brewing', 'is-danger');
        for (const b of this.panelEl.querySelectorAll<HTMLButtonElement>('.mlab-heat-btn')) {
          b.classList.toggle('is-active', b.dataset.heat === 'low');
        }
        this.activeBadgeSymbol = 'H';
        this.activeModelTitle = 'Hydrogen';
        this.updateActivePill();
        this.renderSlots();
        this.syncFlaskFromSlots(false);
        this.updateStabilityUi();
        this.panelEl.style.transition = 'opacity 360ms ease';
        this.panelEl.style.opacity = '1';
        this.showBirthToast(
          {
            symbol: '💥',
            name: '配方失稳炸炉 · 已紧急重建',
            tone: 'coral',
            color: '#de663e',
            accent: '#f7a588'
          },
          `诱因：${reason} · 自动重置为安全态 Hydrogen`
        );
      }
    };
    requestAnimationFrame(frame);
  }
}
