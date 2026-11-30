// 跨平台只读探测与路径映射；所有系统输入均可替换，诊断摘要不携带远端地址或用户名。
import { homedir, release } from 'node:os';
import { posix, win32 } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import {
  detectBasePlatformRuntime,
  discoverDevToolsPortFromRuntime,
  extractWslHostGatewayIp,
  isSafeCdpHost,
  isSafePathSegment,
  isWslEnv,
  parseCdpPort,
  probePathExists,
  redactDiagnosticPath,
  resolveCdpHostCandidatesFromRuntime,
  resolveDevToolsPortFilesFromRuntime,
  type BasePlatformProbeEnv
} from '../shared/platform-probe.mjs';
import type { PlatformRuntimeDiagnostics, PlatformRuntimeKind } from '../shared/types.js';

export type PlatformProbeEnv = BasePlatformProbeEnv;
export { extractWslHostGatewayIp, isSafeCdpHost };

const RUNTIME_LABELS: Record<PlatformRuntimeKind, [string, string]> = {
  macos: ['macOS 桌面', 'macOS Desktop'],
  windows: ['Windows 桌面', 'Windows Desktop'],
  'linux-desktop': ['Linux 桌面', 'Linux Desktop'],
  'wsl2-mirrored': ['WSL2（Mirrored 网络）', 'WSL2 (Mirrored)'],
  'wsl2-nat': ['WSL2（NAT 网络）', 'WSL2 (NAT)'],
  'remote-ssh': ['Remote SSH（无头远端）', 'Remote SSH (Headless)']
};

function runtimeLabelFor(kind: PlatformRuntimeKind, locale?: string): string {
  const [zh, en] = RUNTIME_LABELS[kind];
  return pickLocaleText(locale, zh, en);
}

export function detectPlatformRuntime(probe: PlatformProbeEnv = {}) {
  const { _getWinUsers: _ignored, ...base } = detectBasePlatformRuntime(probe);
  return {
    ...base,
    runtimeLabel: runtimeLabelFor(base.runtimeKind, probe.locale)
  };
}

export function resolveCdpHostCandidates(probe: PlatformProbeEnv = {}): string[] {
  return resolveCdpHostCandidatesFromRuntime(detectBasePlatformRuntime(probe), probe);
}

export function resolveDevToolsPortFileCandidates(probe: PlatformProbeEnv = {}): string[] {
  return resolveDevToolsPortFilesFromRuntime(detectBasePlatformRuntime(probe), probe);
}

export function discoverDevToolsPort(probe: PlatformProbeEnv = {}): { port: number | null; portFile: string | null; candidates: string[] } {
  return discoverDevToolsPortFromRuntime(detectBasePlatformRuntime(probe), probe);
}

export function rewriteCdpWebSocketUrl(rawWsUrl: string, targetHost: string, expectedPort?: number): string | null {
  if (!isSafeCdpHost(targetHost) || /[\s\\\x00-\x1f]/.test(rawWsUrl)) return null;
  // URL 会自动规范化数字型 IPv4 等畸形写法，因此解析前后都校验主机；指定 expectedPort 时进一步锁定 /devtools/ 路径与目标端口。
  const authority = /^wss?:\/\/(\[[^\]]+\]|[^/:?#]+)(?::(\d+))?(?:[/?#]|$)/i.exec(rawWsUrl);
  if (!authority || !isSafeCdpHost(authority[1]) || (authority[2] && parseCdpPort(authority[2]) === null)) return null;
  try {
    const url = new URL(rawWsUrl);
    if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password || url.hash || !isSafeCdpHost(url.hostname)) return null;
    if (expectedPort !== undefined) {
      if (!url.pathname.startsWith('/devtools/')) return null;
      if (url.port && url.port !== String(expectedPort)) return null;
    }
    const host = targetHost.replace(/^\[|\]$/g, '');
    url.hostname = host.includes(':') ? `[${host}]` : host;
    return url.toString();
  } catch {
    return null;
  }
}

