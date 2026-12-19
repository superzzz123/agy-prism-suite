// Codex 实时任务视图共享渲染与本地 SSE 流连接器
// - 右侧 Codex 专属分栏（codex-live.html aux_pane 模式，方案 1）：顶部多轮切页 + 阶段总结正文 + 聚合灰字活动行 + 原位审批 + 底栏纠偏/追问
// - Prism 看板总览页签（codex-live.html board 模式）：保留双栏任务列表与完整详情视图

import type {
  CodexBinaryStatus,
  CodexFileChangeEntry,
  CodexModelOption,
  CodexPendingApproval,
  CodexReasoningEffort,
  CodexRunSnapshot,
  CodexRunStatus,
  CodexRunSummary,
  CodexTimelineItem
} from '../shared/types.js';

export type CodexDetailMode = 'concise' | 'detailed';

export interface CodexStreamConfig {
  origin: string;
  token: string;
}

export function getInjectedCodexStreamConfig(): CodexStreamConfig | null {
  const g = globalThis as unknown as { __PRISM_CODEX_STREAM__?: unknown };
  const raw = g.__PRISM_CODEX_STREAM__;
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.origin === 'string' && rec.origin.startsWith('http://127.0.0.1:') && typeof rec.token === 'string' && rec.token.length >= 16) {
    return { origin: rec.origin, token: rec.token };
  }
  return null;
}

export function isRunActive(status: CodexRunStatus): boolean {
  return status === 'starting' || status === 'running' || status === 'waiting_approval';
}

