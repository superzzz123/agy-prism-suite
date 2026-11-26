// 全 Antigravity 客户端安全光学主题换肤引擎 + 净室鼠标互动特效
// 严守 Containing Block 安全铁律：
// 1. 绝不对 html / body / 主壳 / 侧栏 / 对话流祖先设置 transform / filter / backdrop-filter / perspective / contain；
// 2. 绝不触碰 Floating UI / Radix / Base UI Portal 弹出菜单坐标；
// 3. 鼠标特效运行在独立 fixed pointer-events:none 画布，空闲 1.2s 真 0fps 停表，失焦 0ms 冻结。

import type { PrismAccentPreset, PrismMotionLevel, PrismThemeMode } from '../shared/types.js';

export type HorizonGlowState = 'idle' | 'working' | 'success' | 'warning' | 'error';

interface AccentPalette {
  rgb: string;
  hex: string;
  hex2: string;
  rgb2: string;
  fg: string;
}

const ACCENT_MAP: Record<PrismAccentPreset, AccentPalette> = {
  prism: { rgb: '45, 212, 191', hex: '#2dd4bf', hex2: '#38bdf8', rgb2: '56, 189, 248', fg: '#042f2e' },
  iris: { rgb: '139, 92, 246', hex: '#8b5cf6', hex2: '#ec4899', rgb2: '236, 72, 153', fg: '#ffffff' },
  amber: { rgb: '245, 158, 11', hex: '#f59e0b', hex2: '#fb7185', rgb2: '251, 113, 133', fg: '#1c1917' },
  cobalt: { rgb: '59, 130, 246', hex: '#3b82f6', hex2: '#22d3ee', rgb2: '34, 211, 238', fg: '#ffffff' },
  model: { rgb: '20, 184, 166', hex: '#14b8a6', hex2: '#a78bfa', rgb2: '167, 139, 250', fg: '#042f2e' }
};

export function resolveAccentPalette(preset?: PrismAccentPreset): AccentPalette {
  return ACCENT_MAP[preset || 'prism'] || ACCENT_MAP.prism;
}

interface HostThemePalette {
  isDark: boolean;
  background: string;
  foreground: string;
  secondary: string;
  secondaryFg: string;
  muted: string;
  mutedFg: string;
  placeholder: string;
  sidebar: string;
  sidebarSecondary: string;
  sidebarMuted: string;
  content: string;
  card: string;
  cardBorder: string;
  border: string;
  shell: string;
  glass: string;
  glassBorder: string;
  glassHighlight: string;
  scrim: string;
  onyxFrame: string;
  onyxWell: string;
  onyxRaised: string;
  onyxSelected: string;
  onyxKey: string;
  codeBlockBg: string;
  homeGlow: string;
  composerBg: string;
  composerBorder: string;
  composerFocusBorder: string;
  scrollThumb: string;
  scrollThumbHover: string;
}

