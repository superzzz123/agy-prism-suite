// Agy Prism Suite × 上游 INK-Q/agy-fast 薄代理开关门控桥接层
// 职责：
// 1. 零修改托管 vendor/agy-fast/dist/mcp-server.mjs，完整保留上游 5 工具与 --cli 模式
// 2. 实时读取 PLUGIN_DATA/settings.json，按总开关与单工具细粒度开关动态过滤 tools/list 并门控 tools/call
// 3. 强制透传 AGY_FAST_AUTO_UPDATE=off 与用户设置的 AGY_FAST_EDITS_FORMAT，杜绝静默外联更新

import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPrismInternalWorkerEnv } from '../shared/security-utils.js';
import { loadSettings, resolveDataDir } from '../shared/settings.js';
import type { FastSuiteToolsConfig } from '../shared/types.js';
import { startStdioMcpServer } from './protocol.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const TOOL_KEY_MAP: Record<string, keyof FastSuiteToolsConfig> = {
  batch_search: 'batchSearch',
  apply_edits: 'applyEdits',
  quick_outline: 'quickOutline',
  read_slices: 'readSlices',
  run_checks: 'runChecks'
};

const CLI_SUB_MAP: Record<string, keyof FastSuiteToolsConfig> = {
  search: 'batchSearch',
  batch_search: 'batchSearch',
  edit: 'applyEdits',
  apply_edits: 'applyEdits',
  outline: 'quickOutline',
  quick_outline: 'quickOutline',
  slice: 'readSlices',
  slices: 'readSlices',
  read_slices: 'readSlices',
  check: 'runChecks',
  checks: 'runChecks',
  run_checks: 'runChecks'
};

/** 校验 agy-fast --cli 子命令（大小写不敏感，覆盖全称与上游复数别名 slices/checks）是否被设置总开关或单工具开关拦截 */
export function resolveFastCliToolGate(
  settings: { modules: { fastTools: boolean }; fastSuite: { enabled: boolean; tools: FastSuiteToolsConfig } },
  sub: string
): { allowed: boolean; reason?: string } {
  const normSub = String(sub || '').trim().toLowerCase();
  if (!normSub || normSub === '--help' || normSub === '-h' || normSub === 'help') {
    return { allowed: true };
  }
  if (!settings.modules.fastTools || !settings.fastSuite.enabled) {
    return { allowed: false, reason: '[agy-prism-suite/fast] agy-fast 提速引擎已在设置中关闭。' };
  }
  const key = Object.hasOwn(CLI_SUB_MAP, normSub) ? CLI_SUB_MAP[normSub] : undefined;
  if (key && !settings.fastSuite.tools[key]) {
    return { allowed: false, reason: `[agy-prism-suite/fast] CLI 子命令 ${sub} 对应工具已在设置中关闭。` };
  }
  return { allowed: true };
}

function parseDataDirArg(argv: string[]): { dataDir: string; passthroughArgs: string[] } {
  let explicit: string | undefined;
  const passthroughArgs: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const item = argv[i];
    if (item.startsWith('--data-dir=')) {
      explicit = item.slice('--data-dir='.length);
      continue;
    }
    if (item === '--data-dir' && argv[i + 1]) {
      explicit = argv[++i];
      continue;
    }
    passthroughArgs.push(item);
  }
  return { dataDir: resolveDataDir(explicit), passthroughArgs };
}

