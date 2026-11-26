#!/usr/bin/env node


// src/mcp/server.ts
import { existsSync as existsSync10, readFileSync as readFileSync9 } from "node:fs";
import { dirname as dirname3, join as join10, resolve as resolve3 } from "node:path";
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
function decodeTimestampMs(raw) {
  if (!raw || raw.length === 0) return null;
  const f = decodeFields(raw);
  const sec = firstNumber(f, 1, 0);
  if (sec <= 1e9) return null;
  const nanos = firstNumber(f, 2, 0);
  return Math.round(sec * 1e3 + nanos / 1e6);
}
function decodeStepIndices(rawList) {
  if (!rawList || rawList.length === 0) return [];
  const out = [];
  for (const item of rawList) {
    if (typeof item === "number" && Number.isInteger(item) && item >= 0) {
      out.push(item);
    } else if (item instanceof Uint8Array) {
      let pos = 0;
      while (pos < item.length) {
        let v = 0;
        let shift = 0;
        while (pos < item.length) {
          const b = item[pos++];
          v |= (b & 127) << shift;
          if ((b & 128) === 0) break;
          shift += 7;
        }
        if (v >= 0) out.push(v);
      }
    }
  }
  return out;
}
function decodeGenerationBlob(raw) {
  const gen = decodeFields(raw);
  const stepIndices = decodeStepIndices(gen.get(2));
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
  const ttftMs = decodeDurationMs(firstBytes(chat, 11));
  const streamingMs = decodeDurationMs(firstBytes(chat, 12));
  const durationMs = ttftMs !== null || streamingMs !== null ? Math.round((ttftMs ?? 0) + (streamingMs ?? 0)) : null;
  return {
    stepIndices,
    timestampMs: null,
    status: "ok",
    modelName: firstString(chat, 21) || firstString(chat, 19) || "Unknown",
    role,
    inputTokens: firstNumber(usage, 2, 0),
    cacheReadTokens: firstNumber(usage, 5, 0),
    outputTokens: firstNumber(usage, 3, 0),
    thinkingTokens: firstNumber(usage, 9, 0),
    responseTokens: firstNumber(usage, 10, 0),
    ttftMs,
    streamingMs,
    durationMs,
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
      const stepTimeMap = /* @__PURE__ */ new Map();
      try {
        const cols = db.prepare("PRAGMA table_info(steps)").all();
        const colNames = new Set(cols.map((c) => String(c.name ?? "")));
        const hasStepType = colNames.has("step_type");
        const hasMetadata = colNames.has("metadata");
        const hasStatus = colNames.has("status");
        const selectCols = [
          "idx",
          hasStepType ? "step_type" : "0 AS step_type",
          hasStatus ? "status" : "0 AS status",
          hasMetadata ? "metadata" : "NULL AS metadata"
        ].join(", ");
        const rows = db.prepare(`SELECT ${selectCols} FROM steps`).all();
        stepCount = rows.length;
        for (const r of rows) {
          if (hasStepType && Number(r.step_type) === 23) compactionCount++;
          const idx = Number(r.idx);
          if (hasMetadata && r.metadata instanceof Uint8Array && r.metadata.length > 0) {
            try {
              const sm = decodeFields(r.metadata);
              const createdMs = decodeTimestampMs(firstBytes(sm, 1));
              const completedMs = decodeTimestampMs(firstBytes(sm, 7));
              stepTimeMap.set(idx, { createdMs, completedMs, status: Number(r.status ?? 0) });
            } catch {
            }
          }
        }
      } catch {
      }
      for (const g of generations) {
        let bestTs = null;
        let bestEnd = null;
        let hasErr = false;
        for (const sIdx of g.stepIndices) {
          const info = stepTimeMap.get(sIdx);
          if (!info) continue;
          if (info.createdMs && (bestTs === null || info.createdMs < bestTs)) {
            bestTs = info.createdMs;
          }
          if (info.completedMs && (bestEnd === null || info.completedMs > bestEnd)) {
            bestEnd = info.completedMs;
          }
          if (info.status === 4 || info.status === 5) hasErr = true;
        }
        if (bestTs !== null) {
          g.timestampMs = bestTs;
          if (g.durationMs === null && bestEnd !== null && bestEnd >= bestTs) {
            g.durationMs = bestEnd - bestTs;
          }
        }
        if (hasErr) g.status = "error";
      }
      const parsed = {
        stamp,
        generations,
        compactionCount,
        stepCount,
        lastTimestampMs: fallbackMtime
      };
      this.dbCache.set(filePath, parsed);
      if (this.dbCache.size > 500) {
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
    const allTurns = [];
    let prevUsed = 0;
    for (let i = 0; i < parsed.generations.length; i++) {
      const g = parsed.generations[i];
      totalInput += g.inputTokens;
      totalCache += g.cacheReadTokens;
      totalOutput += g.outputTokens;
      totalThinking += g.thinkingTokens;
      const turnCost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
      costUsd += turnCost;
      if (g.modelName && g.modelName !== "Unknown") latestModel = g.modelName;
      if (g.role === "planner" && g.modelName) plannerModel = g.modelName;
      if (g.role === "execution" && g.modelName) execModel = g.modelName;
      if (g.context) latestContext = g.context;
      if (g.ttftMs && g.ttftMs > 0) {
        ttftSum += g.ttftMs;
        ttftCount++;
      }
      let turnTps = null;
      if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
        streamTokSum += g.outputTokens;
        streamMsSum += g.streamingMs;
        const tps = g.outputTokens / (g.streamingMs / 1e3);
        turnTps = Number(tps.toFixed(1));
        if (tps > peakTps) peakTps = tps;
      }
      const curUsed = g.context?.usedTokens ?? g.inputTokens + g.cacheReadTokens;
      const turnPrompt = g.inputTokens + g.cacheReadTokens;
      const turnCacheHit = turnPrompt > 0 ? Number((g.cacheReadTokens / turnPrompt * 100).toFixed(2)) : 0;
      allTurns.push({
        idx: i + 1,
        timestampMs: g.timestampMs,
        usedTokens: curUsed,
        deltaTokens: i === 0 ? curUsed : curUsed - prevUsed,
        inputTokens: g.inputTokens,
        cacheReadTokens: g.cacheReadTokens,
        outputTokens: g.outputTokens,
        thinkingTokens: g.thinkingTokens,
        cacheHitRate: turnCacheHit,
        costUsd: Number(turnCost.toFixed(4)),
        tps: turnTps,
        ttftMs: g.ttftMs,
        streamingMs: g.streamingMs,
        durationMs: g.durationMs,
        modelName: g.modelName,
        status: g.status
      });
      prevUsed = curUsed;
    }
    const endFallback = summary?.lastModifiedMs || parsed.lastTimestampMs || Date.now();
    for (let i = 0; i < allTurns.length; i++) {
      if (allTurns[i].timestampMs && allTurns[i].timestampMs > 0) continue;
      const prevTs = i > 0 ? allTurns[i - 1].timestampMs : null;
      let nextTs = null;
      for (let j = i + 1; j < allTurns.length; j++) {
        if (allTurns[j].timestampMs && allTurns[j].timestampMs > 0) {
          nextTs = allTurns[j].timestampMs;
          break;
        }
      }
      if (prevTs && nextTs) {
        allTurns[i].timestampMs = Math.round((prevTs + nextTs) / 2);
      } else if (prevTs) {
        allTurns[i].timestampMs = prevTs + 15e3;
      } else if (nextTs) {
        allTurns[i].timestampMs = Math.max(1, nextTs - 15e3);
      } else {
        allTurns[i].timestampMs = endFallback - (allTurns.length - 1 - i) * 3e4;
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
      recentTurns: allTurns.slice(-18),
      allTurns: allTurns.slice(-300),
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
  getCumulativeTotals(maxSessions = 500) {
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, "desktop"),
      ...this.listDbFiles(this.cliDir, "cli")
    ].sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, maxSessions);
    let totalTokens = 0;
    let scannedSessions = 0;
    let totalCostUsd = 0;
    for (const file of allFiles) {
      const parsed = this.readConversationDb(file.filePath);
      if (!parsed) continue;
      scannedSessions++;
      for (const g of parsed.generations) {
        totalTokens += g.inputTokens + g.cacheReadTokens + g.outputTokens;
        totalCostUsd += estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
      }
    }
    return {
      totalTokens,
      scannedSessions,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3))
    };
  }
  getDetailedUsageBundle(maxSessions = 260, maxRequests = 120) {
    const summaries = this.readSummariesMap();
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, "desktop"),
      ...this.listDbFiles(this.cliDir, "cli")
    ].sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, maxSessions);
    const today = /* @__PURE__ */ new Date();
    today.setHours(0, 0, 0, 0);
    const dayMap = /* @__PURE__ */ new Map();
    const dayKeys = [];
    for (let i = 370; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 864e5);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      dayKeys.push(key);
      dayMap.set(key, { tokens: 0, requests: 0, costUsd: 0 });
    }
    let scannedSessions = 0;
    let totalRequests = 0;
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let totalCostUsd = 0;
    let desktopRequests = 0;
    let desktopTokens = 0;
    let cliRequests = 0;
    let cliTokens = 0;
    const allReqs = [];
    for (const file of allFiles) {
      const parsed = this.readConversationDb(file.filePath);
      if (!parsed) continue;
      scannedSessions++;
      const summary = summaries.get(file.conversationId);
      const fallbackMs = summary?.lastModifiedMs || parsed.lastTimestampMs || file.mtimeMs;
      const convTitle = summary?.title || `${file.conversationId.slice(0, 8)}...`;
      for (let i = 0; i < parsed.generations.length; i++) {
        const g = parsed.generations[i];
        const reqTokens = g.inputTokens + g.cacheReadTokens + g.outputTokens;
        if (reqTokens <= 0) continue;
        totalRequests++;
        totalInput += g.inputTokens;
        totalCache += g.cacheReadTokens;
        totalOutput += g.outputTokens;
        totalThinking += g.thinkingTokens;
        const cost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
        totalCostUsd += cost;
        if (file.source === "desktop") {
          desktopRequests++;
          desktopTokens += reqTokens;
        } else {
          cliRequests++;
          cliTokens += reqTokens;
        }
        const tsMs = g.timestampMs ?? Math.max(0, fallbackMs - (parsed.generations.length - 1 - i) * 15e3);
        const d = new Date(tsMs);
        const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const bucket = dayMap.get(dateKey);
        if (bucket) {
          bucket.tokens += reqTokens;
          bucket.requests += 1;
          bucket.costUsd += cost;
        }
        const promptSum = g.inputTokens + g.cacheReadTokens;
        const cacheHitRate = promptSum > 0 ? Number((g.cacheReadTokens / promptSum * 100).toFixed(2)) : 0;
        const tps = g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20 ? Number((g.outputTokens / (g.streamingMs / 1e3)).toFixed(1)) : null;
        allReqs.push({
          timestampMs: tsMs,
          conversationId: file.conversationId,
          conversationTitle: convTitle,
          source: file.source,
          modelName: g.modelName || "Unknown",
          inputTokens: g.inputTokens,
          cacheReadTokens: g.cacheReadTokens,
          totalInputTokens: promptSum,
          outputTokens: g.outputTokens,
          thinkingTokens: g.thinkingTokens,
          cacheHitRate,
          costUsd: Number(cost.toFixed(4)),
          ttftMs: g.ttftMs,
          streamingMs: g.streamingMs,
          durationMs: g.durationMs,
          tps,
          status: g.status
        });
      }
    }
    const nonZeroTokens = dayKeys.map((k) => dayMap.get(k)?.tokens ?? 0).filter((n) => n > 0).sort((a, b) => a - b);
    const p25 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.25)] ?? 1;
    const p50 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.5)] ?? 1;
    const p80 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.8)] ?? 1;
    const heatmap = dayKeys.map((date) => {
      const b = dayMap.get(date) ?? { tokens: 0, requests: 0, costUsd: 0 };
      let level = 0;
      if (b.tokens > 0) {
        if (b.tokens >= p80) level = 4;
        else if (b.tokens >= p50) level = 3;
        else if (b.tokens >= p25) level = 2;
        else level = 1;
      }
      return {
        date,
        tokens: b.tokens,
        requests: b.requests,
        costUsd: Number(b.costUsd.toFixed(4)),
        level
      };
    });
    allReqs.sort((a, b) => b.timestampMs - a.timestampMs);
    const totalPrompt = totalInput + totalCache;
    return {
      generatedAtMs: Date.now(),
      scannedSessions,
      totalRequests,
      totalTokens: totalInput + totalCache + totalOutput,
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      overallCacheHitRate: totalPrompt > 0 ? Number((totalCache / totalPrompt * 100).toFixed(2)) : 0,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3)),
      desktopRequests,
      desktopTokens,
      cliRequests,
      cliTokens,
      heatmap,
      recentRequests: allReqs.slice(0, maxRequests)
    };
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