const HOST_THEMES: Record<Exclude<PrismThemeMode, 'host'>, HostThemePalette> = {
  obsidian: {
    isDark: true,
    background: '#08090d',
    foreground: '#eceff6',
    secondary: '#12151e',
    secondaryFg: '#dfe5f2',
    muted: '#171b26',
    mutedFg: '#96a0b5',
    placeholder: '#636d83',
    sidebar: '#0c0e14',
    sidebarSecondary: '#141824',
    sidebarMuted: '#8893ab',
    content: '#08090d',
    card: '#11141d',
    cardBorder: 'rgba(255, 255, 255, 0.085)',
    border: 'rgba(255, 255, 255, 0.09)',
    shell: '#0a0c12',
    glass: 'rgba(17, 20, 29, 0.88)',
    glassBorder: 'rgba(255, 255, 255, 0.11)',
    glassHighlight: 'rgba(255, 255, 255, 0.06)',
    scrim: 'rgba(4, 6, 10, 0.72)',
    onyxFrame: '#0f121a',
    onyxWell: '#0a0c11',
    onyxRaised: '#181c28',
    onyxSelected: '#1f2536',
    onyxKey: '#1d2230',
    codeBlockBg: '#0d1018',
    homeGlow: 'radial-gradient(ellipse 68% 42% at 50% 0%, rgba(139, 92, 246, 0.14), transparent 72%)',
    composerBg: '#12151f',
    composerBorder: 'rgba(255, 255, 255, 0.11)',
    composerFocusBorder: 'rgba(139, 92, 246, 0.58)',
    scrollThumb: 'rgba(148, 163, 184, 0.24)',
    scrollThumbHover: 'rgba(148, 163, 184, 0.42)'
  },
  pine: {
    isDark: true,
    background: '#0b1211',
    foreground: '#e4f0ec',
    secondary: '#121d1b',
    secondaryFg: '#d6e7e1',
    muted: '#172623',
    mutedFg: '#8ba89f',
    placeholder: '#5c7870',
    sidebar: '#0e1715',
    sidebarSecondary: '#162421',
    sidebarMuted: '#7f9d94',
    content: '#0b1211',
    card: '#111c1a',
    cardBorder: 'rgba(94, 234, 212, 0.12)',
    border: 'rgba(94, 234, 212, 0.11)',
    shell: '#0c1413',
    glass: 'rgba(16, 28, 25, 0.88)',
    glassBorder: 'rgba(94, 234, 212, 0.15)',
    glassHighlight: 'rgba(94, 234, 212, 0.06)',
    scrim: 'rgba(4, 11, 10, 0.72)',
    onyxFrame: '#101b19',
    onyxWell: '#09100f',
    onyxRaised: '#182825',
    onyxSelected: '#1d332e',
    onyxKey: '#1a2c28',
    codeBlockBg: '#0d1715',
    homeGlow: 'radial-gradient(ellipse 68% 42% at 50% 0%, rgba(45, 212, 191, 0.14), transparent 72%)',
    composerBg: '#121f1c',
    composerBorder: 'rgba(94, 234, 212, 0.16)',
    composerFocusBorder: 'rgba(45, 212, 191, 0.56)',
    scrollThumb: 'rgba(94, 234, 212, 0.22)',
    scrollThumbHover: 'rgba(94, 234, 212, 0.40)'
  },
  aurora: {
    isDark: true,
    background: '#090d1b',
    foreground: '#edf2ff',
    secondary: '#121932',
    secondaryFg: '#dce6ff',
    muted: '#182240',
    mutedFg: '#96a8cf',
    placeholder: '#63769f',
    sidebar: '#0c1224',
    sidebarSecondary: '#15203b',
    sidebarMuted: '#899dc8',
    content: '#090d1b',
    card: '#111930',
    cardBorder: 'rgba(125, 211, 252, 0.14)',
    border: 'rgba(139, 92, 246, 0.16)',
    shell: '#0b1020',
    glass: 'rgba(17, 25, 48, 0.88)',
    glassBorder: 'rgba(125, 211, 252, 0.18)',
    glassHighlight: 'rgba(167, 139, 250, 0.08)',
    scrim: 'rgba(5, 8, 20, 0.74)',
    onyxFrame: '#10182e',
    onyxWell: '#080c19',
    onyxRaised: '#182342',
    onyxSelected: '#202e56',
    onyxKey: '#1b2749',
    codeBlockBg: '#0d1428',
    homeGlow:
      'radial-gradient(ellipse 55% 44% at 32% 0%, rgba(56, 189, 248, 0.16), transparent 68%), radial-gradient(ellipse 55% 44% at 72% 0%, rgba(167, 139, 250, 0.16), transparent 68%)',
    composerBg: '#121b35',
    composerBorder: 'rgba(125, 211, 252, 0.20)',
    composerFocusBorder: 'rgba(56, 189, 248, 0.62)',
    scrollThumb: 'rgba(125, 211, 252, 0.25)',
    scrollThumbHover: 'rgba(167, 139, 250, 0.44)'
  },
  crystal: {
    isDark: false,
    background: '#f5f8fc',
    foreground: '#0f172a',
    secondary: '#ebf1f8',
    secondaryFg: '#1e293b',
    muted: '#e4ecf6',
    mutedFg: '#475569',
    placeholder: '#94a3b8',
    sidebar: '#eef3f9',
    sidebarSecondary: '#e2ebf5',
    sidebarMuted: '#64748b',
    content: '#f5f8fc',
    card: '#ffffff',
    cardBorder: 'rgba(15, 23, 42, 0.09)',
    border: 'rgba(15, 23, 42, 0.09)',
    shell: '#eff4fa',
    glass: 'rgba(255, 255, 255, 0.88)',
    glassBorder: 'rgba(15, 23, 42, 0.10)',
    glassHighlight: 'rgba(255, 255, 255, 0.72)',
    scrim: 'rgba(15, 23, 42, 0.24)',
    onyxFrame: '#edf2f8',
    onyxWell: '#e4ebf4',
    onyxRaised: '#ffffff',
    onyxSelected: '#dbeafe',
    onyxKey: '#e9eff7',
    codeBlockBg: '#eff4fa',
    homeGlow: 'radial-gradient(ellipse 68% 40% at 50% 0%, rgba(56, 189, 248, 0.14), transparent 72%)',
    composerBg: '#ffffff',
    composerBorder: 'rgba(15, 23, 42, 0.12)',
    composerFocusBorder: 'rgba(14, 165, 233, 0.54)',
    scrollThumb: 'rgba(100, 116, 139, 0.26)',
    scrollThumbHover: 'rgba(100, 116, 139, 0.46)'
  }
};

