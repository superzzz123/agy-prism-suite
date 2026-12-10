// 统一跨平台 agy CLI 探测、Windows .cmd shim 解包与可用性缓存（供自动命名、桌宠、思考摘要与设置页共用）

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, posix, win32 } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import type { AgyCliStatus } from '../shared/types.js';

export interface ResolvedAgyInvocation {
  command: string;
  prefixArgs: string[];
  resolvedPath: string;
  version: string;
}

export interface ResolveAgyCliOptions {
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  homeDir?: string;
  execPath?: string;
  forceRefresh?: boolean;
  /** 显式控制是否读写模块级缓存与单飞表；未传时仅在未注入自定义测试桩时启用。 */
  useCache?: boolean;
  timeoutMs?: number;
  existsSyncImpl?: (path: string) => boolean;
  readFileSyncImpl?: (path: string, encoding: BufferEncoding) => string;
  execFileSyncImpl?: (
    command: string,
    args: readonly string[],
    options: {
      env?: NodeJS.ProcessEnv;
      timeout?: number;
      encoding?: BufferEncoding;
      stdio?: ['ignore', 'pipe', 'pipe'];
      windowsHide?: boolean;
    }
  ) => string;
  execFileAsyncImpl?: (
    command: string,
    args: readonly string[],
    options: {
      env?: NodeJS.ProcessEnv;
      timeout?: number;
      encoding?: BufferEncoding;
      windowsHide?: boolean;
    }
  ) => Promise<string>;
}

interface AgyCliCacheEntry {
  cacheKey: string;
  checkedAtMs: number;
  invocation: ResolvedAgyInvocation | null;
}

const POSITIVE_CACHE_TTL_MS = 60_000;
const NEGATIVE_CACHE_TTL_MS = 60_000;
let cachedResult: AgyCliCacheEntry | null = null;
let inFlightAsync: { cacheKey: string; seq: number; promise: Promise<ResolvedAgyInvocation | null> } | null = null;
let probeSeq = 0;
let appliedSeq = 0;

export function clearAgyCliCache(): void {
  probeSeq++;
  appliedSeq = probeSeq;
  cachedResult = null;
  inFlightAsync = null;
}

function buildCacheKey(env: NodeJS.ProcessEnv, platform: NodeJS.Platform, homeDir: string, execPath: string): string {
  return `${platform}\0${homeDir}\0${execPath}\0${env.AGY_BIN ?? ''}\0${env.PATH ?? env.Path ?? ''}\0${env.LOCALAPPDATA ?? ''}\0${env.APPDATA ?? ''}`;
}

/**
 * 解析 Windows npm/shim `.cmd`/`.bat` 文件指向的底层 Node 脚本或 .exe，
 * 避免 Node 22 直接 spawn `.cmd` 抛 EINVAL 或因启用 shell: true 破坏 JSON 参数引号。
 */
export function resolveWindowsCmdShim(
  cmdPath: string,
  deps?: {
    execPath?: string;
    existsSyncImpl?: (path: string) => boolean;
    readFileSyncImpl?: (path: string, encoding: BufferEncoding) => string;
  }
): { command: string; prefixArgs: string[] } | null {
  const exists = deps?.existsSyncImpl ?? existsSync;
  const read = deps?.readFileSyncImpl ?? readFileSync;
  const nodeExec = deps?.execPath ?? process.execPath;
  try {
    if (!exists(cmdPath)) return null;
    const raw = read(cmdPath, 'utf8');
    const dir = win32.dirname(cmdPath);
    const scriptMatch =
      /"%dp0%\\([^"\r\n]+\.(?:m?js|cjs))"/i.exec(raw) ??
      /"%~dp0\\?([^"\r\n]+\.(?:m?js|cjs))"/i.exec(raw);
    if (scriptMatch) {
      const target = win32.resolve(dir, scriptMatch[1]);
      if (exists(target)) {
        return { command: nodeExec, prefixArgs: [target] };
      }
    }
    const exeMatch = /"%~?dp0\\?([^"\r\n]+\.exe)"/i.exec(raw);
    if (exeMatch) {
      const target = win32.resolve(dir, exeMatch[1]);
      if (exists(target)) {
        return { command: target, prefixArgs: [] };
      }
    }
  } catch {
    // 忽略解析失败
  }
  return null;
}

