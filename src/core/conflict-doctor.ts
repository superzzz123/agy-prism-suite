// 多插件冲突与基线 Skills 上下文开销诊断引擎（纯只读本地扫描）

import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { parseJsoncSafe } from '../shared/jsonc.mjs';
import { expandHomePrefix } from '../shared/path-key.js';
import { readFileTailUtf8, redactSecrets } from '../shared/security-utils.js';
import type {
  ConflictDoctorReport,
  CustomAgentRiskReport,
  PluginAgentFootprintItem,
  PluginAgentFootprintSummary,
  PluginConflictItem,
  SidecarHealthSummary,
  SkillFootprintSummary
} from '../shared/types.js';
import { diagnosePlatformRuntime } from './platform-env.js';

export interface LanguageServerLogAudit {
  logScanned: boolean;
  customAgentHits: number;
  acpHits: number;
  http503Count: number;
  http429Count: number;
  sidecarRetryHits: number;
  lastSidecarRetryLine: string;
}

const LOG_TAIL_MAX_BYTES = 4 * 1024 * 1024;
const RX_LOG_503 = /(?:status[=: ]+503|HTTP\/[\d.]+ 503|code[=: ]+503|\b503 Service|ServiceUnavailable)/i;
const RX_LOG_429 = /(?:status[=: ]+429|HTTP\/[\d.]+ 429|code[=: ]+429|\b429 Too Many|RESOURCE_EXHAUSTED)/i;
const RX_LOG_CUSTOM_AGENT = /(?:--agent\b|custom[_-]?agent)/i;
const RX_LOG_ACP = /\bacp\b|agent.?client.?protocol/i;
const RX_LOG_SIDECAR_RETRY = /Retrying sidecar\s+agy-prism-suite\/prism-ui/i;
const RX_LOG_NOISE_SKIP = /(?:Clearcut dropped|csrf_interceptor|Monitor\s+sir_flash_lite|Monitor\s+agy_tool_safety)/i;

const SAFE_AGENT_DIR_ENTRIES = new Set([
  'skills',
  'skills.json',
  'plugins.json',
  'mcp_config.json',
  'rules',
  '.skill-lock.json',
  '.DS_Store',
  'README.md'
]);

/** 解析当前平台 Antigravity language_server.log 默认路径。 */
export function resolveDefaultLanguageServerLogPath(home = homedir(), platform: NodeJS.Platform = process.platform): string {
  if (platform === 'darwin') {
    return join(home, 'Library', 'Logs', 'Antigravity', 'language_server.log');
  }
  if (platform === 'win32') {
    const appData = process.env.APPDATA || join(home, 'AppData', 'Roaming');
    return join(appData, 'Antigravity', 'logs', 'language_server.log');
  }
  return join(home, '.config', 'Antigravity', 'logs', 'language_server.log');
}

/** 只读扫描 language_server.log 尾部（上限 4MB），精准统计自定义 Agent/ACP、真实 503/429 与 Sidecar 重试。 */
export function scanLanguageServerLogTail(logPath?: string): LanguageServerLogAudit {
  const target = (logPath || '').trim() || resolveDefaultLanguageServerLogPath();
  const empty: LanguageServerLogAudit = {
    logScanned: false,
    customAgentHits: 0,
    acpHits: 0,
    http503Count: 0,
    http429Count: 0,
    sidecarRetryHits: 0,
    lastSidecarRetryLine: ''
  };
  if (!target || !existsSync(target)) return empty;
  const tail = readFileTailUtf8(target, LOG_TAIL_MAX_BYTES);
  if (!tail) return empty;

  let customAgentHits = 0;
  let acpHits = 0;
  let http503Count = 0;
  let http429Count = 0;
  let sidecarRetryHits = 0;
  let lastSidecarRetryLine = '';

  for (const line of tail.content.split('\n')) {
    if (!line) continue;
    if (RX_LOG_SIDECAR_RETRY.test(line)) {
      sidecarRetryHits++;
      lastSidecarRetryLine = redactSecrets(line.trim()).slice(0, 160);
      continue;
    }
    if (RX_LOG_NOISE_SKIP.test(line)) continue;
    if (RX_LOG_CUSTOM_AGENT.test(line)) customAgentHits++;
    if (RX_LOG_ACP.test(line)) acpHits++;
    if (RX_LOG_503.test(line)) http503Count++;
    if (RX_LOG_429.test(line)) http429Count++;
  }

  return {
    logScanned: true,
    customAgentHits,
    acpHits,
    http503Count,
    http429Count,
    sidecarRetryHits,
    lastSidecarRetryLine
  };
}

function inspectDotAgentsDirectory(
  dirPath: string,
  locale?: string
): { path: string; hasCustomAgentDefs: boolean; note: string } | null {
  try {
    const lst = lstatSync(dirPath);
    if (lst.isSymbolicLink() || !lst.isDirectory()) return null;
    const entries = readdirSync(dirPath);
    const agentDefs: string[] = [];

    for (const entry of entries) {
      if (entry === 'agents') {
        const sub = join(dirPath, entry);
        try {
          if (statSync(sub).isDirectory()) {
            const subItems = readdirSync(sub).filter((f) => !f.startsWith('.') && /\.(?:md|json|ya?ml|toml)$/i.test(f));
            if (subItems.length > 0) agentDefs.push(`agents/ (${subItems.length})`);
          }
        } catch {
          // 忽略不可读子目录
        }
      } else if (/\.agent\.(?:md|json|ya?ml)$/i.test(entry) || /^agent\.(?:json|ya?ml)$/i.test(entry)) {
        agentDefs.push(entry);
      } else if (!SAFE_AGENT_DIR_ENTRIES.has(entry) && !entry.startsWith('.')) {
        const full = join(dirPath, entry);
        try {
          if (statSync(full).isFile() && /\.(?:md|json|ya?ml)$/i.test(entry) && /agent/i.test(entry)) {
            agentDefs.push(entry);
          }
        } catch {
          // 忽略异常条目
        }
      }
    }

    const displayPath = dirPath.replace(homedir(), '~');
    if (agentDefs.length > 0) {
      return {
        path: displayPath,
        hasCustomAgentDefs: true,
        note: pickLocaleText(
          locale,
          `发现自定义 Agent 定义：${agentDefs.slice(0, 3).join(', ')}（可能触发 4x 自定义 Agent 计费）`,
          `Custom agent definitions found: ${agentDefs.slice(0, 3).join(', ')} (may trigger 4x custom-agent quota)`
        )
      };
    }
    return {
      path: displayPath,
      hasCustomAgentDefs: false,
      note: pickLocaleText(
        locale,
        `仅含 ${entries.filter((e) => !e.startsWith('.')).slice(0, 4).join(', ') || '空目录'}，无自定义 Agent 定义`,
        `Contains only ${entries.filter((e) => !e.startsWith('.')).slice(0, 4).join(', ') || 'empty dir'}; no custom agent definitions`
      )
    };
  } catch {
    return null;
  }
}

