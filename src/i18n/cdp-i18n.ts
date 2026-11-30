// Layer 2 CDP 客户端与服务端运行时多语言辅助模块（不引入 app-ui，确保零字节进入 dist/app.html）

import {
  formatLocaleTemplate,
  normalizePluginLocale,
  pickLocaleText,
  resolvePluginUiLocale,
  type BuiltinPluginLocale,
  type LocalizationToggleLike
} from './locale-utils.js';

export { normalizePluginLocale, pickLocaleText, resolvePluginUiLocale };
export type { BuiltinPluginLocale, LocalizationToggleLike };

let activeCdpLocale = 'zh-CN';
let activeCustomPluginUi: Record<string, string> | null = null;

/** 读取当前 Layer 2 插件 UI 生效语言（默认 zh-CN，兼容独立单测） */
export function getCdpLocale(): string {
  return activeCdpLocale;
}

/** 设置当前 Layer 2 插件 UI 生效语言及可选外挂自定义词典 */
export function setCdpLocale(locale: string | null | undefined, customPluginUi?: Record<string, string> | null): void {
  activeCdpLocale = (locale || '').trim() || 'zh-CN';
  if (customPluginUi !== undefined) {
    activeCustomPluginUi = customPluginUi && typeof customPluginUi === 'object' ? customPluginUi : null;
  }
}

/** 是否处于英文插件 UI 模式 */
export function isCdpEnglish(locale?: string | null): boolean {
  return normalizePluginLocale(locale ?? activeCdpLocale) === 'en';
}

/**
 * Layer 2 简写三语文案选择器：仅需提供简体中文与英文，繁体中文由简体自动精准转换
 */
export function cdpT(
  zhCn: string,
  en: string,
  params?: Record<string, string | number>,
  locale?: string | null,
  customKey?: string
): string {
  if (customKey && activeCustomPluginUi && Object.prototype.hasOwnProperty.call(activeCustomPluginUi, customKey)) {
    const customVal = activeCustomPluginUi[customKey];
    if (customVal) return formatLocaleTemplate(customVal, params);
  }
  return pickLocaleText(locale ?? activeCdpLocale, zhCn, en, undefined, params);
}

/**
 * Layer 2 三语文案选择器：
 * - 优先使用显式传入的 locale，缺省读取当前 activeCdpLocale
 * - 若传入 customKey 且当前加载了外挂自定义语言包对应键，则优先采用外挂译文
 */
export function cdpText(
  zhCn: string,
  zhTw: string,
  en: string,
  params?: Record<string, string | number>,
  locale?: string | null,
  customKey?: string
): string {
  if (customKey && activeCustomPluginUi && Object.prototype.hasOwnProperty.call(activeCustomPluginUi, customKey)) {
    const customVal = activeCustomPluginUi[customKey];
    if (customVal) return formatLocaleTemplate(customVal, params);
  }
  return pickLocaleText(locale ?? activeCdpLocale, zhCn, zhTw, en, params);
}
