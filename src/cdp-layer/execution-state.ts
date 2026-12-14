// 主对话执行态权威判定模块：融合宿主主 Composer（取消按钮 + AgentInputBox React Fiber）、
// 官方 ConversationService runState 与 transcript 任务进度，杜绝运行中极光闪烁与暂停后残留

import type { ConversationRunState, TaskProgressSnapshot } from '../shared/types.js';
import type { HorizonGlowState } from './prism-fx.js';

export type EffectiveTaskPhase = TaskProgressSnapshot['phase'];

export interface HostComposerRunProbe {
  hasPrimaryComposer: boolean;
  hasCancelButton: boolean;
  fiberIsRunning: boolean | null;
  conversationId?: string;
}

export interface ExecutionStateResolutionInput {
  isNewChat: boolean;
  currentConversationId?: string | null;
  payloadConversationId?: string | null;
  host: HostComposerRunProbe;
  serverRunState?: ConversationRunState | null;
  taskProgress?: TaskProgressSnapshot | null;
  /** 当前会话子树中仍在运行/思考的子代理数量（与主输入框解耦，防子代理运行期被误判为已完成） */
  activeSubagentCount?: number;
  previousRunning: boolean;
  pendingEndTransition?: boolean;
}

export interface EffectiveExecutionState {
  isRunning: boolean;
  phase: EffectiveTaskPhase;
  auroraState: HorizonGlowState;
  didJustComplete: boolean;
  didJustError: boolean;
  didJustPause: boolean;
  /** 当前是否存在运行中子代理（即便主输入框自身处于等待回调空闲态） */
  hasActiveSubagents?: boolean;
  source: 'host_cancel_button' | 'host_fiber' | 'server_run_state' | 'subagent_active' | 'task_progress' | 'idle';
}

const SIDE_OR_FLOATING_ANCESTOR_SELECTOR =
  '[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"], [data-testid="floating-composer"], [data-floating-composer="true"], .floating-composer, .agy-floating-composer, [data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"], dialog[open]';

const PRIMARY_COMPOSER_SELECTOR =
  '.surface-composer-card, [data-testid="agent-input-box"], .surface-composer';

const CANCEL_BUTTON_SELECTOR =
  '[data-testid="input-cancel-button"], [data-testid="stop-button"]';

export function isRunningTaskPhase(phase?: EffectiveTaskPhase | null): boolean {
  return phase === 'thinking' || phase === 'running_tool' || phase === 'waiting_subagent';
}

