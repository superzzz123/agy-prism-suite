import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildPosixExtraCliPaths,
  buildWindowsRawCliPaths,
  isExplicitCliPath,
  resolveWindowsCmdShim
} from '../src/shared/agy-cli-probe.mjs';
import { parseJsoncSafe } from '../src/shared/jsonc.mjs';
import { enforceOwnerOnlyMode, shouldIncludeRuntimeEntry } from './runtime-filter.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const defaultRootDir = resolve(__dirname, '..');

export const PLUGIN_NAME = 'agy-prism-suite';
export const COPY_RECEIPT_FILE = '.agy-prism-copy.json';

const CONFLICT_PLUGINS = [
  'oil-agy-title',
  'agy-powertools',
  'agy-fast',
  'obsidian-prism'
];

// 复制模式仅拷贝运行时必需文件，排除 node_modules、.git、.tmp 与大体积截图，避免非原子复制竞态
const RUNTIME_FILES = [
  'plugin.json',
  'mcp_config.json',
  'hooks.json',
  'package.json',
  'LICENSE',
  'README.md',
  'README_EN.md',
  'CHANGELOG.md'
];

const RUNTIME_DIRS = ['assets', 'dist', 'rules', 'sidecars', 'vendor'];

function isPidAlive(pid) {
  if (!pid || !Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

function normalizeLoopbackLsEndpoint(rawAddr) {
  const trimmed = String(rawAddr || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const u = new URL(candidate);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase();
    if (host !== '127.0.0.1' && host !== 'localhost' && host !== '::1' && host !== '[::1]') return null;
    return { baseUrl: `${u.protocol}//${u.host}`, endpointHost: u.host };
  } catch {
    return null;
  }
}

export function discoverLsEndpoints(appDataDir) {
  const results = [];
  const seenHosts = new Set();

  const envAddr = process.env.ANTIGRAVITY_LS_ADDRESS?.trim();
  const envCsrf = process.env.ANTIGRAVITY_CSRF_TOKEN?.trim();
  if (envAddr && envCsrf) {
    const safe = normalizeLoopbackLsEndpoint(envAddr);
    if (safe) {
      seenHosts.add(safe.endpointHost);
      results.push({
        baseUrl: safe.baseUrl,
        endpointHost: safe.endpointHost,
        csrfToken: envCsrf,
        source: 'env'
      });
    }
  }

  const baseDir =
    appDataDir ||
    process.env.ANTIGRAVITY_APP_DATA_DIR ||
    join(homedir(), '.gemini', 'antigravity');
  const daemonDir = join(baseDir, 'daemon');
  if (!existsSync(daemonDir)) return results;

  try {
    const dirStat = lstatSync(daemonDir);
    if (!dirStat.isDirectory() || dirStat.isSymbolicLink()) return results;
    const entries = readdirSync(daemonDir)
      .filter((name) => /\.json$/i.test(name) && !name.startsWith('.'))
      .map((name) => {
        const fullPath = join(daemonDir, name);
        let mtimeMs = 0;
        let safeFile = false;
        try {
          const st = lstatSync(fullPath);
          safeFile = st.isFile() && !st.isSymbolicLink() && st.size > 0 && st.size <= 64 * 1024;
          mtimeMs = st.mtimeMs;
        } catch {
          safeFile = false;
        }
        return { fullPath, mtimeMs, safeFile, isHub: /^hub_\d+\.json$/.test(name) };
      })
      .filter((item) => item.safeFile)
      .sort((a, b) => Number(b.isHub) - Number(a.isHub) || b.mtimeMs - a.mtimeMs);

    for (const item of entries) {
      try {
        const parsed = JSON.parse(readFileSync(item.fullPath, 'utf8'));
        const port = Number(parsed?.httpPort);
        if (!parsed?.csrfToken || !Number.isInteger(port) || port < 1 || port > 65535) continue;
        if (!isPidAlive(parsed.pid)) continue;
        const host = `127.0.0.1:${port}`;
        if (seenHosts.has(host)) continue;
        seenHosts.add(host);
        results.push({
          baseUrl: `http://${host}`,
          endpointHost: host,
          csrfToken: parsed.csrfToken,
          source: 'daemon_file'
        });
      } catch {
        // 忽略并发写入中的 daemon 描述文件
      }
    }
  } catch {
    // 目录不可读时安全降级
  }

  return results;
}

async function callLsRpc(endpoint, method, body = {}, timeoutMs = 5000) {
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
      return { ok: false, status: resp.status, error: text.slice(0, 240) || `HTTP ${resp.status}` };
    }
    return { ok: true, status: resp.status, data: text.trim() ? JSON.parse(text) : {} };
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : String(err) };
  }
}

