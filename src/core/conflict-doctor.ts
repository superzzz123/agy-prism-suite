// 多插件冲突与基线 Skills 上下文开销诊断引擎（纯只读本地扫描）

import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, extname, join } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { readFileTailUtf8 } from '../shared/security-utils.js';
import type {
  ConflictDoctorReport,
  PluginAgentFootprintItem,
  PluginAgentFootprintSummary,
  PluginConflictItem,
  SkillFootprintSummary
} from '../shared/types.js';
import {
  readSidecarHealthSummary,
  scanCustomAgentRisk,
  scanLanguageServerLogTail
} from './burn-audit.js';
import { readCliStatusLineState } from './cli-wiring.js';
import { diagnosePlatformRuntime } from './platform-env.js';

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

function scanSkillsDir(
  dir: string,
  scope: 'global' | 'workspace',
  namePrefix = ''
): Array<{ name: string; bytes: number; scope: 'global' | 'workspace' }> {
  if (!dir || !existsSync(dir)) return [];
  const out: Array<{ name: string; bytes: number; scope: 'global' | 'workspace' }> = [];
  try {
    for (const entry of readdirSync(dir)) {
      const skillMd = join(dir, entry, 'SKILL.md');
      if (!existsSync(skillMd)) continue;
      try {
        const lst = lstatSync(skillMd);
        if (lst.isSymbolicLink() || !lst.isFile()) continue;
        out.push({ name: namePrefix ? `${namePrefix}/${entry}` : entry, bytes: lst.size, scope });
      } catch {
        // 忽略不可读文件
      }
    }
  } catch {
    // 忽略目录异常
  }
  return out;
}

function readPreToolGuardHookEnabled(pluginRoot: string): boolean {
  try {
    const hooksPath = join(pluginRoot, 'hooks.json');
    if (!existsSync(hooksPath)) return false;
    const cfg = JSON.parse(readFileSync(hooksPath, 'utf8')) as Record<string, { enabled?: boolean }>;
    return cfg['prism-pre-tool-guard']?.enabled === true;
  } catch {
    return false;
  }
}

export interface ConflictDoctorOptions {
  pluginsDir?: string;
  configPath?: string;
  globalSkillsDir?: string;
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

/** 读取宿主 config.json 中已禁用的插件集合，避免禁用后仍保留目录的插件持续误报冲突。 */
function readDisabledPluginIds(pluginsDir: string, explicitConfigPath?: string): Set<string> {
  const disabled = new Set<string>();
  const configPath = explicitConfigPath || join(dirname(pluginsDir), 'config.json');
  if (!configPath || !existsSync(configPath)) return disabled;
  try {
    const raw = JSON.parse(readFileSync(configPath, 'utf8')) as {
      plugins?: Record<string, { enabled?: unknown }>;
      disabledPlugins?: unknown;
    };
    if (raw.plugins && typeof raw.plugins === 'object') {
      for (const [id, meta] of Object.entries(raw.plugins)) {
        if (meta && typeof meta === 'object' && meta.enabled === false) {
          disabled.add(id.trim());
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
  return disabled;
}

/**
 * 扫描已装插件潜在冲突、Skills 基线字节开销（含已启用插件内置 Skills）及 CLI StatusLine 接线状态
 */
export function runConflictDoctor(
  pluginRoot: string,
  options?: ConflictDoctorOptions
): ConflictDoctorReport {
  const home = options?.homeDir || homedir();
  const nowMs = options?.nowMs ?? Date.now();
  const pluginsDir = options?.pluginsDir || join(home, '.gemini', 'config', 'plugins');
  const globalSkillsDir = options?.globalSkillsDir || join(home, '.gemini', 'config', 'skills');
  const desktopBrainRoot = options?.desktopBrainRoot || join(home, '.gemini', 'antigravity', 'brain');
  let selfRealPath = '';
  try {
    selfRealPath = realpathSync(pluginRoot);
  } catch {
    selfRealPath = pluginRoot;
  }

  const conflicts: PluginConflictItem[] = [];
  const pluginSkills: Array<{ name: string; bytes: number; scope: 'global' | 'workspace' }> = [];
  const rawPluginAgents: Array<{ pluginName: string; names: string[]; totalBytes: number }> = [];
  const disabledIds = readDisabledPluginIds(pluginsDir, options?.configPath);
  let installedPluginsCount = 0;

  if (existsSync(pluginsDir)) {
    try {
      const entries = readdirSync(pluginsDir);
      for (const name of entries) {
        if (name.startsWith('.')) continue;
        const dir = join(pluginsDir, name);
        try {
          if (!statSync(dir).isDirectory()) continue;
        } catch {
          continue;
        }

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
            const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { name?: string; disabled?: boolean };
            if (typeof manifest.name === 'string' && manifest.name.trim()) manifestName = manifest.name.trim();
            if (manifest.disabled === true) disabled = true;
          } catch {
            // 忽略解析异常
          }
        }
        if (disabled || disabledIds.has(manifestName)) continue;
        installedPluginsCount++;

        // 统计已启用插件自带的 skills/ 与 agents/ 占用，避免漏算上下文基线
        pluginSkills.push(...scanSkillsDir(join(dir, 'skills'), 'global', manifestName));
        const agentScan = scanPluginAgentsDir(join(dir, 'agents'));
        if (agentScan.names.length > 0) {
          rawPluginAgents.push({ pluginName: manifestName, names: agentScan.names, totalBytes: agentScan.totalBytes });
        }

        if (manifestName === 'agy-prism-suite' || dirRealPath === selfRealPath) continue;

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
        }
      }
    } catch {
      // 忽略目录不可读
    }
  }

  const skills = [
    ...scanSkillsDir(globalSkillsDir, 'global'),
    ...pluginSkills,
    ...(options?.workspaceDir ? scanSkillsDir(join(options.workspaceDir, '.agents', 'skills'), 'workspace') : [])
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

  const logAudit = scanLanguageServerLogTail(options?.languageServerLogPath);
  const customAgentRisk = scanCustomAgentRisk({
    workspaceDir: options?.workspaceDir,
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
    conflicts,
    skillFootprint,
    agentFootprint,
    customAgentRisk,
    sidecarHealth,
    cliHudState: readCliStatusLineState(pluginRoot, { cliDir: options?.cliDir }),
    platformEnv: diagnosePlatformRuntime({ appDataDir: options?.appDataDir, cliDir: options?.cliDir, locale: options?.locale }),
    preToolGuardHookEnabled: readPreToolGuardHookEnabled(pluginRoot)
  };
}
