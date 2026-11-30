// 全局可扩展多语言包注册表与翻译引擎（前后端零依赖共用）
// 支持内置语言（zh-CN / zh-TW / en）、运行时外挂语言包注册与预留多语扩展槽

import { LOCALE_EN } from './locales/en.js';
import { LOCALE_ZH_CN } from './locales/zh-CN.js';
import { LOCALE_ZH_TW } from './locales/zh-TW.js';
import { MAX_HOST_TEXT_LENGTH, translateHostText } from './host-registry.js';
import { RESERVED_FUTURE_LOCALES } from './locale-meta.js';
import type { LocalePack, LocaleSummaryItem, ReservedLocaleSlot } from './types.js';

export { MAX_HOST_TEXT_LENGTH, RESERVED_FUTURE_LOCALES, translateHostText };
export type { LocalePack, LocaleSummaryItem, ReservedLocaleSlot };

export const BUILTIN_LOCALE_PACKS: readonly LocalePack[] = [
  LOCALE_ZH_CN,
  LOCALE_ZH_TW,
  LOCALE_EN
];

const packRegistry = new Map<string, LocalePack>(
  BUILTIN_LOCALE_PACKS.map((p) => [p.code, p])
);

export function registerLocalePack(pack: LocalePack): void {
  if (!pack || typeof pack.code !== 'string' || !pack.code.trim()) return;
  packRegistry.set(pack.code.trim(), { ...pack, code: pack.code.trim() });
}

export function clearCustomLocalePacks(): void {
  for (const [code, pack] of packRegistry.entries()) {
    if (!pack.builtin) packRegistry.delete(code);
  }
}

export function getLocalePack(code: string): LocalePack {
  const clean = (code || '').trim();
  const exact = packRegistry.get(clean);
  if (exact) return exact;
  // 语言前缀兜底（如 zh-HK -> zh-TW，zh -> zh-CN，en-US -> en）
  const lower = clean.toLowerCase();
  if (lower.startsWith('zh-tw') || lower.startsWith('zh-hk') || lower.startsWith('zh-mo') || lower.includes('hant')) {
    return LOCALE_ZH_TW;
  }
  if (lower.startsWith('zh')) {
    return LOCALE_ZH_CN;
  }
  return LOCALE_EN;
}

export function listRegisteredLocales(): LocaleSummaryItem[] {
  return Array.from(packRegistry.values()).map((p) => ({
    code: p.code,
    name: p.name,
    nativeName: p.nativeName,
    source: p.builtin ? 'builtin' : 'custom',
    exactCount: Object.keys(p.exact || {}).length,
    patternCount: (p.patterns || []).length
  }));
}

/** 翻译 Agy Prism Suite 插件自身界面文案（支持 {param} 插值，自动回退 zh-CN -> en -> fallback） */
export function tPlugin(
  localeCode: string,
  key: string,
  params?: Record<string, string | number>,
  fallback?: string
): string {
  const pack = getLocalePack(localeCode);
  let tpl =
    pack.pluginUi?.[key] ??
    LOCALE_ZH_CN.pluginUi[key] ??
    LOCALE_EN.pluginUi[key] ??
    fallback ??
    key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      tpl = tpl.replaceAll(`{${k}}`, String(v));
    }
  }
  return tpl;
}
