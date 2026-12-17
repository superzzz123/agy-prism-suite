import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { redactSecrets } from '../shared/security-utils.js';
import type { ConversationRunState } from '../shared/types.js';

export function normalizeLoopbackLsEndpoint(rawAddr: string): { baseUrl: string; endpointHost: string } | null {
  const trimmed = rawAddr.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const u = new URL(candidate);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    const host = u.hostname.toLowerCase();
    if (host !== '127.0.0.1' && host !== 'localhost' && host !== '::1' && host !== '[::1]') return null;
    if (u.port !== '') {
      const port = Number.parseInt(u.port, 10);
      if (!/^\d+$/.test(u.port) || port < 1 || port > 65535) return null;
    }
    return { baseUrl: `${u.protocol}//${u.host}`, endpointHost: u.host };
  } catch {
    return null;
  }
}

interface RpcOptions {
  timeoutMs?: number;
  background?: boolean;
}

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

const LS_ENDPOINTS_CACHE_TTL_MS = 2500;
let cachedLsEndpoints: { key: string; ts: number; endpoints: LsEndpoint[] } | null = null;

function invalidateLsEndpointCache(): void {
  cachedLsEndpoints = null;
}

export function discoverLsEndpoints(appDataDir?: string): LsEndpoint[] {
  const envAddr = process.env.ANTIGRAVITY_LS_ADDRESS?.trim() || '';
  const envCsrf = process.env.ANTIGRAVITY_CSRF_TOKEN?.trim() || '';
  const envVer = process.env.ANTIGRAVITY_LS_VERSION?.trim() || '';
  const baseDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
  const cacheKey = `${envAddr}|${envCsrf}|${envVer}|${baseDir}`;
  const now = Date.now();
  if (cachedLsEndpoints && cachedLsEndpoints.key === cacheKey && now - cachedLsEndpoints.ts < LS_ENDPOINTS_CACHE_TTL_MS) {
    return cachedLsEndpoints.endpoints.slice();
  }

  const results: LsEndpoint[] = [];
  const seenHosts = new Set<string>();

  // 1. 优先使用宿主透传环境变量（严格校验本机回环并保留 http/https 协议，杜绝 CSRF Token 泄露到外部主机）
  if (envAddr && envCsrf) {
    const safe = normalizeLoopbackLsEndpoint(envAddr);
    if (safe) {
      seenHosts.add(safe.endpointHost);
      results.push({
        baseUrl: safe.baseUrl,
        endpointHost: safe.endpointHost,
        csrfToken: envCsrf,
        source: 'env',
        lsVersion: envVer || 'unknown'
      });
    }
  }

  // 2. 降级只读扫描 ~/.gemini/antigravity/daemon/*.json（优先 hub_*.json，严格拒绝软链与异常大文件）
  const daemonDir = join(baseDir, 'daemon');
  if (!existsSync(daemonDir)) {
    cachedLsEndpoints = { key: cacheKey, ts: now, endpoints: results };
    return results.slice();
  }

  try {
    const dirStat = lstatSync(daemonDir);
    if (!dirStat.isDirectory() || dirStat.isSymbolicLink()) {
      cachedLsEndpoints = { key: cacheKey, ts: now, endpoints: results };
      return results.slice();
    }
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
        const parsed = JSON.parse(readFileSync(item.fullPath, 'utf8')) as DaemonHubFile;
        const port = Number(parsed.httpPort);
        if (!parsed.csrfToken || typeof parsed.csrfToken !== 'string') continue;
        if (!Number.isInteger(port) || port < 1 || port > 65535) continue;
        if (!isPidAlive(parsed.pid)) continue;

        const host = `127.0.0.1:${port}`;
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
        // 忽略损坏或并发写入中的 daemon 描述文件
      }
    }
  } catch {
    // 目录不可读时保持静默降级
  }

  cachedLsEndpoints = { key: cacheKey, ts: now, endpoints: results };
  return results.slice();
}

