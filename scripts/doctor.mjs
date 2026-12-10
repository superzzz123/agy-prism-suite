import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join, posix, resolve, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  detectBasePlatformRuntime,
  discoverDevToolsPortFromRuntime,
  probePathExists,
  redactDiagnosticPath,
  resolveCdpHostCandidatesFromRuntime
} from '../src/shared/platform-probe.mjs';
import { COPY_RECEIPT_FILE, PLUGIN_NAME, discoverLsEndpoints, extractPrismMcpState } from './install.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const defaultRootDir = resolve(__dirname, '..');

function diagnoseDoctorPlatform(options, sqliteOk) {
  const baseRuntime = detectBasePlatformRuntime(options);
  const { _getWinUsers: _ignored, ...cleanBase } = baseRuntime;
  const { runtimeKind, platform, isWsl2, isRemoteSsh, wslNetworkMode } = cleanBase;
  const env = options.env ?? process.env;
  const home = options.homeDir ?? homedir();
  const paths = platform === 'win32' ? win32 : posix;
  const runtimeLabel = {
    macos: 'macOS 桌面', windows: 'Windows 桌面', 'linux-desktop': 'Linux 桌面',
    'wsl2-mirrored': 'WSL2（Mirrored 网络）', 'wsl2-nat': 'WSL2（NAT 网络）', 'remote-ssh': 'Remote SSH（无头远端）'
  }[runtimeKind];
  const port = discoverDevToolsPortFromRuntime(baseRuntime, options);
  const hostCandidates = resolveCdpHostCandidatesFromRuntime(baseRuntime, options);
  const appDataDir = options.appDataDir || env.ANTIGRAVITY_APP_DATA_DIR || paths.join(home, '.gemini', 'antigravity');
  const dataDirChecks = {
    appDataExists: probePathExists(appDataDir, options),
    brainExists: probePathExists(paths.join(appDataDir, 'brain'), options),
    daemonExists: probePathExists(paths.join(appDataDir, 'daemon'), options),
    cliDirExists: probePathExists(options.cliDir || paths.join(home, '.gemini', 'antigravity-cli'), options)
  };
  const guidance = isRemoteSsh
    ? 'Remote SSH 环境：Layer 1 只读遥测与工作台已就绪；Layer 2 桌面增强请在本地客户端开启或通过 SSH 端口转发 + AGY_CDP_HOST 连接，并设置 AGY_CDP_PORT。'
    : isWsl2
      ? `请在 Windows 宿主以 --remote-debugging-port=0 启动 Antigravity；${wslNetworkMode === 'nat' ? 'NAT 模式可设置私网 AGY_CDP_HOST（需宿主端口可达），或开启 Mirrored 网络。' : 'Mirrored 模式优先使用回环连接。'}必要时指定 AGY_BROWSER_ACTIVE_PORT_FILE 或 AGY_CDP_PORT。`
      : '请以 --remote-debugging-port=0 启动 Antigravity；可通过 AGY_CDP_PORT 或 AGY_BROWSER_ACTIVE_PORT_FILE 指定调试端口。';
  const nodeVersion = options.nodeVersion ?? process.versions.node;
  const nodeOk = Number(nodeVersion.replace(/^v/, '').split('.')[0]) >= 22 && sqliteOk;
  const dataReady = dataDirChecks.appDataExists && dataDirChecks.brainExists && dataDirChecks.daemonExists;
  const supportedAutoRelaunch = ['macos', 'windows'].includes(runtimeKind) && env.AGY_PRISM_NO_AUTO_RELAUNCH !== '1';
  return {
    ...cleanBase, runtimeLabel, arch: options.arch ?? process.arch, nodeVersion,
    appDataDir: redactDiagnosticPath(appDataDir, home), dataDirChecks,
    cdpProbe: {
      hostCandidates, portFileCandidates: port.candidates.map((path) => redactDiagnosticPath(path, home)),
      detectedPortFile: port.portFile ? redactDiagnosticPath(port.portFile, home) : null,
      detectedPort: port.port, supportedAutoRelaunch, guidance
    },
    checks: [
      { id: 'runtime', label: '运行形态', status: isWsl2 || isRemoteSsh ? 'info' : 'ok', detail: runtimeLabel },
      { id: 'node-sqlite', label: 'Node 与 SQLite', status: nodeOk ? 'ok' : 'warn', detail: `Node ${nodeVersion} · node:sqlite ${sqliteOk ? '可用' : '不可用，请使用 Node 22.13+ 且启用内置 SQLite'}` },
      { id: 'data-dir', label: '会话数据目录', status: dataReady ? 'ok' : 'warn', detail: `brain ${dataDirChecks.brainExists ? '就绪' : '待初始化'} · daemon ${dataDirChecks.daemonExists ? '就绪' : '待初始化'} · CLI ${dataDirChecks.cliDirExists ? '就绪' : '待初始化'}` },
      { id: 'cdp-bridge', label: 'CDP 桌面桥接', status: port.port ? 'ok' : 'info', detail: `${port.port ? `发现端口 ${port.port}（尚未验证连接）` : isRemoteSsh ? '请连接本地宿主侧' : '未检测到调试端口'} · ${supportedAutoRelaunch ? '支持自动温和重启' : '需在桌面宿主侧启动'}` }
    ]
  };
}

