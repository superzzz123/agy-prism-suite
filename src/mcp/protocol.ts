// 零依赖 Stdio JSON-RPC 2.0 MCP 协议层（支持 NDJSON 与 Content-Length 帧，含 resources 与 MCP Apps _meta）
import { redactSecrets } from '../shared/security-utils.js';

const MAX_CONTENT_LENGTH_BYTES = 16 * 1024 * 1024;
const MAX_HEADER_BYTES = 16 * 1024;
const MAX_STDIO_BUFFER_BYTES = MAX_CONTENT_LENGTH_BYTES + MAX_HEADER_BYTES;
const HEADER_START_PREFIXES = ['content-length:', 'content-type:'] as const;

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export interface McpToolDefinition {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  _meta?: Record<string, unknown>;
}

export interface McpResourceDefinition {
  uri: string;
  name: string;
  description?: string;
  mimeType: string;
  _meta?: Record<string, unknown>;
}

export interface McpToolResult {
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: unknown;
  _meta?: Record<string, unknown>;
  isError?: boolean;
}

export interface McpServerHandlers {
  serverInfo: { name: string; version: string };
  listTools: () => McpToolDefinition[];
  callTool: (name: string, args: Record<string, unknown>, meta?: Record<string, unknown>) => Promise<McpToolResult>;
  listResources: () => McpResourceDefinition[];
  readResource: (uri: string) => Promise<{
    uri: string;
    mimeType: string;
    text: string;
    _meta?: Record<string, unknown>;
  }>;
}

export interface StdioFrameParser {
  push: (chunk: Buffer) => void;
  getFramingMode: () => 'ndjson' | 'content-length';
}

function parseContentLengthHeader(headerText: string): number | null {
  let found: number | null = null;
  for (const rawLine of headerText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = /^content-length:\s*(\d+)$/i.exec(line);
    if (m) {
      if (found !== null) return null; // 拒绝重复 Content-Length 头
      const n = Number.parseInt(m[1], 10);
      if (!Number.isSafeInteger(n) || n < 0) return null;
      found = n;
    }
  }
  return found;
}

function findNextHeaderOffset(buf: Buffer): number {
  const m = /(?:Content-Length|Content-Type):/i.exec(buf.toString('latin1'));
  return m ? m.index : -1;
}

