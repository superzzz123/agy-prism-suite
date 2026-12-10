// 极光流光配色核心色值与归一化工具（无 UI 中英繁文案，供 settings.ts 与 prism-fx.ts 轻量导入）

import type { PrismAccentPreset, PrismAuroraColorPreset } from './types.js';

export const MIN_AURORA_CUSTOM_COLORS = 2;
export const MAX_AURORA_CUSTOM_COLORS = 5;

export const DEFAULT_AURORA_CUSTOM_COLORS: readonly string[] = ['#34d399', '#38bdf8', '#c084fc'];

/** 跟随强调色时的 5 色流光映射（与既有 prism-fx 圆锥光谱顺位保持一致） */
export const ACCENT_AURORA_STOP_COLORS: Record<PrismAccentPreset, readonly [string, string, string, string, string]> = {
  prism: ['#34d399', '#38bdf8', '#818cf8', '#c084fc', '#2dd4bf'],
  iris: ['#a78bfa', '#38bdf8', '#6366f1', '#f472b6', '#ec4899'],
  amber: ['#fbbf24', '#2dd4bf', '#f59e0b', '#fdba74', '#fb7185'],
  cobalt: ['#3b82f6', '#818cf8', '#2dd4bf', '#93c5fd', '#22d3ee'],
  mono: ['#e2e8f0', '#cbd5e1', '#94a3b8', '#f8fafc', '#cbd5e1'],
  model: ['#14b8a6', '#a78bfa', '#f472b6', '#34d399', '#38bdf8']
};

export const AURORA_PRESET_COLORS: Record<PrismAuroraColorPreset, readonly string[]> = {
  follow: [],
  aurora: ['#34d399', '#38bdf8', '#818cf8', '#c084fc', '#2dd4bf'],
  sunset: ['#fb7185', '#f97316', '#fbbf24', '#f472b6', '#fb923c'],
  cyber: ['#22d3ee', '#38bdf8', '#a855f7', '#f43f5e', '#ec4899'],
  ocean: ['#0ea5e9', '#06b6d4', '#2dd4bf', '#3b82f6', '#6366f1'],
  sakura: ['#fda4af', '#f472b6', '#e879f9', '#c084fc', '#93c5fd'],
  emerald: ['#10b981', '#34d399', '#84cc16', '#2dd4bf', '#14b8a6'],
  nebula: ['#8b5cf6', '#6366f1', '#38bdf8', '#ec4899', '#c084fc'],
  prism_rainbow: ['#f43f5e', '#fbbf24', '#34d399', '#38bdf8', '#a855f7'],
  custom: []
};

const HEX6_RE = /^#?[0-9a-fA-F]{6}$/;
const HEX3_RE = /^#?[0-9a-fA-F]{3}$/;

/** 严格规范化十六进制颜色（支持 #rgb / #rrggbb，返回小写 #rrggbb；非法输入返回 null） */
export function normalizeHexColor(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (HEX6_RE.test(trimmed)) {
    const body = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
    return `#${body.toLowerCase()}`;
  }
  if (HEX3_RE.test(trimmed)) {
    const body = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
    const expanded = body
      .split('')
      .map((ch) => `${ch}${ch}`)
      .join('')
      .toLowerCase();
    return `#${expanded}`;
  }
  return null;
}

export function isPrismAuroraColorPreset(val: unknown): val is PrismAuroraColorPreset {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(AURORA_PRESET_COLORS, val);
}

export function normalizeAuroraColorPreset(val: unknown): PrismAuroraColorPreset {
  return isPrismAuroraColorPreset(val) ? val : 'follow';
}

/** 归一化自定义流光色标数组（保证返回 2~5 个合法 #rrggbb 颜色） */
export function normalizeAuroraCustomColors(raw: unknown): string[] {
  const valid: string[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const hex = normalizeHexColor(item);
      if (hex) valid.push(hex);
      if (valid.length >= MAX_AURORA_CUSTOM_COLORS) break;
    }
  }
  if (valid.length >= MIN_AURORA_CUSTOM_COLORS) {
    return valid;
  }
  if (valid.length === 1) {
    const fallbackSecond = DEFAULT_AURORA_CUSTOM_COLORS.find((c) => c !== valid[0]) ?? '#38bdf8';
    return [valid[0], fallbackSecond];
  }
  return [...DEFAULT_AURORA_CUSTOM_COLORS];
}

/** 统一解析最终生效的流光色标列表（供 Canvas 极光渲染与设置页预览共享） */
export function resolveAuroraHexColors(opts?: {
  accentPreset?: PrismAccentPreset;
  colorPreset?: PrismAuroraColorPreset;
  customColors?: readonly string[];
}): string[] {
  const colorPreset = normalizeAuroraColorPreset(opts?.colorPreset);
  if (colorPreset === 'custom') {
    return normalizeAuroraCustomColors(opts?.customColors);
  }
  if (colorPreset === 'follow') {
    const accent = opts?.accentPreset ?? 'prism';
    return [...(ACCENT_AURORA_STOP_COLORS[accent] ?? ACCENT_AURORA_STOP_COLORS.prism)];
  }
  const presetColors = AURORA_PRESET_COLORS[colorPreset];
  if (presetColors && presetColors.length >= MIN_AURORA_CUSTOM_COLORS) {
    return [...presetColors];
  }
  return [...ACCENT_AURORA_STOP_COLORS.prism];
}

/** 构建安全的横向极光预览 CSS 渐变（所有色值均经 #rrggbb 校验） */
export function buildAuroraPreviewGradient(colors: readonly string[]): string {
  const safe = normalizeAuroraCustomColors(colors);
  return `linear-gradient(90deg, ${safe.join(', ')})`;
}