/** 扫描工作区、祖先目录与家目录的 .agents/.agent，结合日志核验 4x 自定义 Agent / ACP 风险。 */
export function scanCustomAgentRisk(options: {
  workspaceDir?: string;
  homeDir?: string;
  logAudit?: LanguageServerLogAudit;
  languageServerLogPath?: string;
  locale?: string;
}): CustomAgentRiskReport {
  const home = options.homeDir || homedir();
  const logAudit = options.logAudit ?? scanLanguageServerLogTail(options.languageServerLogPath);
  const candidateRoots = new Set<string>();
  candidateRoots.add(resolve(home));

  if (options.workspaceDir && existsSync(options.workspaceDir)) {
    let cur = resolve(options.workspaceDir);
    for (let depth = 0; depth < 5; depth++) {
      candidateRoots.add(cur);
      const parent = dirname(cur);
      if (parent === cur) break;
      cur = parent;
    }
  }

  const workspaceAgentDirs: CustomAgentRiskReport['workspaceAgentDirs'] = [];
  const seenDirs = new Set<string>();
  for (const root of candidateRoots) {
    for (const dotName of ['.agents', '.agent']) {
      const candidate = join(root, dotName);
      if (seenDirs.has(candidate) || !existsSync(candidate)) continue;
      seenDirs.add(candidate);
      const inspected = inspectDotAgentsDirectory(candidate, options.locale);
      if (inspected) workspaceAgentDirs.push(inspected);
    }
  }

  const riskyDirs = workspaceAgentDirs.filter((d) => d.hasCustomAgentDefs);
  const hasRisk = logAudit.customAgentHits > 0 || logAudit.acpHits > 0 || riskyDirs.length > 0;

  let summary: string;
  if (hasRisk) {
    const parts: string[] = [];
    if (logAudit.customAgentHits > 0) parts.push(`custom_agent=${logAudit.customAgentHits}`);
    if (logAudit.acpHits > 0) parts.push(`acp=${logAudit.acpHits}`);
    if (riskyDirs.length > 0) parts.push(`${riskyDirs.length} .agents dir`);
    summary = pickLocaleText(
      options.locale,
      `检测到潜在自定义 Agent / ACP 触发痕迹（${parts.join(' · ')}），建议核对是否误切第三方或自定义 Agent`,
      `Potential custom agent / ACP signals detected (${parts.join(' · ')}); verify default built-in agent is selected.`
    );
  } else {
    summary = pickLocaleText(
      options.locale,
      '未检测到自定义 Agent / ACP（4x 扣费）调用痕迹，工作区亦无自定义 Agent 定义',
      'No custom agent / ACP (4x quota) activity detected in logs or workspace .agents folders.'
    );
  }

  return {
    status: hasRisk ? 'warn' : 'safe',
    logScanned: logAudit.logScanned,
    logCustomAgentHits: logAudit.customAgentHits,
    logAcpHits: logAudit.acpHits,
    workspaceAgentDirs,
    summary
  };
}

/** 读取 Sidecar 生命周期记录并结合日志重试计数，输出近 24h 健康状态。 */
export function readSidecarHealthSummary(options: {
  dataDir?: string;
  logAudit?: LanguageServerLogAudit;
  languageServerLogPath?: string;
  nowMs?: number;
}): SidecarHealthSummary {
  const nowMs = options.nowMs ?? Date.now();
  const cutoffMs = nowMs - 24 * 60 * 60_000;
  const logAudit = options.logAudit ?? scanLanguageServerLogTail(options.languageServerLogPath);

  let lifecycleStarts24h = 0;
  let lastEventAtMs: number | null = null;
  let lastErrorDetail = '';

  if (options.dataDir) {
    const filePath = join(options.dataDir, 'sidecar-health.json');
    try {
      if (existsSync(filePath) && !lstatSync(filePath).isSymbolicLink()) {
        const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as {
          events?: Array<{ tsMs?: number; event?: string; detail?: string }>;
        };
        if (Array.isArray(parsed.events)) {
          for (const ev of parsed.events) {
            if (typeof ev.tsMs !== 'number' || ev.tsMs < cutoffMs) continue;
            if (lastEventAtMs === null || ev.tsMs > lastEventAtMs) lastEventAtMs = ev.tsMs;
            if (ev.event === 'start') lifecycleStarts24h++;
            if (ev.event === 'error' && typeof ev.detail === 'string' && ev.detail.trim()) {
              lastErrorDetail = redactSecrets(ev.detail.trim()).slice(0, 140);
            }
          }
        }
      }
    } catch {
      // 忽略损坏健康记录
    }
  }

  const lifecycleRestarts = Math.max(0, lifecycleStarts24h - 1);
  const restarts24h = Math.max(lifecycleRestarts, logAudit.sidecarRetryHits);
  if (!lastErrorDetail && logAudit.lastSidecarRetryLine) {
    lastErrorDetail = logAudit.lastSidecarRetryLine;
  }

  return {
    status: restarts24h >= 5 ? 'warn' : 'healthy',
    restarts24h,
    lifecycleStarts24h,
    logRetryHits: logAudit.sidecarRetryHits,
    lastEventAtMs,
    lastErrorDetail
  };
}