function resolveDoctorWindowsCmdShim(cmdPath, options) {
  const read = options.readFileSync ?? readFileSync;
  const nodeExec = options.execPath ?? process.execPath;
  try {
    if (!probePathExists(cmdPath, options)) return null;
    const raw = read(cmdPath, 'utf8');
    const dir = win32.dirname(cmdPath);
    const scriptMatch =
      /"%dp0%\\([^"\r\n]+\.(?:m?js|cjs))"/i.exec(raw) ??
      /"%~dp0\\?([^"\r\n]+\.(?:m?js|cjs))"/i.exec(raw);
    if (scriptMatch) {
      const target = win32.resolve(dir, scriptMatch[1]);
      if (probePathExists(target, options)) {
        return { command: nodeExec, args: [target, '--version'] };
      }
    }
    const exeMatch = /"%~?dp0\\?([^"\r\n]+\.exe)"/i.exec(raw);
    if (exeMatch) {
      const target = win32.resolve(dir, exeMatch[1]);
      if (probePathExists(target, options)) {
        return { command: target, args: ['--version'] };
      }
    }
  } catch {
    // 忽略无法解析的批处理脚本
  }
  return null;
}

function probeAgyCli(options) {
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const home = options.homeDir ?? homedir();
  const run = options.execFileSync ?? execFileSync;
  const paths = platform === 'win32' ? win32 : posix;
  const agyEnv = env.AGY_BIN?.trim();
  const localAppData = env.LOCALAPPDATA?.trim() || paths.join(home, 'AppData', 'Local');
  const appData = env.APPDATA?.trim() || paths.join(home, 'AppData', 'Roaming');
  // 额外用户目录与环境变量路径仅在文件实际存在时探测，避免无效子进程开销并保留默认探测顺序。
  const extraPaths = platform === 'darwin'
    ? [
        ...(agyEnv ? [agyEnv] : []),
        paths.join(home, '.local', 'bin', 'agy'),
        paths.join(home, '.agy', 'bin', 'agy'),
        '/Applications/Antigravity.app/Contents/Resources/app/bin/agy'
      ]
    : platform === 'win32'
      ? [
          ...(agyEnv ? [agyEnv] : []),
          paths.join(localAppData, 'agy', 'bin', 'agy.exe'),
          paths.join(home, '.local', 'bin', 'agy.exe'),
          paths.join(home, '.local', 'bin', 'agy.cmd'),
          paths.join(home, '.agy', 'bin', 'agy.exe'),
          paths.join(appData, 'npm', 'agy.cmd')
        ]
      : [
          ...(agyEnv ? [agyEnv] : []),
          paths.join(home, '.local', 'bin', 'agy'),
          paths.join(home, '.agy', 'bin', 'agy')
        ];
  const existingExtras = extraPaths.filter((candidate) => probePathExists(candidate, options));
  const defaults = platform === 'darwin'
    ? ['/opt/homebrew/bin/agy', '/usr/local/bin/agy', 'agy']
    : platform === 'win32'
      ? ['agy.cmd', 'agy.exe', 'agy']
      : ['/usr/local/bin/agy', 'agy'];
  const candidates = [...new Set([...existingExtras, ...defaults])];
  for (const candidate of candidates) {
    try {
      const lower = candidate.toLowerCase();
      let command = candidate;
      let args = ['--version'];
      if (platform === 'win32' && (lower.endsWith('.cmd') || lower.endsWith('.bat'))) {
        if (lower === 'agy.cmd') {
          // 固定裸名由 cmd.exe 启动；禁止把动态环境路径拼入 cmd.exe /c，避免命令注入。
          command = 'cmd.exe';
          args = ['/d', '/s', '/c', 'agy.cmd --version'];
        } else {
          // 显式 .cmd/.bat 路径解析底层 Node 脚本或 .exe，避免 Node 22+ 直接执行 .cmd 抛 EINVAL。
          const unwrapped = resolveDoctorWindowsCmdShim(candidate, options);
          if (!unwrapped) continue;
          command = unwrapped.command;
          args = unwrapped.args;
        }
      }
      const out = run(command, args,
        { encoding: 'utf8', timeout: 4000, windowsHide: true, env, stdio: ['ignore', 'pipe', 'pipe'] });
      return String(out).trim() || 'available';
    } catch {
      // PATH 或安装路径不匹配时继续下一候选。
    }
  }
  return null;
}