/**
 * 同步 Antigravity 宿主 body 主题类（theme-dark / theme-light）并返回 100% 原样还原函数。
 * 这样原生组件里基于 `.theme-dark` / `.theme-light` 的文字和图标对比度也会自动匹配，绝不出现黑底黑字。
 */
export function syncHostBodyThemeClass(themeMode: PrismThemeMode, enableHostTheme: boolean): () => void {
  const htmlEl = document.documentElement;
  const bodyEl = document.body;
  const origHadDark = bodyEl.classList.contains('theme-dark');
  const origHadLight = bodyEl.classList.contains('theme-light');
  const origHtmlTheme = htmlEl.getAttribute('data-agy-prism-host-theme');
  const origColorScheme = htmlEl.style.colorScheme;

  if (!enableHostTheme || themeMode === 'host') {
    htmlEl.removeAttribute('data-agy-prism-host-theme');
    return () => {};
  }

  const pal = HOST_THEMES[themeMode];
  if (pal) {
    htmlEl.setAttribute('data-agy-prism-host-theme', themeMode);
    htmlEl.style.colorScheme = pal.isDark ? 'dark' : 'light';
    bodyEl.classList.toggle('theme-dark', pal.isDark);
    bodyEl.classList.toggle('theme-light', !pal.isDark);
  }

  return () => {
    if (origHtmlTheme !== null) htmlEl.setAttribute('data-agy-prism-host-theme', origHtmlTheme);
    else htmlEl.removeAttribute('data-agy-prism-host-theme');
    htmlEl.style.colorScheme = origColorScheme;
    bodyEl.classList.toggle('theme-dark', origHadDark);
    bodyEl.classList.toggle('theme-light', origHadLight);
  };
}

/**
 * 构建全 Antigravity 客户端换肤 CSS：
 * 通过精准覆写 Antigravity 顶层 30+ 语义 CSS 变量实现整机换肤，零破坏 Portal 与原生布局。
 */
