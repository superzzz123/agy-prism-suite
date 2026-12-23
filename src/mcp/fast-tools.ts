import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { expandHomePrefix } from '../shared/path-key.js';
import type { McpToolDefinition, McpToolResult } from './protocol.js';

const execFileAsync = promisify(execFile);

const MAX_OUTPUT_BYTES = 8500;
const MAX_READ_TEXT_BYTES = 2_000_000;
const MAX_EDIT_FILE_BYTES = 5_000_000;
const MAX_SHELL_CAPTURE_BYTES = 2 * 1024 * 1024;
const SHELL_HEAD_CAPTURE_BYTES = 512 * 1024;
const SHELL_TAIL_CAPTURE_BYTES = MAX_SHELL_CAPTURE_BYTES - SHELL_HEAD_CAPTURE_BYTES;
const SHARED_CHECKS_BUDGET_MS = 170_000;
const SKIP_WALK_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', 'target', '.next', '.venv', '__pycache__']);
const READONLY_GIT_CMDS = new Set([
  'status', 'log', 'diff', 'show', 'branch', 'tag', 'rev-parse', 'ls-files', 'blame', 'grep', 'shortlog', 'describe'
]);

interface GitFlagSpec {
  /** 允许的无值独立标志（精确匹配，禁止 parse-options 缩写） */
  standalone: ReadonlySet<string>;
  /** 允许携带等号值 `--flag=val` 或下一非选项参数 `--flag val` 的安全只读标志（绝不含可选值标志、文件路径或外部命令选项） */
  withValue?: ReadonlySet<string>;
  /** Git PARSE_OPT_OPTARG 可选值标志：仅允许 `--flag=val` 粘连形式，禁止空格消费下一参数以防走私 `--output`/`--contents`/`--ext-diff` */
  equalsOnlyValue?: ReadonlySet<string>;
  /** 允许携带纯数字值的短/长选项（如 -n 20 / -n20 / -U3 / -A2） */
  numericFlags?: ReadonlySet<string>;
}

const GIT_SUBCOMMAND_WHITELIST: Record<string, GitFlagSpec> = {
  status: {
    standalone: new Set([
      '-s', '--short', '-b', '--branch', '--porcelain', '--porcelain=v1', '--porcelain=v2',
      '--ignored', '--untracked-files', '--untracked-files=no', '--untracked-files=normal', '--untracked-files=all',
      '-u', '-uno', '-unormal', '-uall', '--ahead-behind', '--no-ahead-behind', '--renames', '--no-renames', '-v', '--verbose'
    ])
  },
  log: {
    standalone: new Set([
      '--oneline', '--stat', '--numstat', '--shortstat', '--name-only', '--name-status',
      '--graph', '--decorate', '--no-decorate', '--all', '--branches', '--tags', '--remotes',
      '--merges', '--no-merges', '--first-parent', '--follow', '--reverse', '--abbrev-commit',
      '-p', '--patch', '--no-patch', '--no-color', '--color=never', '--date-order', '--topo-order'
    ]),
    withValue: new Set(['--since', '--after', '--until', '--before', '--author', '--committer', '--grep', '-S', '-G']),
    equalsOnlyValue: new Set(['--format', '--pretty', '--date']),
    numericFlags: new Set(['-n', '--max-count', '--skip', '-U', '--unified'])
  },
  diff: {
    standalone: new Set([
      '--stat', '--numstat', '--shortstat', '--name-only', '--name-status', '--cached', '--staged',
      '--summary', '--word-diff', '--check', '--no-color', '--color=never',
      '-w', '--ignore-all-space', '-b', '--ignore-space-change', '--ignore-blank-lines',
      '-M', '--find-renames', '--find-copies', '--merge-base', '--no-renames'
    ]),
    withValue: new Set(['--diff-filter']),
    equalsOnlyValue: new Set(['--word-diff']),
    numericFlags: new Set(['-U', '--unified'])
  },
  show: {
    standalone: new Set([
      '--stat', '--numstat', '--shortstat', '--name-only', '--name-status', '--oneline',
      '--no-patch', '-s', '--no-color', '--color=never', '--abbrev-commit', '-q', '--quiet'
    ]),
    equalsOnlyValue: new Set(['--format', '--pretty', '--date']),
    numericFlags: new Set(['-U', '--unified'])
  },
  branch: {
    standalone: new Set([
      '-a', '--all', '-r', '--remotes', '-v', '-vv', '--verbose', '--show-current',
      '-l', '--list', '--merged', '--no-merged', '--no-color', '--color=never'
    ]),
    withValue: new Set(['--sort']),
    equalsOnlyValue: new Set(['--format', '--contains', '--no-contains', '--points-at'])
  },
  tag: {
    standalone: new Set(['-l', '--list', '--merged', '--no-merged', '--no-color', '--color=never']),
    withValue: new Set(['--sort']),
    equalsOnlyValue: new Set(['--format', '--contains', '--no-contains', '--points-at']),
    numericFlags: new Set(['-n'])
  },
  'rev-parse': {
    standalone: new Set([
      '--abbrev-ref', '--short', '--verify', '--show-toplevel', '--show-prefix',
      '--is-inside-work-tree', '--is-bare-repository', '--symbolic', '--symbolic-full-name',
      '--branches', '--tags', '--remotes', '-q', '--quiet'
    ]),
    numericFlags: new Set(['--short'])
  },
  'ls-files': {
    standalone: new Set([
      '-c', '--cached', '-m', '--modified', '-o', '--others', '-d', '--deleted',
      '-i', '--ignored', '--exclude-standard', '-s', '--stage', '-u', '--unmerged',
      '--full-name', '--error-unmatch'
    ])
  },
  blame: {
    standalone: new Set(['-l', '-s', '-e', '--show-email', '-n', '--show-number', '-w', '--porcelain', '--line-porcelain', '-c', '-t']),
    equalsOnlyValue: new Set(['--date', '--abbrev']),
    numericFlags: new Set(['-L'])
  },
  grep: {
    standalone: new Set([
      '-n', '--line-number', '-i', '--ignore-case', '-l', '--files-with-matches', '--name-only',
      '-L', '--files-without-match', '-c', '--count', '-w', '--word-regexp',
      '-F', '--fixed-strings', '-E', '--extended-regexp', '-G', '--basic-regexp',
      '-I', '-v', '--invert-match', '-h', '-H', '-q', '--quiet', '--untracked', '--cached',
      '--heading', '--break', '--no-color', '--color=never'
    ]),
    withValue: new Set(['-e']),
    numericFlags: new Set(['-A', '-B', '-m', '--max-count', '--max-depth', '--after-context', '--before-context', '--context'])
  },
  shortlog: {
    standalone: new Set(['-s', '--summary', '-n', '--numbered', '-e', '--email', '--all', '--no-merges']),
    withValue: new Set(['--since', '--after', '--until', '--before'])
  },
  describe: {
    standalone: new Set(['--tags', '--always', '--long', '--dirty', '--exact-match', '--all']),
    withValue: new Set(['--match']),
    numericFlags: new Set(['--abbrev', '--candidates'])
  }
};

