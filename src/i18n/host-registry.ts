// Layer 2 宿主 DOM 翻译专用注册表与引擎（不包含 59KB 的插件看板 UI 词典，避免污染 dist/cdp-client.js）

import { HOST_LOCALE_ZH_CN } from './locales/host-zh-CN.js';
import { HOST_LOCALE_ZH_TW } from './locales/host-zh-TW.js';
import type { LocalePack } from './types.js';

const HOST_LOCALE_EN: LocalePack = {
  code: 'en',
  name: 'English',
  nativeName: 'English',
  direction: 'ltr',
  builtin: true,
  exact: {},
  patterns: [],
  pluginUi: {}
};

const hostPackRegistry = new Map<string, LocalePack>([
  [HOST_LOCALE_ZH_CN.code, HOST_LOCALE_ZH_CN],
  [HOST_LOCALE_ZH_TW.code, HOST_LOCALE_ZH_TW],
  [HOST_LOCALE_EN.code, HOST_LOCALE_EN]
]);

interface CompiledHostPack {
  hasExact: boolean;
  patterns: Array<{ rx: RegExp; replace: string }>;
  cache: Map<string, string | null>;
}

const compiledPackCache = new WeakMap<LocalePack, CompiledHostPack>();
const TRANSLATE_CACHE_LIMIT = 2048;

export const MAX_HOST_TEXT_LENGTH = 360;

export function registerLocalePack(pack: LocalePack): void {
  if (!pack || typeof pack.code !== 'string' || !pack.code.trim()) return;
  hostPackRegistry.set(pack.code.trim(), { ...pack, code: pack.code.trim() });
}

export function clearCustomLocalePacks(): void {
  for (const [code, pack] of hostPackRegistry.entries()) {
    if (!pack.builtin) hostPackRegistry.delete(code);
  }
}

export function getLocalePack(code: string): LocalePack {
  const clean = (code || '').trim();
  const exact = hostPackRegistry.get(clean);
  if (exact) return exact;
  const lower = clean.toLowerCase();
  if (lower.startsWith('zh-tw') || lower.startsWith('zh-hk') || lower.startsWith('zh-mo') || lower.includes('hant')) {
    return HOST_LOCALE_ZH_TW;
  }
  if (lower.startsWith('zh')) {
    return HOST_LOCALE_ZH_CN;
  }
  return HOST_LOCALE_EN;
}

function getCompiledPack(pack: LocalePack): CompiledHostPack {
  const hit = compiledPackCache.get(pack);
  if (hit) return hit;
  const compiled: Array<{ rx: RegExp; replace: string }> = [];
  for (const rule of pack.patterns || []) {
    try {
      // 剥离 g/y 标志，杜绝有状态 lastIndex 导致的偶发漏翻
      const safeFlags = typeof rule.flags === 'string' ? rule.flags.replace(/[^imsu]/g, '') : '';
      compiled.push({ rx: new RegExp(rule.pattern, safeFlags), replace: rule.replace });
    } catch {
      // 忽略外部语言包中的非法正则，确保绝不崩溃
    }
  }
  const exactDict = pack.exact;
  let hasExact = false;
  if (exactDict) {
    for (const key in exactDict) {
      if (Object.prototype.hasOwnProperty.call(exactDict, key)) {
        hasExact = true;
        break;
      }
    }
  }
  const entry: CompiledHostPack = { hasExact, patterns: compiled, cache: new Map() };
  compiledPackCache.set(pack, entry);
  return entry;
}

function normalizeLookupText(text: string): string {
  return text
    .replace(/[\u00A0\s]+/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"');
}

/**
 * 翻译一段 Antigravity 宿主 UI 原文：
 * - 仅执行精确全匹配或受控整段正则模板替换，保留原首尾空白
 * - 兼容多行空白折叠与弯引号归一化，带每包 2048 条结果/负缓存
 */
export function translateHostText(raw: string, pack: LocalePack | null | undefined): string {
  if (!pack || !raw) return raw;
  const exactDict = pack.exact;
  const compiled = getCompiledPack(pack);
  const { hasExact, patterns, cache } = compiled;
  if (!hasExact && patterns.length === 0) return raw;

  const leadingLen = raw.length - raw.trimStart().length;
  const trailingStart = raw.trimEnd().length;
  const trimmed = raw.slice(leadingLen, trailingStart);
  if (!trimmed || trimmed.length > MAX_HOST_TEXT_LENGTH) return raw;

  const leading = raw.slice(0, leadingLen);
  const trailing = raw.slice(trailingStart);

  const cached = cache.get(trimmed);
  if (cached !== undefined) {
    return cached === null ? raw : `${leading}${cached}${trailing}`;
  }

  let matched: string | null = null;

  // 1. 精确全匹配（优先原文，再尝试空白折叠与引号归一化）
  if (hasExact && Object.prototype.hasOwnProperty.call(exactDict, trimmed)) {
    const translated = exactDict[trimmed];
    if (translated && translated !== trimmed) matched = translated;
  } else {
    const normalized = normalizeLookupText(trimmed);
    if (hasExact && normalized !== trimmed && Object.prototype.hasOwnProperty.call(exactDict, normalized)) {
      const translated = exactDict[normalized];
      if (translated && translated !== normalized) matched = translated;
    } else {
      // 2. 结构化动态模板匹配（单次 replace 避免 test+replace 双跑）
      for (const { rx, replace } of patterns) {
        const translated = normalized.replace(rx, replace);
        if (translated !== normalized && translated) {
          matched = translated;
          break;
        }
      }
    }
  }

  if (cache.size >= TRANSLATE_CACHE_LIMIT) {
    cache.clear();
  }
  cache.set(trimmed, matched);
  return matched === null ? raw : `${leading}${matched}${trailing}`;
}
