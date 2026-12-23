// 轻量主题 ID 常量与校验（零 UI 配色数据，供 Node Hooks / CLI / Sidecar / MCP 无污染引入）

import type { PrismThemeMode } from './types.js';

export const PRISM_THEME_IDS: readonly PrismThemeMode[] = [
  'crystal',
  'paper',
  'latte',
  'dawn',
  'sage',
  'github-light',
  'snow',
  'solarized-light',
  'stone-light',
  'mono-light',
  'gemini-helium',
  'obsidian',
  'pine',
  'aurora',
  'nord',
  'mocha',
  'rose-pine',
  'tokyo',
  'one-dark',
  'github-dark',
  'mono-dark',
  'gemini-carbon',
  'gemini-neon',
  'host'
];

const PRISM_THEME_ID_SET = new Set<string>(PRISM_THEME_IDS);

export function isPrismThemeMode(val: unknown): val is PrismThemeMode {
  return typeof val === 'string' && PRISM_THEME_ID_SET.has(val);
}