function isUnsafeGitPositionalArg(arg: string, sub: string, afterDoubleDash: boolean): boolean {
  if (!arg || /[\x00-\x1f]/.test(arg)) return true;
  // 拒绝 pathspec magic（如 :(top) / :/），防止越出 cwd 读取父目录或仓库根外文件
  if (arg.startsWith(':')) return true;
  if (isAbsolute(arg) || /^[A-Za-z]:/.test(arg) || arg.startsWith('\\\\') || arg.startsWith('//')) return true;
  const unified = arg.replace(/\\/g, '/');
  // 拒绝 rev:../x 与任意路径穿越段（保留 git log/diff 常用的双点区间如 main..HEAD）
  const pathPart = !afterDoubleDash && unified.includes(':') ? unified.slice(unified.indexOf(':') + 1) : unified;
  const checkSegs = (text: string): boolean => {
    if (text.startsWith('/') || /^[A-Za-z]:/.test(text) || text.startsWith('://')) return true;
    const parts = text.split('/');
    return parts.includes('..');
  };
  if (checkSegs(pathPart)) return true;
  if (afterDoubleDash && checkSegs(unified)) return true;
  // rev:path 形式（除 grep 搜索模式外）若包含冒号指向绝对/越界路径已由上方拦截；对 branch/tag 禁止任意位置修改参数
  if ((sub === 'branch' || sub === 'tag') && !afterDoubleDash && unified.includes('..')) return true;
  return false;
}

/** 按子命令白名单严格校验只读 git 参数，彻底根治黑名单绕过（-O / --open-files-in-pager / --contents / -f / --textc 等） */
export function validateReadonlyGitArgs(pattern: string): { ok: true; sub: string; args: string[] } | { ok: false; reason: string } {
  if (!pattern || /[\x00-\x1f]/.test(pattern)) {
    return { ok: false, reason: '非法控制字符或空命令' };
  }
  const parts = pattern.trim().split(/\s+/).filter(Boolean);
  const sub = parts[0] || '';
  const spec = GIT_SUBCOMMAND_WHITELIST[sub];
  if (!READONLY_GIT_CMDS.has(sub) || !spec) {
    return { ok: false, reason: `不支持的 git 只读子命令：${sub || '(空)'}` };
  }
  const rawArgs = parts.slice(1);
  const validated: string[] = [];
  let afterDoubleDash = false;

  for (let i = 0; i < rawArgs.length; i++) {
    const arg = rawArgs[i];
    if (afterDoubleDash) {
      if (isUnsafeGitPositionalArg(arg, sub, true)) {
        return { ok: false, reason: `禁止越界路径参数：${arg}` };
      }
      validated.push(arg);
      continue;
    }
    if (arg === '--') {
      afterDoubleDash = true;
      validated.push(arg);
      continue;
    }
    if (arg.startsWith('-')) {
      // 兼容 git log -10 快捷行数写法
      if (sub === 'log' && /^-\d{1,5}$/.test(arg)) {
        validated.push(arg);
        continue;
      }
      if (spec.standalone.has(arg)) {
        validated.push(arg);
        continue;
      }
      // 兼容数值标志：--max-count=10 / -n10 / -n 10 / blame -L 1,20 / -L1,20
      const eqIdx = arg.indexOf('=');
      if (eqIdx > 0) {
        const flagName = arg.slice(0, eqIdx);
        const flagVal = arg.slice(eqIdx + 1);
        if (spec.numericFlags?.has(flagName)) {
          const validNum = flagName === '-L' ? /^\d+,(?:\+|-)?\d+$/.test(flagVal) : /^\d{1,6}$/.test(flagVal);
          if (!validNum) return { ok: false, reason: `非法数值选项：${arg}` };
          validated.push(arg);
          continue;
        }
        if (spec.withValue?.has(flagName) || spec.equalsOnlyValue?.has(flagName)) {
          if (!flagVal || /[\x00-\x1f]/.test(flagVal)) return { ok: false, reason: `非法选项值：${arg}` };
          if (flagName === '--abbrev' && !/^\d{1,3}$/.test(flagVal)) {
            return { ok: false, reason: `非法数值选项：${arg}` };
          }
          validated.push(arg);
          continue;
        }
        return { ok: false, reason: `禁止非白名单 git 选项：${flagName}` };
      }
      // 紧凑短数值标志（如 -n20 / -U3 / -A2 / -B2 / -m50）
      if (spec.numericFlags && /^-[A-Za-z]\d{1,6}$/.test(arg) && spec.numericFlags.has(arg.slice(0, 2))) {
        validated.push(arg);
        continue;
      }
      if (sub === 'blame' && /^-L\d+,(?:\+|-)?\d+$/.test(arg)) {
        validated.push(arg);
        continue;
      }
      if (spec.numericFlags?.has(arg)) {
        const nextVal = rawArgs[i + 1];
        const validNum =
          typeof nextVal === 'string' &&
          (arg === '-L' ? /^\d+,(?:\+|-)?\d+$/.test(nextVal) : /^\d{1,6}$/.test(nextVal));
        if (!validNum) return { ok: false, reason: `选项 ${arg} 缺少合法数值参数` };
        validated.push(arg, nextVal);
        i += 1;
        continue;
      }
      if (spec.withValue?.has(arg)) {
        const nextVal = rawArgs[i + 1];
        if (!nextVal || /[\x00-\x1f]/.test(nextVal)) return { ok: false, reason: `选项 ${arg} 缺少合法参数` };
        // 除搜索模式标志外，禁止空格后值以 `-` 开头，彻底杜绝标志走私
        const allowDashValue = arg === '-e' || arg === '-S' || arg === '-G' || arg === '--grep';
        if (!allowDashValue && nextVal.startsWith('-')) {
          return { ok: false, reason: `选项 ${arg} 参数不得以 - 开头：${nextVal}` };
        }
        validated.push(arg, nextVal);
        i += 1;
        continue;
      }
      return { ok: false, reason: `禁止非白名单 git 选项：${arg}` };
    }

    if (isUnsafeGitPositionalArg(arg, sub, false)) {
      return { ok: false, reason: `禁止越界或危险位置参数：${arg}` };
    }
    validated.push(arg);
  }

  // branch / tag 强制注入 --list，确保任何位置参数只能作模式过滤绝不能创建/修改分支或标签
  if ((sub === 'branch' || sub === 'tag') && !validated.includes('--list') && !validated.includes('-l') && !validated.includes('--show-current')) {
    validated.unshift('--list');
  }
  return { ok: true, sub, args: validated };
}