/** 独立的纯 Stdio JSON-RPC 帧解析器（支持任意字节分片、LSP Content-Length 与 NDJSON，并在畸形/重复头后向前精准重同步） */
export function createStdioFrameParser(onRequest: (req: JsonRpcRequest) => void): StdioFrameParser {
  let framingMode: 'ndjson' | 'content-length' = 'ndjson';
  let buffer: Buffer = Buffer.alloc(0);
  let discardBytesRemaining = 0;
  let discardUntilNewline = false;
  let resyncToNextHeader = false;

  const dispatchRawJson = (raw: string, switchToNdjson = false): void => {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return;
      }
      const req = parsed as JsonRpcRequest;
      if (typeof req.method !== 'string') {
        return;
      }
      if (switchToNdjson) {
        framingMode = 'ndjson';
      }
      onRequest(req);
    } catch {
      // 忽略损坏帧
    }
  };

  const enterHeaderResync = (rest: Buffer): void => {
    const nextHdr = findNextHeaderOffset(rest);
    if (nextHdr >= 0) {
      buffer = rest.subarray(nextHdr);
      resyncToNextHeader = false;
      return;
    }
    // 保留尾部 16 字节防止下一帧头 `Content-Length:` 跨分片被截断
    buffer = rest.length > 16 ? rest.subarray(rest.length - 16) : rest;
    resyncToNextHeader = true;
  };

  const tryDrainBuffer = (): void => {
    while (buffer.length > 0) {
      if (discardBytesRemaining > 0) {
        if (buffer.length <= discardBytesRemaining) {
          discardBytesRemaining -= buffer.length;
          buffer = Buffer.alloc(0);
          return;
        }
        buffer = buffer.subarray(discardBytesRemaining);
        discardBytesRemaining = 0;
        continue;
      }
      if (resyncToNextHeader) {
        const nextHdr = findNextHeaderOffset(buffer);
        if (nextHdr < 0) {
          if (buffer.length > 16) buffer = buffer.subarray(buffer.length - 16);
          return;
        }
        buffer = buffer.subarray(nextHdr);
        resyncToNextHeader = false;
        continue;
      }
      if (discardUntilNewline) {
        const nl = buffer.indexOf('\n');
        if (nl < 0) {
          buffer = Buffer.alloc(0);
          return;
        }
        buffer = buffer.subarray(nl + 1);
        discardUntilNewline = false;
        continue;
      }

      // 检测是否采用标准 Content-Length / Content-Type LSP 帧头（先等待完整前导字避免首包小分片误切 NDJSON）
      const prefix = buffer.subarray(0, Math.min(32, buffer.length)).toString('ascii');
      const prefixLower = prefix.toLowerCase();
      const maybeHeaderPrefix =
        !prefix.includes('\n') &&
        HEADER_START_PREFIXES.some((p) => buffer.length < p.length && p.startsWith(prefixLower));
      if (maybeHeaderPrefix) {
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
          if (buffer.length > MAX_HEADER_BYTES) {
            enterHeaderResync(buffer.subarray(MAX_HEADER_BYTES));
          }
          return;
        }
        const bodyStart = headerEnd + sepLen;
        if (headerEnd > MAX_HEADER_BYTES) {
          enterHeaderResync(buffer.subarray(bodyStart));
          if (resyncToNextHeader) return;
          continue;
        }
        const headerText = buffer.subarray(0, headerEnd).toString('ascii');
        const contentLength = parseContentLengthHeader(headerText);
        if (contentLength === null) {
          enterHeaderResync(buffer.subarray(bodyStart));
          if (resyncToNextHeader) return;
          continue;
        }
        framingMode = 'content-length';
        if (contentLength > MAX_CONTENT_LENGTH_BYTES) {
          // 跳过超大帧剩余字节，保持后续帧边界同步不失步
          const alreadyBufferedBody = buffer.length - bodyStart;
          if (alreadyBufferedBody >= contentLength) {
            buffer = buffer.subarray(bodyStart + contentLength);
            continue;
          }
          discardBytesRemaining = contentLength - alreadyBufferedBody;
          buffer = Buffer.alloc(0);
          return;
        }
        const totalLen = bodyStart + contentLength;
        if (buffer.length < totalLen) return;
        const body = buffer.subarray(bodyStart, totalLen).toString('utf8');
        buffer = buffer.subarray(totalLen);
        dispatchRawJson(body, false);
      } else {
        const nl = buffer.indexOf('\n');
        if (nl < 0) return;
        const line = buffer.subarray(0, nl).toString('utf8').trim();
        buffer = buffer.subarray(nl + 1);
        if (!line) continue;
        dispatchRawJson(line, true);
      }
    }
  };

  return {
    getFramingMode: () => framingMode,
    push(chunk: Buffer) {
      if (discardBytesRemaining > 0) {
        if (chunk.length <= discardBytesRemaining) {
          discardBytesRemaining -= chunk.length;
          return;
        }
        chunk = chunk.subarray(discardBytesRemaining);
        discardBytesRemaining = 0;
      }
      if (discardUntilNewline) {
        const nl = chunk.indexOf('\n');
        if (nl < 0) return;
        chunk = chunk.subarray(nl + 1);
        discardUntilNewline = false;
      }
      if (buffer.length + chunk.length > MAX_STDIO_BUFFER_BYTES) {
        // 先消费缓冲中已完整帧，避免超限时误丢已就绪合法请求
        tryDrainBuffer();
        if (buffer.length + chunk.length > MAX_STDIO_BUFFER_BYTES) {
          if (framingMode === 'content-length') {
            enterHeaderResync(chunk);
          } else {
            buffer = Buffer.alloc(0);
            discardUntilNewline = true;
          }
          return;
        }
      }
      buffer = Buffer.concat([buffer, chunk]);
      tryDrainBuffer();
    }
  };
}

