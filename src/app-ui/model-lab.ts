// 净室复刻 Gemini 4 Model Lab 118 格标准元素周期表炼金选择器（HTML/CSS Grid + SVG 烧瓶 + 2D Canvas 爆炸彩蛋）

import type { ModelQuotaItem } from '../shared/types.js';
import { ErlenmeyerFlaskController } from './flask-vial.js';

export type HeatLevel = 'low' | 'medium' | 'high';

interface ChemicalElement {
  z: number;
  symbol: string;
  name: string;
  row: number; // 1..7 主表, 8=镧系, 9=锕系
  col: number; // 1..18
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

const RADIOACTIVE_SYMBOLS = new Set(['U', 'Pu', 'Th', 'Ra', 'Po', 'Rn', 'Ac', 'Np', 'Am', 'Cm', 'Og', 'Ts', 'Lv', 'Mc', 'Fl']);
const HEAVY_CATALYSTS = new Set(['Au', 'Fe', 'Pt', 'Hg', 'Pb', 'Os', 'Ir']);

// 完整 118 号元素标准位置表
const ELEMENTS: ChemicalElement[] = [
  // Row 1
  { z: 1, symbol: 'H', name: 'Hydrogen', row: 1, col: 1 },
  { z: 2, symbol: 'He', name: 'Helium', row: 1, col: 18 },
  // Row 2
  { z: 3, symbol: 'Li', name: 'Lithium', row: 2, col: 1 },
  { z: 4, symbol: 'Be', name: 'Beryllium', row: 2, col: 2 },
  { z: 5, symbol: 'B', name: 'Boron', row: 2, col: 13 },
  { z: 6, symbol: 'C', name: 'Carbon', row: 2, col: 14 },
  { z: 7, symbol: 'N', name: 'Nitrogen', row: 2, col: 15 },
  { z: 8, symbol: 'O', name: 'Oxygen', row: 2, col: 16 },
  { z: 9, symbol: 'F', name: 'Fluorine', row: 2, col: 17 },
  { z: 10, symbol: 'Ne', name: 'Neon', row: 2, col: 18 },
  // Row 3
  { z: 11, symbol: 'Na', name: 'Sodium', row: 3, col: 1 },
  { z: 12, symbol: 'Mg', name: 'Magnesium', row: 3, col: 2 },
  { z: 13, symbol: 'Al', name: 'Aluminium', row: 3, col: 13 },
  { z: 14, symbol: 'Si', name: 'Silicon', row: 3, col: 14 },
  { z: 15, symbol: 'P', name: 'Phosphorus', row: 3, col: 15 },
  { z: 16, symbol: 'S', name: 'Sulfur', row: 3, col: 16 },
  { z: 17, symbol: 'Cl', name: 'Chlorine', row: 3, col: 17 },
  { z: 18, symbol: 'Ar', name: 'Argon', row: 3, col: 18 },
  // Row 4
  ...(['K','Ca','Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr'] as const).map((s, i) => ({
    z: 19 + i, symbol: s, name: s, row: 4, col: i + 1, heavy: HEAVY_CATALYSTS.has(s)
  })),
  // Row 5
  ...(['Rb','Sr','Y','Zr','Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe'] as const).map((s, i) => ({
    z: 37 + i, symbol: s, name: s, row: 5, col: i + 1
  })),
  // Row 6 (skip col 3 -> 57-71)
  { z: 55, symbol: 'Cs', name: 'Cesium', row: 6, col: 1 },
  { z: 56, symbol: 'Ba', name: 'Barium', row: 6, col: 2 },
  ...(['Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl','Pb','Bi','Po','At','Rn'] as const).map((s, i) => ({
    z: 72 + i, symbol: s, name: s, row: 6, col: i + 4, radioactive: RADIOACTIVE_SYMBOLS.has(s), heavy: HEAVY_CATALYSTS.has(s)
  })),
  // Row 7 (skip col 3 -> 89-103)
  { z: 87, symbol: 'Fr', name: 'Francium', row: 7, col: 1, radioactive: true },
  { z: 88, symbol: 'Ra', name: 'Radium', row: 7, col: 2, radioactive: true },
  ...(['Rf','Db','Sg','Bh','Hs','Mt','Ds','Rg','Cn','Nh','Fl','Mc','Lv','Ts','Og'] as const).map((s, i) => ({
    z: 104 + i, symbol: s, name: s, row: 7, col: i + 4, radioactive: true
  })),
  // Row 8: Lanthanides (cols 3..17)
  ...(['La','Ce','Pr','Nd','Pm','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu'] as const).map((s, i) => ({
    z: 57 + i, symbol: s, name: s, row: 8, col: i + 3
  })),
  // Row 9: Actinides (cols 3..17)
  ...(['Ac','Th','Pa','U','Np','Pu','Am','Cm','Bk','Cf','Es','Fm','Md','No','Lr'] as const).map((s, i) => ({
    z: 89 + i, symbol: s, name: s, row: 9, col: i + 3, radioactive: true
  }))
];

const FEATURED_BY_SYMBOL = new Map(FEATURED_SPECS.map((s) => [s.symbol, s]));

interface BrewOutcome {
  symbol: string;
  name: string;
  tone: 'mint' | 'violet' | 'coral' | 'amber';
  color: string;
  accent: string;
  matchedModel?: ModelQuotaItem;
  explosive?: boolean;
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