function resolveUpstreamServerPath(): string {
  const candidates = [
    resolve(__dirname, '../vendor/agy-fast/dist/mcp-server.mjs'),
    resolve(__dirname, '../../vendor/agy-fast/dist/mcp-server.mjs')
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return candidates[0];
}

function isToolAllowed(dataDir: string, toolName: string): { allowed: boolean; reason?: string } {
  const settings = loadSettings(dataDir);
  if (!settings.modules.fastTools || !settings.fastSuite.enabled) {
    return {
      allowed: false,
      reason: 'agy-fast 提速引擎已在 Agy Prism Suite 设置中关闭，请在看板「设置总开关」开启后再调用。'
    };
  }
  const key = TOOL_KEY_MAP[toolName];
  if (key && !settings.fastSuite.tools[key]) {
    return {
      allowed: false,
      reason: `工具 ${toolName} 已在 Agy Prism Suite 的 agy-fast 开关配置中关闭，请在看板开启后再调用。`
    };
  }
  return { allowed: true };
}

function runCliMode(dataDir: string, upstreamPath: string, cliArgs: string[]): void {
  const settings = loadSettings(dataDir);
  const gate = resolveFastCliToolGate(settings, cliArgs[1] || '');
  if (!gate.allowed) {
    process.stderr.write(`${gate.reason}\n`);
    process.exit(2);
  }
  const res = spawnSync(process.execPath, [upstreamPath, ...cliArgs], {
    stdio: 'inherit',
    windowsHide: true,
    env: {
      ...process.env,
      AGY_FAST_AUTO_UPDATE: 'off',
      AGY_FAST_EDITS_FORMAT: settings.fastSuite.editsFormat
    }
  });
  process.exit(res.status ?? 0);
}

function runMcpProxyMode(dataDir: string, upstreamPath: string): void {
  const initSettings = loadSettings(dataDir);
  const child = spawn(process.execPath, [upstreamPath], {
    stdio: ['pipe', 'pipe', 'inherit'],
    windowsHide: true,
    env: {
      ...process.env,
      AGY_FAST_AUTO_UPDATE: 'off',
      AGY_FAST_EDITS_FORMAT: initSettings.fastSuite.editsFormat
    }
  });

  const pendingListReqIds = new Set<string | number>();

  const sendToHost = (payload: Record<string, unknown>) => {
    process.stdout.write(`${JSON.stringify(payload)}\n`);
  };

  // 上游 stdout → 宿主 stdout（按实时开关过滤 tools/list）
  let childBuf = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk: string) => {
    childBuf += chunk;
    let nl = childBuf.indexOf('\n');
    while (nl >= 0) {
      const line = childBuf.slice(0, nl).trim();
      childBuf = childBuf.slice(nl + 1);
      if (line) {
        try {
          const msg = JSON.parse(line) as {
            id?: string | number;
            result?: { tools?: Array<{ name?: string }> };
          };
          if (msg.id !== undefined && pendingListReqIds.has(msg.id) && Array.isArray(msg.result?.tools)) {
            pendingListReqIds.delete(msg.id);
            const filtered = msg.result.tools.filter((t) => {
              const tName = String(t.name || '');
              return isToolAllowed(dataDir, tName).allowed;
            });
            msg.result.tools = filtered;
            sendToHost(msg);
          } else {
            process.stdout.write(`${line}\n`);
          }
        } catch {
          process.stdout.write(`${line}\n`);
        }
      }
      nl = childBuf.indexOf('\n');
    }
  });

  // 宿主 stdin → 上游 stdin（按实时开关门控 tools/call）
  let hostBuf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk: string) => {
    hostBuf += chunk;
    let nl = hostBuf.indexOf('\n');
    while (nl >= 0) {
      const line = hostBuf.slice(0, nl).trim();
      hostBuf = hostBuf.slice(nl + 1);
      if (line) {
        try {
          const req = JSON.parse(line) as {
            id?: string | number;
            method?: string;
            params?: { name?: string };
          };
          if (req.method === 'tools/list' && req.id !== undefined) {
            pendingListReqIds.add(req.id);
            child.stdin.write(`${line}\n`);
          } else if (req.method === 'tools/call') {
            const toolName = String(req.params?.name || '');
            const gate = isToolAllowed(dataDir, toolName);
            if (!gate.allowed) {
              if (req.id !== undefined) {
                sendToHost({
                  jsonrpc: '2.0',
                  id: req.id,
                  result: {
                    content: [{ type: 'text', text: gate.reason || '工具已关闭' }],
                    isError: true
                  }
                });
              }
            } else {
              child.stdin.write(`${line}\n`);
            }
          } else {
            child.stdin.write(`${line}\n`);
          }
        } catch {
          child.stdin.write(`${line}\n`);
        }
      }
      nl = hostBuf.indexOf('\n');
    }
  });

  const shutdown = () => {
    try {
      child.stdin.end();
      child.kill('SIGTERM');
    } catch {
      // 忽略关闭异常
    }
  };
  process.stdin.on('end', shutdown);
  process.on('SIGTERM', () => {
    shutdown();
    process.exit(0);
  });
  process.on('SIGINT', () => {
    shutdown();
    process.exit(0);
  });
  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
}

function runInternalWorkerStubMode(): void {
  startStdioMcpServer({
    serverInfo: { name: 'agy-prism-suite-fast-stub', version: '0.3.0' },
    listTools: () => [],
    listResources: () => [],
    readResource: async (uri: string) => {
      throw new Error(`Resource unavailable in internal worker mode: ${uri}`);
    },
    callTool: async (name: string) => ({
      content: [{ type: 'text', text: `Tool ${name} disabled inside internal Prism worker.` }],
      isError: true
    })
  });
}

function main(): void {
  const { dataDir, passthroughArgs } = parseDataDirArg(process.argv.slice(2));
  if (passthroughArgs[0] !== '--cli' && isPrismInternalWorkerEnv()) {
    // 后台命名 / 桌宠 / 摘要 Worker 禁止递归拉起 vendor/agy-fast 子进程与工具定义，直接返回空 MCP 桩
    runInternalWorkerStubMode();
    return;
  }
  const upstreamPath = resolveUpstreamServerPath();
  if (!existsSync(upstreamPath)) {
    const errText = `未找到上游托管文件 ${upstreamPath}，请执行 npm run sync:agy-fast 同步上游。`;
    if (passthroughArgs[0] === '--cli') {
      process.stderr.write(`${errText}\n`);
      process.exit(1);
    }
    // MCP 模式若上游缺失，返回标准报错避免静默挂死
    process.stderr.write(`[agy-fast-bridge] ${errText}\n`);
    process.exit(1);
  }

  if (passthroughArgs[0] === '--cli') {
    runCliMode(dataDir, upstreamPath, passthroughArgs);
    return;
  }
  runMcpProxyMode(dataDir, upstreamPath);
}

if (process.env.AGY_PRISM_BRIDGE_NO_AUTOSTART !== '1') {
  main();
}