export function extractPrismMcpState(mcpStatesResp) {
  const states = Array.isArray(mcpStatesResp?.states) ? mcpStatesResp.states : [];
  const findServer = (name) =>
    states.find((s) => (s?.spec?.serverName || s?.serverName || s?.name) === name) || null;

  const prismState = findServer(`${PLUGIN_NAME}_prism`);
  const fastState = findServer(`${PLUGIN_NAME}_fast`);
  const entrypoints = prismState?.toolUiMeta?.open_prism_dashboard?.entrypoints;
  const hasGlobalEntrypoint = Array.isArray(entrypoints)
    ? entrypoints.some((ep) => ep?.type === 'MCP_APP_ENTRYPOINT_TYPE_GLOBAL' || ep?.type === 'global')
    : false;

  return {
    prismStatus: prismState?.status || 'NOT_LOADED',
    fastStatus: fastState?.status || 'NOT_LOADED',
    prismReady: prismState?.status === 'MCP_SERVER_STATUS_READY',
    fastReady: fastState?.status === 'MCP_SERVER_STATUS_READY',
    hasGlobalEntrypoint
  };
}

export async function refreshRunningAntigravity(options = {}) {
  const endpoints = options.endpoints || discoverLsEndpoints(options.appDataDir);
  if (endpoints.length === 0) {
    return {
      connected: false,
      pluginDiscovered: false,
      pluginDisabled: false,
      pluginNeedsReview: false,
      workspaceRestricted: false,
      refreshedEndpointCount: 0,
      refreshedServers: [],
      prismStatus: 'NOT_LOADED',
      fastStatus: 'NOT_LOADED',
      prismReady: false,
      fastReady: false,
      hasGlobalEntrypoint: false
    };
  }

  const settleMs = typeof options.settleMs === 'number' ? options.settleMs : 600;
  const endpointResults = [];
  const allRefreshedServers = new Set();

  // 遍历所有存活本机 LS 端点（兼容桌面端 LS 与 CLI 1.6+ Shared Server 并存），避免首个 200 OK 后遗漏其余实例
  for (const endpoint of endpoints) {
    // 1. 先查 GetAllPlugins 促使 LS 重新扫描插件目录并确认启用/审核态
    const pluginsRes = await callLsRpc(endpoint, 'GetAllPlugins', {}, 5000);
    if (!pluginsRes.ok) continue;

    const plugins = Array.isArray(pluginsRes.data?.plugins) ? pluginsRes.data.plugins : [];
    const matched = plugins.find(
      (p) => p?.name === PLUGIN_NAME || String(p?.path || '').replace(/\\/g, '/').endsWith(`/${PLUGIN_NAME}`)
    );
    const pluginDiscovered = Boolean(matched);
    const pluginDisabled = Boolean(matched?.disabled);
    const pluginNeedsReview = Boolean(
      matched?.needsReview ||
        matched?.pendingReview ||
        matched?.pausedForReview ||
        /review/i.test(String(matched?.status || ''))
    );
    const workspaceRestricted = Boolean(
      matched?.restricted || matched?.restrictedMode || pluginsRes.data?.restrictedMode
    );

    // 2. 使用官方 RefreshMcpServers 尝试热拉起 prism 与 fast 两个 MCP 服务
    const refreshedServers = [];
    for (const serverName of [`${PLUGIN_NAME}_prism`, `${PLUGIN_NAME}_fast`]) {
      const r = await callLsRpc(endpoint, 'RefreshMcpServers', { serverName }, 6000);
      if (r.ok) {
        refreshedServers.push(serverName);
        allRefreshedServers.add(serverName);
      }
    }

    if (settleMs > 0) {
      await new Promise((r) => setTimeout(r, settleMs));
    }

    // 3. 只读检查 GetMcpServerStates 确认全局侧栏入口是否真正注册成功
    const statesRes = await callLsRpc(endpoint, 'GetMcpServerStates', {}, 5000);
    const mcp = statesRes.ok
      ? extractPrismMcpState(statesRes.data)
      : {
          prismStatus: 'UNKNOWN',
          fastStatus: 'UNKNOWN',
          prismReady: false,
          fastReady: false,
          hasGlobalEntrypoint: false
        };

    endpointResults.push({
      connected: true,
      endpointHost: endpoint.endpointHost,
      source: endpoint.source,
      pluginDiscovered,
      pluginDisabled,
      pluginNeedsReview,
      workspaceRestricted,
      refreshedServers,
      ...mcp
    });
  }

  if (endpointResults.length > 0) {
    const score = (r) =>
      (r.hasGlobalEntrypoint ? 8 : 0) +
      (r.prismReady ? 4 : 0) +
      (r.fastReady ? 2 : 0) +
      (r.pluginDiscovered ? 1 : 0);
    const primary = [...endpointResults].sort((a, b) => score(b) - score(a))[0];
    return {
      ...primary,
      pluginDiscovered: endpointResults.some((r) => r.pluginDiscovered),
      pluginDisabled: endpointResults.every((r) => r.pluginDisabled) && endpointResults.some((r) => r.pluginDisabled),
      pluginNeedsReview: endpointResults.some((r) => r.pluginNeedsReview),
      workspaceRestricted: endpointResults.some((r) => r.workspaceRestricted),
      refreshedEndpointCount: endpointResults.length,
      refreshedServers: [...allRefreshedServers]
    };
  }

  return {
    connected: false,
    pluginDiscovered: false,
    pluginDisabled: false,
    pluginNeedsReview: false,
    workspaceRestricted: false,
    refreshedEndpointCount: 0,
    refreshedServers: [],
    prismStatus: 'NOT_LOADED',
    fastStatus: 'NOT_LOADED',
    prismReady: false,
    fastReady: false,
    hasGlobalEntrypoint: false
  };
}

