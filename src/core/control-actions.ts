// 会话分类控制的单一真源（由 MCP Server 与 CDP Sidecar 共用，消除重复与漂移）

import type { SessionSearchService } from './session-search.js';
import {
  assignSessionTaxonomy,
  buildOfficialSyncAnnotations,
  createFolder,
  deleteAutoRule,
  deleteFolder,
  deleteTag,
  loadTaxonomyStore,
  moveFolder,
  renameFolder,
  reorderFolders,
  reorderSessionsInFolder,
  saveTaxonomyStore,
  setFolderPrompt,
  setFoldersCollapsed,
  setProjectStyle,
  upsertAutoRule,
  upsertTag
} from './session-taxonomy.js';
import { isSafeConversationId, redactSecrets } from '../shared/security-utils.js';
import type { SessionTaxonomyStore, TaxonomyAutoRule } from '../shared/types.js';

export type InputKind = 'string' | 'number' | 'boolean' | 'strings' | 'nullableString' | 'object';

export function validateInput(args: Record<string, unknown>, fields: Record<string, InputKind>, required: string[] = []): void {
  for (const key of required) if (args[key] === undefined) throw new Error('缺少参数 ' + key);
  for (const [key, kind] of Object.entries(fields)) {
    const value = args[key];
    if (value === undefined) continue;
    const valid = kind === 'strings' ? Array.isArray(value) && value.every((item) => typeof item === 'string')
      : kind === 'nullableString' ? value === null || typeof value === 'string'
        : kind === 'object' ? value !== null && typeof value === 'object' && !Array.isArray(value)
          : typeof value === kind && (kind !== 'number' || Number.isFinite(value));
    if (!valid) throw new Error('参数类型无效：' + key);
  }
}