export function buildFullHostThemeCss(
  themeMode: PrismThemeMode,
  accentPreset: PrismAccentPreset | undefined,
  enableHostTheme: boolean
): string {
  const accent = resolveAccentPalette(accentPreset);
  const foldCss = `
    .agy-prism-code-folded pre {
      max-height: 156px !important;
      overflow: hidden !important;
    }
    .agy-prism-code-fold-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin: 4px 0 2px;
      padding: 2px 9px;
      border-radius: 999px;
      border: 1px solid rgba(${accent.rgb}, 0.35);
      background: rgba(${accent.rgb}, 0.10);
      color: inherit;
      font-size: 11px;
      cursor: pointer;
    }
    .agy-prism-code-fold-btn:hover {
      background: rgba(${accent.rgb}, 0.22);
    }
  `;

  if (!enableHostTheme || themeMode === 'host') {
    return foldCss;
  }

  const t = HOST_THEMES[themeMode];
  if (!t) return foldCss;

  return `
    ${foldCss}
    :root,
    html,
    body {
      color-scheme: ${t.isDark ? 'dark' : 'light'} !important;
      --background: ${t.background} !important;
      --foreground: ${t.foreground} !important;
      --primary: ${accent.hex} !important;
      --primary-foreground: ${accent.fg} !important;
      --secondary: ${t.secondary} !important;
      --secondary-foreground: ${t.secondaryFg} !important;
      --muted: ${t.muted} !important;
      --muted-foreground: ${t.mutedFg} !important;
      --placeholder: ${t.placeholder} !important;
      --sidebar: ${t.sidebar} !important;
      --color-sidebar: ${t.sidebar} !important;
      --sidebar-secondary: ${t.sidebarSecondary} !important;
      --sidebar-muted: ${t.sidebarMuted} !important;
      --content: ${t.content} !important;
      --card: ${t.card} !important;
      --card-border: ${t.cardBorder} !important;
      --border: ${t.border} !important;
      --shell: ${t.shell} !important;
      --glass: ${t.glass} !important;
      --glass-border: ${t.glassBorder} !important;
      --glass-highlight: ${t.glassHighlight} !important;
      --scrim: ${t.scrim} !important;
      --onyx-frame: ${t.onyxFrame} !important;
      --onyx-well: ${t.onyxWell} !important;
      --onyx-raised: ${t.onyxRaised} !important;
      --onyx-selected: ${t.onyxSelected} !important;
      --onyx-key: ${t.onyxKey} !important;
      --editor-code-block-background: ${t.codeBlockBg} !important;
      --home-glow: ${t.homeGlow} !important;
      --link: ${accent.hex} !important;
      --ring: ${accent.hex} !important;
      --agy-prism-accent-rgb: ${accent.rgb};
    }

    html,
    body {
      background-color: ${t.background} !important;
      color: ${t.foreground} !important;
    }

    /* 主输入卡片与焦点光学轮廓（不改变 position / transform / overflow） */
    .surface-composer-card {
      background-color: ${t.composerBg} !important;
      border-color: ${t.composerBorder} !important;
      box-shadow: 0 10px 28px rgba(0, 0, 0, ${t.isDark ? '0.32' : '0.07'}), inset 0 1px 0 rgba(255, 255, 255, ${t.isDark ? '0.05' : '0.65'}) !important;
      transition: border-color 180ms ease, box-shadow 200ms ease !important;
    }
    .surface-composer-card:focus-within {
      border-color: ${t.composerFocusBorder} !important;
      box-shadow: 0 0 0 1px rgba(${accent.rgb}, 0.28), 0 12px 32px rgba(${accent.rgb}, ${t.isDark ? '0.16' : '0.10'}) !important;
    }

    /* 左侧边栏对话项悬停与选中态光学高亮 */
    [data-testid="conversation-row-sidebar"]:hover {
      background-color: ${t.onyxRaised} !important;
    }
    [data-testid="conversation-row-sidebar"][aria-current="page"],
    [data-testid="conversation-row-sidebar"][data-active="true"] {
      background-color: ${t.onyxSelected} !important;
    }

    /* 代码块容器表皮精致化 */
    pre {
      background-color: ${t.codeBlockBg} !important;
      border-color: ${t.cardBorder} !important;
    }

    /* 文本选区棱镜微光色 */
    ::selection {
      background: rgba(${accent.rgb}, ${t.isDark ? '0.34' : '0.24'});
    }

    /* 全客户端细滚动条表皮 */
    ::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    ::-webkit-scrollbar-track {
      background: transparent;
    }
    ::-webkit-scrollbar-thumb {
      background: ${t.scrollThumb};
      border-radius: 999px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: ${t.scrollThumbHover};
    }
  `;
}

interface CachedTargetRect {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

interface ClickRipple {
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
  maxRadius: number;
}

export interface PrismFxOptions {
  themeMode: PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  motionLevel: PrismMotionLevel;
  enabled: boolean;
}

const FX_CANVAS_ID = 'agy-prism-l2-fx-canvas';
const FX_IDLE_SLEEP_MS = 1200;

/**
 * 净室原创鼠标互动与棱镜氛围特效引擎（参考 obsidian-prism 设计哲学）：
 * 1. 近场指针卡片 1px 棱镜边框扫光（缓存 DOMRect，mousemove 内零回流）
 * 2. 局部低对比度微光学点阵 + 点击环形棱镜扩散波纹（仅 full 档位）
 * 3. 视口底边 2px 地平线工作流光与三态余晖
 * 4. 空闲 1.2s 自动停表真 0fps，窗口失焦/不可见 0ms 冻结
 */
export class PrismInteractiveFx {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId: number | null = null;
  private rectRefreshTimer: number | null = null;
  private destroyed = false;