function isExplicitPath(candidate: string, platform: NodeJS.Platform): boolean {
  if (!candidate) return false;
  if (platform === 'win32') {
    return /^[A-Za-z]:[\\/]/.test(candidate) || candidate.startsWith('\\\\') || candidate.includes('\\') || candidate.includes('/');
  }
  return isAbsolute(candidate) || candidate.includes('/');
}

function extractVersionLine(raw: unknown): string {
  const text = String(raw ?? '').trim();
  if (!text) return 'available';
  const line = text.split(/\r?\n/).map((s) => s.trim()).find(Boolean) ?? 'available';
  return line.slice(0, 64);
}

function probeCandidateInvocation(
  inv: { command: string; prefixArgs: string[]; resolvedPath: string },
  env: NodeJS.ProcessEnv,
  timeoutMs: number,
  runExec: NonNullable<ResolveAgyCliOptions['execFileSyncImpl']>
): ResolvedAgyInvocation | null {
  try {
    const out = runExec(inv.command, [...inv.prefixArgs, '--version'], {
      env,
      timeout: timeoutMs,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });
    return {
      command: inv.command,
      prefixArgs: inv.prefixArgs,
      resolvedPath: inv.resolvedPath,
      version: extractVersionLine(out)
    };
  } catch {
    return null;
  }
}

function defaultExecFileAsync(
  command: string,
  args: readonly string[],
  options: {
    env?: NodeJS.ProcessEnv;
    timeout?: number;
    encoding?: BufferEncoding;
    windowsHide?: boolean;
  }
): Promise<string> {
  return new Promise((resolvePromise, rejectPromise) => {
    let settled = false;
    let stdout = '';
    const finish = (err: Error | null, out?: string) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      if (err) rejectPromise(err);
      else resolvePromise(out ?? '');
    };
    const child = spawn(command, [...args], {
      env: options.env,
      // stderr 必须忽略而非 pipe：未消费的管道在高错误输出时会填满 OS 缓冲区导致子进程阻塞至超时。
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: options.windowsHide ?? true
    });
    const timer =
      options.timeout && options.timeout > 0
        ? setTimeout(() => {
            try { child.stdout?.destroy(); } catch { /* ignore */ }
            try { child.kill(); } catch { /* ignore */ }
            finish(new Error('ETIMEDOUT'));
          }, options.timeout)
        : null;
    child.stdout?.setEncoding(options.encoding ?? 'utf8');
    child.stdout?.on('error', () => { /* 超时销毁读端时忽略流错误 */ });
    child.stdout?.on('data', (chunk: string) => {
      if (stdout.length < 256 * 1024) stdout += chunk;
    });
    child.on('error', (err) => finish(err));
    child.on('close', (code) => {
      if (code === 0) finish(null, stdout);
      else finish(new Error(`exit ${String(code)}`));
    });
  });
}

async function probeCandidateInvocationAsync(
  inv: { command: string; prefixArgs: string[]; resolvedPath: string },
  env: NodeJS.ProcessEnv,
  timeoutMs: number,
  runExecAsync: NonNullable<ResolveAgyCliOptions['execFileAsyncImpl']>
): Promise<ResolvedAgyInvocation | null> {
  try {
    const out = await runExecAsync(inv.command, [...inv.prefixArgs, '--version'], {
      env,
      timeout: timeoutMs,
      encoding: 'utf8',
      windowsHide: true
    });
    return {
      command: inv.command,
      prefixArgs: inv.prefixArgs,
      resolvedPath: inv.resolvedPath,
      version: extractVersionLine(out)
    };
  } catch {
    return null;
  }
}