  private readonly rootEl: HTMLElement;
  private readonly panelEl: HTMLElement;
  private readonly badgeBtnEl: HTMLButtonElement;
  private readonly recessSubEl: HTMLElement;
  private readonly recessTitleEl: HTMLElement;
  private readonly slotsEl: HTMLElement;
  private readonly brewBtnEl: HTMLButtonElement;
  private readonly toastEl: HTMLElement;

  constructor(
    container: HTMLElement,
    private readonly callbacks?: {
      onModelPicked?: (modelName: string, heat: HeatLevel) => void;
    }
  ) {
    container.innerHTML = `
      <div class="mlab-shell">
        <div class="mlab-ambient-glow" aria-hidden="true"></div>
        <div class="mlab-trigger-bar">
          <div class="mlab-trigger-left">
            <span class="mlab-sparkle" aria-hidden="true">✦</span>
            <span class="mlab-trigger-label">Model lab · 元素周期表配额实验台</span>
          </div>
          <div class="mlab-trigger-right">
            <button type="button" class="mlab-active-pill" title="当前实验台激活模型">
              <span class="mlab-pill-sym">H</span>
              <span class="mlab-pill-name">Hydrogen</span>
              <span class="mlab-pill-caret">∨</span>
            </button>
          </div>
        </div>

        <div class="mlab-panel" data-heat="low">
          <div class="mlab-panel-head">
            <span class="mlab-sparkle">✦</span>
            <span class="mlab-head-title">Model lab</span>
            <span class="mlab-head-hint">点选元素投料炼制 · 悬停查看本机真实模型余量 · 放射性组合+High 触发彩蛋</span>
          </div>

          <div class="mlab-table-wrap">
            <div class="mlab-grid mlab-main-grid">
              <div class="mlab-recess">
                <div class="mlab-recess-brand">Gemini 4</div>
                <div class="mlab-recess-sub">悬停亮色元素查看真实模型额度</div>
              </div>
            </div>
            <div class="mlab-grid mlab-f-grid"></div>
          </div>

          <div class="mlab-console">
            <div class="mlab-flask-slot"></div>
            <div class="mlab-controls">
              <div class="mlab-slots-row" aria-label="元素配方槽位"></div>
              <div class="mlab-heat-row">
                <span class="mlab-heat-label">Heat</span>
                <div class="mlab-heat-seg" role="group" aria-label="推理力度">
                  <button type="button" class="mlab-heat-btn is-active" data-heat="low">Low</button>
                  <button type="button" class="mlab-heat-btn" data-heat="medium">Medium</button>
                  <button type="button" class="mlab-heat-btn" data-heat="high">High</button>
                </div>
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

    this.rootEl = container.querySelector('.mlab-shell') as HTMLElement;
    this.panelEl = container.querySelector('.mlab-panel') as HTMLElement;
    this.badgeBtnEl = container.querySelector('.mlab-active-pill') as HTMLButtonElement;
    this.recessTitleEl = container.querySelector('.mlab-recess-brand') as HTMLElement;
    this.recessSubEl = container.querySelector('.mlab-recess-sub') as HTMLElement;
    this.slotsEl = container.querySelector('.mlab-slots-row') as HTMLElement;
    this.brewBtnEl = container.querySelector('.mlab-brew-btn') as HTMLButtonElement;
    this.toastEl = container.querySelector('.mlab-birth-toast') as HTMLElement;

    const flaskHost = container.querySelector('.mlab-flask-slot') as HTMLElement;
    this.flask = new ErlenmeyerFlaskController(flaskHost, 'mlab');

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

  private buildGrid(): void {
    const mainGrid = this.panelEl.querySelector('.mlab-main-grid') as HTMLElement;
    const fGrid = this.panelEl.querySelector('.mlab-f-grid') as HTMLElement;

    // 57-71 / 89-103 坐标占位标记
    const markers = [
      { row: 6, col: 3, text: '57-71' },
      { row: 7, col: 3, text: '89-103' }
    ];
    for (const m of markers) {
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

      btn.addEventListener('mouseenter', () => this.onHoverElement(el));
      btn.addEventListener('focus', () => this.onHoverElement(el));
      btn.addEventListener('click', () => this.onPickElement(el, btn));
    }

    this.panelEl.querySelector('.mlab-table-wrap')?.addEventListener('mouseleave', () => {
      this.recessTitleEl.textContent = 'Gemini 4';
      this.recessSubEl.textContent = this.models.length > 0
        ? `已同步本机 ${this.models.length} 个模型真实余量 · 悬停元素查看`
        : '悬停亮色元素查看模型 · 点击投料炼制';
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
      ? `已同步本机 ${this.models.length} 个模型真实余量 · 悬停亮色元素查看`
      : '点击任意元素投料至下方烧瓶';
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
      this.recessSubEl.textContent = '⚠ 放射性超重元素 · 高温多颗可能过载';
    } else {
      this.recessTitleEl.textContent = `${el.symbol} · #${el.z} ${el.name}`;
      this.recessSubEl.textContent = '点击投入下方实验配方槽';
    }
  }