  private width = 0;
  private height = 0;
  private dpr = 1;

  private pointerX = -9999;
  private pointerY = -9999;
  private pointerActive = false;
  private pointerOpacity = 0;
  private lastActivityMs = 0;

  private cachedRects: CachedTargetRect[] = [];
  private ripples: ClickRipple[] = [];
  private horizonState: HorizonGlowState = 'idle';
  private horizonFlashUntilMs = 0;

  private readonly disposers: Array<() => void> = [];
  private readonly accent: AccentPalette;
  private readonly isDark: boolean;
  private readonly fullMotion: boolean;
  private readonly reducedMotion: boolean;

  constructor(private readonly opts: PrismFxOptions) {
    this.accent = resolveAccentPalette(opts.accentPreset);
    this.isDark = opts.themeMode !== 'crystal';
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    this.fullMotion = opts.motionLevel === 'full' && !this.reducedMotion;

    if (!opts.enabled || opts.motionLevel === 'off' || this.reducedMotion) {
      return;
    }

    document.getElementById(FX_CANVAS_ID)?.remove();
    const canvas = document.createElement('canvas');
    canvas.id = FX_CANVAS_ID;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147482380;';
    document.body.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    this.resize();
    this.refreshTargetRects();

    const onPointerMove = (ev: PointerEvent) => {
      this.pointerX = ev.clientX;
      this.pointerY = ev.clientY;
      this.pointerActive = true;
      this.lastActivityMs = performance.now();
      this.ensureRunning();
    };
    const onPointerLeave = () => {
      this.pointerActive = false;
      this.lastActivityMs = performance.now();
      this.ensureRunning();
    };
    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0 || !this.fullMotion) return;
      this.pointerX = ev.clientX;
      this.pointerY = ev.clientY;
      this.pointerActive = true;
      this.lastActivityMs = performance.now();
      if (this.ripples.length >= 6) this.ripples.shift();
      this.ripples.push({
        x: ev.clientX,
        y: ev.clientY,
        startMs: performance.now(),
        durationMs: 620,
        maxRadius: 96
      });
      this.ensureRunning();
    };
    const scheduleRectRefresh = () => {
      if (this.rectRefreshTimer !== null) window.clearTimeout(this.rectRefreshTimer);
      this.rectRefreshTimer = window.setTimeout(() => {
        this.rectRefreshTimer = null;
        this.refreshTargetRects();
      }, 140);
    };
    const onResize = () => {
      this.resize();
      scheduleRectRefresh();
    };
    const onVisChange = () => {
      if (document.hidden) {
        this.stopLoop();
      } else {
        this.refreshTargetRects();
        if (this.horizonState === 'working') this.ensureRunning();
      }
    };
    const onBlur = () => {
      this.pointerActive = false;
      this.stopLoop();
    };

    const bind = (t: EventTarget, name: string, fn: EventListener, options?: AddEventListenerOptions | boolean) => {
      t.addEventListener(name, fn, options);
      this.disposers.push(() => t.removeEventListener(name, fn, options));
    };

    bind(window, 'pointermove', onPointerMove as EventListener, { passive: true });
    bind(document, 'pointerleave', onPointerLeave as EventListener, { passive: true });
    bind(window, 'pointerdown', onPointerDown as EventListener, { passive: true });
    bind(window, 'resize', onResize as EventListener, { passive: true });
    bind(window, 'scroll', scheduleRectRefresh as EventListener, { passive: true, capture: true });
    bind(document, 'visibilitychange', onVisChange as EventListener);
    bind(window, 'blur', onBlur as EventListener);

