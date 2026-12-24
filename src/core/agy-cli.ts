// 统一跨平台 agy CLI 探测、Windows .cmd shim 解包与可用性缓存（供自动命名、桌宠、思考摘要与设置页共用）

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { pickLocaleText } from '../i18n/locale-utils.js';
import {
  buildPosixExtraCliPaths,
  buildWindowsRawCliPaths,
  getEnvValue,
  isExplicitCliPath,
  resolveExplicitCliCandidate,
  resolveWindowsCmdShim
} from '../shared/agy-cli-probe.mjs';
import type { AgyCliStatus } from '../shared/types.js';

export const OFFICIAL_AGY_MANIFEST_BASE_URL =
  'https://antigravity-cli-auto-updater-974169037036.us-central1.run.app';
export const OFFICIAL_AGY_UNIX_INSTALL_COMMAND =
  'curl -fsSL https://antigravity.google/cli/install.sh | bash';
export const OFFICIAL_AGY_WINDOWS_INSTALL_COMMAND =
  'irm https://antigravity.google/cli/install.ps1 | iex';

export interface AgyCliInstallPlan {
  platform: NodeJS.Platform;
  arch: string;
  manifestPlatform: string | null;
  manifestUrl: string | null;
  defaultInstallDir: string;
  defaultInstallPath: string;
  manualInstallCommand: string;
  canAutoInstall: boolean;
  unsupportedReason?: string;
}

export interface AgyCliPlanOptions {
  platform?: NodeJS.Platform;
  arch?: string;
  homeDir?: string;
  env?: NodeJS.ProcessEnv;
  locale?: string;
  manifestBaseUrl?: string;
  existsSyncImpl?: (p: string) => boolean;
}

function detectLinuxMusl(exists: (p: string) => boolean): boolean {
  return exists('/lib/libc.musl-x86_64.so.1') || exists('/lib/libc.musl-aarch64.so.1');
}

/** 计算当前运行环境的 agy CLI 官方安装计划、默认落盘路径与手动兜底命令（纯本地无网络请求）。 */
export function getAgyCliInstallPlan(options: AgyCliPlanOptions = {}): AgyCliInstallPlan {
  const platform = options.platform ?? process.platform;
  const arch = options.arch ?? process.arch;
  const home = options.homeDir ?? homedir();
  const env = options.env ?? process.env;
  const exists = options.existsSyncImpl ?? existsSync;
  const baseUrl = (options.manifestBaseUrl || OFFICIAL_AGY_MANIFEST_BASE_URL).replace(/\/+$/, '');
  const loc = options.locale;

  const isWin = platform === 'win32';
  const localAppData = isWin
    ? getEnvValue(env, 'LOCALAPPDATA', 'win32').trim() || `${home}\\AppData\\Local`
    : '';
  const defaultInstallDir = isWin
    ? `${localAppData.replace(/[\\/]+$/, '')}\\agy\\bin`
    : `${home.replace(/\/+$/, '')}/.local/bin`;
  const defaultInstallPath = isWin
    ? `${defaultInstallDir}\\agy.exe`
    : `${defaultInstallDir}/agy`;
  const manualInstallCommand = isWin
    ? OFFICIAL_AGY_WINDOWS_INSTALL_COMMAND
    : OFFICIAL_AGY_UNIX_INSTALL_COMMAND;

  const mappedArch = arch === 'x64' ? 'amd64' : arch === 'arm64' ? 'arm64' : '';
  if (!mappedArch) {
    return {
      platform,
      arch,
      manifestPlatform: null,
      manifestUrl: null,
      defaultInstallDir,
      defaultInstallPath,
      manualInstallCommand,
      canAutoInstall: false,
      unsupportedReason: pickLocaleText(
        loc,
        `当前 CPU 架构（${arch}）暂不支持官方一键安装，目前支持 64 位 x64 / arm64`,
        `CPU architecture (${arch}) is not supported for one-click install; 64-bit x64 / arm64 is required`
      )
    };
  }

  let manifestPlatform: string | null = null;
  if (platform === 'darwin') {
    manifestPlatform = `darwin_${mappedArch}`;
  } else if (platform === 'win32') {
    manifestPlatform = `windows_${mappedArch}`;
  } else if (platform === 'linux') {
    manifestPlatform = detectLinuxMusl(exists) ? `linux_${mappedArch}_musl` : `linux_${mappedArch}`;
  }

  if (!manifestPlatform) {
    return {
      platform,
      arch,
      manifestPlatform: null,
      manifestUrl: null,
      defaultInstallDir,
      defaultInstallPath,
      manualInstallCommand,
      canAutoInstall: false,
      unsupportedReason: pickLocaleText(
        loc,
        `当前操作系统（${platform}）暂不支持官方一键安装，目前支持 macOS、Linux 与 Windows`,
        `Operating system (${platform}) is not supported for one-click install; macOS, Linux, and Windows are supported`
      )
    };
  }

  return {
    platform,
    arch,
    manifestPlatform,
    manifestUrl: `${baseUrl}/manifests/${manifestPlatform}.json`,
    defaultInstallDir,
    defaultInstallPath,
    manualInstallCommand,
    canAutoInstall: true
  };
}