  private onPickElement(el: ChemicalElement, cellBtn: HTMLButtonElement): void {
    if (this.brewing) return;
    if (this.slots.length >= 5) {
      this.slots.shift();
    }
    this.slots.push(el);

    // 原格短暂暗淡反馈
    cellBtn.classList.add('is-picked-flash');
    window.setTimeout(() => cellBtn.classList.remove('is-picked-flash'), 240);

    const spec = FEATURED_BY_SYMBOL.get(el.symbol);
    const dropColor = el.radioactive
      ? '#c8c946'
      : spec?.color || '#8aa4d6';

    if (this.vialAnimated) {
      this.launchParabolaDrop(cellBtn, el.symbol, dropColor, () => {
        this.syncFlaskFromSlots(true);
      });
    } else {
      this.syncFlaskFromSlots(false);
    }

    this.renderSlots();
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
    const totalMs = 390;
    const ctrlX = (sx + tx) * 0.5;
    const ctrlY = Math.min(sy, ty) - 46;

    const animate = (now: number) => {
      const t = Math.min(1, (now - startTs) / totalMs);
      if (t < 0.25) {
        // 阶段 1：微倾放大浮起
        const p = t / 0.25;
        flyer.style.transform = `translate(-50%, -50%) scale(${1 + p * 0.18}) rotate(${p * 14}deg)`;
        flyer.style.borderRadius = '6px';
      } else {
        // 阶段 2：二次贝塞尔抛物线收缩为能量液滴落入瓶口
        const u = (t - 0.25) / 0.75;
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
    const radioCount = this.slots.filter((e) => e.radioactive).length;
    const level = count === 0 ? 0.14 : Math.min(0.76, 0.16 + count * 0.11);

    let color = '#3cc69e';
    let accent = '#7be8c7';
    if (radioCount >= 2) {
      color = radioCount >= 3 ? '#dec952' : '#a4c639';
      accent = '#e9f08a';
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
        agitation: radioCount >= 2 ? 0.35 : 0.15,
        bubbleRate: radioCount >= 2 ? 0.55 : 0.18,
        steamRate: radioCount >= 2 ? 0.45 : 0
      },
      withSplash ? 0.75 : 0
    );
    if (withSplash) this.flask?.splash(0.8);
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
        for (const b of heatButtons) {
          b.classList.toggle('is-active', b.dataset.heat === next);
        }
      });
    }

    this.panelEl.querySelector('.mlab-clear-btn')?.addEventListener('click', () => {
      if (this.brewing) return;
      this.slots = [];
      this.renderSlots();
      this.syncFlaskFromSlots(false);
    });

    this.brewBtnEl.addEventListener('click', () => {
      if (this.brewing) return;
      this.runBrew();
    });
  }

  private resolveBrewOutcome(): BrewOutcome {
    const symbols = this.slots.map((s) => s.symbol);
    const radioCount = this.slots.filter((s) => s.radioactive).length;
    const heavyCount = this.slots.filter((s) => s.heavy).length;

    // 高能彩蛋：多颗放射性/超重元素 + High Heat 触发炸炉粉碎
    if (this.heat === 'high' && (radioCount >= 3 || (radioCount >= 2 && heavyCount >= 2 && symbols.length >= 4))) {
      return {
        symbol: 'H',
        name: 'Overload · Reset to Hydrogen',
        tone: 'mint',
        color: '#dec952',
        accent: '#f2f58c',
        explosive: true
      };
    }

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
    this.brewBtnEl.textContent = 'Brewing...';
    this.brewBtnEl.classList.add('is-brewing');

    const outcome = this.resolveBrewOutcome();
    const isHigh = this.heat === 'high';

    this.flask?.update(
      {
        level: Math.max(0.45, Math.min(0.74, 0.28 + this.slots.length * 0.09)),
        color: outcome.explosive ? '#d4d842' : isHigh ? '#88b3e8' : '#e57a96',
        accentColor: outcome.explosive ? '#f3f79b' : isHigh ? '#c2dcff' : '#f8b4c7',
        agitation: isHigh ? 0.95 : 0.5,
        bubbleRate: isHigh ? 0.98 : 0.65,
        steamRate: outcome.explosive ? 0.95 : isHigh ? 0.92 : 0.1
      },
      0.9
    );

    const durationMs = outcome.explosive ? 1150 : 1450;
    window.setTimeout(() => {
      if (outcome.explosive) {
        this.triggerExplosiveReset();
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
      this.callbacks?.onModelPicked?.(outcome.name, this.heat);
    }, durationMs);
  }

  private updateActivePill(): void {
    const symEl = this.badgeBtnEl.querySelector('.mlab-pill-sym');
    const nameEl = this.badgeBtnEl.querySelector('.mlab-pill-name');
    if (symEl) symEl.textContent = this.activeBadgeSymbol;
    if (nameEl) nameEl.textContent = this.activeModelTitle;
  }

  private showBirthToast(outcome: BrewOutcome): void {
    const pct = outcome.matchedModel?.remainingPercent;
    const sub = pct !== null && pct !== undefined
      ? `本机实时剩余 ${pct}% · Heat: ${this.heat.toUpperCase()}`
      : `Heat: ${this.heat.toUpperCase()}`;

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
    }, 2200);
  }

  private triggerExplosiveReset(): void {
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
      color: string;
      text: string;
    }> = [];

    const cx = panelRect.left + panelRect.width * 0.5;
    const cy = panelRect.top + panelRect.height * 0.55;

    for (const node of this.panelEl.querySelectorAll<HTMLElement>('.mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn')) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const dx = r.left + r.width / 2 - cx;
      const dy = r.top + r.height / 2 - cy;
      const dist = Math.max(20, Math.hypot(dx, dy));
      const speed = 340 + Math.random() * 520;
      shards.push({
        x: r.left,
        y: r.top,
        w: r.width,
        h: r.height,
        vx: (dx / dist) * speed + (Math.random() - 0.5) * 180,
        vy: (dy / dist) * speed - 220 - Math.random() * 240,
        rot: 0,
        vrot: (Math.random() - 0.5) * 12,
        color: getComputedStyle(node).backgroundColor || '#22242b',
        text: (node.textContent || '').trim().slice(0, 6)
      });
    }

    const canvas = document.createElement('canvas');
    canvas.className = 'mlab-boom-canvas';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    // 暂时隐去面板并准备复位
    this.panelEl.style.opacity = '0';

    const smokes = Array.from({ length: 28 }, () => ({
      x: cx + (Math.random() - 0.5) * 190,
      y: cy + (Math.random() - 0.5) * 90,
      vx: (Math.random() - 0.5) * 42,
      vy: -24 - Math.random() * 48,
      r: 36 + Math.random() * 68,
      alpha: 0.42 + Math.random() * 0.25
    }));

    const startTs = performance.now();
    const totalMs = 2300;
    let lastTs = startTs;

    const frame = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

        // 金色冲击波环
        if (elapsed < 450) {
          const p = elapsed / 450;
          ctx.beginPath();
          ctx.arc(cx, cy, 24 + p * 360, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(246, 206, 118, ${(1 - p) * 0.72})`;
          ctx.lineWidth = 10 * (1 - p) + 1;
          ctx.stroke();
        }

        // 体积模糊灰烟
        for (const sm of smokes) {
          sm.x += sm.vx * dt;
          sm.y += sm.vy * dt;
          sm.r += 24 * dt;
          sm.alpha = Math.max(0, sm.alpha - 0.22 * dt);
          if (sm.alpha <= 0.01) continue;
          const g = ctx.createRadialGradient(sm.x, sm.y, 2, sm.x, sm.y, sm.r);
          g.addColorStop(0, `rgba(128, 134, 148, ${sm.alpha})`);
          g.addColorStop(1, 'rgba(20, 22, 28, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 刚体碎块
        for (const s of shards) {
          s.vy += 1280 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.rot += s.vrot * dt;
          ctx.save();
          ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
          ctx.rotate(s.rot);
          ctx.fillStyle = s.color;
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(-s.w / 2, -s.h / 2, s.w, s.h, 6);
          ctx.fill();
          ctx.stroke();
          if (s.text) {
            ctx.fillStyle = '#e5e7eb';
            ctx.font = '500 10px system-ui, sans-serif';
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
        this.brewBtnEl.textContent = 'Brew';
        this.brewBtnEl.classList.remove('is-brewing');
        for (const b of this.panelEl.querySelectorAll<HTMLButtonElement>('.mlab-heat-btn')) {
          b.classList.toggle('is-active', b.dataset.heat === 'low');
        }
        this.activeBadgeSymbol = 'H';
        this.activeModelTitle = 'Hydrogen';
        this.updateActivePill();
        this.renderSlots();
        this.syncFlaskFromSlots(false);
        this.panelEl.style.transition = 'opacity 320ms ease';
        this.panelEl.style.opacity = '1';
      }
    };
    requestAnimationFrame(frame);
  }
}
