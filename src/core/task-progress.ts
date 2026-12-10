// 只读任务进度引擎：融合当前会话 update_steps / update_focus、brain/<id>/task.md 与 transcript 工具轨迹
// 零侵入、纯只读解析，带文件 mtime 缓存防止高频轮询开销

import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { readConversationForkRecord } from './fork-lineage.js';
import { normalizePluginLocale, pickLocaleText } from '../i18n/locale-utils.js';
import { isSafeConversationId, readFileTailUtf8 } from '../shared/security-utils.js';
import type {
  ConversationRunState,
  TaskProgressItem,
  TaskProgressSnapshot,
  TaskTimelineStep
} from '../shared/types.js';

export interface TaskProgressTailStepHint {
  idx?: number;
  status: number;
  stepType: number;
  payloadLen?: number;
  hasErrorDetails?: boolean;
  hasPermissions?: boolean;
}

export interface TaskProgressQueryOptions {
  runState?: ConversationRunState | null;
  nowMs?: number;
  /** 单会话 SQLite steps 尾部快照：用于感知尚未落盘 transcript 的流式思考(status=8)与工具运行(status=2) */
  tailStep?: TaskProgressTailStepHint | null;
  /** 子树中真实仍在运行的子代理数量（非历史派发累计次数） */
  activeSubagentCount?: number;
  /** 子树中正处于深度思考/流式生成的子代理数量 */
  activeSubagentThinkingCount?: number;
  /** 官方摘要 not_fully_idle 标记 */
  summaryNotFullyIdle?: boolean;
  /** 官方摘要 killed 标记 */
  summaryKilled?: boolean;
  /** 插件界面生效语言 */
  locale?: string;
}

interface ParsedTranscriptCacheEntry {
  stamp: string;
  source: TaskProgressSnapshot['source'];
  latestSteps: TaskProgressItem[];
  latestFocus: string;
  toolCallCount: number;
  errorCount: number;
  lastErrorReason: string;
  activeSubagents: number;
  timeline: TaskTimelineStep[];
  startedAtMs: number;
  updatedAtMs: number;
  turnEventCount: number;
  lastEvent: RawTranscriptLine | null;
  lastEventHasToolCalls: boolean;
  lastEventIsUser: boolean;
  lastEventIsFinalReply: boolean;
}

const TERMINAL_NON_RUNNING_STATUSES = new Set([
  'DONE',
  'ERROR',
  'INVALID',
  'CANCELED',
  'CANCELLED',
  'FAILED',
  'ABORTED',
  'PAUSED'
]);

const ACTIVE_TRANSCRIPT_STATUSES = new Set([
  'PENDING',
  'RUNNING',
  'IN_PROGRESS',
  'GENERATING',
  'STREAMING'
]);

export function isRunningTaskPhase(phase?: TaskProgressSnapshot['phase'] | null): boolean {
  return phase === 'thinking' || phase === 'running_tool' || phase === 'waiting_subagent';
}

/** 判断 SQLite 末步是否处于模型流式思考/生成阶段（step_type=15 PLANNER_RESPONSE 且 status=8） */
export function isTailStepStreamingThinking(tailStep?: TaskProgressTailStepHint | null): boolean {
  return Boolean(tailStep && tailStep.status === 8 && (tailStep.stepType === 15 || tailStep.stepType === 0));
}

/** 判断 SQLite 末步是否处于工具执行阶段（status=2 RUNNING） */
export function isTailStepRunningTool(tailStep?: TaskProgressTailStepHint | null): boolean {
  return Boolean(tailStep && tailStep.status === 2);
}

function isUserTurnEvent(ev: RawTranscriptLine | undefined | null): boolean {
  if (!ev) return false;
  return ev.source === 'USER' || ev.source === 'USER_EXPLICIT' || ev.type === 'USER_INPUT';
}

function isFinalAssistantReply(ev: RawTranscriptLine | undefined | null): boolean {
  if (!ev) return false;
  const hasTools = Array.isArray(ev.tool_calls) && ev.tool_calls.length > 0;
  if (hasTools) return false;
  if (ev.type !== 'PLANNER_RESPONSE') return false;
  const status = String(ev.status || '').toUpperCase();
  if (status && status !== 'DONE') return false;
  return typeof ev.content === 'string' && ev.content.trim().length > 0;
}