function buildWindowsRawPaths(env: NodeJS.ProcessEnv, home: string, execPath: string): string[] {
  const localAppData = env.LOCALAPPDATA?.trim() || win32.join(home, 'AppData', 'Local');
  const appData = env.APPDATA?.trim() || win32.join(home, 'AppData', 'Roaming');
  const nodeBinDir = execPath ? win32.dirname(execPath) : '';
  return [
    env.AGY_BIN?.trim(),
    win32.join(localAppData, 'agy', 'bin', 'agy.exe'),
    win32.join(home, '.local', 'bin', 'agy.exe'),
    win32.join(home, '.local', 'bin', 'agy.cmd'),
    win32.join(home, '.agy', 'bin', 'agy.exe'),
    win32.join(appData, 'npm', 'agy.cmd'),
    ...(nodeBinDir ? [win32.join(nodeBinDir, 'agy.exe'), win32.join(nodeBinDir, 'agy.cmd')] : []),
    win32.join(localAppData, 'Programs', 'Antigravity', 'resources', 'app', 'bin', 'agy.cmd')
  ].filter((p): p is string => Boolean(p));
}

function finalizeWindowsInvocations(
  rawPaths: readonly string[],
  execPath: string,
  exists: (p: string) => boolean,
  read: (p: string, enc: BufferEncoding) => string
): Array<{ command: string; prefixArgs: string[]; resolvedPath: string }> {
  const out: Array<{ command: string; prefixArgs: string[]; resolvedPath: string }> = [];
  const seen = new Set<string>();
  const pushUnique = (item: { command: string; prefixArgs: string[]; resolvedPath: string }) => {
    const sig = `${item.command}\0${item.prefixArgs.join('\0')}`;
    if (!seen.has(sig)) {
      seen.add(sig);
      out.push(item);
    }
  };

  for (const candidate of rawPaths) {
    const explicit = isExplicitPath(candidate, 'win32');
    if (explicit && !exists(candidate)) continue;
    const lower = candidate.toLowerCase();
    if (lower.endsWith('.cmd') || lower.endsWith('.bat')) {
      const unwrapped = resolveWindowsCmdShim(candidate, {
        execPath,
        existsSyncImpl: exists,
        readFileSyncImpl: read
      });
      if (unwrapped) {
        pushUnique({ ...unwrapped, resolvedPath: candidate });
      }
      continue;
    }
    pushUnique({ command: candidate, prefixArgs: [], resolvedPath: candidate });
  }

  pushUnique({ command: 'agy.exe', prefixArgs: [], resolvedPath: 'agy.exe' });
  return out;
}

function collectWindowsInvocations(
  env: NodeJS.ProcessEnv,
  home: string,
  execPath: string,
  exists: (p: string) => boolean,
  read: (p: string, enc: BufferEncoding) => string,
  runExec: NonNullable<ResolveAgyCliOptions['execFileSyncImpl']>
): Array<{ command: string; prefixArgs: string[]; resolvedPath: string }> {
  const rawPaths = buildWindowsRawPaths(env, home, execPath);
  try {
    const whereOut = runExec('where.exe', ['agy'], {
      env,
      timeout: 1500,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });
    for (const line of String(whereOut).split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      rawPaths.push(line);
    }
  } catch {
    // PATH 中未找到或 where.exe 不可用
  }
  return finalizeWindowsInvocations(rawPaths, execPath, exists, read);
}

async function collectWindowsInvocationsAsync(
  env: NodeJS.ProcessEnv,
  home: string,
  execPath: string,
  exists: (p: string) => boolean,
  read: (p: string, enc: BufferEncoding) => string,
  runExecAsync: NonNullable<ResolveAgyCliOptions['execFileAsyncImpl']>
): Promise<Array<{ command: string; prefixArgs: string[]; resolvedPath: string }>> {
  const rawPaths = buildWindowsRawPaths(env, home, execPath);
  try {
    const whereOut = await runExecAsync('where.exe', ['agy'], {
      env,
      timeout: 1500,
      encoding: 'utf8',
      windowsHide: true
    });
    for (const line of String(whereOut).split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      rawPaths.push(line);
    }
  } catch {
    // PATH 中未找到或 where.exe 不可用
  }
  return finalizeWindowsInvocations(rawPaths, execPath, exists, read);
}

