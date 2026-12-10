// Antigravity 桌面端调试端口探测与脱离宿主进程组的温和自动重启模块（纯净室实现）
// 仅针对桌面 GUI 主进程，绝不修改客户端本体，绝不生成额外 .app，不误伤独立 CLI 进程。

import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readlinkSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { detectPlatformRuntime } from '../core/platform-env.js';
import { pickLocaleText } from '../i18n/locale-utils.js';

const execFileAsync = promisify(execFile);

export interface ProcessEntry {
  pid: number;
  ppid: number;
  command: string;
  executablePath?: string;
}

export interface DesktopHostInfo {
  state: 'cdp' | 'bare' | 'none';
  pid: number | null;
  appBundlePath: string | null;
  command: string | null;
}

export interface RelaunchGuardState {
  lastAttemptAtMs: number;
  lastBarePid: number;
  windowStartMs: number;
  attemptsInWindow: number;
  lastTargetApp: string;
  lastResult: 'triggered' | 'connected' | 'blocked_loop' | 'error';
  lastMessage: string;
}

export interface GuardDecision {
  allow: boolean;
  reason: 'ok' | 'same_pid_cooldown' | 'min_gap_cooldown' | 'loop_breaker';
  nextAttemptsInWindow: number;
  nextWindowStartMs: number;
}

export type RelaunchOutcome =
  | 'triggered'
  | 'already_cdp'
  | 'no_host'
  | 'not_desktop_sidecar'
  | 'cooldown'
  | 'loop_breaker'
  | 'lock_busy'
  | 'unsupported'
  | 'error';

export interface RelaunchTriggerResult {
  ok: boolean;
  outcome: RelaunchOutcome;
  message: string;
  hostPid?: number | null;
  appBundlePath?: string | null;
  logPath?: string;
}

export const RELAUNCH_SAME_PID_COOLDOWN_MS = 60_000;
export const RELAUNCH_MIN_GAP_MS = 12_000;
export const RELAUNCH_WINDOW_MS = 180_000;
export const RELAUNCH_MAX_ATTEMPTS_IN_WINDOW = 2;
const RELAUNCH_LOCK_STALE_MS = 35_000;

const GUARD_FILE = 'cdp-relaunch-guard.json';
const LOCK_FILE = 'cdp-relaunch.lock';
const LOG_FILE = 'cdp-relaunch.log';

/** 解析 `ps -ax -o pid=,ppid=,command=` 输出 */
export function parsePsSnapshot(stdout: string): ProcessEntry[] {
  const entries: ProcessEntry[] = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const match = /^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/.exec(rawLine);
    if (!match) continue;
    const pid = Number.parseInt(match[1], 10);
    const ppid = Number.parseInt(match[2], 10);
    const command = match[3];
    if (Number.isInteger(pid) && pid > 0 && Number.isInteger(ppid) && ppid >= 0 && command) {
      entries.push({ pid, ppid, command });
    }
  }
  return entries;
}

const DEBUG_PORT_RE = /(?:^|\s)--remote-debugging-port(?:=\d+|\s+\d+)?(?=\s|$)/i;

