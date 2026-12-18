// Codex 实时双模前端（dist/codex-live.html）：
// 1. inline 模式（默认）：作为 Antigravity 任务页内嵌 MCP App（ui://agy-prism-suite/codex-live.html），实时流式展示单次 Codex 任务过程；
// 2. board 模式（window.__PRISM_CODEX_MODE__ === 'board'）：嵌入 Prism Suite 看板/侧边栏「Codex 协同」页签，展示全部活跃与历史任务并支持新建派发。

import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables
} from '@modelcontextprotocol/ext-apps/app-with-deps';
import type { CodexBinaryStatus, CodexRunSnapshot, CodexRunSummary } from '../shared/types.js';
import { isLightPrismTheme } from '../shared/theme-catalog.js';
import {
  escapeHtml,
  formatCodexClock,
  formatCodexElapsed,
  getInjectedCodexStreamConfig,
  isRunActive,
  postCodexLocalApi,
  renderCodexInlineTimeline,
  renderCodexOverviewTab,
  renderCodexRunDetail,
  subscribeCodexSse,
  type CodexDetailMode,
  type CodexStreamConfig
} from './codex-view.js';

const root = document.getElementById('codex-live-root')!;
const isBoardMode = (globalThis as unknown as { __PRISM_CODEX_MODE__?: string }).__PRISM_CODEX_MODE__ === 'board';

let streamCfg: CodexStreamConfig | null = getInjectedCodexStreamConfig();
let app: App | null = null;

// 共享状态
let detailMode: CodexDetailMode = 'detailed';
let isEn = false;
let actionBusy = false;
let actionFeedback = '';
let steerDraft = '';
let isComposing = false;
let autoFollow = true;
let tickTimer: ReturnType<typeof setInterval> | null = null;

// inline 模式状态（仿 Codex 桌面端阶段总结流：默认保持展开，支持点击任意灰字汇总行原地展开明细）
let currentRun: CodexRunSnapshot | null = null;
let currentRunId = '';
let inlineExpanded = true;
let inlineShowSteerInput = false;
const inlineExpandedGroupIds = new Set<string>();
const inlineExpandedItemIds = new Set<string>();
const inlineTermPinnedBottom = new Map<string, boolean>();
let lastPrismTheme: string | undefined;
let sizeSyncRaf: number | null = null;
let unsubscribeSse: (() => void) | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;

// board 模式状态
let boardEnabled = true;
let boardBinaryStatus: CodexBinaryStatus | null = null;
let boardRuns: CodexRunSummary[] = [];
let boardSelectedRunId: string | null = null;
let boardSelectedSnapshot: CodexRunSnapshot | null = null;
let boardDefaultWorkspace = '';
let boardComposerOpen = false;
let boardComposerPrompt = '';
let boardComposerCwd = '';
let boardLoading = true;
let boardGlobalUnsub: (() => void) | null = null;
let boardRunUnsub: (() => void) | null = null;

function applyThemeFromHost(hostTheme?: string, prismTheme?: string): void {
  if (prismTheme) lastPrismTheme = prismTheme;
  const effectivePrism = prismTheme ?? lastPrismTheme;
  const preferLight = effectivePrism
    ? effectivePrism === 'host'
      ? hostTheme === 'light'
      : isLightPrismTheme(effectivePrism)
    : hostTheme === 'light';
  document.documentElement.setAttribute('data-theme', preferLight ? 'light' : 'dark');
}

function scheduleInlineSizeSync(): void {
  if (isBoardMode || !app || sizeSyncRaf !== null) return;
  sizeSyncRaf = requestAnimationFrame(() => {
    sizeSyncRaf = null;
    if (!app) return;
    const htmlEl = document.documentElement;
    const prev = htmlEl.style.height;
    htmlEl.style.height = 'max-content';
    const height = Math.max(30, Math.ceil(htmlEl.getBoundingClientRect().height));
    htmlEl.style.height = prev;
    const width = Math.ceil(window.innerWidth);
    try {
      void app.sendSizeChanged({ width, height });
    } catch {
      // 忽略尚未完成初始化时的尺寸通知异常
    }
  });
}

