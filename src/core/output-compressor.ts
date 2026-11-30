/** 检查输出降噪与会话尾部健康诊断；所有分析均只读且不触发重试。@author wangrong */
import { createHash } from 'node:crypto';
import { lstatSync, realpathSync } from 'node:fs';
import { join, parse, resolve, sep } from 'node:path';
import { isSensitiveFilePath, readFileTailUtf8, redactSecrets } from '../shared/security-utils.js';
import type { OutputCompressionResult, RetryStormStatus, UpstreamHealthPulse } from '../shared/types.js';

type ErrorKind = Exclude<RetryStormStatus['errorKind'], 'none'>;
interface OutputLine { text: string; priority: number; original: boolean; }
interface TranscriptEvent {
  state: 'request' | 'success' | 'error'; kind: ErrorKind; message: string; fingerprint: string;
  timestampMs: number | null; anchor: string; requestId: string;
}
const ERROR_LINE = /\[ERROR\]|\bFAIL(?:ED)?\b|AssertionError|TypeError|ReferenceError|SyntaxError|\bError:|\b\w*Exception\b|Caused by:|error TS\d+|Expected:|Received:/i;
const FRAMEWORK = /node_modules[\\/]|org\.springframework\.|java\.base[\\/]|sun\.reflect\.|jdk\.internal\.|node:internal[\\/]/;
const SOURCE_LINE = /(?:[\w@./\\-]{1,180}\.(?:[cm]?[jt]sx?|java|kt|py|go|rs|cs|cpp|c|h)):\d+(?::\d+)?|File\s+"[^"]{1,240}\.py",\s+line\s+\d+/;
const SUMMARY = /^\s*(?:\[(?:INFO|ERROR)\]\s*)?(?:Test Files\b|Test Suites:|Tests(?:\s+(?!run:)|:)|BUILD (?:FAILURE|SUCCESS)|FAILURES\b|Results:|Tests? (?:passed|failed)|\d+ (?:passing|failing))/i;

function clamp(value: number | undefined, fallback: number, min: number, max = Number.MAX_SAFE_INTEGER): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value!))) : fallback;
}

function sliceText(text: string, length: number): string {
  const end = Math.max(0, length);
  const value = text.slice(0, end);
  return /[\uD800-\uDBFF]$/.test(value) ? value.slice(0, -1) : value;
}

