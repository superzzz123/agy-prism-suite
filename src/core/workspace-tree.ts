// 工作区只读浏览与限量预览：所有入口共用路径牢笼，文件正文离开本机前强制脱敏。
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, statSync, type Stats } from 'node:fs';
import { extname, isAbsolute, relative, resolve, sep, win32 } from 'node:path';
import { isSensitiveFilePath, redactSecrets } from '../shared/security-utils.js';
import type { WorkspaceFilePreviewResult, WorkspaceTreeEntry, WorkspaceTreeResult } from '../shared/types.js';

const SKIPPED_NAMES = new Set(['.git', 'node_modules', '__pycache__', '.ds_store', '.ssh', '.aws', '.gnupg', '.kube', '.docker']);
const BLOCKED_ROOT_SEGMENTS = new Set(['.git', '.ssh', '.aws', '.gnupg', '.kube', '.docker']);
const MAX_PREVIEW_BYTES = 512 * 1024;
const LANGUAGES: Record<string, string> = {
  '.ts': 'typescript', '.tsx': 'tsx', '.js': 'javascript', '.mjs': 'javascript', '.json': 'json',
  '.md': 'markdown', '.css': 'css', '.html': 'html', '.py': 'python', '.java': 'java', '.go': 'go',
  '.rs': 'rust', '.sh': 'shell', '.yaml': 'yaml', '.yml': 'yaml', '.sql': 'sql'
};

/** 路径策略拒绝与普通读取错误分离，供界面显示锁定状态。@author wangrong */
class BlockedPathError extends Error {}

function boundedInteger(value: number | undefined, fallback: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value!))) : fallback;
}

function insideRoot(root: string, target: string): boolean {
  const cmpRoot = process.platform === 'win32' ? root.toLowerCase() : root;
  const cmpTarget = process.platform === 'win32' ? target.toLowerCase() : target;
  return cmpTarget === cmpRoot || cmpTarget.startsWith(cmpRoot.endsWith(sep) ? cmpRoot : `${cmpRoot}${sep}`);
}

function resolveWorkspacePath(rootDir: string, relPath: string): { root: string; target: string; relPath: string } {
  if (!rootDir.trim() || rootDir.includes('\0') || !isAbsolute(rootDir)) {
    throw new BlockedPathError('工作区根目录必须是非空绝对路径');
  }
  const root = realpathSync(rootDir);
  if (!statSync(root).isDirectory()) {
    throw new BlockedPathError('工作区根路径不是目录');
  }
  if (root.split(/[\\/]/).some((seg) => BLOCKED_ROOT_SEGMENTS.has(seg.toLowerCase()))) {
    throw new BlockedPathError('不允许将系统凭据目录或 .git 目录作为工作区根目录');
  }
  // 同时检查两种分隔符，避免跨平台传入路径时绕过父目录限制。
  const parts = relPath.split(/[\\/]/);
  if (relPath.includes('\0') || isAbsolute(relPath) || win32.isAbsolute(relPath) || parts.includes('..')) {
    throw new BlockedPathError('路径必须位于工作区内，不能包含父目录或绝对路径');
  }
  let target = root;
  for (const part of parts.filter((p) => p && p !== '.')) {
    if (SKIPPED_NAMES.has(part.toLowerCase())) {
      throw new BlockedPathError('不允许访问受限或系统凭据目录');
    }
    target = resolve(target, part);
    // 不只检查末级；链接目录下的普通文件同样不能绕过牢笼与敏感路径策略。
    if (!insideRoot(root, target) || lstatSync(target).isSymbolicLink()) {
      throw new BlockedPathError('不允许访问符号链接或工作区外的路径');
    }
  }
  const realTarget = realpathSync(target);
  if (!insideRoot(root, realTarget)) {
    throw new BlockedPathError('目标路径超出工作区');
  }
  const realRel = relative(root, realTarget).split(sep).join('/');
  if (realRel.split('/').some((seg) => seg && SKIPPED_NAMES.has(seg.toLowerCase()))) {
    throw new BlockedPathError('不允许访问受限或系统凭据目录');
  }
  return { root, target: realTarget, relPath: realRel };
}

