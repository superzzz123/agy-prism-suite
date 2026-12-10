// 文件快览复用工作区路径牢笼，完整脱敏后才分页或生成其他展示格式。
import { execFile } from 'node:child_process';
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync, type Stats } from 'node:fs';
import { basename, dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { isSensitiveFilePath, redactSecrets } from '../shared/security-utils.js';
import type { FileQuickLookMode, FileQuickLookPayload, FileQuickLookSymbol } from '../shared/types.js';
import { diffWorktreeFileAgainstMain, resolveCorrespondingMainFile, resolveGitWorktreeInfo } from './git-worktree.js';
import { resolveSafeWorkspaceFile } from './workspace-tree.js';

const execFileAsync = promisify(execFile);
const MAX_IMAGE_BYTES = 1_048_576;
const MAX_TEXT_BYTES = 2 * 1024 * 1024;
const IMAGE_MIMES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const LANGUAGES: Record<string, string> = {
  '.ts': 'typescript', '.tsx': 'tsx', '.js': 'javascript', '.jsx': 'jsx', '.mjs': 'javascript', '.cjs': 'javascript',
  '.java': 'java', '.py': 'python', '.go': 'go', '.rs': 'rust', '.md': 'markdown', '.markdown': 'markdown',
  '.json': 'json', '.csv': 'csv', '.tsv': 'tsv', '.svg': 'xml', '.html': 'html', '.css': 'css', '.yaml': 'yaml', '.yml': 'yaml'
};

function boundedInteger(value: number | undefined, fallback: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value!))) : fallback;
}

