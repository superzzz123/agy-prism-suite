// 分类仅保存本地覆盖信息；删除目录不会删除对话，所有业务变更均返回新结构。
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeUuidProjectKey } from '../shared/path-key.js';
import { assertSafeRegexPattern } from '../shared/security-utils.js';
import type { ProjectFolderNode, ProjectStyleOverride, SessionMetaOverride, SessionTagDef, SessionTaxonomyStore, TaxonomyAutoRule } from '../shared/types.js';

const MAX_FOLDER_DEPTH = 32;
export const MAX_FOLDER_PROMPT_CHARS = 4000;

function clean(value: unknown): string {
  return typeof value === 'string' ? value.replace(/[\x00-\x1f\x7f]/g, '').trim() : '';
}

function cleanIcon(value: unknown): string | undefined {
  const s = clean(value);
  if (!s) return undefined;
  // 限制最大 16 个代码单元，足以容纳多码点 ZWJ Emoji 序列并防止异常超长输入污染界面，截断时防拆 UTF-16 代理对。
  return s.length > 16 ? s.slice(0, 16).replace(/[\uD800-\uDBFF]$/, '') : s;
}

/** 清洗分区提示词：保留正常换行与制表符，去除控制字符并限制最大长度。 */
export function cleanFolderPrompt(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '')
    .trim();
  if (!normalized) return undefined;
  return normalized.length > MAX_FOLDER_PROMPT_CHARS
    ? normalized.slice(0, MAX_FOLDER_PROMPT_CHARS).trimEnd()
    : normalized;
}

function cleanProjectKey(value: unknown): string {
  return normalizeUuidProjectKey(clean(value));
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.map(clean).filter(Boolean))] : [];
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function required(value: unknown, label: string): string {
  const normalized = clean(value);
  if (!normalized) throw new Error(`${label}不能为空`);
  return normalized;
}

function emptyStore(): SessionTaxonomyStore {
  return { version: 1, updatedAtMs: 0, folders: [], tags: [], autoRules: [], sessions: {}, orderMap: {} };
}

function changed(store: SessionTaxonomyStore, patch: Partial<SessionTaxonomyStore>): SessionTaxonomyStore {
  return { ...store, ...patch, updatedAtMs: Date.now() };
}

function folderById(store: SessionTaxonomyStore, id: string): ProjectFolderNode {
  const folder = store.folders.find((item) => item.id === id);
  if (!folder) throw new Error('目录不存在');
  return folder;
}

function validateParent(store: SessionTaxonomyStore, projectKey: string, parentId: string | null): void {
  if (parentId && folderById(store, parentId).projectKey !== projectKey) throw new Error('不能使用其他项目的父目录');
}

/** 复用共享抗 ReDoS 安全正则校验（覆盖前导零量词、多段重叠量词、可选分支爆炸与反向引用）。 */
function validateRegex(pattern: string): void {
  assertSafeRegexPattern(pattern, 'i', 200);
}

function normalizedRule(store: SessionTaxonomyStore, input: Omit<TaxonomyAutoRule, 'id'> & { id?: string }): TaxonomyAutoRule {
  const name = required(input.name, '规则名称');
  const pattern = required(input.pattern, '匹配内容');
  if (!['keyword', 'regex'].includes(input.matchType)) throw new Error('不支持的规则类型');
  if (input.matchType === 'regex') validateRegex(pattern);
  const projectKey = cleanProjectKey(input.projectKey) || undefined;
  const targetFolderId = clean(input.targetFolderId) || undefined;
  if (targetFolderId) {
    const target = folderById(store, targetFolderId);
    if (projectKey && target.projectKey !== projectKey) throw new Error('规则目标目录必须属于同一项目');
  }
  return { id: clean(input.id) || randomUUID(), name, enabled: input.enabled === true, projectKey,
    matchType: input.matchType, pattern, targetFolderId, addTags: strings(input.addTags) };
}

