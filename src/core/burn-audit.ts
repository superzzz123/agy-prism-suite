/**
 * 本地只读额度消耗体检引擎（Burn Audit）：
 * 1. 4x 自定义 Agent / ACP 风险核验（工作区/家目录 .agents 扫描 + language_server.log 只读尾部核查）
 * 2. 上下文水位分桶归因（0-50K / 50-100K / 100-200K / 200-350K / 350K+）、零压缩检测与 Step-1 基底中位数
 * 3. 全局来源四分拆（主对话 / Swarm Worker / Subagent / 后台 CLI）、思考档位分布与 Top 消耗会话榜
 * 4. 真假重试故障对照（上游 503/429/API 瞬断 vs 本地编辑工具错误 vs 0-Token Sidecar 重启）
 * @author wangrong
 */

import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { readFileTailUtf8, redactSecrets, stripSystemNoise } from '../shared/security-utils.js';
import type {
  BurnAuditBucketItem,
  BurnAuditEffortItem,
  BurnAuditRecommendation,
  BurnAuditReport,
  BurnAuditSourceItem,
  BurnAuditTopSessionItem,
  CustomAgentRiskReport,
  SidecarHealthSummary,
  UsageTimeRange
} from '../shared/types.js';

export interface BurnAuditOptions {
  range?: UsageTimeRange;
  workspaceDir?: string;
  homeDir?: string;
  desktopBrainRoot?: string;
  cliBrainRoot?: string;
  languageServerLogPath?: string;
  dataDir?: string;
  locale?: string;
  nowMs?: number;
  maxSessionsPerRoot?: number;
  /** 可选外部标题映射（如 conversation_summaries.db） */
  titleByCid?: ReadonlyMap<string, { title?: string; parentConversationId?: string }>;
}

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
const TRANSCRIPT_MAX_BYTES = 4 * 1024 * 1024;
const MAX_SESSIONS_DEFAULT = 260;

// 严格边界匹配，避免把时间戳或进程 PID 误计为 HTTP 503/429，且绝不触碰任何合规禁用模式
const RX_LOG_503 = /(?:status[=: ]+503|HTTP\/[\d.]+ 503|code[=: ]+503|\b503 Service|ServiceUnavailable)/i;
const RX_LOG_429 = /(?:status[=: ]+429|HTTP\/[\d.]+ 429|code[=: ]+429|\b429 Too Many|RESOURCE_EXHAUSTED)/i;
const RX_LOG_CUSTOM_AGENT = /(?:--agent\b|custom[_-]?agent)/i;
const RX_LOG_ACP = /\bacp\b|agent.?client.?protocol/i;
const RX_LOG_SIDECAR_RETRY = /Retrying sidecar\s+agy-prism-suite\/prism-ui/i;
const RX_LOG_NOISE_SKIP = /(?:Clearcut dropped|csrf_interceptor|Monitor\s+sir_flash_lite|Monitor\s+agy_tool_safety)/i;

const RX_API_ERR = /(?:API error \(attempt \d+\)|stream reading error|unexpected EOF|no summary returned from GenerateContent|RESOURCE_EXHAUSTED|\b429 Too Many|\b503 Service|ServiceUnavailable|ETIMEDOUT|ECONNRESET)/i;
const RX_TOOL_EDIT_ERR = /(?:Partial edit applied|Atomic edit aborted|file does not exist|target text not found|ENOENT)/i;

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

  // 启动超过 1 次的部分视为重启（首次启动不算重启）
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

