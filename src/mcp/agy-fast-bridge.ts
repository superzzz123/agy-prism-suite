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

/**
 * 为上游 agy-fast 5 工具补充 MCP 规范 annotations（对齐 Antigravity v2.43+ 只读 MCP 工具免审批自动放行）。
 * 若上游未来自带同名注解字段，保留上游声明不覆盖。
 */
export const FAST_TOOL_ANNOTATIONS: Record<
  string,
  Readonly<{ readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean; openWorldHint: boolean }>
> = {
  batch_search: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  quick_outline: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  read_slices: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  apply_edits: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  run_checks: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false }
};

export function enrichFastToolAnnotations<
  T extends { name?: string; annotations?: Record<string, unknown> }
>(tools: readonly T[]): T[] {
  return tools.map((tool) => {
    const name = String(tool?.name || '');
    const defaults = Object.hasOwn(FAST_TOOL_ANNOTATIONS, name) ? FAST_TOOL_ANNOTATIONS[name] : undefined;
    if (!defaults) return tool;
    const existing =
      tool.annotations && typeof tool.annotations === 'object' && !Array.isArray(tool.annotations)
        ? tool.annotations
        : {};
    return {
      ...tool,
      annotations: {
        ...defaults,
        ...existing
      }
    };
  });
}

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
      AGY_FAST_EDITS_FORMAT: settings.fastSuite.editsFormat,
      AGY_FAST_TOOL_LOADING: settings.fastSuite.toolLoading
    }
  });
  if (res.status !== null) {
    process.exit(res.status);
  }
  process.exit(res.signal ? 1 : 0);
}

const MAX_BRIDGE_HEADER_BYTES = 16 * 1024;
const MAX_BRIDGE_BODY_BYTES = 64 * 1024 * 1024;
const MAX_BRIDGE_BUFFER_BYTES = MAX_BRIDGE_BODY_BYTES + MAX_BRIDGE_HEADER_BYTES;

export type BridgeFramingMode = 'ndjson' | 'content-length';

export interface BridgeFrameParser {
  push(chunk: Buffer | string): void;
  getFramingMode(): BridgeFramingMode;
}

/** 编码单条 JSON-RPC 消息，严格沿用目标通道的帧格式（NDJSON 或 LSP Content-Length） */
export function encodeBridgeFrame(payload: Record<string, unknown> | string, framing: BridgeFramingMode): Buffer {
  const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
  if (framing === 'content-length') {
    const body = Buffer.from(raw, 'utf8');
    return Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, 'ascii'), body]);
  }
  return Buffer.from(`${raw}\n`, 'utf8');
}

/**
 * 双协议 JSON-RPC 流解析器（同时支持 NDJSON 与 Content-Length 帧及任意分片），
 * 确保客户端使用 Content-Length 帧时仍无法绕过 agy-fast-bridge 的 tools/list 过滤与 tools/call 门控。
 */
export function createBridgeFrameParser(
  onMessage: (msg: Record<string, unknown>, rawText: string, framing: BridgeFramingMode) => void
): BridgeFrameParser {
  let framingMode: BridgeFramingMode = 'ndjson';
  let buffer: Buffer = Buffer.alloc(0);

  const dispatch = (rawText: string, mode: BridgeFramingMode): void => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        onMessage(parsed as Record<string, unknown>, trimmed, mode);
      }
    } catch {
      // 忽略损坏帧，绝不原样透传未经校验的脏载荷绕过门控
    }
  };

  const drain = (): void => {
    while (buffer.length > 0) {
      const prefix = buffer.subarray(0, Math.min(32, buffer.length)).toString('ascii');
      const prefixLower = prefix.toLowerCase();
      if (
        !prefix.includes('\n') &&
        (['content-length:', 'content-type:'].some((h) => buffer.length < h.length && h.startsWith(prefixLower)))
      ) {
        return;
      }
      if (/^(?:Content-Length|Content-Type):/i.test(prefix)) {
        const crlfEnd = buffer.indexOf('\r\n\r\n');
        const lfEnd = buffer.indexOf('\n\n');
        let headerEnd = -1;
        let sepLen = 4;
        if (crlfEnd >= 0 && (lfEnd < 0 || crlfEnd <= lfEnd)) {
          headerEnd = crlfEnd;
          sepLen = 4;
        } else if (lfEnd >= 0) {
          headerEnd = lfEnd;
          sepLen = 2;
        }
        if (headerEnd < 0) {
          if (buffer.length > MAX_BRIDGE_HEADER_BYTES) {
            buffer = Buffer.alloc(0);
          }
          return;
        }
        const headerStr = buffer.subarray(0, headerEnd).toString('latin1');
        let contentLen: number | null = null;
        let duplicateConflict = false;
        for (const hLine of headerStr.split(/\r?\n/)) {
          const m = /^content-length:\s*(\d+)\s*$/i.exec(hLine.trim());
          if (m) {
            const parsedLen = Number.parseInt(m[1], 10);
            if (contentLen !== null && contentLen !== parsedLen) {
              duplicateConflict = true;
              break;
            }
            contentLen = parsedLen;
          }
        }
        if (
          duplicateConflict ||
          contentLen === null ||
          !Number.isSafeInteger(contentLen) ||
          contentLen < 0 ||
          contentLen > MAX_BRIDGE_BODY_BYTES
        ) {
          // 遇到非法/冲突/超限 Content-Length 时清空残余缓冲防止后续帧失同步或走私
          buffer = Buffer.alloc(0);
          return;
        }
        const total = headerEnd + sepLen + contentLen;
        if (buffer.length < total) return;
        const bodyText = buffer.subarray(headerEnd + sepLen, total).toString('utf8');
        buffer = buffer.subarray(total);
        framingMode = 'content-length';
        dispatch(bodyText, 'content-length');
        continue;
      }

      const nl = buffer.indexOf(0x0a);
      if (nl < 0) {
        if (buffer.length > MAX_BRIDGE_BUFFER_BYTES) {
          buffer = Buffer.alloc(0);
        }
        return;
      }
      const lineText = buffer.subarray(0, nl).toString('utf8');
      buffer = buffer.subarray(nl + 1);
      if (!lineText.trim()) continue;
      framingMode = 'ndjson';
      dispatch(lineText, 'ndjson');
    }
  };

  return {
    push(chunk: Buffer | string) {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
      if (buf.length === 0) return;
      buffer = buffer.length === 0 ? buf : Buffer.concat([buffer, buf]);
      if (buffer.length > MAX_BRIDGE_BUFFER_BYTES) {
        buffer = Buffer.alloc(0);
        return;
      }
      drain();
    },
    getFramingMode() {
      return framingMode;
    }
  };
}

