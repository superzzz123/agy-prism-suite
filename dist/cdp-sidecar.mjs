#!/usr/bin/env node


// src/cdp-layer/sidecar.ts
import { randomBytes } from "node:crypto";
import { existsSync as existsSync5, mkdirSync as mkdirSync3, readFileSync as readFileSync4, renameSync as renameSync3, writeFileSync as writeFileSync3 } from "node:fs";
import { homedir as homedir4 } from "node:os";
import { dirname, join as join5, resolve } from "node:path";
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

// src/core/sqlite-analytics.ts
import { existsSync as existsSync3, readdirSync as readdirSync2, statSync as statSync2 } from "node:fs";
import { createRequire } from "node:module";
import { homedir as homedir2 } from "node:os";
import { basename, join as join3 } from "node:path";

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
    const home = homedir2();
    this.desktopDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join3(home, ".gemini", "antigravity");
    this.cliDir = join3(home, ".gemini", "antigravity-cli");
  }
  isSqliteAvailable() {
    return DatabaseSyncClass !== null;
  }
  readSummariesMap() {
    const map = /* @__PURE__ */ new Map();
    if (!DatabaseSyncClass) return map;
    const dbPath = join3(this.desktopDir, "conversation_summaries.db");
    if (!existsSync3(dbPath)) return map;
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
    if (!DatabaseSyncClass || !existsSync3(filePath)) return null;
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
    const convDir = join3(dir, "conversations");
    if (!existsSync3(convDir)) return [];
    try {
      return readdirSync2(convDir).filter((f) => f.endsWith(".db")).map((f) => {
        const filePath = join3(convDir, f);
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
      const desktopFile = join3(this.desktopDir, "conversations", `${targetId}.db`);
      if (existsSync3(desktopFile)) {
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
      const cliFile = join3(this.cliDir, "conversations", `${targetId}.db`);
      if (existsSync3(cliFile)) {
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

// src/shared/settings.ts
import { existsSync as existsSync4, mkdirSync as mkdirSync2, readFileSync as readFileSync3, renameSync as renameSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { homedir as homedir3 } from "node:os";
import { join as join4 } from "node:path";
var DEFAULT_AGY_FAST_REPO = "https://github.com/INK-Q/agy-fast.git";
var DEFAULT_AUTO_TITLE_MODEL = "gemini-3.8-flash";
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
  autoTitle: {
    enabled: true,
    model: DEFAULT_AUTO_TITLE_MODEL,
    effort: "low",
    respectManualRename: true,
    avoidSiblingDuplicate: true,
    customPrompt: ""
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
  return join4(homedir3(), ".gemini", "antigravity", "plugin_data", "agy-prism-suite");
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
function normalizeAutoTitleEffort(val) {
  if (val === "low" || val === "medium" || val === "high" || val === "xhigh") return val;
  return "low";
}
function normalizeAutoTitleModel(val) {
  if (typeof val === "string") {
    const cleaned = val.trim().slice(0, 120);
    if (cleaned && /^[a-zA-Z0-9._:/-]+$/.test(cleaned)) return cleaned;
  }
  return DEFAULT_AUTO_TITLE_MODEL;
}
function normalizeCustomPrompt(val) {
  if (typeof val !== "string") return "";
  return val.slice(0, 8e3);
}
function mergeSettings(raw) {
  const obj = raw && typeof raw === "object" ? raw : {};
  const app = obj.appearance && typeof obj.appearance === "object" ? obj.appearance : {};
  const mod = obj.modules && typeof obj.modules === "object" ? obj.modules : {};
  const atRaw = obj.autoTitle && typeof obj.autoTitle === "object" ? obj.autoTitle : {};
  const fsRaw = obj.fastSuite && typeof obj.fastSuite === "object" ? obj.fastSuite : {};
  const fsToolsRaw = fsRaw.tools && typeof fsRaw.tools === "object" ? fsRaw.tools : {};
  const q = obj.quota && typeof obj.quota === "object" ? obj.quota : {};
  const l2 = obj.layer2Cdp && typeof obj.layer2Cdp === "object" ? obj.layer2Cdp : {};
  const hasModFast = typeof mod.fastTools === "boolean";
  const hasSuiteEnabled = typeof fsRaw.enabled === "boolean";
  const fastEnabled = hasSuiteEnabled ? fsRaw.enabled : hasModFast ? mod.fastTools : DEFAULT_SETTINGS.modules.fastTools;
  const hasModTitle = typeof mod.autoTitle === "boolean";
  const hasAutoTitleEnabled = typeof atRaw.enabled === "boolean";
  const autoTitleEnabled = hasAutoTitleEnabled ? atRaw.enabled : hasModTitle ? mod.autoTitle : DEFAULT_SETTINGS.modules.autoTitle;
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
      autoTitle: autoTitleEnabled,
      fastTools: fastEnabled,
      sessionSearch: typeof mod.sessionSearch === "boolean" ? mod.sessionSearch : DEFAULT_SETTINGS.modules.sessionSearch,
      compactRehydrate: typeof mod.compactRehydrate === "boolean" ? mod.compactRehydrate : DEFAULT_SETTINGS.modules.compactRehydrate
    },
    autoTitle: {
      enabled: autoTitleEnabled,
      model: normalizeAutoTitleModel(atRaw.model),
      effort: normalizeAutoTitleEffort(atRaw.effort),
      respectManualRename: typeof atRaw.respectManualRename === "boolean" ? atRaw.respectManualRename : DEFAULT_SETTINGS.autoTitle.respectManualRename,
      avoidSiblingDuplicate: typeof atRaw.avoidSiblingDuplicate === "boolean" ? atRaw.avoidSiblingDuplicate : DEFAULT_SETTINGS.autoTitle.avoidSiblingDuplicate,
      customPrompt: normalizeCustomPrompt(atRaw.customPrompt)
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
  const filePath = join4(dataDir2, "settings.json");
  try {
    if (!existsSync4(filePath)) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(readFileSync3(filePath, "utf8"));
    return mergeSettings(parsed);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

// src/cdp-layer/sidecar.ts
var __dirname = dirname(fileURLToPath(import.meta.url));
var dataDir = resolveDataDir();
var quotaService = new QuotaService(dataDir);
var analyticsService = new SqliteAnalyticsService();
var activeSessions = /* @__PURE__ */ new Map();
var lastSettingsFingerprint = "";
function resolveClientBundlePath() {
  const adjacent = resolve(__dirname, "cdp-client.js");
  if (existsSync5(adjacent)) return adjacent;
  return resolve(__dirname, "../../dist/cdp-client.js");
}
function buildInjectSource(settings, docGen) {
  const bootConfig = JSON.stringify({
    docGen,
    themeMode: settings.appearance.theme,
    vialAnimation: settings.appearance.vialAnimation,
    flags: settings.layer2Cdp
  });
  const bundleCode = readFileSync4(resolveClientBundlePath(), "utf8");
  return `window.__AGY_PRISM_L2_CONFIG__ = ${bootConfig};
${bundleCode}`;
}
function writeStatus(state, message, enabled) {
  try {
    mkdirSync3(dataDir, { recursive: true });
    const filePath = join5(dataDir, "layer2-status.json");
    const payload = {
      enabled,
      state,
      message,
      launchCommand: 'open -n -a "Antigravity" --args --remote-debugging-port=0',
      updatedAtMs: Date.now()
    };
    const tmp = `${filePath}.${process.pid}.tmp`;
    writeFileSync3(tmp, `${JSON.stringify(payload, null, 2)}
`, { encoding: "utf8", mode: 384 });
    renameSync3(tmp, filePath);
  } catch {
  }
}
function resolveDevToolsPortFile() {
  const fromEnv = process.env.AGY_BROWSER_ACTIVE_PORT_FILE?.trim();
  if (fromEnv && existsSync5(fromEnv)) return fromEnv;
  if (process.platform === "darwin") {
    return join5(homedir4(), "Library", "Application Support", "Antigravity", "DevToolsActivePort");
  }
  if (process.platform === "win32") {
    return join5(process.env.APPDATA || join5(homedir4(), "AppData", "Roaming"), "Antigravity", "DevToolsActivePort");
  }
  return join5(process.env.XDG_CONFIG_HOME || join5(homedir4(), ".config"), "Antigravity", "DevToolsActivePort");
}
function readDebugPort() {
  const p = resolveDevToolsPortFile();
  if (!existsSync5(p)) return null;
  try {
    const firstLine = readFileSync4(p, "utf8").split(/\r?\n/)[0]?.trim() || "";
    const port = Number.parseInt(firstLine, 10);
    return Number.isInteger(port) && port > 0 && port < 65536 ? port : null;
  } catch {
    return null;
  }
}
async function listHubTargets(port) {
  try {
    const resp = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2500) });
    if (!resp.ok) return [];
    const items = await resp.json();
    return items.filter(
      (t) => t.type === "page" && Boolean(t.webSocketDebuggerUrl) && !t.url.startsWith("devtools://") && !t.url.startsWith("plugin://") && !t.url.startsWith("vscode-webview://")
    );
  } catch {
    return [];
  }
}
function attachTarget(target, settings) {
  if (!target.webSocketDebuggerUrl || activeSessions.has(target.id)) return;
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  const docGen = randomBytes(12).toString("hex");
  let msgId = 1;
  let mainFrameId = "";
  let mainContextId = null;
  let addScriptReqId = -1;
  let scriptIdentifier = "";
  const send = (method, params = {}) => {
    if (ws.readyState !== WebSocket.OPEN) return -1;
    const id = msgId++;
    ws.send(JSON.stringify({ id, method, params }));
    return id;
  };
  const pushTelemetryToPage = async (forceRefresh = false, conversationId) => {
    const [quota, session] = await Promise.all([
      quotaService.getQuota({ forceRefresh, lowThresholdPercent: settings.quota.lowThresholdPercent }),
      Promise.resolve(analyticsService.getActiveSessionMetrics(conversationId))
    ]);
    const payload = JSON.stringify({
      fetchedAtMs: quota.fetchedAtMs,
      quotaState: quota.state,
      groups: quota.groups,
      models: quota.models,
      session
    });
    send("Runtime.evaluate", {
      expression: `window.__agyPrismLayer2PushTelemetry && window.__agyPrismLayer2PushTelemetry(${payload})`,
      silent: true
    });
  };
  const cleanup = () => {
    try {
      if (scriptIdentifier) {
        send("Page.removeScriptToEvaluateOnNewDocument", { identifier: scriptIdentifier });
      }
      send("Runtime.evaluate", {
        expression: "window.__agyPrismLayer2Cleanup && window.__agyPrismLayer2Cleanup()",
        silent: true
      });
    } catch {
    }
    setTimeout(() => {
      try {
        ws.close();
      } catch {
      }
    }, 80);
    activeSessions.delete(target.id);
  };
  ws.addEventListener("open", () => {
    activeSessions.set(target.id, { ws, docGen, mainContextId: null, cleanup });
    send("Page.enable");
    send("Runtime.enable");
    send("Page.getFrameTree");
    send("Runtime.addBinding", { name: "__agyPrismLayer2Bridge" });
    const script = buildInjectSource(settings, docGen);
    addScriptReqId = send("Page.addScriptToEvaluateOnNewDocument", { source: script });
    send("Runtime.evaluate", { expression: script, silent: true });
    writeStatus("connected", `\u5DF2\u8FDE\u63A5 ${activeSessions.size} \u4E2A Antigravity \u7A97\u53E3`, true);
  });
  ws.addEventListener("message", (event) => {
    try {
      const msg = JSON.parse(String(event.data));
      if (msg.id && msg.id === addScriptReqId && msg.result?.identifier) {
        scriptIdentifier = msg.result.identifier;
      }
      if (msg.result?.frameTree?.frame?.id) {
        mainFrameId = msg.result.frameTree.frame.id;
      }
      if (msg.method === "Runtime.executionContextCreated") {
        const ctx = msg.params?.context;
        if (ctx?.id && ctx.auxData?.isDefault && (!mainFrameId || ctx.auxData.frameId === mainFrameId)) {
          mainContextId = ctx.id;
          const entry = activeSessions.get(target.id);
          if (entry) entry.mainContextId = ctx.id;
        }
      }
      if (msg.method === "Runtime.bindingCalled" && msg.params?.name === "__agyPrismLayer2Bridge") {
        const ctxId = Number(msg.params.executionContextId);
        if (mainContextId !== null && ctxId !== mainContextId) return;
        const body = JSON.parse(String(msg.params.payload || "{}"));
        if (body.docGen !== docGen) return;
        if (body.type === "pull_metrics") {
          void pushTelemetryToPage(Boolean(body.forceRefresh), body.conversationId);
        }
      }
    } catch {
    }
  });
  ws.addEventListener("close", () => activeSessions.delete(target.id));
  ws.addEventListener("error", () => activeSessions.delete(target.id));
}
function detachAll() {
  for (const s of [...activeSessions.values()]) {
    s.cleanup();
  }
}
async function pollLoop() {
  const settings = loadSettings(dataDir);
  if (!settings.layer2Cdp.enabled) {
    if (activeSessions.size > 0) detachAll();
    writeStatus("disabled", "Layer 2 \u5DF2\u5173\u95ED\uFF0C\u5F53\u524D\u96F6 CDP \u8FDE\u63A5\uFF0C\u4EC5\u8FD0\u884C\u7EAF\u5B98\u65B9 Layer 1\u3002", false);
    return;
  }
  const fp = JSON.stringify({ appearance: settings.appearance, l2: settings.layer2Cdp });
  if (lastSettingsFingerprint && lastSettingsFingerprint !== fp && activeSessions.size > 0) {
    detachAll();
  }
  lastSettingsFingerprint = fp;
  const port = readDebugPort();
  if (!port) {
    writeStatus("waiting_cdp_port", "\u672A\u53D1\u73B0 DevToolsActivePort\uFF08\u7EDD\u4E0D\u9759\u9ED8\u5F3A\u6740\u5BBF\u4E3B\uFF0C\u8BF7\u6309\u6307\u5F15\u5E26\u8C03\u8BD5\u7AEF\u53E3\u542F\u52A8\uFF09", true);
    return;
  }
  const targets = await listHubTargets(port);
  if (targets.length === 0) {
    writeStatus("waiting_cdp_port", `\u5DF2\u53D1\u73B0\u7AEF\u53E3 ${port}\uFF0C\u7B49\u5F85 Antigravity \u4E3B\u7A97\u53E3\u5C31\u7EEA`, true);
    return;
  }
  for (const t of targets) {
    attachTarget(t, settings);
  }
}
function gracefulExit() {
  detachAll();
  setTimeout(() => process.exit(0), 140);
}
process.on("SIGTERM", gracefulExit);
process.on("SIGINT", gracefulExit);
void pollLoop();
setInterval(() => {
  void pollLoop();
}, 6e3);
