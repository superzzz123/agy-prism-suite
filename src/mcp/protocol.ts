// 零依赖 Stdio JSON-RPC 2.0 MCP 协议层（支持 NDJSON 与 Content-Length 帧，含 resources 与 MCP Apps _meta）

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
  isError?: boolean;
}

export interface McpServerHandlers {
  serverInfo: { name: string; version: string };
  listTools: () => McpToolDefinition[];
  callTool: (name: string, args: Record<string, unknown>) => Promise<McpToolResult>;
  listResources: () => McpResourceDefinition[];
  readResource: (uri: string) => Promise<{
    uri: string;
    mimeType: string;
    text: string;
    _meta?: Record<string, unknown>;
  }>;
}

export function startStdioMcpServer(handlers: McpServerHandlers): void {
  let framingMode: 'ndjson' | 'content-length' = 'ndjson';
  let buffer = Buffer.alloc(0);

  const sendMessage = (payload: JsonRpcResponse): void => {
    const json = JSON.stringify(payload);
    if (framingMode === 'content-length') {
      const byteLen = Buffer.byteLength(json, 'utf8');
      process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
    } else {
      process.stdout.write(`${json}\n`);
    }
  };

  const handleRequest = async (req: JsonRpcRequest): Promise<void> => {
    // 通知消息（无 id）无需响应
    if (req.id === undefined) {
      return;
    }
    const id = req.id;

    try {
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
          const toolResult = await handlers.callTool(name, args);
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
      sendMessage({
        jsonrpc: '2.0',
        id,
        error: {
          code: -32603,
          message: err instanceof Error ? err.message : String(err)
        }
      });
    }
  };

  const tryDrainBuffer = (): void => {
    while (buffer.length > 0) {
      // 检测是否采用 Content-Length 帧头
      const prefix = buffer.subarray(0, Math.min(32, buffer.length)).toString('ascii');
      if (/^Content-Length:/i.test(prefix)) {
        framingMode = 'content-length';
        const headerEnd = buffer.indexOf('\r\n\r\n');
        if (headerEnd < 0) return;
        const headerText = buffer.subarray(0, headerEnd).toString('ascii');
        const match = /Content-Length:\s*(\d+)/i.exec(headerText);
        if (!match) {
          buffer = buffer.subarray(headerEnd + 4);
          continue;
        }
        const contentLength = Number.parseInt(match[1], 10);
        const totalLen = headerEnd + 4 + contentLength;
        if (buffer.length < totalLen) return;
        const body = buffer.subarray(headerEnd + 4, totalLen).toString('utf8');
        buffer = buffer.subarray(totalLen);
        dispatchRawJson(body);
      } else {
        const nl = buffer.indexOf('\n');
        if (nl < 0) return;
        const line = buffer.subarray(0, nl).toString('utf8').trim();
        buffer = buffer.subarray(nl + 1);
        if (!line) continue;
        framingMode = 'ndjson';
        dispatchRawJson(line);
      }
    }
  };

  const dispatchRawJson = (raw: string): void => {
    try {
      const parsed = JSON.parse(raw) as JsonRpcRequest;
      void handleRequest(parsed);
    } catch {
      // 忽略损坏帧
    }
  };

  process.stdin.on('data', (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    tryDrainBuffer();
  });

  process.stdin.on('end', () => {
    process.exit(0);
  });

  process.stdout.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EPIPE') process.exit(0);
  });
}