function resolveDefaultWindowsAntigravityExe(env: NodeJS.ProcessEnv = process.env): string {
  const localAppData = env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
  const candidates = [
    join(localAppData, 'Programs', 'antigravity', 'Antigravity.exe'),
    join(localAppData, 'Programs', 'Antigravity', 'Antigravity.exe'),
    env.ProgramFiles ? join(env.ProgramFiles, 'Antigravity', 'Antigravity.exe') : ''
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return candidates[0];
}

/** 按当前平台生成备用手动启动命令（绝不写死 macOS 路径） */
export function formatManualLaunchCommand(
  platform?: NodeJS.Platform,
  targetPath?: string,
  env: NodeJS.ProcessEnv = process.env,
  locale?: string
): string {
  const effectivePlatform = platform ?? process.platform;
  const cleaned = targetPath?.trim();
  // 只有省略平台时展示当前远端形态的指引；显式平台调用保持原有命令契约。
  if (platform === undefined && effectivePlatform === 'linux') {
    const runtime = detectPlatformRuntime({ env, locale });
    if (runtime.isWsl2) {
      return pickLocaleText(
        locale,
        '请在 Windows 侧启动 Antigravity：Antigravity.exe --remote-debugging-port=0',
        'Launch Antigravity on Windows: Antigravity.exe --remote-debugging-port=0'
      );
    }
    if (runtime.isRemoteSsh) {
      return pickLocaleText(
        locale,
        '请在本地客户端开启桌面增强，或使用 SSH 端口转发并设置 AGY_CDP_HOST / AGY_CDP_PORT',
        'Enable Layer 2 on your local desktop client, or forward the port over SSH with AGY_CDP_HOST / AGY_CDP_PORT'
      );
    }
  }
  if (effectivePlatform === 'darwin') {
    return `open -n -a "${cleaned || 'Antigravity'}" --args --remote-debugging-port=0`;
  }
  if (effectivePlatform === 'win32') {
    const exe = cleaned || resolveDefaultWindowsAntigravityExe(env);
    return `& "${exe}" --remote-debugging-port=0`;
  }
  return `"${cleaned || 'antigravity'}" --remote-debugging-port=0`;
}

function normalizeWinPath(p: string): string {
  return p.trim().replace(/^["']+|["']+$/g, '').replace(/\//g, '\\').toLowerCase();
}

function extractLeadingWinExe(command: string): string | null {
  const trimmed = command.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('"')) {
    const endQuote = trimmed.indexOf('"', 1);
    if (endQuote > 1) return trimmed.slice(1, endQuote);
  }
  const match = /^([^\s"]+?\.(?:exe))(?=\s|$)/i.exec(trimmed);
  return match ? match[1] : null;
}

/** 解析 Windows PowerShell Win32_Process JSON 快照 */
export function parseWindowsProcessSnapshot(stdout: string): ProcessEntry[] {
  const raw = stdout.trim();
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  const list = Array.isArray(parsed) ? parsed : [parsed];
  const entries: ProcessEntry[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const pid = typeof rec.ProcessId === 'number' ? rec.ProcessId : Number.parseInt(String(rec.ProcessId ?? ''), 10);
    const ppid =
      typeof rec.ParentProcessId === 'number'
        ? rec.ParentProcessId
        : Number.parseInt(String(rec.ParentProcessId ?? ''), 10);
    const executablePath = typeof rec.ExecutablePath === 'string' ? rec.ExecutablePath.trim() : '';
    const command = typeof rec.CommandLine === 'string' ? rec.CommandLine.trim() : executablePath;
    if (Number.isInteger(pid) && pid > 0 && Number.isInteger(ppid) && ppid >= 0 && (command || executablePath)) {
      entries.push({ pid, ppid, command, executablePath: executablePath || undefined });
    }
  }
  return entries;
}

/** 识别 Windows Antigravity 桌面主进程及其是否携带 --remote-debugging-port */
export function detectWindowsDesktopHost(entries: readonly ProcessEntry[]): DesktopHostInfo {
  let bareMatch: DesktopHostInfo | null = null;

  for (const entry of entries) {
    const lowCmd = entry.command.toLowerCase();
    if (
      lowCmd.includes('--type=') ||
      lowCmd.includes('sidecar_sdk') ||
      lowCmd.includes('cdp-sidecar') ||
      lowCmd.includes('--import=') ||
      lowCmd.includes('language_server') ||
      lowCmd.includes('crashpad') ||
      lowCmd.includes('antigravity-cli')
    ) {
      continue;
    }

    const exe = (entry.executablePath || extractLeadingWinExe(entry.command) || '').trim();
    const normExe = normalizeWinPath(exe);
    if (!normExe || (!normExe.endsWith('\\antigravity.exe') && normExe !== 'antigravity.exe')) {
      continue;
    }

    if (DEBUG_PORT_RE.test(entry.command)) {
      return {
        state: 'cdp',
        pid: entry.pid,
        appBundlePath: exe,
        command: entry.command
      };
    }

    if (!bareMatch) {
      bareMatch = {
        state: 'bare',
        pid: entry.pid,
        appBundlePath: exe,
        command: entry.command
      };
    }
  }

  return bareMatch ?? { state: 'none', pid: null, appBundlePath: null, command: null };
}

/** 识别 macOS Antigravity 桌面主进程及其是否携带 --remote-debugging-port */
export function detectMacDesktopHost(entries: readonly ProcessEntry[]): DesktopHostInfo {
  const mainExecRe = /^["']?(\/[^"'\r\n]*?\/Antigravity\.app)\/Contents\/MacOS\/Antigravity(?=["']?(?:\s|$))/i;
  const debugPortRe = DEBUG_PORT_RE;

  let bareMatch: DesktopHostInfo | null = null;

  for (const entry of entries) {
    const match = mainExecRe.exec(entry.command);
    if (!match) continue;
    const restArgs = entry.command.slice(match[0].length).toLowerCase();
    if (
      restArgs.includes('--type=') ||
      restArgs.includes('sidecar_sdk') ||
      restArgs.includes('cdp-sidecar')
    ) {
      continue;
    }

    const appBundlePath = match[1];
    if (debugPortRe.test(entry.command)) {
      // 只要存在已携带调试端口的桌面主进程，即视为已就绪，绝不触发重启
      return {
        state: 'cdp',
        pid: entry.pid,
        appBundlePath,
        command: entry.command
      };
    }

    if (!bareMatch) {
      bareMatch = {
        state: 'bare',
        pid: entry.pid,
        appBundlePath,
        command: entry.command
      };
    }
  }

  return bareMatch ?? { state: 'none', pid: null, appBundlePath: null, command: null };
}

/** 沿着 PPID 链判断 childPid 是否隶属于 ancestorPid（含循环防死循环保护） */
export function isProcessDescendantOf(
  entries: readonly ProcessEntry[],
  childPid: number,
  ancestorPid: number
): boolean {
  if (childPid <= 0 || ancestorPid <= 0) return false;
  if (childPid === ancestorPid) return true;
  const ppidMap = new Map<number, number>();
  for (const e of entries) {
    ppidMap.set(e.pid, e.ppid);
  }
  const visited = new Set<number>();
  let cursor = childPid;
  for (let depth = 0; depth < 32; depth++) {
    if (visited.has(cursor)) return false;
    visited.add(cursor);
    const parent = ppidMap.get(cursor);
    if (!parent || parent <= 1) return false;
    if (parent === ancestorPid) return true;
    cursor = parent;
  }
  return false;
}

/** 解析 macOS Antigravity SingletonLock 指向的主进程 PID */
export function resolveSingletonLockPath(platform: NodeJS.Platform = process.platform): string {
  if (platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', 'Antigravity', 'SingletonLock');
  }
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'Antigravity', 'SingletonLock');
}

export function readSingletonLockPid(lockPath = resolveSingletonLockPath()): number | null {
  try {
    const dest = readlinkSync(lockPath);
    const tail = dest.slice(dest.lastIndexOf('-') + 1).trim();
    if (!/^\d+$/.test(tail)) return null;
    const pid = Number.parseInt(tail, 10);
    return Number.isSafeInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

export function loadRelaunchGuard(dataDir: string): RelaunchGuardState | null {
  const filePath = join(dataDir, GUARD_FILE);
  if (!existsSync(filePath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as Partial<RelaunchGuardState>;
    if (typeof parsed.lastAttemptAtMs !== 'number' || !Number.isFinite(parsed.lastAttemptAtMs)) return null;
    const windowStartMs =
      typeof parsed.windowStartMs === 'number' && Number.isFinite(parsed.windowStartMs)
        ? parsed.windowStartMs
        : parsed.lastAttemptAtMs;
    const attemptsInWindow =
      typeof parsed.attemptsInWindow === 'number' && Number.isFinite(parsed.attemptsInWindow)
        ? Math.max(0, Math.trunc(parsed.attemptsInWindow))
        : 0;
    return {
      lastAttemptAtMs: parsed.lastAttemptAtMs,
      lastBarePid: typeof parsed.lastBarePid === 'number' && Number.isFinite(parsed.lastBarePid) ? parsed.lastBarePid : 0,
      windowStartMs,
      attemptsInWindow,
      lastTargetApp: typeof parsed.lastTargetApp === 'string' ? parsed.lastTargetApp : '',
      lastResult:
        parsed.lastResult === 'triggered' ||
        parsed.lastResult === 'connected' ||
        parsed.lastResult === 'blocked_loop' ||
        parsed.lastResult === 'error'
          ? parsed.lastResult
          : 'triggered',
      lastMessage: typeof parsed.lastMessage === 'string' ? parsed.lastMessage : ''
    };
  } catch {
    return null;
  }
}

function saveRelaunchGuard(dataDir: string, state: RelaunchGuardState): void {
  let tmpPath = '';
  try {
    mkdirSync(dataDir, { recursive: true });
    const filePath = join(dataDir, GUARD_FILE);
    tmpPath = `${filePath}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
    writeFileSync(tmpPath, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    renameSync(tmpPath, filePath);
    tmpPath = '';
  } catch {
    if (tmpPath && existsSync(tmpPath)) {
      try { unlinkSync(tmpPath); } catch { /* 忽略清理异常 */ }
    }
  }
}

/** 成功连接 CDP 后重置防死循环计数 */
export function resetRelaunchGuard(dataDir: string): void {
  const prev = loadRelaunchGuard(dataDir);
  if (!prev) return;
  if (prev.attemptsInWindow === 0 && prev.lastResult === 'connected') return;
  saveRelaunchGuard(dataDir, {
    ...prev,
    attemptsInWindow: 0,
    windowStartMs: Date.now(),
    lastResult: 'connected',
    lastMessage: 'CDP 桥接已成功连接，自动重启熔断计数已重置'
  });
}

/** 评估是否允许对 barePid 发起自动重启（含同 PID 冷却、最小间隔冷却与滑窗熔断） */
export function evaluateRelaunchGuard(
  guard: RelaunchGuardState | null,
  barePid: number,
  nowMs = Date.now()
): GuardDecision {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Number.NaN;
  if (!guard || guard.lastResult === 'connected') {
    const startMs = Number.isFinite(safeNow) ? safeNow : Date.now();
    return {
      allow: true,
      reason: 'ok',
      nextAttemptsInWindow: 1,
      nextWindowStartMs: startMs
    };
  }

  const attempts = Number.isFinite(guard.attemptsInWindow) ? Math.max(0, Math.trunc(guard.attemptsInWindow)) : RELAUNCH_MAX_ATTEMPTS_IN_WINDOW;
  const windowStart = Number.isFinite(guard.windowStartMs) ? guard.windowStartMs : guard.lastAttemptAtMs;

  // 非有限时间戳（如 NaN/Infinity）按保守拒绝处理，绝不放行绕过冷却与熔断
  if (!Number.isFinite(safeNow) || !Number.isFinite(guard.lastAttemptAtMs) || !Number.isFinite(windowStart)) {
    return {
      allow: false,
      reason: 'loop_breaker',
      nextAttemptsInWindow: Math.max(attempts, RELAUNCH_MAX_ATTEMPTS_IN_WINDOW),
      nextWindowStartMs: Number.isFinite(windowStart) ? windowStart : Date.now()
    };
  }

  // 一旦触发过 loop_breaker 熔断，须优先拦截并由用户手动重试或成功连上 CDP 后 resetRelaunchGuard 解锁，不能在 60s 冷却期内被误报为正在等待重启
  if (guard.lastResult === 'blocked_loop') {
    return {
      allow: false,
      reason: 'loop_breaker',
      nextAttemptsInWindow: attempts,
      nextWindowStartMs: windowStart
    };
  }

  // 时钟回拨（nowMs < windowStart）仍按同一滑窗处理，且若窗内尝试已达上限优先触发 loop_breaker，避免卡在 min_gap_cooldown
  const inWindow = safeNow - windowStart < RELAUNCH_WINDOW_MS;
  const activeCount = inWindow ? attempts : 0;
  const elapsedSinceLast = safeNow - guard.lastAttemptAtMs;
  if (elapsedSinceLast < 0 && activeCount >= RELAUNCH_MAX_ATTEMPTS_IN_WINDOW) {
    return {
      allow: false,
      reason: 'loop_breaker',
      nextAttemptsInWindow: activeCount,
      nextWindowStartMs: windowStart
    };
  }

  if (guard.lastBarePid === barePid && elapsedSinceLast < RELAUNCH_SAME_PID_COOLDOWN_MS) {
    return {
      allow: false,
      reason: 'same_pid_cooldown',
      nextAttemptsInWindow: attempts,
      nextWindowStartMs: windowStart
    };
  }

  if (elapsedSinceLast < RELAUNCH_MIN_GAP_MS) {
    return {
      allow: false,
      reason: 'min_gap_cooldown',
      nextAttemptsInWindow: attempts,
      nextWindowStartMs: windowStart
    };
  }

  if (activeCount >= RELAUNCH_MAX_ATTEMPTS_IN_WINDOW) {
    return {
      allow: false,
      reason: 'loop_breaker',
      nextAttemptsInWindow: activeCount,
      nextWindowStartMs: windowStart
    };
  }

  return {
    allow: true,
    reason: 'ok',
    nextAttemptsInWindow: activeCount + 1,
    nextWindowStartMs: inWindow ? windowStart : safeNow
  };
}

function createLockFileOnce(lockFile: string): boolean {
  const fd = openSync(lockFile, 'wx', 0o600);
  try {
    writeFileSync(fd, `${process.pid}:${Date.now()}\n`, 'utf8');
    return true;
  } finally {
    closeSync(fd);
  }
}

function tryAcquireRelaunchLock(lockFile: string): boolean {
  try {
    return createLockFileOnce(lockFile);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'EEXIST') return false;
    try {
      const st = statSync(lockFile);
      if (Date.now() - st.mtimeMs > RELAUNCH_LOCK_STALE_MS) {
        // 原子 rename 抢占过期锁，避免并发双进程同时 unlink 删掉对方刚创建的新锁
        const staleTmp = `${lockFile}.stale.${process.pid}.${randomUUID()}`;
        renameSync(lockFile, staleTmp);
        try { unlinkSync(staleTmp); } catch { /* 忽略清理 */ }
        return createLockFileOnce(lockFile);
      }
    } catch {
      return false;
    }
    return false;
  }
}

/** 构造脱离宿主进程组运行的 macOS 温和退出与带调试端口重启脚本（参数通过 $1..$5 传入，零拼接注入风险） */
export function buildMacRelaunchShellScript(): string {
  return [
    'set -u',
    'TARGET_APP="$1"',
    'BARE_PID="$2"',
    'LOG_FILE="$3"',
    'LOCK_FILE="$4"',
    'SINGLETON_LOCK="$5"',
    '',
    'unset ELECTRON_RUN_AS_NODE',
    'unset NODE_OPTIONS',
    'unset AGY_BROWSER_ACTIVE_PORT_FILE',
    '',
    'cleanup_lock() {',
    '  /bin/rm -f "$LOCK_FILE" 2>/dev/null || true',
    '}',
    'trap cleanup_lock EXIT INT TERM HUP',
    '',
    'log_line() {',
    '  printf \'[%s] %s\\n\' "$(/bin/date -u \'+%Y-%m-%dT%H:%M:%SZ\')" "$1" >> "$LOG_FILE" 2>/dev/null || true',
    '}',
    '',
    'is_singleton_held() {',
    '  if [ -L "$SINGLETON_LOCK" ]; then',
    '    LINK_TARGET="$(/usr/bin/readlink "$SINGLETON_LOCK" 2>/dev/null || true)"',
    '    LOCK_PID="${LINK_TARGET##*-}"',
    '    case "$LOCK_PID" in',
    '      \'\'|*[!0-9]*) return 0 ;;',
    '      *) /bin/kill -0 "$LOCK_PID" 2>/dev/null && return 0 || return 1 ;;',
    '    esac',
    '  fi',
    '  [ -e "$SINGLETON_LOCK" ]',
    '}',
    '',
    'list_app_family_pids() {',
    '  /bin/ps -axww -o pid=,command= | TARGET_APP="$TARGET_APP" /usr/bin/awk \'',
    '    BEGIN {',
    '      app_low = tolower(ENVIRON["TARGET_APP"])',
    '      macos_pfx = app_low "/contents/macos/"',
    '      fw_pfx = app_low "/contents/frameworks/"',
    '    }',
    '    {',
    '      pid = $1',
    '      cmd = $0',
    '      sub(/^[[:space:]]*[0-9]+[[:space:]]+/, "", cmd)',
    '      low = tolower(cmd)',
    '      if (index(low, "sidecar_sdk") > 0 || index(low, "cdp-sidecar") > 0 || index(low, "mcp-server") > 0) next',
    '      if (index(low, macos_pfx) > 0 || index(low, fw_pfx) > 0) print pid',
    '    }',
    '  \'',
    '}',
    '',
    'has_cdp_main_running() {',
    '  /bin/ps -axww -o command= | TARGET_APP="$TARGET_APP" /usr/bin/awk \'',
    '    BEGIN {',
    '      app_low = tolower(ENVIRON["TARGET_APP"])',
    '      main_pfx = app_low "/contents/macos/antigravity"',
    '      found = 0',
    '    }',
    '    {',
    '      low = tolower($0)',
    '      if (index(low, "--type=") > 0 || index(low, "antigravity helper") > 0 || index(low, "sidecar_sdk") > 0 || index(low, "mcp-server") > 0) next',
    '      pos = index(low, main_pfx)',
    '      if (pos == 0) next',
    '      after = substr(low, pos + length(main_pfx), 1)',
    '      if (after != "" && after != " " && after != "\\t" && after != "\\"") next',
    '      if (low ~ /(^|[[:space:]])--remote-debugging-port(=|[[:space:]]+)[0-9]+([[:space:]]|$)/) found = 1',
    '    }',
    '    END { exit(found ? 0 : 1) }',
    '  \'',
    '}',
    '',
    'log_line "Start graceful relaunch: barePid=$BARE_PID targetApp=$TARGET_APP"',
    '/bin/sleep 0.35',
    '',
    'if has_cdp_main_running; then',
    '  log_line "Detected CDP Antigravity instance before quit; aborting"',
    '  exit 0',
    'fi',
    '',
    'if /bin/kill -0 "$BARE_PID" 2>/dev/null; then',
    '  /bin/kill -TERM "$BARE_PID" 2>/dev/null || true',
    'fi',
    '',
    'WAIT_STEP=0',
    'APPLESCRIPT_SENT=0',
    'while [ "$WAIT_STEP" -lt 65 ]; do',
    '  MAIN_ALIVE=0',
    '  if /bin/kill -0 "$BARE_PID" 2>/dev/null; then',
    '    MAIN_ALIVE=1',
    '  fi',
    '  FAMILY_PIDS="$(list_app_family_pids || true)"',
    '  if [ "$MAIN_ALIVE" -eq 0 ] && [ -z "$FAMILY_PIDS" ] && ! is_singleton_held; then',
    '    break',
    '  fi',
    '  if [ "$WAIT_STEP" -eq 24 ] && [ "$MAIN_ALIVE" -eq 1 ] && [ "$APPLESCRIPT_SENT" -eq 0 ]; then',
    '    APPLESCRIPT_SENT=1',
    '    log_line "Main pid=$BARE_PID still alive after SIGTERM; fallback AppleScript quit"',
    '    ( /usr/bin/osascript -e \'tell application id "com.google.antigravity" to quit\' >/dev/null 2>&1 || true ) &',
    '  fi',
    '  /bin/sleep 0.15',
    '  WAIT_STEP=$((WAIT_STEP + 1))',
    'done',
    '',
    'REMAINING_PIDS="$(list_app_family_pids || true)"',
    'if [ -n "$REMAINING_PIDS" ]; then',
    '  log_line "Sending SIGTERM to remaining helper pids: $(printf \'%s\' "$REMAINING_PIDS" | /usr/bin/tr \'\\n\' \' \')"',
    '  for P in $REMAINING_PIDS; do',
    '    /bin/kill -TERM "$P" 2>/dev/null || true',
    '  done',
    '  EXTRA_STEP=0',
    '  while [ "$EXTRA_STEP" -lt 35 ]; do',
    '    REMAINING_PIDS="$(list_app_family_pids || true)"',
    '    if [ -z "$REMAINING_PIDS" ] && ! is_singleton_held; then',
    '      break',
    '    fi',
    '    /bin/sleep 0.12',
    '    EXTRA_STEP=$((EXTRA_STEP + 1))',
    '  done',
    'fi',
    '',
    'if has_cdp_main_running; then',
    '  log_line "CDP Antigravity instance already active after wait; skip open"',
    '  exit 0',
    'fi',
    '',
    'if /bin/kill -0 "$BARE_PID" 2>/dev/null; then',
    '  log_line "Bare pid=$BARE_PID refused to exit in time; aborting relaunch"',
    '  exit 1',
    'fi',
    '',
    '/bin/sleep 0.45',
    '',
    'if /usr/bin/open -na "$TARGET_APP" --args --remote-debugging-port=0 >/dev/null 2>&1; then',
    '  log_line "Relaunched $TARGET_APP with --remote-debugging-port=0 successfully"',
    'else',
    '  log_line "Failed to relaunch $TARGET_APP via open -na"',
    '  exit 1',
    'fi'
  ].join('\n');
}

function psSingleQuote(value: string): string {
  // PowerShell 5.1 解析器会将 Unicode 弯单引号（U+2018–U+201B）视为单引号定界符，必须同 ASCII `'` 一并成双转义
  return `'${value.replace(/['\u2018\u2019\u201a\u201b]/g, (ch) => `${ch}${ch}`)}'`;
}

/** 构造 Windows 温和退出并带 --remote-debugging-port=0 重启的 PowerShell 工作脚本（参数从 JSON 文件读取，零拼接注入风险） */
export function buildWindowsRelaunchPowerShellScript(configFilePath: string): string {
  const quotedCfg = psSingleQuote(configFilePath);
  return [
    "$ErrorActionPreference = 'SilentlyContinue'",
    `$ConfigPath = ${quotedCfg}`,
    '$LockFile = $null',
    '$LogFile = $null',
    '',
    'function Write-RelaunchLog([string]$msg) {',
    '  if (-not $LogFile) { return }',
    '  $ts = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")',
    '  Add-Content -LiteralPath $LogFile -Value "[$ts] $msg" -Encoding UTF8',
    '}',
    '',
    'function Get-MatchingAntigravityProcs([string]$targetExe, [bool]$mainOnly) {',
    '  $normTarget = $targetExe.ToLowerInvariant()',
    '  @(Get-CimInstance Win32_Process -Filter "Name=\'Antigravity.exe\'" | Where-Object {',
    '    $exe = [string]$_.ExecutablePath',
    '    if (-not $exe -or $exe.ToLowerInvariant() -ne $normTarget) { return $false }',
    '    $cmd = [string]$_.CommandLine',
    '    $low = $cmd.ToLowerInvariant()',
    '    if ($low.Contains("sidecar_sdk") -or $low.Contains("cdp-sidecar") -or $low.Contains("mcp-server") -or $low.Contains("--import=")) { return $false }',
    '    if ($mainOnly -and ($low.Contains("--type=") -or $low.Contains("language_server") -or $low.Contains("crashpad"))) { return $false }',
    '    return $true',
    '  })',
    '}',
    '',
    'function Test-CdpMainRunning([string]$targetExe) {',
    '  $mains = Get-MatchingAntigravityProcs -targetExe $targetExe -mainOnly $true',
    '  foreach ($p in $mains) {',
    '    if ([string]$p.CommandLine -match "(?:^|\\s)--remote-debugging-port(?:=\\d+|\\s+\\d+)?(?=\\s|$)") { return $true }',
    '  }',
    '  return $false',
    '}',
    '',
    'try {',
    '  if (-not (Test-Path -LiteralPath $ConfigPath)) { exit 1 }',
    '  $cfg = Get-Content -LiteralPath $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json',
    '  $TargetExe = [string]$cfg.targetExe',
    '  $BarePid = [int]$cfg.barePid',
    '  $LogFile = [string]$cfg.logFile',
    '  $LockFile = [string]$cfg.lockFile',
    '  if (-not $TargetExe -or -not (Test-Path -LiteralPath $TargetExe)) {',
    '    Write-RelaunchLog "Target executable missing: $TargetExe"',
    '    exit 1',
    '  }',
    '',
    '  Remove-Item Env:ELECTRON_RUN_AS_NODE,Env:NODE_OPTIONS,Env:AGY_BROWSER_ACTIVE_PORT_FILE -ErrorAction SilentlyContinue',
    '  Write-RelaunchLog "Start graceful relaunch (win32): barePid=$BarePid targetExe=$TargetExe"',
    '  Start-Sleep -Milliseconds 350',
    '',
    '  if (Test-CdpMainRunning -targetExe $TargetExe) {',
    '    Write-RelaunchLog "Detected CDP Antigravity instance before quit; aborting"',
    '    exit 0',
    '  }',
    '',
    '  # 1. 先向主窗口发送温和关闭请求',
    '  $bareProc = Get-Process -Id $BarePid -ErrorAction SilentlyContinue',
    '  if ($bareProc -and $bareProc.MainWindowHandle -ne 0) {',
    '    [void]$bareProc.CloseMainWindow()',
    '  }',
    '  foreach ($m in (Get-MatchingAntigravityProcs -targetExe $TargetExe -mainOnly $true)) {',
    '    $gp = Get-Process -Id ([int]$m.ProcessId) -ErrorAction SilentlyContinue',
    '    if ($gp -and $gp.MainWindowHandle -ne 0) { [void]$gp.CloseMainWindow() }',
    '  }',
    '',
    '  $graceDeadline = (Get-Date).AddSeconds(6)',
    '  while ((Get-Date) -lt $graceDeadline) {',
    '    $alive = Get-MatchingAntigravityProcs -targetExe $TargetExe -mainOnly $false',
    '    if ($alive.Count -eq 0) { break }',
    '    Start-Sleep -Milliseconds 200',
    '  }',
    '',
    '  # 2. 对未能自行退出的残留渲染/主进程执行终止（排除 sidecar_sdk）',
    '  $remaining = Get-MatchingAntigravityProcs -targetExe $TargetExe -mainOnly $false',
    '  if ($remaining.Count -gt 0) {',
    '    $ids = ($remaining | ForEach-Object { [int]$_.ProcessId }) -join " "',
    '    Write-RelaunchLog "Stopping remaining Antigravity family pids: $ids"',
    '    foreach ($r in $remaining) {',
    '      Stop-Process -Id ([int]$r.ProcessId) -Force -ErrorAction SilentlyContinue',
    '    }',
    '    $stopDeadline = (Get-Date).AddSeconds(6)',
    '    while ((Get-Date) -lt $stopDeadline) {',
    '      if ((Get-MatchingAntigravityProcs -targetExe $TargetExe -mainOnly $false).Count -eq 0) { break }',
    '      Start-Sleep -Milliseconds 200',
    '    }',
    '  }',
    '',
    '  if (Test-CdpMainRunning -targetExe $TargetExe) {',
    '    Write-RelaunchLog "CDP Antigravity instance already active after wait; skip launch"',
    '    exit 0',
    '  }',
    '',
    '  if (Get-Process -Id $BarePid -ErrorAction SilentlyContinue) {',
    '    Write-RelaunchLog "Bare pid=$BarePid refused to exit in time; aborting relaunch"',
    '    exit 1',
    '  }',
    '',
    '  Start-Sleep -Milliseconds 500',
    '',
    '  # 刷新用户与系统 PATH，确保新安装的 CLI 工具（如 agy）能被重启后的桌面端继承',
    '  $machPath = [Environment]::GetEnvironmentVariable("Path", "Machine")',
    '  $userPath = [Environment]::GetEnvironmentVariable("Path", "User")',
    '  $mergedPath = @($userPath, $machPath) | Where-Object { $_ }',
    '  if ($mergedPath.Count -gt 0) { $env:Path = ($mergedPath -join ";") }',
    '  Remove-Item Env:ELECTRON_RUN_AS_NODE,Env:NODE_OPTIONS,Env:AGY_BROWSER_ACTIVE_PORT_FILE -ErrorAction SilentlyContinue',
    '',
    '  $started = Start-Process -FilePath $TargetExe -ArgumentList "--remote-debugging-port=0" -PassThru',
    '  if ($started) {',
    '    Write-RelaunchLog "Relaunched $TargetExe with --remote-debugging-port=0 successfully (pid=$($started.Id))"',
    '  } else {',
    '    Write-RelaunchLog "Relaunched $TargetExe with --remote-debugging-port=0"',
    '  }',
    '} catch {',
    '  Write-RelaunchLog ("Relaunch script error: " + $_.Exception.Message)',
    '  exit 1',
    '} finally {',
    '  if ($LockFile) { Remove-Item -LiteralPath $LockFile -Force -ErrorAction SilentlyContinue }',
    '  if ($ConfigPath) { Remove-Item -LiteralPath $ConfigPath -Force -ErrorAction SilentlyContinue }',
    '  if ($PSCommandPath) { Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue }',
    '}'
  ].join('\r\n');
}

/** 构造 Windows 脱离进程树触发脚本：全程经 UTF-16LE Base64 -EncodedCommand 传递 worker 调用，彻底免疫路径引号/空格注入 */
export function buildWindowsDetachedTriggerScript(): string {
  return [
    "$ErrorActionPreference = 'SilentlyContinue'",
    '$worker = $env:AGY_PRISM_RELAUNCH_WORKER',
    'if (-not $worker -or $worker -match \'["\\r\\n\\0\\u2018\\u2019\\u201A\\u201B]\' -or -not (Test-Path -LiteralPath $worker)) { exit 1 }',
    '$safeWorker = $worker.Replace("\'", "\'\'")',
    '$innerCmd = "& \'" + $safeWorker + "\'"',
    '$innerB64 = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($innerCmd))',
    '$psArgs = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -EncodedCommand " + $innerB64',
    '$launched = $false',
    '# 优先通过用户桌面 Explorer ShellWindows 派发，脱离 Electron Job Object 并保持在交互式桌面会话内',
    'try {',
    '  $swType = [Type]::GetTypeFromCLSID([Guid]"9BA05972-F6A8-11CF-A442-00A0C90A8F39")',
    '  $shellWindows = [Activator]::CreateInstance($swType)',
    '  $hwnd = 0',
    '  $desktopDisp = $shellWindows.FindWindowSW(0, 0, 8, [ref]$hwnd, 1)',
    '  if ($desktopDisp -and $desktopDisp.Document -and $desktopDisp.Document.Application) {',
    '    $desktopDisp.Document.Application.ShellExecute("powershell.exe", $psArgs, "", "open", 0)',
    '    $launched = $true',
    '  }',
    '} catch {}',
    'if (-not $launched) {',
    '  # 二次脱离兜底：规避 Antigravity v2.38 退出时 taskkill /T /F 误杀同树重启进程',
    '  try {',
    '    $wmi = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = ("powershell.exe " + $psArgs) }',
    '    if ($wmi -and $wmi.ReturnValue -eq 0) { $launched = $true }',
    '  } catch {}',
    '}',
    'if (-not $launched) {',
    '  Start-Process -FilePath "powershell.exe" -ArgumentList @("-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-EncodedCommand", $innerB64) -WindowStyle Hidden',
    '}'
  ].join('\r\n');
}

async function readCurrentPsSnapshot(): Promise<ProcessEntry[]> {
  if (process.platform === 'win32') {
    const psCmd =
      'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,ExecutablePath,CommandLine | ConvertTo-Json -Compress';
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psCmd],
      {
        encoding: 'utf8',
        timeout: 6000,
        maxBuffer: 8 * 1024 * 1024,
        windowsHide: true
      }
    );
    return parseWindowsProcessSnapshot(stdout);
  }
  const { stdout } = await execFileAsync('/bin/ps', ['-axww', '-o', 'pid=,ppid=,command='], {
    encoding: 'utf8',
    timeout: 3000,
    maxBuffer: 4 * 1024 * 1024
  });
  return parsePsSnapshot(stdout);
}

/** 探测桌面宿主进程状态并在满足条件时派生脱离进程组的温和重启脚本 */
export async function triggerHostRelaunchForCdp(options: {
  dataDir: string;
  reason: 'auto' | 'manual';
  requireAncestorMatch?: boolean;
  currentPid?: number;
  currentExecPath?: string;
  locale?: string;
}): Promise<RelaunchTriggerResult> {
  const loc = options.locale;
  if (process.platform !== 'darwin' && process.platform !== 'win32') {
    return {
      ok: false,
      outcome: 'unsupported',
      message: pickLocaleText(
        loc,
        '当前平台暂不支持自动重启，请使用带 --remote-debugging-port=0 的命令手动启动 Antigravity。',
        'Automatic relaunch is not supported on this platform. Start Antigravity manually with --remote-debugging-port=0.'
      )
    };
  }

  let entries: ProcessEntry[];
  try {
    entries = await readCurrentPsSnapshot();
  } catch (err) {
    return {
      ok: false,
      outcome: 'error',
      message: pickLocaleText(loc, '读取本机进程列表失败：{err}', 'Failed to inspect local processes: {err}', undefined, { err: String(err) })
    };
  }

  const host = process.platform === 'win32' ? detectWindowsDesktopHost(entries) : detectMacDesktopHost(entries);
  if (host.state === 'cdp') {
    return {
      ok: true,
      outcome: 'already_cdp',
      message: pickLocaleText(
        loc,
        '检测到 Antigravity 已携带 --remote-debugging-port 启动，正在等待主窗口就绪。',
        'Antigravity is already running with --remote-debugging-port; waiting for the main window.'
      ),
      hostPid: host.pid,
      appBundlePath: host.appBundlePath
    };
  }

  if (host.state === 'none' || !host.pid || !host.appBundlePath) {
    return {
      ok: false,
      outcome: 'no_host',
      message: pickLocaleText(
        loc,
        '未检测到运行中的 Antigravity 桌面主进程，无需执行自动重启。',
        'No running Antigravity desktop main process detected; auto-relaunch skipped.'
      )
    };
  }

  // 自动模式下要求确认当前 sidecar 确实由桌面端拉起，防止独立 CLI 会话误重启 GUI
  if (options.reason === 'auto' && options.requireAncestorMatch !== false) {
    const selfPid = options.currentPid ?? process.pid;
    const selfExec = (options.currentExecPath ?? process.execPath).toLowerCase();
    const isDescendant = isProcessDescendantOf(entries, selfPid, host.pid);
    const isDesktopSidecarHelper =
      process.platform === 'win32'
        ? normalizeWinPath(selfExec) === normalizeWinPath(host.appBundlePath)
        : selfExec.includes('antigravity.app/contents/frameworks/antigravity helper') &&
          readSingletonLockPid() === host.pid;
    if (!isDescendant && !isDesktopSidecarHelper) {
      return {
        ok: false,
        outcome: 'not_desktop_sidecar',
        message: pickLocaleText(
          loc,
          '当前进程非桌面端 Antigravity 托管子进程，已跳过自动重启。',
          'Current process is not hosted by Antigravity Desktop; auto-relaunch skipped.'
        ),
        hostPid: host.pid,
        appBundlePath: host.appBundlePath
      };
    }
  }

  mkdirSync(options.dataDir, { recursive: true });
  const nowMs = Date.now();
  const prevGuard = loadRelaunchGuard(options.dataDir);
  const decision =
    options.reason === 'manual'
      ? { allow: true as const, reason: 'ok' as const, nextAttemptsInWindow: 1, nextWindowStartMs: nowMs }
      : evaluateRelaunchGuard(prevGuard, host.pid, nowMs);

  if (!decision.allow) {
    if (decision.reason === 'loop_breaker') {
      saveRelaunchGuard(options.dataDir, {
        lastAttemptAtMs: prevGuard?.lastAttemptAtMs ?? nowMs,
        lastBarePid: host.pid,
        windowStartMs: decision.nextWindowStartMs,
        attemptsInWindow: decision.nextAttemptsInWindow,
        lastTargetApp: host.appBundlePath,
        lastResult: 'blocked_loop',
        lastMessage: pickLocaleText(loc, '短时间内连续自动重启后仍未连接调试端口，已触发防死循环熔断', 'Auto-relaunch loop breaker triggered after consecutive failures')
      });
      return {
        ok: false,
        outcome: 'loop_breaker',
        message: pickLocaleText(
          loc,
          '3 分钟内已自动重启 2 次仍未检测到调试端口，已暂停自动重启（防死循环保护）。请检查系统状态或在「偏好设置 → 运行诊断」中手动重试。',
          'Auto-relaunch paused after 2 attempts within 3 minutes without detecting a debug port (loop protection). Check system status or retry in Preferences → Diagnostics.'
        ),
        hostPid: host.pid,
        appBundlePath: host.appBundlePath,
        logPath: join(options.dataDir, LOG_FILE)
      };
    }
    return {
      ok: true,
      outcome: 'cooldown',
      message: pickLocaleText(loc, '已触发 Antigravity 温和重启，正在等待新实例就绪…', 'Gentle relaunch triggered; waiting for new Antigravity instance…'),
      hostPid: host.pid,
      appBundlePath: host.appBundlePath,
      logPath: join(options.dataDir, LOG_FILE)
    };
  }

  const lockFile = join(options.dataDir, LOCK_FILE);
  if (!tryAcquireRelaunchLock(lockFile)) {
    return {
      ok: true,
      outcome: 'lock_busy',
      message: pickLocaleText(loc, '重启任务正在执行中，请稍候…', 'Relaunch is already in progress, please wait…'),
      hostPid: host.pid,
      appBundlePath: host.appBundlePath,
      logPath: join(options.dataDir, LOG_FILE)
    };
  }

  const logPath = join(options.dataDir, LOG_FILE);

  saveRelaunchGuard(options.dataDir, {
    lastAttemptAtMs: nowMs,
    lastBarePid: host.pid,
    windowStartMs: decision.nextWindowStartMs,
    attemptsInWindow: decision.nextAttemptsInWindow,
    lastTargetApp: host.appBundlePath,
    lastResult: 'triggered',
    lastMessage: pickLocaleText(
      loc,
      '已触发温和重启（{mode}，barePid={pid}）',
      'Gentle relaunch triggered ({mode}, barePid={pid})',
      undefined,
      { mode: options.reason === 'manual' ? pickLocaleText(loc, '手动', 'manual') : pickLocaleText(loc, '自动', 'auto'), pid: host.pid }
    )
  });

  const cleanEnv: NodeJS.ProcessEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  delete cleanEnv.NODE_OPTIONS;
  delete cleanEnv.AGY_BROWSER_ACTIVE_PORT_FILE;

  try {
    if (process.platform === 'win32') {
      const stamp = `${process.pid}-${nowMs}`;
      const configPath = join(options.dataDir, `cdp-relaunch-win-${stamp}.json`);
      const workerPath = join(options.dataDir, `cdp-relaunch-win-${stamp}.ps1`);
      writeFileSync(
        configPath,
        `${JSON.stringify(
          {
            targetExe: host.appBundlePath,
            barePid: host.pid,
            logFile: logPath,
            lockFile
          },
          null,
          2
        )}\n`,
        { encoding: 'utf8', mode: 0o600 }
      );
      writeFileSync(workerPath, `\uFEFF${buildWindowsRelaunchPowerShellScript(configPath)}\r\n`, {
        encoding: 'utf8',
        mode: 0o600
      });
      const encodedTrigger = Buffer.from(buildWindowsDetachedTriggerScript(), 'utf16le').toString('base64');
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encodedTrigger],
        {
          stdio: 'ignore',
          windowsHide: true,
          env: {
            ...cleanEnv,
            AGY_PRISM_RELAUNCH_WORKER: workerPath
          }
        }
      );
      const cleanupWinTriggerFail = () => {
        try { unlinkSync(lockFile); } catch { /* 忽略清理异常 */ }
        try { unlinkSync(workerPath); } catch { /* 忽略清理异常 */ }
        try { unlinkSync(configPath); } catch { /* 忽略清理异常 */ }
      };
      child.on('error', cleanupWinTriggerFail);
      child.on('exit', (code) => {
        if (typeof code === 'number' && code !== 0) cleanupWinTriggerFail();
      });
      child.unref();
    } else {
      const singletonLock = resolveSingletonLockPath('darwin');
      const child = spawn(
        '/bin/sh',
        ['-c', buildMacRelaunchShellScript(), '--', host.appBundlePath, String(host.pid), logPath, lockFile, singletonLock],
        {
          detached: true,
          stdio: 'ignore',
          env: cleanEnv
        }
      );
      child.on('error', () => {
        try { unlinkSync(lockFile); } catch { /* 忽略清理异常 */ }
      });
      child.unref();
    }
    return {
      ok: true,
      outcome: 'triggered',
      message: pickLocaleText(
        loc,
        '检测到 Antigravity 未带调试端口启动，正在自动温和重启并开启桥接端口…',
        'Antigravity started without a debug port; triggering gentle relaunch to enable CDP bridge…'
      ),
      hostPid: host.pid,
      appBundlePath: host.appBundlePath,
      logPath
    };
  } catch (err) {
    try {
      unlinkSync(lockFile);
    } catch {
      // 忽略清理失败
    }
    saveRelaunchGuard(options.dataDir, {
      lastAttemptAtMs: nowMs,
      lastBarePid: host.pid,
      windowStartMs: decision.nextWindowStartMs,
      attemptsInWindow: decision.nextAttemptsInWindow,
      lastTargetApp: host.appBundlePath,
      lastResult: 'error',
      lastMessage: pickLocaleText(loc, '派生重启脚本失败：{err}', 'Failed to spawn relaunch script: {err}', undefined, { err: String(err) })
    });
    return {
      ok: false,
      outcome: 'error',
      message: pickLocaleText(loc, '无法启动自动重启脚本：{err}', 'Unable to launch auto-relaunch script: {err}', undefined, { err: String(err) }),
      hostPid: host.pid,
      appBundlePath: host.appBundlePath,
      logPath
    };
  }
}
