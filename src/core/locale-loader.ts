// 运行时外挂自定义语言包扫描器与模板导出器
// 支持用户将任意新语言包（如 ja.json / ko.json / de.json）放入 PLUGIN_DATA/locales/ 实现零编译扩展

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BUILTIN_LOCALE_PACKS, RESERVED_FUTURE_LOCALES } from '../i18n/registry.js';
import { LOCALE_EN } from '../i18n/locales/en.js';
import type { LocalePack, LocalePatternRule, LocaleSummaryItem } from '../i18n/types.js';
import type { LocalizationOverviewInfo } from '../shared/types.js';

const LOCALE_CODE_RE = /^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{2,8})*$/;

export function resolveLocalesDir(dataDir: string): string {
  return join(dataDir, 'locales');
}

function sanitizeStringRecord(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k === 'string' && typeof v === 'string' && k.trim() && v.trim()) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizePatternRules(raw: unknown): LocalePatternRule[] {
  if (!Array.isArray(raw)) return [];
  const out: LocalePatternRule[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.pattern !== 'string' || typeof obj.replace !== 'string') continue;
    const flags = typeof obj.flags === 'string' ? obj.flags.replace(/[^gimsuy]/g, '') : undefined;
    try {
      // 提前验证正则语法合法性，避免坏正则污染客户端
      new RegExp(obj.pattern, flags);
      out.push({ pattern: obj.pattern, flags, replace: obj.replace });
    } catch {
      // 跳过非法正则条目
    }
  }
  return out;
}

function parseLocalePackFile(filePath: string): LocalePack | null {
  try {
    const raw = JSON.parse(readFileSync(filePath, 'utf8')) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') return null;
    const code = typeof raw.code === 'string' ? raw.code.trim() : '';
    if (!code || !LOCALE_CODE_RE.test(code)) return null;
    const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : code;
    const nativeName = typeof raw.nativeName === 'string' && raw.nativeName.trim() ? raw.nativeName.trim() : name;
    const direction = raw.direction === 'rtl' ? 'rtl' : 'ltr';
    return {
      code,
      name,
      nativeName,
      direction,
      builtin: false,
      exact: sanitizeStringRecord(raw.exact),
      patterns: sanitizePatternRules(raw.patterns),
      pluginUi: sanitizeStringRecord(raw.pluginUi)
    };
  } catch {
    return null;
  }
}

/** 扫描 PLUGIN_DATA/locales/*.json（自动跳过 *.example.json） */
export function scanCustomLocalePacks(dataDir: string): LocalePack[] {
  const dir = resolveLocalesDir(dataDir);
  if (!existsSync(dir)) return [];
  const result: LocalePack[] = [];
  const seen = new Set<string>();
  try {
    const entries = readdirSync(dir).sort();
    for (const name of entries) {
      if (!name.endsWith('.json') || name.endsWith('.example.json')) continue;
      const pack = parseLocalePackFile(join(dir, name));
      if (!pack || seen.has(pack.code)) continue;
      seen.add(pack.code);
      result.push(pack);
    }
  } catch {
    // 忽略目录不可读异常
  }
  return result;
}

/**
 * 加载指定语言代码对应的外挂自定义语言包：
 * - 若该语言为纯外挂新语言（如 ja），返回完整外挂包
 * - 若用户对某个内置语言（如 zh-CN）放置了增量补丁 JSON，则将其与内置包合并后返回
 * - 若无外挂包，返回 null（由内置注册表直接提供）
 */
export function loadActiveCustomLocalePack(dataDir: string, localeCode: string): LocalePack | null {
  const clean = (localeCode || '').trim();
  if (!clean) return null;
  const customPacks = scanCustomLocalePacks(dataDir);
  const hit = customPacks.find((p) => p.code.toLowerCase() === clean.toLowerCase());
  if (!hit) return null;
  const builtinBase = BUILTIN_LOCALE_PACKS.find((b) => b.code.toLowerCase() === hit.code.toLowerCase());
  if (!builtinBase) return hit;
  return {
    ...builtinBase,
    name: hit.name || builtinBase.name,
    nativeName: hit.nativeName || builtinBase.nativeName,
    direction: hit.direction || builtinBase.direction,
    builtin: false,
    exact: { ...builtinBase.exact, ...hit.exact },
    patterns: [...hit.patterns, ...builtinBase.patterns],
    pluginUi: { ...builtinBase.pluginUi, ...hit.pluginUi }
  };
}

