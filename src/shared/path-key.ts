// 跨平台工作区路径键与项目 UUID 统一归一化（纯 JS/TS 无 Node 依赖，供服务端与浏览器前端共用）

export const UUID_PROJECT_KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FILE_URI_PREFIX_RE = /^file:\/\//i;
const UNC_URI_PREFIX_RE = /^unc:\/\//i;
const WINDOWS_DRIVE_PREFIX_RE = /^[A-Za-z]:(?:[\\/]|$)/;
const WINDOWS_UNC_BACKSLASH_RE = /^\\\\[^\\/]+[\\/][^\\/]+/;
const WINDOWS_EXTENDED_UNC_RE = /^\\\\\?\\UNC\\/i;
const WINDOWS_EXTENDED_DRIVE_RE = /^\\\\\?\\([A-Za-z]:(?:[\\/]|$))/;
const ENCODED_SLASH_RE = /%2f|%5c/i;

/**
 * 展开配置与路径参数中的用户主目录前缀（`~`、`~/...`、`~\...`），对齐 Antigravity v2.41.1 / CLI 1.5.30 规范。
 * 严格不改写 `~user/...` 或非开头波浪号，避免误伤普通路径。
 */
export function expandHomePrefix(rawPath: string, homeDir: string): string {
  if (typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim();
  if (!trimmed || !homeDir) return trimmed;
  if (trimmed === '~') return homeDir;
  if (trimmed.startsWith('~/') || trimmed.startsWith('~\\')) {
    const cleanHome = homeDir.replace(/[\\/]+$/, '');
    const sep = trimmed[1];
    return `${cleanHome}${sep}${trimmed.slice(2)}`;
  }
  return trimmed;
}

/** 对 UUID 统一转为小写；非 UUID 仅返回 trim 后原文。 */
export function normalizeUuidProjectKey(raw: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  return UUID_PROJECT_KEY_RE.test(trimmed) ? trimmed.toLowerCase() : trimmed;
}

/** 判断项目键是否为绝对路径、UNC 键或 file:// URI（用于禁止对路径键执行大小写不敏感的普通名称合并）。 */
export function isPathLikeProjectKey(raw: string): boolean {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed || UUID_PROJECT_KEY_RE.test(trimmed)) return false;
  return (
    FILE_URI_PREFIX_RE.test(trimmed) ||
    UNC_URI_PREFIX_RE.test(trimmed) ||
    WINDOWS_DRIVE_PREFIX_RE.test(trimmed) ||
    WINDOWS_UNC_BACKSLASH_RE.test(trimmed) ||
    WINDOWS_EXTENDED_UNC_RE.test(trimmed) ||
    WINDOWS_EXTENDED_DRIVE_RE.test(trimmed) ||
    trimmed.startsWith('/')
  );
}

/** 折叠路径片段中的 `.`、`..` 与空段；`..` 不会越过根目录。 */
function collapsePathSegments(rawSegments: readonly string[]): string[] {
  const out: string[] = [];
  for (const seg of rawSegments) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      if (out.length > 0) out.pop();
      continue;
    }
    out.push(seg);
  }
  return out;
}

function trimTrailingSegmentSpaces(segments: string[]): string[] {
  const out = [...segments];
  while (out.length > 0) {
    const last = out[out.length - 1].replace(/\s+$/, '');
    if (last.length === 0) {
      out.pop();
      continue;
    }
    out[out.length - 1] = last;
    break;
  }
  return out;
}

/** 校验并规整 UNC 路径片段：`host`/`share` 均不可为空或 `.`/`..`，且尾段 `..` 不得越出 share 根。 */
function formatNormalizedUnc(hostRaw: string, tailRaw: readonly string[]): string {
  const host = hostRaw.trim();
  if (!host || host === '.' || host === '..') return '';
  const nonEmpty = tailRaw.filter((s) => s.length > 0);
  const share = (nonEmpty[0] ?? '').trim();
  if (!share || share === '.' || share === '..') return '';
  const tail: string[] = [];
  for (const seg of nonEmpty.slice(1)) {
    if (seg === '.') continue;
    if (seg === '..') {
      // UNC 中 `..` 试图越过 share 层级属于非法路径，绝不降级成 `/host`
      if (tail.length === 0) return '';
      tail.pop();
      continue;
    }
    tail.push(seg);
  }
  const cleanTail = trimTrailingSegmentSpaces(tail);
  const joined = cleanTail.length > 0 ? `unc://${host}/${share}/${cleanTail.join('/')}` : `unc://${host}/${share}`;
  return joined.toLowerCase();
}