async function postConnectJson<T>(
  endpoint: LsEndpoint,
  servicePath: string,
  csrfHeaderName: 'x-codeium-csrf-token' | 'x-antigravity-csrf-token',
  body: Record<string, unknown>,
  options: number | RpcOptions = 2000
): Promise<RpcCallResult<T>> {
  const url = `${endpoint.baseUrl}/${servicePath}`;
  const timeoutMs = typeof options === 'number' ? options : options.timeoutMs ?? 2000;
  try {
    if (typeof options !== 'number' && options.background) {
      // SWR 使用不持有事件循环的本机连接；宿主退出时无需等候历史 Hub 超时。
      return await new Promise<RpcCallResult<T>>((resolve) => {
        const reqFn = url.startsWith('https://') ? httpsRequest : request;
        const req = reqFn(url, {
          method: 'POST', agent: false, signal: AbortSignal.timeout(timeoutMs),
          headers: { 'Content-Type': 'application/json', 'Connect-Protocol-Version': '1', [csrfHeaderName]: endpoint.csrfToken }
        }, (res) => {
          let text = '';
          res.setEncoding('utf8');
          res.on('data', (chunk: string) => { text += chunk; });
          res.on('error', (err) => resolve({ ok: false, status: 0, error: redactSecrets(err.message), endpoint }));
          res.on('end', () => {
            const status = res.statusCode ?? 0;
            if (status < 200 || status >= 300) {
              resolve({ ok: false, status, error: redactSecrets(text.slice(0, 300)) || `HTTP ${status}`, endpoint });
              return;
            }
            try {
              resolve({ ok: true, status, data: text.trim() ? JSON.parse(text) as T : {} as T, endpoint });
            } catch (err) {
              resolve({ ok: false, status: 0, error: redactSecrets(String(err)), endpoint });
            }
          });
        });
        req.on('socket', (socket) => socket.unref());
        req.on('error', (err) => resolve({ ok: false, status: 0, error: redactSecrets(err.message), endpoint }));
        req.end(JSON.stringify(body));
      });
    }
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        [csrfHeaderName]: endpoint.csrfToken
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error'
    });

    const text = await resp.text();
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        error: redactSecrets(text.slice(0, 300)) || `HTTP ${resp.status}`,
        endpoint
      };
    }

    const parsed = text.trim() ? (JSON.parse(text) as T) : ({} as T);
    return { ok: true, status: resp.status, data: parsed, endpoint };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: redactSecrets(err instanceof Error ? err.message : String(err)),
      endpoint
    };
  }
}

async function callConnectRpc<T>(
  servicePath: string,
  csrfHeaderName: 'x-codeium-csrf-token' | 'x-antigravity-csrf-token',
  body: Record<string, unknown>,
  options: number | RpcOptions,
  emptyError: string,
  appDataDir?: string
): Promise<RpcCallResult<T>> {
  const endpoints = discoverLsEndpoints(appDataDir);
  if (endpoints.length === 0) {
    return { ok: false, status: 0, error: emptyError };
  }

  let lastResult: RpcCallResult<T> = { ok: false, status: 0, error: '调用失败' };
  let policyDeniedResult: RpcCallResult<T> | null = null;
  let authFailedResult: RpcCallResult<T> | null = null;
  for (const ep of endpoints) {
    const res = await postConnectJson<T>(ep, servicePath, csrfHeaderName, body, options);
    if (res.ok) return res;
    lastResult = res;
    if (res.status === 403 && !policyDeniedResult) {
      policyDeniedResult = res;
    } else if (res.status === 401 && !authFailedResult) {
      authFailedResult = res;
    }
    // 若遇连接拒绝、401/403 鉴权失败，或多 daemon 场景下不支持该 RPC（404/405/501）或重启瞬态（502/503），继续尝试下一个活跃端点
    if (
      res.status !== 0 &&
      res.status !== 401 &&
      res.status !== 403 &&
      res.status !== 404 &&
      res.status !== 405 &&
      res.status !== 501 &&
      res.status !== 502 &&
      res.status !== 503
    ) {
      return res;
    }
  }
  // 全部端点不可达或鉴权失败时主动失效缓存，确保下次调用立刻重扫最新 Hub；保留明确的 403/401 鉴权状态不被后续 404/连接失败覆盖
  invalidateLsEndpointCache();
  return policyDeniedResult ?? authFailedResult ?? lastResult;
}

export async function callLanguageServerRpc<T>(
  method: string,
  body: Record<string, unknown> = {},
  options: number | RpcOptions = 2000
): Promise<RpcCallResult<T>> {
  return callConnectRpc<T>(
    `exa.language_server_pb.LanguageServerService/${method}`,
    'x-codeium-csrf-token',
    body,
    options,
    '未发现运行中的本地 Antigravity Language Server'
  );
}

export async function callConversationServiceRpc<T>(
  method: 'ListConversations' | 'GetConversation' | 'UpdateConversation' | 'CreateConversation' | 'DeleteConversation',
  body: Record<string, unknown>,
  options: number | RpcOptions = 2000,
  appDataDir?: string
): Promise<RpcCallResult<T>> {
  return callConnectRpc<T>(
    `product.v1.ConversationService/${method}`,
    'x-antigravity-csrf-token',
    body,
    options,
    '未发现运行中的本地 ConversationService',
    appDataDir
  );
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
