// 会话分类的项目身份索引与路径↔UUID 双向归一化（由 MCP Server 与 CDP Sidecar 共用，消除重复与漂移）

import { basename, resolve, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SessionTaxonomyStore } from '../shared/types.js';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ProjectSummaryLike {
  conversationId?: string;
  projectId?: string;
  projectLabel?: string;
  workspacePaths?: string[];
  lastModifiedMs?: number;
}

export interface BridgeSessionIdentityLike {
  conversationId: string;
  projectId?: string;
  projectKey?: string;
  workspace?: string;
  folderId?: string | null;
}

export interface ProjectIdentityIndex {
  projectLabels: Record<string, string>;
  /** 无歧义的工作区路径（含原路径与规范化路径）-> 官方项目 UUID 映射。 */
  projectAliases: Record<string, string>;
  /** 规范化工作区路径 -> 该路径关联过的全部官方项目 UUID 集合（供目标目录上下文消歧）。 */
  pathToProjectIds: Map<string, Set<string>>;
}

function stripTrailingSeparators(input: string): string {
  if (!input) return '';
  if (input === '/' || /^[A-Za-z]:[\\/]?$/.test(input)) {
    return input.endsWith('\\') ? `${input.slice(0, 2)}/` : input;
  }
  return input.replace(/[\\/]+$/, '');
}

/**
 * 将本地工作区路径或 file:// URI 规整为稳定对比键；非路径字符串（例如项目名或 UUID）返回空串，
 * 避免把普通项目名当成相对路径拼接到当前 cwd。
 */
export function normalizeWorkspacePathKey(raw: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed || UUID_RE.test(trimmed)) return '';

  let pathText = trimmed;
  if (/^file:\/\//i.test(pathText)) {
    try {
      pathText = fileURLToPath(pathText);
    } catch {
      try {
        const parsed = new URL(pathText);
        pathText = decodeURIComponent(parsed.pathname).replace(/^\/([A-Za-z]:\/)/, '$1');
      } catch {
        return '';
      }
    }
  }

  const isWinPath = /^[A-Za-z]:[\\/]/.test(pathText) || pathText.startsWith('\\\\');
  const isPosixAbs = pathText.startsWith('/');
  if (!isWinPath && !isPosixAbs) return '';

  if (isWinPath) {
    const normalizedWin = win32.normalize(pathText).replace(/\\/g, '/');
    const unified = stripTrailingSeparators(normalizedWin);
    return unified.toLowerCase();
  }
  return stripTrailingSeparators(resolve(pathText));
}

/** 根据项目身份索引解析任意路径键对应的唯一官方 UUID；存在多项目共享同目录时返回空串不臆测。 */
export function resolveUniqueProjectUuidForPath(
  rawPath: string,
  index: Pick<ProjectIdentityIndex, 'projectAliases' | 'pathToProjectIds'>
): string {
  const trimmed = typeof rawPath === 'string' ? rawPath.trim() : '';
  if (!trimmed) return '';
  if (Object.hasOwn(index.projectAliases, trimmed)) return index.projectAliases[trimmed];
  const norm = normalizeWorkspacePathKey(trimmed);
  if (!norm) return '';
  const ids = index.pathToProjectIds.get(norm);
  if (ids && ids.size === 1) return ids.values().next().value ?? '';
  return Object.hasOwn(index.projectAliases, norm) ? index.projectAliases[norm] : '';
}

/**
 * 官方身份优先，目录名只作展示兜底；重复摘要中的官方名不能被纯目录名覆盖。
 * 同时收集「工作区路径 -> 官方 UUID」唯一映射，用于把历史路径键分区与真实会话合并。
 */