function collectPosixInvocations(
  env: NodeJS.ProcessEnv,
  home: string,
  execPath: string,
  exists: (p: string) => boolean
): Array<{ command: string; prefixArgs: string[]; resolvedPath: string }> {
  const nodeBinDir = execPath ? posix.dirname(execPath) : '';
  const rawCandidates = [
    env.AGY_BIN?.trim(),
    posix.join(home, '.local', 'bin', 'agy'),
    posix.join(home, '.agy', 'bin', 'agy'),
    posix.join(home, '.volta', 'bin', 'agy'),
    posix.join(home, '.npm-global', 'bin', 'agy'),
    ...(nodeBinDir ? [posix.join(nodeBinDir, 'agy')] : []),
    '/opt/homebrew/bin/agy',
    '/usr/local/bin/agy',
    '/Applications/Antigravity.app/Contents/Resources/app/bin/agy',
    'agy'
  ].filter((p): p is string => Boolean(p));

  const out: Array<{ command: string; prefixArgs: string[]; resolvedPath: string }> = [];
  const seen = new Set<string>();
  for (const candidate of rawCandidates) {
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    // 绝对/显式路径先用 existsSync 过滤，避免在不存在路径上触发冗余子进程探测；同时保留 PATH 名称回退。
    if (isExplicitPath(candidate, 'darwin') && !exists(candidate)) continue;
    out.push({ command: candidate, prefixArgs: [], resolvedPath: candidate });
  }
  return out;
}

/** 跨平台探测可用 agy CLI 调用方式（支持 AGY_BIN、常见用户目录、Node 同级目录与 Windows .cmd 解包）。 */
export function resolveAgyCliInvocation(options: ResolveAgyCliOptions = {}): ResolvedAgyInvocation | null {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const home = options.homeDir ?? homedir();
  const execPath = options.execPath ?? process.execPath;
  const exists = options.existsSyncImpl ?? existsSync;
  const read = options.readFileSyncImpl ?? readFileSync;
  const runExec: NonNullable<ResolveAgyCliOptions['execFileSyncImpl']> =
    options.execFileSyncImpl ??
    ((command, args, opts) => execFileSync(command, args, { ...opts, encoding: 'utf8' }));
  const timeoutMs = options.timeoutMs ?? 2000;
  const useCache =
    options.useCache ??
    (!options.existsSyncImpl &&
      !options.readFileSyncImpl &&
      !options.execFileSyncImpl &&
      !options.execFileAsyncImpl);
  const cacheKey = buildCacheKey(env, platform, home, execPath);
  const now = Date.now();

  if (useCache && !options.forceRefresh && cachedResult && cachedResult.cacheKey === cacheKey) {
    const ttl = cachedResult.invocation ? POSITIVE_CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS;
    if (now - cachedResult.checkedAtMs < ttl) {
      const inv = cachedResult.invocation;
      if (!inv || !isExplicitPath(inv.resolvedPath, platform) || exists(inv.resolvedPath)) {
        return inv;
      }
    }
  }

  const seq = useCache ? ++probeSeq : 0;
  const probes =
    platform === 'win32'
      ? collectWindowsInvocations(env, home, execPath, exists, read, runExec)
      : collectPosixInvocations(env, home, execPath, exists);

  let found: ResolvedAgyInvocation | null = null;
  for (const probe of probes) {
    const verified = probeCandidateInvocation(probe, env, timeoutMs, runExec);
    if (verified) {
      found = verified;
      break;
    }
  }

  if (useCache && seq >= appliedSeq) {
    appliedSeq = seq;
    cachedResult = { cacheKey, checkedAtMs: Date.now(), invocation: found };
  }
  return found;
}

