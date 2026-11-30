// 提示词片段与会话分类控制的单一真源（由 MCP Server、CDP Sidecar 与配置备份模块共用，消除三方重复与漂移）

import { randomUUID } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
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
  upsertAutoRule,
  upsertTag
} from './session-taxonomy.js';
import { isSafeConversationId, redactSecrets } from '../shared/security-utils.js';
import type { PromptSnippetItem, SessionTaxonomyStore, TaxonomyAutoRule } from '../shared/types.js';

/** 内置默认 ;; 常用提示词片段 */
export const DEFAULT_PROMPT_SNIPPETS: readonly PromptSnippetItem[] = [
  {
    id: 'builtin-review', trigger: 'review', title: '审查当前改动', scope: 'global',
    tags: ['代码审查', '风险', 'review'], updatedAtMs: 0,
    content: '请审查当前分支 {{branch}} 的改动，结合需求和相关调用链核对行为。\n工作区状态：{{git_status}}\n优先找出可复现的逻辑错误、边界遗漏和兼容性风险，按严重程度给出文件位置、触发条件、影响及修复建议。区分已验证事实和待确认推断；没有明确问题时如实说明，并列出验证范围。'
  },
  {
    id: 'builtin-fix', trigger: 'fix', title: '定位并修复问题', scope: 'global',
    tags: ['修复', '排查', 'bug'], updatedAtMs: 0,
    content: '请先根据现有报错和复现步骤定位根因，追踪输入、关键分支和实际失败位置，再做能够解决问题的最小修改。\n当前分支：{{branch}}\n保留无关改动，为关键边界添加中文注释，并用针对性的验证确认原问题得到修复。最后说明根因、修改内容、验证结果和仍未确认的事项。'
  },
  {
    id: 'builtin-test', trigger: 'test', title: '补齐关键行为测试', scope: 'global',
    tags: ['测试', '边界', '回归'], updatedAtMs: 0,
    content: '请阅读当前实现与调用方，围绕真实业务行为补齐必要的测试。\n覆盖正常路径、输入边界、失败处理和本次修改可能影响的回归场景；断言对外结果，避免复刻内部实现。优先使用仓库已有测试工具和夹具，执行相关测试后说明覆盖范围、结果及未覆盖的风险。'
  },
  {
    id: 'builtin-handoff', trigger: 'handoff', title: '整理开发交接', scope: 'global',
    tags: ['交接', '进度', '上下文'], updatedAtMs: 0,
    content: '请根据本次工作的实际证据整理开发交接。\n日期：{{date}}\n分支：{{branch}}\n工作区状态：{{git_status}}\n说明目标与边界、已完成改动、关键设计取舍、相关文件入口、执行过的验证及结果。单独列出未解决问题和下一步可直接执行的事项；不要把计划写成已完成，也不要记录凭据。'
  },
  {
    id: 'builtin-refactor', trigger: 'refactor', title: '保持行为的小步重构', scope: 'global',
    tags: ['重构', '可读性', '维护'], updatedAtMs: 0,
    content: '请在保持现有对外接口和业务行为的前提下，简化当前代码。\n先确认调用方、边界条件和验证方式，再优先消除重复、拆分过长逻辑和减少嵌套。沿用仓库已有模式，不引入无必要的抽象或依赖；保留错误处理，并说明如何确认重构前后的行为一致。'
  },
  {
    id: 'builtin-explain', trigger: 'explain', title: '解释实现与业务流程', scope: 'global',
    tags: ['解释', '流程', '学习'], updatedAtMs: 0,
    content: '请结合当前代码解释这段功能：先说明它解决的业务问题，再按输入、处理步骤、依赖调用和输出串起执行过程。\n引用关键文件与符号，给出一个具体例子，并解释重要分支、数据转换、异常传播和边界条件。区分代码能够证明的行为与需要运行环境才能确认的行为。'
  },
  {
    id: 'builtin-commit', trigger: 'commit', title: '生成中文提交说明', scope: 'global',
    tags: ['提交说明', 'git', '变更'], updatedAtMs: 0,
    content: '请阅读当前实际差异，为分支 {{branch}} 生成简短、准确的中文提交说明。\n工作区状态：{{git_status}}\n说明本次修改解决的问题和最终行为，不包含无关改动，不使用英文类型前缀。若存在明确的 Bug 编号，以 FixBug#编号 开头；仅输出建议的提交信息，不执行提交。'
  }
];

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

