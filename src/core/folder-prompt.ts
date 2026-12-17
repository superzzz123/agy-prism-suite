import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appendHookAudit } from '../shared/audit.js';
import { isSafeConversationId, trimUtf8 } from '../shared/security-utils.js';
import { resolveDataDir } from '../shared/settings.js';
import type { ProjectFolderNode, SessionTaxonomyStore } from '../shared/types.js';
import { loadTaxonomyStore } from './session-taxonomy.js';

const MAX_ANCESTOR_DEPTH = 32;
const MAX_COMBINED_PROMPT_BYTES = 16_000;
const MAX_STATE_ENTRIES = 1000;
const STATE_FILE_NAME = 'folder-prompt-state.json';

export interface ResolvedFolderPromptSegment {
  folderId: string;
  folderName: string;
  prompt: string;
}

export interface ResolvedFolderPrompt {
  folderId: string;
  folderPath: string;
  segments: ResolvedFolderPromptSegment[];
  fingerprint: string;
}

export type FolderPromptInjectMode = 'initial' | 'folder_changed' | 'prompt_updated' | 'post_compact';

export interface InjectedSystemMessageStep {
  systemMessage: {
    systemMessage: string;
    metadata?: Record<string, unknown>;
  };
}

export interface FolderPromptInjectionResult {
  injected: boolean;
  reason:
    | FolderPromptInjectMode
    | 'subagent_skipped'
    | 'invalid_conversation_id'
    | 'no_prompt'
    | 'already_applied';
  resolved?: ResolvedFolderPrompt;
  systemMessage?: string;
  userMarkdown?: string;
  step?: InjectedSystemMessageStep;
}

interface FolderPromptStateEntry {
  folderId: string;
  fingerprint: string;
  appliedAtMs: number;
}

type FolderPromptStateMap = Record<string, FolderPromptStateEntry>;