export function collectProjectIdentityIndex(
  summaries: Map<string, ProjectSummaryLike>,
  sessions: BridgeSessionIdentityLike[] = [],
  taxonomy?: SessionTaxonomyStore | null
): ProjectIdentityIndex {
  const projectLabels: Record<string, string> = {};
  const labelRanks = new Map<string, number>();
  const pathToProjectIds = new Map<string, Set<string>>();
  const rawFormsByNormPath = new Map<string, Set<string>>();

  for (const row of summaries.values()) {
    const pid = (row.projectId || '').trim();
    if (!pid) continue;
    const paths = (row.workspacePaths ?? []).map((value) => value.trim()).filter(Boolean);
    const firstPath = paths[0] || '';
    const dirName = firstPath ? basename(firstPath) : '';
    const label = (row.projectLabel || '').trim();
    const rank = label ? (label !== dirName ? 2 : 1) : 0;
    if ((label || dirName) && (!Object.hasOwn(projectLabels, pid) || rank > (labelRanks.get(pid) ?? -1))) {
      projectLabels[pid] = label || dirName;
      labelRanks.set(pid, rank);
    }
    if (UUID_RE.test(pid)) {
      for (const wsPath of paths) {
        const norm = normalizeWorkspacePathKey(wsPath);
        if (!norm) continue;
        let ids = pathToProjectIds.get(norm);
        if (!ids) {
          ids = new Set<string>();
          pathToProjectIds.set(norm, ids);
        }
        ids.add(pid);
        let rawForms = rawFormsByNormPath.get(norm);
        if (!rawForms) {
          rawForms = new Set<string>();
          rawFormsByNormPath.set(norm, rawForms);
        }
        rawForms.add(wsPath);
        const trimmedSlash = stripTrailingSeparators(wsPath);
        if (trimmedSlash) rawForms.add(trimmedSlash);
      }
    }
  }

  const projectAliases: Record<string, string> = {};
  for (const [normPath, ids] of pathToProjectIds.entries()) {
    if (ids.size !== 1) continue;
    const onlyPid = ids.values().next().value!;
    projectAliases[normPath] = onlyPid;
    for (const rawForm of rawFormsByNormPath.get(normPath) ?? []) {
      if (rawForm && rawForm !== onlyPid) {
        projectAliases[rawForm] = onlyPid;
      }
    }
  }

  const folders = taxonomy?.folders ?? [];
  const folderProjectKeyById = new Map(folders.map((folder) => [folder.id, folder.projectKey]));

  for (const item of sessions) {
    const rawPid =
      (typeof item.projectId === 'string' ? item.projectId.trim() : '') ||
      (summaries.get(item.conversationId)?.projectId?.trim() || '');
    const rawFolderProjectKey = (item.folderId ? folderProjectKeyById.get(item.folderId) : '') || '';
    const resolvedFolderUuid = rawFolderProjectKey
      ? resolveUniqueProjectUuidForPath(rawFolderProjectKey, { projectAliases, pathToProjectIds })
      : '';
    const folderProjectKey = resolvedFolderUuid || rawFolderProjectKey;
    const rawWs = typeof item.workspace === 'string' ? item.workspace.trim() : '';
    const resolvedRawPid = UUID_RE.test(rawPid)
      ? rawPid
      : resolveUniqueProjectUuidForPath(rawPid, { projectAliases, pathToProjectIds }) || rawPid;
    const canonical =
      (UUID_RE.test(resolvedRawPid) ? resolvedRawPid : '') ||
      (UUID_RE.test(folderProjectKey) ? folderProjectKey : '') ||
      resolvedRawPid ||
      folderProjectKey ||
      rawWs;
    item.projectId = canonical;
    item.projectKey = canonical;
    if (projectLabels[canonical] && (!rawWs || UUID_RE.test(rawWs))) {
      item.workspace = projectLabels[canonical];
    }
    if (canonical && !projectLabels[canonical]) {
      if (item.workspace && !UUID_RE.test(item.workspace)) projectLabels[canonical] = item.workspace;
      else if (!UUID_RE.test(canonical)) projectLabels[canonical] = canonical;
    }
  }

  // 仅对确实无法归并到官方 UUID 的非 UUID 目录键补充兜底标签，避免把历史路径别名写入 projectLabels 阻止侧栏合并。
  for (const folder of folders) {
    const fk = folder.projectKey?.trim() || '';
    if (!fk || UUID_RE.test(fk)) continue;
    const mappedUuid = resolveUniqueProjectUuidForPath(fk, { projectAliases, pathToProjectIds });
    if (mappedUuid) {
      if (fk !== mappedUuid) projectAliases[fk] = mappedUuid;
      continue;
    }
    if (!Object.hasOwn(projectLabels, fk)) {
      projectLabels[fk] = fk;
    }
  }

  return { projectLabels, projectAliases, pathToProjectIds };
}

/**
 * 统一归一化分类写操作中的 projectKey：
 * 1. 支持按唯一项目显示名或唯一工作区路径（含 file:// URI 与尾斜杠差异）规整为官方 UUID；
 * 2. 同名或共享目录的多项目场景仅在存在目标目录（parentId/folderId/targetFolderId）时消歧，绝不臆测；
 * 3. 对历史路径键目录执行 assign 时，若传入的官方 UUID 与该历史目录路径唯一对应，允许对齐到目录原键以兼容既有目录。
 * 入参及嵌套 rule 均不原地修改。
 */
