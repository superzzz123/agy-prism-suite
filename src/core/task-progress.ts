// 只读任务进度引擎：融合当前会话 update_steps / update_focus、brain/<id>/task.md 与 transcript 工具轨迹
// 零侵入、纯只读解析，带文件 mtime 缓存防止高频轮询开销

import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type {
  ConversationRunState,
  TaskProgressItem,
  TaskProgressSnapshot,
  TaskTimelineStep
} from '../shared/types.js';

export interface TaskProgressQueryOptions {
  runState?: ConversationRunState | null;
  nowMs?: number;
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

const TOOL_LABEL_MAP: Record<string, string> = {
  read_file: '读取文件',
  write_file: '写入文件',
  edit_file: '编辑文件',
  run_command: '执行命令',
  search_web: '检索网页',
  invoke_subagent: '派发子代理',
  manage_subagents: '管理子代理',
  manage_task: '检查后台任务',
  update_steps: '更新任务清单',
  update_focus: '更新进度焦点',
  mcp_agy_prism_suite_fast_batch_search: '并发检索代码',
  'mcp_agy-prism-suite_fast_batch_search': '并发检索代码',
  'mcp_agy-prism-suite_fast_apply_edits': '批量原子编辑',
  'mcp_agy-prism-suite_fast_quick_outline': '提取代码大纲',
  'mcp_agy-prism-suite_fast_read_slices': '读取代码切片',
  'mcp_agy-prism-suite_fast_run_checks': '并发构建校验'
};

function classifyErrorReason(text: string): string {
  const s = text.toLowerCase();
  if (s.includes('429') || s.includes('rate limit') || s.includes('quota')) return '触发速率或配额限制';
  if (s.includes('503') || s.includes('unavailable') || s.includes('overloaded')) return '上游服务繁忙';
  if (s.includes('timeout') || s.includes('timed out') || s.includes('deadline')) return '请求超时';
  if (s.includes('eof') || s.includes('econnreset') || s.includes('socket hang up')) return '网络连接中断';
  if (s.includes('403') || s.includes('permission') || s.includes('forbidden')) return '权限或访问受限';
  if (s.includes('dns') || s.includes('enotfound') || s.includes('proxy')) return '代理或域名解析异常';
  return '执行出现异常';
}

function summarizeToolCall(call: RawToolCall): { label: string; detail: string } {
  const rawName = String(call.name || 'tool');
  const args = call.args && typeof call.args === 'object' ? call.args : {};
  const prettyName = TOOL_LABEL_MAP[rawName] || rawName.replace(/^mcp_[^_]+_/, '');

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
      label: `命令 · ${first.length > 56 ? `${first.slice(0, 56)}…` : first}`,
      detail: args.CommandLine.trim().slice(0, 160)
    };
  }
  if (typeof args.Role === 'string' && args.Role.trim()) {
    return { label: `子代理 · ${args.Role.trim().slice(0, 42)}`, detail: args.Role.trim() };
  }
  if (typeof args.query === 'string' && args.query.trim()) {
    return { label: `搜索 · ${args.query.trim().slice(0, 46)}`, detail: args.query.trim() };
  }
  return { label: prettyName, detail: rawName };
}

/**
 * 解析 Markdown 任务复选框，仅计入叶子节点（下一行缩进更深则父节点不计分母，防父子重复加权）
 */
export function parseMarkdownChecklistLeaves(markdown: string): TaskProgressItem[] {
  const lines = markdown.split(/\r?\n/);
  const parsed: Array<{ indent: number; title: string; status: TaskProgressItem['status'] }> = [];
  const rx = /^(\s*)[-*+]\s+\[([ xX/\-])\]\s+(.+)$/;

  for (const line of lines) {
    const m = rx.exec(line);
    if (!m) continue;
    const indent = m[1].replace(/\t/g, '  ').length;
    const mark = m[2].toLowerCase();
    const title = m[3].trim();
    if (!title) continue;
    const status: TaskProgressItem['status'] =
      mark === 'x' ? 'done' : mark === '/' || mark === '-' ? 'in_progress' : 'pending';
    parsed.push({ indent, title, status });
  }

  const leaves: TaskProgressItem[] = [];
  for (let i = 0; i < parsed.length; i++) {
    const cur = parsed[i];
    const next = parsed[i + 1];
    if (next && next.indent > cur.indent) {
      continue;
    }
    leaves.push({ title: cur.title, status: cur.status });
  }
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
  try {
    const st = statSync(filePath);
    if (st.size <= 0) return [];
    const content = readFileSync(filePath, 'utf8');
    const slice = content.length > maxBytes ? content.slice(-maxBytes) : content;
    const lines = slice.split('\n');
    if (content.length > maxBytes && lines.length > 1) {
      lines.shift();
    }
    return lines.filter((l) => l.trim().length > 0);
  } catch {
    return [];
  }
}

