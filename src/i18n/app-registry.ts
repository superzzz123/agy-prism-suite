// 插件自身界面三语文案注册表（自动跟随 Antigravity 宿主原生语言）
import { APP_LOCALE_ZH_CN } from './locales/plugin-ui-zh-CN.js';
import { APP_LOCALE_ZH_TW } from './locales/plugin-ui-zh-TW.js';
import { APP_LOCALE_EN } from './locales/plugin-ui-en.js';
import { normalizePluginLocale } from './locale-utils.js';
import type { AppLocalePack } from './types.js';

export const BUILTIN_APP_LOCALE_PACKS: readonly AppLocalePack[] = [
  APP_LOCALE_ZH_CN,
  APP_LOCALE_ZH_TW,
  APP_LOCALE_EN
];

const appPackRegistry = new Map<string, AppLocalePack>(
  BUILTIN_APP_LOCALE_PACKS.map((p) => [p.code, p])
);

export function getAppLocalePack(code: string): AppLocalePack {
  const norm = normalizePluginLocale(code);
  return appPackRegistry.get(norm) ?? APP_LOCALE_ZH_CN;
}

/** 翻译插件界面文案；自动按宿主原生语言匹配并在缺失时回退简体中文/英文。 */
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