/** 去除终端控制序列；回车覆盖采用该行最后一次实际输出。 */
export function stripAnsi(text: string): string {
  return text.replace(/(?:\x1b\]|\x9d)[\s\S]*?(?:\x07|\x1b\\|\x9c|$)/g, '')
    .replace(/(?:\x1b\[|\x9b)[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b[ -/]*[0-~]/g, '').replace(/\x1b/g, '')
    .replace(/\r\n/g, '\n').split('\n').map((line) => {
      const updates = line.split('\r');
      return updates.findLast((part) => part.length > 0) ?? '';
    }).join('\n');
}

function infoNoise(line: string): boolean {
  if (/^\s*\[INFO\].*Tests run:.*Failures:\s*0\b.*Errors:\s*0\b/i.test(line)) return true;
  return /^\s*(?:[✓✔√○]|PASS(?:\s|$)|npm warn\b|npm (?:http|timing|progress)\b|Progress\b|Downloading\b|Downloaded\b|\d+(?:\.\d+)?%\s|[|/\\-]\s*$)/i.test(line)
    || /^\s*\[INFO\](?:\s*$|\s*(?:Downloading|Downloaded|Compiling|Recompiling|Scanning|Building|Copying|skip|Nothing to compile|Using|---|===|Total time:|Finished at:|Running\b|\d+\s+(?:source|resource)))/i.test(line)
    || /^\s*(?:[\d.]+\s*(?:ms|s)|Duration\s+[\d.]+.*|Start at\s+\d.*)\s*$/i.test(line);
}

function renderSelection(lines: OutputLine[], selected: Set<number>): string {
  const output: string[] = [];
  let omitted = false;
  for (let index = 0; index < lines.length; index += 1) {
    if (!selected.has(index)) { omitted = true; continue; }
    if (omitted) output.push('[... 已截断 ...]');
    output.push(lines[index].text);
    omitted = false;
  }
  if (omitted) output.push('[... 已截断 ...]');
  return output.join('\n');
}

const OMIT_MARKER = '[... 已截断 ...]';
const OMIT_MARKER_LEN = OMIT_MARKER.length;

function fitOutput(lines: OutputLine[], limit: number): { text: string; dropped: number; truncated: boolean } {
  const full = lines.map((line) => line.text).join('\n');
  if (full.length <= limit) return { text: full, dropped: 0, truncated: false };
  const selected = new Set<number>();
  const order = lines.map((line, index) => ({ index, priority: line.priority })).sort((a, b) => b.priority - a.priority || a.index - b.index);
  // 用 O(1) 增量字节计数维护精确渲染长度（与 renderSelection 数学等价），避免 O(N^2) 字符串拼接
  let selectedCount = 0;
  let selectedChars = 0;
  let omittedRuns = lines.length > 0 ? 1 : 0;
  for (const { index } of order) {
    const leftUnselected = index > 0 && !selected.has(index - 1);
    const rightUnselected = index < lines.length - 1 && !selected.has(index + 1);
    const nextRuns = omittedRuns + (leftUnselected && rightUnselected ? 1 : !leftUnselected && !rightUnselected ? -1 : 0);
    const nextCount = selectedCount + 1;
    const nextChars = selectedChars + lines[index].text.length;
    const nextItems = nextCount + nextRuns;
    const nextLen = nextChars + nextRuns * OMIT_MARKER_LEN + Math.max(0, nextItems - 1);
    if (nextLen <= limit) {
      selected.add(index);
      selectedCount = nextCount;
      selectedChars = nextChars;
      omittedRuns = nextRuns;
    }
  }
  // 不允许预算将首个根因或业务行号整行吞掉；极长单行保留首尾并明确标记。
  for (const { index, priority } of order) {
    if (priority < 90) break;
    if (selected.has(index)) continue;
    for (const other of [...selected]) {
      if (lines[other].priority < priority) selected.delete(other);
    }
    selected.add(index);
  }
  let text = renderSelection(lines, selected);
  if (text.length > limit) {
    // 极小预算无法同时容纳所有证据时，按重要性给各行分配空间，行号后缀保留。
    const indices = [...selected].sort((a, b) => a - b);
    const overhead = Math.max(30, (indices.length + 1) * 18);
    const budget = Math.max(20, Math.floor((limit - overhead) / Math.max(1, indices.length)));
    const shortened = lines.map((line, index) => selected.has(index) && line.text.length > budget
      ? { ...line, text: sliceText(line.text, Math.max(1, budget - 32)) + '…' + line.text.slice(-Math.min(30, Math.floor(budget / 2))) } : line);
    text = renderSelection(shortened, selected);
    if (text.length > limit) text = sliceText(text, limit - 16) + '\n[... 已截断 ...]';
  }
  return { text, dropped: lines.filter((line, index) => line.original && !selected.has(index)).length, truncated: true };
}

function compressionResult(raw: string, compressed: string, droppedLines: number, truncated: boolean, summaryLine?: string): OutputCompressionResult {
  return { compressed, originalChars: raw.length, compressedChars: compressed.length,
    savedPercent: raw.length ? Math.max(0, Math.round((1 - compressed.length / raw.length) * 1000) / 10) : 0,
    droppedLines, truncated, summaryLine };
}

/** 折叠通过项和框架堆栈，优先保留首次错误、业务位置及最终汇总。 */
export function compressCheckOutput(raw: string, maxChars = 4000): OutputCompressionResult {
  const source = stripAnsi(raw).split('\n');
  if (source.at(-1) === '') source.pop();
  const output: OutputLine[] = [];
  const seenErrors = new Set<string>();
  const firstError = source.findIndex((line) => ERROR_LINE.test(line) && !SUMMARY.test(line));
  const firstCause = source.findIndex((line) => /Caused by:/.test(line));
  const firstFrame = source.findIndex((line, index) => index >= Math.max(0, firstError) && SOURCE_LINE.test(line) && !FRAMEWORK.test(line));
  const summaries = source.map((line, index) => SUMMARY.test(line) ? index : -1).filter((index) => index >= 0).slice(-6);
  let pendingKind: 'info' | 'framework' | undefined;
  let pendingCount = 0;
  let dropped = 0;
  const flush = (): void => {
    if (pendingCount) output.push({ text: pendingKind === 'framework' ? `[... ${pendingCount} framework frames omitted]` : `[... ${pendingCount} passing/info lines collapsed]`, priority: 0, original: false });
    pendingCount = 0;
    pendingKind = undefined;
  };
  for (let index = 0; index < source.length; index += 1) {
    const line = source[index];
    const error = ERROR_LINE.test(line);
    const framework = FRAMEWORK.test(line) && !/Caused by:|\b(?:Error|Exception):/.test(line);
    const summary = summaries.includes(index);
    const duplicate = error && seenErrors.has(line.trim()) && !summary;
    if (error) seenErrors.add(line.trim());
    const kind = framework ? 'framework' : (!error && !summary && (infoNoise(line) || !line.trim())) || duplicate ? 'info' : undefined;
    if (kind) {
      if (pendingKind !== kind) flush();
      pendingKind = kind;
      pendingCount += 1;
      dropped += 1;
      continue;
    }
    flush();
    const critical = index === firstError || index === firstCause || index === firstFrame;
    const priority = critical ? 100 : summary ? 90 : SOURCE_LINE.test(line) ? 85 : error ? 80 : Math.abs(index - firstError) <= 2 ? 70 : 10;
    output.push({ text: line, priority, original: true });
  }
  flush();
  const fitted = fitOutput(output, clamp(maxChars, 4000, 200));
  return compressionResult(raw, fitted.text, dropped + fitted.dropped, fitted.truncated, summaries.length ? source[summaries.at(-1)!] : undefined);
}

function diffPath(block: string[]): string {
  const file = block.find((line) => line.startsWith('+++ ') && !line.includes('/dev/null'))?.slice(4)
    ?? block.find((line) => line.startsWith('--- '))?.slice(4) ?? block[0].replace(/^diff --git .*? b\//, '');
  let path = file.split('\t')[0];
  if (path.startsWith('"')) { try { path = JSON.parse(path) as string; } catch { path = path.replace(/^"|"$/g, ''); } }
  return path.replace(/^[ab]\//, '').replace(/\\/g, '/');
}

function noisyDiff(path: string): boolean {
  return /(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|poetry\.lock|uv\.lock)$/.test(path)
    || /(?:^|\/)(?:dist|build|out|\.next|coverage|target)\//.test(path) || /(?:\.lock|\.min\.(?:js|css)|\.map|\.snap)$/.test(path);
}

/** 锁文件和生成物只返回变更行数，业务文件保留原始差异。 */
export function compressGitDiff(raw: string, maxChars = 6000): OutputCompressionResult {
  const clean = stripAnsi(raw);
  const blocks = clean.split(/(?=^diff --git )/m).filter(Boolean);
  const output: OutputLine[] = [];
  let dropped = 0;
  let shortened = false;
  let filtered = 0;
  for (const text of blocks) {
    const lines = text.replace(/\n$/, '').split('\n');
    if (lines[0].startsWith('diff --git ') && noisyDiff(diffPath(lines))) {
      const added = lines.filter((line) => line.startsWith('+') && !line.startsWith('+++')).length;
      const removed = lines.filter((line) => line.startsWith('-') && !line.startsWith('---')).length;
      output.push({ text: `${lines[0]} [filtered noise: +${added}/-${removed} lines]`, priority: 1, original: false });
      dropped += Math.max(0, lines.length - 1);
      filtered += 1;
      continue;
    }
    for (const line of lines) {
      const value = line.length > 500 ? sliceText(line, 430) + '…[长行已截断]…' + line.slice(-50) : line;
      shortened ||= value !== line;
      output.push({ text: value, priority: line.startsWith('diff --git ') || line.startsWith('@@') ? 30 : 20, original: true });
    }
  }
  const fitted = fitOutput(output, clamp(maxChars, 6000, 200));
  return compressionResult(raw, fitted.text, dropped + fitted.dropped, shortened || fitted.truncated, `已过滤 ${filtered} 个生成物或锁文件差异块`);
}

function fingerprint(message: string): string {
  return redactSecrets(message).toLowerCase()
    .replace(/\d{4}-\d{2}-\d{2}[t ][\d:.+-]+z?/gi, '<时间>')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<标识>')
    .replace(/\b0x[0-9a-f]+\b/gi, '<地址>').replace(/\d+(?:\.\d+)*/g, '<数值>').replace(/\s+/g, ' ').trim();
}

function errorKind(message: string): ErrorKind {
  if (/\b503\b|service unavailable|overloaded|\bUNAVAILABLE\b/i.test(message)) return 'upstream_503';
  if (/\b429\b|too many requests|rate[ _-]?limit|RESOURCE_EXHAUSTED/i.test(message)) return 'rate_limit';
  if (/timeout|timed out|ETIMEDOUT|ECONNRESET|\b504\b|deadline exceeded/i.test(message)) return 'timeout';
  return 'same_error';
}

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function textOf(value: unknown, depth = 0): string {
  if (depth > 6 || value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value).slice(0, 16000);
  if (Array.isArray(value)) return value.map((item) => textOf(item, depth + 1)).join(' ').slice(0, 16000);
  const record = object(value);
  return record ? ['error', 'message', 'text', 'content', 'output', 'result', 'code', 'statusCode'].map((key) => textOf(record[key], depth + 1)).filter(Boolean).join(' ').slice(0, 16000) : '';
}

function timestamp(record: Record<string, unknown>): number | null {
  const raw = record.timestampMs ?? record.timestamp ?? record.created_at;
  if (typeof raw === 'number' || (typeof raw === 'string' && /^\d+(?:\.\d+)?$/.test(raw))) {
    const numeric = Number(raw);
    return Number.isFinite(numeric) ? numeric * (record.timestampMs === undefined && numeric < 100_000_000_000 ? 1000 : 1) : null;
  }
  const parsed = typeof raw === 'string' ? Date.parse(raw) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function parseEvent(value: unknown, anchor: string): TranscriptEvent | undefined {
  const outer = object(value);
  if (!outer) return undefined;
  const record = { ...outer, ...(object(outer.payload) ?? {}) };
  const type = String(record.type ?? '').toLowerCase();
  const role = String(record.role ?? record.source ?? '').toLowerCase();
  if (role === 'user' || role === 'system' || type === 'user_input') return undefined;
  const status = String(record.status ?? record.level ?? '').toLowerCase();
  const code = Number(record.statusCode ?? (typeof record.status === 'number' ? record.status : object(record.error)?.code));
  const message = stripAnsi(textOf(record));
  const kind = errorKind(`${code || ''} ${message}`);
  const failure = Boolean(record.error) || record.is_error === true || /error|failed|failure/.test(type)
    || /^(?:error|failed|failure|fatal)$/.test(status) || code >= 400;
  const request = /(?:^|[_-])request(?:$|[_-])/.test(type) || /^(?:pending|started|running)$/.test(status);
  const response = role === 'assistant' || role === 'model' || role === 'tool' || /response|result|completion/.test(type);
  const success = /^(?:ok|success|succeeded|done|completed)$/.test(status) || (code >= 200 && code < 300);
  // 用户文本已排除；普通事件只有明确失败信号或响应中的错误格式才进入失败序列。
  const textualFailure = !request && !success && (kind !== 'same_error' || ((response || !type) && /\b(?:Error:|\w*Exception\b|command failed|exit code [1-9])/.test(message)));
  const state = failure || textualFailure ? 'error' : request ? 'request' : success || response ? 'success' : undefined;
  if (!state) return undefined;
  const sample = message || (code ? `请求状态码 ${code}` : state === 'error' ? '请求返回错误' : '请求完成');
  // 仅错误事件需要脱敏指纹，成功/请求行跳过高开销正则脱敏
  return {
    state,
    kind,
    message: sample,
    fingerprint: state === 'error' ? fingerprint(sample) : '',
    timestampMs: timestamp(record),
    anchor,
    requestId: String(record.requestId ?? record.request_id ?? object(record.request)?.id ?? '')
  };
}

function safeTranscript(path: string): string | undefined {
  try {
    const absolute = resolve(path);
    let current = parse(absolute).root;
    for (const part of absolute.slice(current.length).split(sep).filter(Boolean)) {
      current = join(current, part);
      const stat = lstatSync(current);
      const systemAlias = process.platform === 'darwin' && ['/var', '/tmp', '/etc'].includes(current) && realpathSync(current) === `/private${current}`;
      if ((stat.isSymbolicLink() && !systemAlias) || isSensitiveFilePath(current).sensitive) return undefined;
    }
    return lstatSync(absolute).isFile() ? realpathSync(absolute) : undefined;
  } catch { return undefined; }
}

function readEvents(path: string, maxBytes: number): TranscriptEvent[] {
  const real = safeTranscript(path);
  const tail = real ? readFileTailUtf8(real, maxBytes) : null;
  if (!tail) return [];
  const events: TranscriptEvent[] = [];
  let offset = tail.size - Buffer.byteLength(tail.content, 'utf8');
  for (const line of tail.content.split('\n')) {
    try {
      const event = parseEvent(JSON.parse(line), `${real}:${offset}`);
      if (event) events.push(event);
    } catch { /* 尾部半行或损坏记录不构成请求，也不冒充成功响应。 */ }
    offset += Buffer.byteLength(line, 'utf8') + 1;
  }
  return events;
}

/** 逆序按行扫描尾部，遇首个成功响应或不同类型错误立即短路，避免解析数百 KB 正常历史。 */
function scanTailRetryStorm(
  real: string,
  tail: { content: string; size: number }
): { latest?: TranscriptEvent; first?: TranscriptEvent; consecutiveCount: number; terminated: boolean } {
  const lines = tail.content.split('\n');
  let cursor = tail.size;
  let latest: TranscriptEvent | undefined;
  let first: TranscriptEvent | undefined;
  let consecutiveCount = 0;
  let terminated = false;
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];
    if (index < lines.length - 1) cursor -= 1;
    cursor -= Buffer.byteLength(line, 'utf8');
    if (!line.trim()) continue;
    let event: TranscriptEvent | undefined;
    try {
      event = parseEvent(JSON.parse(line), `${real}:${cursor}`);
    } catch {
      continue;
    }
    if (!event || event.state === 'request') continue;
    if (event.state === 'success') { terminated = true; break; }
    latest ??= event;
    if (event.kind !== latest.kind || (event.kind === 'same_error' && event.fingerprint !== latest.fingerprint)) {
      terminated = true;
      break;
    }
    first = event;
    consecutiveCount += 1;
  }
  return { latest, first, consecutiveCount, terminated };
}

/** 同类连续失败形成风暴，成功响应会切断计数；起始字节锚点保证重复检查去重。 */
export function detectRetryStorm(
  transcriptPath: string,
  threshold = 3,
  preloadedTail?: { content: string; size: number; truncated?: boolean } | null
): RetryStormStatus {
  const limit = clamp(threshold, 3, 2, 8);
  const result: RetryStormStatus = { detected: false, consecutiveCount: 0, threshold: limit, errorKind: 'none', signature: '', sampleMessage: '', lastErrorAtMs: null, advice: '未发现达到阈值的连续失败。' };
  const real = safeTranscript(transcriptPath);
  if (!real) return result;
  let scanned: { latest?: TranscriptEvent; first?: TranscriptEvent; consecutiveCount: number; terminated: boolean };
  if (preloadedTail) {
    scanned = scanTailRetryStorm(real, preloadedTail);
    // 仅当预读 96KB 窗口被截断且整段连续报错未能找到起始边界时，才扩大读取 512KB
    if (preloadedTail.truncated && !scanned.terminated) {
      const fullTail = readFileTailUtf8(real, 512 * 1024);
      if (fullTail) scanned = scanTailRetryStorm(real, fullTail);
    }
  } else {
    const tail = readFileTailUtf8(real, 512 * 1024);
    if (!tail) return result;
    scanned = scanTailRetryStorm(real, tail);
  }
  const { latest, first, consecutiveCount } = scanned;
  result.consecutiveCount = consecutiveCount;
  if (!latest || !first) return result;
  result.errorKind = latest.kind;
  result.sampleMessage = sliceText(redactSecrets(latest.message), 500);
  result.lastErrorAtMs = latest.timestampMs;
  result.detected = result.consecutiveCount >= limit;
  if (result.detected) {
    result.signature = `${latest.kind}:${createHash('sha256').update(`${latest.kind}:${first.fingerprint}:${first.anchor}`).digest('hex').slice(0, 10)}`;
    result.advice = latest.kind === 'rate_limit' ? '请暂停自动重试，等待限流窗口恢复，并降低请求并发。'
      : latest.kind === 'upstream_503' ? '上游连续不可用，请暂停重试并稍后手动确认服务恢复，避免继续消耗配额。'
        : latest.kind === 'timeout' ? '请暂停重试，检查网络与服务状态，再以单次请求验证恢复。' : '相同错误反复出现，请先检查首个错误和请求参数，修正原因后再重试。';
  }
  return result;
}

/** 只统计可确定时间窗口的事件，请求与其响应成对时只计一次。 */
export function computeUpstreamHealthPulse(transcriptPaths: string[], windowMinutes = 30, nowMs = Date.now()): UpstreamHealthPulse {
  const minutes = clamp(windowMinutes, 30, 1, 1440);
  const now = Number.isFinite(nowMs) ? nowMs : Date.now();
  const result: UpstreamHealthPulse = { windowMinutes: minutes, checkedAtMs: now, status: 'unknown', totalRequests: 0, errorCount: 0, error503Count: 0, timeoutCount: 0, errorRatePercent: 0, recentEvents: [] };
  const seen = new Set<string>();
  for (const path of [...new Set(transcriptPaths)]) {
    if (seen.size >= 40) break;
    const real = safeTranscript(path);
    if (!real || seen.has(real)) continue;
    seen.add(real);
    const pending = new Set<string>();
    let anonymousPending = 0;
    for (const event of readEvents(real, 256 * 1024)) {
      const time = event.timestampMs;
      if (time === null || time < now - minutes * 60_000 || time > now + 60_000) continue;
      if (event.state === 'request') {
        if (event.requestId && pending.has(event.requestId)) continue;
        if (event.requestId) pending.add(event.requestId); else anonymousPending += 1;
        result.totalRequests += 1;
        continue;
      }
      if (event.requestId && pending.delete(event.requestId)) { /* 已有请求的终态不重复计数。 */ }
      else if (!event.requestId && anonymousPending > 0) anonymousPending -= 1;
      else result.totalRequests += 1;
      if (event.state !== 'error') continue;
      result.errorCount += 1;
      if (event.kind === 'upstream_503') result.error503Count += 1;
      if (event.kind === 'timeout') result.timeoutCount += 1;
      result.recentEvents.push({ timestampMs: time, kind: event.kind === 'upstream_503' ? '503' : event.kind === 'same_error' ? 'error' : event.kind, summary: sliceText(redactSecrets(event.message), 300) });
    }
  }
  result.recentEvents = result.recentEvents.sort((a, b) => b.timestampMs - a.timestampMs).slice(0, 20);
  result.errorRatePercent = result.totalRequests ? Math.round(result.errorCount / result.totalRequests * 1000) / 10 : 0;
  if (result.totalRequests) result.status = result.error503Count >= 3 || (result.totalRequests >= 4 && result.errorRatePercent >= 50) ? 'outage'
    : result.errorCount >= 2 || result.errorRatePercent >= 20 ? 'degraded' : 'healthy';
  return result;
}
