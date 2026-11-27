// 统一 10 套视觉主题目录（5 套经典浅色 + 4 套深邃暗色 + 1 套跟随系统）
// 作为前端看板、偏好设置、弹窗 Shadow DOM 与全客户端换肤引擎的单一事实源。

import type { PrismThemeMode } from './types.js';

export type PrismThemeScheme = 'light' | 'dark' | 'auto';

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

export interface PrismThemeSpec {
  id: PrismThemeMode;
  scheme: PrismThemeScheme;
  name: string;
  nameTw: string;
  nameEn: string;
  desc: string;
  swatch: string;
  dots: [string, string, string];
  popover?: PrismThemePopoverPalette;
}

export const PRISM_THEME_SPECS: readonly PrismThemeSpec[] = [
  // ===== 精选浅色主题（5 套） =====
  {
    id: 'crystal',
    scheme: 'light',
    name: '冰川琉璃',
    nameTw: '冰川琉璃',
    nameEn: 'Glacier Quartz',
    desc: '通透冷白冰蓝浅色',
    swatch: 'linear-gradient(135deg,#f4f7fc 0%,#e0f2fe 54%,#0d9488 100%)',
    dots: ['#f4f7fc', '#ffffff', '#0d9488'],
    popover: {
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
    }
  },
  {
    id: 'paper',
    scheme: 'light',
    name: '暖纸书卷',
    nameTw: '暖紙書卷',
    nameEn: 'Flexoki Paper',
    desc: '米白羊皮纸暖调护眼',
    swatch: 'linear-gradient(135deg,#faf7f0 0%,#efe7d6 54%,#24837b 100%)',
    dots: ['#faf7f0', '#fffdf8', '#24837b'],
    popover: {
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
    }
  },
  {
    id: 'latte',
    scheme: 'light',
    name: '拿铁柔雾',
    nameTw: '拿鐵柔霧',
    nameEn: 'Catppuccin Latte',
    desc: '柔和奶油粉彩蓝紫',
    swatch: 'linear-gradient(135deg,#eff1f5 0%,#dce0e8 50%,#1e66f5 78%,#8839ef 100%)',
    dots: ['#eff1f5', '#fafbfd', '#1e66f5'],
    popover: {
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
    }
  },
  {
    id: 'dawn',
    scheme: 'light',
    name: '玫瑰晨曦',
    nameTw: '玫瑰晨曦',
    nameEn: 'Rosé Pine Dawn',
    desc: '低饱和柔粉暮紫雅致',
    swatch: 'linear-gradient(135deg,#faf4ed 0%,#f2e9e1 52%,#b4637a 82%,#907aa9 100%)',
    dots: ['#faf4ed', '#fffaf3', '#b4637a'],
    popover: {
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
    }
  },
  {
    id: 'sage',
    scheme: 'light',
    name: '青岚竹韵',
    nameTw: '青嵐竹韻',
    nameEn: 'Everforest Sage',
    desc: '清雅淡青森系护眼',
    swatch: 'linear-gradient(135deg,#f2f6ee 0%,#e2ecdc 52%,#2d8659 100%)',
    dots: ['#f2f6ee', '#fafdf7', '#2d8659'],
    popover: {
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
    }
  },

  // ===== 深邃暗色与自适应主题（5 套） =====
  {
    id: 'obsidian',
    scheme: 'dark',
    name: '星蚀曜石',
    nameTw: '星蝕曜石',
    nameEn: 'Eclipse Obsidian',
    desc: '冷石墨旗舰暗色',
    swatch: 'linear-gradient(135deg,#0b0d12 0%,#1a1e28 55%,#2dd4bf 100%)',
    dots: ['#0b0d12', '#1a1e28', '#2dd4bf'],
    popover: {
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
    }
  },
  {
    id: 'pine',
    scheme: 'dark',
    name: '松烟墨韵',
    nameTw: '松煙墨韻',
    nameEn: 'Smoky Pine',
    desc: '低蓝光暖炭护眼',
    swatch: 'linear-gradient(135deg,#11100e 0%,#26211a 55%,#f59e0b 100%)',
    dots: ['#11100e', '#221f1b', '#f59e0b'],
    popover: {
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
    }
  },
  {
    id: 'aurora',
    scheme: 'dark',
    name: '极光幻境',
    nameTw: '極光幻境',
    nameEn: 'Aurora Borealis',
    desc: '深蓝夜幕流动光带',
    swatch: 'linear-gradient(135deg,#070b16 0%,#1e3a8a 48%,#38bdf8 78%,#a78bfa 100%)',
    dots: ['#070b16', '#151e34', '#38bdf8'],
    popover: {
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
    }
  },
  {
    id: 'nord',
    scheme: 'dark',
    name: '北欧极夜',
    nameTw: '北歐極夜',
    nameEn: 'Nord Polar Night',
    desc: '经典冰霜雾蓝低疲劳',
    swatch: 'linear-gradient(135deg,#242933 0%,#3b4252 54%,#88c0d0 100%)',
    dots: ['#242933', '#2e3440', '#88c0d0'],
    popover: {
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
    }
  },
  {
    id: 'host',
    scheme: 'auto',
    name: '跟随系统',
    nameTw: '跟隨系統',
    nameEn: 'Follow System',
    desc: '自适应当前主界面',
    swatch: 'linear-gradient(135deg,#0f172a 0%,#0f172a 50%,#f1f5f9 50%,#f1f5f9 100%)',
    dots: ['#0f172a', '#64748b', '#f1f5f9']
  }
];

export const PRISM_THEME_IDS: readonly PrismThemeMode[] = PRISM_THEME_SPECS.map((t) => t.id);

const THEME_BY_ID = new Map<PrismThemeMode, PrismThemeSpec>(PRISM_THEME_SPECS.map((t) => [t.id, t]));

export function isPrismThemeMode(val: unknown): val is PrismThemeMode {
  return typeof val === 'string' && THEME_BY_ID.has(val as PrismThemeMode);
}

export function getPrismThemeSpec(mode: PrismThemeMode): PrismThemeSpec {
  return THEME_BY_ID.get(mode) ?? THEME_BY_ID.get('obsidian')!;
}

export function isLightPrismTheme(mode: PrismThemeMode | string | null | undefined): boolean {
  if (!mode) return false;
  return THEME_BY_ID.get(mode as PrismThemeMode)?.scheme === 'light';
}

export function isDarkPrismTheme(mode: PrismThemeMode | string | null | undefined): boolean {
  if (!mode) return false;
  return THEME_BY_ID.get(mode as PrismThemeMode)?.scheme === 'dark';
}