export function formatCodexElapsed(startedAtMs: number, completedAtMs?: number | null, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor(((completedAtMs ?? nowMs) - startedAtMs) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const min = Math.floor(diffSec / 60);
  const sec = diffSec % 60;
  return `${min}m ${String(sec).padStart(2, '0')}s`;
}

/** 运行中顶栏使用的等宽时钟格式（如 00:39 / 02:14 / 1:05:12）。 */
export function formatCodexClock(startedAtMs: number, completedAtMs?: number | null, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor(((completedAtMs ?? nowMs) - startedAtMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const min = Math.floor((diffSec % 3600) / 60);
  const sec = diffSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/** 剥离 /bin/zsh -lc "..." 等外壳，让步骤行里的命令展示干净直观。 */
export function formatCompactCommandLabel(raw: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  const unwrapped = s.replace(/^(?:\/bin\/(?:z|ba)?sh|(?:z|ba)?sh)\s+-[a-z]*c\s+(['"])([\s\S]*)\1$/i, '$2').trim();
  const firstLine = (unwrapped || s).split(/\r?\n/).find((line) => line.trim())?.trim() || unwrapped || s;
  return firstLine.length > 140 ? `${firstLine.slice(0, 139)}…` : firstLine;
}

/** 从 unified diff 中统计真实新增/删除行数（排除 +++ / --- 文件头）。 */
export function countUnifiedDiffLines(diff?: string): { add: number; del: number } {
  if (!diff) return { add: 0, del: 0 };
  let add = 0;
  let del = 0;
  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith('+') && !line.startsWith('+++')) add += 1;
    else if (line.startsWith('-') && !line.startsWith('---')) del += 1;
  }
  return { add, del };
}

/** 提取终端输出的尾部若干行，避免超长日志拖慢对话页。 */
export function tailTerminalOutput(output: string, maxLines = 10, maxChars = 1600): string {
  const trimmed = (output || '').replace(/\s+$/, '');
  if (!trimmed) return '';
  const lines = trimmed.split(/\r?\n/);
  const sliced = lines.length > maxLines ? lines.slice(lines.length - maxLines) : lines;
  const joined = sliced.join('\n');
  const clipped = joined.length > maxChars ? joined.slice(joined.length - maxChars) : joined;
  return lines.length > maxLines ? `… (已省略前 ${lines.length - maxLines} 行)\n${clipped}` : clipped;
}

/** 过滤历史非拒绝审批刷屏项，整理出思考摘要、步骤流与流式/最终答复。 */
export function selectVisibleTimelineItems(items: readonly CodexTimelineItem[]): {
  latestThought: CodexTimelineItem | null;
  preambleMessage: CodexTimelineItem | null;
  steps: CodexTimelineItem[];
  streamingReply: CodexTimelineItem | null;
} {
  let latestThought: CodexTimelineItem | null = null;
  let preambleMessage: CodexTimelineItem | null = null;
  let streamingReply: CodexTimelineItem | null = null;
  const steps: CodexTimelineItem[] = [];

  for (const item of items) {
    if (item.kind === 'approval') {
      if (item.status === 'declined') steps.push(item);
      continue;
    }
    if (item.kind === 'reasoning') {
      if ((item.text || '').trim()) latestThought = item;
      continue;
    }
    if (item.kind === 'message') {
      if ((item.text || '').trim()) {
        if (!preambleMessage && steps.length === 0) preambleMessage = item;
        streamingReply = item;
      }
      continue;
    }
    steps.push(item);
  }
  return { latestThought, preambleMessage, steps, streamingReply };
}

export function formatCodexTokens(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

export function formatCodexStatusMeta(
  status: CodexRunStatus,
  isEn = false
): { label: string; tone: 'live' | 'warn' | 'ok' | 'err' | 'muted' } {
  switch (status) {
    case 'starting':
      return { label: isEn ? 'Starting' : '启动中', tone: 'live' };
    case 'running':
      return { label: isEn ? 'Running' : '运行中', tone: 'live' };
    case 'waiting_approval':
      return { label: isEn ? 'Approval needed' : '等待审批', tone: 'warn' };
    case 'completed':
      return { label: isEn ? 'Completed' : '已完成', tone: 'ok' };
    case 'interrupted':
      return { label: isEn ? 'Stopped' : '已中止', tone: 'muted' };
    case 'failed':
      return { label: isEn ? 'Failed' : '执行失败', tone: 'err' };
  }
}

export function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 保护文件名末尾若干字符与扩展名不被窄栏尴尬折断（如避免 `.ts` 单独换行）。 */
export function splitPathTail(label: string): [string, string] {
  const s = String(label || '');
  const m = /[\p{L}\p{N}_-]{0,5}\.[a-z0-9]{1,10}$/iu.exec(s);
  return m ? [s.slice(0, m.index), m[0]] : [s, ''];
}

function renderPathLabelHtml(label: string): string {
  const [head, tail] = splitPathTail(label);
  return tail
    ? `${escapeHtml(head)}<span class="cdx-path-tail">${escapeHtml(tail)}</span>`
    : escapeHtml(head);
}

function normalizeMarkdownLocalPath(rawHref: string, cwd: string): string | null {
  const clean = rawHref.trim();
  if (!clean || clean.startsWith('#')) return null;
  // 拦截除 file:// 与 Windows 盘符外的任何 URI scheme（如 javascript:/data:/mailto:）
  if (/^[a-z][a-z0-9+.-]*:/i.test(clean) && !/^file:/i.test(clean) && !/^[A-Za-z]:[\\/]/.test(clean)) {
    return null;
  }
  const stripped = clean
    .replace(/^file:\/\/\/(?=[A-Za-z]:\/)/i, '')
    .replace(/^file:\/\//i, '')
    .replace(/#.*$/, '')
    .replace(/:(\d+)(?::\d+)?$/, '')
    .trim();
  if (!stripped) return null;
  let decoded = stripped;
  try {
    decoded = decodeURIComponent(stripped);
  } catch {
    decoded = stripped;
  }
  return resolveInlineFilePath(decoded, cwd);
}

function renderMarkdownInline(raw: string, cwd: string): string {
  const tokenRe = /`([^`\n]+)`|\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*/g;
  let out = '';
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(raw)) !== null) {
    if (m.index > lastIdx) {
      out += escapeHtml(raw.slice(lastIdx, m.index));
    }
    if (m[1] !== undefined) {
      out += `<code class="cdx-inline-code">${escapeHtml(m[1])}</code>`;
    } else if (m[2] !== undefined && m[3] !== undefined) {
      const label = m[2];
      const href = m[3].trim();
      if (/^https?:\/\//i.test(href)) {
        out += `<a class="cdx-md-link" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
      } else {
        const localPath = normalizeMarkdownLocalPath(href, cwd);
        if (localPath) {
          out += `<button type="button" class="cdx-md-file-pill" data-open-file="${escapeHtml(localPath)}" title="${escapeHtml(localPath)}">${renderPathLabelHtml(label)}</button>`;
        } else {
          out += escapeHtml(label);
        }
      }
    } else if (m[4] !== undefined) {
      out += `<strong>${escapeHtml(m[4])}</strong>`;
    }
    lastIdx = tokenRe.lastIndex;
  }
  if (lastIdx < raw.length) {
    out += escapeHtml(raw.slice(lastIdx));
  }
  return out;
}

function parseMdTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function isMdTableRow(line: string): boolean {
  const t = line.trim();
  return t.length > 2 && t.includes('|') && (t.startsWith('|') || t.endsWith('|') || t.split('|').length >= 3);
}

function isMdTableSeparator(line: string): boolean {
  const t = line.trim();
  if (!isMdTableRow(t)) return false;
  const cells = parseMdTableCells(t);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

/** 轻量安全 Markdown 渲染（支持代码块、表格、有序/无序列表、行内代码、加粗、安全外链与可点击本地文件胶囊，绝不透传原始 HTML） */
export function renderSafeMarkdown(raw: string, cwd = ''): string {
  const src = String(raw || '').replace(/\r\n/g, '\n');
  if (!src.trim()) return '';
  const blocks = src.split(/(```[\w-]*\n[\s\S]*?```)/g);
  return blocks
    .map((block) => {
      if (block.startsWith('```') && block.endsWith('```')) {
        const firstNl = block.indexOf('\n');
        const lang = firstNl > 3 ? block.slice(3, firstNl).trim() : '';
        const code = firstNl > 0 ? block.slice(firstNl + 1, -3) : block.slice(3, -3);
        const langBadge = lang ? `<span class="cdx-code-lang">${escapeHtml(lang)}</span>` : '';
        return `<pre class="cdx-code-block">${langBadge}<code>${escapeHtml(code)}</code></pre>`;
      }
      const lines = block.split('\n');
      const out: string[] = [];
      let listMode: 'ul' | 'ol' | null = null;
      const closeList = (): void => {
        if (listMode === 'ul') out.push('</ul>');
        else if (listMode === 'ol') out.push('</ol>');
        listMode = null;
      };
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        const trimmed = line.trim();
        if (isMdTableRow(trimmed) && i + 1 < lines.length && isMdTableSeparator(lines[i + 1])) {
          closeList();
          const headers = parseMdTableCells(trimmed);
          i += 2;
          const rows: string[][] = [];
          while (i < lines.length && isMdTableRow(lines[i])) {
            rows.push(parseMdTableCells(lines[i]));
            i += 1;
          }
          i -= 1;
          const thead = `<thead><tr>${headers.map((h) => `<th>${renderMarkdownInline(h, cwd)}</th>`).join('')}</tr></thead>`;
          const tbody = rows.length
            ? `<tbody>${rows
                .map(
                  (r) =>
                    `<tr>${headers
                      .map((_, colIdx) => `<td>${renderMarkdownInline(r[colIdx] ?? '', cwd)}</td>`)
                      .join('')}</tr>`
                )
                .join('')}</tbody>`
            : '';
          out.push(`<div class="cdx-md-table-wrap"><table class="cdx-md-table">${thead}${tbody}</table></div>`);
          continue;
        }
        const ulMatch = /^\s*[-*]\s+(.*)$/.exec(line);
        if (ulMatch) {
          if (listMode !== 'ul') {
            closeList();
            out.push('<ul class="cdx-md-list">');
            listMode = 'ul';
          }
          out.push(`<li>${renderMarkdownInline(ulMatch[1], cwd)}</li>`);
          continue;
        }
        const olMatch = /^\s*\d+\.\s+(.*)$/.exec(line);
        if (olMatch) {
          if (listMode !== 'ol') {
            closeList();
            out.push('<ol class="cdx-md-olist">');
            listMode = 'ol';
          }
          out.push(`<li>${renderMarkdownInline(olMatch[1], cwd)}</li>`);
          continue;
        }
        closeList();
        if (!trimmed) {
          out.push('<div class="cdx-md-gap"></div>');
        } else if (/^#{1,4}\s+/.test(trimmed)) {
          out.push(`<div class="cdx-md-heading">${renderMarkdownInline(trimmed.replace(/^#{1,4}\s+/, ''), cwd)}</div>`);
        } else {
          out.push(`<p class="cdx-md-p">${renderMarkdownInline(line, cwd)}</p>`);
        }
      }
      closeList();
      return out.join('');
    })
    .join('');
}

function renderDiffLines(diff: string): string {
  if (!diff.trim()) return '';
  const lines = diff.replace(/\r\n/g, '\n').split('\n').slice(0, 260);
  return lines
    .map((line) => {
      const cls =
        line.startsWith('+') && !line.startsWith('+++')
          ? 'is-add'
          : line.startsWith('-') && !line.startsWith('---')
            ? 'is-del'
            : line.startsWith('@@')
              ? 'is-hunk'
              : '';
      return `<div class="cdx-diff-line ${cls}">${escapeHtml(line)}</div>`;
    })
    .join('');
}

function renderFileChangesBlock(files: CodexFileChangeEntry[], cwd: string, isEn: boolean): string {
  if (!files || files.length === 0) return '';
  return `<div class="cdx-file-list">${files
    .map((f) => {
      const kindLabel =
        f.kind === 'add' ? (isEn ? 'ADD' : '新增') : f.kind === 'delete' ? (isEn ? 'DEL' : '删除') : isEn ? 'MOD' : '修改';
      const kindCls = f.kind === 'add' ? 'is-add' : f.kind === 'delete' ? 'is-del' : 'is-mod';
      const fullPath = f.path.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(f.path) ? f.path : `${cwd.replace(/\/+$/, '')}/${f.path.replace(/^\/+/, '')}`;
      const diffHtml = f.diff
        ? `<details class="cdx-diff-drawer"><summary>${isEn ? 'View diff' : '查看变更 Diff'}</summary><div class="cdx-diff-body">${renderDiffLines(f.diff)}</div></details>`
        : '';
      return `
        <div class="cdx-file-row">
          <div class="cdx-file-head">
            <span class="cdx-file-badge ${kindCls}">${kindLabel}</span>
            <button type="button" class="cdx-file-link" data-open-file="${escapeHtml(fullPath)}" title="${escapeHtml(fullPath)}">${escapeHtml(f.path)}</button>
          </div>
          ${diffHtml}
        </div>`;
    })
    .join('')}</div>`;
}

function renderApprovalBanner(approval: CodexPendingApproval, runId: string, busy: boolean, isEn: boolean): string {
  const kindTitle =
    approval.kind === 'command'
      ? isEn ? 'Command approval required' : 'Codex 请求执行命令'
      : approval.kind === 'file_change'
        ? isEn ? 'File write approval required' : 'Codex 请求修改文件'
        : isEn ? 'Input required' : 'Codex 请求确认';
  const detail = approval.command || approval.grantRoot || approval.reason || '';
  const disabledAttr = busy ? ' disabled' : '';

  if (approval.kind === 'user_input' && approval.questions && approval.questions.length > 0) {
    const q = approval.questions[0];
    const optionsHtml = q.options && q.options.length > 0
      ? `<div class="cdx-approval-actions">${q.options
          .map(
            (opt) =>
              `<button type="button" class="cdx-btn cdx-btn-primary cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-question-id="${escapeHtml(q.id)}" data-answer="${escapeHtml(opt.label)}"${disabledAttr}>${escapeHtml(opt.label)}</button>`
          )
          .join('')}</div>`
      : '';
    return `
      <div class="cdx-approval-card" role="alert">
        <div class="cdx-approval-head">
          <span class="cdx-approval-dot"></span>
          <span class="cdx-approval-title">${escapeHtml(kindTitle)}</span>
        </div>
        <div class="cdx-approval-detail">${escapeHtml(q.question)}</div>
        ${optionsHtml}
      </div>`;
  }

  return `
    <div class="cdx-approval-card" role="alert">
      <div class="cdx-approval-head">
        <span class="cdx-approval-dot"></span>
        <span class="cdx-approval-title">${escapeHtml(kindTitle)}</span>
      </div>
      ${detail ? `<pre class="cdx-approval-cmd">${escapeHtml(detail)}</pre>` : ''}
      ${approval.reason && approval.reason !== detail ? `<div class="cdx-approval-reason">${escapeHtml(approval.reason)}</div>` : ''}
      <div class="cdx-approval-actions">
        <button type="button" class="cdx-btn cdx-btn-primary cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="accept"${disabledAttr}>${isEn ? 'Allow once' : '允许本次'}</button>
        <button type="button" class="cdx-btn cdx-btn-soft cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="acceptForSession"${disabledAttr}>${isEn ? 'Allow for session' : '本会话放行'}</button>
        <button type="button" class="cdx-btn cdx-btn-danger cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="decline"${disabledAttr}>${isEn ? 'Decline' : '拒绝'}</button>
      </div>
    </div>`;
}

function renderTimelineItem(item: CodexTimelineItem, cwd: string, detailMode: CodexDetailMode, isEn: boolean): string {
  if (detailMode === 'concise' && item.kind === 'tool' && item.status === 'completed') {
    return '';
  }

  if (item.kind === 'reasoning') {
    const body = item.text.trim();
    if (!body) return '';
    const isRunning = item.status === 'running';
    if (detailMode === 'concise' && !isRunning) {
      const firstLine = body.split('\n').find((l) => l.trim()) || body.slice(0, 120);
      return `
        <details class="cdx-item cdx-item-reasoning">
          <summary class="cdx-item-summary">
            <span class="cdx-tag cdx-tag-muted">${isEn ? 'Thinking' : '思考'}</span>
            <span class="cdx-summary-text">${escapeHtml(firstLine.slice(0, 110))}</span>
          </summary>
          <div class="cdx-reasoning-body">${escapeHtml(body)}</div>
        </details>`;
    }
    return `
      <details class="cdx-item cdx-item-reasoning"${isRunning || detailMode === 'detailed' ? ' open' : ''}>
        <summary class="cdx-item-summary">
          <span class="cdx-tag cdx-tag-muted">${isRunning ? (isEn ? 'Thinking…' : '思考中…') : isEn ? 'Thought' : '思考过程'}</span>
          <span class="cdx-summary-text">${escapeHtml(body.split('\n')[0]?.slice(0, 96) || '')}</span>
        </summary>
        <div class="cdx-reasoning-body">${escapeHtml(body)}</div>
      </details>`;
  }

  if (item.kind === 'command') {
    const isRunning = item.status === 'running';
    const exitBadge =
      item.status === 'running'
        ? `<span class="cdx-badge is-live">${isEn ? 'Running' : '执行中'}</span>`
        : item.status === 'failed'
          ? `<span class="cdx-badge is-err">exit ${item.exitCode ?? '!'}</span>`
          : item.status === 'declined'
            ? `<span class="cdx-badge is-warn">${isEn ? 'Declined' : '已拒绝'}</span>`
            : `<span class="cdx-badge is-ok">${item.durationMs ? `${(item.durationMs / 1000).toFixed(1)}s` : 'OK'}</span>`;
    const hasOutput = Boolean(item.output && item.output.trim());
    const openAttr = isRunning || item.status === 'failed' || detailMode === 'detailed' ? ' open' : '';
    return `
      <details class="cdx-item cdx-item-cmd"${openAttr}>
        <summary class="cdx-item-summary">
          <span class="cdx-tag cdx-tag-cmd">$</span>
          <code class="cdx-cmd-title" title="${escapeHtml(item.command || item.title)}">${escapeHtml(item.command || item.title)}</code>
          ${exitBadge}
        </summary>
        ${hasOutput ? `<pre class="cdx-terminal-out">${escapeHtml(item.output || '')}</pre>` : isRunning ? `<div class="cdx-empty-stream">${isEn ? 'Waiting for stdout…' : '等待命令输出…'}</div>` : ''}
      </details>`;
  }

  if (item.kind === 'file_change') {
    const openAttr = detailMode === 'detailed' || item.status === 'running' ? ' open' : '';
    return `
      <details class="cdx-item cdx-item-file"${openAttr}>
        <summary class="cdx-item-summary">
          <span class="cdx-tag cdx-tag-file">${isEn ? 'Files' : '改文件'}</span>
          <span class="cdx-summary-text">${escapeHtml(item.title)}</span>
          <span class="cdx-badge ${item.status === 'failed' ? 'is-err' : item.status === 'running' ? 'is-live' : 'is-ok'}">${item.files?.length ?? 0}</span>
        </summary>
        ${renderFileChangesBlock(item.files || [], cwd, isEn)}
      </details>`;
  }

  if (item.kind === 'message') {
    return `
      <div class="cdx-item cdx-item-message">
        <div class="cdx-msg-head">
          <span class="cdx-tag cdx-tag-accent">Codex</span>
          ${item.status === 'running' ? `<span class="cdx-streaming-pill">${isEn ? 'Streaming…' : '实时输出中…'}</span>` : ''}
        </div>
        <div class="cdx-md-body">${renderSafeMarkdown(item.text, cwd)}</div>
      </div>`;
  }

  if (item.kind === 'steer') {
    return `
      <div class="cdx-item cdx-item-steer">
        <span class="cdx-tag cdx-tag-accent">${isEn ? 'Steer' : '中途纠偏'}</span>
        <span class="cdx-steer-text">${escapeHtml(item.text)}</span>
      </div>`;
  }

  if (item.kind === 'error') {
    return `
      <div class="cdx-item cdx-item-error">
        <span class="cdx-tag cdx-tag-err">${escapeHtml(item.title)}</span>
        <div class="cdx-error-text">${escapeHtml(item.text)}</div>
      </div>`;
  }

  if (item.kind === 'plan') {
    return `
      <details class="cdx-item cdx-item-plan" open>
        <summary class="cdx-item-summary">
          <span class="cdx-tag cdx-tag-muted">${isEn ? 'Plan' : '计划'}</span>
          <span class="cdx-summary-text">${escapeHtml(item.title)}</span>
        </summary>
        <div class="cdx-md-body">${renderSafeMarkdown(item.text, cwd)}</div>
      </details>`;
  }

  if (item.kind === 'approval') {
    if (item.status !== 'declined') return '';
    return `
      <div class="cdx-item cdx-item-tool">
        <span class="cdx-tag cdx-tag-warn">${isEn ? 'Declined' : '已拒绝'}</span>
        <span class="cdx-summary-text">${escapeHtml(item.title)}</span>
      </div>`;
  }

  return `
    <div class="cdx-item cdx-item-tool">
      <span class="cdx-tag cdx-tag-muted">${isEn ? 'Tool' : '工具'}</span>
      <span class="cdx-summary-text">${escapeHtml(item.title)}</span>
    </div>`;
}

export interface RenderCodexRunDetailOpts {
  run: CodexRunSnapshot;
  detailMode: CodexDetailMode;
  actionBusy?: boolean;
  actionFeedback?: string;
  steerDraft?: string;
  isEn?: boolean;
  compactHeader?: boolean;
  nowMs?: number;
}

export function renderCodexRunDetail(opts: RenderCodexRunDetailOpts): string {
  const { run, detailMode, actionBusy = false, actionFeedback = '', steerDraft = '', isEn = false, compactHeader = false, nowMs = Date.now() } = opts;
  const active = isRunActive(run.status);
  const statusMeta = formatCodexStatusMeta(run.status, isEn);
  const elapsed = formatCodexElapsed(run.startedAtMs, run.completedAtMs, nowMs);
  const modelText = run.model && run.model !== 'config.toml' ? run.model : isEn ? 'config.toml' : '沿用本机配置';
  const effortText = run.effort && run.effort !== 'config.toml' ? ` · ${run.effort}` : '';

  const planHtml =
    run.planSteps && run.planSteps.length > 0
      ? `<div class="cdx-plan-strip">
          ${run.planSteps
            .map((step) => {
              const cls = step.status === 'completed' ? 'is-done' : step.status === 'inProgress' ? 'is-now' : 'is-todo';
              const mark = step.status === 'completed' ? '✓' : step.status === 'inProgress' ? '●' : '○';
              return `<div class="cdx-plan-step ${cls}"><span class="cdx-plan-mark">${mark}</span><span>${escapeHtml(step.step)}</span></div>`;
            })
            .join('')}
        </div>`
      : '';

  const timelineHtml =
    run.items.length > 0
      ? run.items.map((it) => renderTimelineItem(it, run.cwd, detailMode, isEn)).filter(Boolean).join('')
      : `<div class="cdx-empty-stream">${active ? (isEn ? 'Connected to codex app-server, waiting for first event…' : '已连接本机 codex app-server，正在等待首个实时事件…') : isEn ? 'No intermediate steps recorded.' : '本次执行暂无过程记录。'}</div>`;

  const approvalHtml = run.pendingApproval ? renderApprovalBanner(run.pendingApproval, run.runId, actionBusy, isEn) : '';
  const errorHtml =
    run.errorMessage && !run.items.some((it) => it.kind === 'error' && it.text === run.errorMessage)
      ? `<div class="cdx-item cdx-item-error"><span class="cdx-tag cdx-tag-err">${isEn ? 'Error' : '失败'}</span><div class="cdx-error-text">${escapeHtml(run.errorMessage)}</div></div>`
      : '';

  const tokenText = run.tokenUsage
    ? `${formatCodexTokens(run.tokenUsage.totalTokens)} tok${run.tokenUsage.cachedInputTokens > 0 ? ` · ${Math.round((run.tokenUsage.cachedInputTokens / Math.max(1, run.tokenUsage.inputTokens)) * 100)}% ${isEn ? 'cache' : '缓存'}` : ''}`
    : '';

  const steerPlaceholder = active
    ? isEn ? 'Steer mid-turn (Enter to inject)…' : '输入中途纠偏指令，回车立即注入 Codex…'
    : isEn ? 'Send follow-up in same Codex thread…' : '沿同一 Codex 上下文继续追问…';

  return `
    <div class="cdx-detail-shell${compactHeader ? ' is-inline' : ''}" data-run-id="${escapeHtml(run.runId)}" data-status="${escapeHtml(run.status)}">
      <header class="cdx-head">
        <div class="cdx-head-main">
          <span class="cdx-status-pill is-${statusMeta.tone}">
            <span class="cdx-status-dot${active ? ' is-pulse' : ''}"></span>
            <span>${escapeHtml(statusMeta.label)}</span>
          </span>
          <span class="cdx-title" title="${escapeHtml(run.title)}">${escapeHtml(run.title)}</span>
        </div>
        <div class="cdx-head-meta">
          <span class="cdx-chip cdx-mono" title="${escapeHtml(run.cwd)}">${escapeHtml(modelText + effortText)}</span>
          <span class="cdx-timer cdx-mono cdx-tabular" data-started-at="${run.startedAtMs}" data-completed-at="${run.completedAtMs ?? ''}">${elapsed}</span>
          <div class="cdx-seg" role="group" aria-label="${isEn ? 'Detail level' : '详略切换'}">
            <button type="button" class="cdx-seg-btn${detailMode === 'concise' ? ' is-active' : ''}" data-detail-mode="concise">${isEn ? 'Compact' : '简洁'}</button>
            <button type="button" class="cdx-seg-btn${detailMode === 'detailed' ? ' is-active' : ''}" data-detail-mode="detailed">${isEn ? 'Full' : '详细'}</button>
          </div>
          ${active ? `<button type="button" class="cdx-btn cdx-btn-danger cdx-btn-xs cdx-stop-btn" data-run-id="${escapeHtml(run.runId)}"${actionBusy ? ' disabled' : ''}>${isEn ? 'Stop' : '中止'}</button>` : ''}
        </div>
      </header>
      <div class="cdx-subbar cdx-mono">
        <span class="cdx-subbar-path" title="${escapeHtml(run.cwd)}">${escapeHtml(run.cwd)}</span>
        <span class="cdx-subbar-stats cdx-tabular">
          ${isEn ? 'Cmd' : '命令'} ${run.commandCount} · ${isEn ? 'Files' : '改文件'} ${run.changedFiles.length}${tokenText ? ` · ${tokenText}` : ''}
        </span>
      </div>
      ${approvalHtml}
      ${planHtml}
      <div class="cdx-stream-scroll" id="cdx-stream-scroll">
        <div class="cdx-prompt-echo">
          <span class="cdx-tag cdx-tag-muted">${isEn ? 'Task' : '指令'}</span>
          <span class="cdx-prompt-text">${escapeHtml(run.prompt)}</span>
        </div>
        ${timelineHtml}
        ${errorHtml}
      </div>
      <footer class="cdx-footer">
        <form class="cdx-steer-form" data-run-id="${escapeHtml(run.runId)}">
          <input
            type="text"
            class="cdx-steer-input"
            value="${escapeHtml(steerDraft)}"
            placeholder="${escapeHtml(steerPlaceholder)}"
            autocomplete="off"
            ${actionBusy ? 'disabled' : ''}
          />
          <button type="submit" class="cdx-btn cdx-btn-primary cdx-btn-xs" ${actionBusy ? 'disabled' : ''}>${active ? (isEn ? 'Steer' : '纠偏') : isEn ? 'Follow up' : '追问'}</button>
        </form>
        ${actionFeedback ? `<div class="cdx-feedback" role="status">${escapeHtml(actionFeedback)}</div>` : ''}
      </footer>
    </div>`;
}

const INLINE_EDIT_SVG =
  '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.5 2.5l2 2L5 13H3v-2l8.5-8.5z"/></svg>';

const INLINE_BOOK_SVG =
  '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.2 3.5h3.6a2.2 2.2 0 0 1 2.2 2.2v7.1a1.7 1.7 0 0 0-1.7-1.7H2.2V3.5z"/><path d="M13.8 3.5h-3.6A2.2 2.2 0 0 0 8 5.7v7.1a1.7 1.7 0 0 1 1.7-1.7h4.1V3.5z"/></svg>';

const INLINE_TERM_SVG =
  '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2.6" width="12" height="10.8" rx="2"/><path d="M5 6.3l2.2 1.9L5 10.1"/><path d="M8.6 10.1h2.4"/></svg>';

const INLINE_AGENTS_SVG =
  '<svg class="cdx-collab-glyphs" width="38" height="14" viewBox="0 0 38 14" fill="none" aria-hidden="true">' +
  '<g transform="translate(7 7)" fill="#60a5fa"><circle cx="0" cy="-3.2" r="2"/><circle cx="3.1" cy="0" r="2"/><circle cx="0" cy="3.2" r="2"/><circle cx="-3.1" cy="0" r="2"/></g>' +
  '<g transform="translate(19 7)" stroke="#f59e0b" stroke-width="1.5" stroke-linecap="round"><path d="M0 -4.2v8.4M-4.2 0h8.4M-3 -3l6 6M3 -3l-6 6"/></g>' +
  '<g transform="translate(31 7)" fill="#f87171"><circle cx="0" cy="-3" r="1.9"/><circle cx="2.9" cy="-1" r="1.9"/><circle cx="1.8" cy="2.6" r="1.9"/><circle cx="-1.8" cy="2.6" r="1.9"/><circle cx="-2.9" cy="-1" r="1.9"/><circle cx="0" cy="0" r="1.2" fill="#fff"/></g>' +
  '</svg>';

export interface CodexNarrativeActivityBlock {
  kind: 'activity';
  id: string;
  items: CodexTimelineItem[];
  readFiles: string[];
  listFilesCount: number;
  searchCodeCount: number;
  commandCount: number;
  webSearchCount: number;
  webOpenCount: number;
  changedFiles: CodexFileChangeEntry[];
  otherToolCount: number;
  declinedCount: number;
  failedCount: number;
  hasRunning: boolean;
  activeLabel: string;
}

export interface CodexNarrativeCollabBlock {
  kind: 'collab';
  id: string;
  items: CodexTimelineItem[];
  agentCount: number;
  runningCount: number;
  completedCount: number;
  erroredCount: number;
  hasRunning: boolean;
  hasSpawn: boolean;
}

export type CodexNarrativeBlock =
  | { kind: 'message'; id: string; item: CodexTimelineItem }
  | { kind: 'steer'; id: string; item: CodexTimelineItem }
  | { kind: 'error'; id: string; item: CodexTimelineItem }
  | CodexNarrativeCollabBlock
  | CodexNarrativeActivityBlock;

function isCollabToolItem(item: CodexTimelineItem): boolean {
  return item.kind === 'tool' && (item.toolKind === 'collab' || item.title.startsWith('子代理协作'));
}

function isWebSearchToolItem(item: CodexTimelineItem): boolean {
  return item.kind === 'tool' && (item.toolKind === 'web_search' || item.title.startsWith('联网搜索'));
}

/** 按时间顺序整理为 Codex 桌面端风格的「阶段汇报段落 + 聚合灰字活动行 + 子智能体协作行」。 */
export function buildCodexNarrativeBlocks(items: readonly CodexTimelineItem[]): {
  blocks: CodexNarrativeBlock[];
  latestThought: CodexTimelineItem | null;
  hasMessage: boolean;
} {
  const blocks: CodexNarrativeBlock[] = [];
  let latestThought: CodexTimelineItem | null = null;
  let hasMessage = false;
  let activeActivity: CodexNarrativeActivityBlock | null = null;
  let activeActivityReadSet = new Set<string>();
  let activeActivityChangedMap = new Map<string, CodexFileChangeEntry>();
  let activeCollab: CodexNarrativeCollabBlock | null = null;
  let activeCollabThreadSet = new Set<string>();

  const flushGroups = (): void => {
    activeActivity = null;
    activeActivityReadSet = new Set<string>();
    activeActivityChangedMap = new Map<string, CodexFileChangeEntry>();
    activeCollab = null;
    activeCollabThreadSet = new Set<string>();
  };

  for (const item of items) {
    if (item.kind === 'approval') {
      if (item.status !== 'declined') continue;
    } else if (item.kind === 'reasoning') {
      if ((item.text || '').trim()) latestThought = item;
      continue;
    } else if (item.kind === 'plan') {
      continue;
    }

    if (item.kind === 'message') {
      if (!(item.text || '').trim()) continue;
      flushGroups();
      hasMessage = true;
      blocks.push({ kind: 'message', id: item.id, item });
      continue;
    }

    if (item.kind === 'steer') {
      flushGroups();
      blocks.push({ kind: 'steer', id: item.id, item });
      continue;
    }

    if (item.kind === 'error') {
      flushGroups();
      blocks.push({ kind: 'error', id: item.id, item });
      continue;
    }

    if (isCollabToolItem(item)) {
      activeActivity = null;
      activeActivityReadSet = new Set<string>();
      activeActivityChangedMap = new Map<string, CodexFileChangeEntry>();
      if (!activeCollab) {
        activeCollab = {
          kind: 'collab',
          id: `collab:${item.id}`,
          items: [],
          agentCount: 0,
          runningCount: 0,
          completedCount: 0,
          erroredCount: 0,
          hasRunning: false,
          hasSpawn: false
        };
        activeCollabThreadSet = new Set<string>();
        blocks.push(activeCollab);
      }
      activeCollab.items.push(item);
      const col = item.collab;
      if (col?.tool === 'spawnAgent' || item.title.includes('spawnAgent')) {
        activeCollab.hasSpawn = true;
      }
      if (col?.receiverThreadIds) {
        for (const tid of col.receiverThreadIds) {
          if (tid) activeCollabThreadSet.add(tid);
        }
      }
      if (item.status === 'running' || (col?.runningCount ?? 0) > 0) {
        activeCollab.hasRunning = true;
      }
      activeCollab.runningCount = Math.max(activeCollab.runningCount, col?.runningCount ?? 0);
      activeCollab.completedCount = Math.max(activeCollab.completedCount, col?.completedCount ?? 0);
      activeCollab.erroredCount = Math.max(activeCollab.erroredCount, col?.erroredCount ?? 0);
      const itemCount = col?.agentCount ?? 1;
      activeCollab.agentCount = Math.max(activeCollab.agentCount, activeCollabThreadSet.size, itemCount);
      continue;
    }

    // 其余工具动作（command / file_change / webSearch / mcp / declined approval）全部聚合进当前活动组
    activeCollab = null;
    activeCollabThreadSet = new Set<string>();
    if (!activeActivity) {
      activeActivity = {
        kind: 'activity',
        id: `act:${item.id}`,
        items: [],
        readFiles: [],
        listFilesCount: 0,
        searchCodeCount: 0,
        commandCount: 0,
        webSearchCount: 0,
        webOpenCount: 0,
        changedFiles: [],
        otherToolCount: 0,
        declinedCount: 0,
        failedCount: 0,
        hasRunning: false,
        activeLabel: ''
      };
      activeActivityReadSet = new Set<string>();
      activeActivityChangedMap = new Map<string, CodexFileChangeEntry>();
      blocks.push(activeActivity);
    }

    activeActivity.items.push(item);
    if (item.status === 'running') {
      activeActivity.hasRunning = true;
      activeActivity.activeLabel =
        item.kind === 'command'
          ? formatCompactCommandLabel(item.command || item.title)
          : item.title;
    } else if (item.status === 'failed') {
      activeActivity.failedCount += 1;
    }

    if (item.kind === 'command') {
      const actions = item.commandActions;
      if (actions && actions.length > 0) {
        let hasUnknown = false;
        for (const act of actions) {
          if (act.type === 'read') {
            const key = (act.path || act.name || act.command || `read_${activeActivityReadSet.size}`).trim();
            if (!activeActivityReadSet.has(key)) {
              activeActivityReadSet.add(key);
              activeActivity.readFiles.push(key);
            }
          } else if (act.type === 'listFiles') {
            activeActivity.listFilesCount += 1;
          } else if (act.type === 'search') {
            activeActivity.searchCodeCount += 1;
          } else {
            hasUnknown = true;
          }
        }
        if (hasUnknown) activeActivity.commandCount += 1;
      } else {
        activeActivity.commandCount += 1;
      }
    } else if (item.kind === 'file_change') {
      for (const f of item.files || []) {
        activeActivityChangedMap.set(f.path, f);
      }
      activeActivity.changedFiles = Array.from(activeActivityChangedMap.values());
    } else if (isWebSearchToolItem(item)) {
      if (item.webSearchActionType === 'openPage') activeActivity.webOpenCount += 1;
      else activeActivity.webSearchCount += 1;
    } else if (item.kind === 'approval' && item.status === 'declined') {
      activeActivity.declinedCount += 1;
    } else {
      activeActivity.otherToolCount += 1;
    }
  }

  return { blocks, latestThought, hasMessage };
}

/** 将一组连续工具动作格式化为 Codex 风格的简洁灰字摘要（如「已读取 2 个文件 · 已列出文件 2 次 · 执行了 10 条命令」）。 */
export function formatActivityGroupSummary(group: CodexNarrativeActivityBlock, isEn: boolean): string {
  const parts: string[] = [];
  if (group.readFiles.length > 0) {
    parts.push(
      isEn
        ? `Read ${group.readFiles.length} ${group.readFiles.length === 1 ? 'file' : 'files'}`
        : `已读取 ${group.readFiles.length} 个文件`
    );
  }
  if (group.listFilesCount > 0) {
    parts.push(
      isEn
        ? `Listed files ${group.listFilesCount}×`
        : `已列出文件 ${group.listFilesCount} 次`
    );
  }
  if (group.searchCodeCount > 0) {
    parts.push(
      isEn
        ? `Searched code ${group.searchCodeCount}×`
        : `已搜索代码 ${group.searchCodeCount} 次`
    );
  }
  if (group.commandCount > 0) {
    parts.push(
      isEn
        ? group.commandCount === 1
          ? 'Ran a command'
          : `Ran ${group.commandCount} commands`
        : group.commandCount === 1
          ? '执行了一条命令'
          : `执行了 ${group.commandCount} 条命令`
    );
  }
  if (group.webSearchCount > 0) {
    parts.push(
      isEn
        ? `Searched web ${group.webSearchCount}×`
        : `已搜索网页 ${group.webSearchCount} 次`
    );
  }
  if (group.webOpenCount > 0) {
    parts.push(
      isEn
        ? `Opened ${group.webOpenCount} ${group.webOpenCount === 1 ? 'page' : 'pages'}`
        : `已浏览网页 ${group.webOpenCount} 次`
    );
  }
  if (group.changedFiles.length > 0) {
    parts.push(
      isEn
        ? `Edited ${group.changedFiles.length} ${group.changedFiles.length === 1 ? 'file' : 'files'}`
        : `已修改 ${group.changedFiles.length} 个文件`
    );
  }
  if (group.otherToolCount > 0) {
    parts.push(
      isEn
        ? `Used ${group.otherToolCount} ${group.otherToolCount === 1 ? 'tool' : 'tools'}`
        : `调用了 ${group.otherToolCount} 个工具`
    );
  }
  if (group.declinedCount > 0) {
    parts.push(
      isEn ? `${group.declinedCount} declined` : `已拒绝 ${group.declinedCount} 项`
    );
  }
  if (parts.length === 0) {
    return isEn ? `${group.items.length} actions` : `执行了 ${group.items.length} 项操作`;
  }
  return parts.join(isEn ? ' · ' : ' · ');
}

export function formatCollabGroupSummary(group: CodexNarrativeCollabBlock, isEn: boolean): string {
  const n = Math.max(1, group.agentCount);
  if (group.hasSpawn || group.hasRunning) {
    return isEn
      ? `${n} ${n === 1 ? 'agent' : 'agents'} started working`
      : `${n} 个智能体 开始工作`;
  }
  if (group.erroredCount > 0) {
    return isEn
      ? `${n} ${n === 1 ? 'agent' : 'agents'} finished (${group.erroredCount} error)`
      : `${n} 个智能体 结束（${group.erroredCount} 项异常）`;
  }
  return isEn
    ? `${n} ${n === 1 ? 'agent' : 'agents'} finished`
    : `${n} 个智能体 已完成`;
}

function shortInlineModelLabel(model?: string): string {
  const m = (model || '').trim();
  if (!m || m === 'config.toml') return '';
  return m.length > 26 ? `${m.slice(0, 25)}…` : m;
}

function shortInlineFileName(filePath: string): string {
  const clean = (filePath || '').replace(/\\/g, '/').replace(/\/+$/, '');
  const parts = clean.split('/');
  return parts[parts.length - 1] || filePath;
}

function resolveInlineFilePath(filePath: string, cwd: string): string {
  if (!filePath) return '';
  if (filePath.startsWith('/') || /^[A-Za-z]:[\\/]/.test(filePath)) return filePath;
  const base = (cwd || '').replace(/\/+$/, '');
  return base ? `${base}/${filePath.replace(/^\.?\//, '')}` : filePath;
}

function renderInlineApprovalBar(approval: CodexPendingApproval, runId: string, busy: boolean, isEn: boolean): string {
  const disabledAttr = busy ? ' disabled' : '';
  if (approval.kind === 'user_input' && approval.questions && approval.questions.length > 0) {
    const q = approval.questions[0];
    const opts = (q.options || [])
      .map(
        (opt) =>
          `<button type="button" class="tl-btn tl-btn-primary cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-question-id="${escapeHtml(q.id)}" data-answer="${escapeHtml(opt.label)}"${disabledAttr}>${escapeHtml(opt.label)}</button>`
      )
      .join('');
    return `
      <div class="tl-approval" role="alert">
        <div class="tl-approval-text">${escapeHtml(q.question)}</div>
        <div class="tl-approval-btns">${opts}</div>
      </div>`;
  }

  const prefix =
    approval.kind === 'command'
      ? isEn ? 'Confirm command: ' : '需要确认命令：'
      : isEn ? 'Confirm file write: ' : '需要确认写文件：';
  const rawDetail = approval.command
    ? formatCompactCommandLabel(approval.command)
    : approval.grantRoot || approval.reason || '';
  const extraReason =
    approval.reason && approval.reason !== approval.command && approval.reason !== rawDetail
      ? `<div class="tl-approval-reason">${escapeHtml(approval.reason)}</div>`
      : '';

  return `
    <div class="tl-approval" role="alert">
      <div class="tl-approval-body">
        <div class="tl-approval-text">
          <span>${prefix}</span>${rawDetail ? `<code class="tl-approval-code cdx-mono" title="${escapeHtml(approval.command || rawDetail)}">${escapeHtml(rawDetail)}</code>` : ''}
        </div>
        ${extraReason}
      </div>
      <div class="tl-approval-btns">
        <button type="button" class="tl-btn tl-btn-primary cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="accept"${disabledAttr}>${isEn ? 'Allow' : '允许'}</button>
        <button type="button" class="tl-btn tl-btn-ghost cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="acceptForSession"${disabledAttr}>${isEn ? 'Session' : '本会话'}</button>
        <button type="button" class="tl-btn tl-btn-ghost cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="decline"${disabledAttr}>${isEn ? 'Decline' : '拒绝'}</button>
      </div>
    </div>`;
}

function renderInlineStepRow(
  item: CodexTimelineItem,
  cwd: string,
  expandedItemIds: ReadonlySet<string>,
  isEn: boolean
): string {
  if (item.kind === 'command') {
    const running = item.status === 'running';
    const failed = item.status === 'failed';
    const declined = item.status === 'declined';
    const cmdLabel = formatCompactCommandLabel(item.command || item.title);
    const hasOut = Boolean(item.output && item.output.trim());
    const userToggled = expandedItemIds.has(item.id);
    const defaultOpen = running || failed;
    const open = hasOut && (defaultOpen ? !userToggled : userToggled);
    const iconCls = running ? 'is-run' : failed ? 'is-err' : declined ? 'is-warn' : 'is-ok';
    const iconGlyph = running ? '●' : failed ? '✕' : declined ? '!' : '✓';
    const durText = running
      ? isEn ? 'Running…' : '运行中…'
      : failed
        ? `exit ${item.exitCode ?? '!'}`
        : declined
          ? isEn ? 'Declined' : '已拒绝'
          : item.durationMs
            ? `${(item.durationMs / 1000).toFixed(1)}s`
            : '✓';
    const durCls = running ? 'is-live' : failed ? 'is-err' : '';
    const maxLines = !defaultOpen && userToggled ? 28 : 6;
    const maxChars = !defaultOpen && userToggled ? 3200 : 1200;

    const rowInner = `
          <span class="tl-step-left">
            <span class="tl-icon ${iconCls}">${iconGlyph}</span>
            <span class="tl-cmd cdx-mono">${escapeHtml(cmdLabel)}</span>
          </span>
          <span class="tl-dur cdx-mono cdx-tabular ${durCls}">${escapeHtml(durText)}</span>`;

    return `
      <div class="tl-step">
        ${
          hasOut
            ? `<button type="button" class="tl-step-row${running ? ' is-active' : ''}" data-tl-item-toggle="${escapeHtml(item.id)}" aria-expanded="${open ? 'true' : 'false'}" title="${escapeHtml(item.command || item.title)}">${rowInner}</button>`
            : `<div class="tl-step-row${running ? ' is-active' : ''}" title="${escapeHtml(item.command || item.title)}">${rowInner}</div>`
        }
        ${open ? `<pre class="tl-term cdx-mono${!defaultOpen && userToggled ? ' is-expanded' : ''}" data-tl-term="${escapeHtml(item.id)}">${escapeHtml(tailTerminalOutput(item.output || '', maxLines, maxChars))}</pre>` : ''}
      </div>`;
  }

  if (item.kind === 'file_change') {
    const files = item.files || [];
    const chips = files
      .map((f) => {
        const abs = resolveInlineFilePath(f.path, cwd);
        const counts = countUnifiedDiffLines(f.diff);
        const countHtml =
          counts.add || counts.del
            ? `${counts.add ? `<span class="tl-diff-add cdx-mono">+${counts.add}</span>` : ''}${counts.del ? `<span class="tl-diff-del cdx-mono">-${counts.del}</span>` : ''}`
            : '';
        return `<button type="button" class="tl-file-chip" data-open-file="${escapeHtml(abs)}" title="${escapeHtml(f.path)}"><span class="tl-file-name cdx-mono">${escapeHtml(shortInlineFileName(f.path))}</span>${countHtml}</button>`;
      })
      .join('');
    const statusLabel = item.status === 'running' ? (isEn ? 'Writing…' : '写入中…') : isEn ? 'Updated' : '已写入';
    return `
      <div class="tl-step">
        <div class="tl-step-row">
          <span class="tl-step-left">
            <span class="tl-icon is-edit">${INLINE_EDIT_SVG}</span>
            <span class="tl-file-list">${chips || escapeHtml(item.title)}</span>
          </span>
          <span class="tl-dur">${statusLabel}</span>
        </div>
      </div>`;
  }

  if (item.kind === 'steer') {
    return `
      <div class="tl-step">
        <div class="tl-step-row">
          <span class="tl-step-left">
            <span class="tl-icon is-run">↳</span>
            <span class="tl-cmd">${escapeHtml(isEn ? `Steered: ${item.text}` : `已纠偏：${item.text}`)}</span>
          </span>
        </div>
      </div>`;
  }

  if (item.kind === 'error') {
    return `<div class="tl-err-line">${escapeHtml(item.text || item.title)}</div>`;
  }

  if (item.kind === 'approval' && item.status === 'declined') {
    return `
      <div class="tl-step">
        <div class="tl-step-row">
          <span class="tl-step-left">
            <span class="tl-icon is-warn">!</span>
            <span class="tl-cmd">${escapeHtml(item.title)}</span>
          </span>
        </div>
      </div>`;
  }

  if (item.kind === 'plan') {
    return `
      <div class="tl-step">
        <div class="tl-step-row">
          <span class="tl-step-left">
            <span class="tl-icon is-ok">•</span>
            <span class="tl-cmd">${escapeHtml(item.title)}</span>
          </span>
        </div>
      </div>`;
  }

  return `
    <div class="tl-step">
      <div class="tl-step-row">
        <span class="tl-step-left">
          <span class="tl-icon is-ok">✓</span>
          <span class="tl-cmd">${escapeHtml(item.title)}</span>
        </span>
      </div>
    </div>`;
}

const AP_CODEX_ICON_SVG =
  '<svg class="ap-ic" width="20" height="20" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1" aria-hidden="true"><path d="M8 23.1a6 6 0 0 1-4.3-10.3A8.3 8.3 0 0 1 18.6 8a7.6 7.6 0 0 1 1.7 15.1H8Z"/><path d="m9 11.8 3.1 3.15L9 18.1m5.7 0h4.2"/></svg>';

const AP_CHECK_SVG =
  '<svg class="ap-ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

const AP_CLOCK_SVG =
  '<svg class="ap-ic" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6h4"/></svg>';

const AP_SHIELD_SVG =
  '<svg class="ap-ic" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>';

const AP_CHAT_PLUS_SVG =
  '<svg class="ap-ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M12 8v6"/><path d="M9 11h6"/></svg>';

const AP_SEND_SVG =
  '<svg class="ap-ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>';

const AP_CIRCLE_CHECK_SVG =
  '<svg class="ap-ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>';

const AP_COPY_SVG =
  '<svg class="ap-ic" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';

const AP_FILE_SVG =
  '<svg class="ap-ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>';

const AP_SWITCH_SVG =
  '<svg class="ap-ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

function shortRunTabLabel(title: string, fallback: string): string {
  const clean = (title || '')
    .replace(/^验证方案\s*[A-Z][:：]?\s*/i, '')
    .replace(/^实机验收[:：]?\s*/, '')
    .trim();
  if (!clean) return fallback;
  return clean.length > 8 ? `${clean.slice(0, 7)}…` : clean;
}

function renderAuxPaneApprovalCard(approval: CodexPendingApproval, runId: string, busy: boolean, isEn: boolean): string {
  const disabledAttr = busy ? ' disabled' : '';
  if (approval.kind === 'user_input' && approval.questions && approval.questions.length > 0) {
    const q = approval.questions[0];
    const opts = (q.options || [])
      .map(
        (opt) =>
          `<button type="button" class="ap-dec-btn is-primary cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-question-id="${escapeHtml(q.id)}" data-answer="${escapeHtml(opt.label)}"${disabledAttr}>${escapeHtml(opt.label)}</button>`
      )
      .join('');
    return `
      <div class="ap-approval" role="alert">
        <span class="ap-shield">${AP_SHIELD_SVG}</span>
        <div class="ap-approval-text">
          <strong>${escapeHtml(q.question)}</strong>
        </div>
        <div class="ap-decisions">${opts}</div>
      </div>`;
  }

  const heading =
    approval.kind === 'command'
      ? isEn ? 'Allow running command?' : '允许运行此命令？'
      : isEn ? 'Allow editing files?' : '允许修改此文件？';
  const cmdDisplay = approval.command
    ? formatCompactCommandLabel(approval.command)
    : approval.grantRoot || approval.reason || '';
  const extraReason =
    approval.reason && approval.reason !== approval.command && approval.reason !== cmdDisplay
      ? `<div class="ap-approval-reason">${escapeHtml(approval.reason)}</div>`
      : '';

  return `
    <div class="ap-approval" role="alert">
      <span class="ap-shield">${AP_SHIELD_SVG}</span>
      <div class="ap-approval-text">
        <strong>${heading}</strong>
        ${cmdDisplay ? `<samp class="cdx-mono" title="${escapeHtml(approval.command || cmdDisplay)}">${escapeHtml(cmdDisplay)}</samp>` : ''}
        ${extraReason}
      </div>
      <div class="ap-decisions">
        <button type="button" class="ap-dec-btn is-primary cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="accept"${disabledAttr}>${isEn ? 'Allow' : '允许'}</button>
        <button type="button" class="ap-dec-btn cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="acceptForSession"${disabledAttr}>${isEn ? 'Session' : '本会话'}</button>
        <button type="button" class="ap-dec-btn cdx-approve-btn" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="decline"${disabledAttr}>${isEn ? 'Decline' : '拒绝'}</button>
      </div>
    </div>`;
}

function renderNarrativeFeedHtml(opts: {
  run: CodexRunSnapshot;
  expandedGroupIds: ReadonlySet<string>;
  expandedItemIds: ReadonlySet<string>;
  isEn: boolean;
}): { feedHtml: string; thoughtSnippet: string; planLineHtml: string; hasErrorBlock: boolean } {
  const { run, expandedGroupIds, expandedItemIds, isEn } = opts;
  const { blocks, latestThought, hasMessage } = buildCodexNarrativeBlocks(run.items || []);

  const feedHtml = blocks
    .map((block) => {
      if (block.kind === 'message') {
        const isStreaming = block.item.status === 'running';
        return `
          <div class="cdx-narrative${isStreaming ? ' is-streaming' : ''}">
            <div class="cdx-narrative-body">${renderSafeMarkdown(block.item.text, run.cwd)}</div>
          </div>`;
      }

      if (block.kind === 'collab') {
        const isOpen = expandedGroupIds.has(block.id);
        const label = formatCollabGroupSummary(block, isEn);
        const detailHtml = isOpen
          ? `<div class="cdx-act-drawer">${block.items
              .map((it) => {
                const subText = it.collab?.prompt || it.text || it.title;
                const badge = it.status === 'running' ? (isEn ? 'Running…' : '执行中…') : it.status === 'failed' ? (isEn ? 'Failed' : '失败') : '✓';
                return `<div class="tl-step-row"><span class="tl-step-left"><span class="tl-icon ${it.status === 'failed' ? 'is-err' : it.status === 'running' ? 'is-run' : 'is-ok'}">${it.status === 'running' ? '●' : it.status === 'failed' ? '✕' : '✓'}</span><span class="tl-cmd">${escapeHtml(subText)}</span></span><span class="tl-dur cdx-mono">${escapeHtml(badge)}</span></div>`;
              })
              .join('')}</div>`
          : '';
        return `
          <div class="cdx-act-group">
            <button type="button" class="cdx-act-row cdx-collab-row${block.hasRunning ? ' is-running' : ''}" data-tl-group-toggle="${escapeHtml(block.id)}" aria-expanded="${isOpen ? 'true' : 'false'}">
              ${INLINE_AGENTS_SVG}
              <span class="cdx-act-label">${escapeHtml(label)}</span>
              <span class="cdx-act-caret">${isOpen ? '▾' : '▸'}</span>
            </button>
            ${detailHtml}
          </div>`;
      }

      if (block.kind === 'activity') {
        const isOpen = expandedGroupIds.has(block.id);
        const label = formatActivityGroupSummary(block, isEn);
        const iconSvg =
          block.readFiles.length > 0 || block.listFilesCount > 0
            ? INLINE_BOOK_SVG
            : block.changedFiles.length > 0 && block.commandCount === 0 && block.webSearchCount === 0
              ? INLINE_EDIT_SVG
              : INLINE_TERM_SVG;
        const failBadge =
          block.failedCount > 0
            ? `<span class="cdx-act-fail">${isEn ? `${block.failedCount} failed` : `${block.failedCount} 项失败`}</span>`
            : '';
        const liveHint =
          block.hasRunning && block.activeLabel && !isOpen
            ? `<span class="cdx-act-live cdx-mono" title="${escapeHtml(block.activeLabel)}">${escapeHtml(block.activeLabel)}</span>`
            : '';
        const readChipsHtml =
          isOpen && block.readFiles.length > 0
            ? `<div class="ap-read-chips">${block.readFiles
                .slice(0, 12)
                .map((p) => {
                  const fullPath = resolveInlineFilePath(p, run.cwd);
                  return `<button type="button" class="ap-file-chip cdx-mono" data-open-file="${escapeHtml(fullPath)}" title="${escapeHtml(fullPath)}">${AP_FILE_SVG}<span>${renderPathLabelHtml(shortInlineFileName(p))}</span></button>`;
                })
                .join('')}</div>`
            : '';
        const detailHtml = isOpen
          ? `<div class="cdx-act-drawer">${readChipsHtml}${block.items
              .map((it) => renderInlineStepRow(it, run.cwd, expandedItemIds, isEn))
              .join('')}</div>`
          : '';

        return `
          <div class="cdx-act-group">
            <button type="button" class="cdx-act-row${block.hasRunning ? ' is-running' : ''}" data-tl-group-toggle="${escapeHtml(block.id)}" aria-expanded="${isOpen ? 'true' : 'false'}">
              <span class="cdx-act-icon">${iconSvg}</span>
              <span class="cdx-act-label">${escapeHtml(label)}</span>
              ${failBadge}
              ${liveHint}
              <span class="cdx-act-caret">${isOpen ? '▾' : '▸'}</span>
            </button>
            ${detailHtml}
          </div>`;
      }

      if (block.kind === 'steer') {
        return `
          <div class="cdx-steer-echo">
            <span class="tl-icon is-run">↳</span>
            <span>${escapeHtml(isEn ? `Steered: ${block.item.text}` : `已纠偏：${block.item.text}`)}</span>
          </div>`;
      }

      return `<div class="tl-err-line">${escapeHtml(block.item.text || block.item.title)}</div>`;
    })
    .join('');

  const rawThought = !hasMessage ? (latestThought?.text.trim() || '') : '';
  const thoughtSnippet = rawThought.length > 220 ? `${rawThought.slice(0, 219)}…` : rawThought;
  const activePlan = !hasMessage ? (run.planSteps || []).find((p) => p.status === 'inProgress') : null;
  const donePlanCount = (run.planSteps || []).filter((p) => p.status === 'completed').length;
  const planLineHtml = activePlan
    ? `<div class="tl-plan">${isEn ? `Plan (${donePlanCount + 1}/${run.planSteps.length}): ` : `当前计划（${donePlanCount + 1}/${run.planSteps.length}）：`}${escapeHtml(activePlan.step)}</div>`
    : '';
  const hasErrorBlock = blocks.some((b) => b.kind === 'error' && b.item.text === run.errorMessage);

  return { feedHtml, thoughtSnippet, planLineHtml, hasErrorBlock };
}

export interface RenderCodexAuxPaneOpts {
  runs: CodexRunSummary[];
  selectedRunId: string | null;
  run: CodexRunSnapshot | null;
  activeConversationId?: string | null;
  sessionRunIds?: ReadonlySet<string> | null;
  expandedGroupIds?: ReadonlySet<string>;
  expandedItemIds?: ReadonlySet<string>;
  actionBusy?: boolean;
  actionFeedback?: string;
  steerDraft?: string;
  sessionMenuOpen?: boolean;
  sessionSearch?: string;
  isLockedSession?: boolean;
  copiedFeedback?: boolean;
  promptExpanded?: boolean;
  promptCopied?: boolean;
  models?: readonly CodexModelOption[];
  defaultModel?: string;
  defaultEffort?: CodexReasoningEffort;
  modelMenuOpen?: boolean;
  modelsLoading?: boolean;
  loading?: boolean;
  isEn?: boolean;
  nowMs?: number;
}

const FALLBACK_EFFORT_OPTIONS = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'] as const;

function renderAuxModelPicker(opts: {
  run: CodexRunSnapshot | null;
  models: readonly CodexModelOption[];
  defaultModel: string;
  defaultEffort: CodexReasoningEffort;
  menuOpen: boolean;
  modelsLoading: boolean;
  isEn: boolean;
}): string {
  const { run, models, defaultModel, defaultEffort, menuOpen, modelsLoading, isEn } = opts;
  const effectiveModelId = (defaultModel || '').trim();
  const displayModel =
    shortInlineModelLabel(effectiveModelId) ||
    shortInlineModelLabel(run?.model) ||
    (isEn ? 'Auto model' : '默认模型');
  const rawRunEffort = (run?.effort || '').trim();
  const effectiveEffort = defaultEffort && defaultEffort !== 'inherit' ? defaultEffort : '';
  const displayEffort =
    effectiveEffort ||
    (rawRunEffort && rawRunEffort !== 'config.toml' && rawRunEffort !== 'inherit' ? rawRunEffort : '');
  const hasCustomPref = Boolean(effectiveModelId || effectiveEffort);

  const matchedModel =
    models.find((m) => m.id === (effectiveModelId || run?.model || '')) ||
    models.find((m) => m.isDefault) ||
    models[0] ||
    null;
  const effortChoices =
    matchedModel && matchedModel.supportedEfforts.length > 0
      ? matchedModel.supportedEfforts
      : [...FALLBACK_EFFORT_OPTIONS];
  if (effectiveEffort && !effortChoices.includes(effectiveEffort)) {
    effortChoices.push(effectiveEffort);
  }

  const menuHtml = menuOpen
    ? `<div class="ap-model-menu" role="dialog" aria-label="${isEn ? 'Model & reasoning effort' : '模型与思考强度'}">
        <div class="ap-model-menu-head">
          <span>${isEn ? 'Model & Reasoning' : '模型与思考强度'}</span>
          <button type="button" class="ap-menu-refresh" data-ap-models-refresh="1" title="${isEn ? 'Refresh available models' : '刷新本机可用模型'}"${modelsLoading ? ' disabled' : ''}>${modelsLoading ? (isEn ? 'Loading…' : '加载中…') : isEn ? 'Refresh' : '刷新'}</button>
        </div>
        <div class="ap-model-section-label">${isEn ? 'Model' : '模型'}</div>
        <div class="ap-model-list" role="listbox">
          <button type="button" class="ap-menu-item${!effectiveModelId ? ' is-active' : ''}" data-ap-pick-model="">
            <span class="ap-menu-dot ${!effectiveModelId ? 'is-ok' : 'is-muted'}"></span>
            <span class="ap-menu-item-title">${isEn ? 'Follow config.toml default' : '沿用 config.toml 默认'}</span>
          </button>
          ${models.length > 0
            ? models
                .map((m) => {
                  const selected = effectiveModelId === m.id;
                  return `<button type="button" class="ap-menu-item${selected ? ' is-active' : ''}" data-ap-pick-model="${escapeHtml(m.id)}" title="${escapeHtml(m.description || m.id)}">
                    <span class="ap-menu-dot ${selected ? 'is-ok' : m.isDefault ? 'is-live' : 'is-muted'}"></span>
                    <span class="ap-menu-item-title">${escapeHtml(m.displayName || m.id)}</span>
                    <span class="ap-menu-item-meta cdx-mono">${escapeHtml(m.id)}</span>
                  </button>`;
                })
                .join('')
            : `<div class="ap-menu-empty">${modelsLoading ? (isEn ? 'Fetching local Codex models…' : '正在读取本机 Codex 模型列表…') : isEn ? 'No extra models reported' : '暂无额外模型列表（可点击刷新）'}</div>`}
        </div>
        <div class="ap-model-section-label">${isEn ? 'Reasoning Effort' : '思考强度'}</div>
        <div class="ap-effort-grid" role="group" aria-label="${isEn ? 'Reasoning effort' : '思考强度'}">
          <button type="button" class="ap-effort-opt${!effectiveEffort ? ' is-active' : ''}" data-ap-pick-effort="inherit">${isEn ? 'Auto' : '默认'}</button>
          ${effortChoices
            .map(
              (ef) =>
                `<button type="button" class="ap-effort-opt cdx-mono${effectiveEffort === ef ? ' is-active' : ''}" data-ap-pick-effort="${escapeHtml(ef)}">${escapeHtml(ef)}</button>`
            )
            .join('')}
        </div>
        <div class="ap-model-menu-foot">${isEn ? 'Applies to follow-ups and next runs (never edits config.toml)' : '立即应用于追问与后续派活，绝不改动 config.toml'}</div>
      </div>`
    : '';

  return `<div class="ap-model-wrap">
    <button type="button" class="ap-model-picker-btn${hasCustomPref ? ' is-custom' : ''}" data-ap-model-menu-toggle="1" aria-expanded="${menuOpen ? 'true' : 'false'}" aria-haspopup="dialog" title="${isEn ? 'Switch Codex model & reasoning effort' : '切换 Codex 模型与思考强度'}">
      <span class="ap-model cdx-mono">${escapeHtml(displayModel)}</span>
      ${displayEffort ? `<span class="ap-effort cdx-mono">${escapeHtml(displayEffort)}</span>` : ''}
      ${AP_SWITCH_SVG}
    </button>
    ${menuHtml}
  </div>`;
}

/** 仅保留与当前对话相关的 Codex 任务：优先按 conversationId 与同窗口多轮集合匹配，否则按当前 Codex threadId 归组，避免铺开无关历史任务。 */
export function filterAuxPaneRuns(
  runs: readonly CodexRunSummary[],
  opts: {
    activeConversationId?: string | null;
    activeThreadId?: string | null;
    activeRunId?: string | null;
    sessionRunIds?: ReadonlySet<string> | null;
  }
): CodexRunSummary[] {
  const convId = (opts.activeConversationId || '').trim();
  const threadId = (opts.activeThreadId || '').trim();
  const runId = (opts.activeRunId || '').trim();
  const sessionIds = opts.sessionRunIds && opts.sessionRunIds.size > 0 ? opts.sessionRunIds : null;
  if (convId) {
    return runs.filter(
      (r) => r.conversationId === convId || Boolean(sessionIds?.has(r.runId)) || (runId && r.runId === runId)
    );
  }
  if (sessionIds) {
    return runs.filter(
      (r) => sessionIds.has(r.runId) || (threadId && r.threadId === threadId) || (runId && r.runId === runId)
    );
  }
  if (threadId) {
    return runs.filter((r) => r.threadId === threadId || (runId && r.runId === runId));
  }
  if (runId) {
    return runs.filter((r) => r.runId === runId);
  }
  return [];
}

/** 方案 1：Antigravity 原生右侧 Codex 专属分栏（仅展示当前对话相关任务，多轮按 #1..#N 切页 + 模型/强度原地切换 + 光学阶段动效 + 提示词卡片 + 阶段总结正文 + 灰字汇总行 + 原位审批 + 底栏纠偏/追问） */
export function renderCodexAuxPane(opts: RenderCodexAuxPaneOpts): string {
  const {
    runs,
    selectedRunId,
    run,
    activeConversationId = null,
    sessionRunIds = null,
    expandedGroupIds = new Set<string>(),
    expandedItemIds = new Set<string>(),
    actionBusy = false,
    actionFeedback = '',
    steerDraft = '',
    sessionMenuOpen = false,
    sessionSearch = '',
    isLockedSession = false,
    copiedFeedback = false,
    promptExpanded = false,
    promptCopied = false,
    models = [],
    defaultModel = '',
    defaultEffort = 'inherit',
    modelMenuOpen = false,
    modelsLoading = false,
    loading = false,
    isEn = false,
    nowMs = Date.now()
  } = opts;

  const activeRunId = selectedRunId || run?.runId || null;
  const scopedRuns = filterAuxPaneRuns(runs, {
    activeConversationId: activeConversationId || run?.conversationId || null,
    activeThreadId: run?.threadId || null,
    activeRunId,
    sessionRunIds
  });
  // 仅当当前对话存在 2 个及以上关联任务时展示顶部切页标签，按时间正序从 #1 编号（最多显示最近 8 轮）
  const recentChrono = scopedRuns.slice(0, 8).reverse();
  const baseIdx = Math.max(1, scopedRuns.length - recentChrono.length + 1);
  const tabsHtml =
    recentChrono.length > 1
      ? `<nav class="ap-run-tabs" aria-label="${isEn ? 'Codex runs' : 'Codex 运行记录'}">${recentChrono
          .map((item, i) => {
            const num = baseIdx + i;
            const isSelected = item.runId === activeRunId;
            const itemActive = isRunActive(item.status);
            const glyph =
              item.status === 'completed'
                ? `<span class="ap-tab-ok">${AP_CHECK_SVG}</span>`
                : `<span class="ap-tab-dot is-${item.status === 'waiting_approval' ? 'wait' : itemActive ? 'live' : item.status === 'failed' ? 'err' : 'muted'}"></span>`;
            const label = shortRunTabLabel(item.title, isEn ? `Run ${num}` : `任务`);
            const tabTitle = [
              `#${num} ${item.title}`,
              item.model && item.model !== 'config.toml' ? item.model : '',
              formatCodexElapsed(item.startedAtMs, item.completedAtMs, nowMs)
            ]
              .filter(Boolean)
              .join(' · ');
            return `<button type="button" class="ap-tab${isSelected ? ' is-selected' : ''}${itemActive ? ' is-running' : ''}" data-ap-select-run="${escapeHtml(item.runId)}" aria-pressed="${isSelected ? 'true' : 'false'}" title="${escapeHtml(tabTitle)}">${glyph}<span class="cdx-mono">#${num}</span><span class="ap-tab-title">${escapeHtml(label)}</span></button>`;
          })
          .join('')}</nav>`
      : '';

  const modelPickerHtml = renderAuxModelPicker({
    run,
    models,
    defaultModel,
    defaultEffort,
    menuOpen: modelMenuOpen,
    modelsLoading,
    isEn
  });

  if (!run) {
    return `
      <section class="ap-shell" aria-label="Codex">
        <header class="ap-head">
          <div class="ap-brand">${AP_CODEX_ICON_SVG}<h2>Codex</h2></div>
          ${tabsHtml}
          <div class="ap-head-right">${modelPickerHtml}</div>
        </header>
        <div class="ap-empty">
          <div class="ap-empty-icon">${AP_CODEX_ICON_SVG}</div>
          <div class="ap-empty-title">${loading ? (isEn ? 'Loading Codex workspace…' : '正在加载 Codex 工作区…') : isEn ? 'Codex Dedicated Workspace' : 'Codex 独立工作区'}</div>
          <div class="ap-empty-desc">${
            isEn
              ? 'Delegate tasks to local Codex from the conversation on the left. Stage summaries, tool groups, and approvals stream here without interleaving with Antigravity.'
              : '在左侧对话让 Antigravity 派发任务给 Codex，阶段总结、工具汇总和审批会在这里实时呈现，完成后继续保留，不与主对话混排。'
          }</div>
        </div>
      </section>`;
  }

  const active = isRunActive(run.status);
  const statusMeta = formatCodexStatusMeta(run.status, isEn);
  const elapsedShort = formatCodexElapsed(run.startedAtMs, run.completedAtMs, nowMs);
  const elapsedClock = formatCodexClock(run.startedAtMs, run.completedAtMs, nowMs);
  const metaTooltip = [
    run.title || '',
    run.cwd || '',
    run.tokenUsage ? `${formatCodexTokens(run.tokenUsage.totalTokens)} tok` : ''
  ]
    .filter(Boolean)
    .join(' · ');

  const kw = sessionSearch.trim().toLowerCase();
  const menuCandidates = runs
    .filter((item) => {
      if (!kw) return true;
      return (
        item.title.toLowerCase().includes(kw) ||
        item.cwd.toLowerCase().includes(kw) ||
        item.runId.toLowerCase().includes(kw)
      );
    })
    .slice(0, 12);

  const sessionSwitchHtml =
    runs.length > 1
      ? `<div class="ap-switch-wrap">
          <button type="button" class="ap-switch-btn${isLockedSession ? ' is-locked' : ''}" data-ap-menu-toggle="1" aria-expanded="${sessionMenuOpen ? 'true' : 'false'}" aria-haspopup="listbox" title="${isEn ? 'Switch Codex session' : '切换其他 Codex 任务'}">
            <span>${isLockedSession ? (isEn ? 'Pinned' : '已锁定') : isEn ? 'Sessions' : '切换'}</span>
            ${AP_SWITCH_SVG}
          </button>
          ${sessionMenuOpen
            ? `<div class="ap-session-menu" role="dialog" aria-label="${isEn ? 'Switch Codex task' : '切换 Codex 任务'}">
                <input type="text" class="ap-menu-search" data-ap-session-search="1" value="${escapeHtml(sessionSearch)}" placeholder="${isEn ? 'Search title or path…' : '搜索标题或目录…'}" autocomplete="off" />
                <div class="ap-menu-list" role="listbox">
                  <button type="button" class="ap-menu-item ap-menu-auto${!isLockedSession ? ' is-active' : ''}" data-ap-session-auto="1">
                    <span class="ap-tab-dot is-live"></span>
                    <span class="ap-menu-item-title">${isEn ? 'Auto-follow current chat' : '自动跟随当前对话'}</span>
                  </button>
                  ${menuCandidates.length > 0
                    ? menuCandidates
                        .map((item) => {
                          const itemActive = isRunActive(item.status);
                          const isCurrent = item.runId === activeRunId;
                          const dotCls = item.status === 'completed' ? 'is-ok' : item.status === 'waiting_approval' ? 'is-wait' : itemActive ? 'is-live' : item.status === 'failed' ? 'is-err' : 'is-muted';
                          return `<button type="button" class="ap-menu-item${isCurrent ? ' is-active' : ''}" data-ap-pick-run="${escapeHtml(item.runId)}" title="${escapeHtml(item.cwd)}">
                            <span class="ap-menu-dot ${dotCls}"></span>
                            <span class="ap-menu-item-title">${escapeHtml(item.title)}</span>
                            <span class="ap-menu-item-meta cdx-mono cdx-tabular">${formatCodexElapsed(item.startedAtMs, item.completedAtMs, nowMs)}</span>
                          </button>`;
                        })
                        .join('')
                    : `<div class="ap-menu-empty">${isEn ? 'No matching tasks' : '没有匹配的任务'}</div>`}
                </div>
              </div>`
            : ''}
        </div>`
      : '';

  const stageClass =
    run.status === 'waiting_approval'
      ? 'is-waiting'
      : run.status === 'completed'
        ? 'is-done'
        : run.status === 'failed' || run.status === 'interrupted'
          ? 'is-ended'
          : run.status === 'starting'
            ? 'is-starting'
            : 'is-running';

  const rawPromptText = (run.prompt || '').trim();
  const promptLines = rawPromptText ? rawPromptText.split(/\r?\n/) : [];
  const isLongPrompt = rawPromptText.length > 160 || promptLines.length > 3;
  const promptCardHtml = rawPromptText
    ? `<div class="ap-prompt-card${isLongPrompt && !promptExpanded ? ' is-clamped' : ''}" aria-label="${isEn ? 'Prompt sent to Codex' : '发给 Codex 的提示词'}">
        <div class="ap-prompt-head">
          <span class="ap-prompt-label">${isEn ? 'Prompt' : '提示词'}</span>
          <div class="ap-prompt-actions">
            ${isLongPrompt ? `<button type="button" class="ap-prompt-btn" data-ap-prompt-toggle="1" aria-expanded="${promptExpanded ? 'true' : 'false'}">${promptExpanded ? (isEn ? 'Collapse' : '收起') : isEn ? 'Expand' : '展开全文'}</button>` : ''}
            <button type="button" class="ap-prompt-btn${promptCopied ? ' is-copied' : ''}" data-ap-copy-prompt="1" title="${isEn ? 'Copy prompt' : '复制提示词'}">${promptCopied ? AP_CHECK_SVG : AP_COPY_SVG}<span>${promptCopied ? (isEn ? 'Copied' : '已复制') : isEn ? 'Copy' : '复制'}</span></button>
          </div>
        </div>
        <div class="ap-prompt-body">${escapeHtml(rawPromptText)}</div>
      </div>`
    : '';

  const { feedHtml, thoughtSnippet, planLineHtml, hasErrorBlock } = renderNarrativeFeedHtml({
    run,
    expandedGroupIds,
    expandedItemIds,
    isEn
  });

  const approvalHtml = run.pendingApproval
    ? renderAuxPaneApprovalCard(run.pendingApproval, run.runId, actionBusy, isEn)
    : '';

  const errorHtml =
    run.errorMessage && !hasErrorBlock
      ? `<div class="tl-err-line">${escapeHtml(run.errorMessage)}</div>`
      : '';

  let receiptHtml = '';
  const hasFinalMessage = Boolean((run.finalMessage || '').trim());
  const copyBtnHtml = hasFinalMessage
    ? `<button type="button" class="ap-copy-btn${copiedFeedback ? ' is-copied' : ''}" data-ap-copy-final="1" title="${isEn ? 'Copy final summary' : '复制最终总结'}">${copiedFeedback ? AP_CHECK_SVG : AP_COPY_SVG}<span>${copiedFeedback ? (isEn ? 'Copied' : '已复制') : isEn ? 'Copy' : '复制'}</span></button>`
    : '';
  const changedFilesHtml =
    !active && run.changedFiles.length > 0
      ? `<div class="ap-changed-files" aria-label="${isEn ? 'Changed files' : '变更文件'}">
          ${run.changedFiles
            .slice(0, 10)
            .map((p) => {
              const fullPath = resolveInlineFilePath(p, run.cwd);
              return `<button type="button" class="ap-file-chip cdx-mono" data-open-file="${escapeHtml(fullPath)}" title="${escapeHtml(fullPath)}">${AP_FILE_SVG}<span>${escapeHtml(shortInlineFileName(p))}</span></button>`;
            })
            .join('')}
        </div>`
      : '';
  if (!active) {
    if (run.status === 'completed') {
      const stats: string[] = [];
      if (run.commandCount > 0) stats.push(isEn ? `${run.commandCount} cmds` : `${run.commandCount} 条命令`);
      if (run.changedFilesCount > 0) stats.push(isEn ? `${run.changedFilesCount} files changed` : `修改 ${run.changedFilesCount} 个文件`);
      else stats.push(isEn ? 'no files modified' : '未修改文件');
      stats.push(elapsedShort);
      receiptHtml = `<div class="ap-receipt is-ok" role="status"><span class="ap-receipt-main">${AP_CIRCLE_CHECK_SVG}<span>${isEn ? `Completed · ${stats.join(' · ')}` : `本轮已完成 · ${stats.join(' · ')}`}</span></span>${copyBtnHtml}</div>`;
    } else if (run.status === 'interrupted') {
      receiptHtml = `<div class="ap-receipt" role="status"><span class="ap-receipt-main"><span>${isEn ? 'Run stopped. Previous summaries and tool records remain visible.' : '本轮已停止，此前的阶段汇报与操作记录均已保留。'}</span></span>${copyBtnHtml}</div>`;
    } else if (run.status === 'failed') {
      receiptHtml = `<div class="ap-receipt is-err" role="status"><span class="ap-receipt-main"><span>${isEn ? 'Run failed. Check the details above or send a follow-up.' : '本轮执行异常，可在上方展开明细排查或直接追问。'}</span></span>${copyBtnHtml}</div>`;
    }
  }

  const metricsHtml =
    run.tokenUsage && run.tokenUsage.totalTokens > 0
      ? (() => {
          const hitRate =
            run.tokenUsage.inputTokens > 0
              ? `${Math.round((run.tokenUsage.cachedInputTokens / Math.max(1, run.tokenUsage.inputTokens)) * 100)}%`
              : '—';
          return `<div class="ap-metrics cdx-tabular" aria-label="${isEn ? 'Usage metrics' : '消耗指标'}">
            <span class="ap-metric"><em>${isEn ? 'Total' : '总 Token'}</em><strong class="cdx-mono">${formatCodexTokens(run.tokenUsage.totalTokens)}</strong></span>
            <span class="ap-metric"><em>${isEn ? 'Cache' : '缓存命中'}</em><strong class="cdx-mono">${hitRate}</strong></span>
            <span class="ap-metric"><em>${isEn ? 'Output' : '输出'}</em><strong class="cdx-mono">${formatCodexTokens(run.tokenUsage.outputTokens)}</strong></span>
          </div>`;
        })()
      : '';

  const emptyHint =
    !feedHtml && !thoughtSnippet && !approvalHtml && !errorHtml && active
      ? `<div class="tl-thought">${isEn ? 'Connecting to local Codex and analyzing task…' : '正在连接本机 Codex 并分析任务…'}</div>`
      : '';

  const disabledAttr = actionBusy ? ' disabled' : '';
  const placeholder = active
    ? isEn ? 'Steer Codex or add guidance…' : '追问 Codex 或补充纠偏指令…'
    : isEn ? 'Follow up on the same Codex thread…' : '沿同一上下文继续追问 Codex…';

  return `
    <section class="ap-shell" data-run-id="${escapeHtml(run.runId)}" data-status="${escapeHtml(run.status)}" aria-label="Codex">
      <header class="ap-head">
        <div class="ap-brand">${AP_CODEX_ICON_SVG}<h2>Codex</h2></div>
        ${tabsHtml}
        <div class="ap-head-right">
          <span class="ap-state is-${statusMeta.tone}" role="status">
            <span class="ap-state-dot${active ? ' is-pulse' : ''}"></span>
            <span>${escapeHtml(statusMeta.label)}</span>
          </span>
          ${active ? `<button type="button" class="ap-stop cdx-stop-btn" data-run-id="${escapeHtml(run.runId)}"${disabledAttr}><span class="ap-stop-sq"></span><span>${isEn ? 'Stop' : '停止'}</span></button>` : ''}
        </div>
      </header>
      <div class="ap-meta-bar ${stageClass}" title="${escapeHtml(metaTooltip)}">
        <span class="ap-stage-bars" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="ap-stage-title">${escapeHtml(run.title || statusMeta.label)}</span>
        <span class="ap-meta-right">
          ${modelPickerHtml}
          <span class="ap-runtime cdx-mono cdx-tabular">${AP_CLOCK_SVG}<time data-tl-elapsed="1">${escapeHtml(active ? elapsedClock : elapsedShort)}</time></span>
          ${sessionSwitchHtml}
        </span>
      </div>
      <div id="ap-stream-scroll" class="ap-stream" tabindex="0">
        <div class="cdx-feed">
          ${promptCardHtml}
          ${thoughtSnippet ? `<div class="tl-thought">${escapeHtml(thoughtSnippet)}</div>` : ''}
          ${planLineHtml}
          ${feedHtml}
          ${emptyHint}
          ${approvalHtml}
          ${errorHtml}
          ${changedFilesHtml}
          ${receiptHtml}
        </div>
      </div>
      <footer class="ap-composer">
        ${metricsHtml}
        <form class="ap-form cdx-steer-form" data-run-id="${escapeHtml(run.runId)}" autocomplete="off">
          <span class="ap-form-ic">${AP_CHAT_PLUS_SVG}</span>
          <input
            type="text"
            class="ap-input cdx-steer-input"
            value="${escapeHtml(steerDraft)}"
            placeholder="${escapeHtml(placeholder)}"
            aria-label="${escapeHtml(placeholder)}"
            autocomplete="off"${disabledAttr}
          />
          <button type="submit" class="ap-send" aria-label="${isEn ? 'Send to Codex' : '发送给 Codex'}"${disabledAttr}>${AP_SEND_SVG}</button>
        </form>
        ${actionFeedback ? `<div class="ap-feedback" role="status">${escapeHtml(actionFeedback)}</div>` : ''}
      </footer>
    </section>`;
}

export interface RenderCodexInlineTimelineOpts {
  run: CodexRunSnapshot;
  expanded: boolean;
  showOlderSteps?: boolean;
  showSteerInput?: boolean;
  expandedGroupIds?: ReadonlySet<string>;
  expandedItemIds?: ReadonlySet<string>;
  actionBusy?: boolean;
  actionFeedback?: string;
  steerDraft?: string;
  isEn?: boolean;
  nowMs?: number;
}

/** 对话页内嵌 Codex 阶段总结视图（仿 Codex 桌面端：阶段汇报正文 + 聚合灰字活动行，点击灰字行可展开原始命令与终端输出，完成后保持可见） */
export function renderCodexInlineTimeline(opts: RenderCodexInlineTimelineOpts): string {
  const {
    run,
    expanded,
    showSteerInput = false,
    expandedGroupIds = new Set<string>(),
    expandedItemIds = new Set<string>(),
    actionBusy = false,
    actionFeedback = '',
    steerDraft = '',
    isEn = false,
    nowMs = Date.now()
  } = opts;
  const active = isRunActive(run.status);
  const elapsedShort = formatCodexElapsed(run.startedAtMs, run.completedAtMs, nowMs);
  const elapsedClock = formatCodexClock(run.startedAtMs, run.completedAtMs, nowMs);

  const dotClass =
    run.status === 'waiting_approval'
      ? 'is-wait'
      : active
        ? 'is-live'
        : run.status === 'failed'
          ? 'is-err'
          : run.status === 'interrupted'
            ? 'is-muted'
            : 'is-done';

  const statusLabel =
    run.status === 'waiting_approval'
      ? isEn ? 'Codex waiting for approval' : 'Codex 等待确认'
      : active
        ? isEn ? 'Codex working' : 'Codex 正在执行'
        : run.status === 'failed'
          ? isEn ? 'Codex failed' : 'Codex 执行异常'
          : run.status === 'interrupted'
            ? isEn ? 'Codex stopped' : 'Codex 已中止'
            : isEn ? 'Codex completed' : 'Codex 已完成';

  // 手动收起态：1 行原生摘要
  if (!expanded) {
    const parts: string[] = [];
    if (run.commandCount > 0) parts.push(isEn ? `${run.commandCount} cmds` : `${run.commandCount} 条命令`);
    if (run.changedFilesCount > 0) parts.push(isEn ? `${run.changedFilesCount} files` : `修改 ${run.changedFilesCount} 个文件`);
    parts.push(elapsedShort);
    const summaryMeta = parts.join(' · ');

    return `
      <div class="tl-root" data-run-id="${escapeHtml(run.runId)}" data-status="${escapeHtml(run.status)}">
        <button type="button" class="tl-collapsed" data-tl-toggle="1" aria-expanded="false" title="${escapeHtml(run.title || statusLabel)}">
          <span class="tl-dot ${dotClass}"></span>
          <span class="tl-collapsed-title">${escapeHtml(statusLabel)}</span>
          <span class="tl-collapsed-meta">· ${escapeHtml(summaryMeta)}</span>
          <span class="tl-chevron">▸</span>
        </button>
      </div>`;
  }

  const { blocks, latestThought, hasMessage } = buildCodexNarrativeBlocks(run.items || []);
  const modelChip = shortInlineModelLabel(run.model);
  const modelMetaTitle = [
    run.model && run.model !== 'config.toml' ? run.model : '',
    run.effort && run.effort !== 'config.toml' ? run.effort : '',
    run.cwd || '',
    run.tokenUsage ? `${formatCodexTokens(run.tokenUsage.totalTokens)} tok` : ''
  ]
    .filter(Boolean)
    .join(' · ');

  const feedHtml = blocks
    .map((block) => {
      if (block.kind === 'message') {
        const isStreaming = block.item.status === 'running';
        return `
          <div class="cdx-narrative${isStreaming ? ' is-streaming' : ''}">
            <div class="cdx-narrative-body">${renderSafeMarkdown(block.item.text, run.cwd)}</div>
          </div>`;
      }

      if (block.kind === 'collab') {
        const isOpen = expandedGroupIds.has(block.id);
        const label = formatCollabGroupSummary(block, isEn);
        const detailHtml = isOpen
          ? `<div class="cdx-act-drawer">${block.items
              .map((it) => {
                const subText = it.collab?.prompt || it.text || it.title;
                const badge = it.status === 'running' ? (isEn ? 'Running…' : '执行中…') : it.status === 'failed' ? (isEn ? 'Failed' : '失败') : '✓';
                return `<div class="tl-step-row"><span class="tl-step-left"><span class="tl-icon ${it.status === 'failed' ? 'is-err' : it.status === 'running' ? 'is-run' : 'is-ok'}">${it.status === 'running' ? '●' : it.status === 'failed' ? '✕' : '✓'}</span><span class="tl-cmd">${escapeHtml(subText)}</span></span><span class="tl-dur cdx-mono">${escapeHtml(badge)}</span></div>`;
              })
              .join('')}</div>`
          : '';
        return `
          <div class="cdx-act-group">
            <button type="button" class="cdx-act-row cdx-collab-row${block.hasRunning ? ' is-running' : ''}" data-tl-group-toggle="${escapeHtml(block.id)}" aria-expanded="${isOpen ? 'true' : 'false'}">
              ${INLINE_AGENTS_SVG}
              <span class="cdx-act-label">${escapeHtml(label)}</span>
              <span class="cdx-act-caret">${isOpen ? '▾' : '▸'}</span>
            </button>
            ${detailHtml}
          </div>`;
      }

      if (block.kind === 'activity') {
        const isOpen = expandedGroupIds.has(block.id);
        const label = formatActivityGroupSummary(block, isEn);
        const iconSvg =
          block.readFiles.length > 0 || block.listFilesCount > 0
            ? INLINE_BOOK_SVG
            : block.changedFiles.length > 0 && block.commandCount === 0 && block.webSearchCount === 0
              ? INLINE_EDIT_SVG
              : INLINE_TERM_SVG;
        const failBadge =
          block.failedCount > 0
            ? `<span class="cdx-act-fail">${isEn ? `${block.failedCount} failed` : `${block.failedCount} 项失败`}</span>`
            : '';
        const liveHint =
          block.hasRunning && block.activeLabel && !isOpen
            ? `<span class="cdx-act-live cdx-mono" title="${escapeHtml(block.activeLabel)}">${escapeHtml(block.activeLabel)}</span>`
            : '';
        const detailHtml = isOpen
          ? `<div class="cdx-act-drawer">${block.items
              .map((it) => renderInlineStepRow(it, run.cwd, expandedItemIds, isEn))
              .join('')}</div>`
          : '';

        return `
          <div class="cdx-act-group">
            <button type="button" class="cdx-act-row${block.hasRunning ? ' is-running' : ''}" data-tl-group-toggle="${escapeHtml(block.id)}" aria-expanded="${isOpen ? 'true' : 'false'}">
              <span class="cdx-act-icon">${iconSvg}</span>
              <span class="cdx-act-label">${escapeHtml(label)}</span>
              ${failBadge}
              ${liveHint}
              <span class="cdx-act-caret">${isOpen ? '▾' : '▸'}</span>
            </button>
            ${detailHtml}
          </div>`;
      }

      if (block.kind === 'steer') {
        return `
          <div class="cdx-steer-echo">
            <span class="tl-icon is-run">↳</span>
            <span>${escapeHtml(isEn ? `Steered: ${block.item.text}` : `已纠偏：${block.item.text}`)}</span>
          </div>`;
      }

      return `<div class="tl-err-line">${escapeHtml(block.item.text || block.item.title)}</div>`;
    })
    .join('');

  // 尚未输出任何阶段汇报正文前，用轻柔灰字展示最新思考或连接提示，避免首帧空白
  const rawThought = !hasMessage ? (latestThought?.text.trim() || '') : '';
  const thoughtSnippet = rawThought.length > 220 ? `${rawThought.slice(0, 219)}…` : rawThought;
  const activePlan = !hasMessage ? (run.planSteps || []).find((p) => p.status === 'inProgress') : null;
  const donePlanCount = (run.planSteps || []).filter((p) => p.status === 'completed').length;
  const planLineHtml = activePlan
    ? `<div class="tl-plan">${isEn ? `Plan (${donePlanCount + 1}/${run.planSteps.length}): ` : `当前计划（${donePlanCount + 1}/${run.planSteps.length}）：`}${escapeHtml(activePlan.step)}</div>`
    : '';

  const approvalHtml = run.pendingApproval
    ? renderInlineApprovalBar(run.pendingApproval, run.runId, actionBusy, isEn)
    : '';

  const errorHtml =
    run.errorMessage && !blocks.some((b) => b.kind === 'error' && b.item.text === run.errorMessage)
      ? `<div class="tl-err-line">${escapeHtml(run.errorMessage)}</div>`
      : '';

  const disabledAttr = actionBusy ? ' disabled' : '';
  const steerFormHtml = showSteerInput
    ? `
      <form class="tl-steer-form cdx-steer-form" data-run-id="${escapeHtml(run.runId)}">
        <input
          type="text"
          class="tl-steer-input cdx-steer-input"
          value="${escapeHtml(steerDraft)}"
          placeholder="${escapeHtml(
            active
              ? isEn ? 'Send a steering instruction to Codex…' : '给 Codex 补一句纠偏指令，回车发送…'
              : isEn ? 'Follow up on the same Codex thread…' : '沿同一 Codex 上下文继续追问，回车发送…'
          )}"
          autocomplete="off"${disabledAttr}
        />
        <button type="submit" class="tl-btn tl-btn-primary"${disabledAttr}>${isEn ? 'Send' : '发送'}</button>
        <button type="button" class="tl-btn tl-btn-ghost" data-tl-steer-cancel="1"${disabledAttr}>${isEn ? 'Cancel' : '取消'}</button>
      </form>`
    : '';

  const emptyHint =
    !feedHtml && !thoughtSnippet && !approvalHtml && !errorHtml && active
      ? `<div class="tl-thought">${isEn ? 'Connecting to local Codex and analyzing task…' : '正在连接本机 Codex 并分析任务…'}</div>`
      : '';

  return `
    <div class="tl-root" data-run-id="${escapeHtml(run.runId)}" data-status="${escapeHtml(run.status)}">
      <div class="tl-head">
        <div class="tl-head-left">
          <button type="button" class="tl-head-toggle" data-tl-toggle="1" aria-expanded="true" title="${escapeHtml(run.title || statusLabel)}">
            <span class="tl-dot ${dotClass}"></span>
            <span class="tl-status-text">${escapeHtml(statusLabel)}</span>
            ${modelChip ? `<span class="tl-model-tag cdx-mono" title="${escapeHtml(modelMetaTitle)}">${escapeHtml(modelChip)}</span>` : ''}
            <span class="tl-meta cdx-mono cdx-tabular"><span data-tl-elapsed="1">${escapeHtml(active ? elapsedClock : elapsedShort)}</span></span>
          </button>
        </div>
        <div class="tl-actions">
          <button type="button" class="tl-link-btn" data-tl-steer-toggle="1"${disabledAttr}>${active ? (isEn ? 'Steer' : '纠偏') : isEn ? 'Follow up' : '追问'}</button>
          ${active ? `<button type="button" class="tl-link-btn is-danger cdx-stop-btn" data-run-id="${escapeHtml(run.runId)}"${disabledAttr}>${isEn ? 'Stop' : '停止'}</button>` : `<button type="button" class="tl-link-btn" data-tl-toggle="1">${isEn ? 'Collapse' : '收起'}</button>`}
        </div>
      </div>
      <div class="cdx-feed">
        ${thoughtSnippet ? `<div class="tl-thought">${escapeHtml(thoughtSnippet)}</div>` : ''}
        ${planLineHtml}
        ${feedHtml}
        ${emptyHint}
        ${approvalHtml}
        ${errorHtml}
        ${steerFormHtml}
        ${actionFeedback ? `<div class="tl-feedback" role="status">${escapeHtml(actionFeedback)}</div>` : ''}
      </div>
    </div>`;
}

export interface RenderCodexOverviewTabOpts {
  enabled: boolean;
  binaryStatus: CodexBinaryStatus | null;
  runs: CodexRunSummary[];
  selectedRunId: string | null;
  selectedSnapshot: CodexRunSnapshot | null;
  detailMode: CodexDetailMode;
  defaultWorkspace: string;
  composerOpen: boolean;
  composerPrompt: string;
  composerCwd: string;
  steerDraft: string;
  actionBusy: boolean;
  actionFeedback: string;
  loading: boolean;
  isEn: boolean;
  esc: (s: string) => string;
}

/** Prism Suite 主工作台 / 右侧边栏「Codex 协同」总览页签 */
export function renderCodexOverviewTab(opts: RenderCodexOverviewTabOpts): string {
  const {
    enabled,
    binaryStatus,
    runs,
    selectedRunId,
    selectedSnapshot,
    detailMode,
    defaultWorkspace,
    composerOpen,
    composerPrompt,
    composerCwd,
    steerDraft,
    actionBusy,
    actionFeedback,
    loading,
    isEn,
    esc
  } = opts;

  if (!enabled) {
    return `
      <section class="card" aria-label="Codex">
        <div class="card-head">
          <div class="card-title">${isEn ? 'Codex Live Bridge Disabled' : 'Codex 实时协同已关闭'}</div>
          <button type="button" class="btn is-sm" id="enable-codex-bridge">${isEn ? 'Enable Now' : '一键开启'}</button>
        </div>
        <div class="empty-hint">${isEn ? 'Turn on Codex Live Bridge to dispatch tasks to your local Codex CLI and watch real-time output inside task pages.' : '开启后，Antigravity 派给本机 Codex 的任务将在任务页实时流式输出，并支持在此统一查看、纠偏与审批。'}</div>
      </section>`;
  }

  const cliBadge = binaryStatus?.available
    ? `<span class="cdx-cli-pill is-ok">${esc(binaryStatus.version || 'codex')} · ${binaryStatus.connected ? (isEn ? 'Connected' : '已连接') : isEn ? 'Ready' : '就绪'}</span>`
    : `<span class="cdx-cli-pill is-err">${isEn ? 'Codex CLI not detected' : '未检测到 codex CLI'}</span>`;

  const activeCount = runs.filter((r) => isRunActive(r.status)).length;
  const listHtml =
    runs.length > 0
      ? runs
          .map((r) => {
            const st = formatCodexStatusMeta(r.status, isEn);
            const active = isRunActive(r.status);
            const selected = r.runId === selectedRunId;
            return `
              <div class="cdx-run-row${selected ? ' is-selected' : ''}" data-select-run="${esc(r.runId)}" role="button" tabindex="0">
                <div class="cdx-run-row-top">
                  <span class="cdx-status-dot is-${st.tone}${active ? ' is-pulse' : ''}"></span>
                  <span class="cdx-run-row-title" title="${esc(r.title)}">${esc(r.title)}</span>
                  ${!active ? `<button type="button" class="cdx-run-del-btn" data-delete-run="${esc(r.runId)}" title="${isEn ? 'Delete record' : '删除记录'}" aria-label="${isEn ? 'Delete' : '删除'}">×</button>` : ''}
                </div>
                <div class="cdx-run-row-meta cdx-mono cdx-tabular">
                  <span>${esc(st.label)}</span>
                  <span>${formatCodexElapsed(r.startedAtMs, r.completedAtMs)} · ${r.commandCount}${isEn ? ' cmd' : ' 命令'} · ${r.changedFilesCount}${isEn ? ' files' : ' 文件'}</span>
                </div>
              </div>`;
          })
          .join('')
      : `<div class="cdx-empty-list">${
          loading
            ? isEn ? 'Loading Codex sessions…' : '正在加载 Codex 协同记录…'
            : isEn
              ? 'No Codex runs yet. Ask Antigravity to delegate a task to Codex, or click "New Task" above.'
              : '还没有 Codex 协同记录。在任意任务页让 Antigravity 派活给 Codex，或点击上方「新建任务」直接发起。'
        }</div>`;

  const composerHtml = composerOpen
    ? `
      <form id="cdx-new-run-form" class="cdx-composer-box">
        <div class="cdx-composer-head">
          <span>${isEn ? 'Dispatch Task to Local Codex' : '向本机 Codex 发起实时任务'}</span>
          <span class="cdx-composer-hint">${isEn ? 'Inherits ~/.codex/config.toml by default' : '默认沿用 ~/.codex/config.toml 模型与权限'}</span>
        </div>
        <textarea id="cdx-new-prompt" class="cdx-composer-textarea" rows="3" placeholder="${isEn ? 'Describe what Codex should inspect, implement, or review…' : '输入要交给 Codex 执行的任务说明（编码、排查、单测或审查）…'}">${esc(composerPrompt)}</textarea>
        <div class="cdx-composer-foot">
          <input type="text" id="cdx-new-cwd" class="cdx-composer-cwd cdx-mono" value="${esc(composerCwd || defaultWorkspace)}" placeholder="${isEn ? 'Working directory' : '工作目录绝对路径'}" />
          <div class="cdx-composer-actions">
            <button type="button" id="cdx-cancel-new" class="cdx-btn cdx-btn-soft cdx-btn-xs">${isEn ? 'Cancel' : '取消'}</button>
            <button type="submit" class="cdx-btn cdx-btn-primary cdx-btn-xs"${actionBusy ? ' disabled' : ''}>${isEn ? 'Start Run' : '立即派发'}</button>
          </div>
        </div>
      </form>`
    : '';

  const detailHtml = selectedSnapshot
    ? renderCodexRunDetail({
        run: selectedSnapshot,
        detailMode,
        actionBusy,
        actionFeedback,
        steerDraft,
        isEn,
        compactHeader: false
      })
    : `<div class="cdx-detail-empty">
        <div class="cdx-detail-empty-title">${isEn ? 'Real-Time Codex Execution Monitor' : '本机 Codex 实时协同监控'}</div>
        <div class="cdx-detail-empty-desc">${
          isEn
            ? 'Select a run on the left to inspect live reasoning, shell output, file diffs, and mid-turn steering.'
            : '在左侧选择任意任务查看实时思考过程、命令终端流与文件 Diff；Antigravity 派活时也会同步在任务页内嵌实时卡片。'
        }</div>
      </div>`;

  return `
    <section class="cdx-board-shell">
      <div class="cdx-board-topbar">
        <div class="cdx-board-top-left">
          <span class="cdx-board-heading">${isEn ? 'Codex Live' : 'Codex 实时协同'}</span>
          ${cliBadge}
          ${activeCount > 0 ? `<span class="cdx-badge is-live">${activeCount} ${isEn ? 'running' : '运行中'}</span>` : ''}
        </div>
        <div class="cdx-board-top-right">
          <button type="button" id="cdx-toggle-new" class="cdx-btn cdx-btn-primary cdx-btn-xs">${composerOpen ? (isEn ? 'Close' : '收起') : isEn ? 'New Task' : '新建任务'}</button>
          <button type="button" id="cdx-refresh-list" class="cdx-btn cdx-btn-soft cdx-btn-xs">${isEn ? 'Refresh' : '刷新'}</button>
        </div>
      </div>
      ${composerHtml}
      <div class="cdx-board-grid">
        <aside class="cdx-run-sidebar" aria-label="${isEn ? 'Codex runs' : 'Codex 任务列表'}">
          ${listHtml}
        </aside>
        <main class="cdx-run-stage">
          ${detailHtml}
        </main>
      </div>
    </section>`;
}

/** 使用 fetch + ReadableStream 消费带 Bearer 认证的本地 SSE 事件流，返回取消函数 */
export function subscribeCodexSse(
  cfg: CodexStreamConfig,
  path: string,
  handlers: {
    onEvent: (eventName: string, data: unknown) => void;
    onError?: (err: unknown) => void;
  }
): () => void {
  const controller = new AbortController();
  let stopped = false;

  const start = async (): Promise<void> => {
    try {
      const resp = await fetch(`${cfg.origin}${path}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          Accept: 'text/event-stream'
        },
        signal: controller.signal
      });
      if (!resp.ok || !resp.body) {
        throw new Error(`SSE HTTP ${resp.status}`);
      }
      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let eventName = 'message';
      let dataLines: string[] = [];

      const flushFrame = (): void => {
        if (dataLines.length === 0) return;
        const raw = dataLines.join('\n');
        dataLines = [];
        const name = eventName || 'message';
        eventName = 'message';
        try {
          handlers.onEvent(name, JSON.parse(raw));
        } catch {
          handlers.onEvent(name, raw);
        }
      };

      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl = buffer.indexOf('\n');
        while (nl >= 0) {
          const line = buffer.slice(0, nl).replace(/\r$/, '');
          buffer = buffer.slice(nl + 1);
          if (line === '') {
            flushFrame();
          } else if (line.startsWith(':')) {
            // heartbeat comment
          } else if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart());
          }
          nl = buffer.indexOf('\n');
        }
      }
    } catch (err) {
      if (!stopped) handlers.onError?.(err);
    }
  };

  void start();
  return () => {
    stopped = true;
    controller.abort();
  };
}

/** 优先走 127.0.0.1 Bearer API（不与阻塞工具竞争 MCP 队列），失败时调用方降级到 app.callServerTool */
export async function postCodexLocalApi<T = Record<string, unknown>>(
  cfg: CodexStreamConfig,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: Record<string, unknown>
): Promise<T> {
  const resp = await fetch(`${cfg.origin}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  return (await resp.json()) as T;
}
