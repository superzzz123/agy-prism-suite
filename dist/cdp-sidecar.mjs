#!/usr/bin/env node


// src/cdp-layer/sidecar.ts
import { randomBytes } from "node:crypto";
import { existsSync as existsSync5, mkdirSync as mkdirSync3, readFileSync as readFileSync4, renameSync as renameSync3, writeFileSync as writeFileSync3 } from "node:fs";
import { homedir as homedir4 } from "node:os";
import { join as join5 } from "node:path";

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
  const filePath = join4(dataDir2, "settings.json");
  try {
    if (!existsSync4(filePath)) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(readFileSync3(filePath, "utf8"));
    return mergeSettings(parsed);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

// src/cdp-layer/payload.ts
function buildLayer2InjectScript(settings, docGenToken) {
  const cfg = JSON.stringify({
    docGen: docGenToken,
    themeMode: settings.appearance.theme,
    vialAnimation: settings.appearance.vialAnimation,
    flags: settings.layer2Cdp
  });
  return `(function(){
  const CFG = ${cfg};
  const STYLE_ID = 'agy-prism-l2-style';
  const VIAL_ID = 'agy-prism-l2-vial';
  const MASCOT_ID = 'agy-prism-l2-mascot';
  const MENU_ID = 'agy-prism-l2-ctxmenu';
  const SLIDER_ID = 'agy-prism-l2-effort';

  // \u5148\u6267\u884C\u6E05\u7406\u786E\u4FDD\u5E42\u7B49\u70ED\u91CD\u88C5
  if (typeof window.__agyPrismLayer2Cleanup === 'function') {
    try { window.__agyPrismLayer2Cleanup(); } catch {}
  }

  const disposers = [];
  const addListener = (target, ev, fn, opts) => {
    target.addEventListener(ev, fn, opts);
    disposers.push(() => target.removeEventListener(ev, fn, opts));
  };

  // 1. \u51C0\u5BA4\u5149\u5B66\u6DF1\u6D45\u4E3B\u9898 CSS
  if (CFG.flags.theme || CFG.flags.vial || CFG.flags.mascot || CFG.flags.contextMenuBtw || CFG.flags.effortSlider) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    const isCrystal = CFG.themeMode === 'crystal';
    const themeCss = CFG.flags.theme ? (isCrystal ? \`
      body { --prism-l2-glow: rgba(56, 189, 248, 0.12); }
      ::-webkit-scrollbar { width: 7px; height: 7px; }
      ::-webkit-scrollbar-thumb { background: rgba(100,116,139,0.28); border-radius: 999px; }
    \` : \`
      body::after {
        content: "";
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 0;
        background: radial-gradient(ellipse 46% 28% at 50% 4%, rgba(30, 72, 165, 0.22) 0%, transparent 72%);
      }
      ::-webkit-scrollbar { width: 7px; height: 7px; }
      ::-webkit-scrollbar-thumb { background: rgba(148,163,184,0.24); border-radius: 999px; }
      ::-webkit-scrollbar-thumb:hover { background: rgba(60,198,158,0.45); }
    \`) : '';

    style.textContent = themeCss + \`
      #\${VIAL_ID} {
        position: fixed;
        right: 18px;
        bottom: 72px;
        z-index: 9980;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 11px;
        border-radius: 14px;
        background: rgba(20, 21, 25, 0.88);
        border: 1px solid rgba(255,255,255,0.11);
        box-shadow: 0 10px 28px rgba(0,0,0,0.45);
        color: #eceef2;
        font: 500 11.5px/1.3 -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
        backdrop-filter: blur(12px);
        cursor: pointer;
        user-select: none;
        transition: transform 160ms ease, border-color 160ms ease;
      }
      #\${VIAL_ID}:hover { transform: translateY(-2px); border-color: rgba(60,198,158,0.55); }
      #\${VIAL_ID} canvas { width: 22px; height: 32px; display: block; }
      #\${MASCOT_ID} {
        position: fixed;
        right: 18px;
        bottom: 22px;
        z-index: 9979;
        width: 38px;
        height: 38px;
        border-radius: 12px;
        background: rgba(20, 21, 25, 0.84);
        border: 1px solid rgba(255,255,255,0.1);
        display: grid;
        place-items: center;
        cursor: pointer;
        box-shadow: 0 8px 20px rgba(0,0,0,0.4);
        transition: transform 200ms cubic-bezier(0.34,1.56,0.64,1);
      }
      #\${MASCOT_ID}:hover { transform: translateY(-4px) scale(1.08); }
      #\${MASCOT_ID}.is-hop { transform: translateY(-10px) rotate(-6deg) scale(1.12); }
      #\${MENU_ID} {
        position: fixed;
        z-index: 10020;
        min-width: 176px;
        padding: 5px;
        border-radius: 13px;
        background: rgba(20, 21, 25, 0.96);
        border: 1px solid rgba(255,255,255,0.13);
        box-shadow: 0 18px 44px rgba(0,0,0,0.62);
        backdrop-filter: blur(16px);
        color: #eceef2;
        font: 500 12px/1.35 -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
      }
      #\${MENU_ID} button {
        width: 100%;
        text-align: left;
        border: none;
        background: transparent;
        color: #eceef2;
        padding: 7px 10px;
        border-radius: 8px;
        cursor: pointer;
        display: flex;
        justify-content: space-between;
        font-size: 12px;
      }
      #\${MENU_ID} button:hover { background: rgba(60, 198, 158, 0.18); color: #7be8c7; }
      #\${MENU_ID} hr { border: none; border-top: 1px solid rgba(255,255,255,0.08); margin: 4px 0; }
      #\${SLIDER_ID} {
        position: fixed;
        right: 148px;
        bottom: 24px;
        z-index: 9978;
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 3px;
        border-radius: 10px;
        background: rgba(20, 21, 25, 0.86);
        border: 1px solid rgba(255,255,255,0.1);
        backdrop-filter: blur(12px);
      }
      #\${SLIDER_ID} button {
        border: none;
        background: transparent;
        color: #989fae;
        font-size: 10.5px;
        font-weight: 600;
        padding: 4px 8px;
        border-radius: 7px;
        cursor: pointer;
      }
      #\${SLIDER_ID} button.is-active[data-lv="low"] { background: #21324b; color: #94bff9; }
      #\${SLIDER_ID} button.is-active[data-lv="medium"] { background: #3f331e; color: #f4c86a; }
      #\${SLIDER_ID} button.is-active[data-lv="high"] { background: #4a291f; color: #f29b7e; }
    \`;
    document.head.appendChild(style);
    disposers.push(() => style.remove());
  }

  // 2. \u8F7B\u91CF\u60AC\u6D6E\u7269\u7406\u6C34\u74F6\u6302\u4EF6\uFF08\u590D\u7528 Layer 1 \u53EA\u8BFB\u805A\u5408\u6570\u636E\uFF0C\u7A7A\u95F2 0fps\uFF09
  let vialPct = 18;
  let vialQuotaText = '5h --%';
  let vialDrawFn = null;
  if (CFG.flags.vial) {
    const box = document.createElement('div');
    box.id = VIAL_ID;
    box.title = 'Agy Prism Layer 2 \u6C34\u74F6\uFF08\u70B9\u51FB\u5237\u65B0\u989D\u5EA6\uFF09';
    box.innerHTML = '<canvas width="44" height="64"></canvas><div><div class="v-pct" style="font-weight:700">18%</div><div class="v-sub" style="font-size:10px;color:#989fae">5h --%</div></div>';
    document.body.appendChild(box);
    disposers.push(() => box.remove());

    const canvas = box.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const pctEl = box.querySelector('.v-pct');
    const subEl = box.querySelector('.v-sub');

    vialDrawFn = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, 44, 64);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(3, 3, 38, 58, 10);
      ctx.clip();
      ctx.fillStyle = 'rgba(12,14,20,0.75)';
      ctx.fillRect(3, 3, 38, 58);
      const ratio = Math.max(0.06, Math.min(0.95, vialPct / 100));
      const y = 3 + 58 * (1 - ratio);
      const color = vialPct >= 80 ? '#fb7185' : vialPct >= 58 ? '#f4c86a' : '#3cc69e';
      ctx.fillStyle = color;
      ctx.fillRect(3, y, 38, 64 - y);
      ctx.restore();
      ctx.beginPath();
      ctx.roundRect(3, 3, 38, 58, 10);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
      pctEl.textContent = Math.round(vialPct) + '%';
      subEl.textContent = vialQuotaText;
    };
    vialDrawFn();

    const askBridgeRefresh = () => {
      if (typeof window.__agyPrismLayer2Bridge === 'function') {
        try {
          window.__agyPrismLayer2Bridge(JSON.stringify({ docGen: CFG.docGen, type: 'pull_metrics' }));
        } catch {}
      }
    };
    addListener(box, 'click', askBridgeRefresh);
    const timer = window.setInterval(askBridgeRefresh, 60000);
    disposers.push(() => window.clearInterval(timer));
    window.setTimeout(askBridgeRefresh, 800);
  }

  window.__agyPrismLayer2PushMetrics = (payload) => {
    if (!payload || typeof payload !== 'object') return;
    if (typeof payload.contextPercent === 'number') vialPct = payload.contextPercent;
    if (typeof payload.quotaLabel === 'string') vialQuotaText = payload.quotaLabel;
    if (vialDrawFn) vialDrawFn();
  };
  disposers.push(() => { delete window.__agyPrismLayer2PushMetrics; });

  // 3. \u539F\u521B\u6781\u7B80 5 \u6001\u50CF\u7D20\u5C0F\u68F1\u955C\u684C\u5BA0\uFF08\u96F6 WebGL\u3001\u9759\u6001 0fps\uFF09
  if (CFG.flags.mascot) {
    const pet = document.createElement('div');
    pet.id = MASCOT_ID;
    pet.title = 'Prism \u5C0F\u68F1\u955C\u7CBE\u7075\uFF08\u70B9\u51FB\u4E92\u52A8\uFF09';
    pet.innerHTML = '<svg width="26" height="26" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="6" y="2" width="4" height="2" fill="#38bdf8"/><rect x="4" y="4" width="8" height="2" fill="#6366f1"/><rect x="3" y="6" width="10" height="5" fill="#3cc69e"/><rect x="5" y="7" width="2" height="2" fill="#0c0d10"/><rect x="9" y="7" width="2" height="2" fill="#0c0d10"/><rect x="4" y="11" width="8" height="2" fill="#2dd4bf"/><rect x="5" y="13" width="2" height="1" fill="#94a3b8"/><rect x="9" y="13" width="2" height="1" fill="#94a3b8"/></svg>';
    document.body.appendChild(pet);
    disposers.push(() => pet.remove());
    addListener(pet, 'click', () => {
      pet.classList.add('is-hop');
      window.setTimeout(() => pet.classList.remove('is-hop'), 260);
    });
  }

  // 4. \u6781\u7B80\u63A8\u7406\u529B\u5EA6\u5FEB\u6377\u6ED1\u5757\u8BB0\u5FC6\u6761\uFF08\u4EC5\u8BB0\u5F55\u672C\u5730\u504F\u597D\u5E76\u5C1D\u8BD5\u89E6\u53D1\u539F\u751F\u5408\u6CD5\u6863\u4F4D\u6309\u94AE\uFF09
  if (CFG.flags.effortSlider) {
    const bar = document.createElement('div');
    bar.id = SLIDER_ID;
    bar.title = '\u63A8\u7406\u529B\u5EA6\u5FEB\u6377\u8BB0\u5FC6\uFF08\u4EC5\u89E6\u53D1\u539F\u751F\u5408\u6CD5\u9009\u9879\uFF09';
    const saved = window.localStorage.getItem('agy_prism_effort_pref') || 'medium';
    bar.innerHTML = ['low', 'medium', 'high'].map(lv =>
      '<button type="button" data-lv="' + lv + '" class="' + (saved === lv ? 'is-active' : '') + '">' + lv.toUpperCase() + '</button>'
    ).join('');
    document.body.appendChild(bar);
    disposers.push(() => bar.remove());

    addListener(bar, 'click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('button[data-lv]') : null;
      if (!btn) return;
      const lv = btn.dataset.lv;
      window.localStorage.setItem('agy_prism_effort_pref', lv);
      for (const b of bar.querySelectorAll('button')) b.classList.toggle('is-active', b.dataset.lv === lv);
      // \u82E5\u5F53\u524D\u9875\u9762\u5B58\u5728\u5BBF\u4E3B\u5408\u6CD5\u9009\u9879\u6309\u94AE\u5219\u6E29\u548C\u89E6\u53D1
      const candidate = Array.from(document.querySelectorAll('[role="menuitem"], [role="option"]'))
        .find(el => new RegExp('\\\\b' + lv + '\\\\b', 'i').test(el.textContent || ''));
      if (candidate && typeof candidate.click === 'function') candidate.click();
    });
  }

  // 5. \u53F3\u952E /btw \u4E0E\u659C\u6760\u5FEB\u6377\u83DC\u5355\uFF08\u4EC5\u64CD\u4F5C\u539F\u751F\u8F93\u5165\u6846\u4E0E\u539F\u751F\u6309\u94AE\uFF09
  if (CFG.flags.contextMenuBtw) {
    let activeMenu = null;
    const closeMenu = () => { if (activeMenu) { activeMenu.remove(); activeMenu = null; } };
    disposers.push(closeMenu);

    const fillSlashCommand = (cmd) => {
      const box = document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');
      if (!box) return;
      box.focus();
      try {
        document.execCommand('insertText', false, cmd + ' ');
      } catch {
        box.textContent = cmd + ' ';
        box.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };

    addListener(document, 'click', closeMenu);
    addListener(document, 'keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
    addListener(document, 'contextmenu', (e) => {
      const sel = window.getSelection ? String(window.getSelection() || '').trim() : '';
      if (!sel) return;
      e.preventDefault();
      closeMenu();

      const menu = document.createElement('div');
      menu.id = MENU_ID;
      menu.style.left = Math.min(window.innerWidth - 196, e.clientX) + 'px';
      menu.style.top = Math.min(window.innerHeight - 210, e.clientY) + 'px';
      menu.innerHTML = [
        '<button data-act="copy"><span>\u590D\u5236\u9009\u4E2D\u6587\u672C</span><span>\u2318C</span></button>',
        '<button data-act="btw"><span>\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE</span><span>\u2726</span></button>',
        '<hr/>',
        '<button data-act="/plan"><span>\u586B\u5165 /plan</span><span>\u89C4\u5212</span></button>',
        '<button data-act="/compact"><span>\u586B\u5165 /compact</span><span>\u538B\u7F29</span></button>',
        '<button data-act="/learn"><span>\u586B\u5165 /learn</span><span>\u6C89\u6DC0</span></button>',
        '<button data-act="/grill-me"><span>\u586B\u5165 /grill-me</span><span>\u8BC4\u5BA1</span></button>'
      ].join('');
      document.body.appendChild(menu);
      activeMenu = menu;

      menu.addEventListener('click', (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button[data-act]') : null;
        if (!btn) return;
        const act = btn.dataset.act;
        if (act === 'copy') {
          navigator.clipboard?.writeText(sel).catch(() => {});
        } else if (act === 'btw') {
          const nativeBtw = document.querySelector('[data-testid="selection-btw-button"]');
          if (nativeBtw && typeof nativeBtw.click === 'function') {
            nativeBtw.click();
          } else {
            fillSlashCommand('/btw \u5173\u4E8E\u300C' + sel.slice(0, 120) + '\u300D\uFF1A');
          }
        } else if (act && act.startsWith('/')) {
          fillSlashCommand(act);
        }
        closeMenu();
      });
    });
  }

  window.__agyPrismLayer2Cleanup = () => {
    while (disposers.length > 0) {
      try { disposers.pop()(); } catch {}
    }
    delete window.__agyPrismLayer2Cleanup;
  };
})();`;
}

// src/cdp-layer/sidecar.ts
var dataDir = resolveDataDir();
var quotaService = new QuotaService(dataDir);
var analyticsService = new SqliteAnalyticsService();
var activeSessions = /* @__PURE__ */ new Map();
var lastSettingsFingerprint = "";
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
  const send = (method, params = {}) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ id: msgId++, method, params }));
  };
  const pushMetricsToPage = async () => {
    const [quota, sess] = await Promise.all([
      quotaService.getQuota({ lowThresholdPercent: settings.quota.lowThresholdPercent }),
      Promise.resolve(analyticsService.getActiveSessionMetrics())
    ]);
    const primary = quota.groups[0]?.primaryBucket;
    const quotaLabel = primary ? `${primary.window} ${Math.round(primary.remainingPercent)}%` : "\u989D\u5EA6\u672A\u77E5";
    const payload = JSON.stringify({
      contextPercent: sess?.contextUsagePercent ?? 0,
      quotaLabel
    });
    send("Runtime.evaluate", {
      expression: `window.__agyPrismLayer2PushMetrics && window.__agyPrismLayer2PushMetrics(${payload})`,
      silent: true
    });
  };
  const cleanup = () => {
    try {
      send("Runtime.evaluate", { expression: "window.__agyPrismLayer2Cleanup && window.__agyPrismLayer2Cleanup()", silent: true });
    } catch {
    }
    try {
      ws.close();
    } catch {
    }
    activeSessions.delete(target.id);
  };
  ws.addEventListener("open", () => {
    activeSessions.set(target.id, { ws, docGen, mainContextId: null, cleanup });
    send("Page.enable");
    send("Runtime.enable");
    send("Page.getFrameTree");
    send("Runtime.addBinding", { name: "__agyPrismLayer2Bridge" });
    const script = buildLayer2InjectScript(settings, docGen);
    send("Page.addScriptToEvaluateOnNewDocument", { source: script });
    send("Runtime.evaluate", { expression: script, silent: true });
    writeStatus("connected", `\u5DF2\u8FDE\u63A5 ${activeSessions.size} \u4E2A Antigravity \u7A97\u53E3`, true);
  });
  ws.addEventListener("message", (event) => {
    try {
      const msg = JSON.parse(String(event.data));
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
          void pushMetricsToPage();
        }
      }
    } catch {
    }
  });
  ws.addEventListener("close", () => {
    activeSessions.delete(target.id);
  });
  ws.addEventListener("error", () => {
    activeSessions.delete(target.id);
  });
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
  const fp = JSON.stringify({ appearance: settings.appearance.theme, l2: settings.layer2Cdp });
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
process.on("SIGTERM", () => {
  detachAll();
  process.exit(0);
});
process.on("SIGINT", () => {
  detachAll();
  process.exit(0);
});
void pollLoop();
setInterval(() => {
  void pollLoop();
}, 6e3);
