// 24 套视觉主题轻量目录（不含 Layer 2 弹框专用的 popover 调色板，避免污染 dist/app.html）
// 其中 Gemini Carbon / Neon / Helium 配色致敬 OrangeOrcaDraws/gemini-chan-theme（MIT 配置部分，不含 CC BY-NC-SA 4.0 角色原画）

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

// [id, scheme, flat(0|1), name, nameTw|''(同name), nameEn, desc, descTw, descEn, dot0, dot1, dot2]
type CompactThemeRow = readonly [
  PrismThemeMode,
  PrismThemeScheme,
  0 | 1,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string
];

const COMPACT_THEME_ROWS: readonly CompactThemeRow[] = [
  // ===== 精选浅色主题（11 套） =====
  ['crystal', 'light', 0, '冰川琉璃', '', 'Glacier Quartz', '通透冷白冰蓝浅色', '通透冷白冰藍淺色', 'Crisp cool-white & glacier blue', '#f4f7fc', '#ffffff', '#0d9488'],
  ['paper', 'light', 0, '暖纸书卷', '暖紙書卷', 'Flexoki Paper', '米白羊皮纸暖调护眼', '米白羊皮紙暖調護眼', 'Warm parchment eye-care light', '#faf7f0', '#fffdf8', '#24837b'],
  ['latte', 'light', 0, '拿铁柔雾', '拿鐵柔霧', 'Catppuccin Latte', '柔和奶油粉彩蓝紫', '柔和奶油粉彩藍紫', 'Soft pastel cream & lavender', '#eff1f5', '#fafbfd', '#1e66f5'],
  ['dawn', 'light', 0, '玫瑰晨曦', '', 'Rosé Pine Dawn', '低饱和柔粉暮紫雅致', '低飽和柔粉暮紫雅致', 'Muted rose & twilight pastel', '#faf4ed', '#fffaf3', '#b4637a'],
  ['sage', 'light', 0, '青岚竹韵', '青嵐竹韻', 'Everforest Sage', '清雅淡青森系护眼', '清雅淡青森系護眼', 'Gentle sage green eye-care', '#f2f6ee', '#fafdf7', '#2d8659'],
  ['github-light', 'light', 1, '简白原典', '簡白原典', 'GitHub Light', 'GitHub Primer 扁平净白蓝', 'GitHub Primer 扁平淨白藍', 'Clean flat GitHub Primer light', '#f6f8fa', '#ffffff', '#0969da'],
  ['snow', 'light', 1, '北欧雪原', '北歐雪原', 'Nord Snow', 'Nord 冰灰低眩光扁平浅色', 'Nord 冰灰低眩光扁平淺色', 'Low-glare Nord arctic flat light', '#e5e9f0', '#f8fafc', '#43658c'],
  ['solarized-light', 'light', 1, '日光暖沙', '', 'Solarized Light', 'Solarized 经典暖沙护眼扁平', 'Solarized 經典暖沙護眼扁平', 'Classic warm-sand Solarized flat', '#fdf6e3', '#eee8d5', '#16689e'],
  ['stone-light', 'light', 1, '暖石素雅', '', 'Warm Stone', '极简暖石白与克制暖陶扁平', '極簡暖石白與克制暖陶扁平', 'Minimal warm stone & clay flat', '#f5f4f0', '#ffffff', '#b34a27'],
  ['mono-light', 'light', 1, '素白极简', '素白極簡', 'Minimal White', '纯净黑白灰单色极致扁平', '純淨黑白灰單色極致扁平', 'Pure monochrome flat light', '#fafafa', '#ffffff', '#18181b'],
  ['gemini-helium', 'light', 0, '双子氦雾', '雙子氦霧', 'Gemini Helium', '02 He · 清透晨雾灰与极光蓝浅色', '02 He · 清透晨霧灰與極光藍淺色', '02 He · Calm dove-gray light & aurora blue', '#c4cddb', '#d8dfe9', '#3b71dc'],

  // ===== 深邃暗色主题（12 套） =====
  ['obsidian', 'dark', 0, '星蚀曜石', '星蝕曜石', 'Eclipse Obsidian', '冷石墨旗舰暗色', '冷石墨旗艦暗色', 'Cool graphite flagship dark', '#0b0d12', '#1a1e28', '#2dd4bf'],
  ['pine', 'dark', 0, '松烟墨韵', '松煙墨韻', 'Smoky Pine', '低蓝光暖炭护眼', '低藍光暖炭護眼', 'Low-blue-light warm charcoal', '#11100e', '#221f1b', '#f59e0b'],
  ['aurora', 'dark', 0, '极光幻境', '極光幻境', 'Aurora Borealis', '深蓝夜幕流动光带', '深藍夜幕流動光帶', 'Deep night blue & aurora glow', '#070b16', '#151e34', '#38bdf8'],
  ['nord', 'dark', 0, '北欧极夜', '北歐極夜', 'Nord Polar Night', '经典冰霜雾蓝低疲劳', '經典冰霜霧藍低疲勞', 'Classic frosted Nord arctic dark', '#242933', '#2e3440', '#88c0d0'],
  ['mocha', 'dark', 0, '摩卡夜幕', '', 'Catppuccin Mocha', '人气温润紫灰炭底暗色', '人氣溫潤紫灰炭底暗色', 'Popular warm lavender charcoal', '#181825', '#1e1e2e', '#cba6f7'],
  ['rose-pine', 'dark', 0, '玫瑰月夜', '', 'Rosé Pine', '深暮紫炭与低饱和玫瑰金', '深暮紫炭與低飽和玫瑰金', 'Deep twilight & muted rose gold', '#191724', '#1f1d2e', '#ebbcba'],
  ['tokyo', 'dark', 0, '东京夜色', '東京夜色', 'Tokyo Night', '经典深蓝靛夜幕沉稳配色', '經典深藍靛夜幕沉穩配色', 'Classic indigo Tokyo night', '#16161e', '#1a1b26', '#7aa2f7'],
  ['one-dark', 'dark', 1, '原子暗夜', '', 'One Dark', 'One Dark 经典中灰耐看扁平', 'One Dark 經典中灰耐看扁平', 'Classic balanced One Dark flat', '#21252b', '#282c34', '#61afef'],
  ['github-dark', 'dark', 1, '简黑原典', '簡黑原典', 'GitHub Dark', 'GitHub Primer 扁平深墨蓝', 'GitHub Primer 扁平深墨藍', 'Clean flat GitHub Primer dark', '#0d1117', '#161b22', '#58a6ff'],
  ['mono-dark', 'dark', 1, '纯墨极简', '純墨極簡', 'Minimal Ink', '纯净黑白灰单色极致扁平', '純淨黑白灰單色極致扁平', 'Pure monochrome flat dark', '#09090b', '#18181b', '#d4d4d8'],
  ['gemini-carbon', 'dark', 0, '双子碳墨', '雙子碳墨', 'Gemini Carbon', '06 C · 低眩光深炭灰与暖金钴蓝', '06 C · 低眩光深炭灰與暖金鈷藍', '06 C · Low-glare charcoal, warm gold & cobalt', '#1b1c20', '#212329', '#3d6cd4'],
  ['gemini-neon', 'dark', 0, '双子霓虹', '雙子霓虹', 'Gemini Neon', '10 Ne · 深靛炭灰与珊瑚霓虹紫', '10 Ne · 深靛炭灰與珊瑚霓虹紫', '10 Ne · Deep indigo charcoal, coral & violet', '#1a1c25', '#202330', '#b84967'],

  // ===== 自适应系统主题（1 套） =====
  ['host', 'auto', 0, '跟随系统', '跟隨系統', 'Follow System', '自适应当前主界面', '自適應目前主介面', 'Match host appearance', '#0f172a', '#64748b', '#f1f5f9']
];

const THEME_DESC_I18N: ReadonlyMap<PrismThemeMode, readonly [string, string]> = /* @__PURE__ */ new Map(
  COMPACT_THEME_ROWS.map((r) => [r[0], [r[7], r[8]] as const])
);

export const PRISM_THEME_CATALOG: readonly PrismThemeCatalogSpec[] = COMPACT_THEME_ROWS.map(
  ([id, scheme, flat, name, nameTw, nameEn, desc, , , d0, d1, d2]) => {
    const spec: PrismThemeCatalogSpec = {
      id,
      scheme,
      name,
      nameTw: nameTw || name,
      nameEn,
      desc,
      swatch:
        scheme === 'auto'
          ? `linear-gradient(135deg,${d0} 0%,${d0} 50%,${d2} 50%,${d2} 100%)`
          : `linear-gradient(135deg,${d0} 0%,${d1} 54%,${d2} 100%)`,
      dots: [d0, d1, d2]
    };
    if (flat) spec.flat = true;
    return spec;
  }
);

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
  const pair = THEME_DESC_I18N.get(spec.id);
  if (norm === 'en') return pair?.[1] ?? spec.desc;
  if (norm === 'zh-TW') return pair?.[0] ?? spec.desc;
  return spec.desc;
}
