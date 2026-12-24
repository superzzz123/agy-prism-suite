// Layer 2 CDP 客户端运行时三语文案辅助模块（自动跟随 Antigravity 宿主原生语言）

import {
  detectNativeHostLocale,
  normalizePluginLocale,
  pickLocaleText,
  resolvePluginUiLocale,
  setRuntimeHostLocale,
  type BuiltinPluginLocale
} from './locale-utils.js';

export { detectNativeHostLocale, normalizePluginLocale, pickLocaleText, resolvePluginUiLocale, setRuntimeHostLocale };
export type { BuiltinPluginLocale };

let activeCdpLocale: BuiltinPluginLocale = 'zh-CN';

/** 读取当前 Layer 2 插件 UI 生效语言（自动同步宿主原生语言，默认 zh-CN 兼容独立单测） */
export function getCdpLocale(): BuiltinPluginLocale {
  return activeCdpLocale;
}

/** 设置当前 Layer 2 插件 UI 生效语言 */
export function setCdpLocale(locale: string | null | undefined): BuiltinPluginLocale {
  activeCdpLocale = normalizePluginLocale(locale);
  return activeCdpLocale;
}

/** 是否处于英文插件 UI 模式 */
export function isCdpEnglish(locale?: string | null): boolean {
  return normalizePluginLocale(locale ?? activeCdpLocale) === 'en';
}

/** Layer 2 简写三语文案选择器：仅需提供简体中文与英文，繁体中文由简体自动转换 */
export function cdpT(
  zhCn: string,
  en: string,
  params?: Record<string, string | number>,
  locale?: string | null
): string {
  return pickLocaleText(locale ?? activeCdpLocale, zhCn, en, undefined, params);
}

/** Layer 2 三语文案选择器 */
export function cdpText(
  zhCn: string,
  zhTw: string,
  en: string,
  params?: Record<string, string | number>,
  locale?: string | null
): string {
  return pickLocaleText(locale ?? activeCdpLocale, zhCn, zhTw, en, params);
}