function isElementVisible(el: HTMLElement): boolean {
  try {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function findPrimaryComposerElement(doc: Document): HTMLElement | null {
  const candidates = doc.querySelectorAll<HTMLElement>(PRIMARY_COMPOSER_SELECTOR);
  let fallback: HTMLElement | null = null;
  for (let i = 0; i < candidates.length; i++) {
    const el = candidates[i];
    if (el.closest?.(SIDE_OR_FLOATING_ANCESTOR_SELECTOR)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 36) continue;
    if (typeof window !== 'undefined') {
      if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) {
        continue;
      }
    }
    if (el.classList?.contains('surface-composer-card')) return el;
    if (!fallback) fallback = el;
  }
  return fallback;
}

function readComposerFiberRunState(composer: HTMLElement): {
  fiberIsRunning: boolean | null;
  conversationId?: string;
} {
  const fiberKey = Object.keys(composer).find(
    (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
  );
  if (!fiberKey) return { fiberIsRunning: null };

  let cur = (composer as unknown as Record<string, unknown>)[fiberKey] as Record<string, unknown> | null;
  let fiberIsRunning: boolean | null = null;
  let conversationId: string | undefined;

  for (let depth = 0; depth < 24 && cur; depth++) {
    const props = (cur.memoizedProps ?? cur.pendingProps) as Record<string, unknown> | undefined;
    if (props && typeof props === 'object') {
      if (props.isSubagent === true) {
        return { fiberIsRunning: null };
      }
      if (!conversationId) {
        if (typeof props.conversationId === 'string' && props.conversationId.length > 8) {
          conversationId = props.conversationId;
        } else if (typeof props.cascadeId === 'string' && props.cascadeId.length > 8) {
          conversationId = props.cascadeId;
        }
      }
      if (
        fiberIsRunning === null &&
        typeof props.isRunning === 'boolean' &&
        ('cancelInvocation' in props ||
          'inExistingConversation' in props ||
          'cascadeId' in props ||
          'isConvoLoading' in props)
      ) {
        fiberIsRunning = props.isRunning;
      }
    }
    if (fiberIsRunning !== null && conversationId) break;
    cur = (cur.return as Record<string, unknown> | null) ?? null;
  }

  return { fiberIsRunning, conversationId };
}

/**
 * 读取当前主对话输入框的即时运行态（仅探测主输入框，严格排除侧边提问面板与子代理标签页）
 */
export function detectHostComposerRunState(doc: Document = document): HostComposerRunProbe {
  const composer = findPrimaryComposerElement(doc);
  if (!composer) {
    return {
      hasPrimaryComposer: false,
      hasCancelButton: false,
      fiberIsRunning: null
    };
  }

  let hasCancelButton = false;
  const cancelBtns = composer.querySelectorAll<HTMLElement>(CANCEL_BUTTON_SELECTOR);
  for (let i = 0; i < cancelBtns.length; i++) {
    const btn = cancelBtns[i];
    if (btn.closest?.(SIDE_OR_FLOATING_ANCESTOR_SELECTOR)) continue;
    if (isElementVisible(btn)) {
      hasCancelButton = true;
      break;
    }
  }

  const { fiberIsRunning, conversationId } = readComposerFiberRunState(composer);
  return {
    hasPrimaryComposer: true,
    hasCancelButton,
    fiberIsRunning,
    conversationId
  };
}

/**
 * 统一计算当前会话的权威运行态、阶段与 Composer Aurora 目标态：
 * 1. 宿主主输入框取消按钮 / AgentInputBox.isRunning 优先（0ms 响应启动与停止/暂停）；
 * 2. 官方 ConversationService.GetConversation 的 runState 次之（不受工具与思考间隙影响，也不受遗留 in_progress 清单误导）；
 * 3. transcript 任务进度用于细化阶段（thinking / running_tool / waiting_subagent / paused / completed / error）与离线兜底；
 * 4. 仅在真实“运行中 -> 完成/异常”边沿触发一次结束余晖，空闲/暂停态绝不保持或反复重燃 Aurora。
 */
export function resolveEffectiveExecutionState(
  input: ExecutionStateResolutionInput
): EffectiveExecutionState {
  const currentCid = (input.currentConversationId || '').trim();
  const payloadCid = (input.payloadConversationId || '').trim();
  const hostCid = (input.host.conversationId || '').trim();

  const payloadMismatch =
    input.isNewChat || Boolean(currentCid && payloadCid && currentCid !== payloadCid);
  const hostMismatch = Boolean(currentCid && hostCid && currentCid !== hostCid);

  const tp = payloadMismatch ? null : (input.taskProgress ?? null);
  const serverRunState = payloadMismatch ? null : (input.serverRunState ?? tp?.runState ?? null);
  const activeSubagentCount = payloadMismatch
    ? 0
    : Math.max(0, input.activeSubagentCount ?? tp?.activeSubagentCount ?? 0);
  const hasActiveSubagents =
    activeSubagentCount > 0 && serverRunState !== 'RUN_STATE_CANCELLING';

  let isRunning = false;
  let source: EffectiveExecutionState['source'] = 'idle';

  if (!input.isNewChat && !hostMismatch && input.host.hasCancelButton) {
    isRunning = true;
    source = 'host_cancel_button';
  } else if (!input.isNewChat && !hostMismatch && input.host.fiberIsRunning !== null) {
    isRunning = input.host.fiberIsRunning;
    source = 'host_fiber';
  } else if (serverRunState !== null) {
    isRunning = serverRunState === 'RUN_STATE_RUNNING';
    source = 'server_run_state';
  } else if (tp && isRunningTaskPhase(tp.phase)) {
    isRunning = true;
    source = 'task_progress';
  }

  // 主会话自身派发子代理后常进入 IDLE 等待回调（主输入框无取消按钮且 fiberIsRunning=false），
  // 若后端已确认子树中存在活跃运行/思考中的子代理且主会话未处于暂停/异常终态，会话整体仍处于运行态。
  if (!isRunning && hasActiveSubagents && tp?.phase !== 'paused' && tp?.phase !== 'error') {
    isRunning = true;
    source = 'subagent_active';
  }

  let phase: EffectiveTaskPhase = 'idle';
  if (isRunning) {
    if (source === 'subagent_active') {
      phase = 'waiting_subagent';
    } else {
      phase = tp && isRunningTaskPhase(tp.phase) ? tp.phase : 'thinking';
    }
  } else if (tp) {
    if (tp.phase === 'error') {
      phase = 'error';
    } else if (tp.phase === 'paused') {
      phase = 'paused';
    } else if (tp.phase === 'completed') {
      phase = 'completed';
    } else if (isRunningTaskPhase(tp.phase)) {
      // 宿主或服务端已确认停止/非运行，而 transcript 仍停在半途步骤 -> 归为已暂停而非继续运行
      phase = 'paused';
    } else {
      phase = 'idle';
    }
  } else if (serverRunState === 'RUN_STATE_CANCELLING') {
    phase = 'paused';
  }

  const endEdgeActive = input.previousRunning || Boolean(input.pendingEndTransition);
  const didJustComplete = !isRunning && endEdgeActive && phase === 'completed';
  const didJustError = !isRunning && endEdgeActive && phase === 'error';
  const didJustPause = !isRunning && endEdgeActive && phase === 'paused';

  let auroraState: HorizonGlowState = 'idle';
  if (isRunning) {
    auroraState = 'working';
  } else if (didJustComplete) {
    auroraState = 'success';
  } else if (didJustError) {
    auroraState = 'error';
  }

  return {
    isRunning,
    phase,
    auroraState,
    didJustComplete,
    didJustError,
    didJustPause,
    ...(hasActiveSubagents ? { hasActiveSubagents: true } : {}),
    source
  };
}