function isTrailingSystemAnchor(ev: RawTranscriptLine | undefined | null): boolean {
  if (!ev) return false;
  return ev.type === 'CHECKPOINT' || ev.type === 'SYSTEM_MESSAGE';
}

interface RawToolCall {
  name?: string;
  args?: Record<string, unknown>;
}

interface RawTranscriptLine {
  step_index?: number;
  source?: string;
  type?: string;
  status?: string;
  created_at?: string;
  content?: string;
  tool_calls?: RawToolCall[];
}

const TOOL_LABEL_MAP: Record<string, [string, string]> = {
  read_file: ['读取文件', 'Read file'],
  write_file: ['写入文件', 'Write file'],
  edit_file: ['编辑文件', 'Edit file'],
  run_command: ['执行命令', 'Run command'],
  search_web: ['检索网页', 'Web search'],
  invoke_subagent: ['派发子代理', 'Spawn subagent'],
  manage_subagents: ['管理子代理', 'Manage subagents'],
  manage_task: ['检查后台任务', 'Check background task'],
  update_steps: ['更新任务清单', 'Update steps'],
  update_focus: ['更新进度焦点', 'Update focus'],
  mcp_agy_prism_suite_fast_batch_search: ['并发检索代码', 'Batch code search'],
  'mcp_agy-prism-suite_fast_batch_search': ['并发检索代码', 'Batch code search'],
  'mcp_agy-prism-suite_fast_apply_edits': ['批量原子编辑', 'Batch atomic edits'],
  'mcp_agy-prism-suite_fast_quick_outline': ['提取代码大纲', 'Quick outline'],
  'mcp_agy-prism-suite_fast_read_slices': ['读取代码切片', 'Read code slices'],
  'mcp_agy-prism-suite_fast_run_checks': ['并发构建校验', 'Run parallel checks'],
  'mcp_agy-prism-suite_ctx_ctx_exec': ['蒸馏执行命令', 'Run distilled command'],
  'mcp_agy-prism-suite_ctx_ctx_search': ['检索本地保险箱', 'Search context vault'],
  'mcp_agy-prism-suite_ctx_ctx_index': ['索引大文件入库', 'Index file into vault'],
  'mcp_agy-prism-suite_ctx_ctx_stats': ['查看保险箱统计', 'Inspect vault stats']
};

function classifyErrorReason(text: string, locale?: string): string {
  const s = text.toLowerCase();
  if (s.includes('429') || s.includes('rate limit') || s.includes('quota')) return pickLocaleText(locale, '触发速率或配额限制', 'Rate limit or quota reached');
  if (s.includes('503') || s.includes('unavailable') || s.includes('overloaded')) return pickLocaleText(locale, '上游服务繁忙', 'Upstream service busy');
  if (s.includes('timeout') || s.includes('timed out') || s.includes('deadline')) return pickLocaleText(locale, '请求超时', 'Request timed out');
  if (s.includes('eof') || s.includes('econnreset') || s.includes('socket hang up')) return pickLocaleText(locale, '网络连接中断', 'Network connection dropped');
  if (s.includes('403') || s.includes('permission') || s.includes('forbidden')) return pickLocaleText(locale, '权限或访问受限', 'Permission or access restricted');
  if (s.includes('dns') || s.includes('enotfound') || s.includes('proxy')) return pickLocaleText(locale, '代理或域名解析异常', 'Proxy or DNS resolution error');
  return pickLocaleText(locale, '执行出现异常', 'Execution error');
}