/** 为 AgyCliStatus 补充跨平台安装能力元信息（纯本地计算，零网络开销）。 */
export function attachAgyCliInstallMeta(status: AgyCliStatus, options: AgyCliPlanOptions = {}): AgyCliStatus {
  const plan = getAgyCliInstallPlan(options);
  return {
    ...status,
    platform: plan.platform,
    defaultInstallPath: plan.defaultInstallPath,
    manualInstallCommand: plan.manualInstallCommand,
    canAutoInstall: plan.canAutoInstall,
    ...(plan.unsupportedReason ? { unsupportedReason: plan.unsupportedReason } : {})
  };
}

export { resolveWindowsCmdShim };

export interface ResolvedAgyInvocation {
  command: string;
  prefixArgs: string[];
  resolvedPath: string;
  version: string;
}

/**
 * 判断探测到的 agy CLI 版本是否支持 CLI v1.6.0+ 引入的 `--no-server`（跳过 Shared Server 附着/自启）。
 * 无法识别版本号或版本低于 1.6.0 时返回 false，避免旧版 CLI 因未知参数退出。
 */
export function supportsAgyNoServerFlag(version?: string | null): boolean {
  const raw = typeof version === 'string' ? version.trim() : '';
  if (!raw) return false;
  const match = /\bv?(\d+)\.(\d+)(?:\.(\d+))?\b/.exec(raw);
  if (!match) return false;
  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  if (!Number.isFinite(major) || !Number.isFinite(minor)) return false;
  return major > 1 || (major === 1 && minor >= 6);
}

/**
 * 为 Prism 后台隔离 Worker（自动命名、桌宠问答、思考摘要、分区指令提炼）组装 agy CLI 参数：
 * 在 CLI >= 1.6.0 下自动注入 `--no-server`，彻底阻断与常驻 Shared Server 之间的双向环境变量污染。
 */
export function buildIsolatedWorkerAgyArgs(
  inv: Pick<ResolvedAgyInvocation, 'prefixArgs' | 'version'>,
  args: readonly string[]
): string[] {
  const prefix = [...inv.prefixArgs];
  if (
    supportsAgyNoServerFlag(inv.version) &&
    !prefix.includes('--no-server') &&
    !args.includes('--no-server')
  ) {
    return [...prefix, ...args, '--no-server'];
  }
  return [...prefix, ...args];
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
      stdio?: ['ignore', 'pipe', 'ignore'];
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
  checkedAtMs: number;
  invocation: ResolvedAgyInvocation | null;
}

interface InFlightEntry {
  seq: number;
  promise: Promise<ResolvedAgyInvocation | null>;
}

interface AgyCliCacheBucket {
  cached: AgyCliCacheEntry | null;
  inFlight: InFlightEntry | null;
  probeSeq: number;
  appliedSeq: number;
}

const POSITIVE_CACHE_TTL_MS = 60_000;
const NEGATIVE_CACHE_TTL_MS = 60_000;
const MAX_CACHE_BUCKETS = 32;
const MAX_STDOUT_CHARS = 256 * 1024;
const cacheBuckets = new Map<string, AgyCliCacheBucket>();

function getOrCreateBucket(cacheKey: string): AgyCliCacheBucket {
  const existing = cacheBuckets.get(cacheKey);
  if (existing) return existing;
  if (cacheBuckets.size >= MAX_CACHE_BUCKETS) {
    const oldestKey = cacheBuckets.keys().next().value;
    if (oldestKey !== undefined) cacheBuckets.delete(oldestKey);
  }
  const created: AgyCliCacheBucket = { cached: null, inFlight: null, probeSeq: 0, appliedSeq: 0 };
  cacheBuckets.set(cacheKey, created);
  return created;
}

export function clearAgyCliCache(): void {
  for (const bucket of cacheBuckets.values()) {
    bucket.probeSeq++;
    bucket.appliedSeq = bucket.probeSeq;
    bucket.cached = null;
    bucket.inFlight = null;
  }
  cacheBuckets.clear();
}