function normalizeStore(raw: unknown): SessionTaxonomyStore {
  const source = record(raw);
  const store = emptyStore();
  store.updatedAtMs = number(source.updatedAtMs);
  const folderIds = new Set<string>();
  for (const value of Array.isArray(source.folders) ? source.folders : []) {
    const item = record(value);
    const id = clean(item.id);
    const projectKey = cleanProjectKey(item.projectKey);
    if (!id || !clean(item.name) || !projectKey || folderIds.has(id)) continue;
    folderIds.add(id);
    const icon = cleanIcon(item.icon);
    const customPrompt = cleanFolderPrompt(item.customPrompt);
    store.folders.push({ id, name: clean(item.name), projectKey, parentId: clean(item.parentId) || null,
      color: clean(item.color) || undefined, ...(icon ? { icon } : {}), ...(customPrompt ? { customPrompt } : {}), collapsed: item.collapsed === true, sortOrder: number(item.sortOrder),
      createdAtMs: number(item.createdAtMs), updatedAtMs: number(item.updatedAtMs) });
  }
  const folders = new Map(store.folders.map((item) => [item.id, item]));
  const verifiedDepth = new Map<string, number>();
  for (const folder of store.folders) {
    if (verifiedDepth.has(folder.id)) continue;
    const path: ProjectFolderNode[] = [];
    const seen = new Set<string>();
    let current: ProjectFolderNode | undefined = folder;
    let baseDepth = 0;
    while (current) {
      if (verifiedDepth.has(current.id)) {
        baseDepth = verifiedDepth.get(current.id)!;
        break;
      }
      path.push(current);
      seen.add(current.id);
      if (!current.parentId) break;
      const parent = folders.get(current.parentId);
      if (!parent || parent.projectKey !== current.projectKey || seen.has(parent.id)) {
        current.parentId = null;
        break;
      }
      current = parent;
    }
    // 自根向下回填深度，超过 MAX_FOLDER_DEPTH 的节点自动提升为同项目根分区防深链栈溢出
    let depth = baseDepth;
    for (let i = path.length - 1; i >= 0; i -= 1) {
      const node = path[i];
      if (!node.parentId) {
        depth = 0;
      } else {
        depth += 1;
        if (depth > MAX_FOLDER_DEPTH) {
          node.parentId = null;
          depth = 0;
        }
      }
      verifiedDepth.set(node.id, depth);
    }
  }
  const tagIds = new Set<string>();
  const tagNames = new Set<string>();
  for (const value of Array.isArray(source.tags) ? source.tags : []) {
    const item = record(value);
    const id = clean(item.id);
    const name = clean(item.name);
    if (!id || !name || tagIds.has(id) || tagNames.has(name)) continue;
    tagIds.add(id);
    tagNames.add(name);
    store.tags.push({ id, name, color: clean(item.color) || undefined, description: clean(item.description) || undefined, createdAtMs: number(item.createdAtMs) });
  }
  const FORBIDDEN_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const normalizedSessions: Record<string, SessionMetaOverride> = {};
  for (const [rawId, value] of Object.entries(record(source.sessions))) {
    const id = clean(rawId);
    if (!id || FORBIDDEN_RECORD_KEYS.has(id) || Object.hasOwn(normalizedSessions, id)) continue;
    const item = record(value);
    const folderId = clean(item.folderId);
    const session: SessionMetaOverride = { conversationId: id, folderId: folders.has(folderId) ? folderId : null,
      tags: strings(item.tags), updatedAtMs: number(item.updatedAtMs) };
    if (typeof item.sortOrder === 'number' && Number.isFinite(item.sortOrder)) session.sortOrder = item.sortOrder;
    normalizedSessions[id] = session;
  }
  store.sessions = normalizedSessions;
  const ruleIds = new Set<string>();
  for (const value of Array.isArray(source.autoRules) ? source.autoRules : []) {
    const item = record(value);
    try {
      const rule = normalizedRule(store, { ...item, targetFolderId: folders.has(clean(item.targetFolderId)) ? clean(item.targetFolderId) : undefined } as unknown as TaxonomyAutoRule);
      if (!ruleIds.has(rule.id)) {
        ruleIds.add(rule.id);
        store.autoRules.push(rule);
      }
    } catch { /* 损坏或高风险规则不参与自动归档，其他有效数据继续加载。 */ }
  }
  store.orderMap = Object.fromEntries(Object.entries(record(source.orderMap)).filter(([key]) => key === '' || folders.has(key)).map(([key, value]) =>
    [key, strings(value).filter((id) => Object.hasOwn(store.sessions, id) && (store.sessions[id].folderId ?? '') === key)]));
  const normalizedProjectStyles: Record<string, ProjectStyleOverride> = {};
  for (const [rawKey, value] of Object.entries(record(source.projectStyles))) {
    const key = cleanProjectKey(rawKey);
    if (!key || FORBIDDEN_RECORD_KEYS.has(key) || Object.hasOwn(normalizedProjectStyles, key)) continue;
    const item = record(value);
    const icon = cleanIcon(item.icon);
    const color = clean(item.color) || undefined;
    if (icon || color) normalizedProjectStyles[key] = { ...(icon ? { icon } : {}), ...(color ? { color } : {}) };
  }
  if (Object.keys(normalizedProjectStyles).length) store.projectStyles = normalizedProjectStyles;
  return store;
}

/** 导出归一化入口供全量配置备份导入复用（含目录环检测与正则 ReDoS 校验）。 */
export function normalizeTaxonomyStore(raw: unknown): SessionTaxonomyStore {
  return normalizeStore(raw);
}

const taxonomyFileCache = new Map<string, { stamp: string; store: SessionTaxonomyStore }>();

function readTaxonomyStamp(filePath: string): string | null {
  try {
    const st = statSync(filePath, { bigint: true });
    return `${st.ino}:${st.size}:${st.mtimeNs}:${st.ctimeNs}`;
  } catch {
    return null;
  }
}

