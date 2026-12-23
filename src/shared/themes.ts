// 统一 24 套视觉主题目录（完整版：在轻量目录基础上附加 Layer 2 弹框 Shadow DOM 调色板）

import {
  PRISM_THEME_CATALOG,
  PRISM_THEME_IDS,
  getPrismThemeDisplayDesc,
  getPrismThemeDisplayName,
  isDarkPrismTheme,
  isLightPrismTheme,
  isPrismThemeMode,
  type PrismThemeCatalogSpec,
  type PrismThemeScheme
} from './theme-catalog.js';
import type { PrismThemeMode } from './types.js';

export {
  PRISM_THEME_IDS,
  getPrismThemeDisplayDesc,
  getPrismThemeDisplayName,
  isDarkPrismTheme,
  isLightPrismTheme,
  isPrismThemeMode,
  type PrismThemeScheme
};

export interface PrismThemePopoverPalette {
  panelBg: string;
  cardBg: string;
  subCardBg: string;
  border: string;
  borderSub: string;
  text: string;
  muted: string;
  hoverBg: string;
  trackBg: string;
  indigo: string;
  rim: string;
  theadBg: string;
  heatEmptyBg: string;
  heatEmptyBorder: string;
}

export interface PrismThemeSpec extends PrismThemeCatalogSpec {
  popover?: PrismThemePopoverPalette;
}