function loadInjectState(stateFile: string): FolderPromptStateMap {
  try {
    if (!existsSync(stateFile)) return {};
    if (lstatSync(stateFile).isSymbolicLink()) return {};
    const parsed = JSON.parse(readFileSync(stateFile, 'utf8')) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: FolderPromptStateMap = {};
    for (const [cid, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!cid || cid === '__proto__' || cid === 'constructor' || cid === 'prototype') continue;
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      const rec = value as Record<string, unknown>;
      if (typeof rec.folderId === 'string' && typeof rec.fingerprint === 'string') {
        out[cid] = {
          folderId: rec.folderId,
          fingerprint: rec.fingerprint,
          appliedAtMs: typeof rec.appliedAtMs === 'number' && Number.isFinite(rec.appliedAtMs) ? rec.appliedAtMs : 0
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function saveInjectState(dataDir: string, stateFile: string, state: FolderPromptStateMap): void {
  try {
    mkdirSync(dataDir, { recursive: true });
    if (existsSync(stateFile) && lstatSync(stateFile).isSymbolicLink()) return;
    const entries = Object.entries(state);
    let compact = state;
    if (entries.length > MAX_STATE_ENTRIES) {
      entries.sort((a, b) => b[1].appliedAtMs - a[1].appliedAtMs);
      compact = Object.fromEntries(entries.slice(0, MAX_STATE_ENTRIES));
    }
    const tmp = `${stateFile}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(compact, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, stateFile);
  } catch {
    // 状态文件写入异常不阻断主流程
  }
}

/**
 * 解析指定分区的完整提示词链路：沿父分区向上追溯到顶层后按「父 -> 子」拼接生效。
 * 遇到异常环引用或超过深度上限时自动截断，保证不会死循环。
 */
export function resolveFolderPromptChain(
  store: SessionTaxonomyStore,
  folderId: string
): ResolvedFolderPrompt | null {
  const cleanId = typeof folderId === 'string' ? folderId.trim() : '';
  if (!cleanId) return null;
  const byId = new Map(store.folders.map((folder) => [folder.id, folder]));
  const current = byId.get(cleanId);
  if (!current) return null;

  const chain: ProjectFolderNode[] = [];
  const visited = new Set<string>();
  let cursor: ProjectFolderNode | undefined = current;
  while (cursor && !visited.has(cursor.id) && chain.length < MAX_ANCESTOR_DEPTH) {
    visited.add(cursor.id);
    chain.push(cursor);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
  }
  chain.reverse();

  const segments: ResolvedFolderPromptSegment[] = [];
  for (const node of chain) {
    const prompt = typeof node.customPrompt === 'string' ? node.customPrompt.trim() : '';
    if (prompt) {
      segments.push({ folderId: node.id, folderName: node.name, prompt });
    }
  }
  if (segments.length === 0) return null;

  const folderPath = chain.map((node) => node.name).join(' / ');
  const hashSeed = [
    current.id,
    folderPath,
    ...segments.map((seg) => `${seg.folderId}:${seg.prompt}`)
  ].join('\n---\n');
  const fingerprint = createHash('sha256').update(hashSeed).digest('hex').slice(0, 16);

  return {
    folderId: current.id,
    folderPath,
    segments,
    fingerprint
  };
}

/** 根据会话 ID 查找其在本地分区树中的有效分区提示词链路。 */
export function resolveConversationFolderPrompt(
  conversationId: string,
  dataDir?: string,
  options?: { store?: SessionTaxonomyStore }
): ResolvedFolderPrompt | null {
  const cid = typeof conversationId === 'string' ? conversationId.trim() : '';
  if (!cid || !isSafeConversationId(cid)) return null;
  const store = options?.store ?? loadTaxonomyStore(dataDir || resolveDataDir());
  const meta = Object.hasOwn(store.sessions, cid) ? store.sessions[cid] : undefined;
  const folderId = meta?.folderId ?? '';
  if (!folderId) return null;
  return resolveFolderPromptChain(store, folderId);
}

/** 构造不同注入时机对应的系统消息正文与面向用户的轻量 Markdown 提示。 */
export function buildFolderPromptMessage(
  resolved: ResolvedFolderPrompt,
  mode: FolderPromptInjectMode
): { systemMessage: string; userMarkdown: string } {
  const multi = resolved.segments.length > 1;
  const body = multi
    ? resolved.segments
        .map((seg, idx) => `### ${idx + 1}. ${seg.folderName}\n${seg.prompt}`)
        .join('\n\n')
    : resolved.segments[0].prompt;

  let header = '';
  if (mode === 'post_compact') {
    header = multi
      ? `（对话压缩后重新加载）当前对话所属分区：${resolved.folderPath}\n以下为从父分区到当前子分区的专属背景与约定（按层级依次生效，如子分区更具体则以子分区为准），请继续遵守：`
      : `（对话压缩后重新加载）当前对话所属分区：${resolved.folderPath}\n以下为该分区的专属背景与约定，请继续遵守：`;
  } else if (mode === 'folder_changed') {
    header = multi
      ? `当前对话已调整至新分区：${resolved.folderPath}\n以下为新分区从父到子的专属背景与约定（如子分区更具体则以子分区为准），请从本轮起改为遵循以下分区上下文：`
      : `当前对话已调整至新分区：${resolved.folderPath}\n以下为该分区的专属背景与约定，请从本轮起改为遵循以下分区上下文：`;
  } else if (mode === 'prompt_updated') {
    header = multi
      ? `当前对话所属分区「${resolved.folderPath}」的分区提示词已更新（按父到子合并生效），请以以下最新版本为准：`
      : `当前对话所属分区「${resolved.folderPath}」的提示词已更新，请以以下最新版本为准：`;
  } else {
    header = multi
      ? `当前对话所属分区：${resolved.folderPath}\n以下为从父分区到当前子分区的专属背景与约定（按层级依次生效，如子分区更具体则以子分区为准）：`
      : `当前对话所属分区：${resolved.folderPath}\n以下为该分区的专属背景与约定，请在本对话中持续遵守：`;
  }

  const systemMessage = trimUtf8(`[agy-prism-suite folder prompt]\n${header}\n\n${body}`, MAX_COMBINED_PROMPT_BYTES);
  const multiSuffix = multi ? `（合并 ${resolved.segments.length} 级分区）` : '';
  const safePath = resolved.folderPath.replace(/`/g, "'");
  const titleByMode: Record<FolderPromptInjectMode, string> = {
    initial: '已加载分区提示词',
    folder_changed: '已切换分区提示词',
    prompt_updated: '已更新分区提示词',
    post_compact: '压缩后已重新加载分区提示词'
  };
  const userMarkdown = `> **${titleByMode[mode]}** · \`${safePath}\`${multiSuffix}`;
  return { systemMessage, userMarkdown };
}

/**
 * 评估并在需要时生成某会话的分区提示词注入步骤（由 SessionStart 与 PreInvocation 共用）。
 * - 相同分区与内容指纹只注入一次，后续轮次零开销跳过、不影响 Prompt 缓存；
 * - 事后拖入分区、切换分区、编辑分区提示词或对话压缩后会自动补注。
 */
export function evaluateFolderPromptInjection(input: {
  conversationId?: string;
  rootConversationId?: string;
  dataDir?: string;
  source: 'session-start' | 'pre-invocation';
  forceReinject?: boolean;
  nowMs?: number;
}): FolderPromptInjectionResult {
  const cid = (input.conversationId || '').trim();
  const rootCid = (input.rootConversationId || '').trim();
  if (cid && rootCid && cid !== rootCid) {
    return { injected: false, reason: 'subagent_skipped' };
  }
  if (!cid || !isSafeConversationId(cid)) {
    return { injected: false, reason: 'invalid_conversation_id' };
  }

  const dataDir = input.dataDir || resolveDataDir();
  const stateFile = join(dataDir, STATE_FILE_NAME);
  const state = loadInjectState(stateFile);
  const prev = Object.hasOwn(state, cid) ? state[cid] : undefined;
  const resolved = resolveConversationFolderPrompt(cid, dataDir);

  if (!resolved) {
    if (prev) {
      delete state[cid];
      saveInjectState(dataDir, stateFile, state);
    }
    return { injected: false, reason: 'no_prompt' };
  }

  if (!input.forceReinject && prev && prev.fingerprint === resolved.fingerprint) {
    return { injected: false, reason: 'already_applied', resolved };
  }

  const mode: FolderPromptInjectMode = input.forceReinject
    ? 'post_compact'
    : prev && prev.folderId !== resolved.folderId
      ? 'folder_changed'
      : prev
        ? 'prompt_updated'
        : 'initial';

  const { systemMessage, userMarkdown } = buildFolderPromptMessage(resolved, mode);
  state[cid] = {
    folderId: resolved.folderId,
    fingerprint: resolved.fingerprint,
    appliedAtMs: input.nowMs ?? Date.now()
  };
  saveInjectState(dataDir, stateFile, state);

  appendHookAudit(dataDir, {
    tsMs: input.nowMs ?? Date.now(),
    hook: input.source === 'session-start' ? 'session-start' : 'compact-rehydrate',
    conversationId: cid,
    status: 'applied',
    summary: `注入分区提示词（${resolved.folderPath}，${mode}，${Buffer.byteLength(systemMessage, 'utf8')}B）`,
    detail: `合并 ${resolved.segments.length} 级分区提示词`
  });

  return {
    injected: true,
    reason: mode,
    resolved,
    systemMessage,
    userMarkdown,
    step: {
      systemMessage: {
        systemMessage,
        metadata: { user_markdown: userMarkdown }
      }
    }
  };
}
