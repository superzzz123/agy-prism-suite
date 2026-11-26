#!/usr/bin/env node


// src/hooks/auto-title.ts
import { spawn } from "node:child_process";
import { existsSync as existsSync5, readFileSync as readFileSync5 } from "node:fs";
import { homedir as homedir4 } from "node:os";
import { join as join5 } from "node:path";

// src/core/auto-title-service.ts
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync as existsSync4, mkdirSync as mkdirSync3, mkdtempSync, readFileSync as readFileSync4, renameSync as renameSync3, rmSync, writeFileSync as writeFileSync2 } from "node:fs";
import { homedir as homedir3, tmpdir } from "node:os";
import { join as join4 } from "node:path";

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

// src/shared/audit.ts
import { appendFileSync, existsSync as existsSync2, mkdirSync, readFileSync as readFileSync2, renameSync, statSync as statSync2 } from "node:fs";
import { join as join2 } from "node:path";
var MAX_AUDIT_BYTES = 256 * 1024;
function appendHookAudit(dataDir, entry) {
  try {
    mkdirSync(dataDir, { recursive: true });
    const filePath = join2(dataDir, "hooks-audit.jsonl");
    if (existsSync2(filePath) && statSync2(filePath).size >= MAX_AUDIT_BYTES) {
      renameSync(filePath, join2(dataDir, "hooks-audit.previous.jsonl"));
    }
    appendFileSync(filePath, `${JSON.stringify(entry)}
`, { encoding: "utf8", mode: 384 });
  } catch {
  }
}