function buildSanitizedGitEnv(cwd: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) {
    const upper = k.toUpperCase();
    if (
      upper.startsWith('GIT_CONFIG') ||
      upper === 'GIT_DIR' ||
      upper === 'GIT_WORK_TREE' ||
      upper === 'GIT_INDEX_FILE' ||
      upper === 'GIT_COMMON_DIR' ||
      upper === 'GIT_OBJECT_DIRECTORY' ||
      upper === 'GIT_ALTERNATE_OBJECT_DIRECTORIES' ||
      upper === 'GIT_SSH' ||
      upper === 'GIT_SSH_COMMAND' ||
      upper === 'GIT_EXTERNAL_DIFF' ||
      upper === 'GIT_PAGER' ||
      upper === 'GIT_EDITOR' ||
      upper === 'GIT_EXEC_PATH'
    ) {
      continue;
    }
    env[k] = v;
  }
  env.GIT_TERMINAL_PROMPT = '0';
  env.GCM_INTERACTIVE = 'never';
  // 限制 Git 不得越过 cwd 向上发现无关父仓库（若 cwd 本身已是某仓库根目录则仍正常命中 cwd/.git）
  const parentDir = dirname(cwd);
  if (parentDir && parentDir !== cwd) {
    env.GIT_CEILING_DIRECTORIES = parentDir;
  }
  return env;
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(num)));
}

function isWithinDir(baseRealDir: string, candidateRealPath: string): boolean {
  const rel = relative(baseRealDir, candidateRealPath);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !rel.startsWith('../') && !rel.startsWith('..\\') && !isAbsolute(rel));
}

function assertSafeCwd(cwdArg: unknown): string {
  const raw = typeof cwdArg === 'string' ? expandHomePrefix(cwdArg.trim(), homedir()) : '';
  if (!raw || raw.includes('\0')) {
    throw new Error('必须提供存在的绝对路径 cwd');
  }
  const cwd = resolve(raw);
  if (!isAbsolute(cwd) || !existsSync(cwd)) {
    throw new Error('必须提供存在的绝对路径 cwd');
  }
  let realCwd: string;
  try {
    realCwd = realpathSync(cwd);
    if (!statSync(realCwd).isDirectory()) {
      throw new Error('cwd 必须是目录');
    }
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : '必须提供存在的绝对路径 cwd');
  }
  return realCwd;
}

function resolveInside(cwd: string, targetPath: string): string {
  const raw = String(targetPath || '');
  if (!raw || raw.includes('\0')) {
    throw new Error('非法目标路径');
  }
  const candidate = isAbsolute(raw) ? resolve(raw) : resolve(cwd, raw);

  // 对已存在目标直接解析真实路径；对尚待新建文件，向上查找最近已存在祖先并验证不越出 cwd 牢笼；
  // 若中间或目标段本身是悬空符号链接（existsSync 为 false 但 lstatSync 存在），同样按指向解析并拦截越界逃逸。
  let probe = candidate;
  const tailSegments: string[] = [];
  while (true) {
    let lst: ReturnType<typeof lstatSync> | null = null;
    try {
      lst = lstatSync(probe);
    } catch {
      lst = null;
    }
    if (lst) {
      if (lst.isSymbolicLink() && !existsSync(probe)) {
        const rawLink = readlinkSync(probe);
        const linkTarget = isAbsolute(rawLink) ? resolve(rawLink) : resolve(dirname(probe), rawLink);
        if (!isWithinDir(cwd, linkTarget)) {
          throw new Error(`安全拦截：悬空符号链接超出工作区边界（${targetPath}）`);
        }
        throw new Error(`安全拦截：拒绝操作悬空符号链接（${targetPath}）`);
      }
      break;
    }
    const parent = dirname(probe);
    if (parent === probe) break;
    tailSegments.unshift(probe.slice(parent.length + (parent.endsWith(sep) ? 0 : 1)));
    probe = parent;
  }

  let resolvedReal: string;
  try {
    const baseReal = existsSync(probe) ? realpathSync(probe) : probe;
    resolvedReal = tailSegments.length > 0 ? resolve(baseReal, ...tailSegments) : baseReal;
  } catch {
    throw new Error(`无法解析路径：${targetPath}`);
  }

  if (!isWithinDir(cwd, resolvedReal)) {
    throw new Error(`安全拦截：路径超出工作区边界（${targetPath}）`);
  }
  return resolvedReal;
}