function buildCacheKey(env: NodeJS.ProcessEnv, platform: NodeJS.Platform, homeDir: string, execPath: string): string {
  const agyBinRaw = getEnvValue(env, 'AGY_BIN', platform);
  const agyBin = agyBinRaw ? resolveExplicitCliCandidate(agyBinRaw, platform) : '';
  const pathVal = getEnvValue(env, 'PATH', platform);
  const localAppData = getEnvValue(env, 'LOCALAPPDATA', platform);
  const appData = getEnvValue(env, 'APPDATA', platform);
  return `${platform}\0${homeDir}\0${execPath}\0${agyBin}\0${pathVal}\0${localAppData}\0${appData}`;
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
      stdio: ['ignore', 'pipe', 'ignore'],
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
    let killTimer: ReturnType<typeof setTimeout> | null = null;
    const clearTimers = () => {
      if (timer !== null) clearTimeout(timer);
      if (killTimer !== null) {
        clearTimeout(killTimer);
        killTimer = null;
      }
    };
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
            try { child.kill('SIGTERM'); } catch { /* ignore */ }
            killTimer = setTimeout(() => {
              killTimer = null;
              try { child.kill('SIGKILL'); } catch { /* ignore */ }
            }, 500);
            killTimer.unref?.();
            finish(new Error('ETIMEDOUT'));
          }, options.timeout)
        : null;
    child.stdout?.setEncoding(options.encoding ?? 'utf8');
    child.stdout?.on('error', () => { /* 超时销毁读端时忽略流错误 */ });
    child.stdout?.on('data', (chunk: string) => {
      const remain = MAX_STDOUT_CHARS - stdout.length;
      if (remain > 0) stdout += chunk.length > remain ? chunk.slice(0, remain) : chunk;
    });
    child.on('error', (err) => {
      clearTimers();
      finish(err);
    });
    child.on('close', (code) => {
      clearTimers();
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

function finalizeWindowsInvocations(
  rawPaths: readonly string[],
  execPath: string,
  exists: (p: string) => boolean,
  read: (p: string, enc: BufferEncoding) => string
): Array<{ command: string; prefixArgs: string[]; resolvedPath: string }> {
  const out: Array<{ command: string; prefixArgs: string[]; resolvedPath: string }> = [];
  const seen = new Set<string>();
  const pushUnique = (item: { command: string; prefixArgs: string[]; resolvedPath: string }) => {
    const sig = `${item.command.toLowerCase()}\0${item.prefixArgs.map((a) => a.toLowerCase()).join('\0')}`;
    if (!seen.has(sig)) {
      seen.add(sig);
      out.push(item);
    }
  };

  for (const candidate of rawPaths) {
    const explicit = isExplicitCliPath(candidate, 'win32');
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
  const rawPaths = buildWindowsRawCliPaths(env, home, execPath);
  try {
    // 显式使用 $PATH:agy 且切换到 tmpdir，防止 Windows where.exe 优先命中不可信 CWD 中的同名恶意程序
    const whereOut = runExec('where.exe', ['$PATH:agy'], {
      cwd: tmpdir(),
      env,
      timeout: 1500,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true
    } as Record<string, unknown>);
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
  const rawPaths = buildWindowsRawCliPaths(env, home, execPath);
  try {
    // 显式使用 $PATH:agy 避免 Windows CWD 二进制劫持
    const whereOut = await runExecAsync('where.exe', ['$PATH:agy'], {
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
  platform: NodeJS.Platform,
  exists: (p: string) => boolean
): Array<{ command: string; prefixArgs: string[]; resolvedPath: string }> {
  const extras = buildPosixExtraCliPaths(env, home, execPath, platform);
  const defaults = platform === 'darwin'
    ? ['/opt/homebrew/bin/agy', '/usr/local/bin/agy', 'agy']
    : ['/usr/local/bin/agy', 'agy'];
  const rawCandidates = [...extras, ...defaults];

  const out: Array<{ command: string; prefixArgs: string[]; resolvedPath: string }> = [];
  const seen = new Set<string>();
  for (const candidate of rawCandidates) {
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    // 绝对/显式路径先用 existsSync 过滤，避免在不存在路径上触发冗余子进程探测；同时保留 PATH 名称回退。
    if (isExplicitCliPath(candidate, platform) && !exists(candidate)) continue;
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
  const bucket = useCache ? getOrCreateBucket(cacheKey) : null;
  const now = Date.now();

  if (bucket && !options.forceRefresh && bucket.cached) {
    const ttl = bucket.cached.invocation ? POSITIVE_CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS;
    if (now - bucket.cached.checkedAtMs < ttl) {
      const inv = bucket.cached.invocation;
      if (!inv || !isExplicitCliPath(inv.resolvedPath, platform) || exists(inv.resolvedPath)) {
        return inv;
      }
    }
  }

  const seq = bucket ? ++bucket.probeSeq : 0;
  const probes =
    platform === 'win32'
      ? collectWindowsInvocations(env, home, execPath, exists, read, runExec)
      : collectPosixInvocations(env, home, execPath, platform, exists);

  let found: ResolvedAgyInvocation | null = null;
  for (const probe of probes) {
    const verified = probeCandidateInvocation(probe, env, timeoutMs, runExec);
    if (verified) {
      found = verified;
      break;
    }
  }

  if (bucket && seq >= bucket.appliedSeq) {
    bucket.appliedSeq = seq;
    bucket.cached = { checkedAtMs: Date.now(), invocation: found };
    if (bucket.inFlight && bucket.inFlight.seq < seq) {
      bucket.inFlight = null;
    }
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
  const bucket = useCache ? getOrCreateBucket(cacheKey) : null;
  const now = Date.now();

  if (bucket && !options.forceRefresh && bucket.cached) {
    const ttl = bucket.cached.invocation ? POSITIVE_CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS;
    if (now - bucket.cached.checkedAtMs < ttl) {
      const inv = bucket.cached.invocation;
      if (!inv || !isExplicitCliPath(inv.resolvedPath, platform) || exists(inv.resolvedPath)) {
        return inv;
      }
    }
  }

  if (bucket && !options.forceRefresh && bucket.inFlight && bucket.inFlight.seq >= bucket.appliedSeq) {
    return bucket.inFlight.promise;
  }

  const seq = bucket ? ++bucket.probeSeq : 0;
  let entry: InFlightEntry | null = null;
  let settled = false;
  const task = (async (): Promise<ResolvedAgyInvocation | null> => {
    try {
      const probes =
        platform === 'win32'
          ? await collectWindowsInvocationsAsync(env, home, execPath, exists, read, runExecAsync)
          : collectPosixInvocations(env, home, execPath, platform, exists);
      let found: ResolvedAgyInvocation | null = null;
      for (const probe of probes) {
        const verified = await probeCandidateInvocationAsync(probe, env, timeoutMs, runExecAsync);
        if (verified) {
          found = verified;
          break;
        }
      }
      if (bucket && seq >= bucket.appliedSeq) {
        bucket.appliedSeq = seq;
        bucket.cached = { checkedAtMs: Date.now(), invocation: found };
      }
      return found;
    } finally {
      settled = true;
      if (bucket && entry && bucket.inFlight === entry) {
        bucket.inFlight = null;
      }
    }
  })();

  if (bucket && !settled) {
    entry = { seq, promise: task };
    bucket.inFlight = entry;
  }
  return task;
}

/** 供设置页与诊断面板展示的本机 agy CLI 可用性状态（同步版）。 */
export function probeAgyCliStatus(options: ResolveAgyCliOptions = {}): AgyCliStatus {
  const inv = resolveAgyCliInvocation(options);
  return attachAgyCliInstallMeta(
    {
      available: Boolean(inv),
      ...(inv ? { path: inv.resolvedPath, version: inv.version } : {}),
      checkedAtMs: Date.now()
    },
    {
      platform: options.platform,
      homeDir: options.homeDir,
      env: options.env,
      existsSyncImpl: options.existsSyncImpl
    }
  );
}

/** 供 MCP Server 异步构建仪表盘使用的本机 agy CLI 可用性状态（非阻塞 + 单飞去重）。 */
export async function probeAgyCliStatusAsync(options: ResolveAgyCliOptions = {}): Promise<AgyCliStatus> {
  const inv = await resolveAgyCliInvocationAsync(options);
  return attachAgyCliInstallMeta(
    {
      available: Boolean(inv),
      ...(inv ? { path: inv.resolvedPath, version: inv.version } : {}),
      checkedAtMs: Date.now()
    },
    {
      platform: options.platform,
      homeDir: options.homeDir,
      env: options.env,
      existsSyncImpl: options.existsSyncImpl
    }
  );
}

/** 构造缺失 agy CLI 时的明确错误说明（保留原始中文核心词以兼容既有审计与测试）。 */
export function formatMissingAgyCliError(locale?: string): string {
  return pickLocaleText(
    locale,
    '未找到本机 agy CLI 可执行文件（请安装 Antigravity CLI 并确保 agy 位于 PATH / ~/.local/bin / /opt/homebrew/bin，或设置 AGY_BIN 环境变量后重启 Antigravity）',
    'Local agy CLI executable not found (install Antigravity CLI and ensure agy is in PATH / ~/.local/bin / /opt/homebrew/bin, or set AGY_BIN and restart Antigravity)'
  );
}
