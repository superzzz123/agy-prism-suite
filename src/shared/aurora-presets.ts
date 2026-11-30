// 任务极光流光配色预设、颜色规范化与渐变构建（设置面板与 Layer 2 渲染层共享单一事实来源）

import { normalizePluginLocale } from '../i18n/locale-utils.js';
import {
  ACCENT_AURORA_STOP_COLORS,
  AURORA_PRESET_COLORS,
  DEFAULT_AURORA_CUSTOM_COLORS,
  MAX_AURORA_CUSTOM_COLORS,
  MIN_AURORA_CUSTOM_COLORS,
  buildAuroraPreviewGradient,
  isPrismAuroraColorPreset,
  normalizeAuroraColorPreset,
  normalizeAuroraCustomColors,
  normalizeHexColor,
  resolveAuroraHexColors
} from './aurora-preset-core.js';
import type { PrismAuroraColorPreset } from './types.js';

export {
  ACCENT_AURORA_STOP_COLORS,
  DEFAULT_AURORA_CUSTOM_COLORS,
  MAX_AURORA_CUSTOM_COLORS,
  MIN_AURORA_CUSTOM_COLORS,
  buildAuroraPreviewGradient,
  isPrismAuroraColorPreset,
  normalizeAuroraColorPreset,
  normalizeAuroraCustomColors,
  normalizeHexColor,
  resolveAuroraHexColors
};

export interface AuroraColorPresetSpec {
  id: PrismAuroraColorPreset;
  label: string;
  description: string;
  /** 预设的 5 色流光色标；follow 与 custom 在运行时按当前强调色或用户色标解析 */
  colors: readonly string[];
}

/** 8 套精选默认流光配色 + 跟随强调色 + 自定义配色 */
export const AURORA_COLOR_PRESETS: readonly AuroraColorPresetSpec[] = [
  { id: 'follow', label: '跟随强调色', description: '随全局主题强调色自动联动', colors: AURORA_PRESET_COLORS.follow },
  { id: 'aurora', label: '北极极光', description: '翡翠青、海蓝与紫罗兰经典极光', colors: AURORA_PRESET_COLORS.aurora },
  { id: 'sunset', label: '落日熔金', description: '珊瑚粉、晚霞橘与暖琥珀金', colors: AURORA_PRESET_COLORS.sunset },
  { id: 'cyber', label: '赛博霓虹', description: '高饱和电青、霓虹洋红与幻紫', colors: AURORA_PRESET_COLORS.cyber },
  { id: 'ocean', label: '深海星潮', description: '深邃海蓝、冰川青与靛蓝微光', colors: AURORA_PRESET_COLORS.ocean },
  { id: 'sakura', label: '樱雾霞光', description: '柔和樱粉、淡紫暮霭与晴空蓝', colors: AURORA_PRESET_COLORS.sakura },
  { id: 'emerald', label: '秘境森光', description: '翠绿、嫩青柠与薄荷琉璃光带', colors: AURORA_PRESET_COLORS.emerald },
  { id: 'nebula', label: '星云幻紫', description: '电光紫、靛蓝星尘与玫瑰粉晕', colors: AURORA_PRESET_COLORS.nebula },
  { id: 'prism_rainbow', label: '棱镜七彩', description: '通透光谱折射五段虹彩流光', colors: AURORA_PRESET_COLORS.prism_rainbow },
  { id: 'custom', label: '自定义配色', description: '自由搭配 2~5 个流光色标', colors: AURORA_PRESET_COLORS.custom }
];

const PRESET_MAP: ReadonlyMap<PrismAuroraColorPreset, AuroraColorPresetSpec> = /* @__PURE__ */ new Map(
  AURORA_COLOR_PRESETS.map((spec) => [spec.id, spec])
);

export function getAuroraColorPresetSpec(preset?: PrismAuroraColorPreset): AuroraColorPresetSpec {
  return PRESET_MAP.get(preset ?? 'follow') ?? AURORA_COLOR_PRESETS[0];
}

const AURORA_PRESET_I18N: Record<PrismAuroraColorPreset, readonly [string, string, string, string]> = {
  // [labelTw, descTw, labelEn, descEn]
  follow: ['跟隨強調色', '隨全域主題強調色自動聯動', 'Follow Accent', 'Sync with global accent color'],
  aurora: ['北極極光', '翡翠青、海藍與紫羅蘭經典極光', 'Arctic Aurora', 'Emerald, ocean blue & violet glow'],
  sunset: ['落日熔金', '珊瑚粉、晚霞橘與暖琥珀金', 'Molten Sunset', 'Coral pink, dusk orange & warm amber'],
  cyber: ['賽博霓虹', '高飽和電青、霓虹洋紅與幻紫', 'Cyber Neon', 'Electric cyan, neon magenta & violet'],
  ocean: ['深海星潮', '深邃海藍、冰川青與靛藍微光', 'Deep Ocean', 'Deep sea blue, glacier cyan & indigo'],
  sakura: ['櫻霧霞光', '柔和櫻粉、淡紫暮靄與晴空藍', 'Sakura Mist', 'Soft sakura pink, lavender & sky blue'],
  emerald: ['秘境森光', '翠綠、嫩青檸與薄荷琉璃光帶', 'Forest Emerald', 'Emerald, lime & mint glass ribbon'],
  nebula: ['星雲幻紫', '電光紫、靛藍星塵與玫瑰粉暈', 'Nebula Violet', 'Electric violet, indigo stardust & rose'],
  prism_rainbow: ['稜鏡七彩', '通透光譜折射五段虹彩流光', 'Prism Spectrum', 'Refracted 5-band spectrum flow'],
  custom: ['自訂配色', '自由搭配 2~5 個流光色標', 'Custom Palette', 'Customize 2–5 aurora color stops']
};

export function getAuroraPresetLabel(spec: AuroraColorPresetSpec, locale?: string | null): string {
  const norm = normalizePluginLocale(locale);
  const row = AURORA_PRESET_I18N[spec.id];
  if (norm === 'en') return row[2];
  if (norm === 'zh-TW') return row[0];
  return spec.label;
}

export function getAuroraPresetDesc(spec: AuroraColorPresetSpec, locale?: string | null): string {
  const norm = normalizePluginLocale(locale);
  const row = AURORA_PRESET_I18N[spec.id];
  if (norm === 'en') return row[3];
  if (norm === 'zh-TW') return row[1];
  return spec.description;
}
