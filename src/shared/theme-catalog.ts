// 21 套视觉主题轻量目录（不含 Layer 2 弹框专用的 8.4KB popover 调色板，避免污染 dist/app.html）

import { PRISM_THEME_IDS, isPrismThemeMode } from './theme-ids.js';
import { normalizePluginLocale } from '../i18n/locale-utils.js';
import type { PrismThemeMode } from './types.js';

export { PRISM_THEME_IDS, isPrismThemeMode };

export type PrismThemeScheme = 'light' | 'dark' | 'auto';

export interface PrismThemeCatalogSpec {
  id: PrismThemeMode;
  scheme: PrismThemeScheme;
  /** 是否为偏扁平化、精简配色的无光晕风格主题 */
  flat?: boolean;
  name: string;
  nameTw: string;
  nameEn: string;
  desc: string;
  swatch: string;
  dots: [string, string, string];
}

export const PRISM_THEME_CATALOG: readonly PrismThemeCatalogSpec[] = [
  // ===== 精选浅色主题（10 套） =====
  {
    id: 'crystal',
    scheme: 'light',
    name: '冰川琉璃',
    nameTw: '冰川琉璃',
    nameEn: 'Glacier Quartz',
    desc: '通透冷白冰蓝浅色',
    swatch: 'linear-gradient(135deg,#f4f7fc 0%,#e0f2fe 54%,#0d9488 100%)',
    dots: ['#f4f7fc', '#ffffff', '#0d9488']
  },
  {
    id: 'paper',
    scheme: 'light',
    name: '暖纸书卷',
    nameTw: '暖紙書卷',
    nameEn: 'Flexoki Paper',
    desc: '米白羊皮纸暖调护眼',
    swatch: 'linear-gradient(135deg,#faf7f0 0%,#efe7d6 54%,#24837b 100%)',
    dots: ['#faf7f0', '#fffdf8', '#24837b']
  },
  {
    id: 'latte',
    scheme: 'light',
    name: '拿铁柔雾',
    nameTw: '拿鐵柔霧',
    nameEn: 'Catppuccin Latte',
    desc: '柔和奶油粉彩蓝紫',
    swatch: 'linear-gradient(135deg,#eff1f5 0%,#dce0e8 50%,#1e66f5 78%,#8839ef 100%)',
    dots: ['#eff1f5', '#fafbfd', '#1e66f5']
  },
  {
    id: 'dawn',
    scheme: 'light',
    name: '玫瑰晨曦',
    nameTw: '玫瑰晨曦',
    nameEn: 'Rosé Pine Dawn',
    desc: '低饱和柔粉暮紫雅致',
    swatch: 'linear-gradient(135deg,#faf4ed 0%,#f2e9e1 52%,#b4637a 82%,#907aa9 100%)',
    dots: ['#faf4ed', '#fffaf3', '#b4637a']
  },
  {
    id: 'sage',
    scheme: 'light',
    name: '青岚竹韵',
    nameTw: '青嵐竹韻',
    nameEn: 'Everforest Sage',
    desc: '清雅淡青森系护眼',
    swatch: 'linear-gradient(135deg,#f2f6ee 0%,#e2ecdc 52%,#2d8659 100%)',
    dots: ['#f2f6ee', '#fafdf7', '#2d8659']
  },
  {
    id: 'github-light',
    scheme: 'light',
    flat: true,
    name: '简白原典',
    nameTw: '簡白原典',
    nameEn: 'GitHub Light',
    desc: 'GitHub Primer 扁平净白蓝',
    swatch: 'linear-gradient(135deg,#f6f8fa 0%,#ffffff 54%,#0969da 100%)',
    dots: ['#f6f8fa', '#ffffff', '#0969da']
  },
  {
    id: 'snow',
    scheme: 'light',
    flat: true,
    name: '北欧雪原',
    nameTw: '北歐雪原',
    nameEn: 'Nord Snow',
    desc: 'Nord 冰灰低眩光扁平浅色',
    swatch: 'linear-gradient(135deg,#e5e9f0 0%,#eceff4 54%,#43658c 100%)',
    dots: ['#e5e9f0', '#f8fafc', '#43658c']
  },
  {
    id: 'solarized-light',
    scheme: 'light',
    flat: true,
    name: '日光暖沙',
    nameTw: '日光暖沙',
    nameEn: 'Solarized Light',
    desc: 'Solarized 经典暖沙护眼扁平',
    swatch: 'linear-gradient(135deg,#fdf6e3 0%,#eee8d5 54%,#16689e 100%)',
    dots: ['#fdf6e3', '#eee8d5', '#16689e']
  },
  {
    id: 'stone-light',
    scheme: 'light',
    flat: true,
    name: '暖石素雅',
    nameTw: '暖石素雅',
    nameEn: 'Warm Stone',
    desc: '极简暖石白与克制暖陶扁平',
    swatch: 'linear-gradient(135deg,#f5f4f0 0%,#ffffff 54%,#b34a27 100%)',
    dots: ['#f5f4f0', '#ffffff', '#b34a27']
  },
  {
    id: 'mono-light',
    scheme: 'light',
    flat: true,
    name: '素白极简',
    nameTw: '素白極簡',
    nameEn: 'Minimal White',
    desc: '纯净黑白灰单色极致扁平',
    swatch: 'linear-gradient(135deg,#fafafa 0%,#f4f4f5 54%,#18181b 100%)',
    dots: ['#fafafa', '#ffffff', '#18181b']
  },

  // ===== 深邃暗色主题（10 套） =====
  {
    id: 'obsidian',
    scheme: 'dark',
    name: '星蚀曜石',
    nameTw: '星蝕曜石',
    nameEn: 'Eclipse Obsidian',
    desc: '冷石墨旗舰暗色',
    swatch: 'linear-gradient(135deg,#0b0d12 0%,#1a1e28 55%,#2dd4bf 100%)',
    dots: ['#0b0d12', '#1a1e28', '#2dd4bf']
  },
  {
    id: 'pine',
    scheme: 'dark',
    name: '松烟墨韵',
    nameTw: '松煙墨韻',
    nameEn: 'Smoky Pine',
    desc: '低蓝光暖炭护眼',
    swatch: 'linear-gradient(135deg,#11100e 0%,#26211a 55%,#f59e0b 100%)',
    dots: ['#11100e', '#221f1b', '#f59e0b']
  },
  {
    id: 'aurora',
    scheme: 'dark',
    name: '极光幻境',
    nameTw: '極光幻境',
    nameEn: 'Aurora Borealis',
    desc: '深蓝夜幕流动光带',
    swatch: 'linear-gradient(135deg,#070b16 0%,#1e3a8a 48%,#38bdf8 78%,#a78bfa 100%)',
    dots: ['#070b16', '#151e34', '#38bdf8']
  },
  {
    id: 'nord',
    scheme: 'dark',
    name: '北欧极夜',
    nameTw: '北歐極夜',
    nameEn: 'Nord Polar Night',
    desc: '经典冰霜雾蓝低疲劳',
    swatch: 'linear-gradient(135deg,#242933 0%,#3b4252 54%,#88c0d0 100%)',
    dots: ['#242933', '#2e3440', '#88c0d0']
  },
  {
    id: 'mocha',
    scheme: 'dark',
    name: '摩卡夜幕',
    nameTw: '摩卡夜幕',
    nameEn: 'Catppuccin Mocha',
    desc: '人气温润紫灰炭底暗色',
    swatch: 'linear-gradient(135deg,#181825 0%,#313244 54%,#cba6f7 100%)',
    dots: ['#181825', '#1e1e2e', '#cba6f7']
  },
  {
    id: 'rose-pine',
    scheme: 'dark',
    name: '玫瑰月夜',
    nameTw: '玫瑰月夜',
    nameEn: 'Rosé Pine',
    desc: '深暮紫炭与低饱和玫瑰金',
    swatch: 'linear-gradient(135deg,#191724 0%,#26233a 54%,#ebbcba 100%)',
    dots: ['#191724', '#1f1d2e', '#ebbcba']
  },
  {
    id: 'tokyo',
    scheme: 'dark',
    name: '东京夜色',
    nameTw: '東京夜色',
    nameEn: 'Tokyo Night',
    desc: '经典深蓝靛夜幕沉稳配色',
    swatch: 'linear-gradient(135deg,#16161e 0%,#24283b 54%,#7aa2f7 100%)',
    dots: ['#16161e', '#1a1b26', '#7aa2f7']
  },
  {
    id: 'one-dark',
    scheme: 'dark',
    flat: true,
    name: '原子暗夜',
    nameTw: '原子暗夜',
    nameEn: 'One Dark',
    desc: 'One Dark 经典中灰耐看扁平',
    swatch: 'linear-gradient(135deg,#21252b 0%,#2c313c 54%,#61afef 100%)',
    dots: ['#21252b', '#282c34', '#61afef']
  },
  {
    id: 'github-dark',
    scheme: 'dark',
    flat: true,
    name: '简黑原典',
    nameTw: '簡黑原典',
    nameEn: 'GitHub Dark',
    desc: 'GitHub Primer 扁平深墨蓝',
    swatch: 'linear-gradient(135deg,#0d1117 0%,#21262d 54%,#58a6ff 100%)',
    dots: ['#0d1117', '#161b22', '#58a6ff']
  },
  {
    id: 'mono-dark',
    scheme: 'dark',
    flat: true,
    name: '纯墨极简',
    nameTw: '純墨極簡',
    nameEn: 'Minimal Ink',
    desc: '纯净黑白灰单色极致扁平',
    swatch: 'linear-gradient(135deg,#09090b 0%,#18181b 54%,#d4d4d8 100%)',
    dots: ['#09090b', '#18181b', '#d4d4d8']
  },

  // ===== 自适应系统主题（1 套） =====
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

const CATALOG_BY_ID = /* @__PURE__ */ new Map<PrismThemeMode, PrismThemeCatalogSpec>(
  PRISM_THEME_CATALOG.map((t) => [t.id, t])
);

export function getPrismThemeCatalogSpec(mode: PrismThemeMode): PrismThemeCatalogSpec {
  return CATALOG_BY_ID.get(mode) ?? CATALOG_BY_ID.get('obsidian')!;
}

export function isLightPrismTheme(mode: PrismThemeMode | string | null | undefined): boolean {
  if (!mode) return false;
  return CATALOG_BY_ID.get(mode as PrismThemeMode)?.scheme === 'light';
}

export function isDarkPrismTheme(mode: PrismThemeMode | string | null | undefined): boolean {
  if (!mode) return false;
  return CATALOG_BY_ID.get(mode as PrismThemeMode)?.scheme === 'dark';
}

const THEME_DESC_I18N: Record<PrismThemeMode, readonly [string, string]> = {
  crystal: ['通透冷白冰藍淺色', 'Crisp cool-white & glacier blue'],
  paper: ['米白羊皮紙暖調護眼', 'Warm parchment eye-care light'],
  latte: ['柔和奶油粉彩藍紫', 'Soft pastel cream & lavender'],
  dawn: ['低飽和柔粉暮紫雅致', 'Muted rose & twilight pastel'],
  sage: ['清雅淡青森系護眼', 'Gentle sage green eye-care'],
  'github-light': ['GitHub Primer 扁平淨白藍', 'Clean flat GitHub Primer light'],
  snow: ['Nord 冰灰低眩光扁平淺色', 'Low-glare Nord arctic flat light'],
  'solarized-light': ['Solarized 經典暖沙護眼扁平', 'Classic warm-sand Solarized flat'],
  'stone-light': ['極簡暖石白與克制暖陶扁平', 'Minimal warm stone & clay flat'],
  'mono-light': ['純淨黑白灰單色極致扁平', 'Pure monochrome flat light'],
  obsidian: ['冷石墨旗艦暗色', 'Cool graphite flagship dark'],
  pine: ['低藍光暖炭護眼', 'Low-blue-light warm charcoal'],
  aurora: ['深藍夜幕流動光帶', 'Deep night blue & aurora glow'],
  nord: ['經典冰霜霧藍低疲勞', 'Classic frosted Nord arctic dark'],
  mocha: ['人氣溫潤紫灰炭底暗色', 'Popular warm lavender charcoal'],
  'rose-pine': ['深暮紫炭與低飽和玫瑰金', 'Deep twilight & muted rose gold'],
  tokyo: ['經典深藍靛夜幕沉穩配色', 'Classic indigo Tokyo night'],
  'one-dark': ['One Dark 經典中灰耐看扁平', 'Classic balanced One Dark flat'],
  'github-dark': ['GitHub Primer 扁平深墨藍', 'Clean flat GitHub Primer dark'],
  'mono-dark': ['純淨黑白灰單色極致扁平', 'Pure monochrome flat dark'],
  host: ['自適應目前主介面', 'Match host appearance']
};

/** 按语言代码返回主题显示名（en / zh-TW / zh-CN） */
export function getPrismThemeDisplayName(spec: PrismThemeCatalogSpec, locale?: string | null): string {
  const norm = normalizePluginLocale(locale);
  if (norm === 'en') return spec.nameEn;
  if (norm === 'zh-TW') return spec.nameTw;
  return spec.name;
}

/** 按语言代码返回主题简短描述（en / zh-TW / zh-CN） */
export function getPrismThemeDisplayDesc(spec: PrismThemeCatalogSpec, locale?: string | null): string {
  const norm = normalizePluginLocale(locale);
  const pair = THEME_DESC_I18N[spec.id];
  if (norm === 'en') return pair?.[1] ?? spec.desc;
  if (norm === 'zh-TW') return pair?.[0] ?? spec.desc;
  return spec.desc;
}
