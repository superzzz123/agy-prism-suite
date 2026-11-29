import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { ConversationRunState } from '../shared/types.js';

export interface LsEndpoint {
  baseUrl: string;
  endpointHost: string;
  csrfToken: string;
  source: 'env' | 'daemon_file';
  lsVersion: string;
}

export interface RpcCallResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  endpoint?: LsEndpoint;
}

interface DaemonHubFile {
  pid?: number;
  httpPort?: number;
  httpsPort?: number;
  lsVersion?: string;
  csrfToken?: string;
}

function isPidAlive(pid: number | undefined): boolean {
  if (!pid || !Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    return code === 'EPERM';
  }
}

export function discoverLsEndpoints(appDataDir?: string): LsEndpoint[] {
  const results: LsEndpoint[] = [];
  const seenHosts = new Set<string>();

  // 1. 优先使用宿主透传环境变量
  const envAddr = process.env.ANTIGRAVITY_LS_ADDRESS?.trim();
  const envCsrf = process.env.ANTIGRAVITY_CSRF_TOKEN?.trim();
  if (envAddr && envCsrf) {
    const cleanAddr = envAddr.replace(/^https?:\/\//i, '');
    seenHosts.add(cleanAddr);
    results.push({
      baseUrl: `http://${cleanAddr}`,
      endpointHost: cleanAddr,
      csrfToken: envCsrf,
      source: 'env',
      lsVersion: process.env.ANTIGRAVITY_LS_VERSION?.trim() || 'unknown'
    });
  }

  // 2. 降级只读扫描 ~/.gemini/antigravity/daemon/hub_*.json
  const baseDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
  const daemonDir = join(baseDir, 'daemon');
  if (!existsSync(daemonDir)) return results;

  try {
    const entries = readdirSync(daemonDir)
      .filter((name) => /^hub_\d+\.json$/.test(name))
      .map((name) => {
        const fullPath = join(daemonDir, name);
        let mtimeMs = 0;
        try {
          mtimeMs = statSync(fullPath).mtimeMs;
        } catch {
          mtimeMs = 0;
        }
        return { fullPath, mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    for (const item of entries) {
      try {
        const parsed = JSON.parse(readFileSync(item.fullPath, 'utf8')) as DaemonHubFile;
        if (!parsed.csrfToken || !parsed.httpPort) continue;
        if (!isPidAlive(parsed.pid)) continue;

        const host = `127.0.0.1:${parsed.httpPort}`;
        if (seenHosts.has(host)) continue;
        seenHosts.add(host);

        results.push({
          baseUrl: `http://${host}`,
          endpointHost: host,
          csrfToken: parsed.csrfToken,
          source: 'daemon_file',
          lsVersion: parsed.lsVersion || 'unknown'
        });
      } catch {
        // 忽略损坏或并发写入中的 hub 描述文件
      }
    }
  } catch {
    // 目录不可读时保持静默降级
  }

  return results;
}

async function postConnectJson<T>(
  endpoint: LsEndpoint,
  servicePath: string,
  csrfHeaderName: 'x-codeium-csrf-token' | 'x-antigravity-csrf-token',
  body: Record<string, unknown>,
  timeoutMs = 5000
): Promise<RpcCallResult<T>> {
  const url = `${endpoint.baseUrl}/${servicePath}`;
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        [csrfHeaderName]: endpoint.csrfToken
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });

    const text = await resp.text();
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        error: text.slice(0, 300) || `HTTP ${resp.status}`,
        endpoint
      };
    }

    const parsed = text.trim() ? (JSON.parse(text) as T) : ({} as T);
    return { ok: true, status: resp.status, data: parsed, endpoint };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : String(err),
      endpoint
    };
  }
}

export async function callLanguageServerRpc<T>(
  method: string,
  body: Record<string, unknown> = {},
  timeoutMs = 5000
): Promise<RpcCallResult<T>> {
  const endpoints = discoverLsEndpoints();
  if (endpoints.length === 0) {
    return { ok: false, status: 0, error: '未发现运行中的本地 Antigravity Language Server' };
  }

  let lastResult: RpcCallResult<T> = { ok: false, status: 0, error: '调用失败' };
  for (const ep of endpoints) {
    const res = await postConnectJson<T>(
      ep,
      `exa.language_server_pb.LanguageServerService/${method}`,
      'x-codeium-csrf-token',
      body,
      timeoutMs
    );
    if (res.ok) return res;
    lastResult = res;
    // 若遇 401/403 或连接拒绝则继续尝试下一个活跃 hub
    if (res.status !== 0 && res.status !== 401 && res.status !== 403) {
      return res;
    }
  }
  return lastResult;
}

export async function callConversationServiceRpc<T>(
  method: 'ListConversations' | 'GetConversation' | 'UpdateConversation',
  body: Record<string, unknown>,
  timeoutMs = 5000
): Promise<RpcCallResult<T>> {
  const endpoints = discoverLsEndpoints();
  if (endpoints.length === 0) {
    return { ok: false, status: 0, error: '未发现运行中的本地 ConversationService' };
  }

  let lastResult: RpcCallResult<T> = { ok: false, status: 0, error: '调用失败' };
  for (const ep of endpoints) {
    const res = await postConnectJson<T>(
      ep,
      `product.v1.ConversationService/${method}`,
      'x-antigravity-csrf-token',
      body,
      timeoutMs
    );
    if (res.ok) return res;
    lastResult = res;
    if (res.status !== 0 && res.status !== 401 && res.status !== 403) {
      return res;
    }
  }
  return lastResult;
}

export function normalizeConversationRunState(raw: unknown): ConversationRunState | null {
  if (raw === 'RUN_STATE_RUNNING' || raw === 'RUN_STATE_CANCELLING' || raw === 'RUN_STATE_IDLE') {
    return raw;
  }
  return null;
}

interface GetConversationStateResponse {
  state?: { runState?: string };
  conversation?: { state?: { runState?: string } };
}

export async function fetchConversationRunState(
  conversationId?: string | null,
  timeoutMs = 1200
): Promise<ConversationRunState | null> {
  const cid = typeof conversationId === 'string' ? conversationId.trim() : '';
  if (!cid) return null;
  const res = await callConversationServiceRpc<GetConversationStateResponse>(
    'GetConversation',
    { conversationId: cid },
    timeoutMs
  );
  if (!res.ok || !res.data) return null;
  const raw = res.data.state?.runState ?? res.data.conversation?.state?.runState;
  return normalizeConversationRunState(raw);
}