function normalizeEncodedDriveFileUri(uri: string): string {
  return uri.replace(/^file:\/\/\/?([A-Za-z])%3a([\\/])/i, 'file:///$1:$2');
}

export interface ParsedFileUriPath {
  path: string;
  fragment: string;
  isRemoteUnc: boolean;
}

/** 判断路径是否为 Antigravity CLI 1.5.31+ 无工作区对话（standalone）的会话隔离 scratch 目录 */
export function isStandaloneScratchPath(rawPath: string | null | undefined): boolean {
  const s = String(rawPath || '').trim();
  if (!s) return false;
  const norm = s.replace(/\\/g, '/').replace(/\/+$/, '');
  return /(?:^|\/)\.gemini\/antigravity[^/]*\/brain\/[^/]+\/scratch(?:\/.*)?$/i.test(norm);
}

/** 宽容解码 URI 百分号序列：仅还原合法 `%XX` 字节串，保留孤立或非法 `%` 字面量防抛错。 */
export function decodeUriComponentLenient(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw.replace(/(?:%[0-9A-Fa-f]{2})+/g, (seq) => {
      try {
        return decodeURIComponent(seq);
      } catch {
        return seq;
      }
    });
  }
}

/**
 * 统一解析 `file://` URI 为本地路径（兼容标准三斜杠、Windows 双斜杠 `file://C:/...`、编码冒号 `file://C%3A/...`、`localhost` 与 UNC，
 * 并妥善处理路径中字面 `#`/`?` 与 `%23`/`%3F`/`%25` 百分号编码）。
 */