/** 异步单飞跨平台探测 agy CLI，避免阻塞 MCP Server 与 Sidecar 主事件循环。 */
export async function resolveAgyCliInvocationAsync(
  options: ResolveAgyCliOptions = {}
): Promise<ResolvedAgyInvocation | null> {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const home = options.homeDir ?? homedir();
  const execPath = options.execPath ?? process.execPath;
  const exists = options.existsSyncImpl ?? existsSync;
  const read = options.readFileSyncImpl ?? readFileSync;
  const runExecAsync = options.execFileAsyncImpl ?? defaultExecFileAsync;
  const timeoutMs = options.timeoutMs ?? 2000;
  const useCache =
    options.useCache ??
    (!options.existsSyncImpl &&
      !options.readFileSyncImpl &&
      !options.execFileSyncImpl &&
      !options.execFileAsyncImpl);
  const cacheKey = buildCacheKey(env, platform, home, execPath);
  const now = Date.now();

  if (useCache && !options.forceRefresh && cachedResult && cachedResult.cacheKey === cacheKey) {
    const ttl = cachedResult.invocation ? POSITIVE_CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS;
    if (now - cachedResult.checkedAtMs < ttl) {
      const inv = cachedResult.invocation;
      if (!inv || !isExplicitPath(inv.resolvedPath, platform) || exists(inv.resolvedPath)) {
        return inv;
      }
    }
  }

  if (useCache && !options.forceRefresh && inFlightAsync && inFlightAsync.cacheKey === cacheKey) {
    return inFlightAsync.promise;
  }

  const seq = useCache ? ++probeSeq : 0;
  const task = (async (): Promise<ResolvedAgyInvocation | null> => {
    const probes =
      platform === 'win32'
        ? await collectWindowsInvocationsAsync(env, home, execPath, exists, read, runExecAsync)
        : collectPosixInvocations(env, home, execPath, exists);
    let found: ResolvedAgyInvocation | null = null;
    for (const probe of probes) {
      const verified = await probeCandidateInvocationAsync(probe, env, timeoutMs, runExecAsync);
      if (verified) {
        found = verified;
        break;
      }
    }
    if (useCache && seq >= appliedSeq) {
      appliedSeq = seq;
      cachedResult = { cacheKey, checkedAtMs: Date.now(), invocation: found };
    }
    return found;
  })();

  if (useCache) {
    const entry = { cacheKey, seq, promise: task };
    inFlightAsync = entry;
    void task.finally(() => {
      if (inFlightAsync === entry) inFlightAsync = null;
    });
  }
  return task;
}

/** 供设置页与诊断面板展示的本机 agy CLI 可用性状态（同步版）。 */
export function probeAgyCliStatus(options: ResolveAgyCliOptions = {}): AgyCliStatus {
  const inv = resolveAgyCliInvocation(options);
  return {
    available: Boolean(inv),
    ...(inv ? { path: inv.resolvedPath, version: inv.version } : {}),
    checkedAtMs: Date.now()
  };
}

/** 供 MCP Server 异步构建仪表盘使用的本机 agy CLI 可用性状态（非阻塞 + 单飞去重）。 */
export async function probeAgyCliStatusAsync(options: ResolveAgyCliOptions = {}): Promise<AgyCliStatus> {
  const inv = await resolveAgyCliInvocationAsync(options);
  return {
    available: Boolean(inv),
    ...(inv ? { path: inv.resolvedPath, version: inv.version } : {}),
    checkedAtMs: Date.now()
  };
}

/** 构造缺失 agy CLI 时的明确错误说明（保留原始中文核心词以兼容既有审计与测试）。 */
export function formatMissingAgyCliError(locale?: string): string {
  return pickLocaleText(
    locale,
    '未找到本机 agy CLI 可执行文件（请安装 Antigravity CLI 并确保 agy 位于 PATH / ~/.local/bin / /opt/homebrew/bin，或设置 AGY_BIN 环境变量后重启 Antigravity）',
    'Local agy CLI executable not found (install Antigravity CLI and ensure agy is in PATH / ~/.local/bin / /opt/homebrew/bin, or set AGY_BIN and restart Antigravity)'
  );
}
