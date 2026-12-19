// Codex 实时双模前端（dist/codex-live.html）：
// 1. aux_pane 模式（默认）：作为 Antigravity 右侧 Codex 专属分栏（ui://agy-prism-suite/codex-live.html），支持顶部多轮切页、阶段汇报正文、灰字聚合行、原位审批与底栏纠偏；
// 2. board 模式（window.__PRISM_CODEX_MODE__ === 'board'）：嵌入 Prism Suite 看板「Codex 协同」页签，展示全部活跃与历史任务并支持新建派发。

import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables
} from '@modelcontextprotocol/ext-apps/app-with-deps';
import type {
  CodexBinaryStatus,
  CodexModelOption,
  CodexReasoningEffort,
  CodexRunSnapshot,
  CodexRunSummary
} from '../shared/types.js';
import { isLightPrismTheme } from '../shared/theme-catalog.js';
import {
  escapeHtml,
  formatCodexClock,
  formatCodexElapsed,
  getInjectedCodexStreamConfig,
  isRunActive,
  postCodexLocalApi,
  renderCodexAuxPane,
  renderCodexOverviewTab,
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

// aux_pane 模式状态（方案 1：右侧 Codex 专属分栏，仅展示当前对话相关任务 + 同窗口多轮聚合 + 模型/强度原地切换）
let auxRuns: CodexRunSummary[] = [];
let auxConversationId: string | null = null;
const auxSessionRunIds = new Set<string>();
let auxManualLockRunId: string | null = null;
let auxSessionMenuOpen = false;
let auxSessionSearch = '';
let auxModelMenuOpen = false;
let auxModels: CodexModelOption[] = [];
let auxModelsLoaded = false;
let auxModelsLoading = false;
let auxDefaultModel = '';
let auxDefaultEffort: CodexReasoningEffort = 'inherit';
let auxCopiedFeedback = false;
let auxCopiedTimer: ReturnType<typeof setTimeout> | null = null;
let auxPromptCopied = false;
let auxPromptCopiedTimer: ReturnType<typeof setTimeout> | null = null;
const auxExpandedPromptIds = new Set<string>();
let auxMenuOutsideBound = false;
let currentRun: CodexRunSnapshot | null = null;
let currentRunId = '';
let auxLoading = false;
const auxExpandedGroupIds = new Set<string>();
const auxExpandedItemIds = new Set<string>();
const auxTermPinnedBottom = new Map<string, boolean>();
const auxRunDrafts = new Map<string, string>();
const auxRunScrollState = new Map<string, { scrollTop: number; atBottom: boolean }>();
let lastPrismTheme: string | undefined;
let unsubscribeGlobalSse: (() => void) | null = null;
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

// ============================ AUX PANE MODE (方案 1) ============================

function stopInlineSubscriptions(): void {
  if (unsubscribeSse) { unsubscribeSse(); unsubscribeSse = null; }
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

function upsertAuxRunSummary(snap: CodexRunSnapshot): void {
  const summary: CodexRunSummary = {
    runId: snap.runId,
    threadId: snap.threadId,
    turnId: snap.turnId,
    parentRunId: snap.parentRunId ?? null,
    conversationId: snap.conversationId ?? null,
    title: snap.title,
    prompt: snap.prompt,
    cwd: snap.cwd,
    status: snap.status,
    model: snap.model,
    effort: snap.effort,
    sandbox: snap.sandbox,
    approvalPolicy: snap.approvalPolicy,
    startedAtMs: snap.startedAtMs,
    updatedAtMs: snap.updatedAtMs,
    completedAtMs: snap.completedAtMs,
    lastEventSeq: snap.lastEventSeq,
    commandCount: snap.commandCount,
    changedFilesCount: snap.changedFilesCount,
    changedFiles: snap.changedFiles,
    hasPendingApproval: snap.hasPendingApproval,
    tokenUsage: snap.tokenUsage,
    finalPreview: snap.finalPreview,
    errorMessage: snap.errorMessage ?? null
  };
  const idx = auxRuns.findIndex((r) => r.runId === snap.runId);
  if (idx >= 0) {
    auxRuns[idx] = summary;
  } else {
    auxRuns = [summary, ...auxRuns].slice(0, 30);
  }
}

function connectAuxGlobalStream(): void {
  if (!streamCfg || unsubscribeGlobalSse) return;
  unsubscribeGlobalSse = subscribeCodexSse(streamCfg, '/api/stream', {
    onEvent(eventName, payload) {
      if (eventName === 'runs' && payload && typeof payload === 'object') {
        const rec = payload as { runs?: CodexRunSummary[] };
        if (Array.isArray(rec.runs)) {
          auxRuns = rec.runs;
          auxLoading = false;
          if (!currentRunId && auxRuns[0]) {
            selectAuxRun(auxRuns[0].runId, false);
          } else {
            renderInline();
          }
        }
      }
    }
  });
}

async function fetchAuxModels(forceRefresh = false): Promise<void> {
  if (auxModelsLoading) return;
  if (auxModelsLoaded && !forceRefresh) return;
  auxModelsLoading = true;
  if (auxModelMenuOpen) renderInline();
  try {
    type ModelsResp = {
      ok?: boolean;
      models?: CodexModelOption[];
      defaultModel?: string;
      defaultEffort?: CodexReasoningEffort;
    };
    let res: ModelsResp | null = null;
    if (streamCfg) {
      try {
        res = await postCodexLocalApi<ModelsResp>(
          streamCfg,
          'GET',
          `/api/models${forceRefresh ? '?refresh=1' : ''}`
        );
      } catch {
        res = null;
      }
    }
    if (!res && app) {
      const mcpRes = await app.callServerTool({
        name: 'app_codex_control',
        arguments: { action: 'models', forceRefresh }
      });
      res = (mcpRes?.structuredContent as ModelsResp | undefined) ?? null;
    }
    if (res) {
      if (Array.isArray(res.models)) auxModels = res.models;
      if (typeof res.defaultModel === 'string') auxDefaultModel = res.defaultModel;
      if (typeof res.defaultEffort === 'string' && res.defaultEffort) {
        auxDefaultEffort = res.defaultEffort as CodexReasoningEffort;
      }
      auxModelsLoaded = true;
    }
  } catch {
    // 拉取模型列表失败不阻塞主视图
  } finally {
    auxModelsLoading = false;
    renderInline();
  }
}

async function saveAuxPreferences(patch: {
  defaultModel?: string;
  defaultEffort?: CodexReasoningEffort;
}): Promise<void> {
  if (typeof patch.defaultModel === 'string') auxDefaultModel = patch.defaultModel;
  if (typeof patch.defaultEffort === 'string') auxDefaultEffort = patch.defaultEffort;
  const labelModel = auxDefaultModel || (isEn ? 'config.toml' : '默认模型');
  const labelEffort = auxDefaultEffort && auxDefaultEffort !== 'inherit' ? ` · ${auxDefaultEffort}` : '';
  actionFeedback = isEn
    ? `Saved preference: ${labelModel}${labelEffort} (applies to next run/follow-up)`
    : `已切换为 ${labelModel}${labelEffort}（追问与下次派活生效）`;
  renderInline();
  try {
    let ok = false;
    if (streamCfg) {
      try {
        const res = await postCodexLocalApi<{ ok?: boolean; defaultModel?: string; defaultEffort?: CodexReasoningEffort }>(
          streamCfg,
          'POST',
          '/api/preferences',
          patch
        );
        if (res?.ok) {
          if (typeof res.defaultModel === 'string') auxDefaultModel = res.defaultModel;
          if (typeof res.defaultEffort === 'string') auxDefaultEffort = res.defaultEffort;
          ok = true;
        }
      } catch {
        ok = false;
      }
    }
    if (!ok && app) {
      await app.callServerTool({
        name: 'app_codex_control',
        arguments: {
          action: 'set_preferences',
          ...(typeof patch.defaultModel === 'string' ? { model: patch.defaultModel } : {}),
          ...(typeof patch.defaultEffort === 'string' ? { effort: patch.defaultEffort } : {})
        }
      });
    }
  } catch (err) {
    actionFeedback = err instanceof Error ? err.message : String(err);
  } finally {
    renderInline();
  }
}

async function fetchAuxRunsOnce(): Promise<void> {
  if (streamCfg) {
    try {
      const res = await postCodexLocalApi<{ ok?: boolean; runs?: CodexRunSummary[] }>(streamCfg, 'GET', '/api/runs');
      if (res?.ok && Array.isArray(res.runs)) {
        auxRuns = res.runs;
        auxLoading = false;
        if (!currentRunId && auxRuns[0]) {
          selectAuxRun(auxRuns[0].runId, false);
        } else {
          renderInline();
        }
        return;
      }
    } catch {
      // 降级到 app_codex_control
    }
  }
  if (!app) return;
  try {
    const res = await app.callServerTool({ name: 'app_codex_control', arguments: { action: 'list', limit: 30 } });
    const sc = res?.structuredContent as { ok?: boolean; runs?: CodexRunSummary[] } | undefined;
    if (sc?.ok && Array.isArray(sc.runs)) {
      auxRuns = sc.runs;
      auxLoading = false;
      if (!currentRunId && auxRuns[0]) {
        selectAuxRun(auxRuns[0].runId, false);
      } else {
        renderInline();
      }
    }
  } catch {
    auxLoading = false;
    renderInline();
  }
}

function saveCurrentAuxScrollAndDraft(): void {
  if (!currentRunId) return;
  const scrollEl = document.getElementById('ap-stream-scroll');
  if (scrollEl) {
    const atBottom = scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight <= 28;
    auxRunScrollState.set(currentRunId, { scrollTop: scrollEl.scrollTop, atBottom });
  }
  auxRunDrafts.set(currentRunId, steerDraft);
}

function selectAuxRun(runId: string, resetScrollToTop = false): void {
  if (!runId) return;
  if (currentRunId && currentRunId !== runId) {
    saveCurrentAuxScrollAndDraft();
  }
  currentRunId = runId;
  steerDraft = auxRunDrafts.get(runId) ?? '';
  actionFeedback = '';
  if (resetScrollToTop) {
    auxRunScrollState.set(runId, { scrollTop: 0, atBottom: false });
  }
  if (currentRun?.runId !== runId) {
    currentRun = null;
  }
  renderInline();
  subscribeInlineRun(runId);
  startElapsedTicker();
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
          if (snap && currentRunId === runId) updateInlineRun(snap);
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

function updateInlineRun(next: CodexRunSnapshot): void {
  const prevRun = currentRun;
  const prevSeq = prevRun?.lastEventSeq ?? -1;
  const prevId = prevRun?.runId ?? '';
  const prevStatus = prevRun?.status ?? '';
  upsertAuxRunSummary(next);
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
        auxRunDrafts.set(runId, '');
        if (result.mode === 'follow_up' && result.run) {
          upsertAuxRunSummary(result.run);
          if (!auxManualLockRunId) auxSessionRunIds.add(result.run.runId);
          currentRun = result.run;
          currentRunId = result.run.runId;
          auxRunScrollState.set(result.run.runId, { scrollTop: 0, atBottom: true });
          subscribeInlineRun(result.run.runId);
          actionFeedback = isEn ? 'Started follow-up turn in same thread' : '已沿同一上下文发起追问回合';
        } else {
          if (result.run) {
            upsertAuxRunSummary(result.run);
            currentRun = result.run;
          }
          actionFeedback = isEn ? 'Steering instruction injected' : '纠偏指令已实时注入 Codex';
        }
      } else if (kind === 'interrupt') {
        if (result.run) {
          upsertAuxRunSummary(result.run);
          currentRun = result.run;
        }
        actionFeedback = isEn ? 'Stop signal sent' : '已发送停止指令';
      } else if (kind === 'approve') {
        if (result.run) {
          upsertAuxRunSummary(result.run);
          currentRun = result.run;
        }
        actionFeedback = isEn ? 'Approval submitted' : '已提交审批决定';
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
  const prevStream = document.getElementById('ap-stream-scroll');
  if (prevStream && currentRunId) {
    const atBottom = prevStream.scrollHeight - prevStream.scrollTop - prevStream.clientHeight <= 28;
    auxRunScrollState.set(currentRunId, { scrollTop: prevStream.scrollTop, atBottom });
  }
  const savedTermScroll = new Map<string, { scrollTop: number; atBottom: boolean }>();
  for (const term of root.querySelectorAll<HTMLElement>('[data-tl-term]')) {
    const id = term.dataset.tlTerm;
    if (!id) continue;
    const atBottom = term.scrollHeight - term.scrollTop - term.clientHeight <= 24;
    savedTermScroll.set(id, { scrollTop: term.scrollTop, atBottom });
    auxTermPinnedBottom.set(id, atBottom);
  }
  const activeInput = document.activeElement instanceof HTMLInputElement && document.activeElement.classList.contains('cdx-steer-input');
  const activeSearch = document.activeElement instanceof HTMLInputElement && document.activeElement.classList.contains('ap-menu-search');
  const selStart = activeInput || activeSearch ? (document.activeElement as HTMLInputElement).selectionStart : null;
  const selEnd = activeInput || activeSearch ? (document.activeElement as HTMLInputElement).selectionEnd : null;

  root.innerHTML = renderCodexAuxPane({
    runs: auxRuns,
    selectedRunId: currentRunId || currentRun?.runId || null,
    run: currentRun,
    activeConversationId: auxManualLockRunId ? null : auxConversationId,
    sessionRunIds: auxManualLockRunId ? null : auxSessionRunIds,
    expandedGroupIds: auxExpandedGroupIds,
    expandedItemIds: auxExpandedItemIds,
    actionBusy,
    actionFeedback,
    steerDraft,
    sessionMenuOpen: auxSessionMenuOpen,
    sessionSearch: auxSessionSearch,
    isLockedSession: Boolean(auxManualLockRunId),
    copiedFeedback: auxCopiedFeedback,
    promptExpanded: Boolean(currentRun && auxExpandedPromptIds.has(currentRun.runId)),
    promptCopied: auxPromptCopied,
    models: auxModels,
    defaultModel: auxDefaultModel,
    defaultEffort: auxDefaultEffort,
    modelMenuOpen: auxModelMenuOpen,
    modelsLoading: auxModelsLoading,
    loading: auxLoading,
    isEn
  });

  // 恢复主内容滚动位置（活跃流仅在用户位于底部时自动跟随，向上回看绝不强行拉回）
  const streamEl = document.getElementById('ap-stream-scroll');
  if (streamEl && currentRunId) {
    const saved = auxRunScrollState.get(currentRunId);
    const shouldFollow = saved ? saved.atBottom : Boolean(currentRun && isRunActive(currentRun.status));
    streamEl.scrollTop = shouldFollow ? streamEl.scrollHeight : (saved?.scrollTop ?? 0);
    streamEl.addEventListener('scroll', () => {
      auxRunScrollState.set(currentRunId, {
        scrollTop: streamEl.scrollTop,
        atBottom: streamEl.scrollHeight - streamEl.scrollTop - streamEl.clientHeight <= 28
      });
    });
  }

  for (const term of root.querySelectorAll<HTMLElement>('[data-tl-term]')) {
    const id = term.dataset.tlTerm || '';
    const prev = savedTermScroll.get(id);
    const shouldPin = prev ? prev.atBottom : (auxTermPinnedBottom.get(id) ?? true);
    term.scrollTop = shouldPin ? term.scrollHeight : (prev?.scrollTop ?? term.scrollHeight);
    term.addEventListener('scroll', () => {
      auxTermPinnedBottom.set(id, term.scrollHeight - term.scrollTop - term.clientHeight <= 24);
    });
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-ap-select-run]')) {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.apSelectRun;
      if (targetId && targetId !== currentRunId) {
        selectAuxRun(targetId, false);
      }
    });
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-tl-group-toggle]')) {
    btn.addEventListener('click', () => {
      const gid = btn.dataset.tlGroupToggle;
      if (!gid) return;
      if (auxExpandedGroupIds.has(gid)) auxExpandedGroupIds.delete(gid);
      else auxExpandedGroupIds.add(gid);
      renderInline();
    });
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-tl-item-toggle]')) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.tlItemToggle;
      if (!id) return;
      if (auxExpandedItemIds.has(id)) auxExpandedItemIds.delete(id);
      else auxExpandedItemIds.add(id);
      renderInline();
    });
  }

  root.querySelector<HTMLButtonElement>('[data-ap-menu-toggle]')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    auxModelMenuOpen = false;
    auxSessionMenuOpen = !auxSessionMenuOpen;
    if (!auxSessionMenuOpen) auxSessionSearch = '';
    renderInline();
    if (auxSessionMenuOpen) {
      root.querySelector<HTMLInputElement>('[data-ap-session-search]')?.focus();
    }
  });

  root.querySelector<HTMLButtonElement>('[data-ap-model-menu-toggle]')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    auxSessionMenuOpen = false;
    auxSessionSearch = '';
    auxModelMenuOpen = !auxModelMenuOpen;
    renderInline();
    if (auxModelMenuOpen && !auxModelsLoaded) {
      void fetchAuxModels(false);
    }
  });

  root.querySelector<HTMLButtonElement>('[data-ap-models-refresh]')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    void fetchAuxModels(true);
  });

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-ap-pick-model]')) {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const modelId = btn.dataset.apPickModel ?? '';
      void saveAuxPreferences({ defaultModel: modelId });
    });
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-ap-pick-effort]')) {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const effort = (btn.dataset.apPickEffort || 'inherit') as CodexReasoningEffort;
      void saveAuxPreferences({ defaultEffort: effort });
    });
  }

  const searchInput = root.querySelector<HTMLInputElement>('[data-ap-session-search]');
  if (searchInput) {
    searchInput.addEventListener('click', (ev) => ev.stopPropagation());
    searchInput.addEventListener('input', () => {
      auxSessionSearch = searchInput.value;
      renderInline();
    });
    if (activeSearch) {
      searchInput.focus();
      if (selStart !== null && selEnd !== null) searchInput.setSelectionRange(selStart, selEnd);
    }
  }

  root.querySelector<HTMLButtonElement>('[data-ap-session-auto]')?.addEventListener('click', () => {
    auxManualLockRunId = null;
    auxSessionMenuOpen = false;
    auxSessionSearch = '';
    const autoTarget = auxConversationId
      ? auxRuns.find((r) => r.conversationId === auxConversationId)
      : auxRuns[0];
    if (autoTarget && autoTarget.runId !== currentRunId) {
      selectAuxRun(autoTarget.runId, false);
    } else {
      renderInline();
    }
  });

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-ap-pick-run]')) {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.apPickRun;
      auxSessionMenuOpen = false;
      auxSessionSearch = '';
      if (targetId) {
        auxManualLockRunId = targetId;
        if (targetId !== currentRunId) {
          selectAuxRun(targetId, false);
        } else {
          renderInline();
        }
      }
    });
  }

  const copyText = (text: string, onDone: () => void): void => {
    const fallback = (): void => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      onDone();
    };
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(onDone).catch(fallback);
    } else {
      fallback();
    }
  };

  root.querySelector<HTMLButtonElement>('[data-ap-prompt-toggle]')?.addEventListener('click', () => {
    const rid = currentRun?.runId;
    if (!rid) return;
    if (auxExpandedPromptIds.has(rid)) auxExpandedPromptIds.delete(rid);
    else auxExpandedPromptIds.add(rid);
    renderInline();
  });

  root.querySelector<HTMLButtonElement>('[data-ap-copy-prompt]')?.addEventListener('click', () => {
    const text = (currentRun?.prompt || '').trim();
    if (!text) return;
    copyText(text, () => {
      auxPromptCopied = true;
      if (auxPromptCopiedTimer) clearTimeout(auxPromptCopiedTimer);
      auxPromptCopiedTimer = setTimeout(() => {
        auxPromptCopied = false;
        renderInline();
      }, 1500);
      renderInline();
    });
  });

  root.querySelector<HTMLButtonElement>('[data-ap-copy-final]')?.addEventListener('click', () => {
    const text = (currentRun?.finalMessage || '').trim();
    if (!text) return;
    copyText(text, () => {
      auxCopiedFeedback = true;
      if (auxCopiedTimer) clearTimeout(auxCopiedTimer);
      auxCopiedTimer = setTimeout(() => {
        auxCopiedFeedback = false;
        renderInline();
      }, 1500);
      renderInline();
    });
  });

  bindSharedDetailInteractions(runInlineAction, renderInline);
  const input = root.querySelector<HTMLInputElement>('.cdx-steer-input');
  if (input && activeInput) {
    input.focus();
    if (selStart !== null && selEnd !== null) input.setSelectionRange(selStart, selEnd);
  }
}