/** 不存在或损坏的文件降级为空结构，合法部分经过字段和目录环净化（纳秒指纹缓存，命中返回深拷贝防调用方污染）。 */
export function loadTaxonomyStore(dataDir: string): SessionTaxonomyStore {
  const filePath = join(dataDir, 'session-taxonomy.json');
  try {
    const stamp = readTaxonomyStamp(filePath);
    if (!stamp) {
      taxonomyFileCache.delete(filePath);
      return emptyStore();
    }
    const cached = taxonomyFileCache.get(filePath);
    if (cached && cached.stamp === stamp) {
      return structuredClone(cached.store);
    }
    const normalized = normalizeStore(JSON.parse(readFileSync(filePath, 'utf8')));
    if (taxonomyFileCache.size >= 16) {
      const oldest = taxonomyFileCache.keys().next().value;
      if (oldest) taxonomyFileCache.delete(oldest);
    }
    taxonomyFileCache.set(filePath, { stamp, store: normalized });
    return structuredClone(normalized);
  } catch {
    taxonomyFileCache.delete(filePath);
    return emptyStore();
  }
}

/** 同目录临时文件原子替换，写入失败时清理本次唯一临时文件。 */
export function saveTaxonomyStore(dataDir: string, store: SessionTaxonomyStore): void {
  mkdirSync(dataDir, { recursive: true });
  const filePath = join(dataDir, 'session-taxonomy.json');
  const temporary = `${filePath}.tmp.${process.pid}.${Date.now()}.${randomBytes(4).toString('hex')}`;
  try {
    writeFileSync(temporary, JSON.stringify(store, null, 2), { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    renameSync(temporary, filePath);
    const nextStamp = readTaxonomyStamp(filePath);
    if (nextStamp) {
      taxonomyFileCache.set(filePath, { stamp: nextStamp, store: structuredClone(store) });
      if (taxonomyFileCache.size > 16) taxonomyFileCache.delete(taxonomyFileCache.keys().next().value!);
    } else taxonomyFileCache.delete(filePath);
  } catch (err) {
    try { unlinkSync(temporary); } catch { /* 尚未创建或已替换时无需清理。 */ }
    throw err;
  }
}

export function createFolder(
  store: SessionTaxonomyStore,
  input: { projectKey: string; parentId?: string | null; name: string; color?: string; icon?: string; customPrompt?: string; sortOrder?: number },
  equivalentProjectKeys?: readonly string[]
): { store: SessionTaxonomyStore; folder: ProjectFolderNode } {
  const projectKey = normalizeUuidProjectKey(required(input.projectKey, '项目标识'));
  const parentId = clean(input.parentId) || null;
  validateParent(store, projectKey, parentId);
  const allowedProjectKeys = new Set<string>([projectKey]);
  if (Array.isArray(equivalentProjectKeys)) {
    for (const key of equivalentProjectKeys) {
      const cleaned = cleanProjectKey(key);
      if (cleaned) allowedProjectKeys.add(cleaned);
    }
  }
  const now = Date.now();
  const icon = cleanIcon(input.icon);
  const customPrompt = cleanFolderPrompt(input.customPrompt);
  const isSibling = (item: ProjectFolderNode) =>
    allowedProjectKeys.has(item.projectKey) && (item.parentId ?? null) === parentId;
  // 未显式指定 sortOrder 时，新增分区默认排在同级首位（sortOrder = 0），其余已有兄弟保持相对次序顺延为 1, 2, 3...
  if (input.sortOrder === undefined) {
    const siblings = store.folders.filter(isSibling).sort(compareFolders);
    const shiftedOrder = new Map<string, number>();
    siblings.forEach((item, index) => shiftedOrder.set(item.id, index + 1));
    const folder: ProjectFolderNode = {
      id: randomUUID(),
      projectKey,
      parentId,
      name: required(input.name, '目录名称'),
      color: clean(input.color) || undefined,
      ...(icon ? { icon } : {}),
      ...(customPrompt ? { customPrompt } : {}),
      collapsed: false,
      sortOrder: 0,
      createdAtMs: now,
      updatedAtMs: now
    };
    const nextFolders = [
      folder,
      ...store.folders.map((item) => {
        const nextSort = shiftedOrder.get(item.id);
        return nextSort === undefined || item.sortOrder === nextSort ? item : { ...item, sortOrder: nextSort };
      })
    ];
    return { store: changed(store, { folders: nextFolders }), folder };
  }
  const nextOrder = store.folders
    .filter(isSibling)
    .reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1;
  const folder: ProjectFolderNode = { id: randomUUID(), projectKey, parentId, name: required(input.name, '目录名称'),
    color: clean(input.color) || undefined, ...(icon ? { icon } : {}), ...(customPrompt ? { customPrompt } : {}), collapsed: false, sortOrder: number(input.sortOrder, nextOrder),
    createdAtMs: now, updatedAtMs: now };
  return { store: changed(store, { folders: [...store.folders, folder] }), folder };
}

export function renameFolder(
  store: SessionTaxonomyStore,
  folderId: string,
  name: string,
  color?: string,
  icon?: string
): { store: SessionTaxonomyStore; folder: ProjectFolderNode } {
  const previous = folderById(store, folderId);
  const next: ProjectFolderNode = {
    ...previous,
    name: required(name, '目录名称'),
    updatedAtMs: Date.now(),
    ...(color === undefined ? {} : { color: clean(color) || undefined }),
  };
  if (icon !== undefined) {
    const cleanedIcon = cleanIcon(icon);
    if (cleanedIcon) next.icon = cleanedIcon;
    else delete next.icon;
  }
  return { store: changed(store, { folders: store.folders.map((item) => item.id === folderId ? next : item) }), folder: next };
}

/** 设置或清空分区的专属提示词（保留名称、颜色与图标不变）。 */
export function setFolderPrompt(
  store: SessionTaxonomyStore,
  folderId: string,
  customPrompt: string
): { store: SessionTaxonomyStore; folder: ProjectFolderNode } {
  const previous = folderById(store, folderId);
  const cleaned = cleanFolderPrompt(customPrompt);
  const next: ProjectFolderNode = {
    ...previous,
    updatedAtMs: Date.now()
  };
  if (cleaned) next.customPrompt = cleaned;
  else delete next.customPrompt;
  return {
    store: changed(store, { folders: store.folders.map((item) => (item.id === folderId ? next : item)) }),
    folder: next
  };
}

/** 批量更新分区折叠/展开状态（无实际变化时不修改 store，避免无意义的写盘与广播）。 */
export function setFoldersCollapsed(
  store: SessionTaxonomyStore,
  collapsedById: Record<string, boolean>
): { store: SessionTaxonomyStore; changedIds: string[] } {
  const updates = new Map<string, boolean>();
  for (const [rawId, val] of Object.entries(collapsedById ?? {})) {
    const id = clean(rawId);
    if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
    if (typeof val !== 'boolean') continue;
    updates.set(id, val);
  }
  if (updates.size === 0) return { store, changedIds: [] };
  const changedIds: string[] = [];
  const nextFolders = store.folders.map((item) => {
    const target = updates.get(item.id);
    if (target === undefined || Boolean(item.collapsed) === target) return item;
    changedIds.push(item.id);
    return { ...item, collapsed: target };
  });
  if (changedIds.length === 0) return { store, changedIds: [] };
  return { store: changed(store, { folders: nextFolders }), changedIds };
}

/** 设置或清除项目的自定义图标（Emoji）与标签色。 */
export function setProjectStyle(
  store: SessionTaxonomyStore,
  projectKey: string,
  style: { icon?: string; color?: string }
): { store: SessionTaxonomyStore; projectKey: string; style: ProjectStyleOverride | null } {
  const key = normalizeUuidProjectKey(required(projectKey, '项目标识'));
  if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
    throw new Error('invalid_project_key');
  }
  const current = Object.hasOwn(store.projectStyles ?? {}, key) ? (store.projectStyles?.[key] ?? {}) : {};
  const nextIcon = style.icon !== undefined ? cleanIcon(style.icon) : current.icon;
  const nextColor = style.color !== undefined ? (clean(style.color) || undefined) : current.color;
  const nextStyles: Record<string, ProjectStyleOverride> = { ...(store.projectStyles ?? {}) };
  let saved: ProjectStyleOverride | null = null;
  if (nextIcon || nextColor) {
    saved = { ...(nextIcon ? { icon: nextIcon } : {}), ...(nextColor ? { color: nextColor } : {}) };
    nextStyles[key] = saved;
  } else {
    delete nextStyles[key];
  }
  const hasAny = Object.keys(nextStyles).length > 0;
  const nextStore = changed(store, { projectStyles: hasAny ? nextStyles : undefined });
  if (!hasAny) delete nextStore.projectStyles;
  return { store: nextStore, projectKey: key, style: saved };
}

export function moveFolder(
  store: SessionTaxonomyStore,
  folderId: string,
  newParentId: string | null,
  sortOrder?: number,
  equivalentProjectKeys?: readonly string[],
  orderedFolderIds?: readonly string[]
): { store: SessionTaxonomyStore; folder: ProjectFolderNode } {
  const previous = folderById(store, folderId);
  const parentId = clean(newParentId) || null;
  const eqSet = new Set<string>();
  if (Array.isArray(equivalentProjectKeys)) {
    for (const key of equivalentProjectKeys) {
      const cleaned = cleanProjectKey(key);
      if (cleaned) eqSet.add(cleaned);
    }
  }
  let targetProjectKey = previous.projectKey;
  if (parentId) {
    const parent = folderById(store, parentId);
    if (parent.projectKey !== previous.projectKey) {
      // 双端等价约束：服务端提供的等价键集合必须同时包含源目录与目标父目录的 projectKey，防止单边污染越权跨项目移动
      if (!eqSet.has(previous.projectKey) || !eqSet.has(parent.projectKey)) {
        throw new Error('不能使用其他项目的父目录');
      }
      targetProjectKey = parent.projectKey;
    }
  }
  const seen = new Set([folderId]);
  let ancestor = parentId;
  let parentDepth = -1;
  while (ancestor) {
    if (seen.has(ancestor)) throw new Error('不能把目录移入自身或子孙目录，目录结构不能成环');
    seen.add(ancestor);
    parentDepth += 1;
    ancestor = folderById(store, ancestor).parentId;
  }
  // 统一收集整棵源子树（用于嵌套深度上限校验及跨等价 projectKey 迁移）
  const childrenByParent = new Map<string, string[]>();
  for (const item of store.folders) {
    if (!item.parentId) continue;
    const list = childrenByParent.get(item.parentId);
    if (list) list.push(item.id);
    else childrenByParent.set(item.parentId, [item.id]);
  }
  const subtreeIds = new Set<string>([folderId]);
  let subtreeHeight = 0;
  const queue: Array<{ id: string; height: number }> = [{ id: folderId, height: 0 }];
  while (queue.length) {
    const cur = queue.pop()!;
    if (cur.height > subtreeHeight) subtreeHeight = cur.height;
    for (const childId of childrenByParent.get(cur.id) ?? []) {
      if (!subtreeIds.has(childId)) {
        subtreeIds.add(childId);
        queue.push({ id: childId, height: cur.height + 1 });
      }
    }
  }
  if (parentDepth + 1 + subtreeHeight > MAX_FOLDER_DEPTH) {
    throw new Error(`目录嵌套层级不能超过 ${MAX_FOLDER_DEPTH} 层`);
  }
  const allowedProjectKeys = new Set<string>([targetProjectKey, previous.projectKey]);
  if (eqSet.has(previous.projectKey)) {
    for (const key of eqSet) allowedProjectKeys.add(key);
  }
  const parentChanged = (previous.parentId ?? null) !== parentId;
  let resolvedSortOrder = previous.sortOrder;
  if (typeof sortOrder === 'number' && Number.isFinite(sortOrder)) {
    resolvedSortOrder = sortOrder;
  } else if (parentChanged) {
    const targetSiblings = store.folders.filter(
      (item) => item.id !== folderId && allowedProjectKeys.has(item.projectKey) && (item.parentId ?? null) === parentId
    );
    resolvedSortOrder = targetSiblings.reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1;
  }
  const now = Date.now();
  let folder: ProjectFolderNode = {
    ...previous,
    projectKey: targetProjectKey,
    parentId,
    sortOrder: resolvedSortOrder,
    updatedAtMs: now
  };
  let nextFolders = store.folders.map((item) => {
    if (item.id === folderId) return folder;
    if (targetProjectKey !== previous.projectKey && subtreeIds.has(item.id)) {
      return { ...item, projectKey: targetProjectKey, updatedAtMs: now };
    }
    return item;
  });
  if (Array.isArray(orderedFolderIds) && orderedFolderIds.length > 0) {
    const targetSiblings = nextFolders.filter(
      (item) => allowedProjectKeys.has(item.projectKey) && (item.parentId ?? null) === parentId
    );
    const siblingIds = new Set(targetSiblings.map((item) => item.id));
    const ids = strings(orderedFolderIds);
    for (const id of ids) {
      if (!siblingIds.has(id)) throw new Error('只能对同一项目同一层级的分区排序');
    }
    const idSet = new Set(ids);
    const remaining = targetSiblings.filter((item) => !idSet.has(item.id)).sort(compareFolders);
    const finalIds = [...ids, ...remaining.map((item) => item.id)];
    const rankMap = new Map(finalIds.map((id, index) => [id, index]));
    nextFolders = nextFolders.map((item) => {
      const nextOrder = rankMap.get(item.id);
      if (nextOrder === undefined) return item;
      const updated = { ...item, sortOrder: nextOrder, updatedAtMs: now };
      if (item.id === folderId) folder = updated;
      return updated;
    });
  }
  const migratedAutoRules =
    targetProjectKey !== previous.projectKey
      ? store.autoRules.map((rule) =>
          rule.targetFolderId && subtreeIds.has(rule.targetFolderId) && rule.projectKey === previous.projectKey
            ? { ...rule, projectKey: targetProjectKey }
            : rule
        )
      : store.autoRules;
  return {
    store: changed(store, {
      folders: nextFolders,
      autoRules: migratedAutoRules
    }),
    folder
  };
}

/** 同级分区按手动 sortOrder 升序排列，序号相同时再按名称与标识稳定兜底。 */
export function compareFolders(
  left: Pick<ProjectFolderNode, 'id' | 'name' | 'sortOrder'>,
  right: Pick<ProjectFolderNode, 'id' | 'name' | 'sortOrder'>
): number {
  return left.sortOrder - right.sortOrder || left.name.localeCompare(right.name) || left.id.localeCompare(right.id);
}

/** 仅在同一项目、同一父分区下重排同级分区顺序；遗漏的同级分区按既有顺序保留在尾部。 */
export function reorderFolders(
  store: SessionTaxonomyStore,
  projectKey: string,
  parentId: string | null,
  orderedFolderIds: string[],
  equivalentProjectKeys?: readonly string[]
): SessionTaxonomyStore {
  const normalizedProject = normalizeUuidProjectKey(required(projectKey, '项目标识'));
  const normalizedParentId = clean(parentId) || null;
  const allowedProjectKeys = new Set<string>([normalizedProject]);
  if (Array.isArray(equivalentProjectKeys)) {
    for (const key of equivalentProjectKeys) {
      const cleaned = cleanProjectKey(key);
      if (cleaned) allowedProjectKeys.add(cleaned);
    }
  }
  if (normalizedParentId && !allowedProjectKeys.has(folderById(store, normalizedParentId).projectKey)) {
    throw new Error('不能使用其他项目的父目录');
  }
  const siblings = store.folders.filter(
    (item) => allowedProjectKeys.has(item.projectKey) && (item.parentId ?? null) === normalizedParentId
  );
  const siblingIds = new Set(siblings.map((item) => item.id));
  const ids = strings(orderedFolderIds);
  for (const id of ids) {
    if (!siblingIds.has(id)) throw new Error('只能对同一项目同一层级的分区排序');
  }
  const idSet = new Set(ids);
  const remaining = siblings.filter((item) => !idSet.has(item.id)).sort(compareFolders);
  const finalIds = [...ids, ...remaining.map((item) => item.id)];
  const rankMap = new Map(finalIds.map((id, index) => [id, index]));
  const now = Date.now();
  const folders = store.folders.map((folder) => {
    const nextOrder = rankMap.get(folder.id);
    if (nextOrder === undefined) return folder;
    return { ...folder, sortOrder: nextOrder, updatedAtMs: now };
  });
  return changed(store, { folders });
}

export function deleteFolder(store: SessionTaxonomyStore, folderId: string): { store: SessionTaxonomyStore; removedFolderIds: string[]; movedSessionIds: string[] } {
  folderById(store, folderId);
  const children = new Map<string, string[]>();
  for (const folder of store.folders) {
    if (!folder.parentId) continue;
    const list = children.get(folder.parentId);
    if (list) list.push(folder.id);
    else children.set(folder.parentId, [folder.id]);
  }
  const removed = new Set<string>();
  const pending = [folderId];
  while (pending.length) {
    const id = pending.pop()!;
    if (removed.has(id)) continue;
    removed.add(id);
    pending.push(...(children.get(id) ?? []));
  }
  const movedSessionIds: string[] = [];
  const sessions = Object.fromEntries(Object.entries(store.sessions).map(([id, session]) => {
    if (!session.folderId || !removed.has(session.folderId)) return [id, session];
    movedSessionIds.push(id);
    const { sortOrder: _droppedOrder, ...rest } = session;
    return [id, { ...rest, folderId: null, updatedAtMs: Date.now() }];
  }));
  const moved = new Set(movedSessionIds);
  const orderMap = Object.fromEntries(Object.entries(store.orderMap).filter(([key]) => !removed.has(key)).map(([key, ids]) => [key, ids.filter((id) => !moved.has(id))]));
  const autoRules = store.autoRules.map((rule) => {
    if (!rule.targetFolderId || !removed.has(rule.targetFolderId)) return rule;
    const { targetFolderId: ignored, ...remaining } = rule;
    return remaining;
  });
  return { store: changed(store, { folders: store.folders.filter((folder) => !removed.has(folder.id)), sessions, orderMap, autoRules }),
    removedFolderIds: [...removed], movedSessionIds };
}

export function upsertTag(store: SessionTaxonomyStore, input: { id?: string; name: string; color?: string; description?: string }): { store: SessionTaxonomyStore; tag: SessionTagDef } {
  const name = required(input.name, '标签名称');
  const id = clean(input.id);
  const previous = store.tags.find((tag) => id ? tag.id === id : tag.name === name);
  if (store.tags.some((tag) => tag.name === name && tag.id !== previous?.id)) throw new Error('标签名称已存在');
  const tag: SessionTagDef = { ...previous, id: previous?.id || id || randomUUID(), name, createdAtMs: previous?.createdAtMs ?? Date.now(),
    ...(input.color === undefined ? {} : { color: clean(input.color) || undefined }),
    ...(input.description === undefined ? {} : { description: clean(input.description) || undefined }) };
  return { store: changed(store, { tags: previous ? store.tags.map((item) => item.id === tag.id ? tag : item) : [...store.tags, tag] }), tag };
}

export function deleteTag(store: SessionTaxonomyStore, tagIdOrName: string): { store: SessionTaxonomyStore; removed: boolean; affectedSessionIds: string[] } {
  const key = clean(tagIdOrName);
  const tag = store.tags.find((item) => item.id === key || item.name === key);
  if (!tag) return { store, removed: false, affectedSessionIds: [] };
  const matches = (value: string): boolean => value === tag.id || value === tag.name;
  const affectedSessionIds: string[] = [];
  const sessions = Object.fromEntries(Object.entries(store.sessions).map(([id, session]) => {
    if (!session.tags?.some(matches)) return [id, session];
    affectedSessionIds.push(id);
    return [id, { ...session, tags: session.tags.filter((value) => !matches(value)), updatedAtMs: Date.now() }];
  }));
  const autoRules = store.autoRules.map((rule) => rule.addTags.some(matches) ? { ...rule, addTags: rule.addTags.filter((value) => !matches(value)) } : rule);
  return { store: changed(store, { tags: store.tags.filter((item) => item.id !== tag.id), sessions, autoRules }), removed: true, affectedSessionIds };
}

export function assignSessionTaxonomy(store: SessionTaxonomyStore, conversationId: string, patch: { folderId?: string | null; tags?: string[]; sortOrder?: number; projectKey?: string }): { store: SessionTaxonomyStore; session: SessionMetaOverride } {
  const id = required(conversationId, '对话标识');
  if (id === '__proto__' || id === 'constructor' || id === 'prototype') throw new Error('对话标识非法');
  const previous = Object.hasOwn(store.sessions, id) ? store.sessions[id] : undefined;
  const folderId = patch.folderId === undefined ? previous?.folderId : clean(patch.folderId) || null;
  const movedFolder = (folderId ?? null) !== (previous?.folderId ?? null);
  if (folderId) {
    const folder = folderById(store, folderId);
    if (patch.projectKey !== undefined) {
      if (folder.projectKey !== cleanProjectKey(patch.projectKey)) throw new Error('会话与目录必须属于同一项目');
    } else if (previous?.folderId && previous.folderId !== folderId) {
      const prevFolder = store.folders.find((item) => item.id === previous.folderId);
      if (prevFolder && prevFolder.projectKey !== folder.projectKey) throw new Error('会话与目录必须属于同一项目');
    }
  }
  const session: SessionMetaOverride = {
    ...previous,
    conversationId: id,
    folderId,
    tags: patch.tags === undefined ? (previous?.tags ? [...previous.tags] : []) : strings(patch.tags),
    updatedAtMs: Date.now(),
    ...(patch.sortOrder === undefined ? {} : { sortOrder: number(patch.sortOrder) })
  };
  // 排序序号仅在原分区内有效，跨分区未指定新序号时清除残留。
  if (movedFolder && patch.sortOrder === undefined) delete session.sortOrder;
  const orderMap = !movedFolder ? store.orderMap : Object.fromEntries(Object.entries(store.orderMap).map(([key, ids]) => [key, ids.filter((item) => item !== id)]));
  return { store: changed(store, { sessions: { ...store.sessions, [id]: session }, orderMap }), session };
}

/** 分区键为目录标识，空字符串表示未分组；目录内遗漏会话保留尾部，未分组支持惰性初始化且不覆盖跨项目会话顺序。 */
export function reorderSessionsInFolder(store: SessionTaxonomyStore, folderKey: string, orderedConversationIds: string[]): SessionTaxonomyStore {
  if (folderKey) folderById(store, folderKey);
  const ids = strings(orderedConversationIds).filter((id) => id !== '__proto__' && id !== 'constructor' && id !== 'prototype');
  const sessions = { ...store.sessions };
  const now = Date.now();
  if (!folderKey) {
    for (const id of ids) {
      if (Object.hasOwn(sessions, id) && (sessions[id].folderId ?? '') !== '') {
        throw new Error('只能对同一目录分区内的会话排序');
      }
      if (!Object.hasOwn(sessions, id)) {
        sessions[id] = { conversationId: id, folderId: null, tags: [], updatedAtMs: now };
      }
    }
    const idSet = new Set(ids);
    const prevOrder = (store.orderMap[''] ?? []).filter((id) => Object.hasOwn(sessions, id) && (sessions[id].folderId ?? '') === '' && !idSet.has(id));
    const mergedOrder = [...ids, ...prevOrder];
    mergedOrder.forEach((id, sortOrder) => { sessions[id] = { ...sessions[id], sortOrder, updatedAtMs: now }; });
    return changed(store, { sessions, orderMap: { ...store.orderMap, '': mergedOrder } });
  }
  for (const id of ids) {
    if (!Object.hasOwn(sessions, id) || (sessions[id].folderId ?? '') !== folderKey) throw new Error('只能对同一目录分区内的会话排序');
  }
  const idSet = new Set(ids);
  const remaining = Object.values(sessions).filter((item) => (item.folderId ?? '') === folderKey && !idSet.has(item.conversationId))
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  ids.push(...remaining.map((item) => item.conversationId));
  ids.forEach((id, sortOrder) => { sessions[id] = { ...sessions[id], sortOrder, updatedAtMs: now }; });
  return changed(store, { sessions, orderMap: { ...store.orderMap, [folderKey]: ids } });
}

/** 批量移除已永久删除或失效的会话归属记录，并同步清理 orderMap 中的悬空 ID */
export function removeSessionTaxonomy(
  store: SessionTaxonomyStore,
  conversationIds: readonly string[]
): { store: SessionTaxonomyStore; removedIds: string[] } {
  const targetIds = new Set(
    strings(conversationIds).filter((id) => id !== '__proto__' && id !== 'constructor' && id !== 'prototype')
  );
  if (!targetIds.size) return { store, removedIds: [] };
  const removedIds: string[] = [];
  const sessions: SessionTaxonomyStore['sessions'] = {};
  for (const [cid, meta] of Object.entries(store.sessions)) {
    if (targetIds.has(cid)) {
      removedIds.push(cid);
      continue;
    }
    sessions[cid] = meta;
  }
  let orderChanged = false;
  const orderMap: Record<string, string[]> = {};
  for (const [key, list] of Object.entries(store.orderMap)) {
    const filtered = list.filter((id) => !targetIds.has(id));
    if (filtered.length !== list.length) orderChanged = true;
    orderMap[key] = filtered;
  }
  if (!removedIds.length && !orderChanged) return { store, removedIds: [] };
  return { store: changed(store, { sessions, orderMap }), removedIds };
}

export function upsertAutoRule(store: SessionTaxonomyStore, input: Omit<TaxonomyAutoRule, 'id'> & { id?: string }): { store: SessionTaxonomyStore; rule: TaxonomyAutoRule } {
  const rule = normalizedRule(store, input);
  const exists = store.autoRules.some((item) => item.id === rule.id);
  return { store: changed(store, { autoRules: exists ? store.autoRules.map((item) => item.id === rule.id ? rule : item) : [...store.autoRules, rule] }), rule };
}

export function deleteAutoRule(store: SessionTaxonomyStore, ruleId: string): { store: SessionTaxonomyStore; removed: boolean } {
  const autoRules = store.autoRules.filter((rule) => rule.id !== ruleId);
  const removed = autoRules.length !== store.autoRules.length;
  return { store: removed ? changed(store, { autoRules }) : store, removed };
}

export function evaluateAutoRules(title: string, projectKey: string, store: SessionTaxonomyStore): { matchedRuleIds: string[]; folderId?: string; tags: string[] } {
  const matchedRuleIds: string[] = [];
  const tags = new Set<string>();
  let folderId: string | undefined;
  const normalizedKey = cleanProjectKey(projectKey);
  const folderProjectById = new Map(store.folders.map((folder) => [folder.id, folder.projectKey]));
  const titleLower = title.toLowerCase();
  const titleSlice = title.slice(0, 4096);
  for (const rule of store.autoRules) {
    if (rule.enabled !== true || (rule.projectKey && rule.projectKey !== normalizedKey)) continue;
    let matches = false;
    try {
      if (!rule.pattern.trim()) continue;
      if (rule.matchType === 'regex') {
        validateRegex(rule.pattern);
        // 标题只评估有限长度，避免损坏数据把整份对话正文作为正则输入。
        matches = new RegExp(rule.pattern, 'i').test(titleSlice);
      } else if (rule.matchType === 'keyword') matches = titleLower.includes(rule.pattern.toLowerCase());
    } catch { continue; }
    if (!matches) continue;
    matchedRuleIds.push(rule.id);
    strings(rule.addTags).forEach((tag) => tags.add(tag));
    if (!folderId && rule.targetFolderId && folderProjectById.get(rule.targetFolderId) === normalizedKey) folderId = rule.targetFolderId;
  }
  return { matchedRuleIds, ...(folderId ? { folderId } : {}), tags: [...tags] };
}

export function buildOfficialSyncAnnotations(conversationId: string, store: SessionTaxonomyStore): { conversationGroupId: string; tags: string[] } {
  const session = Object.hasOwn(store.sessions, conversationId) ? store.sessions[conversationId] : undefined;
  const conversationGroupId = store.folders.some((folder) => folder.id === session?.folderId) ? session!.folderId! : '';
  const tagNameById = new Map(store.tags.map((tag) => [tag.id, tag.name]));
  const tags = strings(session?.tags).map((value) => clean(tagNameById.get(value) ?? value));
  return { conversationGroupId, tags: [...new Set(tags.filter(Boolean))] };
}
