// 跨平台只读探测原语（纯 Node 22 ESM，供 src/core/platform-env.ts 与 scripts/doctor.mjs 共享单一事实源）
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { homedir } from 'node:os';
import { posix, win32 } from 'node:path';

export function readProbeText(path, probe = {}) {
  try {
    return (probe.readFileSync ?? readFileSync)(path, 'utf8');
  } catch {
    return '';
  }
}

export function probePathExists(path, probe = {}) {
  try {
    return (probe.existsSync ?? existsSync)(path);
  } catch {
    return false;
  }
}

export function isSafePathSegment(value) {
  return Boolean(value) && value.trim() === value && !/[. ]$/.test(value) && !/[<>:"/\\|?*\x00-\x1f]/.test(value);
}

export function listWindowsUsers(probe = {}) {
  const env = probe.env ?? process.env;
  const allowed = (name) => isSafePathSegment(name) && !/^(public|default|default user|all users)$/i.test(name);
  const preferred = env.AGY_WIN_USER || env.USER || '';
  const names = allowed(preferred) ? [preferred] : [];
  if (probePathExists('/mnt/c/Users', probe)) {
    try {
      const entries = probe.readdirSync
        ? probe.readdirSync('/mnt/c/Users')
        : readdirSync('/mnt/c/Users', { withFileTypes: true });
      names.push(
        ...entries
          .filter((e) => typeof e === 'string' || e.isDirectory())
          .map((e) => (typeof e === 'string' ? e : e.name))
          .filter(allowed)
          .slice(0, 16)
      );
    } catch {
      // Windows 挂载盘不可读不影响 Linux 侧探测。
    }
  }
  return [...new Set(names)];
}

export function isWslEnv(platform, env, procVersion) {
  return platform === 'linux' && (Boolean(env.WSL_DISTRO_NAME || env.WSL_INTEROP) || /microsoft|wsl/i.test(procVersion));
}

/** 仅接受回环与严格的 IPv4 私网/链路本地地址（排除云元数据 169.254.169.254），绝不进行域名解析。 */
export function isSafeCdpHost(rawHost) {
  if (typeof rawHost !== 'string' || !rawHost || /[\s/@\\?#\x00-\x1f]/.test(rawHost)) return false;
  if (['localhost', '127.0.0.1', '::1', '[::1]'].includes(rawHost.toLowerCase())) return true;
  if (isIP(rawHost) !== 4) return false;
  if (rawHost === '169.254.169.254') return false;
  const [a, b] = rawHost.split('.').map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

/** 仅使用首个有效 nameserver 行；公网 DNS 不能当作 Windows 宿主网关。 */
export function extractWslHostGatewayIp(resolvConfContent) {
  for (const line of resolvConfContent.split(/\r?\n/)) {
    const match = /^\s*nameserver\s+(\S+)/i.exec(line);
    if (match) return isIP(match[1]) === 4 && match[1] !== '127.0.0.1' && isSafeCdpHost(match[1]) ? match[1] : null;
  }
  return null;
}

export function parseCdpPort(value) {
  const text = String(value || '').trim();
  const port = /^\d+$/.test(text) ? Number(text) : NaN;
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : null;
}

export function redactDiagnosticPath(path, home) {
  const normHome = home ? home.replace(/\\/g, '/') : '';
  const normPath = path.replace(/\\/g, '/');
  const rel = normHome && (normPath === normHome || normPath.startsWith(`${normHome}/`))
    ? `~${path.slice(home.length)}`
    : path;
  return rel
    .replace(/(\/mnt\/[a-z]\/Users\/|\/(?:Users|home)\/)(?:[^/)'",;\r\n]+(?=\/)|[^/\s)'",;]+)/gi, '$1<user>')
    .replace(/([a-z]:[\\/]Users[\\/])(?:[^\\/)'",;\r\n]+(?=[\\/])|[^\\/\s)'",;]+)/gi, '$1<user>');
}

export function detectBasePlatformRuntime(probe = {}) {
  const platform = probe.platform ?? process.platform;
  const env = probe.env ?? process.env;
  const procVersion = probe.procVersion ?? (platform === 'linux' ? readProbeText('/proc/version', probe) : '');
  const isWsl2 = isWslEnv(platform, env, procVersion);
  const isRemoteSsh =
    platform === 'linux' &&
    !isWsl2 &&
    (env.ANTIGRAVITY_REMOTE_SSH === '1' ||
      Boolean((env.SSH_CONNECTION || env.SSH_CLIENT || env.SSH_TTY) && !env.DISPLAY && !env.WAYLAND_DISPLAY));
  let runtimeKind = platform === 'darwin' ? 'macos' : platform === 'win32' ? 'windows' : 'linux-desktop';
  let wslNetworkMode;
  let cachedWinUsers = null;
  const getWinUsers = () => {
    if (!cachedWinUsers) cachedWinUsers = listWindowsUsers(probe);
    return cachedWinUsers;
  };
  if (isWsl2) {
    const override = env.AGY_WSL_NETWORK_MODE?.toLowerCase();
    const config =
      probe.wslConfig ??
      (readProbeText(posix.join(probe.homeDir ?? homedir(), '.wslconfig'), probe) ||
        getWinUsers()
          .map((user) => readProbeText(`/mnt/c/Users/${user}/.wslconfig`, probe))
          .find(Boolean) ||
        '');
    const mirrored = config
      .split(/\r?\n/)
      .some((line) => /^\s*networkingMode\s*=\s*mirrored\s*$/i.test(line.split(/[;#]/)[0]));
    wslNetworkMode = override === 'mirrored' || override === 'nat' ? override : mirrored ? 'mirrored' : 'nat';
    runtimeKind = wslNetworkMode === 'mirrored' ? 'wsl2-mirrored' : 'wsl2-nat';
  } else if (isRemoteSsh) {
    runtimeKind = 'remote-ssh';
  }
  return {
    runtimeKind,
    platform,
    isWsl2,
    isRemoteSsh,
    ...(isWsl2 ? { wslDistro: env.WSL_DISTRO_NAME || undefined, wslNetworkMode } : {}),
    _getWinUsers: getWinUsers
  };
}

export function resolveCdpHostCandidatesFromRuntime(runtime, probe = {}) {
  const env = probe.env ?? process.env;
  const gateway =
    runtime.runtimeKind === 'wsl2-nat'
      ? extractWslHostGatewayIp(probe.resolvConf ?? readProbeText('/etc/resolv.conf', probe))
      : null;
  return [
    ...new Set(
      [env.AGY_CDP_HOST || '', '127.0.0.1', gateway || '']
        .filter(isSafeCdpHost)
        .map((host) => (host === '[::1]' ? '::1' : host.toLowerCase()))
    )
  ];
}

export function resolveDevToolsPortFilesFromRuntime(runtime, probe = {}) {
  const env = probe.env ?? process.env;
  const home = probe.homeDir ?? homedir();
  const candidates = [];
  const explicit = env.AGY_BROWSER_ACTIVE_PORT_FILE;
  if (explicit?.trim() && !explicit.includes('\0')) candidates.push(explicit);
  if (runtime.platform === 'darwin') {
    candidates.push(posix.join(home, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort'));
  } else if (runtime.platform === 'win32') {
    candidates.push(
      win32.join(env.APPDATA || win32.join(home, 'AppData', 'Roaming'), 'Antigravity', 'DevToolsActivePort')
    );
  } else {
    candidates.push(posix.join(env.XDG_CONFIG_HOME || posix.join(home, '.config'), 'Antigravity', 'DevToolsActivePort'));
    if (runtime.isWsl2) {
      const users = typeof runtime._getWinUsers === 'function' ? runtime._getWinUsers() : listWindowsUsers(probe);
      candidates.push(...users.map((user) => `/mnt/c/Users/${user}/AppData/Roaming/Antigravity/DevToolsActivePort`));
    }
  }
  return [...new Set(candidates.filter((candidate) => !candidate.includes('\0')))];
}

export function discoverDevToolsPortFromRuntime(runtime, probe = {}) {
  const candidates = resolveDevToolsPortFilesFromRuntime(runtime, probe);
  const explicit = parseCdpPort((probe.env ?? process.env).AGY_CDP_PORT || '');
  if (explicit !== null) return { port: explicit, portFile: 'env:AGY_CDP_PORT', candidates };
  for (const path of candidates) {
    if (!probePathExists(path, probe)) continue;
    const port = parseCdpPort(readProbeText(path, probe).split(/\r?\n/)[0] || '');
    if (port !== null) return { port, portFile: path, candidates };
  }
  return { port: null, portFile: null, candidates };
}
