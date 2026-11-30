// 插件全量配置导出、脱敏迁移与导入恢复模块（纯 Node 标准库，覆盖 settings、提示词片段、会话分区规则与自定义语言包）

import { randomBytes } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LocalePack } from '../i18n/types.js';
import { redactSecrets } from '../shared/security-utils.js';
import {
  KNOWN_SETTING_SECTIONS,
  SETTINGS_BUNDLE_SCHEMA,
  loadSettings,
  mergeSettings,
  sanitizeSettingsForExport,
  saveSettings
} from '../shared/settings.js';
import type {
  ConfigBackupImportDetail,
  ConfigBackupMode,
  ConfigBackupSummary,
  LocalBackupFileEntry,
  PluginSettings,
  PromptSnippetItem,
  SessionTaxonomyStore
} from '../shared/types.js';
import {
  DEFAULT_PROMPT_SNIPPETS,
  loadPromptSnippetsFile,
  sanitizePromptSnippetInput,
  sanitizePromptSnippetList,
  savePromptSnippetsFile
} from './control-actions.js';
import { saveCustomLocalePack, sanitizeCustomLocalePack, scanCustomLocalePacks } from './locale-loader.js';
import { loadTaxonomyStore, normalizeTaxonomyStore, saveTaxonomyStore } from './session-taxonomy.js';

export {
  DEFAULT_PROMPT_SNIPPETS,
  loadPromptSnippetsFile,
  sanitizePromptSnippetInput,
  sanitizePromptSnippetList,
  savePromptSnippetsFile
};
export type { ConfigBackupImportDetail, ConfigBackupMode, ConfigBackupSummary, LocalBackupFileEntry };

export const CONFIG_BACKUP_SCHEMA_V2 = 'agy-prism-suite-backup-v2';
export const MAX_BACKUP_IMPORT_BYTES = 2 * 1024 * 1024;
const MAX_LOCAL_BACKUPS = 20;
const MAX_CUSTOM_LOCALES = 32;
const SAFE_BACKUP_FILENAME_RE = /^[A-Za-z0-9._-]+\.json$/;
const AUTO_BACKUP_FILE_RE = /^agy-prism-backup-(full|sanitized)-\d{8}-\d{6}(?:-[0-9a-f]{4,8})?\.json$/;
const USER_HOME_PATH_RE = /(?:\/(?:Users|home|root)(?:\/|$)|[A-Za-z]:[\\/]Users(?:[\\/]|$))/i;

export interface ConfigBackupExportResult {
  ok: true;
  mode: ConfigBackupMode;
  schema: string;
  exportedAtIso: string;
  json: string;
  strippedFields: string[];
  fileName: string;
  savedPath?: string;
  summary: ConfigBackupSummary;
}

export interface ConfigBackupImportResult {
  ok: boolean;
  settings?: PluginSettings;
  backupType?: 'full' | 'sanitized' | 'legacy';
  imported?: ConfigBackupImportDetail;
  error?: string;
}

export function resolveBackupsDir(dataDir: string): string {
  return join(dataDir, 'backups');
}