function applyHostSessionContext(ctx: unknown): void {
  const rec = ctx && typeof ctx === 'object' ? (ctx as Record<string, unknown>) : null;
  if (!rec) return;
  const sessionKey = typeof rec.session_key === 'string' ? rec.session_key.trim() : '';
  const convId = typeof rec.conversationId === 'string' ? rec.conversationId.trim() : '';
  const candidate = convId || sessionKey;
  if (candidate && candidate !== auxConversationId && !auxManualLockRunId) {
    auxConversationId = candidate;
    auxSessionRunIds.clear();
  }
}

async function bootstrapInline(): Promise<void> {
  document.documentElement.classList.add('is-aux-pane-mode');
  app = new App({ name: 'Agy Prism Codex Live', version: '0.6.0' }, {}, { autoResize: true });
  app.ontoolinput = ({ arguments: args }) => {
    const rec = (args && typeof args === 'object' ? args : {}) as Record<string, unknown>;
    if (!currentRun && typeof rec.prompt === 'string' && rec.prompt.trim()) {
      auxLoading = true;
      renderInline();
    }
  };
  app.ontoolresult = (result) => {
    const sc = result?.structuredContent as {
      ok?: boolean;
      mode?: 'started' | 'restore';
      conversationId?: string;
      defaultModel?: string;
      defaultEffort?: CodexReasoningEffort;
      run?: CodexRunSnapshot | null;
      runs?: CodexRunSummary[];
      theme?: string;
      locale?: string;
      error?: string;
    } | undefined;
    if (sc?.locale && sc.locale.toLowerCase().startsWith('en')) isEn = true;
    applyThemeFromHost(app?.getHostContext()?.theme, sc?.theme);
    auxLoading = false;
    if (typeof sc?.defaultModel === 'string') auxDefaultModel = sc.defaultModel;
    if (typeof sc?.defaultEffort === 'string' && sc.defaultEffort) auxDefaultEffort = sc.defaultEffort;
    const nextConvId = sc?.conversationId || sc?.run?.conversationId || null;
    if (nextConvId && nextConvId !== auxConversationId) {
      auxConversationId = nextConvId;
      auxSessionRunIds.clear();
    }
    if (Array.isArray(sc?.runs)) auxRuns = sc.runs;
    if (sc?.ok && sc.run) {
      upsertAuxRunSummary(sc.run);
      const isStarted = sc.mode === 'started' || !currentRunId;
      if (sc.mode === 'started') {
        auxManualLockRunId = null;
        auxSessionRunIds.add(sc.run.runId);
      } else if (auxSessionRunIds.size === 0) {
        auxSessionRunIds.add(sc.run.runId);
      }
      if (isStarted) {
        if (currentRunId && currentRunId !== sc.run.runId) {
          saveCurrentAuxScrollAndDraft();
        }
        currentRun = sc.run;
        currentRunId = sc.run.runId;
        steerDraft = auxRunDrafts.get(sc.run.runId) ?? '';
        auxRunScrollState.set(sc.run.runId, { scrollTop: 0, atBottom: isRunActive(sc.run.status) });
        actionFeedback = '';
        renderInline();
        subscribeInlineRun(sc.run.runId);
        startElapsedTicker();
      } else {
        renderInline();
      }
    } else if (sc?.ok) {
      renderInline();
    } else if (sc?.error) {
      actionFeedback = sc.error;
      renderInline();
    }
  };
  app.onhostcontextchanged = (ctx) => {
    if (ctx.theme) { applyDocumentTheme(ctx.theme); applyThemeFromHost(ctx.theme); }
    if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
    applyHostSessionContext(ctx);
  };

  if (!auxMenuOutsideBound) {
    auxMenuOutsideBound = true;
    document.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      let changed = false;
      if (auxSessionMenuOpen && !target?.closest('.ap-switch-wrap')) {
        auxSessionMenuOpen = false;
        auxSessionSearch = '';
        changed = true;
      }
      if (auxModelMenuOpen && !target?.closest('.ap-model-wrap')) {
        auxModelMenuOpen = false;
        changed = true;
      }
      if (changed) renderInline();
    });
  }

  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) { applyDocumentTheme(ctx.theme); applyThemeFromHost(ctx.theme); }
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx?.locale && ctx.locale.toLowerCase().startsWith('en')) isEn = true;
  applyHostSessionContext(ctx);
  connectAuxGlobalStream();
  void fetchAuxModels(false);
  if (!currentRun && auxRuns.length === 0) {
    auxLoading = true;
    renderInline();
    void fetchAuxRunsOnce();
  } else {
    renderInline();
  }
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