const THEME_POPOVER_PALETTES: Partial<Record<PrismThemeMode, PrismThemePopoverPalette>> = {
  crystal: {
    panelBg: 'rgba(255, 255, 255, 0.985)',
    cardBg: '#f6f9fd',
    subCardBg: '#ffffff',
    border: 'rgba(148, 163, 184, 0.28)',
    borderSub: 'rgba(148, 163, 184, 0.19)',
    text: '#0f172a',
    muted: '#5b6b82',
    hoverBg: 'rgba(15, 23, 42, 0.045)',
    trackBg: 'rgba(15, 23, 42, 0.08)',
    indigo: '#0d9488',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(14, 165, 233, 0.48) 50%, transparent 92%)',
    theadBg: '#f3f7fc',
    heatEmptyBg: '#e6ecf5',
    heatEmptyBorder: 'rgba(100, 116, 139, 0.24)'
  },
  paper: {
    panelBg: 'rgba(253, 250, 243, 0.985)',
    cardBg: '#f4efe3',
    subCardBg: '#fffdf8',
    border: 'rgba(92, 80, 62, 0.22)',
    borderSub: 'rgba(92, 80, 62, 0.13)',
    text: '#23201c',
    muted: '#665e52',
    hoverBg: 'rgba(65, 53, 36, 0.05)',
    trackBg: 'rgba(65, 53, 36, 0.09)',
    indigo: '#24837b',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(188, 82, 21, 0.42) 50%, transparent 92%)',
    theadBg: '#f1ebe0',
    heatEmptyBg: '#ebe4d5',
    heatEmptyBorder: 'rgba(92, 80, 62, 0.22)'
  },
  latte: {
    panelBg: 'rgba(248, 249, 252, 0.985)',
    cardBg: '#eff1f5',
    subCardBg: '#ffffff',
    border: 'rgba(76, 79, 105, 0.20)',
    borderSub: 'rgba(76, 79, 105, 0.12)',
    text: '#4c4f69',
    muted: '#6c6f85',
    hoverBg: 'rgba(76, 79, 105, 0.055)',
    trackBg: 'rgba(76, 79, 105, 0.10)',
    indigo: '#1e66f5',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(136, 57, 239, 0.44) 50%, transparent 92%)',
    theadBg: '#e8ebf1',
    heatEmptyBg: '#e4e8f0',
    heatEmptyBorder: 'rgba(76, 79, 105, 0.22)'
  },
  dawn: {
    panelBg: 'rgba(255, 250, 244, 0.985)',
    cardBg: '#f5eee6',
    subCardBg: '#fffcf8',
    border: 'rgba(87, 82, 121, 0.20)',
    borderSub: 'rgba(87, 82, 121, 0.12)',
    text: '#464164',
    muted: '#6e6987',
    hoverBg: 'rgba(87, 82, 121, 0.05)',
    trackBg: 'rgba(87, 82, 121, 0.095)',
    indigo: '#b4637a',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(180, 99, 122, 0.45) 50%, transparent 92%)',
    theadBg: '#f2eae1',
    heatEmptyBg: '#eee4db',
    heatEmptyBorder: 'rgba(87, 82, 121, 0.21)'
  },
  sage: {
    panelBg: 'rgba(249, 252, 246, 0.985)',
    cardBg: '#ecf2e7',
    subCardBg: '#fcfef9',
    border: 'rgba(39, 55, 45, 0.19)',
    borderSub: 'rgba(39, 55, 45, 0.11)',
    text: '#27372d',
    muted: '#53675b',
    hoverBg: 'rgba(39, 55, 45, 0.05)',
    trackBg: 'rgba(39, 55, 45, 0.09)',
    indigo: '#2d8659',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(45, 134, 89, 0.44) 50%, transparent 92%)',
    theadBg: '#e7efe1',
    heatEmptyBg: '#e0ebda',
    heatEmptyBorder: 'rgba(39, 55, 45, 0.21)'
  },
  'github-light': {
    panelBg: '#ffffff',
    cardBg: '#f6f8fa',
    subCardBg: '#ffffff',
    border: 'rgba(31, 35, 40, 0.16)',
    borderSub: 'rgba(31, 35, 40, 0.10)',
    text: '#1f2328',
    muted: '#59636e',
    hoverBg: 'rgba(31, 35, 40, 0.045)',
    trackBg: 'rgba(31, 35, 40, 0.08)',
    indigo: '#0969da',
    rim: 'none',
    theadBg: '#f6f8fa',
    heatEmptyBg: '#ebedf0',
    heatEmptyBorder: 'rgba(31, 35, 40, 0.14)'
  },
  snow: {
    panelBg: '#f8fafc',
    cardBg: '#eceff4',
    subCardBg: '#f8fafc',
    border: 'rgba(46, 52, 64, 0.16)',
    borderSub: 'rgba(46, 52, 64, 0.10)',
    text: '#2e3440',
    muted: '#4c566a',
    hoverBg: 'rgba(46, 52, 64, 0.05)',
    trackBg: 'rgba(46, 52, 64, 0.09)',
    indigo: '#43658c',
    rim: 'none',
    theadBg: '#eceff4',
    heatEmptyBg: '#dfe5ee',
    heatEmptyBorder: 'rgba(46, 52, 64, 0.16)'
  },
  'solarized-light': {
    panelBg: '#fffcf2',
    cardBg: '#f5eedb',
    subCardBg: '#fffcf2',
    border: 'rgba(47, 69, 76, 0.18)',
    borderSub: 'rgba(47, 69, 76, 0.11)',
    text: '#2f454c',
    muted: '#52676f',
    hoverBg: 'rgba(47, 69, 76, 0.05)',
    trackBg: 'rgba(47, 69, 76, 0.09)',
    indigo: '#16689e',
    rim: 'none',
    theadBg: '#f3ecd9',
    heatEmptyBg: '#ebe4d0',
    heatEmptyBorder: 'rgba(47, 69, 76, 0.18)'
  },
  'stone-light': {
    panelBg: '#ffffff',
    cardBg: '#f5f4f0',
    subCardBg: '#ffffff',
    border: 'rgba(38, 36, 33, 0.15)',
    borderSub: 'rgba(38, 36, 33, 0.09)',
    text: '#262421',
    muted: '#5f5a53',
    hoverBg: 'rgba(38, 36, 33, 0.045)',
    trackBg: 'rgba(38, 36, 33, 0.085)',
    indigo: '#b34a27',
    rim: 'none',
    theadBg: '#f2f0ea',
    heatEmptyBg: '#eae7e0',
    heatEmptyBorder: 'rgba(38, 36, 33, 0.15)'
  },
  'mono-light': {
    panelBg: '#ffffff',
    cardBg: '#fafafa',
    subCardBg: '#ffffff',
    border: 'rgba(24, 24, 27, 0.14)',
    borderSub: 'rgba(24, 24, 27, 0.085)',
    text: '#09090b',
    muted: '#52525b',
    hoverBg: 'rgba(24, 24, 27, 0.045)',
    trackBg: 'rgba(24, 24, 27, 0.08)',
    indigo: '#18181b',
    rim: 'none',
    theadBg: '#f4f4f5',
    heatEmptyBg: '#f0f0f2',
    heatEmptyBorder: 'rgba(24, 24, 27, 0.14)'
  },
  'gemini-helium': {
    panelBg: 'rgba(216, 223, 233, 0.985)',
    cardBg: '#cdd5e2',
    subCardBg: '#dee4ee',
    border: 'rgba(53, 95, 168, 0.28)',
    borderSub: 'rgba(53, 95, 168, 0.18)',
    text: '#262d40',
    muted: '#3b465e',
    hoverBg: 'rgba(38, 45, 64, 0.06)',
    trackBg: 'rgba(38, 45, 64, 0.11)',
    indigo: '#1f4ea8',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(59, 113, 220, 0.48) 50%, rgba(184, 125, 20, 0.36) 76%, transparent 92%)',
    theadBg: '#c6cfdd',
    heatEmptyBg: '#bcc6d6',
    heatEmptyBorder: 'rgba(53, 95, 168, 0.28)'
  },
  obsidian: {
    panelBg: 'rgba(17, 19, 26, 0.98)',
    cardBg: 'rgba(255, 255, 255, 0.035)',
    subCardBg: 'rgba(255, 255, 255, 0.032)',
    border: 'rgba(255, 255, 255, 0.11)',
    borderSub: 'rgba(255, 255, 255, 0.072)',
    text: '#eceef2',
    muted: '#949cad',
    hoverBg: 'rgba(255, 255, 255, 0.07)',
    trackBg: 'rgba(255, 255, 255, 0.09)',
    indigo: '#818cf8',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(45, 212, 191, 0.45) 50%, transparent 92%)',
    theadBg: '#181b24',
    heatEmptyBg: '#23283a',
    heatEmptyBorder: 'rgba(148, 163, 184, 0.20)'
  },
  pine: {
    panelBg: 'rgba(22, 20, 17, 0.98)',
    cardBg: 'rgba(245, 232, 210, 0.04)',
    subCardBg: 'rgba(245, 232, 210, 0.034)',
    border: 'rgba(245, 232, 210, 0.13)',
    borderSub: 'rgba(245, 232, 210, 0.08)',
    text: '#f3ede2',
    muted: '#aba08e',
    hoverBg: 'rgba(245, 232, 210, 0.08)',
    trackBg: 'rgba(245, 232, 210, 0.10)',
    indigo: '#fbbf24',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(245, 158, 11, 0.48) 50%, transparent 92%)',
    theadBg: '#1f1c18',
    heatEmptyBg: '#2d2720',
    heatEmptyBorder: 'rgba(245, 232, 210, 0.19)'
  },
  aurora: {
    panelBg: 'rgba(13, 19, 36, 0.98)',
    cardBg: 'rgba(148, 187, 255, 0.048)',
    subCardBg: 'rgba(148, 187, 255, 0.036)',
    border: 'rgba(148, 187, 255, 0.16)',
    borderSub: 'rgba(148, 187, 255, 0.10)',
    text: '#edf4ff',
    muted: '#93a7cc',
    hoverBg: 'rgba(125, 211, 252, 0.09)',
    trackBg: 'rgba(148, 187, 255, 0.12)',
    indigo: '#38bdf8',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(56, 189, 248, 0.52) 45%, rgba(167, 139, 250, 0.5) 65%, transparent 92%)',
    theadBg: '#131c32',
    heatEmptyBg: '#1d2946',
    heatEmptyBorder: 'rgba(148, 187, 255, 0.22)'
  },
  nord: {
    panelBg: 'rgba(40, 46, 57, 0.985)',
    cardBg: 'rgba(236, 239, 244, 0.048)',
    subCardBg: 'rgba(236, 239, 244, 0.038)',
    border: 'rgba(216, 222, 233, 0.15)',
    borderSub: 'rgba(216, 222, 233, 0.09)',
    text: '#eceff4',
    muted: '#aeb9cc',
    hoverBg: 'rgba(136, 192, 208, 0.11)',
    trackBg: 'rgba(216, 222, 233, 0.12)',
    indigo: '#88c0d0',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(136, 192, 208, 0.52) 50%, transparent 92%)',
    theadBg: '#2c3340',
    heatEmptyBg: '#3c4456',
    heatEmptyBorder: 'rgba(216, 222, 233, 0.22)'
  },
  mocha: {
    panelBg: 'rgba(30, 30, 46, 0.985)',
    cardBg: 'rgba(205, 214, 244, 0.048)',
    subCardBg: 'rgba(205, 214, 244, 0.036)',
    border: 'rgba(205, 214, 244, 0.15)',
    borderSub: 'rgba(205, 214, 244, 0.09)',
    text: '#cdd6f4',
    muted: '#a6adc8',
    hoverBg: 'rgba(203, 166, 247, 0.10)',
    trackBg: 'rgba(205, 214, 244, 0.11)',
    indigo: '#cba6f7',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(203, 166, 247, 0.44) 50%, transparent 92%)',
    theadBg: '#252538',
    heatEmptyBg: '#2b2b40',
    heatEmptyBorder: 'rgba(205, 214, 244, 0.18)'
  },
  'rose-pine': {
    panelBg: 'rgba(31, 29, 46, 0.985)',
    cardBg: 'rgba(224, 222, 244, 0.046)',
    subCardBg: 'rgba(224, 222, 244, 0.035)',
    border: 'rgba(224, 222, 244, 0.14)',
    borderSub: 'rgba(224, 222, 244, 0.085)',
    text: '#e0def4',
    muted: '#9e9ab8',
    hoverBg: 'rgba(235, 188, 186, 0.10)',
    trackBg: 'rgba(224, 222, 244, 0.11)',
    indigo: '#ebbcba',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(235, 188, 186, 0.44) 50%, transparent 92%)',
    theadBg: '#26233a',
    heatEmptyBg: '#2c2842',
    heatEmptyBorder: 'rgba(224, 222, 244, 0.18)'
  },
  tokyo: {
    panelBg: 'rgba(26, 27, 38, 0.985)',
    cardBg: 'rgba(192, 202, 245, 0.048)',
    subCardBg: 'rgba(192, 202, 245, 0.036)',
    border: 'rgba(192, 202, 245, 0.15)',
    borderSub: 'rgba(192, 202, 245, 0.09)',
    text: '#c0caf5',
    muted: '#9aa5ce',
    hoverBg: 'rgba(122, 162, 247, 0.11)',
    trackBg: 'rgba(192, 202, 245, 0.11)',
    indigo: '#7aa2f7',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(122, 162, 247, 0.44) 50%, transparent 92%)',
    theadBg: '#1f2335',
    heatEmptyBg: '#24283b',
    heatEmptyBorder: 'rgba(192, 202, 245, 0.19)'
  },
  'one-dark': {
    panelBg: '#282c34',
    cardBg: '#2f343f',
    subCardBg: '#282c34',
    border: 'rgba(220, 225, 234, 0.14)',
    borderSub: 'rgba(220, 225, 234, 0.085)',
    text: '#dce1ea',
    muted: '#9da5b4',
    hoverBg: 'rgba(220, 225, 234, 0.065)',
    trackBg: 'rgba(220, 225, 234, 0.10)',
    indigo: '#61afef',
    rim: 'none',
    theadBg: '#2c313c',
    heatEmptyBg: '#323844',
    heatEmptyBorder: 'rgba(220, 225, 234, 0.16)'
  },
  'github-dark': {
    panelBg: '#161b22',
    cardBg: '#1c2128',
    subCardBg: '#161b22',
    border: 'rgba(240, 246, 252, 0.14)',
    borderSub: 'rgba(240, 246, 252, 0.085)',
    text: '#e6edf3',
    muted: '#8d96a0',
    hoverBg: 'rgba(240, 246, 252, 0.065)',
    trackBg: 'rgba(240, 246, 252, 0.10)',
    indigo: '#58a6ff',
    rim: 'none',
    theadBg: '#1c2128',
    heatEmptyBg: '#21262d',
    heatEmptyBorder: 'rgba(240, 246, 252, 0.15)'
  },
  'mono-dark': {
    panelBg: '#111113',
    cardBg: '#18181b',
    subCardBg: '#111113',
    border: 'rgba(255, 255, 255, 0.13)',
    borderSub: 'rgba(255, 255, 255, 0.075)',
    text: '#fafafa',
    muted: '#a1a1aa',
    hoverBg: 'rgba(255, 255, 255, 0.065)',
    trackBg: 'rgba(255, 255, 255, 0.10)',
    indigo: '#d4d4d8',
    rim: 'none',
    theadBg: '#18181b',
    heatEmptyBg: '#1e1e22',
    heatEmptyBorder: 'rgba(255, 255, 255, 0.14)'
  },
  'gemini-carbon': {
    panelBg: 'rgba(33, 35, 41, 0.985)',
    cardBg: 'rgba(200, 208, 224, 0.048)',
    subCardBg: 'rgba(200, 208, 224, 0.036)',
    border: 'rgba(226, 192, 125, 0.22)',
    borderSub: 'rgba(200, 208, 224, 0.12)',
    text: '#c6c8ce',
    muted: '#9fa5b4',
    hoverBg: 'rgba(61, 108, 212, 0.12)',
    trackBg: 'rgba(200, 208, 224, 0.11)',
    indigo: '#7aa4ff',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(226, 192, 125, 0.46) 44%, rgba(61, 108, 212, 0.48) 68%, transparent 92%)',
    theadBg: '#1c1d22',
    heatEmptyBg: '#262830',
    heatEmptyBorder: 'rgba(226, 192, 125, 0.22)'
  },
  'gemini-neon': {
    panelBg: 'rgba(32, 35, 48, 0.985)',
    cardBg: 'rgba(184, 156, 245, 0.05)',
    subCardBg: 'rgba(184, 156, 245, 0.036)',
    border: 'rgba(235, 124, 142, 0.24)',
    borderSub: 'rgba(184, 156, 245, 0.13)',
    text: '#c6c8d2',
    muted: '#a1a4bc',
    hoverBg: 'rgba(235, 124, 142, 0.12)',
    trackBg: 'rgba(184, 156, 245, 0.12)',
    indigo: '#f0829a',
    rim: 'linear-gradient(90deg, transparent 8%, rgba(235, 124, 142, 0.48) 46%, rgba(184, 156, 245, 0.48) 68%, transparent 92%)',
    theadBg: '#1b1d27',
    heatEmptyBg: '#262938',
    heatEmptyBorder: 'rgba(235, 124, 142, 0.24)'
  }
};

export const PRISM_THEME_SPECS: readonly PrismThemeSpec[] = PRISM_THEME_CATALOG.map((item) => {
  const popover = THEME_POPOVER_PALETTES[item.id];
  return popover ? { ...item, popover } : { ...item };
});

const THEME_BY_ID = /* @__PURE__ */ new Map<PrismThemeMode, PrismThemeSpec>(
  PRISM_THEME_SPECS.map((t) => [t.id, t])
);

export function getPrismThemeSpec(mode: PrismThemeMode): PrismThemeSpec {
  return THEME_BY_ID.get(mode) ?? THEME_BY_ID.get('obsidian')!;
}