async function openFileInHost(filePath: string): Promise<void> {
  if (isBoardMode) {
    window.parent?.postMessage({ type: 'prism-codex-open-file', path: filePath }, '*');
    return;
  }
  if (!app) return;
  const normalized = filePath.startsWith('/') ? `file://${encodeURI(filePath)}` : `file:///${encodeURI(filePath.replace(/\\/g, '/'))}`;
  try {
    await (app as unknown as { request: (req: unknown) => Promise<unknown> }).request({
      method: 'com.google.antigravity/toggle-aux-pane',
      params: { tabType: 'fileView', uri: normalized }
    });
  } catch {
    // 宿主不支持 fileView 时忽略
  }
}

function startElapsedTicker(): void {
  if (tickTimer) return;
  tickTimer = setInterval(() => {
    const snap = isBoardMode ? boardSelectedSnapshot : currentRun;
    if (!snap || !isRunActive(snap.status)) return;
    if (isBoardMode) {
      const el = root.querySelector<HTMLElement>('.cdx-timer');
      if (el) el.textContent = formatCodexElapsed(snap.startedAtMs, snap.completedAtMs);
    } else {
      const el = root.querySelector<HTMLElement>('[data-tl-elapsed]');
      if (el) el.textContent = formatCodexClock(snap.startedAtMs, snap.completedAtMs);
    }
  }, 1000);
}

// ============================ INLINE MODE ============================