// src/core/auto-title-service.ts
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync as existsSync7, mkdirSync as mkdirSync4, mkdtempSync, readFileSync as readFileSync6, renameSync as renameSync4, rmSync, writeFileSync as writeFileSync3 } from "node:fs";
import { homedir as homedir5, tmpdir } from "node:os";
import { join as join7 } from "node:path";

// src/shared/audit.ts
import { appendFileSync, existsSync as existsSync5, mkdirSync as mkdirSync2, readFileSync as readFileSync4, renameSync as renameSync2, statSync as statSync3 } from "node:fs";
import { join as join5 } from "node:path";
var MAX_AUDIT_BYTES = 256 * 1024;
function appendHookAudit(dataDir2, entry) {
  try {
    mkdirSync2(dataDir2, { recursive: true });
    const filePath = join5(dataDir2, "hooks-audit.jsonl");
    if (existsSync5(filePath) && statSync3(filePath).size >= MAX_AUDIT_BYTES) {
      renameSync2(filePath, join5(dataDir2, "hooks-audit.previous.jsonl"));
    }
    appendFileSync(filePath, `${JSON.stringify(entry)}
`, { encoding: "utf8", mode: 384 });
  } catch {
  }
}
function readRecentHookAudits(dataDir2, limit = 30) {
  const filePath = join5(dataDir2, "hooks-audit.jsonl");
  if (!existsSync5(filePath)) return [];
  try {
    const lines = readFileSync4(filePath, "utf8").split("\n").filter((l) => l.trim().length > 0);
    const tail = lines.slice(-limit).reverse();
    const out = [];
    for (const line of tail) {
      try {
        out.push(JSON.parse(line));
      } catch {
      }
    }
    return out;
  } catch {
    return [];
  }
}