    // 低频 3.5s 刷新一次可视目标矩形，捕获对话新增消息或切换会话
    const periodic = window.setInterval(() => {
      if (!document.hidden) this.refreshTargetRects();
    }, 3500);
    this.disposers.push(() => window.clearInterval(periodic));
  }

  setHorizonState(state: HorizonGlowState): void {
    if (this.destroyed || !this.canvas) return;
    if (state === this.horizonState && state !== 'success' && state !== 'error') return;
    this.horizonState = state;
    const now = performance.now();
    if (state === 'success' || state === 'warning' || state === 'error') {
      this.horizonFlashUntilMs = now + 2400;
      this.lastActivityMs = now;
      this.ensureRunning();
    } else if (state === 'working') {
      this.lastActivityMs = now;
      this.ensureRunning();
    }
  }

  private resize(): void {
    if (!this.canvas || !this.ctx) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private refreshTargetRects(): void {
    if (this.destroyed || !this.canvas) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const selectors = [
      '.surface-composer-card',
      '[data-testid="conversation-row-sidebar"]',
      'pre',
      '[data-testid="assistant-message"]',
      '[data-testid="user-message"]'
    ].join(',');
    const nodes = document.querySelectorAll<HTMLElement>(selectors);
    const out: CachedTargetRect[] = [];
    for (let i = 0; i < nodes.length && out.length < 48; i++) {
      const el = nodes[i];
      if (el.closest('[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 36 || r.height < 22) continue;
      if (r.bottom < -40 || r.top > vh + 40 || r.right < -40 || r.left > vw + 40) continue;
      const radius = el.classList.contains('surface-composer-card') ? 16 : el.tagName === 'PRE' ? 10 : 8;
      out.push({ x: r.left, y: r.top, w: r.width, h: r.height, r: radius });
    }
    this.cachedRects = out;
  }

  private ensureRunning(): void {
    if (this.destroyed || !this.ctx || document.hidden || this.rafId !== null) return;
    const loop = (now: number) => {
      if (this.destroyed || document.hidden) {
        this.rafId = null;
        return;
      }
      const keepAlive = this.drawFrame(now);
      if (keepAlive) {
        this.rafId = window.requestAnimationFrame(loop);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  private drawRoundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  private drawFrame(now: number): boolean {
    const ctx = this.ctx;
    if (!ctx) return false;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. 更新指针平滑淡入/淡出透明度
    const targetOp = this.pointerActive && now - this.lastActivityMs < FX_IDLE_SLEEP_MS ? 1 : 0;
    this.pointerOpacity += (targetOp - this.pointerOpacity) * (targetOp > this.pointerOpacity ? 0.28 : 0.14);
    if (this.pointerOpacity < 0.008) this.pointerOpacity = 0;

    // 2. 局部微光学点阵（仅 full 档位，仅在指针 145px 半径内轻柔浮现）
    if (this.fullMotion && this.pointerOpacity > 0.02) {
      const spacing = 26;
      const radius = 140;
      const minX = Math.max(0, Math.floor((this.pointerX - radius) / spacing) * spacing);
      const maxX = Math.min(this.width, Math.ceil((this.pointerX + radius) / spacing) * spacing);
      const minY = Math.max(0, Math.floor((this.pointerY - radius) / spacing) * spacing);
      const maxY = Math.min(this.height, Math.ceil((this.pointerY + radius) / spacing) * spacing);
      const maxAlpha = this.isDark ? 0.18 : 0.14;
      for (let gx = minX; gx <= maxX; gx += spacing) {
        for (let gy = minY; gy <= maxY; gy += spacing) {
          const dist = Math.hypot(gx - this.pointerX, gy - this.pointerY);
          if (dist >= radius) continue;
          const falloff = 1 - dist / radius;
          const alpha = falloff * falloff * maxAlpha * this.pointerOpacity;
          if (alpha < 0.006) continue;
          ctx.fillStyle = `rgba(${this.accent.rgb}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(gx, gy, 1.15 + falloff * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 3. 近场指针卡片 1px 棱镜边框扫光（仅对靠近指针 105px 的缓存矩形绘制）
    if (this.pointerOpacity > 0.02 && this.cachedRects.length > 0) {
      const prox = 105;
      const glowRadius = 155;
      for (let i = 0; i < this.cachedRects.length; i++) {
        const rc = this.cachedRects[i];
        const cx = Math.max(rc.x, Math.min(this.pointerX, rc.x + rc.w));
        const cy = Math.max(rc.y, Math.min(this.pointerY, rc.y + rc.h));
        const dist = Math.hypot(this.pointerX - cx, this.pointerY - cy);
        if (dist > prox) continue;
        const strength = (1 - dist / prox) * this.pointerOpacity;
        const grad = ctx.createRadialGradient(this.pointerX, this.pointerY, 4, this.pointerX, this.pointerY, glowRadius);
        const coreAlpha = (this.isDark ? 0.56 : 0.42) * strength;
        const midAlpha = (this.isDark ? 0.24 : 0.18) * strength;
        grad.addColorStop(0, `rgba(${this.accent.rgb}, ${coreAlpha.toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(${this.accent.rgb2}, ${midAlpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.save();
        this.drawRoundedRectPath(ctx, rc.x + 0.5, rc.y + 0.5, rc.w - 1, rc.h - 1, rc.r);
        ctx.lineWidth = 1.15;
        ctx.strokeStyle = grad;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. 点击棱镜环形扩散波纹（full 档位）
    let activeRipples = false;
    if (this.ripples.length > 0) {
      const nextRipples: ClickRipple[] = [];
      for (const rp of this.ripples) {
        const elapsed = now - rp.startMs;
        if (elapsed >= rp.durationMs) continue;
        nextRipples.push(rp);
        activeRipples = true;
        const t = elapsed / rp.durationMs;
        const eased = 1 - Math.pow(1 - t, 3);
        const rad = 6 + eased * rp.maxRadius;
        const alpha = (1 - t) * (1 - t) * (this.isDark ? 0.44 : 0.34);
        ctx.save();
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
        ctx.lineWidth = 1.4 - t * 0.7;
        ctx.strokeStyle = `rgba(${this.accent.rgb}, ${alpha.toFixed(3)})`;
        ctx.stroke();
        if (t < 0.7) {
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad * 0.62, 0, Math.PI * 2);
          ctx.lineWidth = 0.8;
          ctx.strokeStyle = `rgba(${this.accent.rgb2}, ${(alpha * 0.65).toFixed(3)})`;
          ctx.stroke();
        }
        ctx.restore();
      }
      this.ripples = nextRipples;
    }

    // 5. 底部 2px 地平线工作流光与三态余晖
    let horizonActive = false;
    if (this.horizonState === 'working') {
      horizonActive = true;
      const phase = ((now * 0.00055) % 1) * this.width;
      const bandW = Math.max(220, this.width * 0.34);
      const grad = ctx.createLinearGradient(phase - bandW, 0, phase + bandW, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.32, `rgba(${this.accent.rgb}, 0.78)`);
      grad.addColorStop(0.52, `rgba(${this.accent.rgb2}, 0.92)`);
      grad.addColorStop(0.75, `rgba(${this.accent.rgb}, 0.55)`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, this.height - 2.5, this.width, 2.5);
    } else if (this.horizonState !== 'idle' && now < this.horizonFlashUntilMs) {
      horizonActive = true;
      const leftRatio = Math.max(0, (this.horizonFlashUntilMs - now) / 2400);
      const rgb =
        this.horizonState === 'success'
          ? '52, 211, 153'
          : this.horizonState === 'warning'
            ? '245, 158, 11'
            : '244, 63, 94';
      const grad = ctx.createLinearGradient(0, 0, this.width, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.2, `rgba(${rgb}, ${(leftRatio * 0.65).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(${rgb}, ${(leftRatio * 0.92).toFixed(3)})`);
      grad.addColorStop(0.8, `rgba(${rgb}, ${(leftRatio * 0.65).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, this.height - 2.5, this.width, 2.5);
    } else if (this.horizonState !== 'idle') {
      this.horizonState = 'idle';
    }

    return this.pointerOpacity > 0.008 || activeRipples || horizonActive;
  }

  destroy(): void {
    this.destroyed = true;
    this.stopLoop();
    if (this.rectRefreshTimer !== null) {
      window.clearTimeout(this.rectRefreshTimer);
      this.rectRefreshTimer = null;
    }
    while (this.disposers.length > 0) {
      try {
        this.disposers.pop()?.();
      } catch {
        // 忽略清理异常
      }
    }
    this.canvas?.remove();
    this.canvas = null;
    this.ctx = null;
  }
}
