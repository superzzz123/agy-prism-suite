// 全局可扩展多语言包注册表与翻译引擎（前后端零依赖共用）
// 支持内置语言（zh-CN / zh-TW / en）、运行时外挂语言包注册与预留多语扩展槽

import { LOCALE_EN } from './locales/en.js';
import { LOCALE_ZH_CN } from './locales/zh-CN.js';
import { LOCALE_ZH_TW } from './locales/zh-TW.js';
import type { LocalePack, LocaleSummaryItem, ReservedLocaleSlot } from './types.js';

export type { LocalePack, LocaleSummaryItem, ReservedLocaleSlot };

export const BUILTIN_LOCALE_PACKS: readonly LocalePack[] = [
  LOCALE_ZH_CN,
  LOCALE_ZH_TW,
  LOCALE_EN
];

/** 预留后续扩展语言入口元数据（未来只需新增 src/i18n/locales/<code>.ts 或投放 PLUGIN_DATA/locales/<code>.json 即可无缝启用） */
export const RESERVED_FUTURE_LOCALES: readonly ReservedLocaleSlot[] = [
  { code: 'ja', name: 'Japanese', nativeName: '日本語', status: 'planned' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', status: 'planned' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', status: 'planned' },
  { code: 'fr', name: 'French', nativeName: 'Français', status: 'planned' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', status: 'planned' }
];

const packRegistry = new Map<string, LocalePack>(
  BUILTIN_LOCALE_PACKS.map((p) => [p.code, p])
);

const compiledPatternCache = new WeakMap<LocalePack, Array<{ rx: RegExp; replace: string }>>();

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

function getCompiledPatterns(pack: LocalePack): Array<{ rx: RegExp; replace: string }> {
  const hit = compiledPatternCache.get(pack);
  if (hit) return hit;
  const compiled: Array<{ rx: RegExp; replace: string }> = [];
  for (const rule of pack.patterns || []) {
    try {
      compiled.push({ rx: new RegExp(rule.pattern, rule.flags || ''), replace: rule.replace });
    } catch {
      // 忽略外部语言包中的非法正则，确保绝不崩溃
    }
  }
  compiledPatternCache.set(pack, compiled);
  return compiled;
}

export const MAX_HOST_TEXT_LENGTH = 360;

function normalizeLookupText(text: string): string {
  return text
    .replace(/[\u00A0\s]+/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"');
}

/**
 * 翻译一段 Antigravity 宿主 UI 原文：
 * - 仅执行精确全匹配或受控整段正则模板替换，保留原首尾空白
 * - 兼容多行空白折叠与弯引号归一化，未命中任何词条时原样返回，绝不误伤代码标识符与用户正文
 */
export function translateHostText(raw: string, pack: LocalePack | null | undefined): string {
  if (!pack || !raw) return raw;
  const exactDict = pack.exact;
  const hasExact = exactDict && Object.keys(exactDict).length > 0;
  const patterns = getCompiledPatterns(pack);
  if (!hasExact && patterns.length === 0) return raw;

  const leadingLen = raw.length - raw.trimStart().length;
  const trailingStart = raw.trimEnd().length;
  const trimmed = raw.slice(leadingLen, trailingStart);
  if (!trimmed || trimmed.length > MAX_HOST_TEXT_LENGTH) return raw;

  const leading = raw.slice(0, leadingLen);
  const trailing = raw.slice(trailingStart);

  // 1. 精确全匹配（优先原文，再尝试空白折叠与引号归一化）
  if (hasExact && Object.prototype.hasOwnProperty.call(exactDict, trimmed)) {
    const translated = exactDict[trimmed];
    if (translated && translated !== trimmed) {
      return `${leading}${translated}${trailing}`;
    }
    return raw;
  }

  const normalized = normalizeLookupText(trimmed);
  if (hasExact && normalized !== trimmed && Object.prototype.hasOwnProperty.call(exactDict, normalized)) {
    const translated = exactDict[normalized];
    if (translated && translated !== normalized) {
      return `${leading}${translated}${trailing}`;
    }
    return raw;
  }

  // 2. 结构化动态模板匹配
  for (const { rx, replace } of patterns) {
    if (rx.test(normalized)) {
      const translated = normalized.replace(rx, replace);
      if (translated && translated !== normalized) {
        return `${leading}${translated}${trailing}`;
      }
    }
  }

  return raw;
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
      tpl = tpl.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return tpl;
}