function stopInlineSubscriptions(): void {
  if (unsubscribeSse) { unsubscribeSse(); unsubscribeSse = null; }
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

function startInlinePollingFallback(runId: string): void {
  if (!app) return;
  if (pollTimer) clearInterval(pollTimer);
  const poll = async (): Promise<void> => {
    if (!app || !runId || currentRunId !== runId) return;
    try {
      const res = await app.callServerTool({
        name: 'app_codex_control',
        arguments: { action: 'get', runId }
      });
      const sc = res?.structuredContent as { ok?: boolean; run?: CodexRunSnapshot } | undefined;
      if (sc?.ok && sc.run) {
        updateInlineRun(sc.run);
        if (!isRunActive(sc.run.status) && pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
      }
    } catch {
      // 忽略单次轮询失败
    }
  };
  void poll();
  pollTimer = setInterval(() => void poll(), 700);
}

function subscribeInlineRun(runId: string): void {
  if (!runId) return;
  stopInlineSubscriptions();
  currentRunId = runId;

  if (streamCfg) {
    unsubscribeSse = subscribeCodexSse(streamCfg, `/api/runs/${encodeURIComponent(runId)}/stream`, {
      onEvent(eventName, data) {
        if (eventName === 'snapshot' && data && typeof data === 'object' && 'run' in (data as Record<string, unknown>)) {
          const snap = (data as { run?: CodexRunSnapshot }).run;
          if (snap) updateInlineRun(snap);
        }
      },
      onError() {
        if (currentRunId === runId && (!currentRun || isRunActive(currentRun.status))) {
          startInlinePollingFallback(runId);
        }
      }
    });
  } else {
    startInlinePollingFallback(runId);
  }
}

function applyInlineRunTransition(prevRun: CodexRunSnapshot | null, next: CodexRunSnapshot): void {
  const prevActive = prevRun ? isRunActive(prevRun.status) : false;
  const nextActive = isRunActive(next.status);
  const isNewRun = prevRun?.runId !== next.runId;

  if (isNewRun) {
    inlineExpanded = true;
    inlineShowSteerInput = false;
    inlineExpandedGroupIds.clear();
    inlineExpandedItemIds.clear();
    inlineTermPinnedBottom.clear();
    actionFeedback = '';
  } else if (next.status === 'waiting_approval' && prevRun?.status !== 'waiting_approval') {
    // 触发人工审批时强制展开，绝不漏批
    inlineExpanded = true;
  } else if (prevActive && !nextActive) {
    // 任务完成后保持展开，方便直接查看步骤与结果（用户仍可手动点「收起」）
    inlineShowSteerInput = false;
  }
}

function updateInlineRun(next: CodexRunSnapshot): void {
  const prevRun = currentRun;
  const prevSeq = prevRun?.lastEventSeq ?? -1;
  const prevId = prevRun?.runId ?? '';
  const prevStatus = prevRun?.status ?? '';
  applyInlineRunTransition(prevRun, next);
  currentRun = next;
  if (prevId === next.runId && prevSeq === next.lastEventSeq && prevStatus === next.status && root.children.length > 0) return;
  renderInline();
}

async function runInlineAction(kind: 'steer' | 'interrupt' | 'approve', payload: Record<string, unknown>): Promise<void> {
  if (!currentRun || actionBusy) return;
  const runId = currentRun.runId;
  actionBusy = true;
  actionFeedback = '';
  renderInline();

  try {
    let result: { ok?: boolean; mode?: string; run?: CodexRunSnapshot; error?: string } | null = null;
    if (streamCfg) {
      try {
        result = await postCodexLocalApi(streamCfg, 'POST', `/api/runs/${encodeURIComponent(runId)}/${kind}`, payload);
      } catch {
        result = null;
      }
    }
    if (!result && app) {
      const mcpRes = await app.callServerTool({
        name: 'app_codex_control',
        arguments: { action: kind, runId, ...payload }
      });
      result = ((mcpRes?.structuredContent as unknown) as { ok?: boolean; mode?: string; run?: CodexRunSnapshot; error?: string } | null) ?? {
        ok: false,
        error: '操作失败'
      };
    }
    if (result?.ok) {
      if (kind === 'steer') {
        steerDraft = '';
        inlineShowSteerInput = false;
        if (result.mode === 'follow_up' && result.run) {
          applyInlineRunTransition(currentRun, result.run);
          currentRun = result.run;
          subscribeInlineRun(result.run.runId);
          actionFeedback = isEn ? 'Started follow-up turn in same thread' : '已沿同一上下文发起追问回合';
        } else {
          if (result.run) {
            applyInlineRunTransition(currentRun, result.run);
            currentRun = result.run;
          }
          actionFeedback = isEn ? 'Steering instruction injected' : '纠偏指令已实时注入 Codex';
        }
      } else if (kind === 'interrupt') {
        if (result.run) {
          applyInlineRunTransition(currentRun, result.run);
          currentRun = result.run;
        }
        actionFeedback = isEn ? 'Stop signal sent' : '已发送停止指令';
      } else if (kind === 'approve') {
        if (result.run) {
          applyInlineRunTransition(currentRun, result.run);
          currentRun = result.run;
        }
        actionFeedback = isEn ? 'Approval submitted' : '已提交确认';
      }
    } else {
      actionFeedback = result?.error || (isEn ? 'Action failed' : '操作失败');
    }
  } catch (err) {
    actionFeedback = err instanceof Error ? err.message : String(err);
  } finally {
    actionBusy = false;
    renderInline();
  }
}

function bindSharedDetailInteractions(onAction: (kind: 'steer' | 'interrupt' | 'approve', payload: Record<string, unknown>) => Promise<void>, onRerender: () => void): void {
  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-detail-mode]')) {
    btn.addEventListener('click', () => {
      detailMode = btn.dataset.detailMode === 'concise' ? 'concise' : 'detailed';
      onRerender();
    });
  }

  root.querySelector<HTMLButtonElement>('.cdx-stop-btn')?.addEventListener('click', () => void onAction('interrupt', {}));

  for (const btn of root.querySelectorAll<HTMLButtonElement>('.cdx-approve-btn')) {
    btn.addEventListener('click', () => {
      const approvalId = btn.dataset.approvalId;
      const questionId = btn.dataset.questionId;
      const answer = btn.dataset.answer;
      if (questionId && answer) {
        void onAction('approve', { approvalId, decision: 'accept', answers: { [questionId]: [answer] } });
      } else {
        void onAction('approve', { approvalId, decision: btn.dataset.decision || 'accept' });
      }
    });
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-open-file]')) {
    btn.addEventListener('click', () => {
      const target = btn.dataset.openFile;
      if (target) void openFileInHost(target);
    });
  }

  const form = root.querySelector<HTMLFormElement>('.cdx-steer-form');
  const input = root.querySelector<HTMLInputElement>('.cdx-steer-input');
  if (input) {
    input.addEventListener('compositionstart', () => { isComposing = true; });
    input.addEventListener('compositionend', () => { isComposing = false; steerDraft = input.value; });
    input.addEventListener('input', () => { steerDraft = input.value; });
  }
  form?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (isComposing) return;
    const text = (input?.value || steerDraft).trim();
    if (!text) return;
    steerDraft = text;
    void onAction('steer', { message: text });
  });
}