const KNOWN_OVERLAP_PATTERNS: Array<{
  match: RegExp;
  category: PluginConflictItem['category'];
  severity: PluginConflictItem['severity'];
  summaryZh: string;
  summaryEn: string;
}> = [
  {
    match: /^agy-fast$/i,
    category: 'mcp_overlap',
    severity: 'warn',
    summaryZh: '检测到独立版 agy-fast：Agy Prism Suite 已内置托管 agy-fast，建议关闭其一避免重复注入 5 个工具定义',
    summaryEn: 'Standalone agy-fast detected: Agy Prism Suite already bundles managed agy-fast; disable one to avoid duplicating 5 tool definitions.'
  },
  {
    match: /agy-dart/i,
    category: 'hook_overlap',
    severity: 'warn',
    summaryZh: '检测到 agy-dart：存在 SessionStart/PreInvocation 钩子与上下文加速重叠，建议错开同类开关',
    summaryEn: 'agy-dart detected: overlaps on SessionStart/PreInvocation hooks and context acceleration; avoid enabling duplicate toggles.'
  },
  {
    match: /agy-powertools|agy-max|obsidian-prism|agy-monitor|agy-claude-style|agy-capsule/i,
    category: 'cdp_overlap',
    severity: 'warn',
    summaryZh: '检测到同类桌面 DOM/CDP 增强插件：若同时开启 Layer 2 桌面增强，可能出现界面样式或悬浮弹框叠加',
    summaryEn: 'Similar DOM/CDP enhancement plugin detected: running alongside Layer 2 may cause stacked overlays or conflicting styles.'
  },
  {
    match: /oil-agy-title/i,
    category: 'hook_overlap',
    severity: 'info',
    summaryZh: '检测到独立自动命名插件 oil-agy-title：建议仅保留一处 Stop 自动命名以防重复调用 CLI',
    summaryEn: 'Standalone auto-title plugin oil-agy-title detected: keep only one Stop auto-title hook to avoid duplicate CLI calls.'
  }
];

const SEMVER_DIR_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

/** 按 CLI 1.5.21 版本化技能目录规则挑选唯一生效版本：优先 stable，其次最高 SemVer，最后字典序降序。 */
export function selectActiveSkillVersionDir(versions: readonly string[]): string | null {
  if (versions.length === 0) return null;
  if (versions.includes('stable')) return 'stable';
  const parsed: Array<{ raw: string; maj: number; min: number; pat: number; pre: string }> = [];
  for (const v of versions) {
    const m = SEMVER_DIR_RE.exec(v);
    if (m) {
      parsed.push({
        raw: v,
        maj: Number(m[1]),
        min: Number(m[2]),
        pat: Number(m[3]),
        pre: m[4] || ''
      });
    }
  }
  if (parsed.length > 0) {
    parsed.sort((a, b) => {
      if (b.maj !== a.maj) return b.maj - a.maj;
      if (b.min !== a.min) return b.min - a.min;
      if (b.pat !== a.pat) return b.pat - a.pat;
      if (!a.pre && b.pre) return -1;
      if (a.pre && !b.pre) return 1;
      return b.pre.localeCompare(a.pre);
    });
    return parsed[0].raw;
  }
  return [...versions].sort((a, b) => b.localeCompare(a))[0] ?? null;
}

function scanSkillsDir(
  dir: string,
  scope: 'global' | 'workspace',
  namePrefix = ''
): Array<{ name: string; baseName: string; bytes: number; scope: 'global' | 'workspace' }> {
  if (!dir || !existsSync(dir)) return [];
  const out: Array<{ name: string; baseName: string; bytes: number; scope: 'global' | 'workspace' }> = [];
  try {
    for (const entry of readdirSync(dir)) {
      if (entry.startsWith('.')) continue;
      const entryDir = join(dir, entry);
      const skillMd = join(entryDir, 'SKILL.md');
      if (existsSync(skillMd)) {
        try {
          const lst = lstatSync(skillMd);
          if (lst.isSymbolicLink() || !lst.isFile()) continue;
          out.push({ name: namePrefix ? `${namePrefix}/${entry}` : entry, baseName: entry, bytes: lst.size, scope });
        } catch {
          // 忽略不可读文件
        }
        continue;
      }
      // 兼容 CLI 1.5.21 版本化技能目录 <package>/<version>/SKILL.md（仅扫一层且仅计入唯一生效版本）
      try {
        const dirSt = lstatSync(entryDir);
        if (dirSt.isSymbolicLink() || !dirSt.isDirectory()) continue;
        const versionCandidates: Array<{ ver: string; bytes: number }> = [];
        for (const sub of readdirSync(entryDir)) {
          if (sub.startsWith('.')) continue;
          const verSkillMd = join(entryDir, sub, 'SKILL.md');
          if (!existsSync(verSkillMd)) continue;
          try {
            const lst = lstatSync(verSkillMd);
            if (lst.isSymbolicLink() || !lst.isFile()) continue;
            versionCandidates.push({ ver: sub, bytes: lst.size });
          } catch {
            // 忽略不可读版本文件
          }
        }
        const chosenVer = selectActiveSkillVersionDir(versionCandidates.map((c) => c.ver));
        const chosen = chosenVer ? versionCandidates.find((c) => c.ver === chosenVer) : null;
        if (chosen) {
          out.push({
            name: namePrefix ? `${namePrefix}/${entry}@${chosen.ver}` : `${entry}@${chosen.ver}`,
            baseName: entry,
            bytes: chosen.bytes,
            scope
          });
        }
      } catch {
        // 忽略目录异常
      }
    }
  } catch {
    // 忽略目录异常
  }
  return out;
}

interface DiscoveryManifestItem {
  path?: string;
  include_only?: string[];
  exclude?: string[];
}

interface DiscoveryManifestDoc {
  inherits?: DiscoveryManifestItem[];
  entries?: DiscoveryManifestItem[];
  exclude?: string[];
}

function resolveManifestEntryPath(rawPath: string, manifestDir: string, homeDir: string, fallbackBaseDir?: string): string {
  const expanded = expandHomePrefix(rawPath.trim(), homeDir);
  if (!expanded) return '';
  if (expanded.startsWith('/') || /^[A-Za-z]:[\\/]/.test(expanded)) return expanded;
  const primary = resolve(manifestDir, expanded);
  if (existsSync(primary)) return primary;
  if (fallbackBaseDir) {
    const fallback = resolve(fallbackBaseDir, expanded);
    if (existsSync(fallback)) return fallback;
  }
  return primary;
}

function matchesManifestFilter(itemName: string, fullDirPath: string, patterns: readonly string[]): boolean {
  if (patterns.length === 0) return false;
  const normDir = fullDirPath.replace(/\\/g, '/').replace(/\/+$/, '');
  for (const patRaw of patterns) {
    const pat = String(patRaw || '').trim();
    if (!pat) continue;
    if (pat.includes('/') || pat.includes('\\')) {
      const normPat = pat.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
      if (!normPat) continue;
      if (normDir === normPat || normDir.endsWith(`/${normPat}`)) return true;
    } else if (itemName === pat) {
      return true;
    }
  }
  return false;
}

