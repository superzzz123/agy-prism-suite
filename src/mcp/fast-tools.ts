import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { compressCheckOutput, compressGitDiff } from '../core/output-compressor.js';
import { loadSettings, resolveDataDir } from '../shared/settings.js';
import type { McpToolDefinition, McpToolResult } from './protocol.js';

export interface FastToolExecOptions { outputCompressionEnabled?: boolean; }

function resolveOutputCompressionEnabled(options?: FastToolExecOptions): boolean {
  if (typeof options?.outputCompressionEnabled === 'boolean') return options.outputCompressionEnabled;
  return loadSettings(resolveDataDir()).performance.outputCompressionEnabled;
}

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
const FORBIDDEN_GIT_FLAGS = /(^|\s)(-[cC]|--config|--config-env|--exec|--upload-pack|--receive-pack|--ext-diff|--textconv|--git-dir|--work-tree|--output|[;&|`$<>])(\s|$|=)/;
const FORBIDDEN_GIT_BRANCH_TAG_WRITE_FLAGS = /(^|\s)(-[dDmMcCfFasu]|--delete|--move|--copy|--force|--edit-description|--set-upstream-to|--unset-upstream|--annotate|--sign|--create-reflog|--message|-m)(\s|$|=)/;

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(num)));
}

function isWithinDir(baseRealDir: string, candidateRealPath: string): boolean {
  const rel = relative(baseRealDir, candidateRealPath);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function assertSafeCwd(cwdArg: unknown): string {
  const raw = typeof cwdArg === 'string' ? cwdArg.trim() : '';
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

  // 对已存在目标直接解析真实路径；对尚待新建文件，向上查找最近已存在祖先并验证不越出 cwd 牢笼
  let probe = candidate;
  const tailSegments: string[] = [];
  while (!existsSync(probe)) {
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

function fitUtf8(text: string, maxBytes = MAX_OUTPUT_BYTES): string {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return text;
  const headBytes = Math.floor(maxBytes * 0.42);
  const tailBytes = Math.floor(maxBytes * 0.52);
  const buf = Buffer.from(text, 'utf8');
  const head = buf.subarray(0, headBytes).toString('utf8');
  const tail = buf.subarray(buf.length - tailBytes).toString('utf8');
  return `${head}\n...[truncated ${buf.length - maxBytes} bytes]...\n${tail}`;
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
  },
  outputCompressionEnabled: boolean
): Promise<string> {
  const limit = clampInt(q.maxResults, 30, 1, 80);
  let searchBase: string;
  try {
    searchBase = q.path ? resolveInside(cwd, q.path) : cwd;
  } catch (err) {
    return `[path error] ${err instanceof Error ? err.message : String(err)}`;
  }

  if (q.type === 'git') {
    const parts = q.pattern.trim().split(/\s+/).filter(Boolean);
    const sub = parts[0] || '';
    const hasWriteSubFlag =
      (sub === 'branch' || sub === 'tag') &&
      (FORBIDDEN_GIT_BRANCH_TAG_WRITE_FLAGS.test(q.pattern) ||
        parts.slice(1).some((arg) => !arg.startsWith('-') && !['--list', '-l'].includes(parts[1] || '')));
    if (!READONLY_GIT_CMDS.has(sub) || FORBIDDEN_GIT_FLAGS.test(q.pattern) || hasWriteSubFlag) {
      return `[git 拦截] 仅允许只读 git 子命令且禁止危险参数：${q.pattern}`;
    }
    try {
      const { stdout } = await execFileAsync(
        'git',
        ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'diff.external=', '-c', 'gpg.program=false', '--no-pager', sub,
          ...(['diff', 'show', 'log'].includes(sub) ? ['--no-ext-diff', '--no-textconv'] : []), ...parts.slice(1)],
        {
          cwd: searchBase,
          timeout: 10_000,
          maxBuffer: 1_500_000,
          env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
          windowsHide: true
        }
      );
      if (outputCompressionEnabled && (sub === 'diff' || sub === 'show') && stdout.includes('diff --git ')) {
        const compressed = compressGitDiff(stdout, 6000);
        if (compressed.droppedLines > 0 || compressed.truncated || stdout.length > 6000) {
          return compressed.compressed.trim() || '(无输出)';
        }
      }
      return stdout.trim() || '(无输出)';
    } catch (err) {
      return `[git error] ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  if (q.type === 'glob') {
    const rx = globToRegex(q.pattern);
    const files = walkFilesSimple(searchBase, 4000)
      .map((f) => relative(searchBase, f).replace(/\\/g, '/'))
      .filter((rel) => rx.test(rel) || rel.toLowerCase().includes(q.pattern.toLowerCase().replace(/\*/g, '')))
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

export async function handleBatchSearch(args: Record<string, unknown>, options?: FastToolExecOptions): Promise<McpToolResult> {
  const outputCompressionEnabled = resolveOutputCompressionEnabled(options);
  const cwd = assertSafeCwd(args.cwd);
  const queries = Array.isArray(args.queries) ? args.queries.slice(0, 16) : [];
  if (queries.length === 0) {
    return { content: [{ type: 'text', text: 'queries 不能为空' }], isError: true };
  }

  const results = await Promise.all(
    queries.map(async (q, i) => {
      const item = q as { type: 'text' | 'regex' | 'glob' | 'git'; pattern: string; path?: string; maxResults?: number; caseSensitive?: boolean };
      const body = await runSingleQuery(cwd, item, outputCompressionEnabled);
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
      const end = Math.min(lines.length, Math.max(start, Number.parseInt(eRaw, 10) || start + 40));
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

export async function handleRunChecks(args: Record<string, unknown>, options?: FastToolExecOptions): Promise<McpToolResult> {
  const outputCompressionEnabled = resolveOutputCompressionEnabled(options);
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
      const item = commands[idx] as { name?: string; command: string; cwd?: string; timeoutSec?: number };
      const label = item.name || `cmd-${idx + 1}`;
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
        // 短输出保持兼容；长日志先保留根因，再由字节预算兜底。
        const compressed = outputCompressionEnabled && (trimmed.length > 600 || trimmed.split('\n').length > 20)
          ? compressCheckOutput(res.output, 2200).compressed.trim() : '';
        outputs[idx] = `[${res.code === 0 ? 'PASS' : `FAIL(${res.code})`} ${durMs}ms] ${label}\n${fitUtf8(compressed || trimmed, 2200)}`;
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