function summarizeToolCall(call: RawToolCall, locale?: string): { label: string; detail: string } {
  const rawName = String(call.name || 'tool');
  const args = call.args && typeof call.args === 'object' ? call.args : {};
  const mapped = TOOL_LABEL_MAP[rawName];
  const prettyName = mapped ? pickLocaleText(locale, mapped[0], mapped[1]) : rawName.replace(/^mcp_[^_]+_/, '');

  if (typeof args.toolSummary === 'string' && args.toolSummary.trim()) {
    const summary = args.toolSummary.trim();
    return {
      label: `${prettyName} · ${summary.length > 56 ? `${summary.slice(0, 56)}…` : summary}`,
      detail: summary
    };
  }
  if (typeof args.Path === 'string' && args.Path.trim()) {
    const file = basename(args.Path.trim());
    return { label: `${prettyName} · ${file}`, detail: args.Path.trim() };
  }
  if (typeof args.CommandLine === 'string' && args.CommandLine.trim()) {
    const first = args.CommandLine.trim().split('\n')[0];
    return {
      label: `${pickLocaleText(locale, '命令', 'Cmd')} · ${first.length > 56 ? `${first.slice(0, 56)}…` : first}`,
      detail: args.CommandLine.trim().slice(0, 160)
    };
  }
  if (typeof args.Role === 'string' && args.Role.trim()) {
    return { label: `${pickLocaleText(locale, '子代理', 'Subagent')} · ${args.Role.trim().slice(0, 42)}`, detail: args.Role.trim() };
  }
  if (typeof args.query === 'string' && args.query.trim()) {
    return { label: `${pickLocaleText(locale, '搜索', 'Search')} · ${args.query.trim().slice(0, 46)}`, detail: args.query.trim() };
  }
  return { label: prettyName, detail: rawName };
}

/**
 * 解析 Markdown 任务复选框，仅计入叶子节点（下一行缩进更深则父节点不计分母，防父子重复加权）
 */