function safeReadTextFile(
  absPath: string,
  maxBytes = MAX_READ_TEXT_BYTES
): { ok: true; text: string; buf: Buffer; mode: number } | { ok: false; reason: string } {
  try {
    const lst = lstatSync(absPath);
    if (lst.isSymbolicLink()) {
      // resolveInside 已校验 realpath 处于工作区内，此处继续取目标状态
    }
    const st = statSync(absPath);
    if (!st.isFile()) return { ok: false, reason: '非普通文件' };
    if (st.size > maxBytes) return { ok: false, reason: `文件过大（${st.size} > ${maxBytes} 字节）` };
    const buf = readFileSync(absPath);
    return { ok: true, text: buf.toString('utf8'), buf, mode: st.mode };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : '不可读' };
  }
}

function walkFilesSimple(root: string, maxFiles = 2000): string[] {
  const out: string[] = [];
  const stack = [root];
  while (stack.length > 0 && out.length < maxFiles) {
    const cur = stack.pop()!;
    let entries;
    try {
      entries = readdirSync(cur, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (SKIP_WALK_DIRS.has(entry.name) || entry.isSymbolicLink()) continue;
      const full = join(cur, entry.name);
      try {
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (entry.isFile()) {
          const st = statSync(full);
          if (st.size <= MAX_READ_TEXT_BYTES) out.push(full);
        }
      } catch {
        // 忽略无权访问条目
      }
      if (out.length >= maxFiles) break;
    }
  }
  return out;
}

function sliceUtf8SafeHead(buf: Buffer, maxBytes: number): string {
  if (maxBytes <= 0) return '';
  let end = Math.min(buf.length, maxBytes);
  // 若切点落在 UTF-8 多字节字符中间，向前退到完整字符起始字节
  while (end > 0 && end < buf.length && (buf[end] & 0xc0) === 0x80) {
    end -= 1;
  }
  return buf.subarray(0, end).toString('utf8');
}

function sliceUtf8SafeTail(buf: Buffer, maxBytes: number): string {
  if (maxBytes <= 0) return '';
  let start = Math.max(0, buf.length - maxBytes);
  // 若起点落在 UTF-8 续字节上，向后推进到下一完整字符起始字节
  while (start < buf.length && (buf[start] & 0xc0) === 0x80) {
    start += 1;
  }
  return buf.subarray(start).toString('utf8');
}

function fitUtf8(text: string, maxBytes = MAX_OUTPUT_BYTES): string {
  const buf = Buffer.from(text, 'utf8');
  if (buf.length <= maxBytes) return text;
  const marker = `\n...[truncated ${buf.length - maxBytes} bytes]...\n`;
  const markerBytes = Buffer.byteLength(marker, 'utf8');
  const avail = Math.max(0, maxBytes - markerBytes);
  if (avail < 16) {
    return sliceUtf8SafeHead(buf, maxBytes);
  }
  const headBytes = Math.floor(avail * 0.45);
  const tailBytes = avail - headBytes;
  return `${sliceUtf8SafeHead(buf, headBytes)}${marker}${sliceUtf8SafeTail(buf, tailBytes)}`;
}

function globToRegex(pattern: string): RegExp {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '::DOUBLE_STAR::')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '.')
    .replace(/::DOUBLE_STAR::/g, '.*');
  return new RegExp(`^${escaped}$`, 'i');
}