function renderInline(): void {
  if (isComposing) return;
  const savedTermScroll = new Map<string, { scrollTop: number; atBottom: boolean }>();
  for (const term of root.querySelectorAll<HTMLElement>('[data-tl-term]')) {
    const id = term.dataset.tlTerm;
    if (!id) continue;
    const atBottom = term.scrollHeight - term.scrollTop - term.clientHeight <= 24;
    savedTermScroll.set(id, { scrollTop: term.scrollTop, atBottom });
    inlineTermPinnedBottom.set(id, atBottom);
  }
  const activeInput = document.activeElement instanceof HTMLInputElement && document.activeElement.classList.contains('cdx-steer-input');
  const selStart = activeInput ? (document.activeElement as HTMLInputElement).selectionStart : null;
  const selEnd = activeInput ? (document.activeElement as HTMLInputElement).selectionEnd : null;

  if (!currentRun) {
    root.innerHTML = `<div class="tl-loading"><span class="tl-dot is-live"></span><span>${escapeHtml(isEn ? 'Connecting to local Codex…' : '正在连接本机 Codex…')}</span></div>`;
    scheduleInlineSizeSync();
    return;
  }

  root.innerHTML = renderCodexInlineTimeline({
    run: currentRun,
    expanded: inlineExpanded,
    showSteerInput: inlineShowSteerInput,
    expandedGroupIds: inlineExpandedGroupIds,
    expandedItemIds: inlineExpandedItemIds,
    actionBusy,
    actionFeedback,
    steerDraft,
    isEn
  });

  // 终端尾块在用户未向上回看时自动贴底，用户回看时保持原阅读位置
  for (const term of root.querySelectorAll<HTMLElement>('[data-tl-term]')) {
    const id = term.dataset.tlTerm || '';
    const prev = savedTermScroll.get(id);
    const shouldPin = prev ? prev.atBottom : (inlineTermPinnedBottom.get(id) ?? true);
    term.scrollTop = shouldPin ? term.scrollHeight : (prev?.scrollTop ?? term.scrollHeight);
    term.addEventListener('scroll', () => {
      inlineTermPinnedBottom.set(id, term.scrollHeight - term.scrollTop - term.clientHeight <= 24);
    });
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-tl-toggle]')) {
    btn.addEventListener('click', () => {
      inlineExpanded = !inlineExpanded;
      renderInline();
    });
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-tl-group-toggle]')) {
    btn.addEventListener('click', () => {
      const gid = btn.dataset.tlGroupToggle;
      if (!gid) return;
      if (inlineExpandedGroupIds.has(gid)) inlineExpandedGroupIds.delete(gid);
      else inlineExpandedGroupIds.add(gid);
      renderInline();
    });
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-tl-item-toggle]')) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.tlItemToggle;
      if (!id) return;
      if (inlineExpandedItemIds.has(id)) inlineExpandedItemIds.delete(id);
      else inlineExpandedItemIds.add(id);
      renderInline();
    });
  }

  root.querySelector<HTMLButtonElement>('[data-tl-steer-toggle]')?.addEventListener('click', () => {
    inlineShowSteerInput = !inlineShowSteerInput;
    renderInline();
    if (inlineShowSteerInput) {
      root.querySelector<HTMLInputElement>('.cdx-steer-input')?.focus();
    }
  });

  root.querySelector<HTMLButtonElement>('[data-tl-steer-cancel]')?.addEventListener('click', () => {
    inlineShowSteerInput = false;
    steerDraft = '';
    renderInline();
  });

  bindSharedDetailInteractions(runInlineAction, renderInline);
  const input = root.querySelector<HTMLInputElement>('.cdx-steer-input');
  if (input && activeInput) {
    input.focus();
    if (selStart !== null && selEnd !== null) input.setSelectionRange(selStart, selEnd);
  }
  scheduleInlineSizeSync();
}

