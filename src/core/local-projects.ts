// 只读解析 Antigravity 官方本地项目清单（~/.gemini/config/projects/*.json）
// 用于即时发现新建且尚无会话的 0 会话用户项目，并严格过滤插件 sidecar / CLI 默认项目 / 内部自动化项目。

import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import {
  UUID_PROJECT_KEY_RE,
  expandHomePrefix,
  extractPathBasename,
  isInternalAutomationProject,
  isInternalAutomationWorkspacePath,
  normalizeUuidProjectKey,
  parseFileUriToLocalPath
} from '../shared/path-key.js';

export interface OfficialLocalProject {
  id: string;
  name: string;
  workspacePaths: string[];
  workspaceUris: string[];
  isWorkspaceOnly: boolean;
  updatedAtMs: number;
}

export interface OfficialLocalProjectsScan {
  available: boolean;
  projects: OfficialLocalProject[];
}

const MAX_PROJECT_FILE_BYTES = 262_144;
const MAX_CACHE_ENTRIES = 8;

const scanCache = new Map<string, { stamp: string; result: OfficialLocalProjectsScan }>();

/**
 * 解析 Antigravity 官方项目配置目录（默认 `~/.gemini/config/projects`）。
 * 支持环境变量覆盖，并在 `ANTIGRAVITY_APP_DATA_DIR` 指向隔离目录（如单测临时目录）时自动推导同级 `config/projects`，
 * 避免读取宿主真实用户项目造成测试污染。
 */
export function resolveOfficialProjectsDir(options?: {
  appDataDir?: string;
  env?: NodeJS.ProcessEnv;
  homeDir?: string;
}): string {
  const env = options?.env ?? process.env;
  const home = options?.homeDir ?? homedir();

  const explicitProjectsDir = env.ANTIGRAVITY_PROJECTS_DIR?.trim();
  if (explicitProjectsDir) {
    return resolve(expandHomePrefix(explicitProjectsDir, home));
  }

  const explicitConfigDir = env.ANTIGRAVITY_CONFIG_DIR?.trim();
  if (explicitConfigDir) {
    return join(resolve(expandHomePrefix(explicitConfigDir, home)), 'projects');
  }

  const defaultAppDataDir = resolve(join(home, '.gemini', 'antigravity'));
  const rawAppData = (options?.appDataDir ?? env.ANTIGRAVITY_APP_DATA_DIR ?? '').trim();
  if (rawAppData) {
    const resolvedAppData = resolve(expandHomePrefix(rawAppData, home));
    if (resolvedAppData !== defaultAppDataDir) {
      return join(dirname(resolvedAppData), 'config', 'projects');
    }
  }

  return join(home, '.gemini', 'config', 'projects');
}

interface ProjectFileEntry {
  name: string;
  fullPath: string;
  size: number;
  mtimeMs: number;
  mtimeNs: bigint;
}

function listProjectJsonFiles(projectsDir: string): { available: boolean; entries: ProjectFileEntry[]; stamp: string } {
  const dir = typeof projectsDir === 'string' ? projectsDir.trim() : '';
  if (!dir) return { available: false, entries: [], stamp: '' };
  try {
    if (!existsSync(dir)) return { available: false, entries: [], stamp: '' };
    const dirStat = lstatSync(dir);
    if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) {
      return { available: false, entries: [], stamp: '' };
    }
    const names = readdirSync(dir)
      .filter((name) => name.endsWith('.json') && !name.startsWith('.'))
      .sort();
    const entries: ProjectFileEntry[] = [];
    const stampParts: string[] = [];
    for (const name of names) {
      const fullPath = join(dir, name);
      try {
        const st = lstatSync(fullPath, { bigint: true });
        if (st.isSymbolicLink() || !st.isFile()) continue;
        const size = Number(st.size);
        if (!Number.isFinite(size) || size <= 0 || size > MAX_PROJECT_FILE_BYTES) continue;
        const mtimeMs = Number(st.mtimeMs);
        entries.push({ name, fullPath, size, mtimeMs, mtimeNs: st.mtimeNs });
        stampParts.push(`${name}:${size}:${st.mtimeNs}`);
      } catch {
        // 忽略并发替换或瞬间消失的临时文件
      }
    }
    return { available: true, entries, stamp: `dir:${stampParts.join('|')}` };
  } catch {
    return { available: false, entries: [], stamp: '' };
  }
}

/** 计算项目配置目录内容指纹（目录存在但为空返回 `dir:`，目录不存在返回空串）。 */
export function readOfficialProjectsStamp(projectsDir: string): string {
  return listProjectJsonFiles(projectsDir).stamp;
}