/** 只处理字符串，不读取配置或文件；内核标识仅作无环境变量时的 WSL 兜底。 */
export function mapCrossPlatformPath(rawPath: string, probe: PlatformProbeEnv = {}): string {
  if (rawPath.includes('\0')) return rawPath;
  const platform = probe.platform ?? process.platform;
  const env = probe.env ?? process.env;
  const isWsl2 = isWslEnv(platform, env, probe.procVersion ?? (probe.platform === undefined ? release() : ''));
  const matchesDistro = (distro: string) => !env.WSL_DISTRO_NAME || distro.toLowerCase() === env.WSL_DISTRO_NAME.toLowerCase();
  const remote = /^vscode-remote:\/\/(wsl|ssh-remote)\+([^/?#]+)(\/[^?#]*)?(?:[?#].*)?$/i.exec(rawPath);
  if (remote) {
    try {
      const distro = decodeURIComponent(remote[2]);
      const decoded = decodeURIComponent(remote[3] || '/');
      if (/[\0\\]/.test(decoded)) return rawPath;
      const path = posix.normalize(`/${decoded.replace(/^\/+/, '')}`);
      if (remote[1].toLowerCase() === 'ssh-remote') return path;
      if (!isSafePathSegment(distro)) return rawPath;
      if (isWsl2 && matchesDistro(distro)) return path;
      if (platform === 'win32') return `\\\\wsl.localhost\\${distro}${path.replace(/\//g, '\\')}`;
    } catch {
      // 非法百分号编码保持原样，不进行二次解码。
    }
    return rawPath;
  }
  if (isWsl2) {
    const drive = /^([a-z]):[\\/](.*)$/i.exec(rawPath);
    // 先在盘符根内归一化，防止 .. 越过 /mnt/<盘符> 挂载边界。
    if (drive) return `/mnt/${drive[1].toLowerCase()}${posix.normalize(`/${drive[2].replace(/\\/g, '/')}`)}`;
    const unc = /^\\\\wsl(?:\$|\.localhost)\\([^\\]+)(\\.*)?$/i.exec(rawPath);
    if (unc && isSafePathSegment(unc[1]) && matchesDistro(unc[1])) return posix.normalize((unc[2] || '\\').replace(/\\/g, '/'));
  }
  if (platform === 'win32') {
    const mount = /^\/mnt\/([a-z])(?:\/(.*))?$/i.exec(rawPath);
    if (mount) return win32.normalize(`${mount[1].toUpperCase()}:\\${(mount[2] || '').replace(/\//g, '\\')}`);
  }
  return rawPath;
}

/** 纯内存生成 CDP 连接指引，供诊断页与 Sidecar 轮询零 IO 共用。 */
export function formatCdpGuidance(
  runtime: Pick<PlatformRuntimeDiagnostics, 'isRemoteSsh' | 'isWsl2' | 'wslNetworkMode'>,
  locale?: string
): string {
  if (runtime.isRemoteSsh) {
    return pickLocaleText(
      locale,
      'Remote SSH 环境：Layer 1 只读遥测与工作台已就绪；Layer 2 桌面增强请在本地客户端开启或通过 SSH 端口转发 + AGY_CDP_HOST 连接，并设置 AGY_CDP_PORT。',
      'Remote SSH: Layer 1 read-only telemetry & dashboard are ready. Enable Layer 2 on your local desktop client or connect via SSH port forwarding with AGY_CDP_HOST and AGY_CDP_PORT.'
    );
  }
  if (runtime.isWsl2) {
    const modeHint = runtime.wslNetworkMode === 'nat'
      ? pickLocaleText(locale, 'NAT 模式可设置私网 AGY_CDP_HOST（需宿主端口可达），或开启 Mirrored 网络。', 'In NAT mode, set a private AGY_CDP_HOST (reachable from WSL) or enable Mirrored networking. ')
      : pickLocaleText(locale, 'Mirrored 模式优先使用回环连接。', 'Mirrored mode prefers loopback connections. ');
    return pickLocaleText(
      locale,
      '请在 Windows 宿主以 --remote-debugging-port=0 启动 Antigravity；{modeHint}必要时指定 AGY_BROWSER_ACTIVE_PORT_FILE 或 AGY_CDP_PORT。',
      'Launch Antigravity on Windows host with --remote-debugging-port=0. {modeHint}Set AGY_BROWSER_ACTIVE_PORT_FILE or AGY_CDP_PORT if needed.',
      undefined,
      { modeHint }
    );
  }
  return pickLocaleText(
    locale,
    '请以 --remote-debugging-port=0 启动 Antigravity；可通过 AGY_CDP_PORT 或 AGY_BROWSER_ACTIVE_PORT_FILE 指定调试端口。',
    'Launch Antigravity with --remote-debugging-port=0; optionally set AGY_CDP_PORT or AGY_BROWSER_ACTIVE_PORT_FILE.'
  );
}

export function diagnosePlatformRuntime(probe: PlatformProbeEnv = {}): PlatformRuntimeDiagnostics {
  const loc = probe.locale;
  const baseRuntime = detectBasePlatformRuntime(probe);
  const { _getWinUsers: _ignored, ...cleanBase } = baseRuntime;
  const runtime = { ...cleanBase, runtimeLabel: runtimeLabelFor(cleanBase.runtimeKind, loc) };
  const env = probe.env ?? process.env;
  const home = probe.homeDir ?? homedir();
  const paths = runtime.platform === 'win32' ? win32 : posix;
  const appDataDir = probe.appDataDir || env.ANTIGRAVITY_APP_DATA_DIR || paths.join(home, '.gemini', 'antigravity');
  const dataDirChecks = {
    appDataExists: probePathExists(appDataDir, probe),
    brainExists: probePathExists(paths.join(appDataDir, 'brain'), probe),
    daemonExists: probePathExists(paths.join(appDataDir, 'daemon'), probe),
    cliDirExists: probePathExists(probe.cliDir || paths.join(home, '.gemini', 'antigravity-cli'), probe)
  };
  let sqliteAvailable = probe.sqliteAvailable;
  if (sqliteAvailable === undefined) {
    try {
      sqliteAvailable = typeof process.getBuiltinModule?.('node:sqlite')?.DatabaseSync === 'function';
    } catch {
      sqliteAvailable = false;
    }
  }
  // 复用单次 detectBasePlatformRuntime 结果，消除 3 次重复探测 /proc/version 与 .wslconfig
  const port = discoverDevToolsPortFromRuntime(baseRuntime, probe);
  const hostCandidates = resolveCdpHostCandidatesFromRuntime(baseRuntime, probe);
  const supportedAutoRelaunch = ['macos', 'windows'].includes(runtime.runtimeKind) && env.AGY_PRISM_NO_AUTO_RELAUNCH !== '1';
  const guidance = formatCdpGuidance(runtime, loc);
  const nodeVersion = probe.nodeVersion ?? process.versions.node;
  const nodeOk = Number(nodeVersion.replace(/^v/, '').split('.')[0]) >= 22 && sqliteAvailable;
  const dataReady = dataDirChecks.appDataExists && dataDirChecks.brainExists && dataDirChecks.daemonExists;
  const readyLabel = pickLocaleText(loc, '就绪', 'Ready');
  const pendingLabel = pickLocaleText(loc, '待初始化', 'Not initialized');
  const portDetail = port.port
    ? pickLocaleText(loc, '发现端口 {port}（尚未验证连接）', 'Found port {port} (unverified)', undefined, { port: port.port })
    : runtime.isRemoteSsh
      ? pickLocaleText(loc, '请连接本地宿主侧', 'Connect via local desktop host')
      : pickLocaleText(loc, '未检测到调试端口', 'No debugging port detected');
  const relaunchDetail = supportedAutoRelaunch
    ? pickLocaleText(loc, '支持自动温和重启', 'Auto gentle relaunch supported')
    : pickLocaleText(loc, '需在桌面宿主侧启动', 'Launch on desktop host side');
  return {
    ...runtime, arch: probe.arch ?? process.arch, nodeVersion,
    appDataDir: redactDiagnosticPath(appDataDir, home), dataDirChecks,
    cdpProbe: {
      hostCandidates,
      portFileCandidates: port.candidates.map((path) => redactDiagnosticPath(path, home)),
      detectedPortFile: port.portFile ? redactDiagnosticPath(port.portFile, home) : null,
      detectedPort: port.port, supportedAutoRelaunch, guidance
    },
    checks: [
      { id: 'runtime', label: pickLocaleText(loc, '运行形态', 'Runtime'), status: runtime.isWsl2 || runtime.isRemoteSsh ? 'info' : 'ok', detail: runtime.runtimeLabel },
      {
        id: 'node-sqlite',
        label: pickLocaleText(loc, 'Node 与 SQLite', 'Node & SQLite'),
        status: nodeOk ? 'ok' : 'warn',
        detail: `Node ${nodeVersion} · node:sqlite ${sqliteAvailable ? pickLocaleText(loc, '可用', 'Available') : pickLocaleText(loc, '不可用，请使用 Node 22.13+ 且启用内置 SQLite', 'Unavailable; use Node 22.13+ with built-in SQLite')}`
      },
      {
        id: 'data-dir',
        label: pickLocaleText(loc, '会话数据目录', 'Session Data Dir'),
        status: dataReady ? 'ok' : 'warn',
        detail: `brain ${dataDirChecks.brainExists ? readyLabel : pendingLabel} · daemon ${dataDirChecks.daemonExists ? readyLabel : pendingLabel} · CLI ${dataDirChecks.cliDirExists ? readyLabel : pendingLabel}`
      },
      {
        id: 'cdp-bridge',
        label: pickLocaleText(loc, 'CDP 桌面桥接', 'CDP Desktop Bridge'),
        status: port.port ? 'ok' : 'info',
        detail: `${portDetail} · ${relaunchDetail}`
      }
    ]
  };
}