async function bootstrapInline(): Promise<void> {
  document.documentElement.classList.add('is-inline-mode');
  app = new App({ name: 'Agy Prism Codex Live', version: '0.6.0' }, {}, { autoResize: true });
  app.ontoolinput = ({ arguments: args }) => {
    const rec = (args && typeof args === 'object' ? args : {}) as Record<string, unknown>;
    if (!currentRun && typeof rec.prompt === 'string' && rec.prompt) {
      root.innerHTML = `<div class="tl-loading"><span class="tl-dot is-live"></span><span>${escapeHtml(isEn ? 'Dispatching task to local Codex…' : '正在派发任务至本机 Codex…')}</span></div>`;
      scheduleInlineSizeSync();
    }
  };
  app.ontoolresult = (result) => {
    const sc = result?.structuredContent as { ok?: boolean; run?: CodexRunSnapshot; theme?: string; locale?: string; error?: string } | undefined;
    if (sc?.locale && sc.locale.toLowerCase().startsWith('en')) isEn = true;
    applyThemeFromHost(app?.getHostContext()?.theme, sc?.theme);
    if (sc?.ok && sc.run) {
      applyInlineRunTransition(currentRun, sc.run);
      currentRun = sc.run;
      renderInline();
      subscribeInlineRun(sc.run.runId);
      startElapsedTicker();
    } else if (sc?.error) {
      root.innerHTML = `<div class="tl-root"><div class="tl-err-line">${escapeHtml(sc.error)}</div></div>`;
      scheduleInlineSizeSync();
    }
  };
  app.onhostcontextchanged = (ctx) => {
    if (ctx.theme) { applyDocumentTheme(ctx.theme); applyThemeFromHost(ctx.theme); }
    if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  };

  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) { applyDocumentTheme(ctx.theme); applyThemeFromHost(ctx.theme); }
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx?.locale && ctx.locale.toLowerCase().startsWith('en')) isEn = true;
  if (!currentRun) renderInline();
}

// ============================ BOARD MODE ============================

function disconnectBoardRun(): void {
  if (boardRunUnsub) { boardRunUnsub(); boardRunUnsub = null; }
}

function subscribeBoardRun(runId: string): void {
  disconnectBoardRun();
  if (!runId || !streamCfg) return;
  boardRunUnsub = subscribeCodexSse(streamCfg, `/api/runs/${encodeURIComponent(runId)}/stream`, {
    onEvent(eventName, payload) {
      if (eventName === 'snapshot' && payload && typeof payload === 'object' && 'run' in (payload as Record<string, unknown>)) {
        const snap = (payload as { run?: CodexRunSnapshot }).run;
        if (snap && boardSelectedRunId === runId) {
          boardSelectedSnapshot = snap;
          renderBoard();
        }
      }
    }
  });
}

async function refreshBoardRuns(forceRefresh = false): Promise<void> {
  if (!streamCfg) return;
  boardLoading = true;
  renderBoard();
  try {
    const res = await postCodexLocalApi<{ ok?: boolean; runs?: CodexRunSummary[]; activeCount?: number; binaryStatus?: CodexBinaryStatus }>(
      streamCfg,
      'GET',
      `/api/runs${forceRefresh ? '?refresh=1' : ''}`
    );
    if (res?.ok) {
      boardRuns = Array.isArray(res.runs) ? res.runs : [];
      if (res.binaryStatus) boardBinaryStatus = res.binaryStatus;
      window.parent?.postMessage({ type: 'prism-codex-active-count', count: res.activeCount ?? 0 }, '*');
      if (!boardSelectedRunId || !boardRuns.some((r) => r.runId === boardSelectedRunId)) {
        boardSelectedRunId = boardRuns[0]?.runId ?? null;
        boardSelectedSnapshot = null;
      }
      if (boardSelectedRunId) subscribeBoardRun(boardSelectedRunId);
    }
  } finally {
    boardLoading = false;
    renderBoard();
  }
}

function connectBoardGlobalStream(): void {
  if (!streamCfg) return;
  if (boardGlobalUnsub) { boardGlobalUnsub(); boardGlobalUnsub = null; }
  boardGlobalUnsub = subscribeCodexSse(streamCfg, '/api/stream', {
    onEvent(eventName, payload) {
      if (eventName === 'runs' && payload && typeof payload === 'object') {
        const rec = payload as { runs?: CodexRunSummary[]; activeCount?: number; binaryStatus?: CodexBinaryStatus };
        if (Array.isArray(rec.runs)) {
          boardRuns = rec.runs;
          boardLoading = false;
          if (rec.binaryStatus) boardBinaryStatus = rec.binaryStatus;
          window.parent?.postMessage({ type: 'prism-codex-active-count', count: rec.activeCount ?? 0 }, '*');
          if (!boardSelectedRunId && boardRuns[0]) {
            boardSelectedRunId = boardRuns[0].runId;
            subscribeBoardRun(boardSelectedRunId);
          }
          renderBoard();
        }
      }
    }
  });
}

