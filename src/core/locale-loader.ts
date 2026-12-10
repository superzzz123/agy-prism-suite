// 运行时外挂自定义语言包扫描器与模板导出器
// 支持用户将任意新语言包（如 ja.json / ko.json / de.json）放入 PLUGIN_DATA/locales/ 实现零编译扩展

import { randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RESERVED_FUTURE_LOCALES, type BuiltinLocaleMetaItem } from '../i18n/locale-meta.js';
import type { LocalePack, LocalePatternRule, LocaleSummaryItem } from '../i18n/types.js';
import { assertSafeRegexPattern } from '../shared/security-utils.js';
import type { LocalizationOverviewInfo } from '../shared/types.js';

const LOCALE_CODE_RE = /^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{2,8})*$/;
const MAX_LOCALE_CODE_LENGTH = 24;
const MAX_CUSTOM_LOCALE_PATTERNS = 200;
const WINDOWS_RESERVED_LOCALE_RE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

const FALLBACK_BUILTIN_META: readonly BuiltinLocaleMetaItem[] = [
  { code: 'zh-CN', name: 'Simplified Chinese', nativeName: '简体中文', direction: 'ltr', exactCount: 0, patternCount: 0 },
  { code: 'zh-TW', name: 'Traditional Chinese', nativeName: '繁體中文', direction: 'ltr', exactCount: 0, patternCount: 0 },
  { code: 'en', name: 'English', nativeName: 'English', direction: 'ltr', exactCount: 0, patternCount: 0 }
];

let cachedDistDir: string | null = null;
let cachedBuiltinMeta: readonly BuiltinLocaleMetaItem[] | null = null;
let cachedBuiltinPacks: readonly LocalePack[] | null = null;

function resolveDistAssetsDir(): string {
  if (cachedDistDir) return cachedDistDir;
  const candidates: string[] = [];
  if (typeof import.meta.url === 'string' && import.meta.url.startsWith('file:')) {
    try {
      const selfDir = dirname(fileURLToPath(import.meta.url));
      candidates.push(selfDir, resolve(selfDir, '..', '..', 'dist'));
    } catch {
      // 忽略虚拟 URL
    }
  }
  candidates.push(resolve(process.cwd(), 'dist'));
  for (const dir of candidates) {
    if (existsSync(join(dir, 'builtin-locale-meta.json')) || existsSync(join(dir, 'builtin-locales.json'))) {
      cachedDistDir = dir;
      return dir;
    }
  }
  return candidates[0] || resolve(process.cwd(), 'dist');
}

function loadBuiltinLocaleMeta(): readonly BuiltinLocaleMetaItem[] {
  if (cachedBuiltinMeta) return cachedBuiltinMeta;
  try {
    const metaPath = join(resolveDistAssetsDir(), 'builtin-locale-meta.json');
    if (existsSync(metaPath)) {
      const parsed = JSON.parse(readFileSync(metaPath, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        cachedBuiltinMeta = parsed as BuiltinLocaleMetaItem[];
        return cachedBuiltinMeta;
      }
    }
  } catch {
    // 回退内置基础元数据
  }
  return FALLBACK_BUILTIN_META;
}

function loadBuiltinLocalePacks(): readonly LocalePack[] {
  if (cachedBuiltinPacks) return cachedBuiltinPacks;
  try {
    const packsPath = join(resolveDistAssetsDir(), 'builtin-locales.json');
    if (existsSync(packsPath)) {
      const parsed = JSON.parse(readFileSync(packsPath, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        cachedBuiltinPacks = parsed as LocalePack[];
        return cachedBuiltinPacks;
      }
    }
  } catch {
    // 资产未构建时返回空数组安全降级
  }
  return [];
}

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
    if (out.length >= MAX_CUSTOM_LOCALE_PATTERNS) break;
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.pattern !== 'string' || typeof obj.replace !== 'string') continue;
    const flags = typeof obj.flags === 'string' ? obj.flags.replace(/[^imsu]/g, '') : undefined;
    try {
      // 提前验证语法合法性与抗 ReDoS 安全边界，避免恶意正则污染客户端翻译路径
      assertSafeRegexPattern(obj.pattern, flags || '');
      out.push({ pattern: obj.pattern, flags, replace: obj.replace.slice(0, 512) });
    } catch {
      // 跳过非法或存在 ReDoS 风险的正则条目
    }
  }
  return out;
}

export function sanitizeCustomLocalePack(raw: unknown): LocalePack | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const code = typeof obj.code === 'string' ? obj.code.trim() : '';
  if (!code || code.length > MAX_LOCALE_CODE_LENGTH || !LOCALE_CODE_RE.test(code) || WINDOWS_RESERVED_LOCALE_RE.test(code)) {
    return null;
  }
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 64) : code;
  const nativeName = typeof obj.nativeName === 'string' && obj.nativeName.trim() ? obj.nativeName.trim().slice(0, 64) : name;
  const direction = obj.direction === 'rtl' ? 'rtl' : 'ltr';
  return {
    code,
    name,
    nativeName,
    direction,
    builtin: false,
    exact: sanitizeStringRecord(obj.exact),
    patterns: sanitizePatternRules(obj.patterns),
    pluginUi: sanitizeStringRecord(obj.pluginUi)
  };
}

