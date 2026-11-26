#!/usr/bin/env node


// src/mcp/server.ts
import { existsSync as existsSync6, readFileSync as readFileSync5 } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// src/core/quota-service.ts
import { existsSync as existsSync2, mkdirSync, readFileSync as readFileSync2, renameSync, writeFileSync } from "node:fs";
import { join as join2 } from "node:path";

// src/core/ls-client.ts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
function isPidAlive(pid) {
  if (!pid || !Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = err?.code;
    return code === "EPERM";
  }
}
function discoverLsEndpoints(appDataDir) {
  const results = [];
  const seenHosts = /* @__PURE__ */ new Set();
  const envAddr = process.env.ANTIGRAVITY_LS_ADDRESS?.trim();
  const envCsrf = process.env.ANTIGRAVITY_CSRF_TOKEN?.trim();
  if (envAddr && envCsrf) {
    const cleanAddr = envAddr.replace(/^https?:\/\//i, "");
    seenHosts.add(cleanAddr);
    results.push({
      baseUrl: `http://${cleanAddr}`,
      endpointHost: cleanAddr,
      csrfToken: envCsrf,
      source: "env",
      lsVersion: process.env.ANTIGRAVITY_LS_VERSION?.trim() || "unknown"
    });
  }
  const baseDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), ".gemini", "antigravity");
  const daemonDir = join(baseDir, "daemon");
  if (!existsSync(daemonDir)) return results;
  try {
    const entries = readdirSync(daemonDir).filter((name) => /^hub_\d+\.json$/.test(name)).map((name) => {
      const fullPath = join(daemonDir, name);
      let mtimeMs = 0;
      try {
        mtimeMs = statSync(fullPath).mtimeMs;
      } catch {
        mtimeMs = 0;
      }
      return { fullPath, mtimeMs };
    }).sort((a, b) => b.mtimeMs - a.mtimeMs);
    for (const item of entries) {
      try {
        const parsed = JSON.parse(readFileSync(item.fullPath, "utf8"));
        if (!parsed.csrfToken || !parsed.httpPort) continue;
        if (!isPidAlive(parsed.pid)) continue;
        const host = `127.0.0.1:${parsed.httpPort}`;
        if (seenHosts.has(host)) continue;
        seenHosts.add(host);
        results.push({
          baseUrl: `http://${host}`,
          endpointHost: host,
          csrfToken: parsed.csrfToken,
          source: "daemon_file",
          lsVersion: parsed.lsVersion || "unknown"
        });
      } catch {
      }
    }
  } catch {
  }
  return results;
}
async function postConnectJson(endpoint, servicePath, csrfHeaderName, body, timeoutMs = 5e3) {
  const url = `${endpoint.baseUrl}/${servicePath}`;
  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Connect-Protocol-Version": "1",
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
    const parsed = text.trim() ? JSON.parse(text) : {};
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
async function callLanguageServerRpc(method, body = {}, timeoutMs = 5e3) {
  const endpoints = discoverLsEndpoints();
  if (endpoints.length === 0) {
    return { ok: false, status: 0, error: "\u672A\u53D1\u73B0\u8FD0\u884C\u4E2D\u7684\u672C\u5730 Antigravity Language Server" };
  }
  let lastResult = { ok: false, status: 0, error: "\u8C03\u7528\u5931\u8D25" };
  for (const ep of endpoints) {
    const res = await postConnectJson(
      ep,
      `exa.language_server_pb.LanguageServerService/${method}`,
      "x-codeium-csrf-token",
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
async function callConversationServiceRpc(method, body, timeoutMs = 5e3) {
  const endpoints = discoverLsEndpoints();
  if (endpoints.length === 0) {
    return { ok: false, status: 0, error: "\u672A\u53D1\u73B0\u8FD0\u884C\u4E2D\u7684\u672C\u5730 ConversationService" };
  }
  let lastResult = { ok: false, status: 0, error: "\u8C03\u7528\u5931\u8D25" };
  for (const ep of endpoints) {
    const res = await postConnectJson(
      ep,
      `product.v1.ConversationService/${method}`,
      "x-antigravity-csrf-token",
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

// src/core/quota-service.ts
var CACHE_TTL_MS = 15e3;
var STALE_THRESHOLD_MS = 18e4;
var MAX_SAMPLES = 240;
function maskEmail(email) {
  if (!email) return "";
  const [user, domain] = email.split("@");
  if (!user || !domain) return "";
  if (user.length <= 2) return `${user[0] ?? "*"}***@${domain}`;
  return `${user.slice(0, 2)}***@${domain}`;
}
function parseIsoMs(iso) {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}
function classifyFraction(fraction, lowThresholdPct) {
  if (fraction === null || !Number.isFinite(fraction)) return "unknown";
  if (fraction <= 1e-4) return "exhausted";
  if (fraction * 100 <= lowThresholdPct) return "low";
  return "available";
}
function loadSamples(filePath) {
  try {
    if (!existsSync2(filePath)) return [];
    const parsed = JSON.parse(readFileSync2(filePath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function saveSamples(dataDir2, samples) {
  try {
    mkdirSync(dataDir2, { recursive: true });
    const filePath = join2(dataDir2, "quota-samples.json");
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(samples.slice(-MAX_SAMPLES)), { encoding: "utf8", mode: 384 });
    renameSync(tmpPath, filePath);
  } catch {
  }
}
function computePaceAndEta(samples, bucketId, resetTime, currentPct, nowMs) {
  if (!resetTime) return { pacePercentPerHour: null, etaExhaustedMs: null };
  const matching = samples.filter((s) => s.bucketId === bucketId && s.resetTime === resetTime && nowMs - s.tsMs >= 6e4).sort((a, b) => a.tsMs - b.tsMs);
  if (matching.length === 0) return { pacePercentPerHour: null, etaExhaustedMs: null };
  const baseline = matching[0];
  const deltaPct = baseline.remainingPercent - currentPct;
  const elapsedHours = (nowMs - baseline.tsMs) / 36e5;
  if (deltaPct <= 0.05 || elapsedHours <= 0.02) {
    return { pacePercentPerHour: null, etaExhaustedMs: null };
  }
  const pace = Number((deltaPct / elapsedHours).toFixed(2));
  const etaHours = currentPct > 0 && pace > 0 ? currentPct / pace : 0;
  const etaExhaustedMs = etaHours > 0 && etaHours < 168 ? Math.round(nowMs + etaHours * 36e5) : null;
  return { pacePercentPerHour: pace, etaExhaustedMs };
}
var QuotaService = class {
  constructor(dataDir2) {
    this.dataDir = dataDir2;
  }
  lastSnapshot = null;
  inFlight = null;
  async getQuota(options) {
    const force = Boolean(options?.forceRefresh);
    const lowThreshold = options?.lowThresholdPercent ?? 20;
    const nowMs = Date.now();
    if (!force && this.lastSnapshot && nowMs - this.lastSnapshot.fetchedAtMs < CACHE_TTL_MS) {
      return this.lastSnapshot;
    }
    if (this.inFlight) {
      return this.inFlight;
    }
    this.inFlight = this.fetchFresh(lowThreshold).then((snap) => {
      if (snap.state !== "error" && snap.state !== "unknown") {
        this.lastSnapshot = snap;
      } else if (this.lastSnapshot && Date.now() - this.lastSnapshot.fetchedAtMs > STALE_THRESHOLD_MS) {
        this.lastSnapshot = { ...this.lastSnapshot, state: "stale", errorMessage: snap.errorMessage };
        return this.lastSnapshot;
      }
      return snap;
    }).finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }
  async fetchFresh(lowThresholdPct) {
    const nowMs = Date.now();
    const [statusRes, summaryRes] = await Promise.all([
      callLanguageServerRpc("GetUserStatus", {}),
      callLanguageServerRpc("RetrieveUserQuotaSummary", {})
    ]);
    const endpoint = summaryRes.endpoint || statusRes.endpoint;
    if (!statusRes.ok && !summaryRes.ok) {
      const authFailed = statusRes.status === 401 || statusRes.status === 403 || summaryRes.status === 401 || summaryRes.status === 403;
      return {
        fetchedAtMs: nowMs,
        source: endpoint ? endpoint.source : "unavailable",
        lsVersion: endpoint?.lsVersion || "unknown",
        endpointHost: endpoint?.endpointHost || "",
        state: authFailed ? "no_permission" : "error",
        errorMessage: summaryRes.error || statusRes.error || "\u65E0\u6CD5\u8FDE\u63A5\u672C\u673A Language Server",
        account: { name: "", emailMasked: "", tier: "", planName: "" },
        groups: [],
        models: [],
        nextResetAtMs: null
      };
    }
    const userStatus = statusRes.data?.userStatus;
    const rawModels = userStatus?.cascadeModelConfigData?.clientModelConfigs ?? [];
    const models = rawModels.map((m) => {
      const frac = typeof m.quotaInfo?.remainingFraction === "number" ? Math.max(0, Math.min(1, m.quotaInfo.remainingFraction)) : null;
      const resetTime = m.quotaInfo?.resetTime ?? null;
      const resetAtMs = parseIsoMs(resetTime ?? void 0);
      return {
        modelId: m.modelId || m.modelOrAlias?.model || m.label || "unknown",
        label: m.label || m.modelId || "Unknown Model",
        tagTitle: m.tagTitle || "",
        remainingFraction: frac,
        remainingPercent: frac === null ? null : Number((frac * 100).toFixed(1)),
        resetTime,
        resetAtMs,
        state: classifyFraction(frac, lowThresholdPct)
      };
    });
    const samplesPath = join2(this.dataDir, "quota-samples.json");
    const samples = loadSamples(samplesPath);
    let samplesDirty = false;
    const rawGroups = summaryRes.data?.response?.groups ?? [];
    let nextResetAtMs = null;
    const groups = rawGroups.map((g, idx) => {
      const buckets = (g.buckets ?? []).map((b, bIdx) => {
        const bucketId = b.bucketId || `group-${idx}-bucket-${bIdx}`;
        const frac = typeof b.remainingFraction === "number" ? Math.max(0, Math.min(1, b.remainingFraction)) : 1;
        const pct = Number((frac * 100).toFixed(1));
        const resetTime = b.resetTime ?? null;
        const resetAtMs = parseIsoMs(resetTime ?? void 0);
        if (resetAtMs && resetAtMs > nowMs) {
          if (nextResetAtMs === null || resetAtMs < nextResetAtMs) {
            nextResetAtMs = resetAtMs;
          }
        }
        const { pacePercentPerHour, etaExhaustedMs } = computePaceAndEta(
          samples,
          bucketId,
          resetTime,
          pct,
          nowMs
        );
        if (resetTime) {
          const prev = [...samples].reverse().find((s) => s.bucketId === bucketId && s.resetTime === resetTime);
          if (!prev || Math.abs(prev.remainingPercent - pct) >= 0.1 || nowMs - prev.tsMs >= 3e5) {
            samples.push({ bucketId, resetTime, tsMs: nowMs, remainingPercent: pct });
            samplesDirty = true;
          }
        }
        return {
          bucketId,
          displayName: b.displayName || bucketId,
          description: b.description || "",
          window: b.window || "unknown",
          remainingFraction: frac,
          remainingPercent: pct,
          resetTime,
          resetAtMs,
          pacePercentPerHour,
          etaExhaustedMs,
          state: classifyFraction(frac, lowThresholdPct)
        };
      });
      const sorted = [...buckets].sort((a, b) => {
        if (a.remainingFraction !== b.remainingFraction) {
          return a.remainingFraction - b.remainingFraction;
        }
        if (a.window === "5h" && b.window !== "5h") return -1;
        if (b.window === "5h" && a.window !== "5h") return 1;
        return 0;
      });
      const primaryBucket = sorted[0] ?? null;
      return {
        groupId: `group-${idx}`,
        displayName: g.displayName || `Model Pool ${idx + 1}`,
        description: g.description || "",
        buckets,
        primaryBucket,
        state: primaryBucket ? primaryBucket.state : "unknown"
      };
    });
    if (samplesDirty) {
      saveSamples(this.dataDir, samples);
    }
    let overallState = "unknown";
    const allStates = groups.map((g) => g.state).filter((s) => s !== "unknown");
    if (allStates.includes("exhausted")) overallState = "exhausted";
    else if (allStates.includes("low")) overallState = "low";
    else if (allStates.includes("available")) overallState = "available";
    else if (models.length > 0) overallState = "available";
    return {
      fetchedAtMs: nowMs,
      source: endpoint ? endpoint.source : "unavailable",
      lsVersion: endpoint?.lsVersion || "unknown",
      endpointHost: endpoint?.endpointHost || "",
      state: overallState,
      account: {
        name: userStatus?.name || "",
        emailMasked: maskEmail(userStatus?.email),
        tier: userStatus?.userTier?.name || userStatus?.userTier?.id || "",
        planName: userStatus?.planStatus?.planInfo?.planName || ""
      },
      groups,
      models,
      nextResetAtMs
    };
  }
};

// src/core/session-search.ts
import { existsSync as existsSync3, readFileSync as readFileSync3 } from "node:fs";
import { homedir as homedir2 } from "node:os";
import { join as join3 } from "node:path";
function stripSystemTags(text) {
  return text.replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, " ").replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/g, " ").replace(/<\/?USER_REQUEST>/g, " ").replace(/\s+/g, " ").trim();
}
function extractSnippet(text, queryLower) {
  const idx = text.toLowerCase().indexOf(queryLower);
  if (idx < 0) return null;
  const start = Math.max(0, idx - 48);
  const end = Math.min(text.length, idx + queryLower.length + 96);
  const prefix = start > 0 ? "\u2026" : "";
  const suffix = end < text.length ? "\u2026" : "";
  return `${prefix}${text.slice(start, end)}${suffix}`;
}
var SessionSearchService = class {
  appDataDir;
  constructor(appDataDir) {
    this.appDataDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join3(homedir2(), ".gemini", "antigravity");
  }
  async listSessions(options) {
    const res = await callConversationServiceRpc("ListConversations", {
      pageSize: Math.min(100, Math.max(10, options?.pageSize ?? 60)),
      includeArchived: Boolean(options?.includeArchived)
    });
    if (!res.ok || !res.data?.conversations) {
      return [];
    }
    return res.data.conversations.map((c) => {
      const updateMs = Date.parse(c.state?.updateTime || c.metadata?.createTime || "");
      return {
        conversationId: c.id || "",
        title: c.annotations?.title || c.state?.summary || (c.id ? `${c.id.slice(0, 8)}...` : "\u672A\u547D\u540D\u5BF9\u8BDD"),
        preview: c.state?.summary || "",
        lastModifiedMs: Number.isFinite(updateMs) ? updateMs : 0,
        stepCount: 0,
        workspace: c.metadata?.projectId || "",
        pinned: Boolean(c.annotations?.pinned),
        starred: Boolean(c.annotations?.starred),
        archived: Boolean(c.annotations?.archived),
        isSubagent: Boolean(c.metadata?.parentConversationId)
      };
    });
  }
  async searchSessions(query, options) {
    const sessions = await this.listSessions({
      includeArchived: options?.includeArchived,
      pageSize: 80
    });
    const trimmed = query.trim();
    if (!trimmed) {
      return { sessions, hits: [] };
    }
    const qLower = trimmed.toLowerCase();
    const limit = Math.min(80, Math.max(5, options?.limit ?? 40));
    const hits = [];
    for (const sess of sessions) {
      if (hits.length >= limit) break;
      if (sess.title.toLowerCase().includes(qLower)) {
        hits.push({
          conversationId: sess.conversationId,
          title: sess.title,
          lastModifiedMs: sess.lastModifiedMs,
          role: "title",
          turnIndex: 0,
          snippet: sess.title,
          pinned: sess.pinned,
          starred: sess.starred,
          archived: sess.archived
        });
      }
      const transcriptPath = join3(
        this.appDataDir,
        "brain",
        sess.conversationId,
        ".system_generated",
        "logs",
        "transcript.jsonl"
      );
      if (!existsSync3(transcriptPath)) continue;
      try {
        const raw = readFileSync3(transcriptPath, "utf8");
        if (!raw.toLowerCase().includes(qLower)) continue;
        const lines = raw.split("\n");
        let turnIndex = 0;
        let sessionHitCount = 0;
        for (const line of lines) {
          if (!line.trim() || !line.toLowerCase().includes(qLower)) continue;
          try {
            const rec = JSON.parse(line);
            const type = String(rec.type ?? "");
            let role = null;
            let content = "";
            if (type.includes("USER_INPUT")) {
              turnIndex++;
              role = "user";
              content = stripSystemTags(String(rec.content ?? rec.text ?? JSON.stringify(rec.user_input ?? "")));
            } else if (type.includes("PLANNER_RESPONSE") || type.includes("RESPONSE")) {
              role = "assistant";
              content = stripSystemTags(String(rec.content ?? rec.text ?? JSON.stringify(rec.response ?? "")));
            } else {
              role = "assistant";
              content = stripSystemTags(line.slice(0, 1200));
            }
            const snippet = extractSnippet(content, qLower);
            if (snippet && role) {
              hits.push({
                conversationId: sess.conversationId,
                title: sess.title,
                lastModifiedMs: sess.lastModifiedMs,
                role,
                turnIndex,
                snippet,
                pinned: sess.pinned,
                starred: sess.starred,
                archived: sess.archived
              });
              sessionHitCount++;
              if (sessionHitCount >= 3 || hits.length >= limit) break;
            }
          } catch {
          }
        }
      } catch {
      }
    }
    return { sessions, hits };
  }
  async updateSessionAnnotations(conversationId, annotations) {
    const cleanId = conversationId.trim();
    if (!cleanId) return { ok: false, error: "conversationId \u4E0D\u80FD\u4E3A\u7A7A" };
    const payload = {};
    if (typeof annotations.title === "string" && annotations.title.trim()) {
      payload.title = annotations.title.trim();
    }
    if (typeof annotations.pinned === "boolean") payload.pinned = annotations.pinned;
    if (typeof annotations.starred === "boolean") payload.starred = annotations.starred;
    if (typeof annotations.archived === "boolean") payload.archived = annotations.archived;
    if (Object.keys(payload).length === 0) {
      return { ok: false, error: "\u672A\u63D0\u4F9B\u9700\u8981\u66F4\u65B0\u7684\u5B57\u6BB5" };
    }
    const res = await callConversationServiceRpc("UpdateConversation", {
      conversationId: cleanId,
      annotations: payload
    });
    if (!res.ok) {
      return { ok: false, error: res.error || `HTTP ${res.status}` };
    }
    return { ok: true, conversation: res.data?.conversation };
  }
};

// src/core/sqlite-analytics.ts
import { existsSync as existsSync4, readdirSync as readdirSync2, statSync as statSync2 } from "node:fs";
import { createRequire } from "node:module";
import { homedir as homedir3 } from "node:os";
import { basename, join as join4 } from "node:path";

// src/core/protobuf.ts
function readVarint(bytes, start) {
  let result = 0n;
  let shift = 0n;
  let offset = start;
  while (offset < bytes.length && shift <= 63n) {
    const byte = bytes[offset++];
    result |= BigInt(byte & 127) << shift;
    if ((byte & 128) === 0) break;
    shift += 7n;
  }
  const num = result > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(result);
  return { value: num, next: offset };
}
function decodeFields(bytes) {
  const map = /* @__PURE__ */ new Map();
  if (!bytes || bytes.length === 0) return map;
  let offset = 0;
  while (offset < bytes.length) {
    const tagRes = readVarint(bytes, offset);
    offset = tagRes.next;
    const fieldNumber = tagRes.value >>> 3;
    const wireType = tagRes.value & 7;
    if (fieldNumber <= 0) break;
    let value;
    if (wireType === 0) {
      const v = readVarint(bytes, offset);
      offset = v.next;
      value = v.value;
    } else if (wireType === 1) {
      if (offset + 8 > bytes.length) break;
      value = bytes.subarray(offset, offset + 8);
      offset += 8;
    } else if (wireType === 2) {
      const lenRes = readVarint(bytes, offset);
      offset = lenRes.next;
      const end = offset + lenRes.value;
      if (end > bytes.length) break;
      value = bytes.subarray(offset, end);
      offset = end;
    } else if (wireType === 5) {
      if (offset + 4 > bytes.length) break;
      value = bytes.subarray(offset, offset + 4);
      offset += 4;
    } else {
      break;
    }
    const list = map.get(fieldNumber);
    if (list) list.push(value);
    else map.set(fieldNumber, [value]);
  }
  return map;
}
function firstNumber(map, field, fallback = 0) {
  const list = map.get(field);
  if (!list || list.length === 0) return fallback;
  const v = list[0];
  return typeof v === "number" ? v : fallback;
}
function firstBytes(map, field) {
  const list = map.get(field);
  if (!list || list.length === 0) return null;
  const v = list[0];
  return v instanceof Uint8Array ? v : null;
}
function nestedFields(map, field) {
  return decodeFields(firstBytes(map, field));
}
var utf8Decoder = new TextDecoder("utf-8", { fatal: false });
function firstString(map, field) {
  const raw = firstBytes(map, field);
  return raw ? utf8Decoder.decode(raw) : "";
}
function decodeDurationMs(bytes) {
  if (!bytes || bytes.length === 0) return null;
  const f = decodeFields(bytes);
  const seconds = firstNumber(f, 1, 0);
  const nanos = firstNumber(f, 2, 0);
  const ms = seconds * 1e3 + nanos / 1e6;
  return Number.isFinite(ms) && ms > 0 ? Math.round(ms) : null;
}

// src/core/sqlite-analytics.ts
var DatabaseSyncClass = null;
try {
  const mod = process.getBuiltinModule?.("node:sqlite");
  if (mod?.DatabaseSync) {
    DatabaseSyncClass = mod.DatabaseSync;
  } else {
    const req = createRequire(import.meta.url);
    DatabaseSyncClass = req("node:sqlite").DatabaseSync;
  }
} catch {
  DatabaseSyncClass = null;
}
var STATIC_MODEL_PRICING = [
  { match: /flash[-_\s]?lite/i, inputPerM: 0.1, cacheReadPerM: 0.01, outputPerM: 0.4 },
  { match: /flash|argon/i, inputPerM: 0.3, cacheReadPerM: 0.03, outputPerM: 2.5 },
  { match: /pro|neon|ultra/i, inputPerM: 1.25, cacheReadPerM: 0.125, outputPerM: 10 },
  { match: /opus/i, inputPerM: 15, cacheReadPerM: 1.5, outputPerM: 75 },
  { match: /sonnet/i, inputPerM: 3, cacheReadPerM: 0.3, outputPerM: 15 },
  { match: /haiku/i, inputPerM: 0.8, cacheReadPerM: 0.08, outputPerM: 4 },
  { match: /gpt-5|o3|o4/i, inputPerM: 2.5, cacheReadPerM: 0.25, outputPerM: 10 }
];
function estimateCostUsd(modelName, inputTokens, cacheReadTokens, outputTokens) {
  const tier = STATIC_MODEL_PRICING.find((p) => p.match.test(modelName)) ?? {
    inputPerM: 1.25,
    cacheReadPerM: 0.125,
    outputPerM: 10
  };
  return (inputTokens * tier.inputPerM + cacheReadTokens * tier.cacheReadPerM + outputTokens * tier.outputPerM) / 1e6;
}
function decodeGenerationBlob(raw) {
  const gen = decodeFields(raw);
  const chat = nestedFields(gen, 1);
  const plannerConfig = nestedFields(gen, 3);
  const planExecute = nestedFields(plannerConfig, 60);
  const usage = nestedFields(chat, 4);
  const start = nestedFields(chat, 9);
  const ctx = nestedFields(start, 10);
  const breakdown = nestedFields(ctx, 3);
  const modelEnum = firstNumber(chat, 3, 0);
  const execModelEnum = firstNumber(planExecute, 1, 0);
  const role = execModelEnum ? modelEnum === execModelEnum ? "execution" : "planner" : "";
  const maxTokens = firstNumber(ctx, 4, 0);
  const usedTokens = firstNumber(ctx, 1, 0);
  const rawGroups = breakdown.get(1) ?? [];
  const categories = rawGroups.filter((v) => v instanceof Uint8Array).map((groupBytes, idx) => {
    const group = decodeFields(groupBytes);
    const children = (group.get(5) ?? []).filter((v) => v instanceof Uint8Array).map((childBytes) => {
      const child = decodeFields(childBytes);
      return {
        label: firstString(child, 1) || "Item",
        tokens: firstNumber(child, 3, 0)
      };
    });
    return {
      key: `cat-${idx}`,
      label: firstString(group, 1) || `Segment ${idx + 1}`,
      tokens: firstNumber(group, 4, 0),
      children
    };
  });
  return {
    modelName: firstString(chat, 21) || firstString(chat, 19) || "Unknown",
    role,
    inputTokens: firstNumber(usage, 2, 0),
    cacheReadTokens: firstNumber(usage, 5, 0),
    outputTokens: firstNumber(usage, 3, 0),
    thinkingTokens: firstNumber(usage, 9, 0),
    responseTokens: firstNumber(usage, 10, 0),
    ttftMs: decodeDurationMs(firstBytes(chat, 11)),
    streamingMs: decodeDurationMs(firstBytes(chat, 12)),
    context: maxTokens > 0 ? { usedTokens, maxTokens, categories } : null
  };
}
var SqliteAnalyticsService = class {
  dbCache = /* @__PURE__ */ new Map();
  desktopDir;
  cliDir;
  constructor(appDataDir) {
    const home = homedir3();
    this.desktopDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join4(home, ".gemini", "antigravity");
    this.cliDir = join4(home, ".gemini", "antigravity-cli");
  }
  isSqliteAvailable() {
    return DatabaseSyncClass !== null;
  }
  readSummariesMap() {
    const map = /* @__PURE__ */ new Map();
    if (!DatabaseSyncClass) return map;
    const dbPath = join4(this.desktopDir, "conversation_summaries.db");
    if (!existsSync4(dbPath)) return map;
    let db = null;
    try {
      db = new DatabaseSyncClass(dbPath, { readOnly: true });
      db.exec("PRAGMA query_only=ON; PRAGMA busy_timeout=1000;");
      const rows = db.prepare(
        "SELECT conversation_id, title, last_modified_time, step_count, parent_conversation_id FROM conversation_summaries"
      ).all();
      for (const r of rows) {
        const cid = String(r.conversation_id ?? "");
        if (!cid) continue;
        const t = Date.parse(String(r.last_modified_time ?? ""));
        map.set(cid, {
          conversationId: cid,
          title: String(r.title ?? ""),
          lastModifiedMs: Number.isFinite(t) ? t : 0,
          stepCount: Number(r.step_count ?? 0),
          parentConversationId: String(r.parent_conversation_id ?? "")
        });
      }
    } catch {
    } finally {
      db?.close();
    }
    return map;
  }
  readConversationDb(filePath) {
    if (!DatabaseSyncClass || !existsSync4(filePath)) return null;
    let stamp = "";
    let fallbackMtime = 0;
    try {
      const mainSt = statSync2(filePath);
      fallbackMtime = mainSt.mtimeMs;
      let walPart = "";
      try {
        const walSt = statSync2(`${filePath}-wal`);
        walPart = `${walSt.mtimeMs}:${walSt.size}`;
        if (walSt.mtimeMs > fallbackMtime) fallbackMtime = walSt.mtimeMs;
      } catch {
        walPart = "none";
      }
      stamp = `${mainSt.mtimeMs}:${mainSt.size}|${walPart}`;
    } catch {
      return null;
    }
    const cached = this.dbCache.get(filePath);
    if (cached && cached.stamp === stamp) {
      return cached;
    }
    let db = null;
    try {
      db = new DatabaseSyncClass(filePath, { readOnly: true });
      db.exec("PRAGMA query_only=ON; PRAGMA busy_timeout=1000;");
      const generations = [];
      try {
        for (const row of db.prepare("SELECT data FROM gen_metadata ORDER BY idx").all()) {
          if (row.data instanceof Uint8Array) {
            try {
              generations.push(decodeGenerationBlob(row.data));
            } catch {
            }
          }
        }
      } catch {
      }
      let compactionCount = 0;
      let stepCount = 0;
      try {
        const cols = db.prepare("PRAGMA table_info(steps)").all();
        const hasStepType = cols.some((c) => c.name === "step_type");
        const rows = db.prepare(hasStepType ? "SELECT step_type FROM steps" : "SELECT idx FROM steps").all();
        stepCount = rows.length;
        if (hasStepType) {
          for (const r of rows) {
            if (Number(r.step_type) === 23) compactionCount++;
          }
        }
      } catch {
      }
      const parsed = {
        stamp,
        generations,
        compactionCount,
        stepCount,
        lastTimestampMs: fallbackMtime
      };
      this.dbCache.set(filePath, parsed);
      if (this.dbCache.size > 200) {
        const firstKey = this.dbCache.keys().next().value;
        if (firstKey) this.dbCache.delete(firstKey);
      }
      return parsed;
    } catch {
      return null;
    } finally {
      db?.close();
    }
  }
  buildSessionMetrics(conversationId, source, parsed, summary, subagentCount = 0) {
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let ttftSum = 0;
    let ttftCount = 0;
    let streamTokSum = 0;
    let streamMsSum = 0;
    let peakTps = 0;
    let costUsd = 0;
    let latestModel = "Unknown";
    let plannerModel = "";
    let execModel = "";
    let latestContext = null;
    for (const g of parsed.generations) {
      totalInput += g.inputTokens;
      totalCache += g.cacheReadTokens;
      totalOutput += g.outputTokens;
      totalThinking += g.thinkingTokens;
      costUsd += estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
      if (g.modelName && g.modelName !== "Unknown") latestModel = g.modelName;
      if (g.role === "planner" && g.modelName) plannerModel = g.modelName;
      if (g.role === "execution" && g.modelName) execModel = g.modelName;
      if (g.context) latestContext = g.context;
      if (g.ttftMs && g.ttftMs > 0) {
        ttftSum += g.ttftMs;
        ttftCount++;
      }
      if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
        streamTokSum += g.outputTokens;
        streamMsSum += g.streamingMs;
        const tps = g.outputTokens / (g.streamingMs / 1e3);
        if (tps > peakTps) peakTps = tps;
      }
    }
    const totalPrompt = totalInput + totalCache;
    const cacheHitRate = totalPrompt > 0 ? Number((totalCache / totalPrompt * 100).toFixed(1)) : 0;
    const used = latestContext?.usedTokens ?? 0;
    const max = latestContext?.maxTokens ?? 0;
    const usagePct = max > 0 ? Number(Math.min(100, used / max * 100).toFixed(1)) : 0;
    const categories = (latestContext?.categories ?? []).map((c) => ({
      key: c.key,
      label: c.label,
      tokens: c.tokens,
      percent: max > 0 ? Number((c.tokens / max * 100).toFixed(1)) : 0,
      children: c.children
    }));
    return {
      conversationId,
      title: summary?.title || `${conversationId.slice(0, 8)}...`,
      source,
      lastModifiedMs: summary?.lastModifiedMs || parsed.lastTimestampMs,
      stepCount: summary?.stepCount || parsed.stepCount,
      compactionCount: parsed.compactionCount,
      modelName: latestModel,
      plannerModelName: plannerModel,
      executionModelName: execModel,
      contextUsedTokens: used,
      contextMaxTokens: max,
      contextUsagePercent: usagePct,
      categories,
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      cacheHitRate,
      avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
      streamingTps: streamMsSum > 0 ? Number((streamTokSum / (streamMsSum / 1e3)).toFixed(1)) : null,
      peakTps: peakTps > 0 ? Number(peakTps.toFixed(1)) : null,
      generationCount: parsed.generations.length,
      subagentCount,
      estimatedCostUsd: Number(costUsd.toFixed(4))
    };
  }
  listDbFiles(dir, source) {
    const convDir = join4(dir, "conversations");
    if (!existsSync4(convDir)) return [];
    try {
      return readdirSync2(convDir).filter((f) => f.endsWith(".db")).map((f) => {
        const filePath = join4(convDir, f);
        let mtimeMs = 0;
        try {
          mtimeMs = statSync2(filePath).mtimeMs;
          try {
            const walMtime = statSync2(`${filePath}-wal`).mtimeMs;
            if (walMtime > mtimeMs) mtimeMs = walMtime;
          } catch {
          }
        } catch {
          mtimeMs = 0;
        }
        return {
          conversationId: basename(f, ".db"),
          filePath,
          source,
          mtimeMs
        };
      }).sort((a, b) => b.mtimeMs - a.mtimeMs);
    } catch {
      return [];
    }
  }
  getActiveSessionMetrics(preferredConversationId) {
    const summaries = this.readSummariesMap();
    const subagentCounts = /* @__PURE__ */ new Map();
    for (const s of summaries.values()) {
      if (s.parentConversationId) {
        subagentCounts.set(s.parentConversationId, (subagentCounts.get(s.parentConversationId) ?? 0) + 1);
      }
    }
    const targetId = preferredConversationId?.trim() || process.env.ANTIGRAVITY_CONVERSATION_ID?.trim();
    if (targetId) {
      const desktopFile = join4(this.desktopDir, "conversations", `${targetId}.db`);
      if (existsSync4(desktopFile)) {
        const parsed2 = this.readConversationDb(desktopFile);
        if (parsed2) {
          return this.buildSessionMetrics(
            targetId,
            "desktop",
            parsed2,
            summaries.get(targetId),
            subagentCounts.get(targetId) ?? 0
          );
        }
      }
      const cliFile = join4(this.cliDir, "conversations", `${targetId}.db`);
      if (existsSync4(cliFile)) {
        const parsed2 = this.readConversationDb(cliFile);
        if (parsed2) {
          return this.buildSessionMetrics(targetId, "cli", parsed2, summaries.get(targetId), 0);
        }
      }
    }
    const desktopFiles = this.listDbFiles(this.desktopDir, "desktop");
    const chosen = desktopFiles.find((f) => !summaries.get(f.conversationId)?.parentConversationId) || desktopFiles[0] || this.listDbFiles(this.cliDir, "cli")[0];
    if (!chosen) return null;
    const parsed = this.readConversationDb(chosen.filePath);
    if (!parsed) return null;
    return this.buildSessionMetrics(
      chosen.conversationId,
      chosen.source,
      parsed,
      summaries.get(chosen.conversationId),
      subagentCounts.get(chosen.conversationId) ?? 0
    );
  }
  getUsageAnalytics(maxSessions = 160) {
    const summaries = this.readSummariesMap();
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, "desktop"),
      ...this.listDbFiles(this.cliDir, "cli")
    ].sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, maxSessions);
    const modelAgg = /* @__PURE__ */ new Map();
    const today = /* @__PURE__ */ new Date();
    today.setHours(0, 0, 0, 0);
    const dayMap = /* @__PURE__ */ new Map();
    const dayKeys = [];
    for (let i = 370; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 864e5);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      dayKeys.push(key);
      dayMap.set(key, { tokens: 0, requests: 0 });
    }
    let desktopSessions = 0;
    let cliSessions = 0;
    let totalRequests = 0;
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let ttftSum = 0;
    let ttftCount = 0;
    let streamTokSum = 0;
    let streamMsSum = 0;
    let totalCostUsd = 0;
    const recentSessions = [];
    for (const file of allFiles) {
      const parsed = this.readConversationDb(file.filePath);
      if (!parsed) continue;
      if (file.source === "desktop") desktopSessions++;
      else cliSessions++;
      const summary = summaries.get(file.conversationId);
      const sessionMs = summary?.lastModifiedMs || parsed.lastTimestampMs || file.mtimeMs;
      const d = new Date(sessionMs);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const dayBucket = dayMap.get(dateKey);
      let sessionTokens = 0;
      let latestCtxPct = 0;
      let latestModel = "Unknown";
      for (const g of parsed.generations) {
        totalRequests++;
        totalInput += g.inputTokens;
        totalCache += g.cacheReadTokens;
        totalOutput += g.outputTokens;
        totalThinking += g.thinkingTokens;
        const reqTokens = g.inputTokens + g.cacheReadTokens + g.outputTokens;
        sessionTokens += reqTokens;
        const cost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
        totalCostUsd += cost;
        if (g.modelName && g.modelName !== "Unknown") latestModel = g.modelName;
        if (g.context && g.context.maxTokens > 0) {
          latestCtxPct = Number(Math.min(100, g.context.usedTokens / g.context.maxTokens * 100).toFixed(1));
        }
        if (g.ttftMs && g.ttftMs > 0) {
          ttftSum += g.ttftMs;
          ttftCount++;
        }
        if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
          streamTokSum += g.outputTokens;
          streamMsSum += g.streamingMs;
        }
        if (dayBucket) {
          dayBucket.tokens += reqTokens;
          dayBucket.requests += 1;
        }
        const key = g.modelName || "Unknown";
        const row = modelAgg.get(key) ?? {
          requests: 0,
          inputTokens: 0,
          cacheReadTokens: 0,
          outputTokens: 0,
          thinkingTokens: 0,
          costUsd: 0
        };
        row.requests++;
        row.inputTokens += g.inputTokens;
        row.cacheReadTokens += g.cacheReadTokens;
        row.outputTokens += g.outputTokens;
        row.thinkingTokens += g.thinkingTokens;
        row.costUsd += cost;
        modelAgg.set(key, row);
      }
      if (recentSessions.length < 25 && !summary?.parentConversationId) {
        recentSessions.push({
          conversationId: file.conversationId,
          title: summary?.title || `${file.conversationId.slice(0, 8)}...`,
          source: file.source,
          lastModifiedMs: sessionMs,
          contextUsagePercent: latestCtxPct,
          totalTokens: sessionTokens,
          modelName: latestModel
        });
      }
    }
    const nonZeroTokens = dayKeys.map((k) => dayMap.get(k)?.tokens ?? 0).filter((n) => n > 0).sort((a, b) => a - b);
    const p25 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.25)] ?? 1;
    const p50 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.5)] ?? 1;
    const p80 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.8)] ?? 1;
    const heatmap = dayKeys.map((date) => {
      const b = dayMap.get(date) ?? { tokens: 0, requests: 0 };
      let level = 0;
      if (b.tokens > 0) {
        if (b.tokens >= p80) level = 4;
        else if (b.tokens >= p50) level = 3;
        else if (b.tokens >= p25) level = 2;
        else level = 1;
      }
      return { date, tokens: b.tokens, requests: b.requests, level };
    });
    const models = [...modelAgg.entries()].map(([modelName, agg]) => {
      const prompt = agg.inputTokens + agg.cacheReadTokens;
      return {
        modelName,
        requests: agg.requests,
        inputTokens: agg.inputTokens,
        cacheReadTokens: agg.cacheReadTokens,
        outputTokens: agg.outputTokens,
        thinkingTokens: agg.thinkingTokens,
        cacheHitRate: prompt > 0 ? Number((agg.cacheReadTokens / prompt * 100).toFixed(1)) : 0,
        estimatedCostUsd: Number(agg.costUsd.toFixed(4))
      };
    }).sort((a, b) => b.inputTokens + b.cacheReadTokens + b.outputTokens - (a.inputTokens + a.cacheReadTokens + a.outputTokens));
    const totalPrompt = totalInput + totalCache;
    return {
      generatedAtMs: Date.now(),
      scannedSessions: desktopSessions + cliSessions,
      desktopSessions,
      cliSessions,
      totalRequests,
      totalTokens: totalInput + totalCache + totalOutput,
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      overallCacheHitRate: totalPrompt > 0 ? Number((totalCache / totalPrompt * 100).toFixed(1)) : 0,
      avgStreamingTps: streamMsSum > 0 ? Number((streamTokSum / (streamMsSum / 1e3)).toFixed(1)) : null,
      avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3)),
      heatmap,
      models,
      recentSessions
    };
  }
};