/** 外部打开复用预览的完整路径策略，不允许通过打开动作绕过敏感文件限制。 */
export function resolveSafeWorkspaceFile(rootDir: string, relPath: string):
  | { ok: true; rootDir: string; relPath: string; filePath: string }
  | { ok: false; rootDir: string; relPath: string; blocked: boolean; error: string } {
  try {
    const path = resolveWorkspacePath(rootDir, relPath);
    const sensitive = isSensitiveFilePath(path.target);
    if (sensitive.sensitive) throw new BlockedPathError(`禁止打开敏感文件：${sensitive.reason}`);
    const stat = lstatSync(path.target);
    if (stat.isSymbolicLink() || !stat.isFile()) throw new BlockedPathError('只能打开普通文件，不能打开目录或符号链接');
    return { ok: true, rootDir: path.root, relPath: path.relPath, filePath: path.target };
  } catch (err) {
    return { ok: false, rootDir, relPath, blocked: err instanceof BlockedPathError, error: err instanceof Error ? err.message : String(err) };
  }
}

/** 仅列出当前目录一层，先筛选排序再截断，以保证计数与顺序一致。 */
export function listWorkspaceTree(
  rootDir: string,
  relDir = '',
  options?: { filter?: string; maxEntries?: number }
): WorkspaceTreeResult {
  const result: WorkspaceTreeResult = { ok: false, rootDir, relDir, entries: [], truncated: false, totalMatched: 0 };
  try {
    const path = resolveWorkspacePath(rootDir, relDir);
    result.rootDir = path.root;
    result.relDir = path.relPath;
    if (!statSync(path.target).isDirectory()) {
      throw new Error('目标路径不是目录');
    }
    const filter = (options?.filter ?? '').toLowerCase();
    const entries: WorkspaceTreeEntry[] = [];
    for (const name of readdirSync(path.target)) {
      if (SKIPPED_NAMES.has(name.toLowerCase()) || !name.toLowerCase().includes(filter)) continue;
      const fullPath = resolve(path.target, name);
      try {
        // 与 resolveWorkspacePath 保持一致：跳过所有符号链接，避免展示点击必报错的条目或经链接探测敏感目标。
        const lstat = lstatSync(fullPath);
        if (lstat.isSymbolicLink() || (!lstat.isDirectory() && !lstat.isFile())) continue;
        const realChild = realpathSync(fullPath);
        if (!insideRoot(path.root, realChild)) continue;
        entries.push({
          name,
          relPath: relative(path.root, fullPath).split(sep).join('/'),
          kind: lstat.isDirectory() ? 'dir' : 'file',
          size: lstat.size,
          mtimeMs: lstat.mtimeMs,
          sensitive: isSensitiveFilePath(fullPath).sensitive || isSensitiveFilePath(realChild).sensitive,
          extension: lstat.isDirectory() ? '' : extname(name).toLowerCase()
        });
      } catch {
        // 目录并发变动、损坏链接或单个子项无权限时，不中断其余条目的浏览。
      }
    }
    entries.sort((a, b) => Number(b.kind === 'dir') - Number(a.kind === 'dir')
      || a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.name.localeCompare(b.name));
    const limit = boundedInteger(options?.maxEntries, 120, 10, 300);
    return { ...result, ok: true, entries: entries.slice(0, limit), totalMatched: entries.length, truncated: entries.length > limit };
  } catch (err) {
    return { ...result, error: err instanceof Error ? err.message : String(err) };
  }
}

/** 限制实际读取量，文件在检查后变大也不会触发无界读取。 */
function readPreviewBytes(target: string, expected: Stats): { bytes?: Buffer; binary?: boolean } {
  const fd = openSync(target, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const current = fstatSync(fd);
    if (!current.isFile() || current.dev !== expected.dev || current.ino !== expected.ino || realpathSync(target) !== target) {
      throw new BlockedPathError('文件在读取前发生变化，请刷新后重试');
    }
    if (current.size > MAX_PREVIEW_BYTES) throw new Error('文件超过 512 KB 预览上限');
    const buffer = Buffer.alloc(Math.min(MAX_PREVIEW_BYTES, current.size) + 1);
    let length = readSync(fd, buffer, 0, Math.min(4096, buffer.length), 0);
    if (buffer.subarray(0, length).includes(0)) return { binary: true };
    while (length < buffer.length) {
      const read = readSync(fd, buffer, length, buffer.length - length, length);
      if (read === 0) break;
      length += read;
    }
    if (length > MAX_PREVIEW_BYTES) throw new Error('文件超过 512 KB 预览上限');
    return { bytes: buffer.subarray(0, length) };
  } finally {
    closeSync(fd);
  }
}