function parseLocalePackFile(filePath: string): LocalePack | null {
  try {
    const st = lstatSync(filePath);
    if (st.isSymbolicLink() || !st.isFile() || st.size > 2 * 1024 * 1024) return null;
    const raw = JSON.parse(readFileSync(filePath, 'utf8'));
    return sanitizeCustomLocalePack(raw);
  } catch {
    return null;
  }
}

/** 原子保存单个自定义语言包到 PLUGIN_DATA/locales/<code>.json（防符号链接与路径遍历）。 */
export function saveCustomLocalePack(dataDir: string, rawPack: LocalePack): LocalePack {
  const pack = sanitizeCustomLocalePack(rawPack);
  if (!pack) throw new Error('自定义语言包格式非法或语言代码无效');
  const localesDir = resolveLocalesDir(dataDir);
  mkdirSync(localesDir, { recursive: true });
  if (lstatSync(localesDir).isSymbolicLink()) throw new Error('语言包目录不能为符号链接');
  const filePath = join(localesDir, `${pack.code}.json`);
  try {
    if (lstatSync(filePath).isSymbolicLink()) throw new Error('语言包文件不能为符号链接');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }
  const tmpPath = `${filePath}.${randomUUID()}.tmp`;
  const payload = {
    code: pack.code,
    name: pack.name,
    nativeName: pack.nativeName,
    direction: pack.direction,
    exact: pack.exact,
    patterns: pack.patterns,
    pluginUi: pack.pluginUi
  };
  try {
    writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    renameSync(tmpPath, filePath);
    customLocaleScanCache.delete(localesDir);
    return pack;
  } catch (err) {
    try { unlinkSync(tmpPath); } catch { /* 临时文件尚未落盘或已替换 */ }
    throw err;
  }
}

const customLocaleScanCache = new Map<string, { fingerprint: string; packs: LocalePack[] }>();

/** 扫描 PLUGIN_DATA/locales/*.json（自动跳过 *.example.json），按文件元数据指纹缓存避免轮询重复解析。 */
export function scanCustomLocalePacks(dataDir: string): LocalePack[] {
  const dir = resolveLocalesDir(dataDir);
  if (!existsSync(dir)) {
    customLocaleScanCache.delete(dir);
    return [];
  }
  try {
    const entries = readdirSync(dir)
      .filter((name) => name.endsWith('.json') && !name.endsWith('.example.json'))
      .sort();
    if (entries.length === 0) {
      customLocaleScanCache.delete(dir);
      return [];
    }
    const statParts: string[] = [];
    const filePaths: string[] = [];
    for (const name of entries) {
      const fullPath = join(dir, name);
      try {
        const st = lstatSync(fullPath);
        if (st.isSymbolicLink() || !st.isFile() || st.size > 2 * 1024 * 1024) continue;
        statParts.push(`${name}:${st.ino}:${st.size}:${Math.trunc(st.mtimeMs)}`);
        filePaths.push(fullPath);
      } catch { /* 跳过不可读条目 */ }
    }
    const fingerprint = statParts.join('|');
    const cached = customLocaleScanCache.get(dir);
    if (cached && cached.fingerprint === fingerprint) return cached.packs;
    const result: LocalePack[] = [];
    const seen = new Set<string>();
    for (const fullPath of filePaths) {
      const pack = parseLocalePackFile(fullPath);
      if (!pack || seen.has(pack.code)) continue;
      seen.add(pack.code);
      result.push(pack);
    }
    if (customLocaleScanCache.size >= 16) {
      const oldest = customLocaleScanCache.keys().next().value;
      if (oldest) customLocaleScanCache.delete(oldest);
    }
    customLocaleScanCache.set(dir, { fingerprint, packs: result });
    return result;
  } catch {
    return [];
  }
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
  const builtinBase = loadBuiltinLocalePacks().find((b) => b.code.toLowerCase() === hit.code.toLowerCase());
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

  const builtinMetaList = loadBuiltinLocaleMeta();
  const hasBuiltinOverride = builtinMetaList.some((b) => customByLower.has(b.code.toLowerCase()));
  const builtinPackByLower = hasBuiltinOverride
    ? new Map(loadBuiltinLocalePacks().map((p) => [p.code.toLowerCase(), p]))
    : null;

  for (const b of builtinMetaList) {
    const lower = b.code.toLowerCase();
    builtinLowerSet.add(lower);
    const override = customByLower.get(lower);
    const fullBase = override ? builtinPackByLower?.get(lower) : undefined;
    const exactCount = override
      ? (fullBase ? Object.keys({ ...fullBase.exact, ...override.exact }).length : b.exactCount + Object.keys(override.exact).length)
      : b.exactCount;
    available.push({
      code: b.code,
      name: override?.name || b.name,
      nativeName: override?.nativeName || b.nativeName,
      source: override ? 'custom' : 'builtin',
      exactCount,
      patternCount: b.patternCount + (override ? override.patterns.length : 0)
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
        ...(loadBuiltinLocalePacks().find((p) => p.code === 'en')?.pluginUi ?? {})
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