/** 扫描官方发现清单（skills.json）中的 entries 与 inherits（支持 ~/ 展开与防循环继承），补全外部挂载 Skills */
function scanSkillsFromManifest(
  manifestPath: string,
  scope: 'global' | 'workspace',
  homeDir: string,
  fallbackBaseDir?: string,
  visited = new Set<string>(),
  depth = 0
): { items: Array<{ name: string; baseName: string; bytes: number; scope: 'global' | 'workspace' }>; excludes: string[] } {
  if (depth > 4 || !manifestPath || !existsSync(manifestPath)) return { items: [], excludes: [] };
  let realManifest = manifestPath;
  try {
    realManifest = realpathSync(manifestPath);
  } catch {
    // 保留原路径
  }
  if (visited.has(realManifest)) return { items: [], excludes: [] };
  visited.add(realManifest);

  try {
    let doc: DiscoveryManifestDoc;
    try {
      const lst = lstatSync(manifestPath);
      if (!lst.isFile() || lst.size > 1024 * 1024) return { items: [], excludes: [] };
      const parsed = parseJsoncSafe(readFileSync(manifestPath, 'utf8'));
      if (!parsed || typeof parsed !== 'object') return { items: [], excludes: [] };
      doc = parsed as DiscoveryManifestDoc;
    } catch {
      return { items: [], excludes: [] };
    }

    const manifestDir = dirname(manifestPath);
    // 按官方规则：位于 .agents/ 下的清单，其相对路径从 .agents/ 的父目录起算
    const relBase = basename(manifestDir).toLowerCase().replace(/^[_.]agents?$/, '') === ''
      ? dirname(manifestDir)
      : manifestDir;
    const topExcludes = Array.isArray(doc.exclude) ? doc.exclude.filter((x): x is string => typeof x === 'string') : [];
    const items: Array<{ name: string; baseName: string; bytes: number; scope: 'global' | 'workspace' }> = [];

    if (Array.isArray(doc.inherits)) {
      for (const inh of doc.inherits) {
        if (!inh || typeof inh.path !== 'string' || !inh.path.trim()) continue;
        const target = resolveManifestEntryPath(inh.path, relBase, homeDir, fallbackBaseDir);
        const child = scanSkillsFromManifest(target, scope, homeDir, fallbackBaseDir, visited, depth + 1);
        const inc = Array.isArray(inh.include_only) ? inh.include_only.filter((x): x is string => typeof x === 'string') : [];
        const exc = Array.isArray(inh.exclude) ? inh.exclude.filter((x): x is string => typeof x === 'string') : [];
        for (const s of child.items) {
          if (inc.length > 0 && !matchesManifestFilter(s.baseName, s.name, inc)) continue;
          if (matchesManifestFilter(s.baseName, s.name, exc) || matchesManifestFilter(s.baseName, s.name, topExcludes)) continue;
          items.push(s);
        }
      }
    }

    if (Array.isArray(doc.entries)) {
      for (const ent of doc.entries) {
        if (!ent || typeof ent.path !== 'string' || !ent.path.trim()) continue;
        const target = resolveManifestEntryPath(ent.path, relBase, homeDir, fallbackBaseDir);
        if (!target || !existsSync(target)) continue;
        const inc = Array.isArray(ent.include_only) ? ent.include_only.filter((x): x is string => typeof x === 'string') : [];
        const exc = Array.isArray(ent.exclude) ? ent.exclude.filter((x): x is string => typeof x === 'string') : [];

        const singleSkillMd = join(target, 'SKILL.md');
        if (existsSync(singleSkillMd)) {
          try {
            const lst = lstatSync(singleSkillMd);
            if (!lst.isSymbolicLink() && lst.isFile()) {
              const bName = basename(target);
              if ((inc.length === 0 || matchesManifestFilter(bName, target, inc)) &&
                  !matchesManifestFilter(bName, target, exc) &&
                  !matchesManifestFilter(bName, target, topExcludes)) {
                items.push({ name: bName, baseName: bName, bytes: lst.size, scope });
              }
            }
          } catch {
            // 忽略不可读文件
          }
          continue;
        }

        const scanned = scanSkillsDir(target, scope);
        for (const s of scanned) {
          const entryFull = join(target, s.baseName);
          if (inc.length > 0 && !matchesManifestFilter(s.baseName, entryFull, inc)) continue;
          if (matchesManifestFilter(s.baseName, entryFull, exc) || matchesManifestFilter(s.baseName, entryFull, topExcludes)) continue;
          items.push(s);
        }
        // 支持 include_only 显式指向深层嵌套路径（如 database/migrate-schema）
        for (const rel of inc) {
          if (!rel.includes('/') || rel.startsWith('/') || rel.includes('..')) continue;
          const nestedDir = join(target, rel);
          const nestedMd = join(nestedDir, 'SKILL.md');
          if (!existsSync(nestedMd)) continue;
          try {
            const lst = lstatSync(nestedMd);
            if (lst.isSymbolicLink() || !lst.isFile()) continue;
            const bName = basename(nestedDir);
            if (matchesManifestFilter(bName, nestedDir, exc) || matchesManifestFilter(bName, nestedDir, topExcludes)) continue;
            if (!items.some((x) => x.baseName === bName)) {
              items.push({ name: rel, baseName: bName, bytes: lst.size, scope });
            }
          } catch {
            // 忽略不可读文件
          }
        }
      }
    }

    return { items, excludes: topExcludes };
  } finally {
    // 递归路径栈回溯：既阻止循环引用，又允许菱形继承的不同过滤分支各自解析公共基础清单
    visited.delete(realManifest);
  }
}

/** 扫描指定 themes/ 目录下的官方主题文件（*.json）数量 */
function countThemeFilesInDir(themesDir: string): number {
  if (!themesDir || !existsSync(themesDir)) return 0;
  try {
    const st = lstatSync(themesDir);
    if (st.isSymbolicLink() || !st.isDirectory()) return 0;
    let count = 0;
    for (const file of readdirSync(themesDir)) {
      if (file.startsWith('.') || extname(file).toLowerCase() !== '.json') continue;
      try {
        const fst = lstatSync(join(themesDir, file));
        if (!fst.isSymbolicLink() && fst.isFile()) count++;
      } catch {
        // 忽略单个文件异常
      }
    }
    return count;
  } catch {
    return 0;
  }
}

/** 扫描插件目录下官方 Theme Plugins 声明文件（themes/*.json）数量 */
function countPluginThemeFiles(pluginDir: string): number {
  return countThemeFilesInDir(join(pluginDir, 'themes'));
}