async function runSingleQuery(
  cwd: string,
  q: {
    type: 'text' | 'regex' | 'glob' | 'git';
    pattern: string;
    path?: string;
    maxResults?: number;
    caseSensitive?: boolean;
  }
): Promise<string> {
  const limit = clampInt(q.maxResults, 30, 1, 80);
  let searchBase: string;
  try {
    searchBase = q.path ? resolveInside(cwd, q.path) : cwd;
  } catch (err) {
    return `[path error] ${err instanceof Error ? err.message : String(err)}`;
  }

  if (q.type === 'git') {
    const check = validateReadonlyGitArgs(q.pattern);
    if (!check.ok) {
      return `[git 拦截] ${check.reason}：${q.pattern}`;
    }
    const { sub, args } = check;
    try {
      const extraSafetyFlags =
        sub === 'grep'
          ? ['--no-textconv']
          : ['diff', 'show', 'log'].includes(sub)
            ? ['--no-ext-diff', '--no-textconv']
            : [];
      const { stdout } = await execFileAsync(
        'git',
        [
          '--no-optional-locks',
          '-c', 'core.fsmonitor=false',
          '-c', 'diff.external=',
          '-c', 'gpg.program=false',
          '--no-pager',
          sub,
          ...extraSafetyFlags,
          ...args
        ],
        {
          cwd: searchBase,
          timeout: 10_000,
          maxBuffer: 1_500_000,
          env: buildSanitizedGitEnv(cwd),
          windowsHide: true
        }
      );
      return stdout.trim() || '(无输出)';
    } catch (err) {
      return `[git error] ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  if (q.type === 'glob') {
    const hasGlobMeta = /[*?]/.test(q.pattern);
    const hasSlash = q.pattern.includes('/');
    const rx = globToRegex(q.pattern);
    const files = walkFilesSimple(searchBase, 4000)
      .map((f) => relative(searchBase, f).replace(/\\/g, '/'))
      .filter((rel) => {
        if (!hasGlobMeta) return rel.toLowerCase().includes(q.pattern.toLowerCase());
        if (rx.test(rel)) return true;
        if (!hasSlash) {
          const base = rel.slice(rel.lastIndexOf('/') + 1);
          return rx.test(base);
        }
        return false;
      })
      .slice(0, limit);
    return files.length > 0 ? files.join('\n') : '(无匹配文件)';
  }

  // text / regex：优先调用本机 rg，失败回退 Node 扫描
  try {
    const rgArgs = [
      '--no-config',
      '--line-number',
      '--no-heading',
      '--color=never',
      '--max-filesize', '2M',
      '--max-count', String(limit),
      ...(q.type === 'text' ? ['-F'] : []),
      ...(q.caseSensitive === false ? ['-i'] : []),
      '--',
      q.pattern,
      searchBase
    ];
    const { stdout } = await execFileAsync('rg', rgArgs, { timeout: 10_000, maxBuffer: 1_500_000, windowsHide: true });
    const cwdPrefixSlash = `${cwd.replace(/\\/g, '/')}/`;
    const lines = stdout
      .split('\n')
      .filter(Boolean)
      .slice(0, limit)
      .map((l) => {
        const norm = l.replace(/\\/g, '/');
        return norm.startsWith(cwdPrefixSlash) ? norm.slice(cwdPrefixSlash.length) : l;
      });
    return lines.length > 0 ? lines.join('\n') : '(无匹配)';
  } catch (err) {
    const code = (err as { code?: number | string })?.code;
    if (code === 1) return '(无匹配)';
    // 回退纯 Node 扫描
    const files = walkFilesSimple(searchBase, 1500);
    const hits: string[] = [];
    let rx: RegExp | null = null;
    if (q.type === 'regex') {
      try {
        rx = new RegExp(q.pattern, q.caseSensitive === false ? 'i' : '');
      } catch (rxErr) {
        return `[regex error] ${rxErr instanceof Error ? rxErr.message : String(rxErr)}`;
      }
    }
    const needle = q.caseSensitive === false ? q.pattern.toLowerCase() : q.pattern;
    for (const file of files) {
      if (hits.length >= limit) break;
      try {
        const lines = readFileSync(file, 'utf8').split('\n');
        for (let i = 0; i < lines.length && hits.length < limit; i++) {
          const line = lines[i];
          const matched = rx
            ? rx.test(line)
            : (q.caseSensitive === false ? line.toLowerCase() : line).includes(needle);
          if (matched) {
            hits.push(`${relative(cwd, file).replace(/\\/g, '/')}:${i + 1}:${line.trim().slice(0, 180)}`);
          }
        }
      } catch {
        // 忽略二进制或不可读文件
      }
    }
    return hits.length > 0 ? hits.join('\n') : '(无匹配)';
  }
}

export async function handleBatchSearch(args: Record<string, unknown>): Promise<McpToolResult> {
  const cwd = assertSafeCwd(args.cwd);
  const queries = Array.isArray(args.queries) ? args.queries.slice(0, 16) : [];
  if (queries.length === 0) {
    return { content: [{ type: 'text', text: 'queries 不能为空' }], isError: true };
  }

  const results = await Promise.all(
    queries.map(async (q, i) => {
      if (!q || typeof q !== 'object' || Array.isArray(q)) {
        return `=== [${i + 1}] invalid ===\n[query error] 查询项必须为对象`;
      }
      const rawObj = q as Record<string, unknown>;
      const type = typeof rawObj.type === 'string' ? rawObj.type : '';
      const pattern = typeof rawObj.pattern === 'string' ? rawObj.pattern : '';
      if (!['text', 'regex', 'glob', 'git'].includes(type) || !pattern) {
        return `=== [${i + 1}] ${type || 'invalid'} ===\n[query error] 缺少合法 type 或 pattern`;
      }
      const item = {
        type: type as 'text' | 'regex' | 'glob' | 'git',
        pattern,
        path: typeof rawObj.path === 'string' ? rawObj.path : undefined,
        maxResults: typeof rawObj.maxResults === 'number' ? rawObj.maxResults : undefined,
        caseSensitive: typeof rawObj.caseSensitive === 'boolean' ? rawObj.caseSensitive : undefined
      };
      const body = await runSingleQuery(cwd, item);
      return `=== [${i + 1}] ${item.type}: ${item.pattern} ===\n${body}`;
    })
  );

  const budget = clampInt(args.maxChars, MAX_OUTPUT_BYTES, 800, MAX_OUTPUT_BYTES);
  const perSection = Math.max(300, Math.floor(budget / results.length));
  const merged = results.map((r) => fitUtf8(r, perSection)).join('\n\n');
  return { content: [{ type: 'text', text: fitUtf8(merged, budget) }] };
}

function extractSymbols(filePath: string, displayLabel = filePath): string {
  const read = safeReadTextFile(filePath, MAX_READ_TEXT_BYTES);
  if (!read.ok) return `${displayLabel}: [读取失败：${read.reason}]`;
  const lines = read.text.split('\n');
  const ext = extname(filePath).toLowerCase();
  const symbols: string[] = [];

  const patterns: RegExp[] =
    ext === '.md'
      ? [/^(#{1,4})\s+(.+)$/]
      : ext === '.py'
        ? [/^\s*(?:async\s+)?(def|class)\s+([A-Za-z_]\w*)/]
        : ext === '.go'
          ? [/^(func|type)\s+(?:\([^)]+\)\s*)?([A-Za-z_]\w*)/]
          : ext === '.rs'
            ? [/^\s*(?:pub\s+)?(?:async\s+)?(fn|struct|enum|trait|impl)\s+([A-Za-z_]\w*)/]
            : [
                /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/,
                /^\s*(?:public|private|protected)?\s*(?:static\s+)?(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::\s*[^{]+)?\{/
              ];

  for (let i = 0; i < lines.length; i++) {
    // 截断超长压缩行，防止复杂签名正则回溯卡死
    const line = lines[i].length > 300 ? lines[i].slice(0, 300) : lines[i];
    for (const rx of patterns) {
      const m = rx.exec(line);
      if (m) {
        symbols.push(`L${i + 1}: ${line.trim().slice(0, 100)}`);
        break;
      }
    }
    if (symbols.length >= 90) break;
  }

  return `${displayLabel} (${lines.length} lines)\n${symbols.length > 0 ? symbols.map((s) => `  ${s}`).join('\n') : '  (未检测到顶层符号)'}`;
}

export function handleQuickOutline(args: Record<string, unknown>): McpToolResult {
  const cwd = assertSafeCwd(args.cwd);
  const paths = Array.isArray(args.paths) ? args.paths.slice(0, 30) : [];
  if (paths.length === 0) {
    return { content: [{ type: 'text', text: 'paths 不能为空' }], isError: true };
  }

  const out: string[] = [];
  for (const p of paths) {
    const label = String(p);
    let abs: string;
    try {
      abs = resolveInside(cwd, label);
    } catch (err) {
      out.push(`${label}: [${err instanceof Error ? err.message : '非法路径'}]`);
      continue;
    }
    if (!existsSync(abs)) {
      out.push(`${label}: [文件不存在]`);
      continue;
    }
    out.push(extractSymbols(abs, abs));
  }
  return { content: [{ type: 'text', text: fitUtf8(out.join('\n\n')) }] };
}

export function handleReadSlices(args: Record<string, unknown>): McpToolResult {
  const cwd = assertSafeCwd(args.cwd);
  const outlines = Array.isArray(args.outlines) ? args.outlines.slice(0, 20) : [];
  const lineRanges = Array.isArray(args.lineRanges) ? args.lineRanges.slice(0, 12) : [];
  const sections: string[] = [];

  for (const p of outlines) {
    const label = String(p);
    try {
      const abs = resolveInside(cwd, label);
      sections.push(existsSync(abs) ? extractSymbols(abs, abs) : `${label}: [不存在]`);
    } catch (err) {
      sections.push(`${label}: [${err instanceof Error ? err.message : '非法路径'}]`);
    }
  }

  for (const spec of lineRanges) {
    const str = String(spec);
    // 用尾部数字区间正则切分，避免误伤 Windows 盘符冒号
    const matched = /^(.+):(\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*)$/.exec(str);
    if (!matched) continue;
    const filePart = matched[1];
    const rangePart = matched[2];
    let abs: string;
    try {
      abs = resolveInside(cwd, filePart);
    } catch (err) {
      sections.push(`${filePart}: [${err instanceof Error ? err.message : '非法路径'}]`);
      continue;
    }
    if (!existsSync(abs)) {
      sections.push(`${filePart}: [不存在]`);
      continue;
    }
    const read = safeReadTextFile(abs, MAX_READ_TEXT_BYTES);
    if (!read.ok) {
      sections.push(`${filePart}: [读取失败：${read.reason}]`);
      continue;
    }
    const lines = read.text.split('\n');
    for (const seg of rangePart.split(',')) {
      const [sRaw, eRaw] = seg.split('-');
      const start = Math.max(1, Number.parseInt(sRaw, 10) || 1);
      const parsedEnd = eRaw === undefined ? start + 40 : Number.parseInt(eRaw, 10);
      const end = Math.min(lines.length, Math.max(start, Number.isFinite(parsedEnd) ? parsedEnd : start));
      const slice = lines
        .slice(start - 1, end)
        .map((l, idx) => `${start + idx}: ${l}`)
        .join('\n');
      sections.push(`=== ${filePart}:${start}-${end} ===\n${slice}`);
    }
  }

  return { content: [{ type: 'text', text: fitUtf8(sections.join('\n\n') || '(无读取范围)') }] };
}

function runShellCommand(command: string, cwd: string, timeoutMs: number): Promise<{ code: number; output: string; timedOut: boolean }> {
  return new Promise((resolvePromise) => {
    const isWin = process.platform === 'win32';
    const shellBin = isWin ? (process.env.ComSpec || 'cmd.exe') : 'sh';
    const shellArgs = isWin ? ['/d', '/s', '/c', command] : ['-c', command];
    const child = spawn(shellBin, shellArgs, {
      cwd,
      detached: !isWin,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }
    });

    // 2 MB 分段滑动缓冲（前 512 KB + 后 1.5 MB），持续消费管道防止 OOM 与子进程死锁
    const headChunks: Buffer[] = [];
    let headBytes = 0;
    const tailChunks: Buffer[] = [];
    let tailBytes = 0;
    let droppedBytes = 0;
    let timedOut = false;
    let settled = false;
    let killTimer: NodeJS.Timeout | null = null;

    const pushChunk = (d: Buffer) => {
      if (headBytes < SHELL_HEAD_CAPTURE_BYTES) {
        const take = Math.min(d.length, SHELL_HEAD_CAPTURE_BYTES - headBytes);
        headChunks.push(take === d.length ? d : d.subarray(0, take));
        headBytes += take;
        if (take === d.length) return;
        d = d.subarray(take);
      }
      tailChunks.push(d);
      tailBytes += d.length;
      while (tailBytes > SHELL_TAIL_CAPTURE_BYTES && tailChunks.length > 1) {
        const evicted = tailChunks.shift()!;
        tailBytes -= evicted.length;
        droppedBytes += evicted.length;
      }
      if (tailBytes > SHELL_TAIL_CAPTURE_BYTES && tailChunks.length === 1) {
        const excess = tailBytes - SHELL_TAIL_CAPTURE_BYTES;
        tailChunks[0] = tailChunks[0].subarray(excess);
        tailBytes = SHELL_TAIL_CAPTURE_BYTES;
        droppedBytes += excess;
      }
    };

    const terminateTree = (signal: NodeJS.Signals) => {
      if (isWin && child.pid) {
        try {
          spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).unref();
          return;
        } catch {
          // 回退 child.kill
        }
      }
      try {
        if (!isWin && child.pid) process.kill(-child.pid, signal);
        else child.kill(signal);
      } catch {
        try { child.kill(signal); } catch { /* 忽略已退出进程 */ }
      }
    };

    const cleanupTimers = () => {
      clearTimeout(timer);
      if (killTimer) {
        clearTimeout(killTimer);
        killTimer = null;
      }
    };

    const finish = (code: number, extraError?: string) => {
      if (settled) return;
      settled = true;
      cleanupTimers();
      const headText = Buffer.concat(headChunks, headBytes).toString('utf8');
      const tailText = Buffer.concat(tailChunks, tailBytes).toString('utf8');
      let combined = droppedBytes > 0
        ? `${headText}\n...[dropped ${droppedBytes} bytes of shell output]...\n${tailText}`
        : `${headText}${tailText}`;
      if (extraError) combined = combined ? `${combined}\n${extraError}` : extraError;
      const output = combined.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
      resolvePromise({ code, output, timedOut });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      terminateTree('SIGTERM');
      killTimer = setTimeout(() => {
        terminateTree('SIGKILL');
      }, 400);
      killTimer.unref();
    }, Math.max(200, timeoutMs));
    timer.unref();

    child.stdout?.on('data', pushChunk);
    child.stderr?.on('data', pushChunk);
    child.on('error', (err) => finish(1, err instanceof Error ? err.message : String(err)));
    child.on('close', (code) => finish(code ?? (timedOut ? 124 : 1)));
  });
}

export async function handleApplyEdits(args: Record<string, unknown>): Promise<McpToolResult> {
  const cwd = assertSafeCwd(args.cwd);
  let rawEdits: unknown = args.edits;
  if (typeof args.edits === 'string') {
    try {
      rawEdits = JSON.parse(args.edits);
    } catch (err) {
      return {
        content: [{ type: 'text', text: `edits JSON 解析失败：${err instanceof Error ? err.message : String(err)}` }],
        isError: true
      };
    }
  }
  if (!Array.isArray(rawEdits) || rawEdits.length === 0) {
    return { content: [{ type: 'text', text: 'edits 必须为非空数组' }], isError: true };
  }

  const dryRun = Boolean(args.dryRun);
  const bestEffort = Boolean(args.bestEffort);
  type PlannedEdit = { abs: string; rel: string; nextContent: string; existed: boolean; prevContent: Buffer | null; mode: number };
  const plannedByAbs = new Map<string, PlannedEdit>();
  const errors: string[] = [];

  for (const item of rawEdits) {
    const ed = item as {
      path?: string;
      create?: string;
      overwrite?: boolean;
      hunks?: Array<{ target?: string; replacement?: string; replaceAll?: boolean }>;
    };
    if (typeof ed?.path !== 'string' || !ed.path.trim()) {
      errors.push('存在空的 edit.path');
      continue;
    }
    let abs: string;
    try {
      abs = resolveInside(cwd, ed.path);
    } catch (err) {
      errors.push(`${ed.path}: ${err instanceof Error ? err.message : '非法路径'}`);
      continue;
    }

    const prior = plannedByAbs.get(abs);
    const existed = prior ? true : existsSync(abs);

    if (typeof ed.create === 'string') {
      if (existed && !ed.overwrite) {
        errors.push(`${ed.path}: 文件已存在且未设 overwrite=true`);
        continue;
      }
      if (prior) {
        prior.nextContent = ed.create;
      } else {
        let prevContent: Buffer | null = null;
        let mode = 0o644;
        if (existed) {
          const read = safeReadTextFile(abs, MAX_EDIT_FILE_BYTES);
          if (!read.ok) {
            errors.push(`${ed.path}: 读取原文件失败（${read.reason}）`);
            continue;
          }
          prevContent = read.buf;
          mode = read.mode;
        }
        plannedByAbs.set(abs, {
          abs,
          rel: ed.path,
          nextContent: ed.create,
          existed,
          prevContent,
          mode
        });
      }
      continue;
    }

    if (!existed) {
      errors.push(`${ed.path}: 目标文件不存在`);
      continue;
    }

    let prevBuf: Buffer | null;
    let mode: number;
    let content: string;
    if (prior) {
      prevBuf = prior.prevContent;
      mode = prior.mode;
      content = prior.nextContent;
    } else {
      const read = safeReadTextFile(abs, MAX_EDIT_FILE_BYTES);
      if (!read.ok) {
        errors.push(`${ed.path}: 读取失败（${read.reason}）`);
        continue;
      }
      prevBuf = read.buf;
      mode = read.mode;
      content = read.text;
    }

    let failed = false;
    for (const h of ed.hunks ?? []) {
      if (typeof h?.target !== 'string' || h.target.length === 0) {
        errors.push(`${ed.path}: hunk.target 必须为非空字符串`);
        failed = true;
        break;
      }
      const replacement = typeof h.replacement === 'string' ? h.replacement : '';
      const idx = content.indexOf(h.target);
      if (idx < 0) {
        errors.push(`${ed.path}: 未找到目标片段 "${h.target.slice(0, 60)}"`);
        failed = true;
        break;
      }
      if (h.replaceAll) {
        content = content.split(h.target).join(replacement);
      } else {
        const second = content.indexOf(h.target, idx + 1);
        if (second >= 0) {
          errors.push(`${ed.path}: 目标片段出现多次，请提供更多上下文或设 replaceAll=true`);
          failed = true;
          break;
        }
        content = content.slice(0, idx) + replacement + content.slice(idx + h.target.length);
      }
    }

    if (!failed) {
      plannedByAbs.set(abs, {
        abs,
        rel: ed.path,
        nextContent: content,
        existed: prior ? prior.existed : true,
        prevContent: prevBuf,
        mode
      });
    }
  }

  const planned = Array.from(plannedByAbs.values());

  if (errors.length > 0 && !bestEffort) {
    return { content: [{ type: 'text', text: `校验失败（未写入任何文件）：\n${errors.join('\n')}` }], isError: true };
  }

  if (!dryRun) {
    const written: PlannedEdit[] = [];
    let currentTmp = '';
    try {
      for (const p of planned) {
        mkdirSync(dirname(p.abs), { recursive: true });
        currentTmp = `${p.abs}.prism-tmp-${process.pid}-${randomUUID().slice(0, 8)}`;
        writeFileSync(currentTmp, p.nextContent, { encoding: 'utf8', flag: 'wx' });
        chmodSync(currentTmp, p.mode);
        renameSync(currentTmp, p.abs);
        currentTmp = '';
        written.push(p);
      }
    } catch (err) {
      if (currentTmp && existsSync(currentTmp)) {
        try { unlinkSync(currentTmp); } catch { /* 忽略临时文件清理异常 */ }
      }
      // 原子回滚已写文件
      for (const w of written.reverse()) {
        try {
          if (w.existed && w.prevContent) {
            writeFileSync(w.abs, w.prevContent);
            chmodSync(w.abs, w.mode);
          } else {
            unlinkSync(w.abs);
          }
        } catch {
          // 忽略回滚次生错误
        }
      }
      return {
        content: [{ type: 'text', text: `写入异常并已回滚：${err instanceof Error ? err.message : String(err)}` }],
        isError: true
      };
    }
  }

  const summaryLines = planned.map((p) => `- ${p.rel}: ${dryRun ? 'dryRun OK' : 'updated'}`);
  if (errors.length > 0) {
    summaryLines.push('Skipped errors:', ...errors);
  }

  if (!dryRun && errors.length === 0 && typeof args.verify === 'string' && args.verify.trim()) {
    const verifyTimeout = clampInt(args.verifyTimeoutSec, 45, 5, 60) * 1000;
    const vRes = await runShellCommand(args.verify.trim(), cwd, verifyTimeout);
    summaryLines.push(`\nVerify [${vRes.code === 0 ? 'PASS' : `FAIL (${vRes.code})`}]:\n${fitUtf8(vRes.output.trim(), 3200)}`);
    if (vRes.code !== 0) {
      return { content: [{ type: 'text', text: fitUtf8(summaryLines.join('\n')) }], isError: true };
    }
  }

  return { content: [{ type: 'text', text: fitUtf8(summaryLines.join('\n')) }], isError: errors.length > 0 };
}

export async function handleRunChecks(args: Record<string, unknown>): Promise<McpToolResult> {
  const cwd = assertSafeCwd(args.cwd);
  const commands = Array.isArray(args.commands) ? args.commands.slice(0, 10) : [];
  if (commands.length === 0) {
    return { content: [{ type: 'text', text: 'commands 不能为空' }], isError: true };
  }

  const concurrency = clampInt(args.concurrency, 4, 1, 6);
  const outputMode = args.outputMode === 'full' ? 'full' : 'compact';
  const defaultTimeoutMs = clampInt(args.timeoutSec, 60, 5, 90) * 1000;
  const deadline = Date.now() + SHARED_CHECKS_BUDGET_MS;

  const outputs: string[] = new Array(commands.length);
  let cursor = 0;
  let hasFail = false;

  const worker = async () => {
    while (cursor < commands.length) {
      const idx = cursor++;
      const rawItem = commands[idx];
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem) || typeof (rawItem as Record<string, unknown>).command !== 'string' || !(rawItem as Record<string, unknown>).command) {
        hasFail = true;
        outputs[idx] = `[FAIL(1) 0ms] cmd-${idx + 1}\n命令项必须包含非空字符串 command`;
        continue;
      }
      const item = rawItem as { name?: string; command: string; cwd?: string; timeoutSec?: number };
      const label = (typeof item.name === 'string' && item.name) || `cmd-${idx + 1}`;
      const remaining = deadline - Date.now();
      if (remaining < 1000) {
        outputs[idx] = `[SKIP] ${label}: 达到 170s 共享预算`;
        continue;
      }
      let cmdCwd: string;
      try {
        cmdCwd = item.cwd ? resolveInside(cwd, item.cwd) : cwd;
      } catch (err) {
        hasFail = true;
        outputs[idx] = `[FAIL(1) 0ms] ${label}\n${err instanceof Error ? err.message : '非法目录'}`;
        continue;
      }
      const itemTimeoutMs = item.timeoutSec !== undefined ? clampInt(item.timeoutSec, 60, 1, 170) * 1000 : defaultTimeoutMs;
      const timeout = Math.min(remaining, itemTimeoutMs);
      const t0 = Date.now();
      const res = await runShellCommand(item.command, cmdCwd, timeout);
      const durMs = Date.now() - t0;
      if (res.code !== 0) hasFail = true;
      if (res.code === 0 && outputMode === 'compact') {
        outputs[idx] = `[PASS ${durMs}ms] ${label}`;
      } else {
        const trimmed = res.output.trim();
        outputs[idx] = `[${res.code === 0 ? 'PASS' : `FAIL(${res.code})`} ${durMs}ms] ${label}\n${fitUtf8(trimmed, 2200)}`;
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, commands.length) }, () => worker()));
  return { content: [{ type: 'text', text: fitUtf8(outputs.join('\n\n')) }], isError: hasFail };
}

export const FAST_TOOL_DEFINITIONS: McpToolDefinition[] = [
  {
    name: 'prism_batch_search',
    title: 'Prism Batch Search',
    description: '单次并发执行最多 16 条异构只读搜索（text、regex、glob 及只读 git 子命令），严格限流 <=8.5KB。',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        cwd: { type: 'string', description: '目标工作区绝对路径' },
        maxChars: { type: 'number' },
        queries: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['text', 'regex', 'glob', 'git'] },
              pattern: { type: 'string' },
              path: { type: 'string' },
              maxResults: { type: 'number' },
              caseSensitive: { type: 'boolean' }
            },
            required: ['type', 'pattern']
          }
        }
      },
      required: ['cwd', 'queries']
    }
  },
  {
    name: 'prism_quick_outline',
    title: 'Prism Quick Outline',
    description: '批量提取最多 30 个大文件的符号与章节行号大纲，配合内置 read_file 精读。',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        cwd: { type: 'string' },
        paths: { type: 'array', items: { type: 'string' } }
      },
      required: ['cwd', 'paths']
    }
  },
  {
    name: 'prism_read_slices',
    title: 'Prism Read Slices',
    description: '同一次调用批量取大纲并附带读取少量精确行段（格式 path:start-end）。',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        cwd: { type: 'string' },
        outlines: { type: 'array', items: { type: 'string' } },
        lineRanges: { type: 'array', items: { type: 'string' } }
      },
      required: ['cwd']
    }
  },
  {
    name: 'prism_apply_edits',
    title: 'Prism Apply Edits',
    description: '跨多文件原子编辑（失败自动回滚），支持 dryRun、bestEffort 与落盘后内联 verify 校验。',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        cwd: { type: 'string' },
        dryRun: { type: 'boolean' },
        bestEffort: { type: 'boolean' },
        verify: { type: 'string' },
        verifyTimeoutSec: { type: 'number' },
        edits: { type: 'array', items: { type: 'object' } }
      },
      required: ['cwd', 'edits']
    }
  },
  {
    name: 'prism_run_checks',
    title: 'Prism Run Checks',
    description: '并发运行多条非交互检查命令（共享 170s 预算，compact 模式折叠通过日志只留失败根因）。',
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        cwd: { type: 'string' },
        concurrency: { type: 'number' },
        outputMode: { type: 'string', enum: ['compact', 'full'] },
        timeoutSec: { type: 'number' },
        commands: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              command: { type: 'string' },
              cwd: { type: 'string' },
              timeoutSec: { type: 'number' }
            },
            required: ['command']
          }
        }
      },
      required: ['cwd', 'commands']
    }
  }
];
