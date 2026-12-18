// Codex 实时任务视图共享渲染与本地 SSE 流连接器（供任务页内嵌卡片 codex-live.html 与 Prism 看板总览页签共用）

import type {
  CodexBinaryStatus,
  CodexFileChangeEntry,
  CodexPendingApproval,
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

/** 轻量安全 Markdown 渲染（仅支持代码块、行内代码、加粗、列表与换行，绝不透传原始 HTML） */
export function renderSafeMarkdown(raw: string): string {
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
      let inList = false;
      const formatInline = (text: string): string => {
        let s = escapeHtml(text);
        s = s.replace(/`([^`\n]+)`/g, '<code class="cdx-inline-code">$1</code>');
        s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
        return s;
      };
      for (const line of lines) {
        const listMatch = /^\s*[-*]\s+(.*)$/.exec(line);
        if (listMatch) {
          if (!inList) {
            out.push('<ul class="cdx-md-list">');
            inList = true;
          }
          out.push(`<li>${formatInline(listMatch[1])}</li>`);
        } else {
          if (inList) {
            out.push('</ul>');
            inList = false;
          }
          if (!line.trim()) {
            out.push('<div class="cdx-md-gap"></div>');
          } else if (/^#{1,4}\s+/.test(line)) {
            out.push(`<div class="cdx-md-heading">${formatInline(line.replace(/^#{1,4}\s+/, ''))}</div>`);
          } else {
            out.push(`<p class="cdx-md-p">${formatInline(line)}</p>`);
          }
        }
      }
      if (inList) out.push('</ul>');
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
        <div class="cdx-md-body">${renderSafeMarkdown(item.text)}</div>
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
        <div class="cdx-md-body">${renderSafeMarkdown(item.text)}</div>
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