/** 生成供看板设置页与 MCP 返回的全局多语言概览（内置 + 外挂 + 预留扩展槽） */
export function buildLocalizationOverviewInfo(dataDir: string): LocalizationOverviewInfo {
  const localesDir = resolveLocalesDir(dataDir);
  const customPacks = scanCustomLocalePacks(dataDir);
  const customByLower = new Map(customPacks.map((p) => [p.code.toLowerCase(), p]));

  const available: LocaleSummaryItem[] = [];
  const builtinLowerSet = new Set<string>();

  for (const b of BUILTIN_LOCALE_PACKS) {
    const lower = b.code.toLowerCase();
    builtinLowerSet.add(lower);
    const override = customByLower.get(lower);
    available.push({
      code: b.code,
      name: override?.name || b.name,
      nativeName: override?.nativeName || b.nativeName,
      source: override ? 'custom' : 'builtin',
      exactCount: Object.keys(override ? { ...b.exact, ...override.exact } : b.exact).length,
      patternCount: b.patterns.length + (override ? override.patterns.length : 0)
    });
  }

  for (const c of customPacks) {
    if (builtinLowerSet.has(c.code.toLowerCase())) continue;
    available.push({
      code: c.code,
      name: c.name,
      nativeName: c.nativeName,
      source: 'custom',
      exactCount: Object.keys(c.exact).length,
      patternCount: c.patterns.length
    });
  }

  const activeCodesLower = new Set(available.map((item) => item.code.toLowerCase()));
  const reservedFuture = RESERVED_FUTURE_LOCALES.filter(
    (slot) => !activeCodesLower.has(slot.code.toLowerCase())
  );

  return {
    localesDir,
    available,
    reservedFuture
  };
}

/** 导出标准外挂自定义语言包模板（以日本語 ja 为例），便于未来零编译扩展其他语言 */
export function exportCustomLocaleTemplate(dataDir: string): {
  ok: boolean;
  filePath: string;
  localesDir: string;
  error?: string;
} {
  const localesDir = resolveLocalesDir(dataDir);
  const filePath = join(localesDir, 'custom-locale.example.json');
  try {
    mkdirSync(localesDir, { recursive: true });
    const template = {
      _readme: [
        'Agy Prism Suite 自定义语言包模板（以日本語 ja 为示例）。',
        '使用步骤：将本文件复制重命名为 <语言代码>.json（例如 ja.json / ko.json / de.json），编辑译文后刷新看板即可在语言列表中选中。',
        '文件后缀为 .example.json 时不会被自动加载；亦可用同语言代码（如 zh-CN.json）对内置词典做增量补丁。'
      ],
      code: 'ja',
      name: 'Japanese',
      nativeName: '日本語',
      direction: 'ltr',
      exact: {
        'New Conversation': '新しい会話',
        'Automations': 'オートメーション',
        'Customizations': 'カスタマイズ',
        'Plugins': 'プラグイン',
        'Projects': 'プロジェクト',
        'Settings': '設定',
        'Background Tasks': 'バックグラウンドタスク',
        'Load older messages': '以前のメッセージを読み込む',
        'Files': 'ファイル',
        'Terminal': 'ターミナル',
        'Review': 'レビュー',
        'Workspace': 'ワークスペース'
      },
      patterns: [
        { pattern: '^(\\d+)\\s+files?\\s+changed$', replace: '$1 件のファイルを変更' },
        { pattern: '^Worked for\\s+(.+)$', replace: '作業時間 $1' },
        { pattern: '^Turn\\s+(\\d+)\\s+of\\s+(\\d+)$', replace: '第 $1 / $2 ターン' }
      ],
      pluginUi: {
        ...LOCALE_EN.pluginUi
      }
    };
    writeFileSync(filePath, `${JSON.stringify(template, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    return { ok: true, filePath, localesDir };
  } catch (err) {
    return {
      ok: false,
      filePath,
      localesDir,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}