async function runBoardAction(
  kind: 'start' | 'steer' | 'interrupt' | 'approve' | 'delete_run',
  payload: Record<string, unknown>
): Promise<void> {
  if (!streamCfg || actionBusy) return;
  actionBusy = true;
  actionFeedback = '';
  renderBoard();
  try {
    const runId = String(payload.runId || boardSelectedRunId || '');
    type BoardActionResp = { ok?: boolean; mode?: string; run?: CodexRunSnapshot; error?: string };
    const res: BoardActionResp =
      kind === 'start'
        ? await postCodexLocalApi<BoardActionResp>(streamCfg, 'POST', '/api/runs', payload)
        : kind === 'delete_run'
          ? await postCodexLocalApi<BoardActionResp>(streamCfg, 'DELETE', `/api/runs/${encodeURIComponent(runId)}`)
          : await postCodexLocalApi<BoardActionResp>(
              streamCfg,
              'POST',
              `/api/runs/${encodeURIComponent(runId)}/${kind}`,
              payload
            );
    if (res?.ok) {
      if (kind === 'start' && res.run) {
        boardComposerOpen = false;
        boardComposerPrompt = '';
        boardSelectedRunId = res.run.runId;
        boardSelectedSnapshot = res.run;
        subscribeBoardRun(res.run.runId);
        void refreshBoardRuns(false);
      } else if (kind === 'steer') {
        steerDraft = '';
        if (res.mode === 'follow_up' && res.run) {
          boardSelectedRunId = res.run.runId;
          boardSelectedSnapshot = res.run;
          subscribeBoardRun(res.run.runId);
          void refreshBoardRuns(false);
        } else if (res.run) {
          boardSelectedSnapshot = res.run;
        }
        actionFeedback = isEn ? 'Instruction sent' : '指令已发送';
      } else if (kind === 'interrupt' && res.run) {
        boardSelectedSnapshot = res.run;
        actionFeedback = isEn ? 'Run stopped' : '已中止当前任务';
      } else if (kind === 'approve' && res.run) {
        boardSelectedSnapshot = res.run;
        actionFeedback = isEn ? 'Decision submitted' : '审批决策已提交';
      } else if (kind === 'delete_run') {
        if (boardSelectedRunId === runId) {
          boardSelectedRunId = null;
          boardSelectedSnapshot = null;
          disconnectBoardRun();
        }
        void refreshBoardRuns(false);
      }
    } else {
      actionFeedback = res?.error || (isEn ? 'Action failed' : '操作失败');
    }
  } catch (err) {
    actionFeedback = err instanceof Error ? err.message : String(err);
  } finally {
    actionBusy = false;
    renderBoard();
  }
}