function isOwnedCopyDirectory(targetPath) {
  if (existsSync(join(targetPath, COPY_RECEIPT_FILE))) return true;
  try {
    const raw = readFileSync(join(targetPath, 'plugin.json'), 'utf8');
    const parsed = parseJsoncSafe(raw);
    return parsed?.name === PLUGIN_NAME;
  } catch {
    return false;
  }
}

function lstatOrNull(filePath) {
  try {
    return lstatSync(filePath);
  } catch {
    return null;
  }
}

export function copyRuntimeAtomically(rootDir, pluginsDir, targetPath, { force = false } = {}) {
  mkdirSync(pluginsDir, { recursive: true });
  const existingStat = lstatOrNull(targetPath);
  if (existingStat && !existingStat.isSymbolicLink()) {
    if (!isOwnedCopyDirectory(targetPath) || (!force && !existsSync(join(targetPath, COPY_RECEIPT_FILE)))) {
      throw new Error(`目标路径已存在非本脚本管理的目录，拒绝覆盖：${targetPath}（如需强制替换请加 --force）`);
    }
  }

  const stamp = `${process.pid}-${Date.now()}`;
  const stageDir = join(pluginsDir, `.${PLUGIN_NAME}.staging.${stamp}`);
  const backupDir = join(pluginsDir, `.${PLUGIN_NAME}.backup.${stamp}`);

  try {
    mkdirSync(stageDir, { recursive: true });

    for (const relFile of RUNTIME_FILES) {
      const src = join(rootDir, relFile);
      if (existsSync(src)) {
        const dst = join(stageDir, relFile);
        cpSync(src, dst);
        if (relFile === 'mcp_config.json') enforceOwnerOnlyMode(dst);
      }
    }

    for (const relDir of RUNTIME_DIRS) {
      const src = join(rootDir, relDir);
      if (existsSync(src)) {
        cpSync(src, join(stageDir, relDir), {
          recursive: true,
          filter: (srcPath) => shouldIncludeRuntimeEntry(src, srcPath)
        });
      }
    }

    // 校验核心产物已完整落入 staging 目录，防止不完整目录被 Antigravity 提前监听到
    if (!existsSync(join(stageDir, 'dist', 'mcp-server.mjs')) || !existsSync(join(stageDir, 'dist', 'app.html'))) {
      throw new Error('staging 校验失败：缺少 dist/mcp-server.mjs 或 dist/app.html');
    }

    let copiedVersion = '';
    try {
      const m = JSON.parse(readFileSync(join(stageDir, 'plugin.json'), 'utf8'));
      if (m?.version) copiedVersion = String(m.version).trim();
    } catch {
      copiedVersion = '';
    }
    let copiedCommit = '';
    try {
      const bm = JSON.parse(readFileSync(join(stageDir, 'dist', 'build-meta.json'), 'utf8'));
      if (bm?.commit) copiedCommit = String(bm.commit).trim();
    } catch {
      copiedCommit = '';
    }

    writeFileSync(
      join(stageDir, COPY_RECEIPT_FILE),
      `${JSON.stringify(
        {
          name: PLUGIN_NAME,
          mode: 'copy',
          sourceRoot: rootDir,
          version: copiedVersion,
          commit: copiedCommit,
          installedAt: new Date().toISOString()
        },
        null,
        2
      )}\n`,
      'utf8'
    );

    let movedExisting = false;
    try {
      if (lstatOrNull(targetPath)) {
        renameSync(targetPath, backupDir);
        movedExisting = true;
      }
      renameSync(stageDir, targetPath);
    } catch (swapErr) {
      if (movedExisting && !lstatOrNull(targetPath) && lstatOrNull(backupDir)) {
        try {
          renameSync(backupDir, targetPath);
        } catch {
          // 忽略回滚失败
        }
      }
      throw swapErr;
    }

    if (movedExisting) {
      try {
        rmSync(backupDir, { recursive: true, force: true });
      } catch {
        // 原子替换已成功，忽略旧备份目录清理锁冲突
      }
    }
  } finally {
    if (existsSync(stageDir)) {
      rmSync(stageDir, { recursive: true, force: true });
    }
  }
}

