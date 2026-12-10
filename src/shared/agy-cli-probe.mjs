// 跨平台 agy CLI 候选路径与 Windows .cmd/.bat shim 解包单一真源（纯 Node 22 ESM，供 agy-cli.ts 与 scripts/doctor.mjs 共用）
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, posix, resolve, win32 } from 'node:path';

const SHIM_INTERPRETER_RE = /(?:^|[\\/])(?:node|cmd|powershell|pwsh|sh|bash|cygpath|bun|deno|python|python3|electron|wscript|cscript|antigravity)\.exe$/i;
const SHIM_SCRIPT_RE = /(?:"(?:%~dp0|%dp0%)([\\/]*[^"\r\n]+\.(?:m?js|cjs))"|(?:%~dp0|%dp0%)([\\/]*[^\s"\r\n]+\.(?:m?js|cjs))|"([A-Za-z]:[\\/][^"\r\n]+\.(?:m?js|cjs))")/gi;
const SHIM_EXE_RE = /(?:"(?:%~dp0|%dp0%)([\\/]*[^"\r\n]+\.exe)"|(?:%~dp0|%dp0%)([\\/]*[^\s"\r\n]+\.exe)|"([A-Za-z]:[\\/][^"\r\n]+\.exe)")/gi;
const SHIM_NODE_EXTLESS_RE = /(?:node(?:\.exe)?|%_prog%)"?\s+"(?:%~dp0|%dp0%)([\\/]*[^"\r\n]+)"/gi;

/** 剥离环境变量值首尾成对的双引号或单引号（Windows 用户配置 AGY_BIN="C:\Program Files\..." 常见）。 */
function stripWrappingQuotes(raw) {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
    return s.slice(1, -1).trim();
  }
  return s;
}

/** 读取环境变量：Windows 平台下按大小写不敏感匹配，防止 `{ ...process.env }` 克隆丢失代理特性。 */
export function getEnvValue(env, key, platform) {
  if (!env || typeof env !== 'object') return '';
  if (typeof env[key] === 'string' && env[key].length > 0) return env[key];
  if (platform === 'win32') {
    const target = key.toLowerCase();
    for (const [k, v] of Object.entries(env)) {
      if (k.toLowerCase() === target && typeof v === 'string' && v.length > 0) {
        return v;
      }
    }
  }
  return '';
}

/** 判断 CLI 候选字符串是否为显式路径（含相对路径），而非依赖 PATH 查找的裸命令名。 */
export function isExplicitCliPath(candidate, platform) {
  if (!candidate) return false;
  if (platform === 'win32') {
    return /^[A-Za-z]:[\\/]/.test(candidate) || candidate.startsWith('\\\\') || candidate.includes('\\') || candidate.includes('/');
  }
  return isAbsolute(candidate) || candidate.includes('/');
}

/** 将显式相对路径锚定为绝对路径，避免子进程切换 cwd 到临时目录后触发 ENOENT。 */
export function resolveExplicitCliCandidate(candidate, platform) {
  const cleaned = stripWrappingQuotes(candidate);
  if (!cleaned || !isExplicitCliPath(cleaned, platform)) return cleaned;
  if (platform === 'win32') {
    if (/^[A-Za-z]:[\\/]/.test(cleaned) || cleaned.startsWith('\\\\')) return cleaned;
    return process.platform === 'win32' ? win32.resolve(cleaned) : cleaned;
  }
  return isAbsolute(cleaned) ? cleaned : resolve(cleaned);
}

/**
 * 解析 Windows npm/pnpm/yarn/scoop `.cmd`/`.bat` shim 指向的底层 Node 脚本或真实 .exe：
 * - 跳过 REM/:: 注释行，兼容 `%~dp0`、`%dp0%`（有/无引号、单/双反斜杠与正斜杠）及 Scoop 绝对路径；
 * - 兼容 npm/pnpm 生成的无扩展名 Node bin 脚本（仅在由 node/%_prog% 驱动且目标存在时返回）；
 * - 严格排除解释器与 GUI 主程序，杜绝误判为 agy。
 */
export function resolveWindowsCmdShim(cmdPath, deps = {}) {
  const exists = deps.existsSyncImpl ?? existsSync;
  const read = deps.readFileSyncImpl ?? readFileSync;
  const nodeExec = deps.execPath ?? process.execPath;
  try {
    if (!exists(cmdPath)) return null;
    const raw = read(cmdPath, 'utf8')
      .split(/\r?\n/)
      .filter((line) => !/^\s*(?:@?rem\b|::)/i.test(line))
      .join('\n');
    const dir = win32.dirname(cmdPath);
    for (const match of raw.matchAll(SHIM_SCRIPT_RE)) {
      const absTarget = match[3];
      const rel = (match[1] ?? match[2] ?? '').replace(/^[\\/]+/, '');
      const target = absTarget ? win32.normalize(absTarget) : rel ? win32.resolve(dir, rel) : '';
      if (target && exists(target)) {
        return { command: nodeExec, prefixArgs: [target] };
      }
    }
    for (const match of raw.matchAll(SHIM_NODE_EXTLESS_RE)) {
      const rel = (match[1] ?? '').replace(/^[\\/]+/, '');
      if (!rel || /\.(?:exe|cmd|bat|com|ps1)$/i.test(rel)) continue;
      const target = win32.resolve(dir, rel);
      if (exists(target)) {
        return { command: nodeExec, prefixArgs: [target] };
      }
    }
    for (const match of raw.matchAll(SHIM_EXE_RE)) {
      const absTarget = match[3];
      const rel = (match[1] ?? match[2] ?? '').replace(/^[\\/]+/, '');
      if (!absTarget && (!rel || SHIM_INTERPRETER_RE.test(rel))) continue;
      const target = absTarget ? win32.normalize(absTarget) : win32.resolve(dir, rel);
      if (!target || SHIM_INTERPRETER_RE.test(target)) continue;
      if (exists(target)) {
        return { command: target, prefixArgs: [] };
      }
    }
  } catch {
    // 忽略解析失败
  }
  return null;
}

/** 构造 Windows 下常用安装目录及 AGY_BIN 候选列表（与运行时及 doctor 共用）。 */
export function buildWindowsRawCliPaths(env, home, execPath) {
  const agyEnv = stripWrappingQuotes(getEnvValue(env, 'AGY_BIN', 'win32'));
  const localAppData = getEnvValue(env, 'LOCALAPPDATA', 'win32').trim() || win32.join(home, 'AppData', 'Local');
  const appData = getEnvValue(env, 'APPDATA', 'win32').trim() || win32.join(home, 'AppData', 'Roaming');
  const nodeBinDir = execPath ? win32.dirname(execPath) : '';
  return [
    agyEnv ? resolveExplicitCliCandidate(agyEnv, 'win32') : '',
    win32.join(localAppData, 'agy', 'bin', 'agy.exe'),
    win32.join(home, '.local', 'bin', 'agy.exe'),
    win32.join(home, '.local', 'bin', 'agy.cmd'),
    win32.join(home, '.agy', 'bin', 'agy.exe'),
    win32.join(home, '.volta', 'bin', 'agy.exe'),
    win32.join(home, '.volta', 'bin', 'agy.cmd'),
    win32.join(home, 'scoop', 'shims', 'agy.exe'),
    win32.join(home, 'scoop', 'shims', 'agy.cmd'),
    win32.join(localAppData, 'pnpm', 'agy.cmd'),
    win32.join(appData, 'npm', 'agy.cmd'),
    ...(nodeBinDir ? [win32.join(nodeBinDir, 'agy.exe'), win32.join(nodeBinDir, 'agy.cmd')] : []),
    win32.join(localAppData, 'Programs', 'Antigravity', 'resources', 'app', 'bin', 'agy.cmd')
  ].filter(Boolean);
}

/** 构造 macOS/Linux 下额外用户目录与 AGY_BIN 候选列表（不含系统默认 PATH 回退项）。 */
export function buildPosixExtraCliPaths(env, home, execPath, platform) {
  const agyEnv = stripWrappingQuotes(getEnvValue(env, 'AGY_BIN', platform));
  const nodeBinDir = execPath ? posix.dirname(execPath) : '';
  return [
    agyEnv ? resolveExplicitCliCandidate(agyEnv, platform) : '',
    posix.join(home, '.local', 'bin', 'agy'),
    posix.join(home, '.agy', 'bin', 'agy'),
    posix.join(home, '.volta', 'bin', 'agy'),
    posix.join(home, '.npm-global', 'bin', 'agy'),
    ...(nodeBinDir ? [posix.join(nodeBinDir, 'agy')] : []),
    ...(platform === 'darwin' ? ['/Applications/Antigravity.app/Contents/Resources/app/bin/agy'] : [])
  ].filter(Boolean);
}