function extractResourcePathsAndUris(rawResources: unknown): { paths: string[]; rawPaths: string[]; uris: string[] } {
  const paths: string[] = [];
  const rawPaths: string[] = [];
  const uris: string[] = [];
  const seenPaths = new Set<string>();
  const seenRawPaths = new Set<string>();
  const seenUris = new Set<string>();
  if (!Array.isArray(rawResources)) return { paths, rawPaths, uris };

  const addCandidate = (rawValue: unknown) => {
    if (typeof rawValue !== 'string') return;
    const trimmed = rawValue.trim();
    if (!trimmed) return;
    let fsPath = '';
    if (/^file:\/\//i.test(trimmed)) {
      if (!seenUris.has(trimmed)) {
        seenUris.add(trimmed);
        uris.push(trimmed);
      }
      const parsed = parseFileUriToLocalPath(trimmed, { platform: process.platform });
      if (parsed && !parsed.isRemoteUnc && parsed.path) {
        fsPath = parsed.path;
      }
    } else if (/^(?:\/|[A-Za-z]:[\\/])/.test(trimmed)) {
      fsPath = trimmed;
    }
    if (!fsPath) return;
    if (!seenRawPaths.has(fsPath)) {
      seenRawPaths.add(fsPath);
      rawPaths.push(fsPath);
    }
    if (!isInternalAutomationWorkspacePath(fsPath) && !seenPaths.has(fsPath)) {
      seenPaths.add(fsPath);
      paths.push(fsPath);
    }
  };

  for (const item of rawResources) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const gitFolder = rec.gitFolder && typeof rec.gitFolder === 'object' ? (rec.gitFolder as Record<string, unknown>) : null;
    addCandidate(gitFolder?.folderUri);
    addCandidate(gitFolder?.uri);
    addCandidate(gitFolder?.path);
    addCandidate(rec.folderUri);
    addCandidate(rec.uri);
    addCandidate(rec.path);
  }
  return { paths, rawPaths, uris };
}

function parseProjectJsonFile(entry: ProjectFileEntry): OfficialLocalProject | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(entry.fullPath, 'utf8'));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const rec = parsed as Record<string, unknown>;

  // 严格过滤插件/守护进程 sidecar 内部项目，防止 0 会话插件容器污染用户项目列表
  if (rec.sidecar && typeof rec.sidecar === 'object' && !Array.isArray(rec.sidecar)) {
    return null;
  }
  if (rec.deleted === true || rec.archived === true || rec.hidden === true) {
    return null;
  }

  const fileStem = basename(entry.name, '.json');
  const rawId = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : fileStem;
  const id = normalizeUuidProjectKey(rawId);
  // 仅收录标准 UUID 用户项目，排除 default-cli-project 等内置 CLI 容器
  if (!UUID_PROJECT_KEY_RE.test(id)) return null;

  const projectResources =
    rec.projectResources && typeof rec.projectResources === 'object'
      ? (rec.projectResources as Record<string, unknown>)
      : null;
  const { paths: workspacePaths, rawPaths, uris: workspaceUris } = extractResourcePathsAndUris(projectResources?.resources);
  const rawName = typeof rec.name === 'string' ? rec.name.trim() : '';
  const fallbackName = workspacePaths[0] ? extractPathBasename(workspacePaths[0]) : '';
  const name = rawName || fallbackName || id;

  if (isInternalAutomationProject({ projectId: id, projectLabel: name, workspacePaths: rawPaths })) {
    return null;
  }

  return {
    id,
    name,
    workspacePaths,
    workspaceUris,
    isWorkspaceOnly: rec.isWorkspaceOnly === true,
    updatedAtMs: entry.mtimeMs
  };
}

/** 只读扫描 Antigravity 官方本地用户项目清单（带目录指纹缓存，零写入副作用）。 */
export function readOfficialLocalProjects(projectsDir: string): OfficialLocalProjectsScan {
  const listed = listProjectJsonFiles(projectsDir);
  if (!listed.available) {
    scanCache.delete(projectsDir);
    return { available: false, projects: [] };
  }
  const cached = scanCache.get(projectsDir);
  if (cached && cached.stamp === listed.stamp) {
    return cached.result;
  }

  const byId = new Map<string, OfficialLocalProject>();
  for (const entry of listed.entries) {
    const project = parseProjectJsonFile(entry);
    if (!project) continue;
    const prev = byId.get(project.id);
    if (!prev || project.updatedAtMs >= prev.updatedAtMs) {
      byId.set(project.id, project);
    }
  }
  const projects = [...byId.values()].sort(
    (a, b) => b.updatedAtMs - a.updatedAtMs || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
  );
  const result: OfficialLocalProjectsScan = { available: true, projects };
  if (scanCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = scanCache.keys().next().value;
    if (oldest) scanCache.delete(oldest);
  }
  scanCache.set(projectsDir, { stamp: listed.stamp, result });
  return result;
}