function tryEnableViaAgyCli() {
  const platform = process.platform;
  const home = homedir();
  const extra = platform === 'win32'
    ? buildWindowsRawCliPaths(process.env, home, process.execPath)
    : buildPosixExtraCliPaths(process.env, home, process.execPath, platform);
  const existing = extra.filter((c) => !isExplicitCliPath(c, platform) || existsSync(c));
  const defaults = platform === 'darwin'
    ? ['/opt/homebrew/bin/agy', '/usr/local/bin/agy', 'agy']
    : platform === 'win32'
      ? ['agy.exe']
      : ['/usr/local/bin/agy', 'agy'];
  const candidates = [...new Set([...existing, ...defaults])];
  let lastError = null;
  let attempted = false;
  for (const candidate of candidates) {
    let command = candidate;
    let prefixArgs = [];
    const lower = candidate.toLowerCase();
    if (platform === 'win32' && (lower.endsWith('.cmd') || lower.endsWith('.bat'))) {
      const unwrapped = resolveWindowsCmdShim(candidate, { execPath: process.execPath });
      if (!unwrapped) continue;
      command = unwrapped.command;
      prefixArgs = unwrapped.prefixArgs;
    }
    try {
      execFileSync(command, [...prefixArgs, 'plugin', 'enable', PLUGIN_NAME], {
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: 8000,
        windowsHide: true
      });
      return { attempted: true, ok: true };
    } catch (err) {
      if (err?.code === 'ENOENT') continue;
      attempted = true;
      lastError = err;
    }
  }
  if (!attempted) {
    return { attempted: false, ok: false, reason: 'not_found' };
  }
  return {
    attempted: true,
    ok: false,
    reason: lastError instanceof Error ? lastError.message : String(lastError)
  };
}