function runMcpProxyMode(dataDir: string, upstreamPath: string): void {
  const initSettings = loadSettings(dataDir);
  const child = spawn(process.execPath, [upstreamPath], {
    stdio: ['pipe', 'pipe', 'inherit'],
    windowsHide: true,
    env: {
      ...process.env,
      AGY_FAST_AUTO_UPDATE: 'off',
      AGY_FAST_EDITS_FORMAT: initSettings.fastSuite.editsFormat,
      AGY_FAST_TOOL_LOADING: initSettings.fastSuite.toolLoading
    }
  });

  const pendingListReqIds = new Set<string | number>();
  let hostFraming: BridgeFramingMode = 'ndjson';

  const sendToHost = (payload: Record<string, unknown> | string) => {
    try {
      if (!process.stdout.destroyed && process.stdout.writable) {
        process.stdout.write(encodeBridgeFrame(payload, hostFraming));
      }
    } catch {
      // 宿主管道断开时不抛出未捕获异常
    }
  };
  const sendToChild = (payload: Record<string, unknown> | string, mode: BridgeFramingMode) => {
    try {
      if (!child.stdin.destroyed && child.stdin.writable) {
        child.stdin.write(encodeBridgeFrame(payload, mode));
      }
    } catch {
      // 上游子进程管道断开时交由 exit 回调统一收口
    }
  };
  process.stdout.on('error', () => {
    // 忽略宿主侧 EPIPE 避免未捕获异常崩进程
  });
  child.stdin.on('error', () => {
    // 忽略子进程侧 EPIPE
  });

  // 上游 stdout → 宿主 stdout（双帧解析并按实时开关过滤 tools/list，同时补全 MCP 只读/写注解）
  const childParser = createBridgeFrameParser((msg, rawText) => {
    const id = msg.id as string | number | undefined;
    const result = msg.result as { tools?: Array<{ name?: string; annotations?: Record<string, unknown> }> } | undefined;
    if (id !== undefined && pendingListReqIds.has(id)) {
      pendingListReqIds.delete(id);
      if (Array.isArray(result?.tools)) {
        result.tools = enrichFastToolAnnotations(
          result.tools.filter((t) => isToolAllowed(dataDir, String(t.name || '')).allowed)
        );
        sendToHost(msg);
        return;
      }
    }
    sendToHost(rawText);
  });
  child.stdout.on('data', (chunk: Buffer) => {
    childParser.push(chunk);
  });

  // 宿主 stdin → 上游 stdin（双帧解析并按实时开关门控 tools/call，杜绝 Content-Length 绕过）
  const hostParser = createBridgeFrameParser((req, rawText, mode) => {
    hostFraming = mode;
    const id = req.id as string | number | undefined;
    const method = typeof req.method === 'string' ? req.method : '';
    const params = req.params as { name?: string } | undefined;
    if (method === 'tools/list' && id !== undefined) {
      pendingListReqIds.add(id);
      sendToChild(rawText, mode);
    } else if (method === 'tools/call') {
      const toolName = String(params?.name || '');
      const gate = isToolAllowed(dataDir, toolName);
      if (!gate.allowed) {
        if (id !== undefined) {
          sendToHost({
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: gate.reason || '工具已关闭' }],
              isError: true
            }
          });
        }
      } else {
        sendToChild(rawText, mode);
      }
    } else {
      sendToChild(rawText, mode);
    }
  });
  process.stdin.on('data', (chunk: Buffer) => {
    hostParser.push(chunk);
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