/** 读取插件根目录 hooks.json 或 Agent Plugins 1.1.0 规范的 hooks/hooks.json */
function detectPeerHookOverlap(pluginDir: string): string[] {
  const candidates = [join(pluginDir, 'hooks', 'hooks.json'), join(pluginDir, 'hooks.json')];
  const overlapped = new Set<string>();
  const watchedEvents = ['SessionStart', 'PreInvocation', 'Stop', 'PostCompact', 'PreCompact'];
  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    try {
      const lst = lstatSync(filePath);
      if (lst.isSymbolicLink() || !lst.isFile() || lst.size > 512 * 1024) continue;
      const parsed = parseJsoncSafe(readFileSync(filePath, 'utf8')) as {
        hooks?: Record<string, unknown>;
      } & Record<string, unknown>;
      const hookMap =
        parsed && typeof parsed.hooks === 'object' && parsed.hooks !== null
          ? (parsed.hooks as Record<string, unknown>)
          : parsed;
      if (!hookMap || typeof hookMap !== 'object') continue;
      for (const ev of watchedEvents) {
        const val = hookMap[ev];
        if (Array.isArray(val) && val.length > 0) overlapped.add(ev);
      }
    } catch {
      // 忽略损坏或不可读 hooks 配置
    }
  }
  return [...overlapped];
}

/** 从 plugins.json 收集外部挂载的插件目录（支持 ~/ 展开与 inherits 防循环） */
function collectExternalPluginDirs(
  manifestPath: string,
  homeDir: string,
  visited = new Set<string>(),
  depth = 0
): Array<{ name: string; dir: string }> {
  if (depth > 4 || !manifestPath || !existsSync(manifestPath)) return [];
  let realManifest = manifestPath;
  try {
    realManifest = realpathSync(manifestPath);
  } catch {
    // 保留原路径
  }
  if (visited.has(realManifest)) return [];
  visited.add(realManifest);

  try {
    let doc: DiscoveryManifestDoc;
    try {
      const lst = lstatSync(manifestPath);
      if (!lst.isFile() || lst.size > 1024 * 1024) return [];
      const parsed = parseJsoncSafe(readFileSync(manifestPath, 'utf8'));
      if (!parsed || typeof parsed !== 'object') return [];
      doc = parsed as DiscoveryManifestDoc;
    } catch {
      return [];
    }

    const manifestDir = dirname(manifestPath);
    const relBase = basename(manifestDir).toLowerCase().replace(/^[_.]agents?$/, '') === ''
      ? dirname(manifestDir)
      : manifestDir;
    const topExcludes = Array.isArray(doc.exclude) ? doc.exclude.filter((x): x is string => typeof x === 'string') : [];
    const out: Array<{ name: string; dir: string }> = [];

    if (Array.isArray(doc.inherits)) {
      for (const inh of doc.inherits) {
        if (!inh || typeof inh.path !== 'string' || !inh.path.trim()) continue;
        const target = resolveManifestEntryPath(inh.path, relBase, homeDir);
        const inherited = collectExternalPluginDirs(target, homeDir, visited, depth + 1);
        const inc = Array.isArray(inh.include_only) ? inh.include_only.filter((x): x is string => typeof x === 'string') : [];
        const exc = Array.isArray(inh.exclude) ? inh.exclude.filter((x): x is string => typeof x === 'string') : [];
        for (const p of inherited) {
          if (inc.length > 0 && !matchesManifestFilter(p.name, p.dir, inc)) continue;
          if (matchesManifestFilter(p.name, p.dir, exc) || matchesManifestFilter(p.name, p.dir, topExcludes)) continue;
          out.push(p);
        }
      }
    }
    if (Array.isArray(doc.entries)) {
      for (const ent of doc.entries) {
        if (!ent || typeof ent.path !== 'string' || !ent.path.trim()) continue;
        const target = resolveManifestEntryPath(ent.path, relBase, homeDir);
        if (!target || !existsSync(target)) continue;
        const exc = Array.isArray(ent.exclude) ? ent.exclude.filter((x): x is string => typeof x === 'string') : [];
        const inc = Array.isArray(ent.include_only) ? ent.include_only.filter((x): x is string => typeof x === 'string') : [];
        if (existsSync(join(target, 'plugin.json'))) {
          const name = basename(target);
          if ((inc.length === 0 || matchesManifestFilter(name, target, inc)) &&
              !matchesManifestFilter(name, target, exc) &&
              !matchesManifestFilter(name, target, topExcludes)) {
            out.push({ name, dir: target });
          }
          continue;
        }
        try {
          for (const sub of readdirSync(target)) {
            if (sub.startsWith('.')) continue;
            const subDir = join(target, sub);
            try {
              if (!statSync(subDir).isDirectory()) continue;
            } catch {
              continue;
            }
            if (inc.length > 0 && !matchesManifestFilter(sub, subDir, inc)) continue;
            if (matchesManifestFilter(sub, subDir, exc) || matchesManifestFilter(sub, subDir, topExcludes)) continue;
            out.push({ name: sub, dir: subDir });
          }
        } catch {
          // 忽略目录不可读
        }
      }
    }
    return out;
  } finally {
    visited.delete(realManifest);
  }
}

export interface ConflictDoctorOptions {
  pluginsDir?: string;
  configPath?: string;
  globalSkillsDir?: string;
  agentsSkillsDir?: string;
  workspaceDir?: string;
  cliDir?: string;
  appDataDir?: string;
  dataDir?: string;
  desktopBrainRoot?: string;
  languageServerLogPath?: string;
  homeDir?: string;
  nowMs?: number;
  locale?: string;
}

const AGENT_USAGE_LOOKBACK_DAYS = 30;
const AGENT_USAGE_MAX_SESSIONS = 160;
const AGENT_USAGE_TAIL_BYTES = 1024 * 1024;

/** 扫描插件内置 agents/ 目录下的自定义子代理定义（.md / .json / .yaml）。 */
function scanPluginAgentsDir(agentsDir: string): { names: string[]; totalBytes: number } {
  if (!agentsDir || !existsSync(agentsDir)) return { names: [], totalBytes: 0 };
  const names: string[] = [];
  let totalBytes = 0;
  try {
    const dirStat = lstatSync(agentsDir);
    if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) return { names: [], totalBytes: 0 };
    for (const entry of readdirSync(agentsDir)) {
      if (entry.startsWith('.')) continue;
      const ext = extname(entry).toLowerCase();
      if (ext !== '.md' && ext !== '.json' && ext !== '.yaml' && ext !== '.yml') continue;
      const full = join(agentsDir, entry);
      try {
        const lst = lstatSync(full);
        if (lst.isSymbolicLink() || !lst.isFile()) continue;
        totalBytes += lst.size;
        let agentName = basename(entry, ext);
        // 兼容 frontmatter 中显式声明的 name 字段，使与 invoke_subagent TypeName 对齐
        if (ext === '.md' && lst.size <= 65_536) {
          const head = readFileSync(full, 'utf8').slice(0, 600);
          const m = /^---\s*[\r\n]+[\s\S]*?^name:\s*['"]?([A-Za-z0-9._-]+)['"]?\s*$/m.exec(head);
          if (m?.[1]) agentName = m[1].trim();
        }
        names.push(agentName);
      } catch {
        // 忽略不可读文件
      }
    }
  } catch {
    // 忽略目录异常
  }
  return { names: Array.from(new Set(names)), totalBytes };
}