function cloneDefaultSnippets(): PromptSnippetItem[] {
  return DEFAULT_PROMPT_SNIPPETS.map((item) => ({ ...item, tags: [...(item.tags ?? [])] }));
}

export function sanitizePromptSnippetInput(raw: unknown, existing?: PromptSnippetItem): PromptSnippetItem {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('snippet 必须为对象');
  const input = raw as Record<string, unknown>;
  validateInput(input, { id: 'string', trigger: 'string', title: 'string', content: 'string', scope: 'string', projectKey: 'string', tags: 'strings' });
  const merged: Record<string, unknown> = { ...existing, ...input };
  const text = (key: string, max: number, multiline = false): string => {
    const value = merged[key];
    if (typeof value !== 'string') throw new Error(key + ' 必须为字符串');
    if (key === 'trigger' && /[\x00-\x1f\x7f]/.test(value)) throw new Error('trigger 禁止控制字符');
    const clean = value.replace(multiline ? /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g : /[\x00-\x1f\x7f]/g, '').trim();
    const result = key === 'trigger' ? clean.replace(/^;;/, '').trim() : clean;
    if (!result || result.length > max) throw new Error(key + ' 为空或超过长度上限');
    return result;
  };
  const scope = merged.scope ?? 'global';
  if (scope !== 'global' && scope !== 'project') throw new Error('scope 必须为 global 或 project');
  const projectKey = typeof merged.projectKey === 'string' ? merged.projectKey.replace(/[\x00-\x1f\x7f]/g, '').trim() : '';
  if (projectKey.length > 160) throw new Error('projectKey 超过长度上限');
  const id = typeof merged.id === 'string' ? merged.id.replace(/[\x00-\x1f\x7f]/g, '').trim() : randomUUID();
  if (!id || id.length > 128) throw new Error('id 无效');
  const tags = [...new Set((Array.isArray(merged.tags) ? merged.tags : []).filter((tag): tag is string => typeof tag === 'string')
    .map((tag) => tag.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 64)).filter(Boolean))].slice(0, 10);
  return {
    id,
    trigger: text('trigger', 32),
    title: text('title', 80),
    content: text('content', 4000, true),
    scope,
    ...(projectKey ? { projectKey } : {}),
    tags,
    updatedAtMs: Date.now()
  };
}

export function sanitizePromptSnippetList(rawValues: unknown): PromptSnippetItem[] {
  if (!Array.isArray(rawValues)) return [];
  const items: PromptSnippetItem[] = [];
  const seenIds = new Set<string>();
  for (const value of rawValues.slice(0, 200)) {
    try {
      const item = sanitizePromptSnippetInput(value);
      if (seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      const stamp = (value as Record<string, unknown>).updatedAtMs;
      item.updatedAtMs = typeof stamp === 'number' && Number.isFinite(stamp) ? stamp : 0;
      items.push(item);
    } catch { /* 单条损坏不影响其余片段。 */ }
  }
  return items;
}

export function loadPromptSnippetsFile(storageDir: string): { items: PromptSnippetItem[]; isDefault: boolean } {
  try {
    const filePath = join(storageDir, 'prompt-snippets.json');
    const st = lstatSync(filePath);
    if (st.isSymbolicLink() || !st.isFile() || st.size > 4_000_000) throw new Error('片段文件无效');
    const raw: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
    const values = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? (raw as Record<string, unknown>).items : undefined);
    if (!Array.isArray(values)) throw new Error('片段格式无效');
    const items = sanitizePromptSnippetList(values);
    if (values.length && !items.length) throw new Error('片段均无效');
    return { items, isDefault: false };
  } catch {
    return { items: cloneDefaultSnippets(), isDefault: true };
  }
}