export async function controlTaxonomy(
  storageDir: string,
  args: Record<string, unknown>,
  sessions: Pick<SessionSearchService, 'updateSessionAnnotations'>,
  options?: { equivalentProjectKeys?: readonly string[] }
): Promise<Record<string, unknown>> {
  validateInput(args, {
    action: 'string', projectKey: 'string', parentId: 'nullableString', folderId: 'nullableString', name: 'string',
    color: 'string', icon: 'string', customPrompt: 'string', collapsed: 'boolean', collapsedById: 'object',
    sortOrder: 'number', id: 'string', description: 'string', tagIdOrName: 'string', conversationId: 'string',
    tags: 'strings', folderKey: 'string', orderedConversationIds: 'strings', orderedFolderIds: 'strings', rule: 'object', ruleId: 'string'
  });
  const action = args.action ?? 'get';
  const store = loadTaxonomyStore(storageDir);
  const str = (key: string): string => typeof args[key] === 'string' ? args[key] as string : '';
  const opt = (key: string): string | undefined => args[key] as string | undefined;
  let result: { store: SessionTaxonomyStore; [key: string]: unknown };
  let affected: string[] = [];
  switch (action) {
    case 'get': return { ok: true, action, store };
    case 'create_folder': result = createFolder(store, {
      projectKey: str('projectKey'), name: str('name'),
      parentId: args.parentId as string | null | undefined, color: opt('color'), icon: opt('icon'),
      customPrompt: opt('customPrompt'), sortOrder: args.sortOrder as number | undefined
    }, options?.equivalentProjectKeys); break;
    case 'rename_folder': result = renameFolder(store, str('folderId'), str('name'), opt('color'), opt('icon')); break;
    case 'set_folder_prompt': result = setFolderPrompt(store, str('folderId'), opt('customPrompt') ?? ''); break;
    case 'set_folders_collapsed': {
      const updates: Record<string, boolean> = Object.create(null);
      if (args.collapsedById !== undefined) {
        const entries = Object.entries(args.collapsedById as Record<string, unknown>);
        if (entries.length > 2000) throw new Error('collapsedById 超过最大长度限制');
        for (const [key, value] of entries) {
          if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
          if (typeof value !== 'boolean') throw new Error('参数类型无效：collapsedById');
          updates[key] = value;
        }
      }
      if (typeof args.folderId === 'string' && args.folderId.trim() && typeof args.collapsed === 'boolean') {
        updates[args.folderId.trim()] = args.collapsed;
      }
      const collapsedRes = setFoldersCollapsed(store, updates);
      if (collapsedRes.changedIds.length === 0) {
        return { ok: true, action, store, changedIds: [] };
      }
      result = collapsedRes;
      break;
    }
    case 'set_project_style': result = setProjectStyle(store, str('projectKey'), { color: opt('color'), icon: opt('icon') }); break;
    case 'move_folder': result = moveFolder(
      store,
      str('folderId'),
      args.parentId as string | null ?? null,
      args.sortOrder as number | undefined,
      options?.equivalentProjectKeys,
      Array.isArray(args.orderedFolderIds) ? args.orderedFolderIds as string[] : undefined
    ); break;
    case 'delete_folder': {
      const deleted = deleteFolder(store, str('folderId')); result = deleted; affected = deleted.movedSessionIds; break;
    }
    case 'upsert_tag': result = upsertTag(store, { id: opt('id'), name: str('name'), color: opt('color'), description: opt('description') }); break;
    case 'delete_tag': {
      if (!str('tagIdOrName').trim()) throw new Error('缺少标签标识');
      const deleted = deleteTag(store, str('tagIdOrName')); result = deleted; affected = deleted.affectedSessionIds; break;
    }
    case 'assign': {
      const cid = str('conversationId').trim();
      if (!isSafeConversationId(cid)) throw new Error('conversationId 无效');
      result = assignSessionTaxonomy(store, cid, {
        folderId: args.folderId as string | null | undefined,
        tags: args.tags as string[] | undefined, sortOrder: args.sortOrder as number | undefined, projectKey: opt('projectKey')
      });
      affected = [cid]; break;
    }
    case 'reorder': {
      if (!Array.isArray(args.orderedConversationIds)) throw new Error('缺少 orderedConversationIds');
      if (args.orderedConversationIds.length > 500) throw new Error('orderedConversationIds 超过最大长度限制');
      const orderedIds = (args.orderedConversationIds as unknown[]).map((item) => String(item ?? '').trim()).filter(Boolean);
      if (orderedIds.some((id) => !isSafeConversationId(id))) throw new Error('orderedConversationIds 包含非法 conversationId');
      result = { store: reorderSessionsInFolder(store, str('folderKey'), orderedIds) }; break;
    }
    case 'reorder_folders':
      if (!Array.isArray(args.orderedFolderIds)) throw new Error('缺少 orderedFolderIds');
      result = {
        store: reorderFolders(
          store,
          str('projectKey'),
          (args.parentId as string | null | undefined) ?? null,
          args.orderedFolderIds as string[],
          options?.equivalentProjectKeys
        )
      }; break;
    case 'upsert_rule': {
      if (!args.rule) throw new Error('缺少 rule');
      const rule = args.rule as Record<string, unknown>;
      validateInput(rule, {
        id: 'string', name: 'string', enabled: 'boolean', projectKey: 'string', matchType: 'string',
        pattern: 'string', targetFolderId: 'string', addTags: 'strings'
      }, ['name', 'enabled', 'matchType', 'pattern', 'addTags']);
      result = upsertAutoRule(store, rule as unknown as Omit<TaxonomyAutoRule, 'id'> & { id?: string }); break;
    }
    case 'delete_rule':
      if (!str('ruleId').trim()) throw new Error('缺少 ruleId');
      result = deleteAutoRule(store, str('ruleId')); break;
    default: throw new Error('不支持的分类操作');
  }
  // 本地落盘先于网络请求，官方不可用时保留用户已完成的分类并返回告警。
  saveTaxonomyStore(storageDir, result.store);
  const warnings: string[] = [];
  await Promise.all(affected.map(async (cid) => {
    try {
      const sync = await sessions.updateSessionAnnotations(cid, buildOfficialSyncAnnotations(cid, result.store));
      if (!sync.ok) warnings.push(cid + ': ' + (sync.error || '官方同步失败'));
    } catch (err) { warnings.push(cid + ': ' + String(err)); }
  }));
  return { ok: true, action, ...result, ...(warnings.length ? { syncWarning: redactSecrets(warnings.join('; ')) } : {}) };
}