async function postLsRpc(endpoint, method, body = {}, timeoutMs = 4000) {
  try {
    const resp = await fetch(
      `${endpoint.baseUrl}/exa.language_server_pb.LanguageServerService/${method}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-codeium-csrf-token': endpoint.csrfToken
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs)
      }
    );
    const text = await resp.text();
    if (!resp.ok) {
      return { ok: false, status: resp.status, error: text.slice(0, 200) || `HTTP ${resp.status}` };
    }
    return { ok: true, status: resp.status, data: text.trim() ? JSON.parse(text) : {} };
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function runDoctor(options = {}) {
  const rootDir = resolve(options.rootDir || defaultRootDir);
  const pluginsDir = resolve(options.pluginsDir || join(options.homeDir ?? homedir(), '.gemini', 'config', 'plugins'));
  const log = options.quiet ? () => {} : (msg) => console.log(redactDiagnosticPath(msg, options.homeDir ?? homedir()));
  // 顶层 report.nodeVersion 保留原有字段语义（当前进程 process.version），跨平台模拟版本由 platformEnv.nodeVersion 承载
  const report = {
    nodeVersion: process.version,
    sqliteOk: false,
    agyCliOk: false,
    distOk: false,
    installKind: 'missing',
    lsConnected: false,
    pluginDiscovered: false,
    pluginDisabled: false,
    prismReady: false,
    fastReady: false,
    hasGlobalEntrypoint: false,
    potentialConflicts: []
  };

  log('=== Agy Prism Suite Doctor ===');
  log(`Node.js: ${options.nodeVersion ?? process.version}`);

  // 1. 检查 node:sqlite
  try {
    const mod = options.sqliteAvailable === undefined ? await import('node:sqlite') : null;
    report.sqliteOk = options.sqliteAvailable ?? (typeof mod?.DatabaseSync === 'function');
    log(`node:sqlite: ${report.sqliteOk ? 'OK' : 'MISSING'}`);
  } catch (err) {
    log(`node:sqlite: MISSING (${String(err)})`);
  }

  // 2. 检查 agy CLI
  const cliVersion = probeAgyCli(options);
  report.agyCliOk = cliVersion !== null;
  log(cliVersion === null ? 'agy CLI: NOT FOUND in PATH (后台自动命名与宠物问答依赖 agy)' : `agy CLI: OK (${cliVersion})`);

  // 共享摘要只展示运行形态与脱敏路径，不输出 SSH 会话原始内容。
  report.platformEnv = diagnoseDoctorPlatform(options, report.sqliteOk);
  const pe = report.platformEnv;
  log('\n=== 跨平台运行环境诊断 ===');
  log(`${pe.runtimeLabel} · ${pe.platform}/${pe.arch}`);
  log(`Data directory: ${pe.appDataDir}`);
  for (const check of pe.checks) log(`[${check.status}] ${check.label}: ${check.detail}`);
  log(`CDP port files: ${pe.cdpProbe.portFileCandidates.join(' | ')}`);
  log(`CDP detected: ${pe.cdpProbe.detectedPortFile || 'NONE'}${pe.cdpProbe.detectedPort ? ` (${pe.cdpProbe.detectedPort})` : ''}`);
  log(pe.cdpProbe.guidance);

  // 3. 检查构建产物
  const serverPath = join(rootDir, 'dist', 'mcp-server.mjs');
  const htmlPath = join(rootDir, 'dist', 'app.html');
  const hasServer = existsSync(serverPath);
  const hasHtml = existsSync(htmlPath);
  report.distOk = hasServer && hasHtml;
  log(`dist/mcp-server.mjs: ${hasServer ? 'OK' : 'MISSING'}`);
  log(`dist/app.html:       ${hasHtml ? 'OK' : 'MISSING'}`);

  // 3.5 检查同行插件潜在冲突（只读目录扫描）
  if (existsSync(pluginsDir)) {
    try {
      const overlapRx = /^(agy-fast|agy-dart|agy-powertools|agy-max|obsidian-prism|agy-monitor|agy-claude-style|agy-capsule|oil-agy-title)$/i;
      for (const name of readdirSync(pluginsDir)) {
        if (name === PLUGIN_NAME || !overlapRx.test(name)) continue;
        try {
          const dir = join(pluginsDir, name);
          if (!statSync(dir).isDirectory()) continue;
          const manifestPath = join(dir, 'plugin.json');
          if (existsSync(manifestPath)) {
            const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
            if (manifest?.disabled === true) continue;
          }
          report.potentialConflicts.push(name);
        } catch {
          // 忽略不可读项
        }
      }
    } catch {
      // 忽略目录不可读
    }
  }
  log(
    `Plugin conflicts:    ${report.potentialConflicts.length === 0 ? 'NONE' : `DETECTED (${report.potentialConflicts.join(', ')})`}`
  );

  // 4. 检查插件挂载方式（软链 / 原子复制目录）
  const linkPath = join(pluginsDir, PLUGIN_NAME);
  if (existsSync(linkPath)) {
    const st = lstatSync(linkPath);
    if (st.isSymbolicLink()) {
      report.installKind = 'symlink';
      log(`Plugin mount:        OK (symlink: ${linkPath} -> ${readlinkSync(linkPath)})`);
    } else if (existsSync(join(linkPath, COPY_RECEIPT_FILE))) {
      report.installKind = 'copy';
      log(`Plugin mount:        OK (atomic copy: ${linkPath})`);
    } else {
      report.installKind = 'directory';
      log(`Plugin mount:        OK (directory: ${linkPath})`);
    }
  } else {
    log('Plugin mount:        NOT INSTALLED');
  }

  // 5. 检查本机 Language Server 只读连通性、插件发现状态与 MCP 入口注册状态
  const endpoints = options.lsEndpoints || discoverLsEndpoints(options.appDataDir || options.env?.ANTIGRAVITY_APP_DATA_DIR);
  if (endpoints.length === 0) {
    log(`Local LS RPC:        NOT DETECTED (env unset, daemon dir exists=${pe.dataDirChecks.daemonExists})`);
    return report;
  }

  const maskEndpointHost = (h) => (['127.0.0.1', 'localhost', '::1', '[::1]'].includes(String(h || '').toLowerCase()) ? h : '<remote-host>');
  let activeEndpoint = null;
  let cachedPluginsRes = null;
  for (const ep of endpoints) {
    const quotaRes = await postLsRpc(ep, 'RetrieveUserQuotaSummary', {}, 4000);
    if (quotaRes.ok) {
      activeEndpoint = ep;
      report.lsConnected = true;
      const groups = quotaRes.data?.response?.groups?.length ?? 0;
      log(`Local LS RPC (${ep.source}): OK (${groups} quota groups via ${maskEndpointHost(ep.endpointHost)})`);
      break;
    }
  }

  if (!activeEndpoint) {
    // 即使额度接口暂时不可用，仍尝试通过 GetAllPlugins 检查本地插件与 MCP 状态
    for (const ep of endpoints) {
      const probe = await postLsRpc(ep, 'GetAllPlugins', {}, 4000);
      if (probe.ok) {
        activeEndpoint = ep;
        cachedPluginsRes = probe;
        report.lsConnected = true;
        log(`Local LS RPC (${ep.source}): OK (via ${maskEndpointHost(ep.endpointHost)}, quota endpoint unavailable)`);
        break;
      }
    }
  }

  if (!activeEndpoint) {
    log('Local LS RPC:        UNREACHABLE (Antigravity may not be running)');
    return report;
  }

  const pluginsRes = cachedPluginsRes ?? (await postLsRpc(activeEndpoint, 'GetAllPlugins', {}, 4000));
  if (pluginsRes.ok) {
    const plugins = Array.isArray(pluginsRes.data?.plugins) ? pluginsRes.data.plugins : [];
    const matched = plugins.find(
      (p) => p?.name === PLUGIN_NAME || String(p?.path || '').replace(/\\/g, '/').endsWith(`/${PLUGIN_NAME}`)
    );
    report.pluginDiscovered = Boolean(matched);
    report.pluginDisabled = Boolean(matched?.disabled);
    if (!matched) {
      log('Plugin in LS:        NOT DISCOVERED (请重启 Antigravity 重新扫描插件目录)');
    } else if (matched.disabled) {
      log('Plugin in LS:        DISABLED (请在 Antigravity Customizations → Installed 中启用)');
    } else {
      log(`Plugin in LS:        OK (enabled, mcpServers=${matched.mcpServers?.length ?? 0})`);
    }
  }

  const mcpRes = await postLsRpc(activeEndpoint, 'GetMcpServerStates', {}, 4000);
  if (mcpRes.ok) {
    const mcp = extractPrismMcpState(mcpRes.data);
    report.prismReady = mcp.prismReady;
    report.fastReady = mcp.fastReady;
    report.hasGlobalEntrypoint = mcp.hasGlobalEntrypoint;
    log(
      `MCP Servers:         prism=${mcp.prismStatus}, fast=${mcp.fastStatus}, sidebarEntry=${mcp.hasGlobalEntrypoint ? 'Prism Suite (OK)' : 'MISSING'}`
    );
    if (!mcp.prismReady || !mcp.hasGlobalEntrypoint) {
      log(
        '[建议] 左侧栏「Prism Suite」入口尚未就绪：请重启一次 Antigravity，或在 Customizations → Installed 切一次关→开 / 在 MCP 服务中重启 agy-prism-suite_prism。'
      );
    }
  }

  return report;
}

function isExecutedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}

if (isExecutedDirectly()) {
  runDoctor().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