export function savePromptSnippetsFile(storageDir: string, items: PromptSnippetItem[]): void {
  mkdirSync(storageDir, { recursive: true });
  if (lstatSync(storageDir).isSymbolicLink()) throw new Error('片段目录不能为符号链接');
  const filePath = join(storageDir, 'prompt-snippets.json');
  try {
    if (lstatSync(filePath).isSymbolicLink()) throw new Error('片段文件不能为符号链接');
  } catch (err) { if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err; }
  const temporary = `${filePath}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, JSON.stringify({ version: 1, items }, null, 2), { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    renameSync(temporary, filePath);
  } catch (err) {
    try { unlinkSync(temporary); } catch { /* 临时文件尚未建立或已替换。 */ }
    throw err;
  }
}

export function controlSnippets(storageDir: string, args: Record<string, unknown>) {
  validateInput(args, { action: 'string', id: 'string', snippet: 'object' });
  const action = args.action ?? 'list';
  const loaded = loadPromptSnippetsFile(storageDir);
  let items = loaded.items;
  let item: PromptSnippetItem | undefined;
  let removed: boolean | undefined;
  if (action === 'upsert') {
    const raw = args.snippet as Record<string, unknown> | undefined;
    item = sanitizePromptSnippetInput(raw, items.find((entry) => entry.id === raw?.id));
    const index = items.findIndex((entry) => entry.id === item!.id);
    if (index >= 0) items[index] = item;
    else items.push(item);
    if (items.length > 200) throw new Error('最多保存 200 个片段');
  } else if (action === 'delete') {
    if (typeof args.id !== 'string' || !args.id.trim()) throw new Error('缺少片段 id');
    items = items.filter((entry) => entry.id !== args.id);
    removed = items.length !== loaded.items.length;
  } else if (action === 'reset') {
    items = cloneDefaultSnippets();
  } else if (action !== 'list') throw new Error('不支持的片段操作');
  if (action !== 'list') savePromptSnippetsFile(storageDir, items);
  return {
    ok: true,
    action,
    items,
    ...(item ? { item } : {}),
    ...(removed === undefined ? {} : { removed }),
    isDefault: action === 'reset' || (action === 'list' && loaded.isDefault)
  };
}

export async function controlTaxonomy(
  storageDir: string,
  args: Record<string, unknown>,
  sessions: Pick<SessionSearchService, 'updateSessionAnnotations'>
): Promise<Record<string, unknown>> {
  validateInput(args, {
    action: 'string', projectKey: 'string', parentId: 'nullableString', folderId: 'nullableString', name: 'string',
    color: 'string', sortOrder: 'number', id: 'string', description: 'string', tagIdOrName: 'string', conversationId: 'string',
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
      parentId: args.parentId as string | null | undefined, color: opt('color'), sortOrder: args.sortOrder as number | undefined
    }); break;
    case 'rename_folder': result = renameFolder(store, str('folderId'), str('name'), opt('color')); break;
    case 'move_folder': result = moveFolder(store, str('folderId'), args.parentId as string | null ?? null, args.sortOrder as number | undefined); break;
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
    case 'reorder':
      if (!Array.isArray(args.orderedConversationIds)) throw new Error('缺少 orderedConversationIds');
      result = { store: reorderSessionsInFolder(store, str('folderKey'), args.orderedConversationIds as string[]) }; break;
    case 'reorder_folders':
      if (!Array.isArray(args.orderedFolderIds)) throw new Error('缺少 orderedFolderIds');
      result = {
        store: reorderFolders(
          store,
          str('projectKey'),
          (args.parentId as string | null | undefined) ?? null,
          args.orderedFolderIds as string[]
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
