// 会话分类的项目身份索引与路径↔UUID 双向归一化（由 MCP Server 与 CDP Sidecar 共用，消除重复与漂移）

import {
  UUID_PROJECT_KEY_RE,
  extractPathBasename,
  isInternalAutomationProject,
  isInternalAutomationWorkspacePath,
  isPathLikeProjectKey,
  normalizeUuidProjectKey,
  normalizeWorkspacePathKey
} from '../shared/path-key.js';
import type { SessionTaxonomyStore } from '../shared/types.js';

export const UUID_RE = UUID_PROJECT_KEY_RE;
export { normalizeWorkspacePathKey };

export interface ProjectSummaryLike {
  conversationId?: string;
  projectId?: string;
  projectLabel?: string;
  workspacePaths?: string[];
  worktreePath?: string;
  mainRepoPath?: string;
  lastModifiedMs?: number;
}

export interface BridgeSessionIdentityLike {
  conversationId: string;
  projectId?: string;
  projectKey?: string;
  workspace?: string;
  folderId?: string | null;
}

export interface OfficialLocalProjectLike {
  id: string;
  name?: string;
  hasExplicitName?: boolean;
  workspacePaths?: readonly string[];
  updatedAtMs?: number;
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

/** 兼容旧版（v0.4.1 及之前）已落盘的 `//server/share/...` 历史 UNC 键：仅作只读查询回退，不改变 POSIX 双斜杠归一化语义。 */
function deriveLegacyUncPathKey(rawPath: string): string {
  const trimmed = typeof rawPath === 'string' ? rawPath.trim() : '';
  if (!/^\/\/[^/\s]+\/[^/\s]+/.test(trimmed)) return '';
  return normalizeWorkspacePathKey(`\\\\${trimmed.slice(2).replace(/\//g, '\\')}`);
}

/** 根据项目身份索引解析任意路径键对应的唯一官方 UUID；存在多项目共享同目录时返回空串不臆测。 */
export function resolveUniqueProjectUuidForPath(
  rawPath: string,
  index: Pick<ProjectIdentityIndex, 'projectAliases' | 'pathToProjectIds'>
): string {
  const trimmed = typeof rawPath === 'string' ? rawPath.trim() : '';
  if (!trimmed || UUID_RE.test(trimmed)) return '';
  const norm = normalizeWorkspacePathKey(trimmed);
  if (norm && index.pathToProjectIds.has(norm)) {
    const ids = index.pathToProjectIds.get(norm)!;
    // 多项目共享同一路径时立刻阻断，绝不回退残留的 projectAliases
    return ids.size === 1 ? normalizeUuidProjectKey(ids.values().next().value ?? '') : '';
  }
  const legacyUnc = deriveLegacyUncPathKey(trimmed);
  if (legacyUnc && legacyUnc !== norm && index.pathToProjectIds.has(legacyUnc)) {
    const ids = index.pathToProjectIds.get(legacyUnc)!;
    return ids.size === 1 ? normalizeUuidProjectKey(ids.values().next().value ?? '') : '';
  }
  if (Object.hasOwn(index.projectAliases, trimmed) && typeof index.projectAliases[trimmed] === 'string') {
    return normalizeUuidProjectKey(index.projectAliases[trimmed]);
  }
  if (norm && Object.hasOwn(index.projectAliases, norm) && typeof index.projectAliases[norm] === 'string') {
    return normalizeUuidProjectKey(index.projectAliases[norm]);
  }
  if (legacyUnc && Object.hasOwn(index.projectAliases, legacyUnc) && typeof index.projectAliases[legacyUnc] === 'string') {
    return normalizeUuidProjectKey(index.projectAliases[legacyUnc]);
  }
  return '';
}

function sameWorkspaceOrLegacyUncPath(a: string, b: string): boolean {
  const normA = normalizeWorkspacePathKey(a);
  const normB = normalizeWorkspacePathKey(b);
  if (normA && normB && normA === normB) return true;
  // 仅当一端为显式 UNC 键（unc://）且另一端为旧版 `//server/share` 写法时做只读兼容匹配；
  // 绝不允许两条 `//...` POSIX 路径借 legacy 小写化折叠大小写，亦不跨平台桥接 POSIX 与 UNC。
  const legacyA = deriveLegacyUncPathKey(a);
  if (legacyA && normB && normB.startsWith('unc://') && legacyA === normB) return true;
  const legacyB = deriveLegacyUncPathKey(b);
  if (legacyB && normA && normA.startsWith('unc://') && normA === legacyB) return true;
  return false;
}

function buildUniqueIdsByLabel(projectLabels: Record<string, string>): Map<string, string | null> {
  const uniqueIdsByLabel = new Map<string, string | null>();
  for (const [pid, label] of Object.entries(projectLabels)) {
    const cleanPid = normalizeUuidProjectKey(pid);
    if (UUID_RE.test(cleanPid) && label) {
      const prev = uniqueIdsByLabel.get(label);
      if (prev === undefined) uniqueIdsByLabel.set(label, cleanPid);
      else if (prev !== cleanPid) uniqueIdsByLabel.set(label, null);
    }
  }
  return uniqueIdsByLabel;
}

/**
 * 官方身份优先，目录名只作展示兜底；重复摘要中的官方名不能被纯目录名覆盖。
 * 同时收集「工作区路径 -> 官方 UUID」唯一映射，用于把历史路径键分区与真实会话合并。
 */
export function collectProjectIdentityIndex(
  summaries: Map<string, ProjectSummaryLike>,
  sessions: BridgeSessionIdentityLike[] = [],
  taxonomy?: SessionTaxonomyStore | null,
  localProjects?: readonly OfficialLocalProjectLike[]
): ProjectIdentityIndex {
  const projectLabels: Record<string, string> = {};
  const labelMeta = new Map<string, { rank: number; modifiedMs: number }>();
  const pathToProjectIds = new Map<string, Set<string>>();
  const rawFormsByNormPath = new Map<string, Set<string>>();

  // 优先收集主仓路径 -> 官方 UUID 映射，便于把同主仓的 Git Worktree Fork 会话自动归并到主仓逻辑项目
  const mainRepoPathToPids = new Map<string, Set<string>>();
  const registerMainRepoPath = (pid: string, mp: string) => {
    const norm = normalizeWorkspacePathKey(mp);
    if (!norm) return;
    let ids = mainRepoPathToPids.get(norm);
    if (!ids) {
      ids = new Set<string>();
      mainRepoPathToPids.set(norm, ids);
    }
    ids.add(pid);
  };
  const registerProjectPath = (pid: string, wsPath: string) => {
    const norm = normalizeWorkspacePathKey(wsPath);
    if (!norm) return;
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
  };

  for (const proj of localProjects ?? []) {
    const pid = normalizeUuidProjectKey(proj.id || '');
    if (!UUID_RE.test(pid)) continue;
    const wsPaths = (proj.workspacePaths ?? [])
      .map((v) => v.trim())
      .filter((v) => Boolean(v) && !isInternalAutomationWorkspacePath(v));
    if (isInternalAutomationProject({ projectId: pid, projectLabel: proj.name, workspacePaths: wsPaths })) continue;
    for (const mp of wsPaths) registerMainRepoPath(pid, mp);
    const rawName = (proj.name || '').trim();
    const dirName = wsPaths[0] ? extractPathBasename(wsPaths[0]) : '';
    const isExplicitName = Boolean(rawName && !UUID_RE.test(rawName) && proj.hasExplicitName !== false);
    const displayName = isExplicitName ? rawName : dirName;
    const rank = isExplicitName ? 3 : dirName ? 1 : 0;
    const modifiedMs = typeof proj.updatedAtMs === 'number' && Number.isFinite(proj.updatedAtMs) ? proj.updatedAtMs : 0;
    const prevMeta = labelMeta.get(pid);
    if (
      displayName &&
      (!prevMeta || rank > prevMeta.rank || (rank === prevMeta.rank && modifiedMs > prevMeta.modifiedMs))
    ) {
      projectLabels[pid] = displayName;
      labelMeta.set(pid, { rank, modifiedMs });
    }
    for (const wsPath of wsPaths) registerProjectPath(pid, wsPath);
  }

  for (const row of summaries.values()) {
    const pid = normalizeUuidProjectKey(row.projectId || '');
    if (!UUID_RE.test(pid)) continue;
    const candidatePaths = row.mainRepoPath
      ? [row.mainRepoPath]
      : (row.workspacePaths ?? []).map((v) => v.trim()).filter(Boolean);
    for (const mp of candidatePaths) registerMainRepoPath(pid, mp);
  }

  for (const row of summaries.values()) {
    if (isInternalAutomationProject(row)) continue;
    let pid = normalizeUuidProjectKey(row.projectId || '');
    const mainNorm = row.mainRepoPath ? normalizeWorkspacePathKey(row.mainRepoPath) : '';
    const mainPids = mainNorm ? mainRepoPathToPids.get(mainNorm) : undefined;
    // 若当前摘要是 Git Worktree 且主仓存在唯一官方 UUID，归并到主仓项目避免侧栏分裂出独立假项目
    if (row.worktreePath && mainPids && mainPids.size === 1) {
      const canonicalMainPid = mainPids.values().next().value!;
      if (!pid || !UUID_RE.test(pid)) {
        pid = canonicalMainPid;
      }
    }
    if (!pid || isInternalAutomationWorkspacePath(pid)) continue;
    const rawPaths = (row.workspacePaths ?? [])
      .map((value) => value.trim())
      .filter((value) => Boolean(value) && !isInternalAutomationWorkspacePath(value));
    const paths = row.mainRepoPath && !rawPaths.includes(row.mainRepoPath)
      ? [row.mainRepoPath, ...rawPaths]
      : rawPaths;
    const firstPath = row.mainRepoPath || paths[0] || '';
    const dirName = firstPath ? extractPathBasename(firstPath) : '';
    const label = (row.projectLabel || '').trim();
    const rank = label ? (label !== dirName ? 2 : 1) : 0;
    const modifiedMs = typeof row.lastModifiedMs === 'number' && Number.isFinite(row.lastModifiedMs) ? row.lastModifiedMs : 0;
    const prevMeta = labelMeta.get(pid);
    if (
      (label || dirName) &&
      (!prevMeta || rank > prevMeta.rank || (rank === prevMeta.rank && modifiedMs > prevMeta.modifiedMs))
    ) {
      projectLabels[pid] = label || dirName;
      labelMeta.set(pid, { rank, modifiedMs });
    }
    if (UUID_RE.test(pid)) {
      for (const wsPath of paths) registerProjectPath(pid, wsPath);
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
    const rawPid = normalizeUuidProjectKey(
      (typeof item.projectId === 'string' ? item.projectId.trim() : '') ||
        (summaries.get(item.conversationId)?.projectId?.trim() || '')
    );
    const rawFolderProjectKey = (item.folderId ? folderProjectKeyById.get(item.folderId) : '') || '';
    const resolvedFolderUuid = rawFolderProjectKey
      ? resolveUniqueProjectUuidForPath(rawFolderProjectKey, { projectAliases, pathToProjectIds })
      : '';
    const folderProjectKey = resolvedFolderUuid || normalizeUuidProjectKey(rawFolderProjectKey);
    const rawWs = typeof item.workspace === 'string' ? item.workspace.trim() : '';
    const resolvedWsUuid = rawWs
      ? resolveUniqueProjectUuidForPath(rawWs, { projectAliases, pathToProjectIds })
      : '';
    const resolvedRawPid = UUID_RE.test(rawPid)
      ? rawPid
      : resolveUniqueProjectUuidForPath(rawPid, { projectAliases, pathToProjectIds }) || rawPid;
    const canonical =
      (UUID_RE.test(resolvedRawPid) ? resolvedRawPid : '') ||
      (UUID_RE.test(folderProjectKey) ? folderProjectKey : '') ||
      (UUID_RE.test(resolvedWsUuid) ? resolvedWsUuid : '') ||
      resolvedRawPid ||
      folderProjectKey ||
      rawWs;
    item.projectId = canonical;
    item.projectKey = canonical;
    const existingLabel = canonical && Object.hasOwn(projectLabels, canonical) ? projectLabels[canonical] : '';
    if (existingLabel && (!rawWs || UUID_RE.test(rawWs) || Boolean(resolvedWsUuid))) {
      item.workspace = existingLabel;
    }
    if (canonical && !existingLabel) {
      if (item.workspace && !UUID_RE.test(item.workspace)) projectLabels[canonical] = item.workspace;
      else if (!UUID_RE.test(canonical)) projectLabels[canonical] = canonical;
    }
  }

  // 仅对确实无法归并到官方 UUID 的非 UUID 目录键补充兜底标签，避免把历史路径或唯一旧名别名写入 projectLabels 阻止三端合并。
  const uniqueIdsByLabel = buildUniqueIdsByLabel(projectLabels);
  for (const folder of folders) {
    const fk = folder.projectKey?.trim() || '';
    if (!fk || UUID_RE.test(fk)) continue;
    const mappedUuid =
      resolveUniqueProjectUuidForPath(fk, { projectAliases, pathToProjectIds }) ||
      (!isPathLikeProjectKey(fk) ? uniqueIdsByLabel.get(fk) || '' : '');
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
 * 2. 同名或共享目录的多项目场景仅在存在目标目录且能唯一证明同归属时消歧，绝不臆测或放行跨项目混写；
 * 3. 对历史路径/旧名目录执行 assign/create_folder/upsert_rule 时，仅在可严格唯一证明同项目时对齐到目录原键；
 * 4. 对 assign 操作，若本地摘要已知该会话的真实所属项目，以服务端真实项目归属强校验，防止省略或伪造 projectKey 跨项目挂目录。
 * 入参及嵌套 rule 均不原地修改。
 */
export function normalizeTaxonomyProjectArgs(
  body: Record<string, unknown>,
  taxonomy: SessionTaxonomyStore,
  index: Pick<ProjectIdentityIndex, 'projectLabels' | 'projectAliases' | 'pathToProjectIds'>,
  summaries?: Map<string, ProjectSummaryLike>
): Record<string, unknown> {
  const args = { ...body };
  const action = String(body.action ?? '');
  if (!['create_folder', 'assign', 'upsert_rule', 'reorder_folders'].includes(action)) return args;

  // assign 且指定了目标目录时，若本地摘要明确记录了该会话的真实项目 ID：
  // 1) 若 realPid 为官方 UUID，始终强制以服务端真实项目 UUID 校验（同项目唯一归属的历史非 UUID 目录由下方安全对齐放行，绝不允许凭目录原键绕过）；
  // 2) 仅在旧版无 UUID 摘要环境下保留显式精确匹配非 UUID 目录原键的兼容写入。
  if (action === 'assign' && summaries) {
    const folderId = typeof body.folderId === 'string' ? body.folderId.trim() : '';
    const conversationId = typeof body.conversationId === 'string' ? body.conversationId.trim() : '';
    if (folderId && conversationId) {
      const summaryRow = summaries.get(conversationId) ?? summaries.get(conversationId.toLowerCase());
      let realPid = normalizeUuidProjectKey(summaryRow?.projectId || '');
      if (!realPid && Array.isArray(summaryRow?.workspacePaths)) {
        for (const ws of summaryRow.workspacePaths) {
          const derived = resolveUniqueProjectUuidForPath(ws, index);
          if (derived) {
            realPid = derived;
            break;
          }
        }
      }
      if (realPid) {
        if (UUID_RE.test(realPid)) {
          args.projectKey = realPid;
        } else {
          const rawKey = typeof body.projectKey === 'string' ? body.projectKey.trim() : '';
          const targetFolder = taxonomy.folders.find((folder) => folder.id === folderId);
          // 无 UUID 兼容写入必须同时证明 targetFolder.projectKey 与服务端真实 realPid 同源，杜绝跨项目绕过
          const isSameOriginNonUuid = Boolean(
            targetFolder &&
              !UUID_RE.test(targetFolder.projectKey) &&
              (targetFolder.projectKey === realPid || sameWorkspaceOrLegacyUncPath(targetFolder.projectKey, realPid))
          );
          const isLegacyExactNonUuidMatch = Boolean(
            rawKey &&
              !UUID_RE.test(rawKey) &&
              isSameOriginNonUuid &&
              targetFolder?.projectKey === rawKey
          );
          if (!isLegacyExactNonUuidMatch) {
            args.projectKey = realPid;
          }
        }
      }
    }
  }

  const uniqueIdsByLabel = buildUniqueIdsByLabel(index.projectLabels);

  const rule =
    action === 'upsert_rule' && body.rule && typeof body.rule === 'object' && !Array.isArray(body.rule)
      ? { ...(body.rule as Record<string, unknown>) }
      : undefined;
  const input = rule ?? args;
  const rawProjectKey = input.projectKey ?? args.projectKey;
  if (typeof rawProjectKey !== 'string') return args;
  const projectKey = normalizeUuidProjectKey(rawProjectKey);
  if (!projectKey) return args;

  let target: SessionTaxonomyStore['folders'][number] | undefined;
  if (action === 'reorder_folders') {
    const parentId = typeof body.parentId === 'string' && body.parentId.trim() ? body.parentId.trim() : '';
    if (parentId) {
      target = taxonomy.folders.find((folder) => folder.id === parentId);
    } else if (Array.isArray(body.orderedFolderIds)) {
      // 混合历史路径分区与新 UUID 分区同级排序时，优先选取 UUID 分区用于消歧，消除对 orderedFolderIds[0] 顺序的敏感性。
      const matchedFolders = body.orderedFolderIds
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .map((id) => taxonomy.folders.find((folder) => folder.id === id))
        .filter((folder): folder is SessionTaxonomyStore['folders'][number] => Boolean(folder));
      target = matchedFolders.find((folder) => UUID_RE.test(folder.projectKey)) ?? matchedFolders[0];
    }
  } else {
    const targetId =
      action === 'create_folder'
        ? body.parentId
        : action === 'assign'
          ? body.folderId
          : input.targetFolderId ?? body.targetFolderId;
    target = typeof targetId === 'string' && targetId ? taxonomy.folders.find((folder) => folder.id === targetId) : undefined;
  }

  // 若入参已是 UUID：仅当目标历史分区可严格唯一证明同属该项目时才对齐到目标目录原键（共享目录/同名多项目绝不放行跨项目写入）。
  if (UUID_RE.test(projectKey)) {
    input.projectKey = projectKey;
    if (rule) args.rule = rule;
    if (typeof args.projectKey === 'string') args.projectKey = projectKey;
    if (
      (action === 'assign' || action === 'create_folder' || action === 'upsert_rule') &&
      target &&
      !UUID_RE.test(target.projectKey)
    ) {
      const targetMappedUuid = resolveUniqueProjectUuidForPath(target.projectKey, index);
      const targetMappedLabelUuid = !isPathLikeProjectKey(target.projectKey) ? uniqueIdsByLabel.get(target.projectKey) || '' : '';
      if (targetMappedUuid === projectKey || targetMappedLabelUuid === projectKey) {
        input.projectKey = target.projectKey;
        if (rule) args.rule = rule;
        if (typeof args.projectKey === 'string') args.projectKey = target.projectKey;
      }
    }
    return args;
  }

  const normPath = normalizeWorkspacePathKey(projectKey);
  const legacyUncPath = deriveLegacyUncPathKey(projectKey);
  let canonical = '';
  if (target) {
    if (UUID_RE.test(target.projectKey)) {
      const targetUuid = normalizeUuidProjectKey(target.projectKey);
      const labelMatches = !isPathLikeProjectKey(projectKey) && Object.hasOwn(index.projectLabels, targetUuid) && index.projectLabels[targetUuid] === projectKey;
      const pathMatches = Boolean(
        (normPath && index.pathToProjectIds.get(normPath)?.has(targetUuid)) ||
        (legacyUncPath && index.pathToProjectIds.get(legacyUncPath)?.has(targetUuid))
      );
      if (labelMatches || pathMatches) {
        canonical = targetUuid;
      }
    } else {
      // 目标分区为历史非 UUID 键时：路径变体（尾斜杠、file://、旧 //host/share）归一化相等或两者严格唯一映射到同一 UUID 时自动对齐。
      const inputUniqueUuid =
        resolveUniqueProjectUuidForPath(projectKey, index) || (!isPathLikeProjectKey(projectKey) ? uniqueIdsByLabel.get(projectKey) || '' : '');
      const targetUniqueUuid =
        resolveUniqueProjectUuidForPath(target.projectKey, index) || (!isPathLikeProjectKey(target.projectKey) ? uniqueIdsByLabel.get(target.projectKey) || '' : '');
      const sameNormalizedPath = sameWorkspaceOrLegacyUncPath(projectKey, target.projectKey);
      const sameUniqueUuid = Boolean(inputUniqueUuid && targetUniqueUuid && inputUniqueUuid === targetUniqueUuid);
      if (action === 'reorder_folders') {
        if (sameUniqueUuid) canonical = targetUniqueUuid;
        else if (sameNormalizedPath) canonical = targetUniqueUuid || target.projectKey;
        else if (inputUniqueUuid) canonical = inputUniqueUuid;
      } else if (sameNormalizedPath || sameUniqueUuid) {
        canonical = target.projectKey;
      }
    }
  } else {
    canonical =
      resolveUniqueProjectUuidForPath(projectKey, index) || (!isPathLikeProjectKey(projectKey) ? uniqueIdsByLabel.get(projectKey) || '' : '');
  }

  if (canonical) {
    input.projectKey = canonical;
    if (rule) args.rule = rule;
    if (typeof args.projectKey === 'string') args.projectKey = canonical;
  }
  return args;
}

/**
 * 为分区排序、创建与移动计算可信的同项目等价键集合（仅由服务端基于本地索引计算，绝不信任外部入参），
 * 以便同一项目下历史路径/旧名分区与新建官方 UUID 分区可安全同级排序、计算末尾序号与层级移动。
 */
export function collectEquivalentProjectKeysForAction(
  args: Record<string, unknown>,
  taxonomy: SessionTaxonomyStore,
  index: Pick<ProjectIdentityIndex, 'projectLabels' | 'projectAliases' | 'pathToProjectIds'>
): string[] {
  const action = String(args.action ?? '');
  if (!['reorder_folders', 'create_folder', 'move_folder'].includes(action)) return [];

  // move_folder 严禁读取外部可控的 args.projectKey，必须始终以被移动目录自身落盘的 folder.projectKey 为唯一可信基准
  let baseKey = '';
  if (action === 'move_folder') {
    const folderId = typeof args.folderId === 'string' ? args.folderId.trim() : '';
    const folder = folderId ? taxonomy.folders.find((item) => item.id === folderId) : undefined;
    if (folder) baseKey = normalizeUuidProjectKey(folder.projectKey);
  } else {
    baseKey = typeof args.projectKey === 'string' ? normalizeUuidProjectKey(args.projectKey) : '';
  }
  if (!baseKey) return [];

  const uniqueIdsByLabel = buildUniqueIdsByLabel(index.projectLabels);
  const canonicalUuid = UUID_RE.test(baseKey)
    ? baseKey
    : resolveUniqueProjectUuidForPath(baseKey, index) || (!isPathLikeProjectKey(baseKey) ? uniqueIdsByLabel.get(baseKey) || '' : '');
  if (!canonicalUuid) {
    // 无官方 UUID 时（如离线或共享目录历史分区），按规范化路径归并尾斜杠/分隔符变体；
    // 若 baseKey 为 `//...`，绝不同时桥接 POSIX `/...` 与 Windows `unc://...` 两个互不兼容的命名空间。
    const baseNormPath = normalizeWorkspacePathKey(baseKey);
    if (!baseNormPath) return [];
    const exactNormMatches: string[] = [];
    const uncLegacyMatches: string[] = [];
    for (const folder of taxonomy.folders) {
      const fk = folder.projectKey.trim();
      if (!fk || UUID_RE.test(fk)) continue;
      const fn = normalizeWorkspacePathKey(fk);
      if (fn && fn === baseNormPath) {
        exactNormMatches.push(fk);
      } else if (sameWorkspaceOrLegacyUncPath(fk, baseKey)) {
        uncLegacyMatches.push(fk);
      }
    }
    const equivalent = new Set<string>([baseKey]);
    if (exactNormMatches.some((k) => k !== baseKey)) {
      for (const k of exactNormMatches) equivalent.add(k);
    } else {
      for (const k of uncLegacyMatches) equivalent.add(k);
    }
    return equivalent.size > 1 ? [...equivalent] : [];
  }

  const equivalent = new Set<string>([canonicalUuid, baseKey]);
  for (const folder of taxonomy.folders) {
    const fk = folder.projectKey.trim();
    if (!fk) continue;
    if (UUID_RE.test(fk)) {
      if (fk.toLowerCase() === canonicalUuid) equivalent.add(fk);
      continue;
    }
    const mappedByPath = resolveUniqueProjectUuidForPath(fk, index);
    const mappedByLabel = !isPathLikeProjectKey(fk) ? uniqueIdsByLabel.get(fk) || '' : '';
    if (mappedByPath === canonicalUuid || mappedByLabel === canonicalUuid) {
      equivalent.add(fk);
    }
  }
  return [...equivalent];
}

/** 保持兼容导出：为 reorder_folders 计算可信的同项目等价键集合。 */
export function collectEquivalentProjectKeysForReorder(
  args: Record<string, unknown>,
  taxonomy: SessionTaxonomyStore,
  index: Pick<ProjectIdentityIndex, 'projectLabels' | 'projectAliases' | 'pathToProjectIds'>
): string[] {
  if (String(args.action ?? '') !== 'reorder_folders') return [];
  return collectEquivalentProjectKeysForAction(args, taxonomy, index);
}