// src/shared/settings.ts
import { existsSync as existsSync3, mkdirSync as mkdirSync2, readFileSync as readFileSync3, renameSync as renameSync2, writeFileSync } from "node:fs";
import { homedir as homedir2 } from "node:os";
import { join as join3 } from "node:path";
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
  return join3(homedir2(), ".gemini", "antigravity", "plugin_data", "agy-prism-suite");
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
function loadSettings(dataDir) {
  const filePath = join3(dataDir, "settings.json");
  try {
    if (!existsSync3(filePath)) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(readFileSync3(filePath, "utf8"));
    return mergeSettings(parsed);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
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
function threadStatePath(dataDir, cid) {
  return join4(dataDir, "title-threads", `${cid}.json`);
}
function loadThreadState(dataDir, cid) {
  const p = threadStatePath(dataDir, cid);
  try {
    if (!existsSync4(p)) return null;
    return JSON.parse(readFileSync4(p, "utf8"));
  } catch {
    return null;
  }
}
function saveThreadState(dataDir, state) {
  const dir = join4(dataDir, "title-threads");
  mkdirSync3(dir, { recursive: true });
  const p = threadStatePath(dataDir, state.conversationId);
  const tmp = `${p}.${process.pid}.tmp`;
  writeFileSync2(tmp, `${JSON.stringify(state, null, 2)}
`, { encoding: "utf8", mode: 384 });
  renameSync3(tmp, p);
}
function stripTags(text) {
  return text.replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, "").replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/g, "").replace(/<\/?USER_REQUEST>/g, "").replace(/\s+/g, " ").trim();
}
function extractTurns(transcriptPath) {
  if (!existsSync4(transcriptPath)) return [];
  const turns = [];
  try {
    const lines = readFileSync4(transcriptPath, "utf8").split("\n");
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
  const scratchCwd = mkdtempSync(join4(tmpdir(), "agy-prism-title-"));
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
  const { dataDir, conversationId, previewOnly = false, delayMs = 0 } = options;
  const settings = loadSettings(dataDir);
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
  const prevState = loadThreadState(dataDir, conversationId);
  if (!previewOnly && prevState) {
    if (prevState.locked) {
      return { ok: true, status: "locked", title: currentTitle };
    }
    if (prevState.lastSeenTitle && currentTitle && currentTitle !== prevState.lastSeenTitle && currentTitle !== prevState.pendingTitle) {
      saveThreadState(dataDir, { ...prevState, locked: true, lastSeenTitle: currentTitle, updatedAtMs: Date.now() });
      appendHookAudit(dataDir, {
        tsMs: Date.now(),
        hook: "auto-title",
        conversationId,
        status: "locked",
        summary: `\u68C0\u6D4B\u5230\u624B\u52A8\u6807\u9898\u300C${currentTitle}\u300D\uFF0C\u5DF2\u81EA\u52A8\u9501\u5B9A\u4FDD\u62A4`
      });
      return { ok: true, status: "auto_locked", title: currentTitle };
    }
  }
  const resolvedTranscript = options.transcriptPath || join4(homedir3(), ".gemini", "antigravity", "brain", conversationId, ".system_generated", "logs", "transcript.jsonl");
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
    appendHookAudit(dataDir, {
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
    appendHookAudit(dataDir, {
      tsMs: Date.now(),
      hook: "auto-title",
      conversationId,
      status: "skipped",
      summary: `\u5019\u9009\u6807\u9898\u672A\u901A\u8FC7\u683C\u5F0F\u6821\u9A8C\uFF1A${generated.title.slice(0, 40)}`
    });
    return { ok: false, status: "invalid_candidate", title: generated.title };
  }
  if (previewOnly) return { ok: true, status: "preview", title: validTitle };
  saveThreadState(dataDir, {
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
    appendHookAudit(dataDir, {
      tsMs: Date.now(),
      hook: "auto-title",
      conversationId,
      status: "error",
      summary: `\u5B98\u65B9 UpdateConversation \u5199\u56DE\u5931\u8D25\uFF1A${upd.error || upd.status}`
    });
    return { ok: false, status: "update_failed", error: upd.error };
  }
  saveThreadState(dataDir, {
    conversationId,
    locked: false,
    lastSeenTitle: validTitle,
    lastFingerprint: fingerprint,
    lastUserTurns: userTurns.length,
    updatedAtMs: Date.now()
  });
  appendHookAudit(dataDir, {
    tsMs: Date.now(),
    hook: "auto-title",
    conversationId,
    status: "applied",
    summary: `\u5DF2\u81EA\u52A8\u66F4\u65B0\u6807\u9898\uFF1A${validTitle}`
  });
  return { ok: true, status: "applied", title: validTitle };
}

// src/hooks/auto-title.ts
var SKIP_TERMINATION_REASONS = /* @__PURE__ */ new Set(["USER_CANCELED", "ERROR", "TERMINAL_CUSTOM_HOOK"]);
function readStdinSafe() {
  try {
    return readFileSync5(0, "utf8");
  } catch {
    return "";
  }
}
function isDesktopPath(payload) {
  const paths = [payload.transcriptPath || "", payload.artifactDirectoryPath || ""].join(" ");
  if (paths.includes("antigravity-cli") || paths.includes("antigravity-ide")) return false;
  if (paths.includes("/.gemini/antigravity/")) return true;
  if (payload.conversationId) {
    return existsSync5(join5(homedir4(), ".gemini", "antigravity", "brain", payload.conversationId));
  }
  return false;
}
function dispatchStopHook() {
  if (process.env.PRISM_TITLE_WORKER === "1") {
    process.stdout.write("{}\n");
    return;
  }
  const dataDir = resolveDataDir();
  const settings = loadSettings(dataDir);
  if (!settings.modules.autoTitle) {
    process.stdout.write("{}\n");
    return;
  }
  const raw = readStdinSafe();
  if (!raw.trim()) {
    process.stdout.write("{}\n");
    return;
  }
  let payload = {};
  try {
    payload = JSON.parse(raw);
  } catch {
    process.stdout.write("{}\n");
    return;
  }
  if (payload.hookEventName && payload.hookEventName !== "Stop" || payload.continuationActive === true || payload.fullyIdle === false || payload.terminationReason && SKIP_TERMINATION_REASONS.has(payload.terminationReason) || !payload.conversationId || !isDesktopPath(payload)) {
    process.stdout.write("{}\n");
    return;
  }
  const args = [
    process.argv[1],
    "worker",
    "--cid",
    payload.conversationId,
    "--data-dir",
    dataDir
  ];
  if (payload.transcriptPath) {
    args.push("--transcript", payload.transcriptPath);
  }
  const child = spawn(process.execPath, args, {
    detached: true,
    stdio: "ignore",
    env: { ...process.env, PRISM_TITLE_WORKER: "1" }
  });
  child.unref();
  process.stdout.write("{}\n");
}
async function main() {
  const argv = process.argv.slice(2);
  const mode = argv[0] || "hook";
  if (mode === "worker") {
    let cid = "";
    let dataDir = resolveDataDir();
    let transcriptPath = "";
    for (let i = 1; i < argv.length; i++) {
      if (argv[i] === "--cid" && argv[i + 1]) cid = argv[++i];
      else if (argv[i] === "--data-dir" && argv[i + 1]) dataDir = argv[++i];
      else if (argv[i] === "--transcript" && argv[i + 1]) transcriptPath = argv[++i];
    }
    if (cid) {
      await runAutoTitleWorker({
        dataDir,
        conversationId: cid,
        transcriptPath: transcriptPath || void 0,
        delayMs: 1400
      });
    }
    return;
  }
  dispatchStopHook();
}
void main().catch(() => {
  if ((process.argv[2] || "hook") === "hook") {
    process.stdout.write("{}\n");
  }
});