function splitLines(content: string): string[] {
  const lines = content.split(/\r\n|\n|\r/);
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

const COMMENT_LINE_RE = /^\s*(?:\/\/|#|\/\*|\*)/;
const BEARER_END_RE = /\b(?:Bearer|Basic)\s*["']?$/i;
const KV_END_RE = /["']?(?:password|passwd|secret|api[_-]?key|api[_-]?secret|access[_-]?token|refresh[_-]?token|auth[_-]?token|session[_-]?token|token|private[_-]?key|client[_-]?secret|webhook[_-]?url)["']?\s*[:=]\s*["']?$/i;
const BEARER_VALUE_RE = /^(\s*["']?)([A-Za-z0-9._~+/=-]{12,})(["']?[,;]?\s*)$/;
const KV_VALUE_RE = /^(\s*["']?)([^\s"',;:=()[\]{}]{6,})(["']?[,;]?\s*)$/;
const PEM_BEGIN_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/;
const PEM_END_RE = /-----END [A-Z0-9 ]*PRIVATE KEY-----/;

function redactOnce(text: string): string {
  // 共享脱敏器会再次匹配已有占位符；暂存占位符，确保多次格式转换保持幂等。
  const placeholders: string[] = [];
  const protectedText = text.replace(/\[REDACTED(?:_[A-Z]+)*\]/g, (value) => {
    placeholders.push(value);
    return `\0${placeholders.length - 1}\0`;
  });
  return redactSecrets(protectedText).replace(/\0(\d+)\0/g, (_, index: string) => placeholders[Number(index)]);
}

function lineRedactor(): (line: string) => string {
  let pem = false;
  let pending: 'bearer' | 'kv' | null = null;
  return (line) => {
    if (PEM_BEGIN_RE.test(line)) {
      pem = !PEM_END_RE.test(line);
      pending = null;
      return line.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----.*/, '[REDACTED_PRIVATE_KEY]');
    }
    if (pem) {
      if (PEM_END_RE.test(line)) pem = false;
      pending = null;
      return '[REDACTED_PRIVATE_KEY]';
    }
    let value = redactOnce(line);
    if (line.trim()) {
      if (!COMMENT_LINE_RE.test(line)) {
        if (pending === 'bearer' && BEARER_VALUE_RE.test(line)) value = line.replace(BEARER_VALUE_RE, '$1[REDACTED]$3');
        else if (pending === 'kv' && KV_VALUE_RE.test(line)) value = line.replace(KV_VALUE_RE, '$1[REDACTED]$3');
      }
      pending = null;
      if (!COMMENT_LINE_RE.test(line)) {
        if (BEARER_END_RE.test(line.trim())) pending = 'bearer';
        else if (KV_END_RE.test(line.trim())) pending = 'kv';
      }
    }
    return value;
  };
}

function redactText(content: string): string {
  // 保留换行和行数，使脱敏前后的行区间可精确对应。
  const redactLine = lineRedactor();
  return content.split(/(\r\n|\n|\r)/).map((part, index) => index % 2 === 0 ? redactLine(part) : part).join('');
}

function jsonSymbols(content: string): FileQuickLookSymbol[] {
  const symbols: FileQuickLookSymbol[] = [];
  let depth = 0;
  let line = 1;
  for (let index = 0; index < content.length && symbols.length < 300; index += 1) {
    const ch = content[index];
    if (ch === '\n' || (ch === '\r' && content[index + 1] !== '\n')) line += 1;
    if (ch === '{' || ch === '[') depth += 1;
    else if (ch === '}' || ch === ']') depth -= 1;
    else if (ch === '"') {
      const start = index;
      const startLine = line;
      index += 1;
      while (index < content.length && content[index] !== '"') {
        if (content[index] === '\\') index += 1;
        if (content[index] === '\n') line += 1;
        index += 1;
      }
      if (depth === 1) {
        let look = index + 1;
        while (look < content.length && (content[look] === ' ' || content[look] === '\t' || content[look] === '\n' || content[look] === '\r')) look += 1;
        if (content[look] === ':') {
          try { symbols.push({ name: JSON.parse(content.slice(start, index + 1)), kind: 'const', line: startLine, depth: 0 }); }
          catch { /* 非法字符串不进入结构大纲。 */ }
        }
      }
    }
  }
  return symbols;
}

/** 无需语言运行时的轻量大纲，保留原文行号并限制最多三百项。 */
export function extractQuickLookSymbols(content: string, language: string): FileQuickLookSymbol[] {
  if (language === 'json') return jsonSymbols(content);
  const symbols: FileQuickLookSymbol[] = [];
  let fence = '';
  let fenceLength = 0;
  let classIndent: number | null = null;
  const lines = splitLines(content);
  for (let index = 0; index < lines.length && symbols.length < 300; index += 1) {
    const line = lines[index];
    let match: RegExpExecArray | null = null;
    let kind: FileQuickLookSymbol['kind'] = 'function';
    let name = '';
    let depth: number | undefined;
    if (language === 'markdown') {
      const marker = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (marker) {
        if (!fence) { fence = marker[1][0]; fenceLength = marker[1].length; }
        else if (marker[1][0] === fence && marker[1].length >= fenceLength && !marker[2].trim()) fence = '';
        continue;
      }
      if (fence) continue;
      match = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
      if (match) { kind = 'heading'; name = match[2]; depth = match[1].length; }
    } else if (['typescript', 'tsx', 'javascript', 'jsx'].includes(language)) {
      match = /^\s*(?:(?:export|default|declare|abstract|async)\s+)*(class|interface|type|function\*?|const|let|var)\s+([\w$]+)/.exec(line);
      if (match) {
        name = match[2];
        kind = match[1].startsWith('function') ? 'function' : ['const', 'let', 'var'].includes(match[1]) ? 'const' : match[1] as FileQuickLookSymbol['kind'];
        if (kind === 'const' && /=>/.test(line)) kind = 'function';
      }
    } else if (language === 'java') {
      match = /^\s*(?:(?:public|protected|private|static|final|abstract|sealed|non-sealed)\s+)*(class|interface|enum|record)\s+(\w+)/.exec(line);
      if (match) { name = match[2]; kind = match[1] === 'interface' ? 'interface' : 'class'; }
      else {
        match = /^\s*(?:(?:public|protected|private|static|final|abstract|synchronized|native|default)\s+)*(?:[\w<>?,.\[\]]+\s+)+(\w+)\s*\([^;]*\)\s*(?:throws\s+[\w., ]+)?\s*(?:\{|;|$)/.exec(line);
        if (match && !/^\s*(?:return|throw|new)\b/.test(line)) { name = match[1]; kind = 'method'; }
      }
    } else if (language === 'python') {
      match = /^(\s*)(?:async\s+)?(def|class)\s+(\w+)/.exec(line);
      if (match) {
        const indent = match[1].length;
        if (match[2] === 'class') {
          classIndent = indent;
          name = match[3];
          kind = 'class';
        } else {
          if (classIndent !== null && indent <= classIndent) classIndent = null;
          name = match[3];
          kind = classIndent !== null && indent > classIndent ? 'method' : 'function';
        }
      }
    } else if (language === 'go') {
      match = /^\s*func\s+(\([^)]*\)\s*)?(\w+)\s*(?:\[.*\])?\s*\(/.exec(line);
      if (match) { name = match[2]; kind = match[1] ? 'method' : 'function'; }
      else {
        match = /^\s*type\s+(\w+)\s+(struct|interface)\b/.exec(line);
        if (match) { name = match[1]; kind = match[2] === 'interface' ? 'interface' : 'type'; }
      }
    } else if (language === 'rust') {
      match = /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:(?:async|unsafe|const)\s+)*(fn|struct|enum|trait|type|const|static)\s+(\w+)/.exec(line);
      if (match) { name = match[2]; kind = match[1] === 'fn' ? 'function' : match[1] === 'trait' ? 'interface' : ['const', 'static'].includes(match[1]) ? 'const' : 'type'; }
    }
    if (name) symbols.push({ name, kind, line: index + 1, ...(depth === undefined ? {} : { depth }) });
  }
  return symbols;
}

function csvDelimiter(content: string): string {
  let quoted = false;
  let tabs = 0;
  let commas = 0;
  for (let index = 0; index < content.length; index += 1) {
    const ch = content[index];
    if (ch === '"') {
      if (quoted && content[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted) {
      if (ch === '\r' || ch === '\n') break;
      if (ch === '\t') tabs += 1;
      if (ch === ',') commas += 1;
    }
  }
  return tabs > commas ? '\t' : ',';
}

function parseDelimited(content: string, delimiter: string, maxRows?: number): { headers: string[]; rows: string[][]; truncated: boolean; totalRows: number } {
  const limit = boundedInteger(maxRows, 100, 0, 500);
  const rows: string[][] = [];
  let headers: string[] | undefined;
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let started = false;
  let totalRows = 0;
  const finish = (): void => {
    row.push(field);
    if (!headers) headers = row;
    else { totalRows += 1; if (rows.length < limit) rows.push(row); }
    row = [];
    field = '';
    started = false;
  };
  const input = content.replace(/^\uFEFF/, '');
  for (let index = 0; index < input.length; index += 1) {
    const ch = input[index];
    if (quoted) {
      if (ch === '"') {
        if (input[index + 1] === '"') { field += '"'; index += 1; }
        else quoted = false;
      } else field += ch;
    } else if (ch === '"' && !field) { quoted = true; started = true; }
    else if (ch === delimiter) { row.push(field); field = ''; started = true; }
    else if (ch === '\r' || ch === '\n') {
      finish();
      if (ch === '\r' && input[index + 1] === '\n') index += 1;
    } else { field += ch; started = true; }
  }
  if (started || field || row.length) finish();
  return { headers: headers ?? [], rows, totalRows, truncated: totalRows > rows.length };
}

/** 状态机保留字段内换行与转义引号；只有保留行受限，总行数始终完整统计。 */
export function parseCsvPreview(content: string, maxRows?: number): { headers: string[]; rows: string[][]; truncated: boolean; totalRows: number } {
  return parseDelimited(content, csvDelimiter(content), maxRows);
}

type SafeFile = Extract<ReturnType<typeof resolveSafeWorkspaceFile>, { ok: true }>;

function verifyOpenedFile(safe: SafeFile, fd: number, expected: Stats): Stats {
  const stat = fstatSync(fd);
  const checked = resolveSafeWorkspaceFile(safe.rootDir, safe.relPath);
  if (!stat.isFile() || stat.dev !== expected.dev || stat.ino !== expected.ino || realpathSync(safe.filePath) !== safe.filePath
    || !checked.ok || checked.filePath !== safe.filePath || checked.rootDir !== safe.rootDir) throw new Error('文件路径在读取期间发生变化，请刷新重试');
  const pathStat = lstatSync(safe.filePath);
  if (pathStat.dev !== stat.dev || pathStat.ino !== stat.ino || pathStat.isSymbolicLink()) throw new Error('文件在读取期间被替换，请刷新重试');
  return stat;
}

function readBytes(safe: SafeFile, limit: number): { bytes: Buffer; stat: Stats } {
  const expected = lstatSync(safe.filePath);
  const fd = openSync(safe.filePath, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const stat = verifyOpenedFile(safe, fd, expected);
    if (stat.size > limit) throw new Error(limit === MAX_IMAGE_BYTES ? '图片超过 1 MB 预览上限' : '文本超过 2 MB 预览上限');
    const buffer = Buffer.alloc(Math.min(limit, stat.size) + 1);
    let length = 0;
    while (length < buffer.length) {
      const size = readSync(fd, buffer, length, buffer.length - length, length);
      if (size === 0) break;
      length += size;
    }
    if (length > limit) throw new Error('文件在读取时超过预览大小上限');
    const after = verifyOpenedFile(safe, fd, expected);
    if (after.size !== stat.size || after.mtimeMs !== stat.mtimeMs || after.ctimeMs !== stat.ctimeMs) throw new Error('文件在读取期间发生变化，请刷新重试');
    return { bytes: buffer.subarray(0, length), stat };
  } finally { closeSync(fd); }
}

function validImage(bytes: Buffer, extension: string): boolean {
  if (extension === '.png') return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (extension === '.jpg' || extension === '.jpeg') return bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (extension === '.gif') return ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii'));
  if (extension === '.webp') return bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
  return extension === '.svg' && !bytes.includes(0) && /<svg\b/i.test(bytes.toString('utf8'));
}

function sanitizeSvg(content: string): string {
  return redactText(content)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<script\b[^>]*\/\s*>/gi, '')
    .replace(/<script\b[\s\S]*$/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi, '')
    .replace(/\s+on[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(?:xlink:)?href\s*=\s*(?:"(?!#)[^"]*"|'(?!#)[^']*'|(?!["'#])[^\s>]+)/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?(?:\]>|>)/gi, '');
}

function redactDiff(raw: string): string {
  const oldLine = lineRedactor();
  const newLine = lineRedactor();
  let inHunk = false;
  return raw.split('\n').map((line) => {
    if (line.startsWith('diff ')) inHunk = false;
    if (line.startsWith('@@')) { inHunk = true; return redactOnce(line); }
    if (!inHunk) return redactOnce(line);
    if (line.startsWith('+')) return `+${newLine(line.slice(1))}`;
    if (line.startsWith('-')) return `-${oldLine(line.slice(1))}`;
    if (line.startsWith(' ')) {
      const oldValue = oldLine(line.slice(1));
      const newValue = newLine(line.slice(1));
      return ` ${oldValue !== line.slice(1) ? oldValue : newValue}`;
    }
    return redactOnce(line);
  }).join('\n');
}

const GIT_EXEC_ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };

async function execGitRead(cwd: string, args: string[]): Promise<string> {
  const result = await execFileAsync('git', ['--no-optional-locks', ...args],
    { cwd, timeout: 3000, windowsHide: true, maxBuffer: 2 * 1024 * 1024, env: GIT_EXEC_ENV });
  return result.stdout;
}

function summarizeDiff(rawDiff: string): { addedLines: number; removedLines: number; unifiedDiff: string; redacted: boolean } {
  const unifiedDiff = redactDiff(rawDiff);
  // 只统计块正文，内容恰好以三个加减号开头时也不能误判为文件头。
  let inHunk = false;
  let addedLines = 0;
  let removedLines = 0;
  for (const line of rawDiff.split('\n')) {
    if (line.startsWith('diff ')) inHunk = false;
    if (line.startsWith('@@')) inHunk = true;
    else if (inHunk && line.startsWith('+')) addedLines += 1;
    else if (inHunk && line.startsWith('-')) removedLines += 1;
  }
  return { addedLines, removedLines, unifiedDiff, redacted: unifiedDiff !== rawDiff };
}

async function getDiff(safe: SafeFile): Promise<{ diff: NonNullable<FileQuickLookPayload['gitDiff']>; redacted: boolean }> {
  const unavailable = { available: false, changed: false, addedLines: 0, removedLines: 0, unifiedDiff: '' };
  try {
    const current = resolveSafeWorkspaceFile(safe.rootDir, safe.relPath);
    if (!current.ok || current.filePath !== safe.filePath) return { diff: unavailable, redacted: false };
    // 以目标文件所在目录向上定位真实仓库根，兼容被外层 .gitignore 忽略的嵌套 Git 仓库或 worktree。
    const topRaw = (await execGitRead(dirname(safe.filePath), ['rev-parse', '--show-toplevel'])).trim();
    if (!topRaw) return { diff: unavailable, redacted: false };
    const repoRoot = realpathSync(topRaw);
    const repoRelPath = relative(repoRoot, safe.filePath).split(sep).join('/');
    if (!repoRelPath || repoRelPath === '..' || repoRelPath.startsWith('../') || isAbsolute(repoRelPath)) {
      return { diff: unavailable, redacted: false };
    }
    let workingRaw = '';
    try {
      workingRaw = await execGitRead(repoRoot, ['diff', 'HEAD', '--no-color', '--', repoRelPath]);
    } catch {
      // 无 HEAD（首次提交前）时回退对比暂存区与工作区。
      workingRaw = await execGitRead(repoRoot, ['diff', '--cached', '--no-color', '--', repoRelPath]).catch(() => '');
      if (!workingRaw.trim()) workingRaw = await execGitRead(repoRoot, ['diff', '--no-color', '--', repoRelPath]).catch(() => '');
    }
    if (workingRaw.trim().length > 0) {
      const parsed = summarizeDiff(workingRaw);
      return {
        diff: { available: true, changed: true, addedLines: parsed.addedLines, removedLines: parsed.removedLines, unifiedDiff: parsed.unifiedDiff, source: 'working' },
        redacted: parsed.redacted,
      };
    }
    // 工作区与暂存区相对 HEAD 无未提交变更时，自动回退展示该文件最近一次提交的差异。
    const commitOut = await execGitRead(repoRoot, ['log', '-n', '1', '--format=%h', '-p', '-m', '--first-parent', '--no-color', '--', repoRelPath]).catch(() => '');
    if (commitOut.trim().length > 0) {
      const firstNewline = commitOut.indexOf('\n');
      const commitHash = (firstNewline >= 0 ? commitOut.slice(0, firstNewline) : commitOut).trim();
      const rawCommitDiff = firstNewline >= 0 ? commitOut.slice(firstNewline + 1).replace(/^\r?\n+/, '') : '';
      if (/^[0-9a-f]{4,40}$/i.test(commitHash) && rawCommitDiff.trim().length > 0) {
        const parsed = summarizeDiff(rawCommitDiff);
        return {
          diff: { available: true, changed: true, addedLines: parsed.addedLines, removedLines: parsed.removedLines, unifiedDiff: parsed.unifiedDiff, source: 'commit', commitHash },
          redacted: parsed.redacted,
        };
      }
    }
    return { diff: { available: true, changed: false, addedLines: 0, removedLines: 0, unifiedDiff: '' }, redacted: false };
  } catch { return { diff: unavailable, redacted: false }; }
}

function locked(result: FileQuickLookPayload, error: string): FileQuickLookPayload {
  return { ...result, ok: false, mode: 'locked', availableModes: ['locked'], blocked: true, content: '', symbols: [], error };
}

function precheckSensitivePath(rootDir: string, relPath: string): string | null {
  const trimmedRel = (relPath ?? '').trim();
  if (!trimmedRel || trimmedRel === '.') return null;
  const relCheck = isSensitiveFilePath(trimmedRel);
  if (relCheck.sensitive) return relCheck.reason;
  if (rootDir && !rootDir.includes('\0') && !trimmedRel.includes('\0')) {
    const joinedCheck = isSensitiveFilePath(resolve(rootDir, trimmedRel));
    if (joinedCheck.sensitive) return joinedCheck.reason;
  }
  return null;
}

/** 统一处理安全打开、模式转换、分页与只读差异，失败时不返回任何未脱敏正文。 */
export async function buildFileQuickLook(
  rootDir: string,
  relPath: string,
  options?: { startLine?: number; endLine?: number; mode?: FileQuickLookMode; includeDiff?: boolean; compareWithMain?: boolean }
): Promise<FileQuickLookPayload> {
  const extension = extname(relPath).toLowerCase();
  const startLine = boundedInteger(options?.startLine, 1, 1, Number.MAX_SAFE_INTEGER - 500);
  const endLine = boundedInteger(options?.endLine, startLine + 249, startLine, startLine + 499);
  const result: FileQuickLookPayload = { ok: false, rootDir, relPath, fileName: basename(relPath), extension,
    language: LANGUAGES[extension] ?? 'text', mode: 'source', availableModes: ['source'], sizeBytes: 0, mtimeMs: 0,
    startLine, endLine: startLine - 1, totalLines: 0, truncated: false, redacted: false, content: '', symbols: [] };
  // 在触发任何 lstat/realpath 前先做敏感路径预检，避免不存在的敏感文件在 ENOENT 报错中暴露本机绝对路径。
  const sensitiveReason = precheckSensitivePath(rootDir, relPath);
  if (sensitiveReason) return locked(result, `禁止预览敏感文件：${sensitiveReason}`);
  const safe = resolveSafeWorkspaceFile(rootDir, relPath);
  if (!safe.ok) {
    const error = !safe.blocked && /\bENOENT\b/i.test(safe.error) ? '文件不存在或无法访问' : safe.error;
    return locked(result, error);
  }
  result.rootDir = safe.rootDir;
  result.relPath = safe.relPath;
  const wtInfo = resolveGitWorktreeInfo(safe.rootDir);
  let mainFilePath: string | null = null;
  if (wtInfo?.isWorktree && wtInfo.mainRepoPath) {
    mainFilePath = resolveCorrespondingMainFile(safe.rootDir, safe.relPath, wtInfo.mainRepoPath);
    result.worktree = {
      isWorktree: true,
      branch: wtInfo.branch,
      worktreeName: wtInfo.worktreeName,
      mainRepoPath: wtInfo.mainRepoPath,
      mainFileExists: Boolean(mainFilePath)
    };
  }
  const imageMime = IMAGE_MIMES[extension];
  let bytes: Buffer;
  try {
    const read = readBytes(safe, imageMime ? MAX_IMAGE_BYTES : MAX_TEXT_BYTES);
    bytes = read.bytes;
    result.sizeBytes = read.stat.size;
    result.mtimeMs = read.stat.mtimeMs;
  } catch (err) { return locked(result, err instanceof Error ? err.message : String(err)); }
  if (imageMime && !validImage(bytes, extension)) {
    return { ...result, mode: 'locked', availableModes: ['locked'], error: '图片文件魔数或 SVG 格式不匹配，已拒绝图片预览' };
  }
  const binaryImage = Boolean(imageMime && extension !== '.svg');
  if (!imageMime && bytes.includes(0)) {
    return { ...result, mode: 'locked', availableModes: ['locked'], binary: true, error: '不支持预览二进制文件' };
  }
  const rawText = binaryImage ? '' : bytes.toString('utf8');
  const redactedRaw = extension === '.svg' ? '' : redactText(rawText);
  let text = extension === '.svg' ? sanitizeSvg(rawText) : redactedRaw;
  let mode: FileQuickLookMode = imageMime ? 'image' : 'source';
  if (imageMime) {
    result.imageMime = imageMime;
    result.imageDataUrl = `data:${imageMime};base64,${(binaryImage ? bytes : Buffer.from(text)).toString('base64')}`;
    result.availableModes = binaryImage ? ['image'] : ['image', 'source'];
    result.binary = binaryImage;
  } else if (extension === '.md' || extension === '.markdown') {
    result.availableModes = ['source', 'rendered'];
    if (options?.mode === 'rendered') mode = 'rendered';
  } else if (extension === '.json') {
    result.availableModes = ['source', 'rendered'];
    if (options?.mode === 'rendered') {
      try { text = redactText(JSON.stringify(JSON.parse(text), null, 2)); mode = 'rendered'; }
      catch { mode = 'source'; }
    }
  } else if (extension === '.csv' || extension === '.tsv') {
    result.availableModes = ['source', 'table'];
    const table = parseDelimited(text, extension === '.tsv' ? '\t' : ',');
    const headers = table.headers.map(redactText);
    const sensitiveColumns = headers.map((header) => KV_END_RE.test(`${header}=`));
    const rows = table.rows.map((row) => row.map((cell, index) => sensitiveColumns[index] && cell ? '[REDACTED]' : redactText(cell)));
    result.tableData = { ...table, headers, rows };
    result.redacted ||= JSON.stringify([headers, rows]) !== JSON.stringify([table.headers, table.rows]);
  }
  if (options?.compareWithMain && mainFilePath) {
    const wtDiff = await diffWorktreeFileAgainstMain(mainFilePath, safe.filePath);
    if (wtDiff.available) {
      const parsed = wtDiff.changed
        ? summarizeDiff(wtDiff.unifiedDiff)
        : { addedLines: 0, removedLines: 0, unifiedDiff: '', redacted: false };
      result.gitDiff = {
        available: true,
        changed: wtDiff.changed,
        addedLines: parsed.addedLines,
        removedLines: parsed.removedLines,
        unifiedDiff: parsed.unifiedDiff,
        source: 'worktree_vs_main'
      };
      result.redacted ||= parsed.redacted;
      result.availableModes.push('diff');
    }
  } else if (options?.includeDiff || options?.mode === 'diff') {
    const diff = await getDiff(safe);
    result.gitDiff = diff.diff;
    result.redacted ||= diff.redacted;
    if (diff.diff.available) result.availableModes.push('diff');
  }
  if (options?.mode && result.availableModes.includes(options.mode) && !(options.mode === 'rendered' && mode !== 'rendered')) mode = options.mode;
  const lines = splitLines(text);
  const page = lines.slice(startLine - 1, endLine);
  const rawPage = splitLines(rawText).slice(startLine - 1, endLine).join('\n');
  result.redacted ||= mode === 'rendered' || imageMime
    ? (extension === '.svg' ? redactText(rawText) !== rawText : redactedRaw !== rawText)
    : page.join('\n') !== rawPage;
  return { ...result, ok: true, mode, startLine, endLine: startLine - 1 + page.length, totalLines: lines.length,
    truncated: startLine > 1 || startLine - 1 + page.length < lines.length,
    content: page.join('\n'), symbols: extractQuickLookSymbols(text, result.language) };
}
