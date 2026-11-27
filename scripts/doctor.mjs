import { existsSync, lstatSync, readlinkSync, realpathSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COPY_RECEIPT_FILE, PLUGIN_NAME, discoverLsEndpoints, extractPrismMcpState } from './install.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const defaultRootDir = resolve(__dirname, '..');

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
  const pluginsDir = resolve(options.pluginsDir || join(homedir(), '.gemini', 'config', 'plugins'));
  const log = options.quiet ? () => {} : (msg) => console.log(msg);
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
    hasGlobalEntrypoint: false
  };

  log('=== Agy Prism Suite Doctor ===');
  log(`Node.js: ${process.version}`);

  // 1. 检查 node:sqlite
  try {
    const mod = await import('node:sqlite');
    report.sqliteOk = typeof mod.DatabaseSync === 'function';
    log(`node:sqlite: OK (${typeof mod.DatabaseSync})`);
  } catch (err) {
    log(`node:sqlite: MISSING (${String(err)})`);
  }

  // 2. 检查 agy CLI
  try {
    const out = execFileSync('agy', ['--version'], { encoding: 'utf8', timeout: 4000 }).trim();
    report.agyCliOk = true;
    log(`agy CLI: OK (${out || 'available'})`);
  } catch {
    log('agy CLI: NOT FOUND in PATH (后台自动命名与宠物问答依赖 agy)');
  }

  // 3. 检查构建产物
  const serverPath = join(rootDir, 'dist', 'mcp-server.mjs');
  const htmlPath = join(rootDir, 'dist', 'app.html');
  const hasServer = existsSync(serverPath);
  const hasHtml = existsSync(htmlPath);
  report.distOk = hasServer && hasHtml;
  log(`dist/mcp-server.mjs: ${hasServer ? 'OK' : 'MISSING'}`);
  log(`dist/app.html:       ${hasHtml ? 'OK' : 'MISSING'}`);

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
  const endpoints = options.lsEndpoints || discoverLsEndpoints(options.appDataDir);
  if (endpoints.length === 0) {
    const daemonDir = join(homedir(), '.gemini', 'antigravity', 'daemon');
    log(`Local LS RPC:        NOT DETECTED (env unset, daemon dir exists=${existsSync(daemonDir)})`);
    return report;
  }

  let activeEndpoint = null;
  for (const ep of endpoints) {
    const quotaRes = await postLsRpc(ep, 'RetrieveUserQuotaSummary', {}, 4000);
    if (quotaRes.ok) {
      activeEndpoint = ep;
      report.lsConnected = true;
      const groups = quotaRes.data?.response?.groups?.length ?? 0;
      log(`Local LS RPC (${ep.source}): OK (${groups} quota groups via ${ep.endpointHost})`);
      break;
    }
  }

  if (!activeEndpoint) {
    // 即使额度接口暂时不可用，仍尝试通过 GetAllPlugins 检查本地插件与 MCP 状态
    for (const ep of endpoints) {
      const probe = await postLsRpc(ep, 'GetAllPlugins', {}, 4000);
      if (probe.ok) {
        activeEndpoint = ep;
        report.lsConnected = true;
        log(`Local LS RPC (${ep.source}): OK (via ${ep.endpointHost}, quota endpoint unavailable)`);
        break;
      }
    }
  }

  if (!activeEndpoint) {
    log('Local LS RPC:        UNREACHABLE (Antigravity may not be running)');
    return report;
  }

  const pluginsRes = await postLsRpc(activeEndpoint, 'GetAllPlugins', {}, 4000);
  if (pluginsRes.ok) {
    const plugins = Array.isArray(pluginsRes.data?.plugins) ? pluginsRes.data.plugins : [];
    const matched = plugins.find(
      (p) => p?.name === PLUGIN_NAME || String(p?.path || '').endsWith(`/${PLUGIN_NAME}`)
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