/** 轻量统计近 30 天桌面会话中 invoke_subagent 实际调用过的子代理类型频次。 */
function collectRecentSubagentInvocations(
  brainRoot: string,
  nowMs: number
): Map<string, number> {
  const counts = new Map<string, number>();
  if (!brainRoot || !existsSync(brainRoot)) return counts;
  const cutoffMs = nowMs - AGENT_USAGE_LOOKBACK_DAYS * 86_400_000;
  const files: Array<{ path: string; mtimeMs: number }> = [];
  try {
    for (const entry of readdirSync(brainRoot)) {
      if (entry.startsWith('.') || entry === 'tempmediaStorage') continue;
      const tp = join(brainRoot, entry, '.system_generated', 'logs', 'transcript.jsonl');
      try {
        const lst = lstatSync(tp);
        if (lst.isSymbolicLink() || !lst.isFile() || lst.size <= 0 || lst.mtimeMs < cutoffMs) continue;
        files.push({ path: tp, mtimeMs: lst.mtimeMs });
      } catch {
        // 忽略无转录目录
      }
    }
  } catch {
    return counts;
  }

  files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  for (const file of files.slice(0, AGENT_USAGE_MAX_SESSIONS)) {
    const tail = readFileTailUtf8(file.path, AGENT_USAGE_TAIL_BYTES);
    if (!tail || !tail.content || !tail.content.includes('invoke_subagent')) continue;
    for (const line of tail.content.split('\n')) {
      if (!line.includes('invoke_subagent')) continue;
      try {
        const rec = JSON.parse(line) as { tool_calls?: Array<{ name?: string; args?: Record<string, unknown> }> };
        if (!Array.isArray(rec.tool_calls)) continue;
        for (const call of rec.tool_calls) {
          if (call.name !== 'invoke_subagent') continue;
          const rawType = call.args?.TypeName ?? call.args?.typeName ?? call.args?.type;
          if (typeof rawType !== 'string' || !rawType.trim()) continue;
          const cleaned = rawType.trim().replace(/^["']|["']$/g, '').toLowerCase();
          if (cleaned) counts.set(cleaned, (counts.get(cleaned) ?? 0) + 1);
        }
      } catch {
        // 忽略截断行
      }
    }
  }
  return counts;
}

/** 读取宿主 config.json（兼容 JSONC 注释/尾逗号）中已禁用或待审核（needsReview）的插件状态。 */
function readHostPluginStates(
  pluginsDir: string,
  explicitConfigPath?: string
): { disabled: Set<string>; needsReview: Set<string>; restrictedMode: boolean } {
  const disabled = new Set<string>();
  const needsReview = new Set<string>();
  let restrictedMode = false;
  const configPath = explicitConfigPath || join(dirname(pluginsDir), 'config.json');
  if (!configPath || !existsSync(configPath)) return { disabled, needsReview, restrictedMode };
  try {
    const raw = parseJsoncSafe(readFileSync(configPath, 'utf8')) as {
      plugins?: Record<
        string,
        {
          enabled?: unknown;
          needsReview?: unknown;
          pendingReview?: unknown;
          pausedForReview?: unknown;
          status?: unknown;
        }
      >;
      disabledPlugins?: unknown;
      restrictedMode?: unknown;
      workspaceTrust?: { restrictedMode?: unknown };
    };
    if (raw.restrictedMode === true || raw.workspaceTrust?.restrictedMode === true) {
      restrictedMode = true;
    }
    if (raw.plugins && typeof raw.plugins === 'object') {
      for (const [id, meta] of Object.entries(raw.plugins)) {
        if (!meta || typeof meta !== 'object') continue;
        const cleanId = id.trim();
        if (meta.enabled === false) {
          disabled.add(cleanId);
        }
        if (
          meta.needsReview === true ||
          meta.pendingReview === true ||
          meta.pausedForReview === true ||
          (typeof meta.status === 'string' && /review/i.test(meta.status))
        ) {
          needsReview.add(cleanId);
        }
      }
    }
    if (Array.isArray(raw.disabledPlugins)) {
      for (const item of raw.disabledPlugins) {
        if (typeof item === 'string' && item.trim()) disabled.add(item.trim());
      }
    }
  } catch {
    // 忽略配置文件不可读或损坏
  }
  return { disabled, needsReview, restrictedMode };
}

/**
 * 扫描已装插件潜在冲突与 Skills 基线字节开销（含已启用插件内置 Skills）
 */
export function runConflictDoctor(
  pluginRoot: string,
  options?: ConflictDoctorOptions
): ConflictDoctorReport {
  const sysHome = homedir();
  const home = options?.homeDir ? expandHomePrefix(options.homeDir, sysHome) : sysHome;
  const nowMs = options?.nowMs ?? Date.now();
  const pluginsDir = options?.pluginsDir ? expandHomePrefix(options.pluginsDir, home) : join(home, '.gemini', 'config', 'plugins');
  const globalSkillsDir = options?.globalSkillsDir ? expandHomePrefix(options.globalSkillsDir, home) : join(home, '.gemini', 'config', 'skills');
  const agentsSkillsDir = options?.agentsSkillsDir ? expandHomePrefix(options.agentsSkillsDir, home) : join(home, '.agents', 'skills');
  const workspaceDir = options?.workspaceDir ? expandHomePrefix(options.workspaceDir, home) : undefined;
  const configPath = options?.configPath ? expandHomePrefix(options.configPath, home) : undefined;
  const desktopBrainRoot = options?.desktopBrainRoot ? expandHomePrefix(options.desktopBrainRoot, home) : join(home, '.gemini', 'antigravity', 'brain');
  let selfRealPath = '';
  try {
    selfRealPath = realpathSync(pluginRoot);
  } catch {
    selfRealPath = pluginRoot;
  }

  const conflicts: PluginConflictItem[] = [];
  const pluginSkills: Array<{ name: string; bytes: number; scope: 'global' | 'workspace' }> = [];
  const rawPluginAgents: Array<{ pluginName: string; names: string[]; totalBytes: number }> = [];
  const hostPluginStates = readHostPluginStates(pluginsDir, configPath);
  const disabledIds = hostPluginStates.disabled;
  let installedPluginsCount = 0;
  let themePluginCount = 0;

  if (hostPluginStates.needsReview.has('agy-prism-suite')) {
    conflicts.push({
      pluginName: 'agy-prism-suite',
      severity: 'warn',
      category: 'hook_overlap',
      summary: pickLocaleText(
        options?.locale,
        '当前插件处于 Antigravity 待审核（Needs Review）暂停状态：请在 Customizations → Installed 中确认审核后重新启用',
        'agy-prism-suite is currently paused for review (Needs Review): review and approve it in Customizations → Installed.'
      )
    });
  }
  if (hostPluginStates.restrictedMode) {
    conflicts.push({
      pluginName: 'workspace-trust',
      severity: 'info',
      category: 'hook_overlap',
      summary: pickLocaleText(
        options?.locale,
        '当前工作区处于受限模式（Restricted Mode）：Antigravity 会暂停部分工作区插件与自动钩子，信任工作区后恢复',
        'Workspace is in Restricted Mode: Antigravity pauses untrusted workspace plugins and hooks until the workspace is trusted.'
      )
    });
  }

  const pluginCandidates: Array<{ name: string; dir: string }> = [];
  const seenPluginRealDirs = new Set<string>();
  const pushPluginCandidate = (name: string, dir: string): void => {
    try {
      if (!statSync(dir).isDirectory()) return;
    } catch {
      return;
    }
    let dirReal = dir;
    try {
      dirReal = realpathSync(dir);
    } catch {
      // 保留原路径
    }
    if (seenPluginRealDirs.has(dirReal)) return;
    seenPluginRealDirs.add(dirReal);
    pluginCandidates.push({ name, dir });
  };

  if (existsSync(pluginsDir)) {
    try {
      for (const name of readdirSync(pluginsDir)) {
        if (name.startsWith('.')) continue;
        pushPluginCandidate(name, join(pluginsDir, name));
      }
    } catch {
      // 忽略目录不可读
    }
  }
  // 补扫全局 ~/.gemini/config/plugins.json 中通过 entries/inherits 挂载的外部插件目录
  for (const ext of collectExternalPluginDirs(join(dirname(pluginsDir), 'plugins.json'), home)) {
    pushPluginCandidate(ext.name, ext.dir);
  }

  for (const { name, dir } of pluginCandidates) {
    let dirRealPath = dir;
    try {
      dirRealPath = realpathSync(dir);
    } catch {
      // 保留原路径
    }
    let manifestName = name;
    let disabled = disabledIds.has(name);
    const manifestPath = join(dir, 'plugin.json');
    if (existsSync(manifestPath)) {
      try {
        const manifest = parseJsoncSafe(readFileSync(manifestPath, 'utf8')) as { name?: string; disabled?: boolean };
        if (typeof manifest.name === 'string' && manifest.name.trim()) manifestName = manifest.name.trim();
        if (manifest.disabled === true) disabled = true;
      } catch {
        // 忽略解析异常
      }
    }
    if (disabled || disabledIds.has(manifestName)) continue;
    installedPluginsCount++;

    // 统计已启用插件自带的 skills/、agents/ 与新版官方 Theme Plugins（themes/*.json）
    pluginSkills.push(...scanSkillsDir(join(dir, 'skills'), 'global', manifestName));
    const agentScan = scanPluginAgentsDir(join(dir, 'agents'));
    if (agentScan.names.length > 0) {
      rawPluginAgents.push({ pluginName: manifestName, names: agentScan.names, totalBytes: agentScan.totalBytes });
    }
    const themeFilesCount = countPluginThemeFiles(dir);
    if (themeFilesCount > 0) {
      themePluginCount++;
    }

    if (manifestName === 'agy-prism-suite' || dirRealPath === selfRealPath) continue;

    if (themeFilesCount > 0) {
      conflicts.push({
        pluginName: name,
        severity: 'info',
        category: 'theme_overlap',
        summary: pickLocaleText(
          options?.locale,
          `该插件包含 ${themeFilesCount} 套官方主题配置（themes/*.json）：Prism 在检测到宿主主题覆盖层或官方壁纸时会自动礼让，亦可在外观设置切至「跟随宿主」`,
          `This plugin ships ${themeFilesCount} official theme preset(s) (themes/*.json): Prism yields automatically when host theme overlays or wallpapers are active, or switch appearance to Follow Host.`
        )
      });
    }

    let matchedKnown = false;
    for (const rule of KNOWN_OVERLAP_PATTERNS) {
      if (rule.match.test(name) || rule.match.test(manifestName)) {
        conflicts.push({
          pluginName: name,
          severity: rule.severity,
          category: rule.category,
          summary: pickLocaleText(options?.locale, rule.summaryZh, rule.summaryEn)
        });
        matchedKnown = true;
        break;
      }
    }

    // 若非已知名称，轻量检查其 mcp_config.json 是否引用同名 agy-fast 桥接或工具声明
    if (!matchedKnown) {
      const mcpPath = join(dir, 'mcp_config.json');
      if (existsSync(mcpPath)) {
        try {
          const txt = readFileSync(mcpPath, 'utf8');
          if (
            /(?:agy-fast|fast-bridge)/i.test(txt) ||
            (txt.includes('batch_search') && txt.includes('apply_edits'))
          ) {
            conflicts.push({
              pluginName: name,
              severity: 'info',
              category: 'mcp_overlap',
              summary: pickLocaleText(
                options?.locale,
                '该插件包含与 agy-fast 相似的工具服务配置，留意工具列表重复开销',
                'This plugin declares tools similar to agy-fast; watch for duplicate tool-list overhead.'
              )
            });
          }
        } catch {
          // 忽略解析异常
        }
      }
      // 兼容 Agent Plugins 1.1.0（hooks/hooks.json）与根目录 hooks.json，识别潜在生命周期钩子重叠
      const peerHookEvents = detectPeerHookOverlap(dir);
      if (peerHookEvents.length > 0) {
        conflicts.push({
          pluginName: name,
          severity: 'info',
          category: 'hook_overlap',
          summary: pickLocaleText(
            options?.locale,
            `该插件声明了同事件钩子（${peerHookEvents.join(' / ')}，兼容 hooks/hooks.json）：如遇会话启动或自动命名重复触发，请检查对应开关`,
            `This plugin registers overlapping hooks (${peerHookEvents.join(' / ')}, including hooks/hooks.json); check toggles if session start or auto-title triggers twice.`
          )
        });
      }
    }
  }

  // 补扫 CLI 1.6+ 独立主题目录 ~/.gemini/antigravity-cli/themes/*.json
  const resolvedCliDir = options?.cliDir ? expandHomePrefix(options.cliDir, home) : join(home, '.gemini', 'antigravity-cli');
  const cliStandaloneThemes = countThemeFilesInDir(join(resolvedCliDir, 'themes'));
  if (cliStandaloneThemes > 0) {
    themePluginCount += cliStandaloneThemes;
    conflicts.push({
      pluginName: 'antigravity-cli/themes',
      severity: 'info',
      category: 'theme_overlap',
      summary: pickLocaleText(
        options?.locale,
        `检测到 ${cliStandaloneThemes} 套 Antigravity CLI 独立主题（~/.gemini/antigravity-cli/themes/*.json）：Prism 在宿主启用官方主题或壁纸时会自动礼让`,
        `Found ${cliStandaloneThemes} standalone Antigravity CLI theme(s) (~/.gemini/antigravity-cli/themes/*.json): Prism yields automatically when host themes or wallpapers are active.`
      )
    });
  }

  // 遵循 Antigravity 发现优先级：全局 ~/.gemini/config/skills（含 skills.json 外部清单）同名覆盖 ~/.agents/skills
  const primaryGlobalSkills = scanSkillsDir(globalSkillsDir, 'global');
  const globalManifestScan = scanSkillsFromManifest(join(dirname(globalSkillsDir), 'skills.json'), 'global', home);
  const seenGlobalNames = new Set(primaryGlobalSkills.map((s) => s.baseName.toLowerCase()));
  const manifestGlobalSkills = globalManifestScan.items.filter((s) => {
    const key = s.baseName.toLowerCase();
    if (seenGlobalNames.has(key)) return false;
    seenGlobalNames.add(key);
    return true;
  });
  const secondaryAgentsSkills = scanSkillsDir(agentsSkillsDir, 'global').filter(
    (s) => !seenGlobalNames.has(s.baseName.toLowerCase())
  );
  const workspaceDirSkills = workspaceDir ? scanSkillsDir(join(workspaceDir, '.agents', 'skills'), 'workspace') : [];
  const workspaceManifestScan = workspaceDir
    ? scanSkillsFromManifest(join(workspaceDir, '.agents', 'skills.json'), 'workspace', home, workspaceDir)
    : { items: [], excludes: [] };
  const seenWorkspaceNames = new Set(workspaceDirSkills.map((s) => s.baseName.toLowerCase()));
  const workspaceManifestSkills = workspaceManifestScan.items.filter((s) => {
    const key = s.baseName.toLowerCase();
    if (seenWorkspaceNames.has(key)) return false;
    seenWorkspaceNames.add(key);
    return true;
  });
  const skills = [
    ...primaryGlobalSkills,
    ...manifestGlobalSkills,
    ...secondaryAgentsSkills,
    ...pluginSkills,
    ...workspaceDirSkills,
    ...workspaceManifestSkills
  ].sort((a, b) => b.bytes - a.bytes);

  const totalBytes = skills.reduce((acc, s) => acc + s.bytes, 0);
  const skillFootprint: SkillFootprintSummary = {
    totalSkills: skills.length,
    totalBytes,
    estTokens: Math.round(totalBytes / 4),
    topSkills: skills.slice(0, 8).map((s) => ({
      name: s.name,
      bytes: s.bytes,
      estTokens: Math.round(s.bytes / 4),
      scope: s.scope
    }))
  };

  const invocationCounts = rawPluginAgents.length > 0
    ? collectRecentSubagentInvocations(desktopBrainRoot, nowMs)
    : new Map<string, number>();

  const pluginAgentItems: PluginAgentFootprintItem[] = rawPluginAgents
    .map((item) => {
      let invocationsRecent = 0;
      for (const aName of item.names) {
        invocationsRecent += invocationCounts.get(aName.toLowerCase()) ?? 0;
      }
      return {
        pluginName: item.pluginName,
        agentCount: item.names.length,
        agentNames: item.names,
        totalBytes: item.totalBytes,
        estTokens: Math.round(item.totalBytes / 4),
        invocationsRecent,
        idle: item.names.length > 0 && invocationsRecent === 0
      };
    })
    .sort((a, b) => Number(b.idle) - Number(a.idle) || b.totalBytes - a.totalBytes);

  const totalAgentBytes = pluginAgentItems.reduce((acc, it) => acc + it.totalBytes, 0);
  const idleItems = pluginAgentItems.filter((it) => it.idle);
  const agentFootprint: PluginAgentFootprintSummary = {
    lookbackDays: AGENT_USAGE_LOOKBACK_DAYS,
    totalAgents: pluginAgentItems.reduce((acc, it) => acc + it.agentCount, 0),
    totalBytes: totalAgentBytes,
    estTokens: Math.round(totalAgentBytes / 4),
    idlePluginCount: idleItems.length,
    idleAgentCount: idleItems.reduce((acc, it) => acc + it.agentCount, 0),
    idleEstTokens: idleItems.reduce((acc, it) => acc + it.estTokens, 0),
    plugins: pluginAgentItems
  };

  const expandedAppDataDir = options?.appDataDir ? expandHomePrefix(options.appDataDir, home) : undefined;
  const expandedCliDir = options?.cliDir ? expandHomePrefix(options.cliDir, home) : undefined;
  const logAudit = scanLanguageServerLogTail(options?.languageServerLogPath);
  const customAgentRisk = scanCustomAgentRisk({
    workspaceDir,
    homeDir: home,
    logAudit,
    locale: options?.locale
  });
  const sidecarHealth = readSidecarHealthSummary({
    dataDir: options?.dataDir,
    logAudit,
    nowMs
  });

  return {
    scannedAtMs: nowMs,
    installedPluginsCount,
    themePluginCount,
    conflicts,
    skillFootprint,
    agentFootprint,
    customAgentRisk,
    sidecarHealth,
    platformEnv: diagnosePlatformRuntime({ appDataDir: expandedAppDataDir, cliDir: expandedCliDir, locale: options?.locale })
  };
}
