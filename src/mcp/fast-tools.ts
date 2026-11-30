import { execFile, spawn } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import type { McpToolDefinition, McpToolResult } from './protocol.js';

const execFileAsync = promisify(execFile);

const MAX_OUTPUT_BYTES = 8500;
const SHARED_CHECKS_BUDGET_MS = 170_000;
const SKIP_WALK_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', 'target', '.next', '.venv', '__pycache__']);
const READONLY_GIT_CMDS = new Set([
  'status', 'log', 'diff', 'show', 'branch', 'tag', 'rev-parse', 'ls-files', 'blame', 'grep', 'shortlog', 'describe'
]);
const FORBIDDEN_GIT_FLAGS = /(^|\s)(-c|--config|--ext-diff|--textconv|--git-dir|--work-tree|--output|[;&|`$<>])(\s|$|=)/;

function fitUtf8(text: string, maxBytes = MAX_OUTPUT_BYTES): string {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return text;
  const headBytes = Math.floor(maxBytes * 0.42);
  const tailBytes = Math.floor(maxBytes * 0.52);
  const buf = Buffer.from(text, 'utf8');
  const head = buf.subarray(0, headBytes).toString('utf8');
  const tail = buf.subarray(buf.length - tailBytes).toString('utf8');
  return `${head}\n...[truncated ${buf.length - maxBytes} bytes]...\n${tail}`;
}

function assertSafeCwd(cwdArg: unknown): string {
  const cwd = typeof cwdArg === 'string' && cwdArg.trim() ? resolve(cwdArg.trim()) : '';
  if (!cwd || !isAbsolute(cwd) || !existsSync(cwd)) {
    throw new Error('必须提供存在的绝对路径 cwd');
  }
  return cwd;
}

function resolveInside(cwd: string, targetPath: string): string {
  const abs = isAbsolute(targetPath) ? resolve(targetPath) : resolve(cwd, targetPath);
  return abs;
}

function walkFilesSimple(root: string, maxFiles = 2000): string[] {
  const out: string[] = [];
  const stack = [root];
  while (stack.length > 0 && out.length < maxFiles) {
    const cur = stack.pop()!;
    let entries: string[];
    try {
      entries = readdirSync(cur);
    } catch {
      continue;
    }
    for (const name of entries) {
      if (SKIP_WALK_DIRS.has(name)) continue;
      const full = join(cur, name);
      try {
        const st = statSync(full);
        if (st.isDirectory()) stack.push(full);
        else if (st.isFile() && st.size <= 2_000_000) out.push(full);
      } catch {
        // 忽略无权访问条目
      }
      if (out.length >= maxFiles) break;
    }
  }
  return out;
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
  const limit = Math.min(80, Math.max(1, Number(q.maxResults ?? 30)));
  const searchBase = q.path ? resolveInside(cwd, q.path) : cwd;

  if (q.type === 'git') {
    const parts = q.pattern.trim().split(/\s+/).filter(Boolean);
    const sub = parts[0] || '';
    if (!READONLY_GIT_CMDS.has(sub) || FORBIDDEN_GIT_FLAGS.test(q.pattern)) {
      return `[git 拦截] 仅允许只读 git 子命令且禁止危险参数：${q.pattern}`;
    }
    try {
      const { stdout } = await execFileAsync(
        'git',
        ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'diff.external=', '-c', 'gpg.program=false', '--no-pager', ...parts],
        {
          cwd: searchBase,
          timeout: 10_000,
          maxBuffer: 1_500_000,
          env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
          windowsHide: true
        }
      );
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
    const lines = stdout
      .split('\n')
      .filter(Boolean)
      .slice(0, limit)
      .map((l) => l.replace(`${cwd}/`, ''));
    return lines.length > 0 ? lines.join('\n') : '(无匹配)';
  } catch (err) {
    const code = (err as { code?: number | string })?.code;
    if (code === 1) return '(无匹配)';
    // 回退纯 Node 扫描
    const files = walkFilesSimple(searchBase, 1500);
    const hits: string[] = [];
    const rx = q.type === 'regex' ? new RegExp(q.pattern, q.caseSensitive === false ? 'i' : '') : null;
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
            hits.push(`${relative(cwd, file)}:${i + 1}:${line.trim().slice(0, 180)}`);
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
      const item = q as { type: 'text' | 'regex' | 'glob' | 'git'; pattern: string; path?: string; maxResults?: number; caseSensitive?: boolean };
      const body = await runSingleQuery(cwd, item);
      return `=== [${i + 1}] ${item.type}: ${item.pattern} ===\n${body}`;
    })
  );

  const budget = Math.min(MAX_OUTPUT_BYTES, Math.max(800, Number(args.maxChars ?? MAX_OUTPUT_BYTES)));
  const perSection = Math.max(300, Math.floor(budget / results.length));
  const merged = results.map((r) => fitUtf8(r, perSection)).join('\n\n');
  return { content: [{ type: 'text', text: fitUtf8(merged, budget) }] };
}

function extractSymbols(filePath: string): string {
  const text = readFileSync(filePath, 'utf8');
  const lines = text.split('\n');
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
    const line = lines[i];
    for (const rx of patterns) {
      const m = rx.exec(line);
      if (m) {
        symbols.push(`L${i + 1}: ${line.trim().slice(0, 100)}`);
        break;
      }
    }
    if (symbols.length >= 90) break;
  }

  return `${filePath} (${lines.length} lines)\n${symbols.length > 0 ? symbols.map((s) => `  ${s}`).join('\n') : '  (未检测到顶层符号)'}`;
}

export function handleQuickOutline(args: Record<string, unknown>): McpToolResult {
  const cwd = assertSafeCwd(args.cwd);
  const paths = Array.isArray(args.paths) ? args.paths.slice(0, 30) : [];
  if (paths.length === 0) {
    return { content: [{ type: 'text', text: 'paths 不能为空' }], isError: true };
  }

  const out: string[] = [];
  for (const p of paths) {
    const abs = resolveInside(cwd, String(p));
    if (!existsSync(abs)) {
      out.push(`${p}: [文件不存在]`);
      continue;
    }
    out.push(extractSymbols(abs));
  }
  return { content: [{ type: 'text', text: fitUtf8(out.join('\n\n')) }] };
}

export function handleReadSlices(args: Record<string, unknown>): McpToolResult {
  const cwd = assertSafeCwd(args.cwd);
  const outlines = Array.isArray(args.outlines) ? args.outlines.slice(0, 20) : [];
  const lineRanges = Array.isArray(args.lineRanges) ? args.lineRanges.slice(0, 12) : [];
  const sections: string[] = [];

  for (const p of outlines) {
    const abs = resolveInside(cwd, String(p));
    sections.push(existsSync(abs) ? extractSymbols(abs) : `${p}: [不存在]`);
  }

  for (const spec of lineRanges) {
    const str = String(spec);
    const colon = str.lastIndexOf(':');
    if (colon <= 0) continue;
    const filePart = str.slice(0, colon);
    const rangePart = str.slice(colon + 1);
    const abs = resolveInside(cwd, filePart);
    if (!existsSync(abs)) {
      sections.push(`${filePart}: [不存在]`);
      continue;
    }
    const lines = readFileSync(abs, 'utf8').split('\n');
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
    const child = spawn('sh', ['-c', command], {
      cwd,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }
    });
    const chunks: Buffer[] = [];
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        if (child.pid) process.kill(-child.pid, 'SIGTERM');
      } catch {
        child.kill('SIGTERM');
      }
      setTimeout(() => {
        try {
          if (child.pid) process.kill(-child.pid, 'SIGKILL');
        } catch {
          child.kill('SIGKILL');
        }
      }, 400);
    }, timeoutMs);

    child.stdout?.on('data', (d: Buffer) => chunks.push(d));
    child.stderr?.on('data', (d: Buffer) => chunks.push(d));
    child.on('close', (code) => {
      clearTimeout(timer);
      const output = Buffer.concat(chunks)
        .toString('utf8')
        .replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
      resolvePromise({ code: code ?? (timedOut ? 124 : 1), output, timedOut });
    });
  });
}

export async function handleApplyEdits(args: Record<string, unknown>): Promise<McpToolResult> {
  const cwd = assertSafeCwd(args.cwd);
  const rawEdits = typeof args.edits === 'string' ? JSON.parse(args.edits) : args.edits;
  if (!Array.isArray(rawEdits) || rawEdits.length === 0) {
    return { content: [{ type: 'text', text: 'edits 必须为非空数组' }], isError: true };
  }

  const dryRun = Boolean(args.dryRun);
  const bestEffort = Boolean(args.bestEffort);
  const planned: Array<{ abs: string; rel: string; nextContent: string; existed: boolean; prevContent: Buffer | null; mode: number }> = [];
  const errors: string[] = [];

  for (const item of rawEdits) {
    const ed = item as {
      path: string;
      create?: string;
      overwrite?: boolean;
      hunks?: Array<{ target: string; replacement: string; replaceAll?: boolean }>;
    };
    const abs = resolveInside(cwd, ed.path);
    const existed = existsSync(abs);

    if (typeof ed.create === 'string') {
      if (existed && !ed.overwrite) {
        errors.push(`${ed.path}: 文件已存在且未设 overwrite=true`);
        continue;
      }
      planned.push({
        abs,
        rel: ed.path,
        nextContent: ed.create,
        existed,
        prevContent: existed ? readFileSync(abs) : null,
        mode: existed ? statSync(abs).mode : 0o644
      });
      continue;
    }

    if (!existed) {
      errors.push(`${ed.path}: 目标文件不存在`);
      continue;
    }

    const prevBuf = readFileSync(abs);
    let content = prevBuf.toString('utf8');
    let failed = false;
    for (const h of ed.hunks ?? []) {
      const idx = content.indexOf(h.target);
      if (idx < 0) {
        errors.push(`${ed.path}: 未找到目标片段 "${h.target.slice(0, 60)}"`);
        failed = true;
        break;
      }
      if (h.replaceAll) {
        content = content.split(h.target).join(h.replacement);
      } else {
        const second = content.indexOf(h.target, idx + 1);
        if (second >= 0) {
          errors.push(`${ed.path}: 目标片段出现多次，请提供更多上下文或设 replaceAll=true`);
          failed = true;
          break;
        }
        content = content.slice(0, idx) + h.replacement + content.slice(idx + h.target.length);
      }
    }

    if (!failed) {
      planned.push({ abs, rel: ed.path, nextContent: content, existed: true, prevContent: prevBuf, mode: statSync(abs).mode });
    }
  }

  if (errors.length > 0 && !bestEffort) {
    return { content: [{ type: 'text', text: `校验失败（未写入任何文件）：\n${errors.join('\n')}` }], isError: true };
  }

  if (!dryRun) {
    const written: typeof planned = [];
    try {
      for (const p of planned) {
        mkdirSync(dirname(p.abs), { recursive: true });
        const tmp = `${p.abs}.prism-tmp-${process.pid}-${Date.now()}`;
        writeFileSync(tmp, p.nextContent, 'utf8');
        chmodSync(tmp, p.mode);
        renameSync(tmp, p.abs);
        written.push(p);
      }
    } catch (err) {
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
    const verifyTimeout = Math.min(60, Math.max(5, Number(args.verifyTimeoutSec ?? 45))) * 1000;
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

  const concurrency = Math.min(6, Math.max(1, Number(args.concurrency ?? 4)));
  const outputMode = args.outputMode === 'full' ? 'full' : 'compact';
  const defaultTimeoutMs = Math.min(90, Math.max(5, Number(args.timeoutSec ?? 60))) * 1000;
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
      const cmdCwd = item.cwd ? resolveInside(cwd, item.cwd) : cwd;
      const timeout = Math.min(remaining, (item.timeoutSec ? item.timeoutSec * 1000 : defaultTimeoutMs));
      const t0 = Date.now();
      const res = await runShellCommand(item.command, cmdCwd, timeout);
      const durMs = Date.now() - t0;
      if (res.code !== 0) hasFail = true;
      if (res.code === 0 && outputMode === 'compact') {
        outputs[idx] = `[PASS ${durMs}ms] ${label}`;
      } else {
        outputs[idx] = `[${res.code === 0 ? 'PASS' : `FAIL(${res.code})`} ${durMs}ms] ${label}\n${fitUtf8(res.output.trim(), 2200)}`;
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