const COMMENT_LINE_RE = /^\s*(?:\/\/|#|\/\*|\*)/;
const BEARER_LINE_END_RE = /\b(?:Bearer|Basic)\s*["']?$/i;
const KV_LINE_END_RE = /["']?(?:password|passwd|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|private[_-]?key|client[_-]?secret|webhook[_-]?url)["']?\s*[:=]\s*["']?$/i;
const CONTINUATION_BEARER_VALUE_RE = /^(\s*["']?)([A-Za-z0-9._~+/=-]{12,})(["']?[,;]?\s*)$/;
const CONTINUATION_KV_VALUE_RE = /^(\s*["']?)([^\s"',;:=()[\]{}]{6,})(["']?[,;]?\s*)$/;
const PEM_BEGIN_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/;
const PEM_END_RE = /-----END [A-Z0-9 ]*PRIVATE KEY-----/;

function redactPreviewLines(lines: string[]): string[] {
  let pendingKind: 'bearer' | 'kv' | null = null;
  let inPemBlock = false;
  return lines.map((line) => {
    const trimmed = line.trim();
    if (PEM_BEGIN_RE.test(line)) {
      if (!PEM_END_RE.test(line)) inPemBlock = true;
      pendingKind = null;
      return line.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----.*/g, '[REDACTED_PRIVATE_KEY]');
    }
    if (inPemBlock) {
      if (PEM_END_RE.test(line)) inPemBlock = false;
      pendingKind = null;
      return '[REDACTED_PRIVATE_KEY]';
    }
    let content = redactSecrets(line);
    if (trimmed) {
      // 按行保留原行号；仅当续行本身是纯单值凭据（非注释、非代码语句、非相邻配置键）时才脱敏，避免误伤普通代码。
      if (pendingKind === 'bearer' && !COMMENT_LINE_RE.test(line) && CONTINUATION_BEARER_VALUE_RE.test(line)) {
        content = line.replace(CONTINUATION_BEARER_VALUE_RE, '$1[REDACTED]$3');
        pendingKind = null;
      } else if (pendingKind === 'kv' && !COMMENT_LINE_RE.test(line) && CONTINUATION_KV_VALUE_RE.test(line)) {
        content = line.replace(CONTINUATION_KV_VALUE_RE, '$1[REDACTED]$3');
        pendingKind = null;
      } else {
        pendingKind = null;
      }
      if (!COMMENT_LINE_RE.test(line)) {
        if (BEARER_LINE_END_RE.test(trimmed)) {
          pendingKind = 'bearer';
        } else if (KV_LINE_END_RE.test(trimmed)) {
          pendingKind = 'kv';
        }
      }
    }
    return content;
  });
}

/** 敏感文件在打开前拦截；只返回带行号范围的脱敏文本。 */
export function readWorkspaceFilePreview(
  rootDir: string,
  relPath: string,
  options?: { startLine?: number; maxLines?: number }
): WorkspaceFilePreviewResult {
  const startLine = boundedInteger(options?.startLine, 1, 1, Number.MAX_SAFE_INTEGER);
  const result: WorkspaceFilePreviewResult = {
    ok: false, rootDir, relPath, language: 'text', startLine, endLine: startLine - 1,
    totalLines: 0, truncated: false, redacted: false, content: ''
  };
  try {
    const path = resolveWorkspacePath(rootDir, relPath);
    result.rootDir = path.root;
    result.relPath = path.relPath;
    const sensitive = isSensitiveFilePath(path.target);
    if (sensitive.sensitive) throw new BlockedPathError(`禁止预览敏感文件：${sensitive.reason}`);
    const stat = lstatSync(path.target);
    if (stat.isSymbolicLink() || !stat.isFile()) throw new BlockedPathError('只能预览普通文件，不能读取目录或符号链接');
    if (stat.size > MAX_PREVIEW_BYTES) throw new Error('文件超过 512 KB 预览上限');
    const read = readPreviewBytes(path.target, stat);
    if (read.binary) return { ...result, binary: true, error: '不支持预览二进制文件' };
    const lines = read.bytes!.toString('utf8').split(/\r\n|\n|\r/);
    if (lines.at(-1) === '') lines.pop();
    const maxLines = boundedInteger(options?.maxLines, 200, 10, 400);
    const slice = lines.slice(startLine - 1, startLine - 1 + maxLines);
    const rawSlice = slice.join('\n');
    const content = redactPreviewLines(lines).slice(startLine - 1, startLine - 1 + maxLines).join('\n');
    return {
      ...result, ok: true, language: LANGUAGES[extname(path.target).toLowerCase()] ?? 'text',
      endLine: startLine - 1 + slice.length, totalLines: lines.length,
      truncated: startLine > 1 || startLine - 1 + slice.length < lines.length,
      redacted: content !== rawSlice, content
    };
  } catch (err) {
    return { ...result, blocked: err instanceof BlockedPathError, error: err instanceof Error ? err.message : String(err) };
  }
}