// src/shared/settings.ts
import { existsSync as existsSync5, mkdirSync as mkdirSync2, readFileSync as readFileSync4, renameSync as renameSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { homedir as homedir4 } from "node:os";
import { join as join5 } from "node:path";
var DEFAULT_SETTINGS = {
  version: 1,
  appearance: {
    theme: "obsidian",
    vialAnimation: true,
    compactDensity: false
  },
  modules: {
    quotaMonitor: true,
    usageDashboard: true,
    autoTitle: true,
    fastTools: true,
    sessionSearch: true,
    compactRehydrate: true
  },
  quota: {
    foregroundIntervalSec: 60,
    backgroundIntervalSec: 180,
    lowThresholdPercent: 20
  },
  layer2Cdp: {
    enabled: false,
    theme: true,
    vial: true,
    mascot: true,
    effortSlider: true,
    contextMenuBtw: true
  }
};
function resolveDataDir(explicitDir) {
  const fromArg = explicitDir?.trim();
  if (fromArg && !fromArg.includes("${PLUGIN_DATA}")) {
    return fromArg;
  }
  const fromEnv = process.env.PLUGIN_DATA?.trim();
  if (fromEnv && !fromEnv.includes("${PLUGIN_DATA}")) {
    return fromEnv;
  }
  return join5(homedir4(), ".gemini", "antigravity", "plugin_data", "agy-prism-suite");
}
function clampInt(val, fallback, min, max) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}
function normalizeTheme(val) {
  if (val === "obsidian" || val === "crystal" || val === "host") return val;
  return DEFAULT_SETTINGS.appearance.theme;
}
function mergeSettings(raw) {
  const obj = raw && typeof raw === "object" ? raw : {};
  const app = obj.appearance && typeof obj.appearance === "object" ? obj.appearance : {};
  const mod = obj.modules && typeof obj.modules === "object" ? obj.modules : {};
  const q = obj.quota && typeof obj.quota === "object" ? obj.quota : {};
  const l2 = obj.layer2Cdp && typeof obj.layer2Cdp === "object" ? obj.layer2Cdp : {};
  return {
    version: 1,
    appearance: {
      theme: normalizeTheme(app.theme),
      vialAnimation: typeof app.vialAnimation === "boolean" ? app.vialAnimation : DEFAULT_SETTINGS.appearance.vialAnimation,
      compactDensity: typeof app.compactDensity === "boolean" ? app.compactDensity : DEFAULT_SETTINGS.appearance.compactDensity
    },
    modules: {
      quotaMonitor: typeof mod.quotaMonitor === "boolean" ? mod.quotaMonitor : DEFAULT_SETTINGS.modules.quotaMonitor,
      usageDashboard: typeof mod.usageDashboard === "boolean" ? mod.usageDashboard : DEFAULT_SETTINGS.modules.usageDashboard,
      autoTitle: typeof mod.autoTitle === "boolean" ? mod.autoTitle : DEFAULT_SETTINGS.modules.autoTitle,
      fastTools: typeof mod.fastTools === "boolean" ? mod.fastTools : DEFAULT_SETTINGS.modules.fastTools,
      sessionSearch: typeof mod.sessionSearch === "boolean" ? mod.sessionSearch : DEFAULT_SETTINGS.modules.sessionSearch,
      compactRehydrate: typeof mod.compactRehydrate === "boolean" ? mod.compactRehydrate : DEFAULT_SETTINGS.modules.compactRehydrate
    },
    quota: {
      foregroundIntervalSec: clampInt(q.foregroundIntervalSec, DEFAULT_SETTINGS.quota.foregroundIntervalSec, 30, 300),
      backgroundIntervalSec: clampInt(q.backgroundIntervalSec, DEFAULT_SETTINGS.quota.backgroundIntervalSec, 60, 600),
      lowThresholdPercent: clampInt(q.lowThresholdPercent, DEFAULT_SETTINGS.quota.lowThresholdPercent, 5, 50)
    },
    layer2Cdp: {
      enabled: typeof l2.enabled === "boolean" ? l2.enabled : DEFAULT_SETTINGS.layer2Cdp.enabled,
      theme: typeof l2.theme === "boolean" ? l2.theme : DEFAULT_SETTINGS.layer2Cdp.theme,
      vial: typeof l2.vial === "boolean" ? l2.vial : DEFAULT_SETTINGS.layer2Cdp.vial,
      mascot: typeof l2.mascot === "boolean" ? l2.mascot : DEFAULT_SETTINGS.layer2Cdp.mascot,
      effortSlider: typeof l2.effortSlider === "boolean" ? l2.effortSlider : DEFAULT_SETTINGS.layer2Cdp.effortSlider,
      contextMenuBtw: typeof l2.contextMenuBtw === "boolean" ? l2.contextMenuBtw : DEFAULT_SETTINGS.layer2Cdp.contextMenuBtw
    }
  };
}
function loadSettings(dataDir2) {
  const filePath = join5(dataDir2, "settings.json");
  try {
    if (!existsSync5(filePath)) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(readFileSync4(filePath, "utf8"));
    return mergeSettings(parsed);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}
function saveSettings(dataDir2, patch) {
  mkdirSync2(dataDir2, { recursive: true });
  const current = loadSettings(dataDir2);
  const patchObj = patch;
  const next = mergeSettings({
    appearance: {
      ...current.appearance,
      ...patchObj.appearance && typeof patchObj.appearance === "object" ? patchObj.appearance : {}
    },
    modules: {
      ...current.modules,
      ...patchObj.modules && typeof patchObj.modules === "object" ? patchObj.modules : {}
    },
    quota: {
      ...current.quota,
      ...patchObj.quota && typeof patchObj.quota === "object" ? patchObj.quota : {}
    },
    layer2Cdp: {
      ...current.layer2Cdp,
      ...patchObj.layer2Cdp && typeof patchObj.layer2Cdp === "object" ? patchObj.layer2Cdp : {}
    }
  });
  const filePath = join5(dataDir2, "settings.json");
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync2(tmpPath, `${JSON.stringify(next, null, 2)}
`, { encoding: "utf8", mode: 384 });
  renameSync2(tmpPath, filePath);
  return next;
}

// src/mcp/protocol.ts
function startStdioMcpServer(handlers) {
  let framingMode = "ndjson";
  let buffer = Buffer.alloc(0);
  const sendMessage = (payload) => {
    const json = JSON.stringify(payload);
    if (framingMode === "content-length") {
      const byteLen = Buffer.byteLength(json, "utf8");
      process.stdout.write(`Content-Length: ${byteLen}\r
\r
${json}`);
    } else {
      process.stdout.write(`${json}
`);
    }
  };
  const handleRequest = async (req) => {
    if (req.id === void 0) {
      return;
    }
    const id = req.id;
    try {
      switch (req.method) {
        case "initialize": {
          const clientProto = typeof req.params?.protocolVersion === "string" ? req.params.protocolVersion : "2025-03-26";
          sendMessage({
            jsonrpc: "2.0",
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
        case "ping": {
          sendMessage({ jsonrpc: "2.0", id, result: {} });
          return;
        }
        case "tools/list": {
          sendMessage({
            jsonrpc: "2.0",
            id,
            result: { tools: handlers.listTools() }
          });
          return;
        }
        case "tools/call": {
          const params = req.params ?? {};
          const name = typeof params.name === "string" ? params.name : "";
          const args = params.arguments && typeof params.arguments === "object" ? params.arguments : {};
          const toolResult = await handlers.callTool(name, args);
          sendMessage({ jsonrpc: "2.0", id, result: toolResult });
          return;
        }
        case "resources/list": {
          sendMessage({
            jsonrpc: "2.0",
            id,
            result: { resources: handlers.listResources() }
          });
          return;
        }
        case "resources/read": {
          const uri = typeof req.params?.uri === "string" ? req.params.uri : "";
          const resource = await handlers.readResource(uri);
          sendMessage({
            jsonrpc: "2.0",
            id,
            result: { contents: [resource] }
          });
          return;
        }
        case "prompts/list": {
          sendMessage({ jsonrpc: "2.0", id, result: { prompts: [] } });
          return;
        }
        default: {
          sendMessage({
            jsonrpc: "2.0",
            id,
            error: { code: -32601, message: `Method not found: ${req.method}` }
          });
        }
      }
    } catch (err) {
      sendMessage({
        jsonrpc: "2.0",
        id,
        error: {
          code: -32603,
          message: err instanceof Error ? err.message : String(err)
        }
      });
    }
  };
  const tryDrainBuffer = () => {
    while (buffer.length > 0) {
      const prefix = buffer.subarray(0, Math.min(32, buffer.length)).toString("ascii");
      if (/^Content-Length:/i.test(prefix)) {
        framingMode = "content-length";
        const headerEnd = buffer.indexOf("\r\n\r\n");
        if (headerEnd < 0) return;
        const headerText = buffer.subarray(0, headerEnd).toString("ascii");
        const match = /Content-Length:\s*(\d+)/i.exec(headerText);
        if (!match) {
          buffer = buffer.subarray(headerEnd + 4);
          continue;
        }
        const contentLength = Number.parseInt(match[1], 10);
        const totalLen = headerEnd + 4 + contentLength;
        if (buffer.length < totalLen) return;
        const body = buffer.subarray(headerEnd + 4, totalLen).toString("utf8");
        buffer = buffer.subarray(totalLen);
        dispatchRawJson(body);
      } else {
        const nl = buffer.indexOf("\n");
        if (nl < 0) return;
        const line = buffer.subarray(0, nl).toString("utf8").trim();
        buffer = buffer.subarray(nl + 1);
        if (!line) continue;
        framingMode = "ndjson";
        dispatchRawJson(line);
      }
    }
  };
  const dispatchRawJson = (raw) => {
    try {
      const parsed = JSON.parse(raw);
      void handleRequest(parsed);
    } catch {
    }
  };
  process.stdin.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    tryDrainBuffer();
  });
  process.stdin.on("end", () => {
    process.exit(0);
  });
  process.stdout.on("error", (err) => {
    if (err.code === "EPIPE") process.exit(0);
  });
}

// src/mcp/server.ts
var PLUGIN_VERSION = "0.1.0";
var APP_URI = "ui://agy-prism-suite/app.html";
var __dirname = dirname(fileURLToPath(import.meta.url));
function parseDataDirArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    const item = argv[i];
    if (item.startsWith("--data-dir=")) {
      return resolveDataDir(item.slice("--data-dir=".length));
    }
    if (item === "--data-dir" && argv[i + 1]) {
      return resolveDataDir(argv[i + 1]);
    }
  }
  return resolveDataDir();
}
function resolveAppHtmlPath() {
  const fromEnv = process.env.AGY_PRISM_APP_HTML?.trim();
  if (fromEnv && existsSync6(fromEnv)) return fromEnv;
  const adjacent = resolve(__dirname, "app.html");
  if (existsSync6(adjacent)) return adjacent;
  return resolve(__dirname, "../../dist/app.html");
}
function formatQuotaSummaryText(quota) {
  if (quota.state === "error" || quota.state === "no_permission") {
    return `Agy Prism \u9762\u677F\u5DF2\u6253\u5F00\uFF08\u672C\u5730\u989D\u5EA6\u6682\u4E0D\u53EF\u7528\uFF1A${quota.errorMessage || quota.state}\uFF09\u3002`;
  }
  const poolText = quota.groups.map((g) => {
    const parts = g.buckets.map((b) => `${b.window} ${b.remainingPercent}%`).join(" / ");
    return `${g.displayName}: ${parts}`;
  }).join("\uFF1B");
  return `Agy Prism \u9762\u677F\u5DF2\u5C31\u7EEA\u3002\u5F53\u524D\u989D\u5EA6\u72B6\u6001\uFF1A${quota.state}${poolText ? `\uFF08${poolText}\uFF09` : ""}\u3002`;
}
function buildComplianceSummary(sqliteReady, quota) {
  return [
    {
      id: "no-asar-patch",
      label: "\u96F6\u5BA2\u6237\u7AEF\u6587\u4EF6\u4FEE\u6539",
      passed: true,
      detail: "\u672A\u4FEE\u6539 Antigravity.app \u6216\u4EFB\u4F55\u4E8C\u8FDB\u5236\uFF0C\u5B8C\u5168\u901A\u8FC7\u5B98\u65B9 plugin.json + MCP Apps \u52A0\u8F7D"
    },
    {
      id: "local-readonly-rpc",
      label: "\u672C\u673A\u53EA\u8BFB\u989D\u5EA6\u94FE\u8DEF",
      passed: quota.source !== "unavailable",
      detail: quota.source !== "unavailable" ? `\u5DF2\u901A\u8FC7\u672C\u673A ${quota.source === "env" ? "\u73AF\u5883\u53D8\u91CF" : "daemon/hub_*.json"}\uFF08${quota.lsVersion}\uFF09\u53EA\u8BFB\u8FDE\u63A5` : "\u5F53\u524D\u672A\u63A2\u6D4B\u5230\u8FD0\u884C\u4E2D\u7684\u672C\u673A Language Server"
    },
    {
      id: "no-oauth-cloud",
      label: "\u96F6\u4E91\u7AEF\u79C1\u5BC6\u9274\u6743\u4E0E\u591A\u53F7\u5207\u53F7",
      passed: true,
      detail: "\u4E0D\u8BFB\u53D6\u7CFB\u7EDF\u51ED\u636E\u5E93\uFF0C\u4E0D\u76F4\u8FDE Google \u5185\u90E8\u4E91\u7AEF\u63A5\u53E3\uFF0C\u4E0D\u4FEE\u6539\u51FA\u7AD9\u63A8\u7406\u8BF7\u6C42"
    },
    {
      id: "readonly-sqlite",
      label: "\u53EA\u8BFB\u672C\u5730\u4F1A\u8BDD\u5206\u6790",
      passed: sqliteReady,
      detail: sqliteReady ? "Node \u539F\u751F node:sqlite (readOnly + query_only=ON) \u5C31\u7EEA" : "\u5F53\u524D Node \u73AF\u5883\u7F3A\u5C11 node:sqlite"
    },
    {
      id: "clean-room-mit",
      label: "\u51C0\u5BA4 MIT \u5B9E\u73B0\u4E0E\u96F6\u81EA\u52A8\u66F4\u65B0",
      passed: true,
      detail: "\u5168\u90E8\u524D\u7AEF\u4E0E\u670D\u52A1\u7AEF\u4EE3\u7801\u51C0\u5BA4\u539F\u521B\uFF0C\u65E0 GPL \u8BB8\u53EF\u4F20\u67D3\uFF0C\u65E0\u540E\u53F0\u9759\u9ED8\u5916\u8054\u66F4\u65B0"
    }
  ];
}
var dataDir = parseDataDirArg(process.argv.slice(2));
var quotaService = new QuotaService(dataDir);
var analyticsService = new SqliteAnalyticsService();
var searchService = new SessionSearchService();
var TOOLS = [
  {
    name: "open_prism_monitor",
    title: "Prism Monitor",
    description: "\u6253\u5F00 Agy Prism \u53F3\u4FA7\u5B9E\u65F6\u76D1\u63A7\u6D6E\u7A97\uFF08\u5149\u5B66\u7269\u7406\u6C34\u74F6\u30015h/7d \u6A21\u578B\u989D\u5EA6\u5012\u8BA1\u65F6\u4E0E\u5F53\u524D\u4F1A\u8BDD\u901F\u5EA6\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        conversationId: { type: "string", description: "\u53EF\u9009\uFF1A\u6307\u5B9A\u67E5\u770B\u7684\u4F1A\u8BDD ID" }
      },
      additionalProperties: false
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      "com.google.antigravity/ui": {
        entrypoints: [{ type: "aux_pane", title: "Prism Monitor" }]
      }
    }
  },
  {
    name: "open_prism_dashboard",
    title: "Prism Suite",
    description: "\u6253\u5F00 Agy Prism Suite \u5168\u5C4F 5 \u9875\u7B7E\u770B\u677F\uFF08\u989D\u5EA6\u9884\u6D4B\u300153 \u5468\u70ED\u529B\u56FE\u3001\u8DE8\u4F1A\u8BDD\u5168\u6587\u641C\u7D22\u7BA1\u7406\u3001\u5408\u89C4\u5BA1\u8BA1\u4E0E\u603B\u5F00\u5173\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        tab: {
          type: "string",
          enum: ["quota", "analytics", "search", "hooks", "settings"],
          description: "\u53EF\u9009\uFF1A\u9ED8\u8BA4\u6253\u5F00\u7684\u9875\u7B7E"
        }
      },
      additionalProperties: false
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      "com.google.antigravity/ui": {
        entrypoints: [{ type: "global", title: "Prism Suite" }]
      }
    }
  },
  {
    name: "app_get_overview",
    title: "Get Overview",
    description: "\u5185\u90E8\u89C6\u56FE\u5DE5\u5177\uFF1A\u5237\u65B0\u989D\u5EA6\u5FEB\u7167\u3001\u5F53\u524D\u6D3B\u8DC3\u4F1A\u8BDD\u6307\u6807\u3001\u8BBE\u7F6E\u4E0E\u5408\u89C4\u81EA\u68C0\u3002",
    inputSchema: {
      type: "object",
      properties: {
        mode: { type: "string", enum: ["monitor", "dashboard"] },
        forceRefresh: { type: "boolean" },
        conversationId: { type: "string" }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_get_quota",
    title: "Get Quota",
    description: "\u5185\u90E8\u89C6\u56FE\u5DE5\u5177\uFF1A\u83B7\u53D6\u672C\u673A 5h/7d \u5171\u4EAB\u989D\u5EA6\u6C60\u4E0E\u6A21\u578B\u4F59\u91CF\u3002",
    inputSchema: {
      type: "object",
      properties: {
        forceRefresh: { type: "boolean" }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_get_analytics",
    title: "Get Usage Analytics",
    description: "\u5185\u90E8\u89C6\u56FE\u5DE5\u5177\uFF1A\u626B\u63CF\u672C\u5730\u53EA\u8BFB SQLite \u8FD4\u56DE 53 \u5468\u70ED\u529B\u56FE\u3001\u6A21\u578B\u5206\u5E03\u4E0E\u53C2\u8003\u8D39\u7528\u3002",
    inputSchema: {
      type: "object",
      properties: {
        maxSessions: { type: "number" }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_search_sessions",
    title: "Search Sessions",
    description: "\u5185\u90E8\u89C6\u56FE\u5DE5\u5177\uFF1A\u5217\u51FA\u5386\u53F2\u4F1A\u8BDD\u6216\u6309\u5173\u952E\u8BCD\u68C0\u7D22\u672C\u5730 transcript.jsonl\u3002",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        includeArchived: { type: "boolean" },
        limit: { type: "number" }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_manage_session",
    title: "Manage Session",
    description: "\u5185\u90E8\u89C6\u56FE\u5DE5\u5177\uFF1A\u901A\u8FC7\u5B98\u65B9 ConversationService \u66F4\u65B0\u4F1A\u8BDD\u6807\u9898\u3001\u7F6E\u9876\u3001\u661F\u6807\u6216\u5F52\u6863\u3002",
    inputSchema: {
      type: "object",
      properties: {
        conversationId: { type: "string" },
        title: { type: "string" },
        pinned: { type: "boolean" },
        starred: { type: "boolean" },
        archived: { type: "boolean" }
      },
      required: ["conversationId"],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_settings",
    title: "Plugin Settings",
    description: "\u5185\u90E8\u89C6\u56FE\u5DE5\u5177\uFF1A\u8BFB\u53D6\u6216\u539F\u5B50\u4FDD\u5B58\u63D2\u4EF6\u914D\u7F6E\uFF08PLUGIN_DATA/settings.json\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["get", "update"] },
        patch: { type: "object" }
      },
      additionalProperties: false
    },
    _meta: { ui: { visibility: ["app"] } }
  }
];
var RESOURCES = [
  {
    uri: APP_URI,
    name: "Agy Prism Suite UI",
    description: "Optical prism interactive monitor and full-screen dashboard for Antigravity.",
    mimeType: "text/html;profile=mcp-app",
    _meta: { ui: { prefersBorder: false } }
  }
];
async function buildOverview(mode, options) {
  const settings = loadSettings(dataDir);
  const quota = await quotaService.getQuota({
    forceRefresh: options?.forceRefresh,
    lowThresholdPercent: settings.quota.lowThresholdPercent
  });
  const activeSession = analyticsService.getActiveSessionMetrics(options?.conversationId);
  return {
    mode,
    activeTab: options?.activeTab,
    pluginVersion: PLUGIN_VERSION,
    dataDir,
    settings,
    quota,
    activeSession,
    complianceChecks: buildComplianceSummary(analyticsService.isSqliteAvailable(), quota)
  };
}
startStdioMcpServer({
  serverInfo: { name: "agy-prism-suite", version: PLUGIN_VERSION },
  listTools: () => TOOLS,
  listResources: () => RESOURCES,
  readResource: async (uri) => {
    if (uri !== APP_URI) {
      throw new Error(`Unknown resource URI: ${uri}`);
    }
    const htmlPath = resolveAppHtmlPath();
    const html = readFileSync5(htmlPath, "utf8");
    return {
      uri: APP_URI,
      mimeType: "text/html;profile=mcp-app",
      text: html,
      _meta: { ui: { prefersBorder: false } }
    };
  },
  callTool: async (name, args) => {
    switch (name) {
      case "open_prism_monitor": {
        const cid = typeof args.conversationId === "string" ? args.conversationId : void 0;
        const overview = await buildOverview("monitor", { conversationId: cid });
        return {
          content: [{ type: "text", text: formatQuotaSummaryText(overview.quota) }],
          structuredContent: overview
        };
      }
      case "open_prism_dashboard": {
        const tab = typeof args.tab === "string" ? args.tab : "quota";
        const overview = await buildOverview("dashboard", { activeTab: tab });
        return {
          content: [{ type: "text", text: formatQuotaSummaryText(overview.quota) }],
          structuredContent: overview
        };
      }
      case "app_get_overview": {
        const mode = args.mode === "dashboard" ? "dashboard" : "monitor";
        const cid = typeof args.conversationId === "string" ? args.conversationId : void 0;
        const overview = await buildOverview(mode, {
          forceRefresh: Boolean(args.forceRefresh),
          conversationId: cid
        });
        return {
          content: [{ type: "text", text: "ok" }],
          structuredContent: overview
        };
      }
      case "app_get_quota": {
        const settings = loadSettings(dataDir);
        const quota = await quotaService.getQuota({
          forceRefresh: Boolean(args.forceRefresh),
          lowThresholdPercent: settings.quota.lowThresholdPercent
        });
        return {
          content: [{ type: "text", text: quota.state }],
          structuredContent: quota
        };
      }
      case "app_get_analytics": {
        const maxSessions = typeof args.maxSessions === "number" ? Math.min(300, Math.max(20, args.maxSessions)) : 160;
        const analytics = analyticsService.getUsageAnalytics(maxSessions);
        return {
          content: [{ type: "text", text: `scanned ${analytics.scannedSessions} sessions` }],
          structuredContent: analytics
        };
      }
      case "app_search_sessions": {
        const query = typeof args.query === "string" ? args.query : "";
        const includeArchived = Boolean(args.includeArchived);
        const limit = typeof args.limit === "number" ? args.limit : 40;
        const result = await searchService.searchSessions(query, { includeArchived, limit });
        return {
          content: [{ type: "text", text: `found ${result.hits.length} hits` }],
          structuredContent: result
        };
      }
      case "app_manage_session": {
        const cid = typeof args.conversationId === "string" ? args.conversationId : "";
        const result = await searchService.updateSessionAnnotations(cid, {
          title: typeof args.title === "string" ? args.title : void 0,
          pinned: typeof args.pinned === "boolean" ? args.pinned : void 0,
          starred: typeof args.starred === "boolean" ? args.starred : void 0,
          archived: typeof args.archived === "boolean" ? args.archived : void 0
        });
        return {
          content: [{ type: "text", text: result.ok ? "updated" : result.error || "failed" }],
          structuredContent: result,
          isError: !result.ok
        };
      }
      case "app_settings": {
        const action = args.action === "update" ? "update" : "get";
        const settings = action === "update" && args.patch && typeof args.patch === "object" ? saveSettings(dataDir, args.patch) : loadSettings(dataDir);
        return {
          content: [{ type: "text", text: "ok" }],
          structuredContent: { settings, dataDir }
        };
      }
      default: {
        return {
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
          isError: true
        };
      }
    }
  }
});