export function parseMarkdownChecklistLeaves(markdown: string): TaskProgressItem[] {
  const lines = markdown.split(/\r?\n/);
  const rx = /^(\s*)[-*+]\s+\[([ xX/\-])\]\s+(.+)$/;
  const fenceRx = /^\s*(```|~~~)/;
  const headingRx = /^\s*#{1,6}\s+/;
  const leaves: TaskProgressItem[] = [];
  let block: Array<{ indent: number; title: string; status: TaskProgressItem['status'] }> = [];
  let inCodeFence = false;
  let fenceChar = '';

  const flushBlock = () => {
    for (let i = 0; i < block.length; i++) {
      const cur = block[i];
      const next = block[i + 1];
      if (next && next.indent > cur.indent) {
        continue;
      }
      leaves.push({ title: cur.title, status: cur.status });
    }
    block = [];
  };

  for (const line of lines) {
    const fence = fenceRx.exec(line);
    if (fence) {
      if (!inCodeFence) {
        inCodeFence = true;
        fenceChar = fence[1][0];
      } else if (fence[1][0] === fenceChar) {
        inCodeFence = false;
        fenceChar = '';
      }
      continue;
    }
    if (inCodeFence) continue;
    if (headingRx.test(line)) {
      flushBlock();
      continue;
    }
    const m = rx.exec(line);
    if (!m) continue;
    const indent = m[1].replace(/\t/g, '  ').length;
    const mark = m[2].toLowerCase();
    const title = m[3].trim();
    if (!title) continue;
    const status: TaskProgressItem['status'] =
      mark === 'x' ? 'done' : mark === '/' || mark === '-' ? 'in_progress' : 'pending';
    block.push({ indent, title, status });
  }
  flushBlock();
  return leaves;
}

function unwrapJsonString(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === 'string') return parsed.trim();
    } catch {
      // 保留原值
    }
  }
  return trimmed;
}

function readTailLines(filePath: string, maxBytes = 1_400_000): string[] {
  const tail = readFileTailUtf8(filePath, maxBytes);
  if (!tail || !tail.content) return [];
  return tail.content.split('\n').filter((l) => l.trim().length > 0);
}

export class TaskProgressService {
  private readonly brainRoot: string;
  private readonly cache = new Map<string, ParsedTranscriptCacheEntry>();

  constructor(brainRoot?: string) {
    this.brainRoot = brainRoot || join(homedir(), '.gemini', 'antigravity', 'brain');
  }

  getTranscriptStamp(conversationId?: string | null): string {
    const cid = (conversationId || '').trim();
    if (!cid || !isSafeConversationId(cid)) return '';
    const convDir = join(this.brainRoot, cid);
    if (!existsSync(convDir)) return '';
    const transcriptPath = join(convDir, '.system_generated', 'logs', 'transcript.jsonl');
    const taskMdPath = join(convDir, 'task.md');
    const planMdPath = join(convDir, 'plan.md');
    const statStamp = (p: string): string => {
      try {
        const s = statSync(p);
        return `${Math.trunc(s.mtimeMs)}:${s.size}`;
      } catch {
        return '0';
      }
    };
    return `${statStamp(transcriptPath)}|${statStamp(taskMdPath)}|${statStamp(planMdPath)}`;
  }

  private parseConversationFiles(cid: string, nowMs: number, locale?: string): ParsedTranscriptCacheEntry | null {
    const convDir = join(this.brainRoot, cid);
    if (!existsSync(convDir)) return null;

    const transcriptPath = join(convDir, '.system_generated', 'logs', 'transcript.jsonl');
    const taskMdPath = join(convDir, 'task.md');
    const normLoc = normalizePluginLocale(locale);
    const cacheKey = `${cid}:${normLoc}`;
    const stamp = this.getTranscriptStamp(cid);
    const hit = this.cache.get(cacheKey);
    if (hit && hit.stamp === stamp) {
      return hit;
    }

    const forkRecord = readConversationForkRecord(join(dirname(this.brainRoot), 'conversations', `${cid}.db`), cid);
    const forkBase = forkRecord.forkBase;
    const lines = existsSync(transcriptPath) ? readTailLines(transcriptPath) : [];
    // 倒序解析直至命中最新一轮用户消息或退至分叉边界即停，避免把父会话历史轮次当成本分支进度
    const turnEventsRev: RawTranscriptLine[] = [];
    for (let i = lines.length - 1; i >= 0; i--) {
      try {
        const parsed = JSON.parse(lines[i]) as RawTranscriptLine;
        if (forkBase > 0 && typeof parsed.step_index === 'number' && parsed.step_index < forkBase) break;
        turnEventsRev.push(parsed);
        if (isUserTurnEvent(parsed)) break;
      } catch {
        // 忽略截断行
      }
    }
    const turnEvents = turnEventsRev.reverse();
    const firstTs = turnEvents.find((e) => e.created_at)?.created_at;
    const rawLastEvent = turnEvents[turnEvents.length - 1] ?? null;
    // 跳过末尾纯系统检查点/系统提示，防止已完成的会话因尾部 CHECKPOINT 误判为暂停
    let lastEvent: RawTranscriptLine | null = rawLastEvent;
    for (let i = turnEvents.length - 1; i >= 0; i--) {
      if (!isTrailingSystemAnchor(turnEvents[i])) {
        lastEvent = turnEvents[i];
        break;
      }
    }
    const parseFiniteTs = (raw: string | undefined, fallback: number): number => {
      if (!raw) return fallback;
      const ms = Date.parse(raw);
      return Number.isFinite(ms) && ms > 0 ? ms : fallback;
    };
    const startedAtMs = parseFiniteTs(firstTs, nowMs);
    const rawUpdatedAtMs = parseFiniteTs(lastEvent?.created_at || rawLastEvent?.created_at, startedAtMs);
    const updatedAtMs = Math.max(startedAtMs, rawUpdatedAtMs);

    let latestSteps: TaskProgressItem[] = [];
    let latestFocus = '';
    let toolCallCount = 0;
    let errorCount = 0;
    let lastErrorReason = '';
    let activeSubagents = 0;
    const timeline: TaskTimelineStep[] = [];

    for (let i = 0; i < turnEvents.length; i++) {
      const ev = turnEvents[i];
      const evTs = parseFiniteTs(ev.created_at, updatedAtMs);
      const parsedNext = turnEvents[i + 1]?.created_at ? Date.parse(turnEvents[i + 1].created_at!) : Number.NaN;
      const nextTs = Number.isFinite(parsedNext) && parsedNext > 0 ? parsedNext : null;

      if (ev.type === 'ERROR_MESSAGE' || ev.status === 'ERROR') {
        errorCount++;
        lastErrorReason = classifyErrorReason(String(ev.content || ''), locale);
      }

      if (Array.isArray(ev.tool_calls)) {
        for (const call of ev.tool_calls) {
          const name = String(call.name || '');
          const args = call.args && typeof call.args === 'object' ? call.args : {};

          if (name === 'update_steps' && args.steps !== undefined) {
            let rawSteps: unknown = args.steps;
            if (typeof rawSteps === 'string') {
              try {
                rawSteps = JSON.parse(rawSteps);
              } catch {
                rawSteps = null;
              }
            }
            if (Array.isArray(rawSteps)) {
              const mapped: TaskProgressItem[] = [];
              for (const s of rawSteps) {
                if (!s || typeof s !== 'object') continue;
                const rec = s as Record<string, unknown>;
                const title = typeof rec.title === 'string' ? rec.title.trim() : '';
                const rawSt = String(rec.status || 'pending');
                const status: TaskProgressItem['status'] =
                  rawSt === 'done' || rawSt === 'in_progress' || rawSt === 'skipped' || rawSt === 'failed'
                    ? rawSt
                    : 'pending';
                if (title) mapped.push({ title, status });
              }
              if (mapped.length > 0) latestSteps = mapped;
            }
            continue;
          }

          if (name === 'update_focus' && typeof args.focus === 'string') {
            const cleaned = unwrapJsonString(args.focus);
            if (cleaned) latestFocus = cleaned;
            continue;
          }

          if (name === 'invoke_subagent') {
            activeSubagents++;
          }

          toolCallCount++;
          const { label, detail } = summarizeToolCall(call, locale);
          const durationMs = nextTs && nextTs >= evTs ? nextTs - evTs : null;
          timeline.push({
            id: `${ev.step_index ?? i}-${toolCallCount}`,
            toolName: name,
            label,
            detail,
            status: 'done',
            durationMs,
            timestampMs: evTs
          });
        }
      }
    }

    // 若本轮没有 update_steps，尝试只读解析未过期的 task.md 复选框清单（全新 Fork 未发新消息时跳过父拷贝的旧 task.md）
    let source: TaskProgressSnapshot['source'] = latestSteps.length > 0 ? 'steps' : 'transcript';
    if (latestSteps.length === 0 && !(forkBase > 0 && turnEvents.length === 0) && existsSync(taskMdPath)) {
      try {
        const st = statSync(taskMdPath);
        // 过期清单防误导：仅当文件在本轮开始前后 5 分钟内更新才纳入
        if (st.mtimeMs + 5 * 60_000 >= startedAtMs) {
          const leaves = parseMarkdownChecklistLeaves(readFileSync(taskMdPath, 'utf8'));
          if (leaves.length > 0) {
            latestSteps = leaves;
            source = 'checklist';
          }
        }
      } catch {
        // 忽略不可读文件
      }
    }

    const entry: ParsedTranscriptCacheEntry = {
      stamp,
      source,
      latestSteps,
      latestFocus,
      toolCallCount,
      errorCount,
      lastErrorReason,
      activeSubagents,
      timeline,
      startedAtMs,
      updatedAtMs,
      turnEventCount: turnEvents.length,
      lastEvent,
      lastEventHasToolCalls: Array.isArray(lastEvent?.tool_calls) && lastEvent.tool_calls.length > 0,
      lastEventIsUser: isUserTurnEvent(lastEvent),
      lastEventIsFinalReply: isFinalAssistantReply(lastEvent)
    };
    if (this.cache.size >= 128 && !this.cache.has(cacheKey)) {
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
    this.cache.set(cacheKey, entry);
    return entry;
  }

  getTaskProgress(
    conversationId?: string | null,
    options?: TaskProgressQueryOptions
  ): TaskProgressSnapshot | null {
    const cid = (conversationId || '').trim();
    if (!cid || !isSafeConversationId(cid)) return null;

    const loc = options?.locale;
    const nowMs = typeof options?.nowMs === 'number' && Number.isFinite(options.nowMs) ? options.nowMs : Date.now();
    const runState = options?.runState ?? null;
    const tailStep = options?.tailStep ?? null;
    const tailThinking = isTailStepStreamingThinking(tailStep);
    const tailToolRunning = isTailStepRunningTool(tailStep);
    const tailActive = tailThinking || tailToolRunning;
    const hasExplicitSubagentCount = typeof options?.activeSubagentCount === 'number';
    const realActiveSubagents = Math.max(0, Math.floor(options?.activeSubagentCount ?? 0));
    const subagentThinkingCount = Math.max(0, Math.floor(options?.activeSubagentThinkingCount ?? 0));
    const isCanceledOrKilled = runState === 'RUN_STATE_CANCELLING' || Boolean(options?.summaryKilled);
    const parsed = this.parseConversationFiles(cid, nowMs, loc);

    if (!parsed) {
      const hasSubagentWork = !isCanceledOrKilled && realActiveSubagents > 0;
      const selfActive = runState === 'RUN_STATE_RUNNING' || (!isCanceledOrKilled && runState !== 'RUN_STATE_IDLE' && tailActive);
      if (selfActive || hasSubagentWork) {
        const phase: TaskProgressSnapshot['phase'] = !selfActive && hasSubagentWork
          ? 'waiting_subagent'
          : tailToolRunning
            ? 'running_tool'
            : 'thinking';
        const headline = phase === 'waiting_subagent'
          ? subagentThinkingCount > 0
            ? pickLocaleText(loc, '子代理思考中（{n} 个运行中）', 'Subagents thinking ({n} active)', undefined, { n: realActiveSubagents })
            : pickLocaleText(loc, '等待子代理运行（{n} 个进行中）', 'Waiting for subagents ({n} active)', undefined, { n: realActiveSubagents })
          : phase === 'running_tool'
            ? pickLocaleText(loc, '正在执行工具调用', 'Running tool call')
            : pickLocaleText(loc, '模型思考与推演中', 'Model thinking & reasoning');
        const thinkingActive = phase === 'thinking' || subagentThinkingCount > 0;
        return {
          conversationId: cid,
          source: 'transcript',
          phase,
          runState,
          headline,
          subline: selfActive && hasSubagentWork
            ? pickLocaleText(loc, '含 {n} 个运行中子代理', 'Includes {n} active subagent(s)', undefined, { n: realActiveSubagents })
            : '',
          totalSteps: 0,
          completedSteps: 0,
          percent: null,
          toolCallCount: 0,
          errorCount: 0,
          startedAtMs: nowMs,
          updatedAtMs: nowMs,
          elapsedMs: 0,
          items: [],
          recentTimeline: [],
          ...(realActiveSubagents > 0 ? { activeSubagentCount: realActiveSubagents } : {}),
          ...(thinkingActive ? { thinkingActive: true } : {})
        };
      }
      return null;
    }

    const {
      source,
      latestSteps,
      latestFocus,
      toolCallCount,
      errorCount,
      lastErrorReason,
      activeSubagents,
      timeline,
      startedAtMs,
      updatedAtMs,
      turnEventCount,
      lastEvent,
      lastEventHasToolCalls,
      lastEventIsUser,
      lastEventIsFinalReply
    } = parsed;

    const totalSteps = latestSteps.filter((s) => s.status !== 'skipped').length;
    const completedSteps = latestSteps.filter((s) => s.status === 'done').length;
    const hasInProgressStep = latestSteps.some((s) => s.status === 'in_progress');
    const hasFailedStep = latestSteps.some((s) => s.status === 'failed');
    const percent = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : null;

    const ageSinceLastMs = Math.max(0, nowMs - updatedAtMs);
    const lastStatus = String(lastEvent?.status || '').toUpperCase();
    const isLastCanceled = lastStatus === 'CANCELED' || lastStatus === 'CANCELLED' || lastStatus === 'PAUSED';
    const isLastError =
      lastEvent?.type === 'ERROR_MESSAGE' || lastStatus === 'ERROR' || lastStatus === 'FAILED';
    // SQLite 尾部步骤若比 transcript 末步更新且处于流式思考(8)或执行(2)，说明新一轮思考/工具已启动但尚未写入 transcript
    const tailAheadOfTranscript = Boolean(
      tailActive &&
      typeof tailStep?.idx === 'number' &&
      typeof lastEvent?.step_index === 'number' &&
      tailStep.idx > lastEvent.step_index
    );

    // 运行态判定优先级：
    // 1. 存在官方 ConversationService.GetConversation 的权威 runState 时优先以服务端状态为准；
    // 2. 若 SQLite steps 尾部明确处于流式思考(status=8)或工具运行(status=2)且未被取消，补齐思考期盲区；
    // 3. 若存在运行中的派生子代理（realActiveSubagents > 0），即便主会话自身暂为 IDLE 仍视为等待子代理运行中；
    // 4. 离线/无 runState 回退时使用带超时上限的安全启发式，且终态回复/错误/取消绝不误判为运行中。
    let selfLikelyRunning = false;
    if (runState === 'RUN_STATE_RUNNING') {
      selfLikelyRunning = true;
    } else if (isCanceledOrKilled) {
      selfLikelyRunning = false;
    } else if (tailActive && (runState !== 'RUN_STATE_IDLE' || tailAheadOfTranscript)) {
      selfLikelyRunning = true;
    } else if (runState === 'RUN_STATE_IDLE') {
      selfLikelyRunning = false;
    } else if (!lastEventIsFinalReply && !TERMINAL_NON_RUNNING_STATUSES.has(lastStatus)) {
      selfLikelyRunning =
        (ACTIVE_TRANSCRIPT_STATUSES.has(lastStatus) && ageSinceLastMs < 120_000) ||
        ((lastEventIsUser || lastEventHasToolCalls || lastEvent?.type === 'GENERIC') && ageSinceLastMs < 45_000) ||
        (hasInProgressStep && ageSinceLastMs < 180_000);
    } else if (!lastEventIsFinalReply && lastStatus === 'DONE') {
      selfLikelyRunning =
        ((lastEventIsUser || lastEventHasToolCalls || lastEvent?.type === 'GENERIC') && ageSinceLastMs < 45_000) ||
        (hasInProgressStep && ageSinceLastMs < 180_000);
    }

    const hasRunningSubagents = !isCanceledOrKilled && realActiveSubagents > 0;
    const isLikelyRunning = selfLikelyRunning || hasRunningSubagents;

    let phase: TaskProgressSnapshot['phase'] = 'idle';
    let headline = pickLocaleText(loc, '等待新任务', 'Waiting for new task');
    let subline = '';
    let thinkingActive = false;

    if (isLikelyRunning) {
      if (!selfLikelyRunning && hasRunningSubagents) {
        phase = 'waiting_subagent';
        thinkingActive = subagentThinkingCount > 0;
        headline = subagentThinkingCount > 0
          ? pickLocaleText(loc, '子代理思考中（{n} 个运行中）', 'Subagents thinking ({n} active)', undefined, { n: realActiveSubagents })
          : pickLocaleText(loc, '等待子代理运行（{n} 个进行中）', 'Waiting for subagents ({n} active)', undefined, { n: realActiveSubagents });
      } else if (tailThinking) {
        phase = 'thinking';
        thinkingActive = true;
        headline = latestFocus || pickLocaleText(loc, '模型思考与推演中', 'Model thinking & reasoning');
      } else if (tailToolRunning) {
        phase = 'running_tool';
        headline = latestFocus || (timeline.length > 0
          ? pickLocaleText(loc, '正在执行：{label}', 'Running: {label}', undefined, { label: timeline[timeline.length - 1].label })
          : pickLocaleText(loc, '正在执行工具调用', 'Running tool call'));
      } else if (latestFocus) {
        phase = lastEventHasToolCalls ? 'running_tool' : 'thinking';
        thinkingActive = phase === 'thinking';
        headline = latestFocus;
      } else if (
        hasExplicitSubagentCount
          ? realActiveSubagents > 0
          : activeSubagents > 0 && timeline.some((t) => t.toolName === 'invoke_subagent')
      ) {
        const subCount = hasExplicitSubagentCount ? realActiveSubagents : activeSubagents;
        phase = 'waiting_subagent';
        thinkingActive = subagentThinkingCount > 0;
        headline = pickLocaleText(loc, '并行协作中（{n} 个子任务）', 'Parallel execution ({n} subtasks)', undefined, { n: subCount });
      } else if (lastEventHasToolCalls && timeline.length > 0) {
        phase = 'running_tool';
        headline = pickLocaleText(loc, '正在执行：{label}', 'Running: {label}', undefined, { label: timeline[timeline.length - 1].label });
      } else {
        phase = 'thinking';
        thinkingActive = true;
        headline = pickLocaleText(loc, '模型思考与推演中', 'Model thinking & reasoning');
      }

      if (errorCount > 0 && lastErrorReason) {
        subline = pickLocaleText(loc, '本轮曾重试 {n} 次 · {reason}', 'Retried {n}x this turn · {reason}', undefined, { n: errorCount, reason: lastErrorReason });
      } else if (selfLikelyRunning && hasRunningSubagents) {
        subline = totalSteps > 0
          ? pickLocaleText(loc, '清单进度 {done}/{total} · 含 {n} 个运行中子代理', 'Checklist {done}/{total} · {n} active subagent(s)', undefined, { done: completedSteps, total: totalSteps, n: realActiveSubagents })
          : pickLocaleText(loc, '含 {n} 个运行中子代理', 'Includes {n} active subagent(s)', undefined, { n: realActiveSubagents });
      } else if (totalSteps > 0) {
        subline = pickLocaleText(loc, '清单进度 {done}/{total}', 'Checklist {done}/{total}', undefined, { done: completedSteps, total: totalSteps });
      }
    } else if (!lastEventIsFinalReply && ((errorCount > 0 && isLastError) || (hasFailedStep && !isLastCanceled && runState !== 'RUN_STATE_CANCELLING'))) {
      phase = 'error';
      headline = pickLocaleText(loc, '执行遇到异常', 'Execution error');
      subline = lastErrorReason || pickLocaleText(loc, '请查看对话输出排查详情', 'Check conversation output for details');
    } else if (
      runState === 'RUN_STATE_CANCELLING' ||
      isLastCanceled ||
      (turnEventCount > 0 &&
        (hasInProgressStep ||
          (!lastEventIsFinalReply && (lastEventIsUser || lastEventHasToolCalls || lastEvent?.type === 'GENERIC'))))
    ) {
      phase = 'paused';
      headline = totalSteps > 0
        ? pickLocaleText(loc, '任务已暂停（{done}/{total}）', 'Task paused ({done}/{total})', undefined, { done: completedSteps, total: totalSteps })
        : pickLocaleText(loc, '任务已暂停', 'Task paused');
      subline =
        runState === 'RUN_STATE_CANCELLING'
          ? pickLocaleText(loc, '正在停止执行', 'Stopping execution')
          : toolCallCount > 0
            ? pickLocaleText(loc, '已执行 {n} 次工具操作 · 等待继续', '{n} tool calls executed · waiting to resume', undefined, { n: toolCallCount })
            : pickLocaleText(loc, '执行已暂停 · 等待继续', 'Execution paused · waiting to resume');
    } else if (totalSteps > 0 || toolCallCount > 0 || turnEventCount > 1 || lastEventIsFinalReply) {
      phase = 'completed';
      headline =
        totalSteps > 0
          ? completedSteps >= totalSteps
            ? pickLocaleText(loc, '已完成 {done}/{total} 项任务', 'Completed {done}/{total} steps', undefined, { done: completedSteps, total: totalSteps })
            : pickLocaleText(loc, '任务进度 {done}/{total}', 'Task progress {done}/{total}', undefined, { done: completedSteps, total: totalSteps })
          : pickLocaleText(loc, '本轮响应已完成', 'Turn completed');
      subline = toolCallCount > 0
        ? pickLocaleText(loc, '共执行 {n} 次工具操作', '{n} tool calls executed', undefined, { n: toolCallCount })
        : '';
    }

    const elapsedMs = Math.max(0, (isLikelyRunning ? nowMs : updatedAtMs) - startedAtMs);
    const recentTimeline = timeline.slice(-12).reverse().map((item, idx) => ({
      ...item,
      status: selfLikelyRunning && (tailToolRunning || lastEventHasToolCalls) && idx === 0 ? ('running' as const) : ('done' as const)
    }));

    return {
      conversationId: cid,
      source,
      phase,
      runState,
      headline,
      subline,
      totalSteps,
      completedSteps,
      percent,
      toolCallCount,
      errorCount,
      startedAtMs,
      updatedAtMs,
      elapsedMs,
      items: latestSteps.slice(0, 14),
      recentTimeline,
      ...(realActiveSubagents > 0 ? { activeSubagentCount: realActiveSubagents } : {}),
      ...(thinkingActive ? { thinkingActive: true } : {})
    };
  }
}
