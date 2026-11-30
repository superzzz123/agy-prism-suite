// MCP App 只依赖插件文案；宿主翻译词典留在完整注册表中。
import { APP_LOCALE_ZH_CN } from './locales/plugin-ui-zh-CN.js';
import { APP_LOCALE_ZH_TW } from './locales/plugin-ui-zh-TW.js';
import { APP_LOCALE_EN } from './locales/plugin-ui-en.js';
import { RESERVED_FUTURE_LOCALES } from './locale-meta.js';
import type { AppLocalePack, ReservedLocaleSlot } from './types.js';

export { RESERVED_FUTURE_LOCALES };
export type { ReservedLocaleSlot };

export const BUILTIN_APP_LOCALE_PACKS: readonly AppLocalePack[] = [
  APP_LOCALE_ZH_CN,
  APP_LOCALE_ZH_TW,
  APP_LOCALE_EN
];

const appPackRegistry = new Map<string, AppLocalePack>(
  BUILTIN_APP_LOCALE_PACKS.map((p) => [p.code, p])
);

export function registerLocalePack(pack: AppLocalePack): void {
  if (!pack || typeof pack.code !== 'string' || !pack.code.trim()) return;
  // 服务端可能传入完整 LocalePack；显式投影字段，防止持有 exact / patterns 大词典。
  appPackRegistry.set(pack.code.trim(), {
    code: pack.code.trim(),
    name: pack.name,
    nativeName: pack.nativeName,
    direction: pack.direction,
    builtin: pack.builtin,
    pluginUi: pack.pluginUi,
    exactCount: pack.exactCount,
    patternCount: pack.patternCount
  });
}

export function clearCustomLocalePacks(): void {
  for (const [code, pack] of appPackRegistry.entries()) {
    if (!pack.builtin) appPackRegistry.delete(code);
  }
}

export function getAppLocalePack(code: string): AppLocalePack {
  const clean = (code || '').trim();
  const exact = appPackRegistry.get(clean);
  if (exact) return exact;
  // 与宿主注册表保持相同的语言前缀兜底，精确注册的自定义代码优先。
  const lower = clean.toLowerCase();
  if (lower.startsWith('zh-tw') || lower.startsWith('zh-hk') || lower.startsWith('zh-mo') || lower.includes('hant')) {
    return APP_LOCALE_ZH_TW;
  }
  if (lower.startsWith('zh')) {
    return APP_LOCALE_ZH_CN;
  }
  return APP_LOCALE_EN;
}

/** 翻译插件界面文案；缺失词条与插值规则须与完整注册表一致。 */
export function tPlugin(
  localeCode: string,
  key: string,
  params?: Record<string, string | number>,
  fallback?: string
): string {
  const pack = getAppLocalePack(localeCode);
  let tpl =
    pack.pluginUi?.[key] ??
    APP_LOCALE_ZH_CN.pluginUi[key] ??
    APP_LOCALE_EN.pluginUi[key] ??
    fallback ??
    key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      tpl = tpl.replaceAll(`{${k}}`, String(v));
    }
  }
  return tpl;
}