function renderBoard(): void {
  if (isComposing) return;
  const prevScroll = document.getElementById('cdx-stream-scroll');
  const savedScrollTop = prevScroll ? prevScroll.scrollTop : 0;
  const activeEl = document.activeElement;
  const focusId = activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement ? activeEl.id || (activeEl.classList.contains('cdx-steer-input') ? '__steer__' : '') : '';
  const selStart = activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement ? activeEl.selectionStart : null;
  const selEnd = activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement ? activeEl.selectionEnd : null;

  root.innerHTML = renderCodexOverviewTab({
    enabled: boardEnabled,
    binaryStatus: boardBinaryStatus,
    runs: boardRuns,
    selectedRunId: boardSelectedRunId,
    selectedSnapshot: boardSelectedSnapshot,
    detailMode,
    defaultWorkspace: boardDefaultWorkspace,
    composerOpen: boardComposerOpen,
    composerPrompt: boardComposerPrompt,
    composerCwd: boardComposerCwd,
    steerDraft,
    actionBusy,
    actionFeedback,
    loading: boardLoading,
    isEn,
    esc: escapeHtml
  });

  const scrollBox = document.getElementById('cdx-stream-scroll');
  if (scrollBox) {
    scrollBox.scrollTop = autoFollow ? scrollBox.scrollHeight : savedScrollTop;
    scrollBox.addEventListener('scroll', () => {
      autoFollow = scrollBox.scrollHeight - scrollBox.scrollTop - scrollBox.clientHeight <= 32;
    });
  }

  document.getElementById('cdx-toggle-new')?.addEventListener('click', () => {
    boardComposerOpen = !boardComposerOpen;
    renderBoard();
  });
  document.getElementById('cdx-cancel-new')?.addEventListener('click', () => {
    boardComposerOpen = false;
    renderBoard();
  });
  document.getElementById('cdx-refresh-list')?.addEventListener('click', () => {
    void refreshBoardRuns(true);
  });

  const promptEl = document.getElementById('cdx-new-prompt') as HTMLTextAreaElement | null;
  const cwdEl = document.getElementById('cdx-new-cwd') as HTMLInputElement | null;
  promptEl?.addEventListener('input', () => { boardComposerPrompt = promptEl.value; });
  cwdEl?.addEventListener('input', () => { boardComposerCwd = cwdEl.value; });
  document.getElementById('cdx-new-run-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const prompt = (promptEl?.value || boardComposerPrompt).trim();
    const cwd = (cwdEl?.value || boardComposerCwd || boardDefaultWorkspace).trim();
    if (!prompt) return;
    void runBoardAction('start', { prompt, ...(cwd ? { cwd } : {}) });
  });

  for (const row of root.querySelectorAll<HTMLElement>('[data-select-run]')) {
    const select = () => {
      const id = row.dataset.selectRun || '';
      if (!id || id === boardSelectedRunId) return;
      boardSelectedRunId = id;
      boardSelectedSnapshot = null;
      actionFeedback = '';
      autoFollow = true;
      renderBoard();
      subscribeBoardRun(id);
    };
    row.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement | null)?.closest('[data-delete-run]')) return;
      select();
    });
    row.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); select(); }
    });
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-delete-run]')) {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const id = btn.dataset.deleteRun || '';
      if (id) void runBoardAction('delete_run', { runId: id });
    });
  }

  bindSharedDetailInteractions(
    (kind, payload) => runBoardAction(kind, { ...payload, runId: boardSelectedRunId || '' }),
    renderBoard
  );

  if (focusId) {
    const target = focusId === '__steer__'
      ? root.querySelector<HTMLInputElement>('.cdx-steer-input')
      : (document.getElementById(focusId) as HTMLInputElement | HTMLTextAreaElement | null);
    if (target) {
      target.focus();
      if (selStart !== null && selEnd !== null) target.setSelectionRange(selStart, selEnd);
    }
  }
}

function bootstrapBoard(): void {
  document.documentElement.classList.add('is-board-mode');
  window.addEventListener('message', (ev) => {
    const msg = ev.data as Record<string, unknown> | null;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'prism-codex-init') {
      if (typeof msg.origin === 'string' && typeof msg.token === 'string') {
        streamCfg = { origin: msg.origin, token: msg.token };
      }
      if (typeof msg.isLight === 'boolean') {
        document.documentElement.setAttribute('data-theme', msg.isLight ? 'light' : 'dark');
      }
      if (typeof msg.isEn === 'boolean') isEn = msg.isEn;
      if (typeof msg.defaultWorkspace === 'string') boardDefaultWorkspace = msg.defaultWorkspace;
      boardEnabled = msg.enabled !== false;
      startElapsedTicker();
      connectBoardGlobalStream();
      void refreshBoardRuns(false);
    } else if (msg.type === 'prism-codex-theme') {
      if (typeof msg.isLight === 'boolean') {
        document.documentElement.setAttribute('data-theme', msg.isLight ? 'light' : 'dark');
      }
      if (typeof msg.isEn === 'boolean') {
        isEn = msg.isEn;
        renderBoard();
      }
    } else if (msg.type === 'prism-codex-refresh') {
      void refreshBoardRuns(true);
    }
  });
  renderBoard();
  window.parent?.postMessage({ type: 'prism-codex-ready' }, '*');
}

if (isBoardMode) {
  bootstrapBoard();
} else {
  void bootstrapInline();
}