export class TaskProgressService {
  private readonly brainRoot: string;
  private readonly cache = new Map<string, ParsedTranscriptCacheEntry>();

  constructor(brainRoot?: string) {
    this.brainRoot = brainRoot || join(homedir(), '.gemini', 'antigravity', 'brain');
  }

  getTranscriptStamp(conversationId?: string | null): string {
    const cid = (conversationId || '').trim();
    if (!cid) return '';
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

  private parseConversationFiles(cid: string, nowMs: number): ParsedTranscriptCacheEntry | null {
    const convDir = join(this.brainRoot, cid);
    if (!existsSync(convDir)) return null;

    const transcriptPath = join(convDir, '.system_generated', 'logs', 'transcript.jsonl');
    const taskMdPath = join(convDir, 'task.md');
    const stamp = this.getTranscriptStamp(cid);
    const hit = this.cache.get(cid);
    if (hit && hit.stamp === stamp) {
      return hit;
    }

    const lines = existsSync(transcriptPath) ? readTailLines(transcriptPath) : [];
    const parsedLines: RawTranscriptLine[] = [];
    for (const line of lines) {
      try {
        parsedLines.push(JSON.parse(line) as RawTranscriptLine);
      } catch {
        // 忽略截断行
      }
    }

    // 定位最新一轮用户消息起始下标（兼容真实 transcript 的 USER_EXPLICIT / USER_INPUT 与单测的 USER）
    let turnStartIdx = 0;
    for (let i = parsedLines.length - 1; i >= 0; i--) {
      if (isUserTurnEvent(parsedLines[i])) {
        turnStartIdx = i;
        break;
      }
    }

    const turnEvents = parsedLines.slice(turnStartIdx);
    const firstTs = turnEvents.find((e) => e.created_at)?.created_at;
    const lastEvent = turnEvents[turnEvents.length - 1] ?? null;
    const startedAtMs = firstTs ? Date.parse(firstTs) : nowMs;
    const updatedAtMs = lastEvent?.created_at ? Date.parse(lastEvent.created_at) : startedAtMs;

    let latestSteps: TaskProgressItem[] = [];
    let latestFocus = '';
    let toolCallCount = 0;
    let errorCount = 0;
    let lastErrorReason = '';
    let activeSubagents = 0;
    const timeline: TaskTimelineStep[] = [];

    for (let i = 0; i < turnEvents.length; i++) {
      const ev = turnEvents[i];
      const evTs = ev.created_at ? Date.parse(ev.created_at) : updatedAtMs;
      const nextTs = turnEvents[i + 1]?.created_at ? Date.parse(turnEvents[i + 1].created_at!) : null;

      if (ev.type === 'ERROR_MESSAGE' || ev.status === 'ERROR') {
        errorCount++;
        lastErrorReason = classifyErrorReason(String(ev.content || ''));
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
          const { label, detail } = summarizeToolCall(call);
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

    // 若本轮没有 update_steps，尝试只读解析未过期的 task.md 复选框清单
    let source: TaskProgressSnapshot['source'] = latestSteps.length > 0 ? 'steps' : 'transcript';
    if (latestSteps.length === 0 && existsSync(taskMdPath)) {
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
    this.cache.set(cid, entry);
    return entry;
  }

  getTaskProgress(
    conversationId?: string | null,
    options?: TaskProgressQueryOptions
  ): TaskProgressSnapshot | null {
    const cid = (conversationId || '').trim();
    if (!cid) return null;

    const nowMs = typeof options?.nowMs === 'number' && Number.isFinite(options.nowMs) ? options.nowMs : Date.now();
    const runState = options?.runState ?? null;
    const parsed = this.parseConversationFiles(cid, nowMs);

    if (!parsed) {
      if (runState === 'RUN_STATE_RUNNING') {
        return {
          conversationId: cid,
          source: 'transcript',
          phase: 'thinking',
          runState,
          headline: '模型思考与推演中',
          subline: '',
          totalSteps: 0,
          completedSteps: 0,
          percent: null,
          toolCallCount: 0,
          errorCount: 0,
          startedAtMs: nowMs,
          updatedAtMs: nowMs,
          elapsedMs: 0,
          items: [],
          recentTimeline: []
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

    // 运行态判定优先级：
    // 1. 存在官方 ConversationService.GetConversation 的权威 runState 时严格以服务端状态为准
    //    （彻底杜绝工具与思考间隙误判“已完成”，也杜绝已暂停/取消任务因遗留 in_progress 误判“运行中”）；
    // 2. 离线/无 runState 回退时使用带超时上限的安全启发式，且终态回复/错误/取消绝不误判为运行中。
    let isLikelyRunning = false;
    if (runState === 'RUN_STATE_RUNNING') {
      isLikelyRunning = true;
    } else if (runState === 'RUN_STATE_IDLE' || runState === 'RUN_STATE_CANCELLING') {
      isLikelyRunning = false;
    } else if (!lastEventIsFinalReply && !TERMINAL_NON_RUNNING_STATUSES.has(lastStatus)) {
      isLikelyRunning =
        (ACTIVE_TRANSCRIPT_STATUSES.has(lastStatus) && ageSinceLastMs < 120_000) ||
        ((lastEventIsUser || lastEventHasToolCalls || lastEvent?.type === 'GENERIC') && ageSinceLastMs < 45_000) ||
        (hasInProgressStep && ageSinceLastMs < 180_000);
    } else if (!lastEventIsFinalReply && lastStatus === 'DONE') {
      isLikelyRunning =
        ((lastEventIsUser || lastEventHasToolCalls || lastEvent?.type === 'GENERIC') && ageSinceLastMs < 45_000) ||
        (hasInProgressStep && ageSinceLastMs < 180_000);
    }

    let phase: TaskProgressSnapshot['phase'] = 'idle';
    let headline = '等待新任务';
    let subline = '';

    if (isLikelyRunning) {
      if (latestFocus) {
        phase = lastEventHasToolCalls ? 'running_tool' : 'thinking';
        headline = latestFocus;
      } else if (activeSubagents > 0 && timeline.some((t) => t.toolName === 'invoke_subagent')) {
        phase = 'waiting_subagent';
        headline = `并行协作中（${activeSubagents} 个子任务）`;
      } else if (lastEventHasToolCalls && timeline.length > 0) {
        phase = 'running_tool';
        headline = `正在执行：${timeline[timeline.length - 1].label}`;
      } else {
        phase = 'thinking';
        headline = '模型思考与推演中';
      }
      if (errorCount > 0 && lastErrorReason) {
        subline = `本轮曾重试 ${errorCount} 次 · ${lastErrorReason}`;
      } else if (totalSteps > 0) {
        subline = `清单进度 ${completedSteps}/${totalSteps}`;
      }
    } else if (hasFailedStep || (errorCount > 0 && isLastError)) {
      phase = 'error';
      headline = '执行遇到异常';
      subline = lastErrorReason || '请查看对话输出排查详情';
    } else if (
      runState === 'RUN_STATE_CANCELLING' ||
      isLastCanceled ||
      (turnEventCount > 0 &&
        (hasInProgressStep ||
          (!lastEventIsFinalReply && (lastEventIsUser || lastEventHasToolCalls || lastEvent?.type === 'GENERIC'))))
    ) {
      phase = 'paused';
      headline = totalSteps > 0 ? `任务已暂停（${completedSteps}/${totalSteps}）` : '任务已暂停';
      subline =
        runState === 'RUN_STATE_CANCELLING'
          ? '正在停止执行'
          : toolCallCount > 0
            ? `已执行 ${toolCallCount} 次工具操作 · 等待继续`
            : '执行已暂停 · 等待继续';
    } else if (totalSteps > 0 || toolCallCount > 0 || turnEventCount > 1 || lastEventIsFinalReply) {
      phase = 'completed';
      headline =
        totalSteps > 0
          ? completedSteps >= totalSteps
            ? `已完成 ${completedSteps}/${totalSteps} 项任务`
            : `任务进度 ${completedSteps}/${totalSteps}`
          : '本轮响应已完成';
      subline = toolCallCount > 0 ? `共执行 ${toolCallCount} 次工具操作` : '';
    }

    const elapsedMs = Math.max(0, (isLikelyRunning ? nowMs : updatedAtMs) - startedAtMs);
    const recentTimeline = timeline.slice(-12).reverse().map((item, idx) => ({
      ...item,
      status: isLikelyRunning && lastEventHasToolCalls && idx === 0 ? ('running' as const) : ('done' as const)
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
      recentTimeline
    };
  }
}