// src/shared/settings.ts
import { existsSync as existsSync6, mkdirSync as mkdirSync3, readFileSync as readFileSync5, renameSync as renameSync3, writeFileSync as writeFileSync2 } from "node:fs";
import { homedir as homedir4 } from "node:os";
import { join as join6 } from "node:path";
var DEFAULT_AGY_FAST_REPO = "https://github.com/INK-Q/agy-fast.git";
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
  fastSuite: {
    enabled: true,
    sessionSnapshot: true,
    toolLoading: "eager",
    editsFormat: "auto",
    upstreamRepo: DEFAULT_AGY_FAST_REPO,
    upstreamChannel: "release",
    tools: {
      batchSearch: true,
      applyEdits: true,
      quickOutline: true,
      readSlices: true,
      runChecks: true
    }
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
  return join6(homedir4(), ".gemini", "antigravity", "plugin_data", "agy-prism-suite");
}
function clampInt(val, fallback, min, max) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}
function normalizeTheme(val) {
  if (val === "obsidian" || val === "crystal" || val === "host") return val;
  return DEFAULT_SETTINGS.appearance.theme;
}
function normalizeToolLoading(val) {
  return val === "lazy" ? "lazy" : "eager";
}
function normalizeEditsFormat(val) {
  if (val === "array" || val === "string" || val === "auto") return val;
  return "auto";
}
function normalizeChannel(val) {
  return val === "main" ? "main" : "release";
}
function normalizeRepoUrl(val) {
  if (typeof val === "string" && /^(https?:\/\/|git@|file:\/\/)/.test(val.trim())) {
    return val.trim();
  }
  return DEFAULT_AGY_FAST_REPO;
}
function mergeSettings(raw) {
  const obj = raw && typeof raw === "object" ? raw : {};
  const app = obj.appearance && typeof obj.appearance === "object" ? obj.appearance : {};
  const mod = obj.modules && typeof obj.modules === "object" ? obj.modules : {};
  const fsRaw = obj.fastSuite && typeof obj.fastSuite === "object" ? obj.fastSuite : {};
  const fsToolsRaw = fsRaw.tools && typeof fsRaw.tools === "object" ? fsRaw.tools : {};
  const q = obj.quota && typeof obj.quota === "object" ? obj.quota : {};
  const l2 = obj.layer2Cdp && typeof obj.layer2Cdp === "object" ? obj.layer2Cdp : {};
  const hasModFast = typeof mod.fastTools === "boolean";
  const hasSuiteEnabled = typeof fsRaw.enabled === "boolean";
  const fastEnabled = hasSuiteEnabled ? fsRaw.enabled : hasModFast ? mod.fastTools : DEFAULT_SETTINGS.modules.fastTools;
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
      fastTools: fastEnabled,
      sessionSearch: typeof mod.sessionSearch === "boolean" ? mod.sessionSearch : DEFAULT_SETTINGS.modules.sessionSearch,
      compactRehydrate: typeof mod.compactRehydrate === "boolean" ? mod.compactRehydrate : DEFAULT_SETTINGS.modules.compactRehydrate
    },
    fastSuite: {
      enabled: fastEnabled,
      sessionSnapshot: typeof fsRaw.sessionSnapshot === "boolean" ? fsRaw.sessionSnapshot : DEFAULT_SETTINGS.fastSuite.sessionSnapshot,
      toolLoading: normalizeToolLoading(fsRaw.toolLoading),
      editsFormat: normalizeEditsFormat(fsRaw.editsFormat),
      upstreamRepo: normalizeRepoUrl(fsRaw.upstreamRepo),
      upstreamChannel: normalizeChannel(fsRaw.upstreamChannel),
      tools: {
        batchSearch: typeof fsToolsRaw.batchSearch === "boolean" ? fsToolsRaw.batchSearch : DEFAULT_SETTINGS.fastSuite.tools.batchSearch,
        applyEdits: typeof fsToolsRaw.applyEdits === "boolean" ? fsToolsRaw.applyEdits : DEFAULT_SETTINGS.fastSuite.tools.applyEdits,
        quickOutline: typeof fsToolsRaw.quickOutline === "boolean" ? fsToolsRaw.quickOutline : DEFAULT_SETTINGS.fastSuite.tools.quickOutline,
        readSlices: typeof fsToolsRaw.readSlices === "boolean" ? fsToolsRaw.readSlices : DEFAULT_SETTINGS.fastSuite.tools.readSlices,
        runChecks: typeof fsToolsRaw.runChecks === "boolean" ? fsToolsRaw.runChecks : DEFAULT_SETTINGS.fastSuite.tools.runChecks
      }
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
  const filePath = join6(dataDir2, "settings.json");
  try {
    if (!existsSync6(filePath)) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(readFileSync5(filePath, "utf8"));
    return mergeSettings(parsed);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}
function saveSettings(dataDir2, patch) {
  mkdirSync3(dataDir2, { recursive: true });
  const current = loadSettings(dataDir2);
  const patchObj = patch;
  const patchMod = patchObj.modules && typeof patchObj.modules === "object" ? patchObj.modules : {};
  const patchFast = patchObj.fastSuite && typeof patchObj.fastSuite === "object" ? patchObj.fastSuite : {};
  const patchFastTools = patchFast.tools && typeof patchFast.tools === "object" ? patchFast.tools : {};
  let resolvedFastEnabled = current.fastSuite.enabled;
  if (typeof patchFast.enabled === "boolean") {
    resolvedFastEnabled = patchFast.enabled;
  } else if (typeof patchMod.fastTools === "boolean") {
    resolvedFastEnabled = patchMod.fastTools;
  }
  const next = mergeSettings({
    appearance: {
      ...current.appearance,
      ...patchObj.appearance && typeof patchObj.appearance === "object" ? patchObj.appearance : {}
    },
    modules: {
      ...current.modules,
      ...patchMod,
      fastTools: resolvedFastEnabled
    },
    fastSuite: {
      ...current.fastSuite,
      ...patchFast,
      enabled: resolvedFastEnabled,
      tools: {
        ...current.fastSuite.tools,
        ...patchFastTools
      }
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
  const filePath = join6(dataDir2, "settings.json");
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync2(tmpPath, `${JSON.stringify(next, null, 2)}
`, { encoding: "utf8", mode: 384 });
  renameSync3(tmpPath, filePath);
  return next;
}

// src/core/auto-title-service.ts
var ALLOWED_EMOJIS = ["\u{1F3AC}", "\u{1F9E9}", "\u{1F50E}", "\u{1F4DD}", "\u{1F4C5}", "\u{1F3A8}", "\u2699\uFE0F", "\u{1F4AC}"];
var GREETING_REGEX = /^(hi|hello|hey|你好|您好|在吗|测试|test|ok|好的|收到|谢谢|thanks|👍|嗯)$/i;
var SENSITIVE_TITLE_REGEX = /(https?:\/\/|\/Users\/|\/home\/|C:\\|sk-[a-zA-Z0-9]|ghp_|AKIA|@[^\s]+\.)/i;
var TITLE_JSON_SCHEMA = JSON.stringify({
  type: "object",
  properties: {
    title: { type: "string" },
    action: { type: "string", enum: ["set", "keep"] }
  },
  required: ["title", "action"]
});
function threadStatePath(dataDir2, cid) {
  return join7(dataDir2, "title-threads", `${cid}.json`);
}
function loadThreadState(dataDir2, cid) {
  const p = threadStatePath(dataDir2, cid);
  try {
    if (!existsSync7(p)) return null;
    return JSON.parse(readFileSync6(p, "utf8"));
  } catch {
    return null;
  }
}
function saveThreadState(dataDir2, state) {
  const dir = join7(dataDir2, "title-threads");
  mkdirSync4(dir, { recursive: true });
  const p = threadStatePath(dataDir2, state.conversationId);
  const tmp = `${p}.${process.pid}.tmp`;
  writeFileSync3(tmp, `${JSON.stringify(state, null, 2)}
`, { encoding: "utf8", mode: 384 });
  renameSync4(tmp, p);
}
function stripTags(text) {
  return text.replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, "").replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/g, "").replace(/<\/?USER_REQUEST>/g, "").replace(/\s+/g, " ").trim();
}
function extractTurns(transcriptPath) {
  if (!existsSync7(transcriptPath)) return [];
  const turns = [];
  try {
    const lines = readFileSync6(transcriptPath, "utf8").split("\n");
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const rec = JSON.parse(line);
        const type = String(rec.type ?? "");
        if (type.includes("USER_INPUT")) {
          const t = stripTags(String(rec.content ?? rec.text ?? ""));
          if (t) turns.push({ role: "user", text: t });
        } else if (type.includes("PLANNER_RESPONSE") && !rec.tool_calls) {
          const t = stripTags(String(rec.content ?? rec.text ?? ""));
          if (t) turns.push({ role: "assistant", text: t });
        }
      } catch {
      }
    }
  } catch {
    return [];
  }
  return turns;
}
function validateTitleCandidate(raw) {
  const title = raw.trim().replace(/\s+/g, " ");
  if (title.length < 4 || title.length > 48) return null;
  if (SENSITIVE_TITLE_REGEX.test(title)) return null;
  const startsWithAllowed = ALLOWED_EMOJIS.some((e) => title.startsWith(`${e} `));
  if (!startsWithAllowed) return null;
  const pipeMatches = title.match(/｜/g) ?? [];
  if (pipeMatches.length !== 1) return null;
  const [, right] = title.split("\uFF5C");
  if (!right || right.trim().length < 2) return null;
  return title;
}
function findAgyBinary() {
  for (const cand of ["/opt/homebrew/bin/agy", "/usr/local/bin/agy", "agy"]) {
    try {
      execFileSync(cand, ["--version"], { timeout: 2500, stdio: "ignore" });
      return cand;
    } catch {
    }
  }
  return null;
}
function invokeAgyNamingModel(promptText) {
  const agyBin = findAgyBinary();
  if (!agyBin) return null;
  const childEnv = { ...process.env, PRISM_TITLE_WORKER: "1" };
  for (const key of [
    "ANTIGRAVITY_CONVERSATION_ID",
    "ANTIGRAVITY_TRAJECTORY_ID",
    "ANTIGRAVITY_PROJECT_ID",
    "ANTIGRAVITY_APP_DATA_DIR",
    "ANTIGRAVITY_LS_ADDRESS",
    "ANTIGRAVITY_CSRF_TOKEN"
  ]) {
    delete childEnv[key];
  }
  const scratchCwd = mkdtempSync(join7(tmpdir(), "agy-prism-title-"));
  try {
    const stdout = execFileSync(
      agyBin,
      [
        "-p",
        "--input-format",
        "text",
        "--output-format",
        "json",
        "--json-schema",
        TITLE_JSON_SCHEMA,
        "--model",
        "flash",
        "--effort",
        "low",
        "--disable-slash-commands",
        "--sandbox",
        "--print-timeout",
        "35s"
      ],
      {
        cwd: scratchCwd,
        input: promptText,
        encoding: "utf8",
        timeout: 42e3,
        env: childEnv,
        stdio: ["pipe", "pipe", "ignore"]
      }
    );
    const envelope = JSON.parse(stdout);
    const body = String(envelope.response ?? envelope.result ?? stdout).trim();
    const jsonMatch = body.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]);
    if (typeof parsed.title !== "string") return null;
    return {
      title: parsed.title,
      action: parsed.action === "keep" ? "keep" : "set"
    };
  } catch {
    return null;
  } finally {
    rmSync(scratchCwd, { recursive: true, force: true });
  }
}
async function runAutoTitleWorker(options) {
  const { dataDir: dataDir2, conversationId, previewOnly = false, delayMs = 0 } = options;
  const settings = loadSettings(dataDir2);
  if (!previewOnly && !settings.modules.autoTitle) {
    return { ok: true, status: "disabled" };
  }
  if (delayMs > 0) {
    await new Promise((r) => setTimeout(r, delayMs));
  }
  const convRes = await callConversationServiceRpc("GetConversation", { conversationId });
  if (!convRes.ok || !convRes.data?.conversation) {
    return { ok: false, status: "rpc_unavailable", error: convRes.error };
  }
  const conv = convRes.data.conversation;
  if (conv.metadata?.parentConversationId || conv.annotations?.archived) {
    return { ok: true, status: "skipped_meta" };
  }
  const currentTitle = (conv.annotations?.title || conv.state?.summary || "").trim();
  const prevState = loadThreadState(dataDir2, conversationId);
  if (!previewOnly && prevState) {
    if (prevState.locked) {
      return { ok: true, status: "locked", title: currentTitle };
    }
    if (prevState.lastSeenTitle && currentTitle && currentTitle !== prevState.lastSeenTitle && currentTitle !== prevState.pendingTitle) {
      saveThreadState(dataDir2, { ...prevState, locked: true, lastSeenTitle: currentTitle, updatedAtMs: Date.now() });
      appendHookAudit(dataDir2, {
        tsMs: Date.now(),
        hook: "auto-title",
        conversationId,
        status: "locked",
        summary: `\u68C0\u6D4B\u5230\u624B\u52A8\u6807\u9898\u300C${currentTitle}\u300D\uFF0C\u5DF2\u81EA\u52A8\u9501\u5B9A\u4FDD\u62A4`
      });
      return { ok: true, status: "auto_locked", title: currentTitle };
    }
  }
  const resolvedTranscript = options.transcriptPath || join7(homedir5(), ".gemini", "antigravity", "brain", conversationId, ".system_generated", "logs", "transcript.jsonl");
  const turns = extractTurns(resolvedTranscript);
  const userTurns = turns.filter((t) => t.role === "user");
  if (userTurns.length === 0) return { ok: true, status: "empty_turns" };
  if (!previewOnly && userTurns.length === 1 && GREETING_REGEX.test(userTurns[0].text)) {
    return { ok: true, status: "greeting_skipped" };
  }
  const digestInput = [
    userTurns[0].text.slice(0, 600),
    ...turns.slice(-6).map((t) => `${t.role}:${t.text.slice(0, 400)}`)
  ].join("\n");
  const fingerprint = createHash("sha256").update(digestInput).digest("hex").slice(0, 16);
  if (!previewOnly && prevState && (prevState.lastFingerprint === fingerprint || prevState.lastUserTurns === userTurns.length)) {
    return { ok: true, status: "unchanged" };
  }
  const siblingTitles = [];
  const listRes = await callConversationServiceRpc("ListConversations", {
    pageSize: 50,
    ...conv.metadata?.projectId ? { projectId: conv.metadata.projectId } : {}
  });
  for (const item of listRes.data?.conversations ?? []) {
    if (item.id && item.id !== conversationId) {
      const t = (item.annotations?.title || item.state?.summary || "").trim();
      if (t) siblingTitles.push(t);
    }
  }
  const prompt = [
    "\u4F60\u662F Antigravity \u684C\u9762\u7AEF\u4F1A\u8BDD\u6807\u9898\u52A9\u624B\u3002\u8BF7\u6839\u636E\u5BF9\u8BDD\u5185\u5BB9\u751F\u6210\u4E25\u683C\u7B26\u5408\u4EE5\u4E0B\u683C\u5F0F\u7684\u7B80\u6D01\u6807\u9898\uFF1A",
    "\u683C\u5F0F\uFF1A<emoji> <\u5BF9\u8C61>\uFF5C<\u76EE\u6807>",
    `\u89C4\u5219\uFF1A1) emoji \u5FC5\u987B\u4ECE [${ALLOWED_EMOJIS.join(" ")}] \u4E2D\u4EFB\u9009\u5176\u4E00\uFF0C\u540E\u8DDF 1 \u4E2A\u7A7A\u683C\uFF1B2) \u5FC5\u987B\u542B\u4E14\u4EC5\u542B 1 \u4E2A\u5168\u89D2\u7AD6\u7EBF\u300C\uFF5C\u300D\uFF1B3) \u603B\u957F\u5EA6 8~36 \u5B57\u7B26\uFF0C\u8DDF\u968F\u7528\u6237\u8BED\u8A00\uFF1B4) \u7981\u6B62\u5305\u542B\u8DEF\u5F84\u3001URL\u3001\u5BC6\u94A5\u6216\u90AE\u7BB1\uFF1B5) \u907F\u514D\u4E0E\u540C\u9879\u76EE\u5DF2\u6709\u6807\u9898\u91CD\u590D\u3002`,
    `\u5F53\u524D\u6807\u9898\uFF1A${currentTitle || "(\u7A7A)"}`,
    siblingTitles.length > 0 ? `\u540C\u9879\u76EE\u5DF2\u6709\u6807\u9898\uFF08\u907F\u91CD\uFF09\uFF1A${siblingTitles.slice(0, 12).join(" ; ")}` : "",
    `\u9996\u8F6E\u76EE\u6807\uFF1A${userTurns[0].text.slice(0, 600)}`,
    `\u6700\u8FD1\u5BF9\u8BDD\uFF1A
${turns.slice(-5).map((t) => `${t.role}: ${t.text.slice(0, 400)}`).join("\n")}`,
    '\u53EA\u8FD4\u56DE JSON\uFF1A{"action":"set","title":"<emoji> <\u5BF9\u8C61>\uFF5C<\u76EE\u6807>"}'
  ].filter(Boolean).join("\n");
  const generated = invokeAgyNamingModel(prompt);
  if (!generated) {
    appendHookAudit(dataDir2, {
      tsMs: Date.now(),
      hook: "auto-title",
      conversationId,
      status: "error",
      summary: "\u8C03\u7528\u672C\u673A agy CLI \u751F\u6210\u6807\u9898\u5931\u8D25\u6216\u8D85\u65F6"
    });
    return { ok: false, status: "model_failed", error: "agy CLI \u8C03\u7528\u5931\u8D25" };
  }
  const validTitle = validateTitleCandidate(generated.title);
  if (!validTitle) {
    appendHookAudit(dataDir2, {
      tsMs: Date.now(),
      hook: "auto-title",
      conversationId,
      status: "skipped",
      summary: `\u5019\u9009\u6807\u9898\u672A\u901A\u8FC7\u683C\u5F0F\u6821\u9A8C\uFF1A${generated.title.slice(0, 40)}`
    });
    return { ok: false, status: "invalid_candidate", title: generated.title };
  }
  if (previewOnly) return { ok: true, status: "preview", title: validTitle };
  saveThreadState(dataDir2, {
    conversationId,
    locked: false,
    lastSeenTitle: currentTitle,
    pendingTitle: validTitle,
    lastFingerprint: fingerprint,
    lastUserTurns: userTurns.length,
    updatedAtMs: Date.now()
  });
  const upd = await callConversationServiceRpc("UpdateConversation", {
    conversationId,
    annotations: { title: validTitle }
  });
  if (!upd.ok) {
    appendHookAudit(dataDir2, {
      tsMs: Date.now(),
      hook: "auto-title",
      conversationId,
      status: "error",
      summary: `\u5B98\u65B9 UpdateConversation \u5199\u56DE\u5931\u8D25\uFF1A${upd.error || upd.status}`
    });
    return { ok: false, status: "update_failed", error: upd.error };
  }
  saveThreadState(dataDir2, {
    conversationId,
    locked: false,
    lastSeenTitle: validTitle,
    lastFingerprint: fingerprint,
    lastUserTurns: userTurns.length,
    updatedAtMs: Date.now()
  });
  appendHookAudit(dataDir2, {
    tsMs: Date.now(),
    hook: "auto-title",
    conversationId,
    status: "applied",
    summary: `\u5DF2\u81EA\u52A8\u66F4\u65B0\u6807\u9898\uFF1A${validTitle}`
  });
  return { ok: true, status: "applied", title: validTitle };
}