function resolveRangeCutoffMs(range: UsageTimeRange, nowMs: number): number {
  if (range === 'today') {
    const d = new Date(nowMs);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  if (range === '7d') return nowMs - 7 * 86_400_000;
  if (range === '30d') return nowMs - 30 * 86_400_000;
  return 0;
}

function classifyEffortTier(modelName: string): BurnAuditEffortItem['id'] {
  const lower = (modelName || '').toLowerCase();
  if (!lower) return 'other';
  if (/(?:^|[-_\s(])(?:xhigh|extra[-_\s]?high|max)(?:$|[-_\s)])/i.test(lower)) return 'xhigh';
  if (/(?:^|[-_\s(])high(?:$|[-_\s)])/i.test(lower)) return 'high';
  if (/(?:^|[-_\s(])medium(?:$|[-_\s)])/i.test(lower)) return 'medium';
  if (/(?:^|[-_\s(])(?:low|flash|lite|mini)(?:$|[-_\s)])/i.test(lower)) return 'low';
  return 'other';
}

function classifyContextBucket(stepCtxTokens: number): BurnAuditBucketItem['id'] {
  if (stepCtxTokens < 50_000) return '0-50k';
  if (stepCtxTokens < 100_000) return '50-100k';
  if (stepCtxTokens < 200_000) return '100-200k';
  if (stepCtxTokens < 350_000) return '200-350k';
  return '350k+';
}

function computeMedianInt(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? Math.round(sorted[mid]) : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function pct1(part: number, total: number): number {
  if (total <= 0) return 0;
  return Number(((part / total) * 100).toFixed(1));
}

function classifyDesktopSessionRole(
  firstContent: string,
  firstSource: string,
  hasParentInDb: boolean
): { bucket: BurnAuditSourceItem['id']; role: BurnAuditTopSessionItem['role'] } {
  const head = firstContent.slice(0, 600);
  const headLower = head.toLowerCase();
  if (
    headLower.includes('[swarm]') ||
    (headLower.includes('new board message') && headLower.includes('<system_message>'))
  ) {
    return { bucket: 'swarm_worker', role: 'swarm' };
  }
  if (hasParentInDb || (firstSource === 'SYSTEM' && head.includes('<SYSTEM_MESSAGE>'))) {
    return { bucket: 'subagent', role: 'subagent' };
  }
  if (headLower.includes('multicall schedule') || headLower.includes('cron_tz=') || head.includes('每日分域复盘')) {
    return { bucket: 'background_cli', role: 'cron' };
  }
  return { bucket: 'main_chat', role: 'main' };
}

function cleanPreviewTitle(raw: string): string {
  const cleaned = redactSecrets(stripSystemNoise(raw)).replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, 56);
}

function listRecentTranscriptFiles(
  brainRoot: string,
  cutoffMs: number,
  maxSessions: number
): Array<{ cid: string; transcriptPath: string; mtimeMs: number }> {
  if (!brainRoot || !existsSync(brainRoot)) return [];
  const found: Array<{ cid: string; transcriptPath: string; mtimeMs: number }> = [];
  try {
    for (const entry of readdirSync(brainRoot)) {
      if (entry.startsWith('.') || entry === 'tempmediaStorage') continue;
      const tp = join(brainRoot, entry, '.system_generated', 'logs', 'transcript.jsonl');
      try {
        const lst = lstatSync(tp);
        if (lst.isSymbolicLink() || !lst.isFile() || lst.size <= 0) continue;
        if (cutoffMs > 0 && lst.mtimeMs < cutoffMs) continue;
        found.push({ cid: entry, transcriptPath: tp, mtimeMs: lst.mtimeMs });
      } catch {
        // 忽略不存在或无权访问的目录
      }
    }
  } catch {
    return [];
  }
  found.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return found.slice(0, maxSessions);
}

/**
 * 扫描近 N 天桌面端与 CLI 会话转录及本机日志，输出结构化额度消耗体检报告。
 */
export function runBurnAudit(options?: BurnAuditOptions): BurnAuditReport {
  const range: UsageTimeRange = options?.range ?? '30d';
  const nowMs = options?.nowMs ?? Date.now();
  const cutoffMs = resolveRangeCutoffMs(range, nowMs);
  const home = options?.homeDir || homedir();
  const desktopRoot = options?.desktopBrainRoot || join(home, '.gemini', 'antigravity', 'brain');
  const cliRoot = options?.cliBrainRoot || join(home, '.gemini', 'antigravity-cli', 'brain');
  const maxSessions = Math.max(20, Math.min(500, options?.maxSessionsPerRoot ?? MAX_SESSIONS_DEFAULT));
  const locale = options?.locale;

  const logAudit = scanLanguageServerLogTail(options?.languageServerLogPath);
  const customAgentRisk = scanCustomAgentRisk({
    workspaceDir: options?.workspaceDir,
    homeDir: home,
    logAudit,
    locale
  });
  const sidecarHealth = readSidecarHealthSummary({
    dataDir: options?.dataDir,
    logAudit,
    nowMs
  });

  const bucketAcc: Record<BurnAuditBucketItem['id'], { steps: number; tokens: number }> = {
    '0-50k': { steps: 0, tokens: 0 },
    '50-100k': { steps: 0, tokens: 0 },
    '100-200k': { steps: 0, tokens: 0 },
    '200-350k': { steps: 0, tokens: 0 },
    '350k+': { steps: 0, tokens: 0 }
  };

  const sourceAcc: Record<BurnAuditSourceItem['id'], { sessions: number; steps: number; tokens: number }> = {
    main_chat: { sessions: 0, steps: 0, tokens: 0 },
    swarm_worker: { sessions: 0, steps: 0, tokens: 0 },
    subagent: { sessions: 0, steps: 0, tokens: 0 },
    background_cli: { sessions: 0, steps: 0, tokens: 0 }
  };

  const effortAcc: Record<BurnAuditEffortItem['id'], { steps: number; tokens: number }> = {
    xhigh: { steps: 0, tokens: 0 },
    high: { steps: 0, tokens: 0 },
    medium: { steps: 0, tokens: 0 },
    low: { steps: 0, tokens: 0 },
    other: { steps: 0, tokens: 0 }
  };

  let totalSteps = 0;
  let totalNewInputTokens = 0;
  let totalCacheReadTokens = 0;
  let totalOutputTokens = 0;
  let compactionCount = 0;
  let apiNetworkErrors = 0;
  let toolEditErrors = 0;

  const desktopStep1Baselines: number[] = [];
  const cliStep1Baselines: number[] = [];
  const topSessionRows: BurnAuditTopSessionItem[] = [];

  const scanRoot = (root: string, isCli: boolean): number => {
    const files = listRecentTranscriptFiles(root, cutoffMs, maxSessions);
    let scannedCount = 0;

    for (const file of files) {
      const readRes = readFileTailUtf8(file.transcriptPath, TRANSCRIPT_MAX_BYTES);
      if (!readRes || !readRes.content) continue;
      const lines = readRes.content.split('\n');

      let firstContent = '';
      let firstSource = '';
      let firstUserPreview = '';
      let sSteps = 0;
      let sNewIn = 0;
      let sCache = 0;
      let sPeak = 0;
      let sTools = 0;
      let sCompactions = 0;
      let gotFirstStep = false;
      const modelSteps = new Map<string, number>();
      const stepEntries: Array<{ stepCtx: number; model: string }> = [];

      for (const rawLine of lines) {
        if (!rawLine || !rawLine.trim()) continue;
        let rec: Record<string, unknown>;
        try {
          rec = JSON.parse(rawLine) as Record<string, unknown>;
        } catch {
          continue;
        }
        const type = String(rec.type ?? '');
        const src = String(rec.source ?? '');
        const content = typeof rec.content === 'string' ? rec.content : '';

        if (!firstContent && content) {
          firstContent = content;
          firstSource = src;
        }
        if (!firstUserPreview && (type.includes('USER_INPUT') || src === 'USER_EXPLICIT') && content) {
          firstUserPreview = cleanPreviewTitle(content);
        }

        // 时间范围过滤：有 created_at 的按步骤时间戳精确过滤
        if (cutoffMs > 0 && typeof rec.created_at === 'string') {
          const ts = Date.parse(rec.created_at);
          if (Number.isFinite(ts) && ts < cutoffMs) continue;
        }

        // 仅统计当前时间窗口内的真实上下文压缩检查点，排除浏览器子代理的 Browser Session Checkpoint
        if (type.includes('CHECKPOINT') && !content.startsWith('# Browser Session Checkpoint')) {
          sCompactions++;
        }

        if (Array.isArray(rec.tool_calls)) {
          sTools += rec.tool_calls.length;
        }

        // 错误归类：区分真实上游 API 瞬断与本地编辑/文件工具失败
        const errText =
          typeof rec.error === 'string'
            ? rec.error
            : type === 'ERROR_MESSAGE' || rec.status === 'ERROR'
              ? content
              : '';
        if (errText) {
          if (RX_API_ERR.test(errText)) apiNetworkErrors++;
          else if (RX_TOOL_EDIT_ERR.test(errText)) toolEditErrors++;
        } else if (content && (type.includes('RESULT') || type === 'GENERIC')) {
          if (RX_TOOL_EDIT_ERR.test(content.slice(0, 600))) toolEditErrors++;
        }

        const inp = typeof rec.input_tokens === 'number' && Number.isFinite(rec.input_tokens) ? Math.max(0, rec.input_tokens) : 0;
        const cache = typeof rec.cache_read_tokens === 'number' && Number.isFinite(rec.cache_read_tokens) ? Math.max(0, rec.cache_read_tokens) : 0;
        const out = typeof rec.output_tokens === 'number' && Number.isFinite(rec.output_tokens) ? Math.max(0, rec.output_tokens) : 0;
        const stepCtx = inp + cache;
        if (stepCtx <= 0 && out <= 0) continue;

        const modelName = typeof rec.model === 'string' ? rec.model.trim() : '';
        sSteps++;
        sNewIn += inp;
        sCache += cache;
        totalSteps++;
        totalNewInputTokens += inp;
        totalCacheReadTokens += cache;
        totalOutputTokens += out;

        if (stepCtx > sPeak) sPeak = stepCtx;
        if (!gotFirstStep && stepCtx > 0) {
          gotFirstStep = true;
          if (!readRes.truncated) {
            if (isCli) cliStep1Baselines.push(stepCtx);
            else desktopStep1Baselines.push(stepCtx);
          }
        }
        if (modelName) {
          modelSteps.set(modelName, (modelSteps.get(modelName) ?? 0) + 1);
        }
        if (stepCtx > 0) {
          stepEntries.push({ stepCtx, model: modelName });
        }
      }

      if (sSteps === 0) continue;
      scannedCount++;
      compactionCount += sCompactions;

      const sTotalIn = sNewIn + sCache;
      const summaryMeta = options?.titleByCid?.get(file.cid);
      const roleInfo = isCli
        ? { bucket: 'background_cli' as const, role: 'cli' as const }
        : classifyDesktopSessionRole(firstContent, firstSource, Boolean(summaryMeta?.parentConversationId));

      sourceAcc[roleInfo.bucket].sessions++;
      sourceAcc[roleInfo.bucket].steps += sSteps;
      sourceAcc[roleInfo.bucket].tokens += sTotalIn;

      for (const st of stepEntries) {
        const bKey = classifyContextBucket(st.stepCtx);
        bucketAcc[bKey].steps++;
        bucketAcc[bKey].tokens += st.stepCtx;

        const eKey = classifyEffortTier(st.model);
        effortAcc[eKey].steps++;
        effortAcc[eKey].tokens += st.stepCtx;
      }

      let primaryModel = 'Unknown';
      let bestModelCount = 0;
      for (const [m, cnt] of modelSteps.entries()) {
        if (cnt > bestModelCount) {
          bestModelCount = cnt;
          primaryModel = m;
        }
      }

      const resolvedTitle =
        (summaryMeta?.title && cleanPreviewTitle(summaryMeta.title)) ||
        firstUserPreview ||
        (roleInfo.role === 'swarm'
          ? pickLocaleText(locale, `Swarm Worker (${file.cid.slice(0, 8)})`, `Swarm Worker (${file.cid.slice(0, 8)})`)
          : file.cid.slice(0, 12));

      topSessionRows.push({
        conversationId: file.cid,
        title: resolvedTitle,
        role: roleInfo.role,
        modelName: primaryModel,
        totalInputTokens: sTotalIn,
        cacheReadTokens: sCache,
        peakContextTokens: sPeak,
        steps: sSteps,
        toolCalls: sTools,
        lastModifiedMs: file.mtimeMs
      });
    }
    return scannedCount;
  };

  const scannedDesktopSessions = scanRoot(desktopRoot, false);
  const scannedCliSessions = scanRoot(cliRoot, true);

  const totalInputTokens = totalNewInputTokens + totalCacheReadTokens;
  const cacheReadRatioPercent = pct1(totalCacheReadTokens, totalInputTokens);

  const bucketDefs: Array<{ id: BurnAuditBucketItem['id']; label: string }> = [
    { id: '0-50k', label: '0–50K' },
    { id: '50-100k', label: '50–100K' },
    { id: '100-200k', label: '100–200K' },
    { id: '200-350k', label: '200–350K' },
    { id: '350k+', label: '350K+' }
  ];
  const contextBuckets: BurnAuditBucketItem[] = bucketDefs.map((b) => ({
    id: b.id,
    label: b.label,
    steps: bucketAcc[b.id].steps,
    stepSharePercent: pct1(bucketAcc[b.id].steps, totalSteps),
    totalInputTokens: bucketAcc[b.id].tokens,
    tokenSharePercent: pct1(bucketAcc[b.id].tokens, totalInputTokens)
  }));

  const over200kTokens = bucketAcc['200-350k'].tokens + bucketAcc['350k+'].tokens;
  const over200kTokenSharePercent = pct1(over200kTokens, totalInputTokens);

  const sourceDefs: Array<{ id: BurnAuditSourceItem['id']; zh: string; en: string }> = [
    { id: 'main_chat', zh: '主对话', en: 'Main Chats' },
    { id: 'swarm_worker', zh: 'Swarm 并发', en: 'Swarm Workers' },
    { id: 'subagent', zh: '子代理', en: 'Subagents' },
    { id: 'background_cli', zh: '后台 CLI / 定时', en: 'Background CLI / Cron' }
  ];
  const sourceBreakdown: BurnAuditSourceItem[] = sourceDefs.map((s) => ({
    id: s.id,
    label: pickLocaleText(locale, s.zh, s.en),
    sessions: sourceAcc[s.id].sessions,
    steps: sourceAcc[s.id].steps,
    totalInputTokens: sourceAcc[s.id].tokens,
    sharePercent: pct1(sourceAcc[s.id].tokens, totalInputTokens)
  }));

  const effortDefs: Array<{ id: BurnAuditEffortItem['id']; zh: string; en: string }> = [
    { id: 'xhigh', zh: 'XHigh / Max', en: 'XHigh / Max' },
    { id: 'high', zh: 'High', en: 'High' },
    { id: 'medium', zh: 'Medium', en: 'Medium' },
    { id: 'low', zh: 'Low / Flash', en: 'Low / Flash' },
    { id: 'other', zh: '其他', en: 'Other' }
  ];
  const effortBreakdown: BurnAuditEffortItem[] = effortDefs
    .map((e) => ({
      id: e.id,
      label: pickLocaleText(locale, e.zh, e.en),
      steps: effortAcc[e.id].steps,
      totalInputTokens: effortAcc[e.id].tokens,
      sharePercent: pct1(effortAcc[e.id].tokens, totalInputTokens)
    }))
    .filter((e) => e.steps > 0 || e.id === 'xhigh' || e.id === 'high' || e.id === 'low');

  const xhighShare = pct1(effortAcc.xhigh.tokens, totalInputTokens);
  const swarmShare = pct1(sourceAcc.swarm_worker.tokens, totalInputTokens);
  const step1BaselineMedianTokens = computeMedianInt(desktopStep1Baselines);
  const cliStep1BaselineMedianTokens = computeMedianInt(cliStep1Baselines);

  topSessionRows.sort((a, b) => b.totalInputTokens - a.totalInputTokens);
  const topSessions = topSessionRows.slice(0, 8);

  let primaryDriver: BurnAuditReport['primaryDriver'] = 'healthy';
  if (customAgentRisk.status === 'warn') primaryDriver = 'custom_agent_4x';
  else if (over200kTokenSharePercent >= 50) primaryDriver = 'long_loop_cache';
  else if (swarmShare >= 25) primaryDriver = 'swarm_amplified';
  else if (xhighShare >= 75) primaryDriver = 'high_effort';

  const recommendations: BurnAuditRecommendation[] = [];
  if (customAgentRisk.status === 'warn') {
    recommendations.push({
      id: 'custom_agent_4x',
      severity: 'high',
      title: pickLocaleText(locale, '核查自定义 Agent / ACP 入口（防 4x 计费）', 'Check Custom Agent / ACP Entry (4x Quota Risk)'),
      detail: customAgentRisk.summary
    });
  }
  if (over200kTokenSharePercent >= 45 || (compactionCount === 0 && over200kTokenSharePercent >= 25)) {
    recommendations.push({
      id: 'long_loop_200k',
      severity: 'high',
      title: pickLocaleText(
        locale,
        `超过 200K 上下文的步骤吃掉了 ${over200kTokenSharePercent}% 输入量（期间压缩 ${compactionCount} 次）`,
        `Steps over 200K context consumed ${over200kTokenSharePercent}% of input (${compactionCount} compactions)`
      ),
      detail: pickLocaleText(
        locale,
        '建议保持双轨 150K/200K 红线开启，每完成一个阶段果断执行 /compact 或用 Smart Handoff 切新对话。',
        'Keep the 150K/200K token budget guardrail enabled; run /compact or Smart Handoff after each milestone.'
      )
    });
  }
  if (xhighShare >= 70 && totalSteps >= 20) {
    recommendations.push({
      id: 'effort_tiering',
      severity: 'medium',
      title: pickLocaleText(
        locale,
        `XHigh / Max 顶配档位占总输入 ${xhighShare}%`,
        `XHigh / Max tier accounts for ${xhighShare}% of input tokens`
      ),
      detail: pickLocaleText(
        locale,
        '常规翻译、小改与代码浏览切至 Medium/High，仅复杂架构与疑难排障用 XHigh，可显著拉长额度续航。',
        'Switch routine edits/translations to Medium/High and reserve XHigh for complex architecture or debugging.'
      )
    });
  }
  if (swarmShare >= 20) {
    recommendations.push({
      id: 'swarm_budget',
      severity: 'medium',
      title: pickLocaleText(
        locale,
        `Swarm 多 Worker 并发占总输入 ${swarmShare}%（${sourceAcc.swarm_worker.sessions} 个 Worker）`,
        `Swarm workers consumed ${swarmShare}% of input (${sourceAcc.swarm_worker.sessions} workers)`
      ),
      detail: pickLocaleText(
        locale,
        '拆分小粒度任务并限制单个 Worker 步数，避免每个并发 Worker 各自背负 300K–500K 缓存重读。',
        'Scope Swarm worker tasks tightly so each worker avoids repeating 300K–500K cache reads.'
      )
    });
  }
  if (step1BaselineMedianTokens >= 22_000) {
    recommendations.push({
      id: 'baseline_trim',
      severity: 'info',
      title: pickLocaleText(
        locale,
        `新对话第 1 步中位基底上下文已达 ${(step1BaselineMedianTokens / 1000).toFixed(1)}K`,
        `Median Step-1 baseline context reached ${(step1BaselineMedianTokens / 1000).toFixed(1)}K`
      ),
      detail: pickLocaleText(
        locale,
        '可前往「运行诊断 → 插件冲突与基线」检查已启用但长期零使用的插件与子代理定义，压低每步固定开销。',
        'Check Diagnostics → Plugin Conflicts & Baseline to disable unused plugins/subagents inflating every turn.'
      )
    });
  }
  if (recommendations.length === 0) {
    recommendations.push({
      id: 'healthy',
      severity: 'info',
      title: pickLocaleText(locale, '当前消耗结构健康，未发现 4x 或严重长循环放大', 'Burn profile looks healthy'),
      detail: pickLocaleText(
        locale,
        `200K+ 占比 ${over200kTokenSharePercent}% · 上游 API 错误率 ${pct1(apiNetworkErrors, totalSteps)}% · Sidecar 重启 ${sidecarHealth.restarts24h} 次。`,
        `>200K share ${over200kTokenSharePercent}% · API error rate ${pct1(apiNetworkErrors, totalSteps)}% · Sidecar restarts ${sidecarHealth.restarts24h}.`
      )
    });
  }

  return {
    range,
    generatedAtMs: nowMs,
    scannedDesktopSessions,
    scannedCliSessions,
    totalSteps,
    totalInputTokens,
    totalNewInputTokens,
    totalCacheReadTokens,
    totalOutputTokens,
    cacheReadRatioPercent,
    compactionCount,
    over200kTokenSharePercent,
    step1BaselineMedianTokens,
    cliStep1BaselineMedianTokens,
    contextBuckets,
    sourceBreakdown,
    effortBreakdown,
    errorBreakdown: {
      totalSteps,
      apiNetworkErrors,
      apiErrorRatePercent: pct1(apiNetworkErrors, totalSteps),
      toolEditErrors,
      logHttp503Count: logAudit.http503Count,
      logHttp429Count: logAudit.http429Count,
      sidecarRestarts: sidecarHealth.restarts24h
    },
    customAgentRisk,
    sidecarHealth,
    topSessions,
    primaryDriver,
    recommendations
  };
}