export function startStdioMcpServer(handlers: McpServerHandlers): void {
  let frameParser: StdioFrameParser;

  const sendMessage = (payload: JsonRpcResponse): void => {
    const json = JSON.stringify(payload);
    if (frameParser.getFramingMode() === 'content-length') {
      const byteLen = Buffer.byteLength(json, 'utf8');
      process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
    } else {
      process.stdout.write(`${json}\n`);
    }
  };

  const handleRequest = async (req: JsonRpcRequest): Promise<void> => {
    let id: string | number | null | undefined;
    try {
      if (!req || typeof req !== 'object' || Array.isArray(req) || typeof req.method !== 'string') {
        return;
      }
      // 通知消息（无 id）无需响应
      if (req.id === undefined) {
        return;
      }
      id = req.id;
      switch (req.method) {
        case 'initialize': {
          const clientProto = typeof req.params?.protocolVersion === 'string'
            ? req.params.protocolVersion
            : '2025-03-26';
          sendMessage({
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion: clientProto,
              capabilities: {
                tools: { listChanged: false },
                resources: { subscribe: false, listChanged: false }
              },
              serverInfo: handlers.serverInfo
            }
          });
          return;
        }
        case 'ping': {
          sendMessage({ jsonrpc: '2.0', id, result: {} });
          return;
        }
        case 'tools/list': {
          sendMessage({
            jsonrpc: '2.0',
            id,
            result: { tools: handlers.listTools() }
          });
          return;
        }
        case 'tools/call': {
          const params = req.params ?? {};
          const name = typeof params.name === 'string' ? params.name : '';
          if (params.arguments !== undefined && (typeof params.arguments !== 'object' || params.arguments === null || Array.isArray(params.arguments))) {
            sendMessage({
              jsonrpc: '2.0',
              id,
              result: {
                content: [{ type: 'text', text: 'Invalid arguments: expected JSON object' }],
                structuredContent: { ok: false, error: 'Invalid arguments: expected JSON object' },
                isError: true
              }
            });
            return;
          }
          const args = (params.arguments as Record<string, unknown> | undefined) ?? {};
          const meta =
            params._meta && typeof params._meta === 'object' && !Array.isArray(params._meta)
              ? (params._meta as Record<string, unknown>)
              : undefined;
          const toolResult = await handlers.callTool(name, args, meta);
          sendMessage({ jsonrpc: '2.0', id, result: toolResult });
          return;
        }
        case 'resources/list': {
          sendMessage({
            jsonrpc: '2.0',
            id,
            result: { resources: handlers.listResources() }
          });
          return;
        }
        case 'resources/read': {
          const uri = typeof req.params?.uri === 'string' ? req.params.uri : '';
          const resource = await handlers.readResource(uri);
          sendMessage({
            jsonrpc: '2.0',
            id,
            result: { contents: [resource] }
          });
          return;
        }
        case 'prompts/list': {
          sendMessage({ jsonrpc: '2.0', id, result: { prompts: [] } });
          return;
        }
        default: {
          sendMessage({
            jsonrpc: '2.0',
            id,
            error: { code: -32601, message: `Method not found: ${req.method}` }
          });
        }
      }
    } catch (err) {
      if (id !== undefined) {
        sendMessage({
          jsonrpc: '2.0',
          id,
          error: {
            code: -32603,
            message: redactSecrets(err instanceof Error ? err.message : String(err))
          }
        });
      }
    }
  };

  frameParser = createStdioFrameParser((req) => {
    void handleRequest(req).catch(() => {
      // 兜底防止任何未捕获 Promise rejection 终止 MCP Server
    });
  });

  process.stdin.on('data', (chunk: Buffer) => {
    frameParser.push(chunk);
  });

  process.stdin.on('end', () => {
    process.exit(0);
  });

  process.stdout.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EPIPE') process.exit(0);
  });
}