function formatBackupStamp(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function sanitizeSnippetsForShare(items: PromptSnippetItem[], strippedFields: string[]): PromptSnippetItem[] {
  let contentRedacted = false;
  let pathStripped = false;
  const result = items.map((item) => {
    const next = { ...item, tags: [...(item.tags ?? [])] };
    const safeContent = redactSecrets(next.content);
    if (safeContent !== next.content) {
      next.content = safeContent;
      contentRedacted = true;
    }
    if (next.projectKey && USER_HOME_PATH_RE.test(next.projectKey)) {
      delete next.projectKey;
      pathStripped = true;
    }
    return next;
  });
  if (contentRedacted) strippedFields.push('promptSnippets.content');
  if (pathStripped) strippedFields.push('promptSnippets.projectKey');
  return result;
}

function sanitizeTaxonomyForShare(store: SessionTaxonomyStore, strippedFields: string[]): SessionTaxonomyStore {
  const cloned = structuredClone(store);
  let ruleRedacted = false;
  let tagRedacted = false;
  for (const rule of cloned.autoRules) {
    const safe = redactSecrets(rule.pattern);
    if (safe !== rule.pattern) {
      rule.pattern = safe;
      ruleRedacted = true;
    }
  }
  for (const tag of cloned.tags) {
    if (!tag.description) continue;
    const safe = redactSecrets(tag.description);
    if (safe !== tag.description) {
      tag.description = safe;
      tagRedacted = true;
    }
  }
  if (ruleRedacted) strippedFields.push('sessionTaxonomy.autoRules');
  if (tagRedacted) strippedFields.push('sessionTaxonomy.tags');
  return cloned;
}

function persistLocalBackupFile(dataDir: string, mode: ConfigBackupMode, json: string, now: Date): { fileName: string; filePath: string } {
  const backupsDir = resolveBackupsDir(dataDir);
  mkdirSync(backupsDir, { recursive: true });
  if (lstatSync(backupsDir).isSymbolicLink()) throw new Error('备份目录不能为符号链接');
  const stamp = formatBackupStamp(now);
  let fileName = `agy-prism-backup-${mode}-${stamp}.json`;
  let filePath = join(backupsDir, fileName);
  if (existsSync(filePath)) {
    fileName = `agy-prism-backup-${mode}-${stamp}-${randomBytes(2).toString('hex')}.json`;
    filePath = join(backupsDir, fileName);
  }
  writeFileSync(filePath, json, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
  pruneOldBackups(backupsDir);
  return { fileName, filePath };
}

function pruneOldBackups(backupsDir: string): void {
  try {
    const autoFiles = readdirSync(backupsDir)
      .filter((name) => AUTO_BACKUP_FILE_RE.test(name))
      .map((name) => {
        const full = join(backupsDir, name);
        try {
          const st = lstatSync(full);
          if (st.isSymbolicLink() || !st.isFile()) return null;
          return { full, mtimeMs: st.mtimeMs };
        } catch {
          return null;
        }
      })
      .filter((entry): entry is { full: string; mtimeMs: number } => entry !== null)
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    for (const stale of autoFiles.slice(MAX_LOCAL_BACKUPS)) {
      try { unlinkSync(stale.full); } catch { /* 清理失败不影响本次备份 */ }
    }
  } catch {
    /* 目录扫描失败不影响主流程 */
  }
}

/** 列出本机 PLUGIN_DATA/backups/ 中最近保存的配置备份文件 */
export function listConfigBackups(dataDir: string): LocalBackupFileEntry[] {
  const backupsDir = resolveBackupsDir(dataDir);
  if (!existsSync(backupsDir)) return [];
  try {
    if (lstatSync(backupsDir).isSymbolicLink()) return [];
    const entries: LocalBackupFileEntry[] = [];
    for (const name of readdirSync(backupsDir)) {
      if (!SAFE_BACKUP_FILENAME_RE.test(name)) continue;
      const full = join(backupsDir, name);
      try {
        const st = lstatSync(full);
        if (st.isSymbolicLink() || !st.isFile() || st.size > MAX_BACKUP_IMPORT_BYTES) continue;
        const match = name.match(AUTO_BACKUP_FILE_RE);
        const backupType = match ? (match[1] as 'full' | 'sanitized') : 'unknown';
        entries.push({ fileName: name, filePath: full, sizeBytes: st.size, mtimeMs: st.mtimeMs, backupType });
      } catch {
        /* 跳过不可读条目 */
      }
    }
    return entries.sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, MAX_LOCAL_BACKUPS);
  } catch {
    return [];
  }
}

/**
 * 导出插件配置备份（覆盖全部 15 个 settings 节、;; 提示词片段、会话分区/标签/自动归类规则与自定义语言包）
 * - mode='full'：完整导出全部配置信息（含 Webhook、自定义提示词与本机前缀原值），便于个人备份与完整迁移
 * - mode='sanitized'：脱敏导出（清除 Webhook URL、含凭据仓库与本机路径前缀），便于对外分享
 */
export function exportConfigBackup(
  dataDir: string,
  options?: { mode?: ConfigBackupMode; saveToFile?: boolean }
): ConfigBackupExportResult {
  const mode: ConfigBackupMode = options?.mode === 'full' ? 'full' : 'sanitized';
  const now = new Date();
  const exportedAtIso = now.toISOString();
  const rawSettings = loadSettings(dataDir);
  const rawSnippets = loadPromptSnippetsFile(dataDir);
  const rawTaxonomy = loadTaxonomyStore(dataDir);
  const customLocales = scanCustomLocalePacks(dataDir);

  const strippedFields: string[] = [];
  let exportedSettings: PluginSettings;
  let exportedSnippets: PromptSnippetItem[];
  let exportedTaxonomy: SessionTaxonomyStore;

  if (mode === 'full') {
    exportedSettings = structuredClone(rawSettings);
    exportedSnippets = structuredClone(rawSnippets.items);
    exportedTaxonomy = structuredClone(rawTaxonomy);
  } else {
    const sanitized = sanitizeSettingsForExport(rawSettings);
    exportedSettings = sanitized.settings;
    strippedFields.push(...sanitized.strippedFields);
    exportedSnippets = sanitizeSnippetsForShare(rawSnippets.items, strippedFields);
    exportedTaxonomy = sanitizeTaxonomyForShare(rawTaxonomy, strippedFields);
  }

  const bundle = {
    schema: CONFIG_BACKUP_SCHEMA_V2,
    backupType: mode,
    exportedAtIso,
    strippedFields,
    settings: exportedSettings,
    promptSnippets: {
      version: 1,
      isDefault: rawSnippets.isDefault,
      items: exportedSnippets
    },
    sessionTaxonomy: exportedTaxonomy,
    customLocales: customLocales.map((pack) => ({
      code: pack.code,
      name: pack.name,
      nativeName: pack.nativeName,
      direction: pack.direction,
      exact: pack.exact,
      patterns: pack.patterns,
      pluginUi: pack.pluginUi
    }))
  };

  const json = `${JSON.stringify(bundle, null, 2)}\n`;
  let fileName = `agy-prism-backup-${mode}-${formatBackupStamp(now)}.json`;
  let savedPath: string | undefined;
  if (options?.saveToFile) {
    const persisted = persistLocalBackupFile(dataDir, mode, json, now);
    fileName = persisted.fileName;
    savedPath = persisted.filePath;
  }

  return {
    ok: true,
    mode,
    schema: CONFIG_BACKUP_SCHEMA_V2,
    exportedAtIso,
    json,
    strippedFields,
    fileName,
    ...(savedPath ? { savedPath } : {}),
    summary: {
      settingsSections: KNOWN_SETTING_SECTIONS.length,
      snippetsCount: exportedSnippets.length,
      snippetsIsDefault: rawSnippets.isDefault,
      foldersCount: exportedTaxonomy.folders.length,
      tagsCount: exportedTaxonomy.tags.length,
      autoRulesCount: exportedTaxonomy.autoRules.length,
      sessionsCount: Object.keys(exportedTaxonomy.sessions).length,
      customLocalesCount: customLocales.length,
      includesSecrets: mode === 'full'
    }
  };
}

/** 安全解析本机备份目录或具体备份文件路径（严格限定在 PLUGIN_DATA/backups 内并拦截符号链接与目录穿越） */
export function resolveLocalBackupTarget(
  dataDir: string,
  backupFileName?: string
): { ok: true; targetPath: string; isFile: boolean } | { ok: false; error: string } {
  const backupsDir = resolveBackupsDir(dataDir);
  const cleanName = typeof backupFileName === 'string' ? backupFileName.trim() : '';
  try {
    mkdirSync(backupsDir, { recursive: true });
    if (lstatSync(backupsDir).isSymbolicLink()) {
      return { ok: false, error: '备份目录不能为符号链接' };
    }
    if (!cleanName) {
      return { ok: true, targetPath: backupsDir, isFile: false };
    }
    if (cleanName.includes('..') || !SAFE_BACKUP_FILENAME_RE.test(cleanName)) {
      return { ok: false, error: '本机备份文件名不合法' };
    }
    const full = join(backupsDir, cleanName);
    const st = lstatSync(full);
    if (st.isSymbolicLink() || !st.isFile()) {
      return { ok: false, error: '目标备份文件无效' };
    }
    return { ok: true, targetPath: full, isFile: true };
  } catch (err) {
    return { ok: false, error: `定位备份路径失败：${err instanceof Error ? err.message : String(err)}` };
  }
}

export function readBackupFromLocalFile(dataDir: string, backupFileName: string): { ok: true; rawJson: string } | { ok: false; error: string } {
  const resolved = resolveLocalBackupTarget(dataDir, backupFileName);
  if (!resolved.ok) return resolved;
  if (!resolved.isFile) return { ok: false, error: '未指定备份文件名' };
  try {
    const st = lstatSync(resolved.targetPath);
    if (st.size > MAX_BACKUP_IMPORT_BYTES) return { ok: false, error: '备份文件体积超过 2 MB 上限' };
    return { ok: true, rawJson: readFileSync(resolved.targetPath, 'utf8') };
  } catch (err) {
    return { ok: false, error: `读取本机备份失败：${err instanceof Error ? err.message : String(err)}` };
  }
}

/**
 * 导入配置备份（兼容 v2 全量/脱敏备份、v1 仅 settings 导出包与裸 settings.json）
 * - 默认 restoreSecrets=false 时强制保留本机 Webhook URL/开关（防外部文件劫持）
 * - restoreSecrets=true 时允许还原经过协议白名单校验的 Webhook 配置
 */
export function importConfigBackup(
  dataDir: string,
  options: { rawJson?: string; backupFileName?: string; restoreSecrets?: boolean }
): ConfigBackupImportResult {
  try {
    let rawJson = typeof options.rawJson === 'string' ? options.rawJson : '';
    if (!rawJson.trim() && typeof options.backupFileName === 'string' && options.backupFileName.trim()) {
      const loaded = readBackupFromLocalFile(dataDir, options.backupFileName);
      if (!loaded.ok) return { ok: false, error: loaded.error };
      rawJson = loaded.rawJson;
    }
    if (!rawJson.trim()) {
      return { ok: false, error: '配置内容不能为空' };
    }
    if (Buffer.byteLength(rawJson, 'utf8') > MAX_BACKUP_IMPORT_BYTES) {
      return { ok: false, error: '配置文件体积超过 2 MB 上限' };
    }
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: '配置 JSON 格式非法，须为对象结构' };
    }
    if (
      parsed.schema !== undefined
      && parsed.schema !== CONFIG_BACKUP_SCHEMA_V2
      && parsed.schema !== SETTINGS_BUNDLE_SCHEMA
    ) {
      return { ok: false, error: `不支持的配置 schema：${String(parsed.schema)}` };
    }

    const isV2 = parsed.schema === CONFIG_BACKUP_SCHEMA_V2;
    const settingsPayload =
      parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
        ? (parsed.settings as Record<string, unknown>)
        : parsed;

    const hasKnownSettingSection = KNOWN_SETTING_SECTIONS.some(
      (key) => settingsPayload[key] && typeof settingsPayload[key] === 'object' && !Array.isArray(settingsPayload[key])
    );
    const rawSnippetsObj = parsed.promptSnippets;
    const rawSnippetItems = Array.isArray(rawSnippetsObj)
      ? rawSnippetsObj
      : rawSnippetsObj && typeof rawSnippetsObj === 'object' && !Array.isArray(rawSnippetsObj)
        ? (rawSnippetsObj as Record<string, unknown>).items
        : undefined;
    const hasSnippetsPayload = Array.isArray(rawSnippetItems);
    const hasTaxonomyPayload =
      Boolean(parsed.sessionTaxonomy) && typeof parsed.sessionTaxonomy === 'object' && !Array.isArray(parsed.sessionTaxonomy);
    const hasLocalesPayload = Array.isArray(parsed.customLocales);

    if (!hasKnownSettingSection && !(isV2 && (hasSnippetsPayload || hasTaxonomyPayload || hasLocalesPayload))) {
      return { ok: false, error: '未识别到有效的 Agy Prism Suite 配置节，已中止导入避免覆盖本机设置' };
    }

    const restoreSecrets = options.restoreSecrets === true;
    let savedSettings: PluginSettings = loadSettings(dataDir);
    let restoredSecrets = false;

    if (hasKnownSettingSection) {
      const current = savedSettings;
      const cleaned = mergeSettings(settingsPayload);
      if (restoreSecrets) {
        restoredSecrets = Boolean(cleaned.notifications.webhookUrl);
      } else {
        // 安全策略：未显式启用敏感项恢复时，一律沿用本机原有 Webhook 与远端更新源仓库，防止被外部文件劫持
        cleaned.notifications.webhookUrl = current.notifications.webhookUrl;
        cleaned.notifications.webhookEnabled = current.notifications.webhookEnabled;
        cleaned.updates.repoUrl = current.updates.repoUrl;
        cleaned.fastSuite.upstreamRepo = current.fastSuite.upstreamRepo;
      }
      savedSettings = saveSettings(dataDir, cleaned, { replaceCacheTtlOverrides: true });
    }

    let snippetsRestored = false;
    let snippetsCount = 0;
    if (hasSnippetsPayload) {
      const sanitizedItems = sanitizePromptSnippetList(rawSnippetItems);
      const isDefaultFlag =
        rawSnippetsObj && typeof rawSnippetsObj === 'object' && !Array.isArray(rawSnippetsObj)
          ? (rawSnippetsObj as Record<string, unknown>).isDefault === true
          : false;
      // 非默认自定义列表或已存在自定义片段文件时才覆盖落盘，避免无意义创建默认副本
      const snippetFileExists = existsSync(join(dataDir, 'prompt-snippets.json'));
      if (!isDefaultFlag || snippetFileExists) {
        savePromptSnippetsFile(dataDir, sanitizedItems);
        snippetsRestored = true;
        snippetsCount = sanitizedItems.length;
      }
    }

    let taxonomyRestored = false;
    let foldersCount = 0;
    let tagsCount = 0;
    let autoRulesCount = 0;
    let sessionsCount = 0;
    if (hasTaxonomyPayload) {
      const normalized = normalizeTaxonomyStore(parsed.sessionTaxonomy);
      saveTaxonomyStore(dataDir, normalized);
      taxonomyRestored = true;
      foldersCount = normalized.folders.length;
      tagsCount = normalized.tags.length;
      autoRulesCount = normalized.autoRules.length;
      sessionsCount = Object.keys(normalized.sessions).length;
    }

    let customLocalesCount = 0;
    if (hasLocalesPayload) {
      for (const rawPack of (parsed.customLocales as unknown[]).slice(0, MAX_CUSTOM_LOCALES)) {
        const safePack = sanitizeCustomLocalePack(rawPack);
        if (!safePack) continue;
        saveCustomLocalePack(dataDir, safePack);
        customLocalesCount += 1;
      }
    }

    const backupType: 'full' | 'sanitized' | 'legacy' = isV2
      ? parsed.backupType === 'full'
        ? 'full'
        : 'sanitized'
      : 'legacy';

    return {
      ok: true,
      settings: savedSettings,
      backupType,
      imported: {
        settings: hasKnownSettingSection,
        snippetsRestored,
        snippetsCount,
        taxonomyRestored,
        foldersCount,
        tagsCount,
        autoRulesCount,
        sessionsCount,
        customLocalesCount,
        restoredSecrets
      }
    };
  } catch (err) {
    return { ok: false, error: `解析 JSON 失败：${err instanceof Error ? err.message : String(err)}` };
  }
}