export function normalizeTaxonomyProjectArgs(
  body: Record<string, unknown>,
  taxonomy: SessionTaxonomyStore,
  index: Pick<ProjectIdentityIndex, 'projectLabels' | 'projectAliases' | 'pathToProjectIds'>
): Record<string, unknown> {
  const args = { ...body };
  const action = String(body.action ?? '');
  if (!['create_folder', 'assign', 'upsert_rule', 'reorder_folders'].includes(action)) return args;

  const uniqueIdsByLabel = new Map<string, string | null>();
  for (const [pid, label] of Object.entries(index.projectLabels)) {
    if (UUID_RE.test(pid) && label) {
      uniqueIdsByLabel.set(label, uniqueIdsByLabel.has(label) ? null : pid);
    }
  }

  const rule =
    action === 'upsert_rule' && body.rule && typeof body.rule === 'object' && !Array.isArray(body.rule)
      ? { ...(body.rule as Record<string, unknown>) }
      : undefined;
  const input = rule ?? args;
  const rawProjectKey = input.projectKey ?? args.projectKey;
  if (typeof rawProjectKey !== 'string') return args;
  const projectKey = rawProjectKey.trim();
  if (!projectKey) return args;

  const firstOrderedFolderId =
    Array.isArray(body.orderedFolderIds) && typeof body.orderedFolderIds[0] === 'string'
      ? body.orderedFolderIds[0]
      : undefined;
  const targetId =
    action === 'create_folder'
      ? body.parentId
      : action === 'reorder_folders'
        ? body.parentId || firstOrderedFolderId
        : action === 'assign'
          ? body.folderId
          : input.targetFolderId ?? body.targetFolderId;
  const target = typeof targetId === 'string' && targetId ? taxonomy.folders.find((folder) => folder.id === targetId) : undefined;

  // 若入参已是 UUID，当目标目录（assign/create_folder/upsert_rule）是可证明同属该项目的历史路径或旧名目录时，对齐到目标目录原键以兼容既有目录。
  if (UUID_RE.test(projectKey)) {
    if (
      (action === 'assign' || action === 'create_folder' || action === 'upsert_rule') &&
      target &&
      !UUID_RE.test(target.projectKey)
    ) {
      const targetMappedUuid = resolveUniqueProjectUuidForPath(target.projectKey, index);
      const targetNormPath = normalizeWorkspacePathKey(target.projectKey);
      const pathContainsUuid = Boolean(targetNormPath && index.pathToProjectIds.get(targetNormPath)?.has(projectKey));
      const labelMatchesUuid =
        Object.hasOwn(index.projectLabels, projectKey) && index.projectLabels[projectKey] === target.projectKey;
      if (targetMappedUuid === projectKey || pathContainsUuid || labelMatchesUuid) {
        input.projectKey = target.projectKey;
        if (rule) args.rule = rule;
        if (typeof args.projectKey === 'string') args.projectKey = target.projectKey;
      }
    }
    return args;
  }

  const normPath = normalizeWorkspacePathKey(projectKey);
  let canonical = '';
  if (target) {
    if (UUID_RE.test(target.projectKey)) {
      const labelMatches = index.projectLabels[target.projectKey] === projectKey;
      const pathMatches = Boolean(normPath && index.pathToProjectIds.get(normPath)?.has(target.projectKey));
      if (labelMatches || pathMatches) {
        canonical = target.projectKey;
      }
    }
  } else {
    canonical = resolveUniqueProjectUuidForPath(projectKey, index) || uniqueIdsByLabel.get(projectKey) || '';
  }

  if (canonical) {
    input.projectKey = canonical;
    if (rule) args.rule = rule;
    if (typeof args.projectKey === 'string') args.projectKey = canonical;
  }
  return args;
}

/**
 * 为 reorder_folders 计算可信的同项目等价键集合（仅由服务端基于本地索引计算，绝不信任外部入参），
 * 以便同一项目下历史路径/旧名分区与新建官方 UUID 分区可安全同级排序而不改写旧目录原键。
 */
export function collectEquivalentProjectKeysForReorder(
  args: Record<string, unknown>,
  taxonomy: SessionTaxonomyStore,
  index: Pick<ProjectIdentityIndex, 'projectLabels' | 'projectAliases' | 'pathToProjectIds'>
): string[] {
  if (String(args.action ?? '') !== 'reorder_folders') return [];
  const rawProjectKey = typeof args.projectKey === 'string' ? args.projectKey.trim() : '';
  if (!rawProjectKey) return [];

  const uniqueIdsByLabel = new Map<string, string | null>();
  for (const [pid, label] of Object.entries(index.projectLabels)) {
    if (UUID_RE.test(pid) && label) {
      uniqueIdsByLabel.set(label, uniqueIdsByLabel.has(label) ? null : pid);
    }
  }

  const canonicalUuid = UUID_RE.test(rawProjectKey)
    ? rawProjectKey
    : resolveUniqueProjectUuidForPath(rawProjectKey, index) || uniqueIdsByLabel.get(rawProjectKey) || '';
  if (!canonicalUuid) return [];

  const equivalent = new Set<string>([canonicalUuid, rawProjectKey]);
  for (const folder of taxonomy.folders) {
    const fk = folder.projectKey.trim();
    if (!fk || UUID_RE.test(fk)) continue;
    const mappedByPath = resolveUniqueProjectUuidForPath(fk, index);
    const mappedByLabel = uniqueIdsByLabel.get(fk) || '';
    if (mappedByPath === canonicalUuid || mappedByLabel === canonicalUuid) {
      equivalent.add(fk);
    }
  }
  return [...equivalent];
}