export function parseFileUriToLocalPath(
  rawUri: string,
  options?: { platform?: string }
): ParsedFileUriPath | null {
  const input = typeof rawUri === 'string' ? rawUri.trim() : '';
  if (!FILE_URI_PREFIX_RE.test(input)) return null;
  // 仅当末尾 `#` 后不含路径分隔符时视为锚点片段，避免误截断 `file:///.../C#/SKILL.md` 中的字面 `#`
  const lastHash = input.lastIndexOf('#');
  const hasTrailingFragment = lastHash >= 0 && !/[\\/]/.test(input.slice(lastHash + 1));
  let rawBody = hasTrailingFragment ? input.slice(0, lastHash) : input;
  const rawFrag = hasTrailingFragment ? input.slice(lastHash) : '';
  // 若尾部带有查询参数（`?` 后不含路径分隔符），剥离查询串；编码的 `%3F` 保持为路径字符
  const lastQuery = rawBody.lastIndexOf('?');
  if (lastQuery >= 0 && !/[\\/]/.test(rawBody.slice(lastQuery + 1))) {
    rawBody = rawBody.slice(0, lastQuery);
  }
  let decodedBody = decodeUriComponentLenient(rawBody.replace(FILE_URI_PREFIX_RE, ''));
  const fragment = rawFrag ? decodeUriComponentLenient(rawFrag) : '';
  if (/^localhost\//i.test(decodedBody)) {
    decodedBody = decodedBody.slice('localhost'.length);
  }
  const isWin = (options?.platform ?? '').toLowerCase() === 'win32';
  // 兼容 file:///C:/foo、file://C:/foo、file://C%3A/foo，防止把盘符误拼成 UNC \\C:\foo
  if (/^\/?[A-Za-z]:[\\/]/.test(decodedBody)) {
    const winPath = decodedBody.replace(/^\//, '').replace(/\//g, '\\');
    return { path: winPath, fragment, isRemoteUnc: false };
  }
  // 兼容显式 UNC：file://host/share/... 或 file:////host/share/...
  if (decodedBody.startsWith('//') && /^\/\/[^/\\]+\/[^/\\]+/.test(decodedBody)) {
    const uncTail = decodedBody.slice(2);
    return {
      path: isWin ? `\\\\${uncTail.replace(/\//g, '\\')}` : `//${uncTail.replace(/\\/g, '/')}`,
      fragment,
      isRemoteUnc: true
    };
  }
  if (!decodedBody.startsWith('/') && /^[^/\\]+\/[^/\\]+/.test(decodedBody)) {
    return {
      path: isWin ? `\\\\${decodedBody.replace(/\//g, '\\')}` : `//${decodedBody.replace(/\\/g, '/')}`,
      fragment,
      isRemoteUnc: true
    };
  }
  if (decodedBody.startsWith('/')) {
    return { path: decodedBody, fragment, isRemoteUnc: false };
  }
  return null;
}

function decodeUriPathSafe(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

function stripWindowsExtendedPrefix(raw: string): string {
  if (WINDOWS_EXTENDED_UNC_RE.test(raw)) {
    return `\\\\${raw.slice(8)}`;
  }
  if (WINDOWS_EXTENDED_DRIVE_RE.test(raw)) {
    return raw.slice(4);
  }
  return raw;
}

/**
 * 将本地工作区绝对路径或 `file://` URI 规整为跨平台稳定且严格幂等的对比键：
 * - Windows 盘符路径（`C:\...` / `C:/...` / `\\?\C:\...` / `file:///C:/...`）统一为小写正斜杠（根为 `c:/`，非根无尾斜杠）；
 * - Windows UNC 路径（`\\host\share\...` / `\\?\UNC\host\share\...` / `file://host/share/...` / `unc://host/share/...`）统一为小写 `unc://host/share/...`，彻底避免与 POSIX 前导双斜杠冲突；
 * - POSIX 绝对路径（`/home/dev/App/...` / `//Users/Alice/App` / `file:///home/dev/App`）折叠 `.`/`..`/重复斜杠并严格保留大小写；
 * - 非绝对路径或非法 URI（含裸 `?`/`#`、编码斜杠 `%2F`/`%5C`、无 share 的远程 URI）返回空串，避免误碰撞。
 */
export function normalizeWorkspacePathKey(raw: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed || UUID_PROJECT_KEY_RE.test(trimmed)) return '';

  // 0. 规范化后的 UNC 键（严格幂等）
  if (UNC_URI_PREFIX_RE.test(trimmed)) {
    const rest = trimmed.slice(6).replace(/\\/g, '/').replace(/^\/+/, '');
    const parts = rest.split('/');
    return formatNormalizedUnc(parts[0] ?? '', parts.slice(1));
  }

  let pathText = stripWindowsExtendedPrefix(trimmed);
  let fromLocalFileUri = false;
  if (FILE_URI_PREFIX_RE.test(pathText)) {
    try {
      const parsed = new URL(normalizeEncodedDriveFileUri(pathText));
      // 拒绝未编码的 query/hash 以及编码路径分隔符，防止静默截断或跨路径分裂
      if (parsed.search || parsed.hash || ENCODED_SLASH_RE.test(parsed.pathname)) {
        return '';
      }
      const decodedPath = decodeUriPathSafe(parsed.pathname);
      const host = parsed.hostname;
      if (host && host.toLowerCase() !== 'localhost') {
        // 远程主机 URI 仅按 UNC 处理，无合法 share 时直接返回空串，绝不落入 POSIX 分支
        return formatNormalizedUnc(host, decodedPath.replace(/\\/g, '/').split('/'));
      }
      fromLocalFileUri = true;
      pathText = stripWindowsExtendedPrefix(decodedPath.replace(/^\/([A-Za-z]:(?:[\\/]|$))/, '$1'));
    } catch {
      return '';
    }
  }

  // 1. Windows 盘符路径（含 `C:` / `C:\` / `C:/...`）
  if (WINDOWS_DRIVE_PREFIX_RE.test(pathText)) {
    const unified = pathText.replace(/\\/g, '/');
    const drive = unified.slice(0, 2).toLowerCase();
    const rest = unified.slice(2);
    const segments = trimTrailingSegmentSpaces(collapsePathSegments(rest.split('/')));
    return segments.length > 0 ? `${drive}/${segments.join('/')}`.toLowerCase() : `${drive}/`;
  }

  // 2. Windows 反斜杠 UNC 路径（`\\host\share\...`）
  if (!fromLocalFileUri && WINDOWS_UNC_BACKSLASH_RE.test(pathText)) {
    const unified = pathText.replace(/\\/g, '/').replace(/^\/+/, '');
    const parts = unified.split('/');
    return formatNormalizedUnc(parts[0] ?? '', parts.slice(1));
  }

  // 3. POSIX 绝对路径（含前导多斜杠，严格区分大小写且不受 Windows 宿主 path.resolve 盘符污染）
  if (pathText.startsWith('/')) {
    const segments = trimTrailingSegmentSpaces(collapsePathSegments(pathText.split('/')));
    return segments.length > 0 ? `/${segments.join('/')}` : '/';
  }

  return '';
}

/** 跨平台提取路径末段目录名（兼容 Windows 反斜杠、UNC、POSIX 与 file:// URI，且折叠 `.`/`..`）。 */
export function extractPathBasename(raw: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return '';
  if (UNC_URI_PREFIX_RE.test(trimmed)) {
    const normUnc = normalizeWorkspacePathKey(trimmed);
    if (!normUnc) return '';
    const idx = normUnc.lastIndexOf('/');
    return idx >= 0 ? normUnc.slice(idx + 1) : '';
  }
  let text = stripWindowsExtendedPrefix(trimmed);
  if (FILE_URI_PREFIX_RE.test(text)) {
    try {
      const parsed = new URL(normalizeEncodedDriveFileUri(text));
      if (parsed.search || parsed.hash || ENCODED_SLASH_RE.test(parsed.pathname)) return '';
      const decoded = decodeUriPathSafe(parsed.pathname);
      if (parsed.hostname && parsed.hostname.toLowerCase() !== 'localhost') {
        const normUnc = formatNormalizedUnc(parsed.hostname, decoded.replace(/\\/g, '/').split('/'));
        if (!normUnc) return '';
        const idx = normUnc.lastIndexOf('/');
        return idx >= 0 ? normUnc.slice(idx + 1) : '';
      }
      text = stripWindowsExtendedPrefix(decoded.replace(/^\/([A-Za-z]:(?:[\\/]|$))/, '$1'));
    } catch {
      return '';
    }
  }
  if (WINDOWS_DRIVE_PREFIX_RE.test(text)) {
    const segs = collapsePathSegments(text.replace(/\\/g, '/').slice(2).split('/'));
    return segs.at(-1) ?? '';
  }
  if (WINDOWS_UNC_BACKSLASH_RE.test(text)) {
    const parts = text.replace(/\\/g, '/').replace(/^\/+/, '').split('/');
    const host = parts[0] ?? '';
    const nonEmpty = parts.slice(1).filter((s) => s.length > 0);
    const share = nonEmpty[0] ?? '';
    if (!host || host === '.' || host === '..' || !share || share === '.' || share === '..') return '';
    const tail: string[] = [];
    for (const seg of nonEmpty.slice(1)) {
      if (seg === '.') continue;
      if (seg === '..') {
        if (tail.length === 0) return '';
        tail.pop();
        continue;
      }
      tail.push(seg);
    }
    return tail.at(-1) ?? share;
  }
  const unified = text.replace(/\\/g, '/');
  if (unified.startsWith('/')) {
    const segs = collapsePathSegments(unified.split('/'));
    return segs.at(-1) ?? '';
  }
  const segs = collapsePathSegments(unified.split('/'));
  return segs.at(-1) ?? '';
}

/** 兼容旧版落盘的 `//server/share/...` 历史 UNC 键：仅作只读查询回退。 */
function deriveLegacyUncAliasKey(rawKey: string): string {
  if (!/^\/\/[^/\s]+\/[^/\s]+/.test(rawKey)) return '';
  return normalizeWorkspacePathKey(`\\\\${rawKey.slice(2).replace(/\//g, '\\')}`);
}

/** 在前端 `projectAliases` 表中查找路径键对应的规范化官方项目 UUID（严格沿用服务端路径归一化口径）。 */
export function resolveCanonicalAliasFromMap(rawKey: string, aliases?: Record<string, string>): string {
  const trimmed = typeof rawKey === 'string' ? rawKey.trim() : '';
  if (!trimmed) return '';
  if (UUID_PROJECT_KEY_RE.test(trimmed)) return trimmed.toLowerCase();
  if (!aliases) return trimmed;
  if (Object.hasOwn(aliases, trimmed) && typeof aliases[trimmed] === 'string' && aliases[trimmed].trim()) {
    return normalizeUuidProjectKey(aliases[trimmed]);
  }
  const norm = normalizeWorkspacePathKey(trimmed);
  const legacyUnc = deriveLegacyUncAliasKey(trimmed);
  if (!norm && !legacyUnc) return trimmed;
  if (norm && Object.hasOwn(aliases, norm) && typeof aliases[norm] === 'string' && aliases[norm].trim()) {
    return normalizeUuidProjectKey(aliases[norm]);
  }
  if (legacyUnc && Object.hasOwn(aliases, legacyUnc) && typeof aliases[legacyUnc] === 'string' && aliases[legacyUnc].trim()) {
    return normalizeUuidProjectKey(aliases[legacyUnc]);
  }
  for (const [aliasKey, targetKey] of Object.entries(aliases)) {
    if (typeof targetKey !== 'string' || !targetKey.trim() || UUID_PROJECT_KEY_RE.test(aliasKey.trim())) continue;
    const aliasNorm = normalizeWorkspacePathKey(aliasKey);
    if ((norm && aliasNorm === norm) || (legacyUnc && aliasNorm.startsWith('unc://') && aliasNorm === legacyUnc)) {
      return normalizeUuidProjectKey(targetKey);
    }
  }
  return trimmed;
}

const INTERNAL_AUTOMATION_PATH_RE =
  /(?:^|\/)(?:\.gemini\/antigravity(?:-cli)?|antigravity)\/(?:automations?|internal[-_]?automations?)(?:\/|$)/i;
const INTERNAL_AUTOMATION_ID_RE =
  /^(?:__internal[_-]?automation__|internal[:-_]automation|desktop[-_]?automation[-_]?internal|antigravity[-_]?internal[-_]?automation)$/i;

/**
 * 识别 Antigravity 桌面端内部自动化任务（Automations）使用的系统级工作区路径或保留项目标识。
 * 严格限定于 `.gemini/antigravity/automations` 等宿主内部目录，不误伤用户自己的 `*automation*` 业务仓库。
 */
export function isInternalAutomationWorkspacePath(rawPath: string): boolean {
  const trimmed = typeof rawPath === 'string' ? rawPath.trim() : '';
  if (!trimmed) return false;
  const unified = trimmed.replace(/\\/g, '/').replace(/^file:\/\//i, '');
  return INTERNAL_AUTOMATION_PATH_RE.test(unified);
}

export function isInternalAutomationProject(info: {
  projectId?: string;
  projectLabel?: string;
  workspacePaths?: readonly string[];
}): boolean {
  const pid = typeof info.projectId === 'string' ? info.projectId.trim() : '';
  if (pid && (INTERNAL_AUTOMATION_ID_RE.test(pid) || isInternalAutomationWorkspacePath(pid))) {
    return true;
  }
  const label = typeof info.projectLabel === 'string' ? info.projectLabel.trim() : '';
  if (label && INTERNAL_AUTOMATION_ID_RE.test(label)) {
    return true;
  }
  const paths = Array.isArray(info.workspacePaths) ? info.workspacePaths.filter((p) => typeof p === 'string' && p.trim()) : [];
  if (paths.length > 0 && paths.every((p) => isInternalAutomationWorkspacePath(p))) {
    return true;
  }
  return false;
}