// src/core/agy-fast-sync.ts
import { createHash as createHash2 } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync as existsSync8,
  mkdirSync as mkdirSync5,
  mkdtempSync as mkdtempSync2,
  readFileSync as readFileSync7,
  renameSync as renameSync5,
  rmSync as rmSync2,
  writeFileSync as writeFileSync4
} from "node:fs";
import { tmpdir as tmpdir2 } from "node:os";
import { dirname, join as join8, resolve } from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);
var AGY_FAST_REQUIRED_FILES = [
  "LICENSE",
  "dist/mcp-server.mjs",
  "dist/session-start.mjs",
  "dist/benchmark.mjs",
  "rules/AGENTS.md"
];
var AGY_FAST_CORE_TOOL_NAMES = [
  "batch_search",
  "apply_edits",
  "quick_outline",
  "read_slices",
  "run_checks"
];
var RULES_BEGIN_MARKER = "<!-- BEGIN:AGY-FAST-UPSTREAM -->";
var RULES_END_MARKER = "<!-- END:AGY-FAST-UPSTREAM -->";
function resolveVendorDir(pluginRoot2) {
  return resolve(pluginRoot2, "vendor", "agy-fast");
}
function sha256File(filePath) {
  return createHash2("sha256").update(readFileSync7(filePath)).digest("hex");
}
function parseSemverTuple(tag) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(tag.trim());
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}
function compareSemver(a, b) {
  const pa = parseSemverTuple(a);
  const pb = parseSemverTuple(b);
  if (!pa || !pb) return a.localeCompare(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}
function atomicWriteText(targetPath, content) {
  mkdirSync5(dirname(targetPath), { recursive: true });
  const tmp = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync4(tmp, content, "utf8");
  renameSync5(tmp, targetPath);
}
function readAgyFastUpstreamState(pluginRoot2) {
  const vendorDir = resolveVendorDir(pluginRoot2);
  const metaPath = join8(vendorDir, "upstream.json");
  const missingFiles = AGY_FAST_REQUIRED_FILES.filter((rel) => !existsSync8(join8(vendorDir, rel)));
  let meta = {};
  if (existsSync8(metaPath)) {
    try {
      meta = JSON.parse(readFileSync7(metaPath, "utf8"));
    } catch {
      meta = {};
    }
  }
  return {
    installed: existsSync8(metaPath) && missingFiles.length === 0,
    repoUrl: typeof meta.repoUrl === "string" && meta.repoUrl ? meta.repoUrl : DEFAULT_AGY_FAST_REPO,
    channel: meta.channel === "main" ? "main" : "release",
    version: typeof meta.version === "string" && meta.version ? meta.version : "\u672A\u540C\u6B65",
    commit: typeof meta.commit === "string" ? meta.commit : "",
    syncedAtMs: typeof meta.syncedAtMs === "number" ? meta.syncedAtMs : null,
    filesReady: missingFiles.length === 0,
    missingFiles
  };
}
async function resolveRemoteTarget(repoUrl, channel, explicitRef) {
  const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" };
  const { stdout } = await execFileAsync("git", ["ls-remote", "--tags", "--heads", repoUrl], {
    timeout: 2e4,
    maxBuffer: 2e6,
    env: gitEnv
  });
  const heads = /* @__PURE__ */ new Map();
  const tags = /* @__PURE__ */ new Map();
  const peeledTags = /* @__PURE__ */ new Map();
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const [hash, refName] = line.split(/\s+/);
    if (!hash || !refName) continue;
    if (refName.startsWith("refs/heads/")) {
      heads.set(refName.slice("refs/heads/".length), hash);
    } else if (refName.startsWith("refs/tags/")) {
      const rawTag = refName.slice("refs/tags/".length);
      if (rawTag.endsWith("^{}")) {
        peeledTags.set(rawTag.slice(0, -3), hash);
      } else {
        tags.set(rawTag, hash);
      }
    }
  }
  if (explicitRef && explicitRef.trim()) {
    const wanted = explicitRef.trim();
    const tagHash = peeledTags.get(wanted) || tags.get(wanted);
    if (tagHash) {
      return { ref: wanted, version: wanted, commit: tagHash };
    }
    const headHash = heads.get(wanted);
    if (headHash) {
      return { ref: wanted, version: `${wanted}@${headHash.slice(0, 7)}`, commit: headHash };
    }
    throw new Error(`\u8FDC\u7AEF\u4ED3\u5E93\u672A\u627E\u5230\u6307\u5B9A ref\uFF1A${wanted}`);
  }
  if (channel === "main") {
    const mainHash = heads.get("main") || heads.get("master");
    const branch = heads.has("main") ? "main" : "master";
    if (!mainHash) throw new Error("\u8FDC\u7AEF\u4ED3\u5E93\u672A\u627E\u5230 main/master \u5206\u652F");
    return { ref: branch, version: `${branch}@${mainHash.slice(0, 7)}`, commit: mainHash };
  }
  const semverTags = Array.from(tags.keys()).filter((t) => parseSemverTuple(t) !== null);
  semverTags.sort((a, b) => compareSemver(a, b));
  const latestTag = semverTags[semverTags.length - 1];
  if (!latestTag) {
    const fallbackHash = heads.get("main") || "";
    if (!fallbackHash) throw new Error("\u8FDC\u7AEF\u4ED3\u5E93\u672A\u627E\u5230 semver \u53D1\u5E03\u6807\u7B7E\u6216 main \u5206\u652F");
    return { ref: "main", version: `main@${fallbackHash.slice(0, 7)}`, commit: fallbackHash };
  }
  return {
    ref: latestTag,
    version: latestTag,
    commit: peeledTags.get(latestTag) || tags.get(latestTag) || ""
  };
}
async function checkAgyFastUpstreamUpdate(pluginRoot2, options) {
  const cur = readAgyFastUpstreamState(pluginRoot2);
  const repoUrl = options?.repoUrl?.trim() || cur.repoUrl || DEFAULT_AGY_FAST_REPO;
  const channel = options?.channel || cur.channel || "release";
  const checkedAtMs = Date.now();
  try {
    const remote = await resolveRemoteTarget(repoUrl, channel, options?.ref);
    const hasUpdate = !cur.installed || (cur.commit && remote.commit ? cur.commit !== remote.commit : cur.version !== remote.version);
    return {
      ok: true,
      repoUrl,
      channel,
      currentVersion: cur.version,
      currentCommit: cur.commit,
      latestVersion: remote.version,
      latestCommit: remote.commit,
      hasUpdate,
      checkedAtMs
    };
  } catch (err) {
    return {
      ok: false,
      repoUrl,
      channel,
      currentVersion: cur.version,
      currentCommit: cur.commit,
      latestVersion: cur.version,
      latestCommit: cur.commit,
      hasUpdate: false,
      checkedAtMs,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}
async function smokeTestUpstreamMcp(mcpServerPath) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn("node", [mcpServerPath], {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, AGY_FAST_AUTO_UPDATE: "off" }
    });
    let stdoutBuf = "";
    let stderrBuf = "";
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill("SIGTERM");
      rejectPromise(new Error(`\u4E0A\u6E38 MCP \u5192\u70DF\u6821\u9A8C\u8D85\u65F6 (stderr=${stderrBuf.slice(0, 200)})`));
    }, 1e4);
    const finish = (err, tools) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        child.stdin.end();
        child.kill("SIGTERM");
      } catch {
      }
      if (err) rejectPromise(err);
      else resolvePromise(tools || []);
    };
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (d) => {
      stderrBuf += d;
    });
    child.on("error", (err) => finish(err));
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdoutBuf += chunk;
      let nl = stdoutBuf.indexOf("\n");
      while (nl >= 0) {
        const line = stdoutBuf.slice(0, nl).trim();
        stdoutBuf = stdoutBuf.slice(nl + 1);
        if (line) {
          try {
            const msg = JSON.parse(line);
            if (msg.id === 1) {
              child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}
`);
              child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })}
`);
            } else if (msg.id === 2) {
              if (msg.error) {
                finish(new Error(`tools/list \u8FD4\u56DE\u9519\u8BEF\uFF1A${msg.error.message || "unknown"}`));
                return;
              }
              const names = (msg.result?.tools || []).map((t) => String(t.name || "")).filter(Boolean);
              for (const reqTool of AGY_FAST_CORE_TOOL_NAMES) {
                if (!names.includes(reqTool)) {
                  finish(new Error(`\u4E0A\u6E38 MCP \u7F3A\u5C11\u6838\u5FC3\u5DE5\u5177\uFF1A${reqTool}`));
                  return;
                }
              }
              finish(null, names);
              return;
            }
          } catch {
          }
        }
        nl = stdoutBuf.indexOf("\n");
      }
    });
    child.stdin.write(
      `${JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "agy-prism-sync-smoke", version: "1.0.0" }
        }
      })}
`
    );
  });
}
function renderSyncedRulesMarkdown(upstreamRulesRaw, version) {
  const adapted = upstreamRulesRaw.replace(/mcp_agy-fast_fast_/g, "mcp_agy-prism-suite_fast_").replace(/agy-fast_fast/g, "agy-prism-suite_fast").replace(/mcp\/agy-fast_fast\//g, "mcp/agy-prism-suite_fast/").replace(/dist\/mcp-server\.mjs/g, "dist/agy-fast-bridge.mjs").replace(/^#\s+agy-fast\s+/m, "## 2. agy-fast \u6279\u91CF\u63D0\u901F\u4E0E\u5EF6\u8FDF\u536B\u751F\u89C4\u5219\uFF08\u5DF2\u96C6\u6210 ").replace(/^## 2\. agy-fast 批量提速与延迟卫生规则（已集成 ([^\n]+)/m, "## 2. agy-fast \u6279\u91CF\u63D0\u901F\u4E0E\u5EF6\u8FDF\u536B\u751F\u89C4\u5219\uFF08\u6258\u7BA1\u4E0A\u6E38 `INK-Q/agy-fast` " + version + "\uFF09").trim();
  return [
    RULES_BEGIN_MARKER,
    `<!-- \u81EA\u52A8\u540C\u6B65\u81EA INK-Q/agy-fast (${version})\uFF0C\u8BF7\u52FF\u624B\u52A8\u4FEE\u6539\u6B64\u6807\u8BB0\u5757\u5185\u90E8\uFF1B\u6267\u884C npm run sync:agy-fast \u65F6\u81EA\u52A8\u5237\u65B0 -->`,
    "\u5F53\u7528\u6237\u5728 Agy Prism Suite \u4E2D\u542F\u7528 `fastSuite` \u5F00\u5173\u65F6\uFF0C\u4E25\u683C\u9075\u5FAA\u4EE5\u4E0B\u8DEF\u7531\u4E0E\u5EF6\u8FDF\u536B\u751F\u89C4\u5219\uFF08\u5355\u9879\u5173\u95ED\u65F6\u8DF3\u8FC7\u5BF9\u5E94\u5DE5\u5177\uFF09\uFF1A",
    "",
    adapted,
    RULES_END_MARKER
  ].join("\n");
}
function updatePluginRulesFromVendor(pluginRoot2, version) {
  const vendorRulesPath = join8(resolveVendorDir(pluginRoot2), "rules", "AGENTS.md");
  const mainRulesPath = resolve(pluginRoot2, "rules", "AGENTS.md");
  if (!existsSync8(vendorRulesPath)) return false;
  const upstreamRaw = readFileSync7(vendorRulesPath, "utf8");
  const syncedBlock = renderSyncedRulesMarkdown(upstreamRaw, version);
  const headerBase = [
    "# Agy Prism Suite \u8DEF\u7531\u4E0E\u4F53\u9A8C\u89C4\u5219",
    "",
    "\u672C\u63D2\u4EF6\u4E25\u683C\u8FD0\u884C\u5728 Google Antigravity \u5B98\u65B9\u5408\u89C4\u6846\u67B6\u5185\uFF0C\u6574\u5408\u5149\u5B66\u76D1\u63A7\u770B\u677F\uFF08`agy-prism-suite_prism`\uFF09\u4E0E\u6258\u7BA1\u4E0A\u6E38 `INK-Q/agy-fast` \u6279\u91CF\u63D0\u901F\u5957\u4EF6\uFF08`agy-prism-suite_fast`\uFF09\u3002",
    "",
    "## 1. \u9762\u677F\u4E0E\u989D\u5EA6\u67E5\u8BE2",
    "- \u7528\u6237\u8BE2\u95EE\u5B9E\u65F6 5h/7d \u6A21\u578B\u989D\u5EA6\u3001\u4E0A\u4E0B\u6587\u6C34\u4F4D\u300153 \u5468\u70ED\u529B\u56FE\u6216\u5E0C\u671B\u4F7F\u7528 Model Lab \u5143\u7D20\u5468\u671F\u8868\u67E5\u770B\u6A21\u578B\u4F59\u91CF\u65F6\uFF0C\u8C03\u7528 `open_prism_monitor`\uFF08\u53F3\u4FA7\u6D6E\u7A97\uFF09\u6216 `open_prism_dashboard`\uFF08\u5168\u5C4F\u770B\u677F\uFF09\u3002",
    "- \u5207\u52FF\u731C\u6D4B\u989D\u5EA6\u6216\u7F16\u9020\u6A21\u578B\u5269\u4F59\u6BD4\u4F8B\u3002",
    "- \u82E5\u68C0\u6D4B\u5230 `SessionStart` \u6CE8\u5165\u7684\u542F\u52A8\u5FEB\u7167\uFF08`[agy-fast` \u6216 `[agy-prism-suite startup snapshot]`\uFF09\uFF0C\u76F4\u63A5\u590D\u7528\u5176 Git \u4E0E\u76EE\u5F55\u4FE1\u606F\uFF0C\u52FF\u91CD\u590D\u8FD0\u884C `ls` \u6216 `git status`\u3002",
    ""
  ].join("\n");
  let nextDoc = "";
  if (existsSync8(mainRulesPath)) {
    const existing = readFileSync7(mainRulesPath, "utf8");
    const startIdx = existing.indexOf(RULES_BEGIN_MARKER);
    const endIdx = existing.indexOf(RULES_END_MARKER);
    if (startIdx >= 0 && endIdx > startIdx) {
      const before = existing.slice(0, startIdx).trimEnd();
      const after = existing.slice(endIdx + RULES_END_MARKER.length).trimStart();
      nextDoc = after ? `${before}

${syncedBlock}

${after}
` : `${before}

${syncedBlock}
`;
    } else {
      nextDoc = `${headerBase}
${syncedBlock}
`;
    }
  } else {
    nextDoc = `${headerBase}
${syncedBlock}
`;
  }
  atomicWriteText(mainRulesPath, nextDoc);
  return true;
}
function syncMcpToolLoadingConfig(pluginRoot2, toolLoading) {
  const cfgPath = resolve(pluginRoot2, "mcp_config.json");
  if (!existsSync8(cfgPath)) return false;
  try {
    const parsed = JSON.parse(readFileSync7(cfgPath, "utf8"));
    const fastServer = parsed.mcpServers?.fast;
    if (!fastServer) return false;
    const isEager = toolLoading === "eager";
    const nextTools = {};
    for (const toolName of AGY_FAST_CORE_TOOL_NAMES) {
      nextTools[toolName] = { eager: isEager };
    }
    fastServer.tools = nextTools;
    atomicWriteText(cfgPath, `${JSON.stringify(parsed, null, 2)}
`);
    return true;
  } catch {
    return false;
  }
}
async function syncAgyFastUpstream(pluginRoot2, options) {
  const prev = readAgyFastUpstreamState(pluginRoot2);
  const repoUrl = options?.repoUrl?.trim() || prev.repoUrl || DEFAULT_AGY_FAST_REPO;
  const channel = options?.channel || prev.channel || "release";
  const stageDir = mkdtempSync2(join8(tmpdir2(), "agy-fast-sync-"));
  try {
    let sourceDir = "";
    let resolvedVersion = "local";
    let resolvedCommit = "";
    if (options?.fromDir) {
      sourceDir = resolve(options.fromDir);
      if (!existsSync8(sourceDir)) {
        throw new Error(`\u672C\u5730\u6E90\u76EE\u5F55\u4E0D\u5B58\u5728\uFF1A${sourceDir}`);
      }
      const pkgPath = join8(sourceDir, "plugin.json");
      if (existsSync8(pkgPath)) {
        try {
          const manifest = JSON.parse(readFileSync7(pkgPath, "utf8"));
          if (manifest.version) resolvedVersion = `v${manifest.version.replace(/^v/, "")}`;
        } catch {
        }
      }
      resolvedCommit = "local-dir";
    } else {
      const remote = await resolveRemoteTarget(repoUrl, channel, options?.ref);
      resolvedVersion = remote.version;
      resolvedCommit = remote.commit;
      sourceDir = join8(stageDir, "upstream");
      const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" };
      await execFileAsync(
        "git",
        ["clone", "--depth", "1", "--branch", remote.ref, "--single-branch", repoUrl, sourceDir],
        { timeout: 45e3, maxBuffer: 4e6, env: gitEnv }
      );
      try {
        const { stdout } = await execFileAsync("git", ["-C", sourceDir, "rev-parse", "HEAD"], {
          timeout: 5e3,
          env: gitEnv
        });
        if (stdout.trim()) resolvedCommit = stdout.trim();
      } catch {
      }
    }
    for (const rel of AGY_FAST_REQUIRED_FILES) {
      if (!existsSync8(join8(sourceDir, rel))) {
        throw new Error(`\u4E0A\u6E38\u7F3A\u5C11\u5FC5\u9700\u6587\u4EF6\uFF1A${rel}`);
      }
    }
    const licenseText = readFileSync7(join8(sourceDir, "LICENSE"), "utf8");
    if (!/MIT License/i.test(licenseText) || /GNU General Public/i.test(licenseText)) {
      throw new Error("\u4E0A\u6E38 LICENSE \u6821\u9A8C\u672A\u901A\u8FC7\uFF1A\u4EC5\u5141\u8BB8 MIT \u534F\u8BAE\u540C\u6B65");
    }
    const toolsVerified = await smokeTestUpstreamMcp(join8(sourceDir, "dist", "mcp-server.mjs"));
    const vendorDir = resolveVendorDir(pluginRoot2);
    const filesHash = {};
    for (const rel of AGY_FAST_REQUIRED_FILES) {
      const srcPath = join8(sourceDir, rel);
      const dstPath = join8(vendorDir, rel);
      mkdirSync5(dirname(dstPath), { recursive: true });
      const tmpDst = `${dstPath}.${process.pid}.tmp`;
      copyFileSync(srcPath, tmpDst);
      renameSync5(tmpDst, dstPath);
      filesHash[rel] = sha256File(dstPath);
    }
    const syncedAtMs = Date.now();
    const meta = {
      repoUrl,
      channel,
      version: resolvedVersion,
      commit: resolvedCommit,
      syncedAtMs,
      files: filesHash
    };
    atomicWriteText(join8(vendorDir, "upstream.json"), `${JSON.stringify(meta, null, 2)}
`);
    const rulesUpdated = updatePluginRulesFromVendor(pluginRoot2, resolvedVersion);
    return {
      ok: true,
      previousVersion: prev.version,
      newVersion: resolvedVersion,
      commit: resolvedCommit,
      repoUrl,
      channel,
      syncedAtMs,
      rulesUpdated,
      toolsVerified
    };
  } catch (err) {
    return {
      ok: false,
      previousVersion: prev.version,
      newVersion: prev.version,
      commit: prev.commit,
      repoUrl,
      channel,
      syncedAtMs: Date.now(),
      rulesUpdated: false,
      toolsVerified: [],
      error: err instanceof Error ? err.message : String(err)
    };
  } finally {
    rmSync2(stageDir, { recursive: true, force: true });
  }
}
async function runAgyFastBenchmark(pluginRoot2, recent = 10) {
  const benchPath = join8(resolveVendorDir(pluginRoot2), "dist", "benchmark.mjs");
  if (!existsSync8(benchPath)) {
    return { ok: false, output: "", error: "\u672A\u627E\u5230 vendor/agy-fast/dist/benchmark.mjs\uFF0C\u8BF7\u5148\u540C\u6B65\u4E0A\u6E38 agy-fast\u3002" };
  }
  const safeRecent = Math.max(1, Math.min(50, Math.round(recent)));
  try {
    const { stdout, stderr } = await execFileAsync(
      "node",
      [benchPath, "analyze", "--local", "--recent", String(safeRecent)],
      {
        timeout: 25e3,
        maxBuffer: 2e6,
        env: { ...process.env, NO_COLOR: "1" }
      }
    );
    const cleaned = `${stdout}${stderr ? `
${stderr}` : ""}`.replace(/\x1b\[[0-9;]*m/g, "").trim();
    return { ok: true, output: cleaned || "(\u672C\u5730\u6682\u65E0\u53EF\u5206\u6790\u7684 Antigravity \u4F1A\u8BDD\u65E5\u5FD7)" };
  } catch (err) {
    return {
      ok: false,
      output: "",
      error: err instanceof Error ? err.message : String(err)
    };
  }
}

// src/mcp/fast-tools.ts
import { execFile as execFile2, spawn as spawn2 } from "node:child_process";
import {
  chmodSync,
  existsSync as existsSync9,
  mkdirSync as mkdirSync6,
  readdirSync as readdirSync3,
  readFileSync as readFileSync8,
  renameSync as renameSync6,
  statSync as statSync4,
  unlinkSync,
  writeFileSync as writeFileSync5
} from "node:fs";
import { dirname as dirname2, extname, isAbsolute, join as join9, relative, resolve as resolve2 } from "node:path";
import { promisify as promisify2 } from "node:util";
var execFileAsync2 = promisify2(execFile2);
var MAX_OUTPUT_BYTES = 8500;
var SHARED_CHECKS_BUDGET_MS = 17e4;
var SKIP_WALK_DIRS = /* @__PURE__ */ new Set([".git", "node_modules", "dist", "build", "target", ".next", ".venv", "__pycache__"]);
var READONLY_GIT_CMDS = /* @__PURE__ */ new Set([
  "status",
  "log",
  "diff",
  "show",
  "branch",
  "tag",
  "rev-parse",
  "ls-files",
  "blame",
  "grep",
  "shortlog",
  "describe"
]);
var FORBIDDEN_GIT_FLAGS = /(^|\s)(-c|--config|--ext-diff|--textconv|--git-dir|--work-tree|--output|[;&|`$<>])(\s|$|=)/;
function fitUtf8(text, maxBytes = MAX_OUTPUT_BYTES) {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  const headBytes = Math.floor(maxBytes * 0.42);
  const tailBytes = Math.floor(maxBytes * 0.52);
  const buf = Buffer.from(text, "utf8");
  const head = buf.subarray(0, headBytes).toString("utf8");
  const tail = buf.subarray(buf.length - tailBytes).toString("utf8");
  return `${head}
...[truncated ${buf.length - maxBytes} bytes]...
${tail}`;
}
function assertSafeCwd(cwdArg) {
  const cwd = typeof cwdArg === "string" && cwdArg.trim() ? resolve2(cwdArg.trim()) : "";
  if (!cwd || !isAbsolute(cwd) || !existsSync9(cwd)) {
    throw new Error("\u5FC5\u987B\u63D0\u4F9B\u5B58\u5728\u7684\u7EDD\u5BF9\u8DEF\u5F84 cwd");
  }
  return cwd;
}
function resolveInside(cwd, targetPath) {
  const abs = isAbsolute(targetPath) ? resolve2(targetPath) : resolve2(cwd, targetPath);
  return abs;
}
function walkFilesSimple(root, maxFiles = 2e3) {
  const out = [];
  const stack = [root];
  while (stack.length > 0 && out.length < maxFiles) {
    const cur = stack.pop();
    let entries;
    try {
      entries = readdirSync3(cur);
    } catch {
      continue;
    }
    for (const name of entries) {
      if (SKIP_WALK_DIRS.has(name)) continue;
      const full = join9(cur, name);
      try {
        const st = statSync4(full);
        if (st.isDirectory()) stack.push(full);
        else if (st.isFile() && st.size <= 2e6) out.push(full);
      } catch {
      }
      if (out.length >= maxFiles) break;
    }
  }
  return out;
}
function globToRegex(pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "::DOUBLE_STAR::").replace(/\*/g, "[^/]*").replace(/\?/g, ".").replace(/::DOUBLE_STAR::/g, ".*");
  return new RegExp(`^${escaped}$`, "i");
}
async function runSingleQuery(cwd, q) {
  const limit = Math.min(80, Math.max(1, Number(q.maxResults ?? 30)));
  const searchBase = q.path ? resolveInside(cwd, q.path) : cwd;
  if (q.type === "git") {
    const parts = q.pattern.trim().split(/\s+/).filter(Boolean);
    const sub = parts[0] || "";
    if (!READONLY_GIT_CMDS.has(sub) || FORBIDDEN_GIT_FLAGS.test(q.pattern)) {
      return `[git \u62E6\u622A] \u4EC5\u5141\u8BB8\u53EA\u8BFB git \u5B50\u547D\u4EE4\u4E14\u7981\u6B62\u5371\u9669\u53C2\u6570\uFF1A${q.pattern}`;
    }
    try {
      const { stdout } = await execFileAsync2(
        "git",
        ["--no-optional-locks", "-c", "core.fsmonitor=false", "-c", "diff.external=", "-c", "gpg.program=false", "--no-pager", ...parts],
        {
          cwd: searchBase,
          timeout: 1e4,
          maxBuffer: 15e5,
          env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" }
        }
      );
      return stdout.trim() || "(\u65E0\u8F93\u51FA)";
    } catch (err) {
      return `[git error] ${err instanceof Error ? err.message : String(err)}`;
    }
  }
  if (q.type === "glob") {
    const rx = globToRegex(q.pattern);
    const files = walkFilesSimple(searchBase, 4e3).map((f) => relative(searchBase, f).replace(/\\/g, "/")).filter((rel) => rx.test(rel) || rel.toLowerCase().includes(q.pattern.toLowerCase().replace(/\*/g, ""))).slice(0, limit);
    return files.length > 0 ? files.join("\n") : "(\u65E0\u5339\u914D\u6587\u4EF6)";
  }
  try {
    const rgArgs = [
      "--no-config",
      "--line-number",
      "--no-heading",
      "--color=never",
      "--max-filesize",
      "2M",
      "--max-count",
      String(limit),
      ...q.type === "text" ? ["-F"] : [],
      ...q.caseSensitive === false ? ["-i"] : [],
      "--",
      q.pattern,
      searchBase
    ];
    const { stdout } = await execFileAsync2("rg", rgArgs, { timeout: 1e4, maxBuffer: 15e5 });
    const lines = stdout.split("\n").filter(Boolean).slice(0, limit).map((l) => l.replace(`${cwd}/`, ""));
    return lines.length > 0 ? lines.join("\n") : "(\u65E0\u5339\u914D)";
  } catch (err) {
    const code = err?.code;
    if (code === 1) return "(\u65E0\u5339\u914D)";
    const files = walkFilesSimple(searchBase, 1500);
    const hits = [];
    const rx = q.type === "regex" ? new RegExp(q.pattern, q.caseSensitive === false ? "i" : "") : null;
    const needle = q.caseSensitive === false ? q.pattern.toLowerCase() : q.pattern;
    for (const file of files) {
      if (hits.length >= limit) break;
      try {
        const lines = readFileSync8(file, "utf8").split("\n");
        for (let i = 0; i < lines.length && hits.length < limit; i++) {
          const line = lines[i];
          const matched = rx ? rx.test(line) : (q.caseSensitive === false ? line.toLowerCase() : line).includes(needle);
          if (matched) {
            hits.push(`${relative(cwd, file)}:${i + 1}:${line.trim().slice(0, 180)}`);
          }
        }
      } catch {
      }
    }
    return hits.length > 0 ? hits.join("\n") : "(\u65E0\u5339\u914D)";
  }
}
async function handleBatchSearch(args) {
  const cwd = assertSafeCwd(args.cwd);
  const queries = Array.isArray(args.queries) ? args.queries.slice(0, 16) : [];
  if (queries.length === 0) {
    return { content: [{ type: "text", text: "queries \u4E0D\u80FD\u4E3A\u7A7A" }], isError: true };
  }
  const results = await Promise.all(
    queries.map(async (q, i) => {
      const item = q;
      const body = await runSingleQuery(cwd, item);
      return `=== [${i + 1}] ${item.type}: ${item.pattern} ===
${body}`;
    })
  );
  const budget = Math.min(MAX_OUTPUT_BYTES, Math.max(800, Number(args.maxChars ?? MAX_OUTPUT_BYTES)));
  const perSection = Math.max(300, Math.floor(budget / results.length));
  const merged = results.map((r) => fitUtf8(r, perSection)).join("\n\n");
  return { content: [{ type: "text", text: fitUtf8(merged, budget) }] };
}
function extractSymbols(filePath) {
  const text = readFileSync8(filePath, "utf8");
  const lines = text.split("\n");
  const ext = extname(filePath).toLowerCase();
  const symbols = [];
  const patterns = ext === ".md" ? [/^(#{1,4})\s+(.+)$/] : ext === ".py" ? [/^\s*(?:async\s+)?(def|class)\s+([A-Za-z_]\w*)/] : ext === ".go" ? [/^(func|type)\s+(?:\([^)]+\)\s*)?([A-Za-z_]\w*)/] : ext === ".rs" ? [/^\s*(?:pub\s+)?(?:async\s+)?(fn|struct|enum|trait|impl)\s+([A-Za-z_]\w*)/] : [
    /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(function|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/,
    /^\s*(?:public|private|protected)?\s*(?:static\s+)?(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::\s*[^{]+)?\{/
  ];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rx of patterns) {
      const m = rx.exec(line);
      if (m) {
        symbols.push(`L${i + 1}: ${line.trim().slice(0, 100)}`);
        break;
      }
    }
    if (symbols.length >= 90) break;
  }
  return `${filePath} (${lines.length} lines)
${symbols.length > 0 ? symbols.map((s) => `  ${s}`).join("\n") : "  (\u672A\u68C0\u6D4B\u5230\u9876\u5C42\u7B26\u53F7)"}`;
}
function handleQuickOutline(args) {
  const cwd = assertSafeCwd(args.cwd);
  const paths = Array.isArray(args.paths) ? args.paths.slice(0, 30) : [];
  if (paths.length === 0) {
    return { content: [{ type: "text", text: "paths \u4E0D\u80FD\u4E3A\u7A7A" }], isError: true };
  }
  const out = [];
  for (const p of paths) {
    const abs = resolveInside(cwd, String(p));
    if (!existsSync9(abs)) {
      out.push(`${p}: [\u6587\u4EF6\u4E0D\u5B58\u5728]`);
      continue;
    }
    out.push(extractSymbols(abs));
  }
  return { content: [{ type: "text", text: fitUtf8(out.join("\n\n")) }] };
}
function handleReadSlices(args) {
  const cwd = assertSafeCwd(args.cwd);
  const outlines = Array.isArray(args.outlines) ? args.outlines.slice(0, 20) : [];
  const lineRanges = Array.isArray(args.lineRanges) ? args.lineRanges.slice(0, 12) : [];
  const sections = [];
  for (const p of outlines) {
    const abs = resolveInside(cwd, String(p));
    sections.push(existsSync9(abs) ? extractSymbols(abs) : `${p}: [\u4E0D\u5B58\u5728]`);
  }
  for (const spec of lineRanges) {
    const str = String(spec);
    const colon = str.lastIndexOf(":");
    if (colon <= 0) continue;
    const filePart = str.slice(0, colon);
    const rangePart = str.slice(colon + 1);
    const abs = resolveInside(cwd, filePart);
    if (!existsSync9(abs)) {
      sections.push(`${filePart}: [\u4E0D\u5B58\u5728]`);
      continue;
    }
    const lines = readFileSync8(abs, "utf8").split("\n");
    for (const seg of rangePart.split(",")) {
      const [sRaw, eRaw] = seg.split("-");
      const start = Math.max(1, Number.parseInt(sRaw, 10) || 1);
      const end = Math.min(lines.length, Math.max(start, Number.parseInt(eRaw, 10) || start + 40));
      const slice = lines.slice(start - 1, end).map((l, idx) => `${start + idx}: ${l}`).join("\n");
      sections.push(`=== ${filePart}:${start}-${end} ===
${slice}`);
    }
  }
  return { content: [{ type: "text", text: fitUtf8(sections.join("\n\n") || "(\u65E0\u8BFB\u53D6\u8303\u56F4)") }] };
}
function runShellCommand(command, cwd, timeoutMs) {
  return new Promise((resolvePromise) => {
    const child = spawn2("sh", ["-c", command], {
      cwd,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" }
    });
    const chunks = [];
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        if (child.pid) process.kill(-child.pid, "SIGTERM");
      } catch {
        child.kill("SIGTERM");
      }
      setTimeout(() => {
        try {
          if (child.pid) process.kill(-child.pid, "SIGKILL");
        } catch {
          child.kill("SIGKILL");
        }
      }, 400);
    }, timeoutMs);
    child.stdout?.on("data", (d) => chunks.push(d));
    child.stderr?.on("data", (d) => chunks.push(d));
    child.on("close", (code) => {
      clearTimeout(timer);
      const output = Buffer.concat(chunks).toString("utf8").replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
      resolvePromise({ code: code ?? (timedOut ? 124 : 1), output, timedOut });
    });
  });
}
async function handleApplyEdits(args) {
  const cwd = assertSafeCwd(args.cwd);
  const rawEdits = typeof args.edits === "string" ? JSON.parse(args.edits) : args.edits;
  if (!Array.isArray(rawEdits) || rawEdits.length === 0) {
    return { content: [{ type: "text", text: "edits \u5FC5\u987B\u4E3A\u975E\u7A7A\u6570\u7EC4" }], isError: true };
  }
  const dryRun = Boolean(args.dryRun);
  const bestEffort = Boolean(args.bestEffort);
  const planned = [];
  const errors = [];
  for (const item of rawEdits) {
    const ed = item;
    const abs = resolveInside(cwd, ed.path);
    const existed = existsSync9(abs);
    if (typeof ed.create === "string") {
      if (existed && !ed.overwrite) {
        errors.push(`${ed.path}: \u6587\u4EF6\u5DF2\u5B58\u5728\u4E14\u672A\u8BBE overwrite=true`);
        continue;
      }
      planned.push({
        abs,
        rel: ed.path,
        nextContent: ed.create,
        existed,
        prevContent: existed ? readFileSync8(abs) : null,
        mode: existed ? statSync4(abs).mode : 420
      });
      continue;
    }
    if (!existed) {
      errors.push(`${ed.path}: \u76EE\u6807\u6587\u4EF6\u4E0D\u5B58\u5728`);
      continue;
    }
    const prevBuf = readFileSync8(abs);
    let content = prevBuf.toString("utf8");
    let failed = false;
    for (const h of ed.hunks ?? []) {
      const idx = content.indexOf(h.target);
      if (idx < 0) {
        errors.push(`${ed.path}: \u672A\u627E\u5230\u76EE\u6807\u7247\u6BB5 "${h.target.slice(0, 60)}"`);
        failed = true;
        break;
      }
      if (h.replaceAll) {
        content = content.split(h.target).join(h.replacement);
      } else {
        const second = content.indexOf(h.target, idx + 1);
        if (second >= 0) {
          errors.push(`${ed.path}: \u76EE\u6807\u7247\u6BB5\u51FA\u73B0\u591A\u6B21\uFF0C\u8BF7\u63D0\u4F9B\u66F4\u591A\u4E0A\u4E0B\u6587\u6216\u8BBE replaceAll=true`);
          failed = true;
          break;
        }
        content = content.slice(0, idx) + h.replacement + content.slice(idx + h.target.length);
      }
    }
    if (!failed) {
      planned.push({ abs, rel: ed.path, nextContent: content, existed: true, prevContent: prevBuf, mode: statSync4(abs).mode });
    }
  }
  if (errors.length > 0 && !bestEffort) {
    return { content: [{ type: "text", text: `\u6821\u9A8C\u5931\u8D25\uFF08\u672A\u5199\u5165\u4EFB\u4F55\u6587\u4EF6\uFF09\uFF1A
${errors.join("\n")}` }], isError: true };
  }
  if (!dryRun) {
    const written = [];
    try {
      for (const p of planned) {
        mkdirSync6(dirname2(p.abs), { recursive: true });
        const tmp = `${p.abs}.prism-tmp-${process.pid}-${Date.now()}`;
        writeFileSync5(tmp, p.nextContent, "utf8");
        chmodSync(tmp, p.mode);
        renameSync6(tmp, p.abs);
        written.push(p);
      }
    } catch (err) {
      for (const w of written.reverse()) {
        try {
          if (w.existed && w.prevContent) {
            writeFileSync5(w.abs, w.prevContent);
            chmodSync(w.abs, w.mode);
          } else {
            unlinkSync(w.abs);
          }
        } catch {
        }
      }
      return {
        content: [{ type: "text", text: `\u5199\u5165\u5F02\u5E38\u5E76\u5DF2\u56DE\u6EDA\uFF1A${err instanceof Error ? err.message : String(err)}` }],
        isError: true
      };
    }
  }
  const summaryLines = planned.map((p) => `- ${p.rel}: ${dryRun ? "dryRun OK" : "updated"}`);
  if (errors.length > 0) {
    summaryLines.push("Skipped errors:", ...errors);
  }
  if (!dryRun && errors.length === 0 && typeof args.verify === "string" && args.verify.trim()) {
    const verifyTimeout = Math.min(60, Math.max(5, Number(args.verifyTimeoutSec ?? 45))) * 1e3;
    const vRes = await runShellCommand(args.verify.trim(), cwd, verifyTimeout);
    summaryLines.push(`
Verify [${vRes.code === 0 ? "PASS" : `FAIL (${vRes.code})`}]:
${fitUtf8(vRes.output.trim(), 3200)}`);
    if (vRes.code !== 0) {
      return { content: [{ type: "text", text: fitUtf8(summaryLines.join("\n")) }], isError: true };
    }
  }
  return { content: [{ type: "text", text: fitUtf8(summaryLines.join("\n")) }], isError: errors.length > 0 };
}
async function handleRunChecks(args) {
  const cwd = assertSafeCwd(args.cwd);
  const commands = Array.isArray(args.commands) ? args.commands.slice(0, 10) : [];
  if (commands.length === 0) {
    return { content: [{ type: "text", text: "commands \u4E0D\u80FD\u4E3A\u7A7A" }], isError: true };
  }
  const concurrency = Math.min(6, Math.max(1, Number(args.concurrency ?? 4)));
  const outputMode = args.outputMode === "full" ? "full" : "compact";
  const defaultTimeoutMs = Math.min(90, Math.max(5, Number(args.timeoutSec ?? 60))) * 1e3;
  const deadline = Date.now() + SHARED_CHECKS_BUDGET_MS;
  const outputs = new Array(commands.length);
  let cursor = 0;
  let hasFail = false;
  const worker = async () => {
    while (cursor < commands.length) {
      const idx = cursor++;
      const item = commands[idx];
      const label = item.name || `cmd-${idx + 1}`;
      const remaining = deadline - Date.now();
      if (remaining < 1e3) {
        outputs[idx] = `[SKIP] ${label}: \u8FBE\u5230 170s \u5171\u4EAB\u9884\u7B97`;
        continue;
      }
      const cmdCwd = item.cwd ? resolveInside(cwd, item.cwd) : cwd;
      const timeout = Math.min(remaining, item.timeoutSec ? item.timeoutSec * 1e3 : defaultTimeoutMs);
      const t0 = Date.now();
      const res = await runShellCommand(item.command, cmdCwd, timeout);
      const durMs = Date.now() - t0;
      if (res.code !== 0) hasFail = true;
      if (res.code === 0 && outputMode === "compact") {
        outputs[idx] = `[PASS ${durMs}ms] ${label}`;
      } else {
        outputs[idx] = `[${res.code === 0 ? "PASS" : `FAIL(${res.code})`} ${durMs}ms] ${label}
${fitUtf8(res.output.trim(), 2200)}`;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, commands.length) }, () => worker()));
  return { content: [{ type: "text", text: fitUtf8(outputs.join("\n\n")) }], isError: hasFail };
}
var FAST_TOOL_DEFINITIONS = [
  {
    name: "prism_batch_search",
    title: "Prism Batch Search",
    description: "\u5355\u6B21\u5E76\u53D1\u6267\u884C\u6700\u591A 16 \u6761\u5F02\u6784\u53EA\u8BFB\u641C\u7D22\uFF08text\u3001regex\u3001glob \u53CA\u53EA\u8BFB git \u5B50\u547D\u4EE4\uFF09\uFF0C\u4E25\u683C\u9650\u6D41 <=8.5KB\u3002",
    inputSchema: {
      type: "object",
      properties: {
        cwd: { type: "string", description: "\u76EE\u6807\u5DE5\u4F5C\u533A\u7EDD\u5BF9\u8DEF\u5F84" },
        maxChars: { type: "number" },
        queries: {
          type: "array",
          items: {
            type: "object",
            properties: {
              type: { type: "string", enum: ["text", "regex", "glob", "git"] },
              pattern: { type: "string" },
              path: { type: "string" },
              maxResults: { type: "number" },
              caseSensitive: { type: "boolean" }
            },
            required: ["type", "pattern"]
          }
        }
      },
      required: ["cwd", "queries"]
    }
  },
  {
    name: "prism_quick_outline",
    title: "Prism Quick Outline",
    description: "\u6279\u91CF\u63D0\u53D6\u6700\u591A 30 \u4E2A\u5927\u6587\u4EF6\u7684\u7B26\u53F7\u4E0E\u7AE0\u8282\u884C\u53F7\u5927\u7EB2\uFF0C\u914D\u5408\u5185\u7F6E read_file \u7CBE\u8BFB\u3002",
    inputSchema: {
      type: "object",
      properties: {
        cwd: { type: "string" },
        paths: { type: "array", items: { type: "string" } }
      },
      required: ["cwd", "paths"]
    }
  },
  {
    name: "prism_read_slices",
    title: "Prism Read Slices",
    description: "\u540C\u4E00\u6B21\u8C03\u7528\u6279\u91CF\u53D6\u5927\u7EB2\u5E76\u9644\u5E26\u8BFB\u53D6\u5C11\u91CF\u7CBE\u786E\u884C\u6BB5\uFF08\u683C\u5F0F path:start-end\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        cwd: { type: "string" },
        outlines: { type: "array", items: { type: "string" } },
        lineRanges: { type: "array", items: { type: "string" } }
      },
      required: ["cwd"]
    }
  },
  {
    name: "prism_apply_edits",
    title: "Prism Apply Edits",
    description: "\u8DE8\u591A\u6587\u4EF6\u539F\u5B50\u7F16\u8F91\uFF08\u5931\u8D25\u81EA\u52A8\u56DE\u6EDA\uFF09\uFF0C\u652F\u6301 dryRun\u3001bestEffort \u4E0E\u843D\u76D8\u540E\u5185\u8054 verify \u6821\u9A8C\u3002",
    inputSchema: {
      type: "object",
      properties: {
        cwd: { type: "string" },
        dryRun: { type: "boolean" },
        bestEffort: { type: "boolean" },
        verify: { type: "string" },
        verifyTimeoutSec: { type: "number" },
        edits: { type: "array", items: { type: "object" } }
      },
      required: ["cwd", "edits"]
    }
  },
  {
    name: "prism_run_checks",
    title: "Prism Run Checks",
    description: "\u5E76\u53D1\u8FD0\u884C\u591A\u6761\u975E\u4EA4\u4E92\u68C0\u67E5\u547D\u4EE4\uFF08\u5171\u4EAB 170s \u9884\u7B97\uFF0Ccompact \u6A21\u5F0F\u6298\u53E0\u901A\u8FC7\u65E5\u5FD7\u53EA\u7559\u5931\u8D25\u6839\u56E0\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: {
        cwd: { type: "string" },
        concurrency: { type: "number" },
        outputMode: { type: "string", enum: ["compact", "full"] },
        timeoutSec: { type: "number" },
        commands: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              command: { type: "string" },
              cwd: { type: "string" },
              timeoutSec: { type: "number" }
            },
            required: ["command"]
          }
        }
      },
      required: ["cwd", "commands"]
    }
  }
];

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
var __dirname = dirname3(fileURLToPath(import.meta.url));
var pluginRoot = existsSync10(resolve3(__dirname, "../plugin.json")) ? resolve3(__dirname, "..") : resolve3(__dirname, "../..");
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
  if (fromEnv && existsSync10(fromEnv)) return fromEnv;
  const adjacent = resolve3(__dirname, "app.html");
  if (existsSync10(adjacent)) return adjacent;
  return resolve3(__dirname, "../../dist/app.html");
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
  },
  {
    name: "app_title_control",
    title: "Auto Title Control",
    description: "\u5185\u90E8\u89C6\u56FE\u5DE5\u5177\uFF1A\u9501\u5B9A/\u89E3\u9501\u6307\u5B9A\u4F1A\u8BDD\u81EA\u52A8\u547D\u540D\uFF0C\u6216\u9884\u89C8\u751F\u6210\u5019\u9009\u6807\u9898\u3002",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["lock", "unlock", "preview", "apply"] },
        conversationId: { type: "string" }
      },
      required: ["action", "conversationId"],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  {
    name: "app_agy_fast_control",
    title: "agy-fast Upstream Control",
    description: "\u5185\u90E8\u89C6\u56FE\u5DE5\u5177\uFF1A\u67E5\u8BE2\u6258\u7BA1\u4E0A\u6E38 agy-fast \u72B6\u6001\u3001\u624B\u52A8\u68C0\u67E5/\u540C\u6B65\u4E0A\u6E38\u7248\u672C\u3001\u5207\u6362\u52A0\u8F7D\u6A21\u5F0F\u6216\u8FD0\u884C\u79BB\u7EBF\u52A0\u901F\u57FA\u51C6\u3002",
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["status", "check_update", "sync_upstream", "benchmark", "set_tool_loading"] },
        ref: { type: "string" },
        recent: { type: "number" },
        toolLoading: { type: "string", enum: ["eager", "lazy"] }
      },
      required: ["action"],
      additionalProperties: false
    },
    _meta: { ui: { visibility: ["app"] } }
  },
  ...FAST_TOOL_DEFINITIONS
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
function readLayer2Status(enabled) {
  const launchCommand = 'open -n -a "Antigravity" --args --remote-debugging-port=0';
  if (!enabled) {
    return {
      enabled: false,
      state: "disabled",
      message: "Layer 2 \u53EF\u9009\u589E\u5F3A\u9ED8\u8BA4\u5173\u95ED\uFF0C\u5F53\u524D 100% \u4EC5\u8FD0\u884C\u5B98\u65B9 Layer 1\u3002",
      launchCommand,
      updatedAtMs: Date.now()
    };
  }
  const statusFile = join10(dataDir, "layer2-status.json");
  try {
    if (existsSync10(statusFile)) {
      const parsed = JSON.parse(readFileSync9(statusFile, "utf8"));
      return {
        enabled: true,
        state: parsed.state || "waiting_cdp_port",
        message: parsed.message || "\u7B49\u5F85\u5E26\u8C03\u8BD5\u7AEF\u53E3\u7684 Antigravity \u7A97\u53E3",
        launchCommand,
        updatedAtMs: parsed.updatedAtMs || Date.now()
      };
    }
  } catch {
  }
  return {
    enabled: true,
    state: "waiting_cdp_port",
    message: "Sidecar \u5C1A\u672A\u4E0A\u62A5\u8FDE\u63A5\uFF0C\u8BF7\u786E\u8BA4\u5DF2\u542F\u7528 prism-ui sidecar \u5E76\u4F7F\u7528\u5E26\u8C03\u8BD5\u7AEF\u53E3\u547D\u4EE4\u542F\u52A8\u5BA2\u6237\u7AEF\u3002",
    launchCommand,
    updatedAtMs: Date.now()
  };
}
async function buildOverview(mode, options) {
  const settings = loadSettings(dataDir);
  const quota = await quotaService.getQuota({
    forceRefresh: options?.forceRefresh,
    lowThresholdPercent: settings.quota.lowThresholdPercent
  });
  const activeSession = analyticsService.getActiveSessionMetrics(options?.conversationId);
  const titleState = activeSession ? loadThreadState(dataDir, activeSession.conversationId) : null;
  return {
    mode,
    activeTab: options?.activeTab,
    pluginVersion: PLUGIN_VERSION,
    dataDir,
    settings,
    quota,
    activeSession,
    activeSessionTitleLocked: Boolean(titleState?.locked),
    hookAudits: readRecentHookAudits(dataDir, 25),
    layer2Status: readLayer2Status(settings.layer2Cdp.enabled),
    agyFastUpstream: readAgyFastUpstreamState(pluginRoot),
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
    const html = readFileSync9(htmlPath, "utf8");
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
        const patchObj = action === "update" && args.patch && typeof args.patch === "object" ? args.patch : null;
        const settings = patchObj ? saveSettings(dataDir, patchObj) : loadSettings(dataDir);
        const fastPatch = patchObj?.fastSuite && typeof patchObj.fastSuite === "object" ? patchObj.fastSuite : null;
        if (fastPatch && (fastPatch.toolLoading === "eager" || fastPatch.toolLoading === "lazy")) {
          syncMcpToolLoadingConfig(pluginRoot, fastPatch.toolLoading);
        }
        return {
          content: [{ type: "text", text: "ok" }],
          structuredContent: { settings, dataDir, agyFastUpstream: readAgyFastUpstreamState(pluginRoot) }
        };
      }
      case "app_agy_fast_control": {
        const action = String(args.action || "status");
        const settings = loadSettings(dataDir);
        if (action === "status") {
          const state = readAgyFastUpstreamState(pluginRoot);
          return { content: [{ type: "text", text: state.version }], structuredContent: state };
        }
        if (action === "check_update") {
          const res = await checkAgyFastUpstreamUpdate(pluginRoot, {
            repoUrl: settings.fastSuite.upstreamRepo,
            channel: settings.fastSuite.upstreamChannel,
            ref: typeof args.ref === "string" ? args.ref : void 0
          });
          return {
            content: [{ type: "text", text: res.ok ? res.latestVersion : res.error || "check_failed" }],
            structuredContent: res,
            isError: !res.ok
          };
        }
        if (action === "sync_upstream") {
          const res = await syncAgyFastUpstream(pluginRoot, {
            repoUrl: settings.fastSuite.upstreamRepo,
            channel: settings.fastSuite.upstreamChannel,
            ref: typeof args.ref === "string" ? args.ref : void 0
          });
          return {
            content: [{ type: "text", text: res.ok ? `synced ${res.newVersion}` : res.error || "sync_failed" }],
            structuredContent: res,
            isError: !res.ok
          };
        }
        if (action === "set_tool_loading") {
          const nextMode = args.toolLoading === "lazy" ? "lazy" : "eager";
          const updated = saveSettings(dataDir, { fastSuite: { toolLoading: nextMode } });
          const cfgSynced = syncMcpToolLoadingConfig(pluginRoot, nextMode);
          return {
            content: [{ type: "text", text: `toolLoading=${nextMode}` }],
            structuredContent: { ok: cfgSynced, settings: updated, toolLoading: nextMode }
          };
        }
        if (action === "benchmark") {
          const recent = typeof args.recent === "number" ? args.recent : 10;
          const res = await runAgyFastBenchmark(pluginRoot, recent);
          return {
            content: [{ type: "text", text: res.ok ? "benchmark ok" : res.error || "benchmark failed" }],
            structuredContent: res,
            isError: !res.ok
          };
        }
        return { content: [{ type: "text", text: `Unknown action: ${action}` }], isError: true };
      }
      case "app_title_control": {
        const action = String(args.action || "");
        const cid = String(args.conversationId || "").trim();
        if (!cid) {
          return { content: [{ type: "text", text: "\u7F3A\u5C11 conversationId" }], isError: true };
        }
        if (action === "lock" || action === "unlock") {
          const prev = loadThreadState(dataDir, cid);
          saveThreadState(dataDir, {
            conversationId: cid,
            locked: action === "lock",
            lastSeenTitle: prev?.lastSeenTitle || "",
            lastFingerprint: "",
            lastUserTurns: prev?.lastUserTurns || 0,
            updatedAtMs: Date.now()
          });
          return {
            content: [{ type: "text", text: action === "lock" ? "locked" : "unlocked" }],
            structuredContent: { ok: true, locked: action === "lock" }
          };
        }
        const res = await runAutoTitleWorker({
          dataDir,
          conversationId: cid,
          previewOnly: action === "preview"
        });
        return {
          content: [{ type: "text", text: res.title || res.status }],
          structuredContent: res,
          isError: !res.ok
        };
      }
      case "prism_batch_search":
      case "prism_quick_outline":
      case "prism_read_slices":
      case "prism_apply_edits":
      case "prism_run_checks": {
        const settings = loadSettings(dataDir);
        const toolKeyMap = {
          prism_batch_search: "batchSearch",
          prism_quick_outline: "quickOutline",
          prism_read_slices: "readSlices",
          prism_apply_edits: "applyEdits",
          prism_run_checks: "runChecks"
        };
        const subKey = toolKeyMap[name];
        if (!settings.modules.fastTools || !settings.fastSuite.enabled || subKey && !settings.fastSuite.tools[subKey]) {
          return {
            content: [{ type: "text", text: `${name} \u5DF2\u5728 Agy Prism Suite \u7684 agy-fast \u5F00\u5173\u914D\u7F6E\u4E2D\u5173\u95ED\uFF0C\u8BF7\u5728\u770B\u677F\u5F00\u542F\u540E\u518D\u8C03\u7528\u3002` }],
            isError: true
          };
        }
        if (name === "prism_batch_search") return handleBatchSearch(args);
        if (name === "prism_quick_outline") return handleQuickOutline(args);
        if (name === "prism_read_slices") return handleReadSlices(args);
        if (name === "prism_apply_edits") return handleApplyEdits(args);
        return handleRunChecks(args);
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