export function parseInstallArgs(argv) {
  let mode = 'auto';
  let force = false;
  let noEnable = false;
  let noRefresh = false;
  let pluginsDir = '';
  let rootDir = '';

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--copy') mode = 'copy';
    else if (arg === '--link') mode = 'link';
    else if (arg === '--force') force = true;
    else if (arg === '--no-enable') noEnable = true;
    else if (arg === '--no-refresh') noRefresh = true;
    else if (arg === '--plugins-dir' && argv[i + 1]) pluginsDir = resolve(argv[++i]);
    else if (arg === '--root-dir' && argv[i + 1]) rootDir = resolve(argv[++i]);
  }

  return { mode, force, noEnable, noRefresh, pluginsDir, rootDir };
}

export async function runInstall(options = {}) {
  const rootDir = resolve(options.rootDir || defaultRootDir);
  const pluginsDir = resolve(options.pluginsDir || join(homedir(), '.gemini', 'config', 'plugins'));
  const targetLink = join(pluginsDir, PLUGIN_NAME);
  const mode = options.mode || 'auto';
  const force = Boolean(options.force);
  const noEnable = Boolean(options.noEnable);
  const noRefresh = Boolean(options.noRefresh);
  const log = options.quiet ? () => {} : (msg) => console.log(msg);

  const distServer = join(rootDir, 'dist', 'mcp-server.mjs');
  const distHtml = join(rootDir, 'dist', 'app.html');
  if (!existsSync(distServer) || !existsSync(distHtml)) {
    throw new Error('请先运行 `npm run build` 生成 dist 产物。');
  }

  mkdirSync(pluginsDir, { recursive: true });

  let installMode = 'link';
  let statusText = '';
  const linkType = process.platform === 'win32' ? 'junction' : 'dir';

  if (mode === 'copy') {
    copyRuntimeAtomically(rootDir, pluginsDir, targetLink, { force });
    installMode = 'copy';
    statusText = `已原子复制运行时文件到：${targetLink}`;
  } else {
    let targetStat = null;
    try {
      targetStat = lstatSync(targetLink);
    } catch {
      targetStat = null;
    }

    if (targetStat) {
      if (targetStat.isSymbolicLink()) {
        const current = readlinkSync(targetLink);
        if (resolve(dirname(targetLink), current) === rootDir) {
          statusText = `软链已存在且指向当前仓库：${targetLink} -> ${rootDir}`;
        } else {
          unlinkSync(targetLink);
          symlinkSync(rootDir, targetLink, linkType);
          statusText = `已更新软链：${targetLink} -> ${rootDir}`;
        }
      } else if (mode === 'auto' && existsSync(join(targetLink, COPY_RECEIPT_FILE))) {
        copyRuntimeAtomically(rootDir, pluginsDir, targetLink, { force: true });
        installMode = 'copy';
        statusText = `检测到已有复制安装，已原子更新：${targetLink}`;
      } else if (mode === 'link' && existsSync(join(targetLink, COPY_RECEIPT_FILE))) {
        rmSync(targetLink, { recursive: true, force: true });
        symlinkSync(rootDir, targetLink, linkType);
        statusText = `已将原有复制安装切换为软链（${linkType}）：${targetLink} -> ${rootDir}`;
      } else {
        throw new Error(`目标路径已存在非软链目录，拒绝覆盖：${targetLink}（如需改用原子复制替换，请运行 node scripts/install.mjs --copy --force）`);
      }
    } else {
      try {
        symlinkSync(rootDir, targetLink, linkType);
        statusText = `已创建软链（${linkType}）：${targetLink} -> ${rootDir}`;
      } catch (err) {
        const isPermErr = err?.code === 'EPERM' || err?.code === 'EACCES';
        if (mode === 'auto' && isPermErr) {
          log('[install] 当前环境无符号链接权限，自动降级为原子复制安装...');
          copyRuntimeAtomically(rootDir, pluginsDir, targetLink, { force });
          installMode = 'copy';
          statusText = `已原子复制运行时文件到：${targetLink}`;
        } else {
          throw err;
        }
      }
    }
  }

  if (installMode === 'link') {
    const srcMcpConfig = join(rootDir, 'mcp_config.json');
    if (existsSync(srcMcpConfig)) {
      enforceOwnerOnlyMode(srcMcpConfig);
    }
  }

  log(`[install] ${statusText}`);

  const enableResult = noEnable ? { attempted: false, ok: false, reason: 'skipped' } : tryEnableViaAgyCli();
  if (enableResult.ok) {
    log(`[install] 已通过 agy CLI 确认启用插件：${PLUGIN_NAME}`);
  } else if (enableResult.reason === 'not_found') {
    const manualCmd =
      process.platform === 'win32'
        ? 'irm https://antigravity.google/cli/install.ps1 | iex'
        : 'curl -fsSL https://antigravity.google/cli/install.sh | bash';
    log('[install] 提示：未检测到本机 agy CLI（未安装时，后台自动命名不可用，桌宠问答与思考摘要将降级为离线模式）。');
    log(`[install] 可先继续使用其余功能，稍后在 Prism Suite 偏好设置中一键安装，或运行官方命令：${manualCmd}`);
  }

  const refreshResult = noRefresh
    ? null
    : await refreshRunningAntigravity({
        endpoints: options.lsEndpoints,
        appDataDir: options.appDataDir,
        settleMs: options.settleMs
      });

  if (refreshResult) {
    if (!refreshResult.connected) {
      log('[install] 未检测到运行中的 Antigravity Language Server（如客户端当前已打开，请重启一次 Antigravity 加载插件）。');
    } else if (refreshResult.pluginDisabled) {
      log('[install] 注意：当前 Antigravity 中 agy-prism-suite 处于停用状态，请在 Customizations → Installed 中开启。');
    } else if (refreshResult.prismReady && refreshResult.hasGlobalEntrypoint) {
      log(`[install] 已检测到运行中 Antigravity 就绪：agy-prism-suite_prism=READY，左侧栏全局入口「Prism Suite」已注册。`);
      log('[install] 提示：若已打开窗口的左侧栏尚未刷新出「Prism Suite」，重启一次 Antigravity（或在 Customizations 切一次关→开）即可立即显示。');
    } else {
      log(
        `[install] 已向运行中 Antigravity 发送热刷新（prism=${refreshResult.prismStatus}, fast=${refreshResult.fastStatus}, globalEntry=${refreshResult.hasGlobalEntrypoint ? 'yes' : 'no'}）。`
      );
      log('[install] 首次安装新增 MCP App 全局入口时，运行中客户端可能不会自动拉起新 MCP 服务；请重启一次 Antigravity（或在设置 → MCP 服务中重启 agy-prism-suite_prism）后即可在左侧栏看到「Prism Suite」入口。');
    }
  }

  const foundConflicts = CONFLICT_PLUGINS.filter((name) => existsSync(join(pluginsDir, name)));
  if (foundConflicts.length > 0) {
    log('\n[提示] 检测到以下已安装旧插件，实机切换阶段建议在 Antigravity Customizations 页面按需关闭，避免同功能重叠：');
    for (const name of foundConflicts) {
      log(`  - ${name}`);
    }
  }

  log('\n[install] 完成。可在 Antigravity Customizations 页面查看或管理 agy-prism-suite。');
  return {
    targetPath: targetLink,
    installMode,
    enableResult,
    refreshResult,
    foundConflicts
  };
}

function isExecutedDirectly() {
  if (!process.argv[1]) return false;
  const norm = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
  const toReal = (p) => (process.platform === 'win32' && typeof realpathSync.native === 'function' ? realpathSync.native(p) : realpathSync(p));
  try {
    return norm(toReal(resolve(process.argv[1]))) === norm(toReal(fileURLToPath(import.meta.url)));
  } catch {
    return norm(resolve(process.argv[1])) === norm(resolve(fileURLToPath(import.meta.url)));
  }
}

if (isExecutedDirectly()) {
  const parsed = parseInstallArgs(process.argv.slice(2));
  runInstall(parsed).catch((err) => {
    console.error(`[install] 失败：${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
