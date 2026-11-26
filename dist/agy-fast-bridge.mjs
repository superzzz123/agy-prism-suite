#!/usr/bin/env node


// src/mcp/agy-fast-bridge.ts
import { spawn, spawnSync } from "node:child_process";
import { existsSync as existsSync2 } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// src/shared/settings.ts
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
var DEFAULT_AGY_FAST_REPO = "https://github.com/INK-Q/agy-fast.git";
var DEFAULT_AUTO_TITLE_MODEL = "gemini-3.8-flash";
var DEFAULT_SETTINGS = {
  version: 1,
  appearance: {
    theme: "obsidian",
    motionLevel: "full",
    accentPreset: "prism",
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
  localization: {
    enabled: true,
    locale: "zh-CN",
    translateHostUi: true,
    translatePluginUi: true
  },
  defaultModel: {
    enabled: false,
    modelLabel: "",
    effort: "High",
    elementSymbol: ""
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
    mascotSpecies: "prism-sprite",
    mascotDuo: false,
    taskProgress: true,
    unreadBadge: true,
    codeFold: false,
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
  return join(homedir(), ".gemini", "antigravity", "plugin_data", "agy-prism-suite");
}
function clampInt(val, fallback, min, max) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}
function normalizeTheme(val) {
  if (val === "obsidian" || val === "pine" || val === "aurora" || val === "crystal" || val === "host") return val;
  return DEFAULT_SETTINGS.appearance.theme;
}
function normalizeMotionLevel(val) {
  if (val === "full" || val === "subtle" || val === "off") return val;
  return DEFAULT_SETTINGS.appearance.motionLevel;
}
function normalizeAccentPreset(val) {
  if (val === "prism" || val === "iris" || val === "amber" || val === "cobalt" || val === "model") return val;
  return DEFAULT_SETTINGS.appearance.accentPreset;
}
function normalizeMascotSpecies(val) {
  if (val === "prism-sprite" || val === "quantum-fox" || val === "astro-owl" || val === "crystal-slime") return val;
  return DEFAULT_SETTINGS.layer2Cdp.mascotSpecies;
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
function normalizeLocaleCode(val) {
  if (typeof val === "string") {
    const cleaned = val.trim().slice(0, 24);
    if (/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{2,8})*$/.test(cleaned)) {
      return cleaned;
    }
  }
  return DEFAULT_SETTINGS.localization.locale;
}
function mergeSettings(raw) {
  const obj = raw && typeof raw === "object" ? raw : {};
  const app = obj.appearance && typeof obj.appearance === "object" ? obj.appearance : {};
  const mod = obj.modules && typeof obj.modules === "object" ? obj.modules : {};
  const atRaw = obj.autoTitle && typeof obj.autoTitle === "object" ? obj.autoTitle : {};
  const fsRaw = obj.fastSuite && typeof obj.fastSuite === "object" ? obj.fastSuite : {};
  const fsToolsRaw = fsRaw.tools && typeof fsRaw.tools === "object" ? fsRaw.tools : {};
  const locRaw = obj.localization && typeof obj.localization === "object" ? obj.localization : {};
  const dmRaw = obj.defaultModel && typeof obj.defaultModel === "object" ? obj.defaultModel : {};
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
      motionLevel: normalizeMotionLevel(app.motionLevel),
      accentPreset: normalizeAccentPreset(app.accentPreset),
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
    localization: {
      enabled: typeof locRaw.enabled === "boolean" ? locRaw.enabled : DEFAULT_SETTINGS.localization.enabled,
      locale: normalizeLocaleCode(locRaw.locale),
      translateHostUi: typeof locRaw.translateHostUi === "boolean" ? locRaw.translateHostUi : DEFAULT_SETTINGS.localization.translateHostUi,
      translatePluginUi: typeof locRaw.translatePluginUi === "boolean" ? locRaw.translatePluginUi : DEFAULT_SETTINGS.localization.translatePluginUi
    },
    defaultModel: {
      enabled: typeof dmRaw.enabled === "boolean" ? dmRaw.enabled : DEFAULT_SETTINGS.defaultModel.enabled,
      modelLabel: typeof dmRaw.modelLabel === "string" ? dmRaw.modelLabel.trim().slice(0, 120) : "",
      effort: typeof dmRaw.effort === "string" && dmRaw.effort.trim() ? dmRaw.effort.trim().slice(0, 32) : "High",
      elementSymbol: typeof dmRaw.elementSymbol === "string" ? dmRaw.elementSymbol.trim().slice(0, 8) : ""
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
      mascotSpecies: normalizeMascotSpecies(l2.mascotSpecies),
      mascotDuo: typeof l2.mascotDuo === "boolean" ? l2.mascotDuo : DEFAULT_SETTINGS.layer2Cdp.mascotDuo,
      taskProgress: typeof l2.taskProgress === "boolean" ? l2.taskProgress : DEFAULT_SETTINGS.layer2Cdp.taskProgress,
      unreadBadge: typeof l2.unreadBadge === "boolean" ? l2.unreadBadge : DEFAULT_SETTINGS.layer2Cdp.unreadBadge,
      codeFold: typeof l2.codeFold === "boolean" ? l2.codeFold : DEFAULT_SETTINGS.layer2Cdp.codeFold,
      effortSlider: typeof l2.effortSlider === "boolean" ? l2.effortSlider : DEFAULT_SETTINGS.layer2Cdp.effortSlider,
      contextMenuBtw: typeof l2.contextMenuBtw === "boolean" ? l2.contextMenuBtw : DEFAULT_SETTINGS.layer2Cdp.contextMenuBtw
    }
  };
}
function loadSettings(dataDir) {
  const filePath = join(dataDir, "settings.json");
  try {
    if (!existsSync(filePath)) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(readFileSync(filePath, "utf8"));
    return mergeSettings(parsed);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

// src/mcp/agy-fast-bridge.ts
var __dirname = dirname(fileURLToPath(import.meta.url));
var TOOL_KEY_MAP = {
  batch_search: "batchSearch",
  apply_edits: "applyEdits",
  quick_outline: "quickOutline",
  read_slices: "readSlices",
  run_checks: "runChecks"
};
var CLI_SUB_MAP = {
  search: "batchSearch",
  edit: "applyEdits",
  outline: "quickOutline",
  slice: "readSlices",
  check: "runChecks"
};
function parseDataDirArg(argv) {
  let explicit;
  const passthroughArgs = [];
  for (let i = 0; i < argv.length; i++) {
    const item = argv[i];
    if (item.startsWith("--data-dir=")) {
      explicit = item.slice("--data-dir=".length);
      continue;
    }
    if (item === "--data-dir" && argv[i + 1]) {
      explicit = argv[++i];
      continue;
    }
    passthroughArgs.push(item);
  }
  return { dataDir: resolveDataDir(explicit), passthroughArgs };
}
function resolveUpstreamServerPath() {
  const candidates = [
    resolve(__dirname, "../vendor/agy-fast/dist/mcp-server.mjs"),
    resolve(__dirname, "../../vendor/agy-fast/dist/mcp-server.mjs")
  ];
  for (const p of candidates) {
    if (existsSync2(p)) return p;
  }
  return candidates[0];
}
function isToolAllowed(dataDir, toolName) {
  const settings = loadSettings(dataDir);
  if (!settings.modules.fastTools || !settings.fastSuite.enabled) {
    return {
      allowed: false,
      reason: "agy-fast \u63D0\u901F\u5F15\u64CE\u5DF2\u5728 Agy Prism Suite \u8BBE\u7F6E\u4E2D\u5173\u95ED\uFF0C\u8BF7\u5728\u770B\u677F\u300C\u8BBE\u7F6E\u603B\u5F00\u5173\u300D\u5F00\u542F\u540E\u518D\u8C03\u7528\u3002"
    };
  }
  const key = TOOL_KEY_MAP[toolName];
  if (key && !settings.fastSuite.tools[key]) {
    return {
      allowed: false,
      reason: `\u5DE5\u5177 ${toolName} \u5DF2\u5728 Agy Prism Suite \u7684 agy-fast \u5F00\u5173\u914D\u7F6E\u4E2D\u5173\u95ED\uFF0C\u8BF7\u5728\u770B\u677F\u5F00\u542F\u540E\u518D\u8C03\u7528\u3002`
    };
  }
  return { allowed: true };
}
function runCliMode(dataDir, upstreamPath, cliArgs) {
  const settings = loadSettings(dataDir);
  const sub = cliArgs[1] || "";
  if (sub && sub !== "--help" && sub !== "-h") {
    if (!settings.modules.fastTools || !settings.fastSuite.enabled) {
      process.stderr.write("[agy-prism-suite/fast] agy-fast \u63D0\u901F\u5F15\u64CE\u5DF2\u5728\u8BBE\u7F6E\u4E2D\u5173\u95ED\u3002\n");
      process.exit(2);
    }
    const key = CLI_SUB_MAP[sub];
    if (key && !settings.fastSuite.tools[key]) {
      process.stderr.write(`[agy-prism-suite/fast] CLI \u5B50\u547D\u4EE4 ${sub} \u5BF9\u5E94\u5DE5\u5177\u5DF2\u5728\u8BBE\u7F6E\u4E2D\u5173\u95ED\u3002
`);
      process.exit(2);
    }
  }
  const res = spawnSync("node", [upstreamPath, ...cliArgs], {
    stdio: "inherit",
    env: {
      ...process.env,
      AGY_FAST_AUTO_UPDATE: "off",
      AGY_FAST_EDITS_FORMAT: settings.fastSuite.editsFormat
    }
  });
  process.exit(res.status ?? 0);
}
function runMcpProxyMode(dataDir, upstreamPath) {
  const initSettings = loadSettings(dataDir);
  const child = spawn("node", [upstreamPath], {
    stdio: ["pipe", "pipe", "inherit"],
    env: {
      ...process.env,
      AGY_FAST_AUTO_UPDATE: "off",
      AGY_FAST_EDITS_FORMAT: initSettings.fastSuite.editsFormat
    }
  });
  const pendingListReqIds = /* @__PURE__ */ new Set();
  const sendToHost = (payload) => {
    process.stdout.write(`${JSON.stringify(payload)}
`);
  };
  let childBuf = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    childBuf += chunk;
    let nl = childBuf.indexOf("\n");
    while (nl >= 0) {
      const line = childBuf.slice(0, nl).trim();
      childBuf = childBuf.slice(nl + 1);
      if (line) {
        try {
          const msg = JSON.parse(line);
          if (msg.id !== void 0 && pendingListReqIds.has(msg.id) && Array.isArray(msg.result?.tools)) {
            pendingListReqIds.delete(msg.id);
            const filtered = msg.result.tools.filter((t) => {
              const tName = String(t.name || "");
              return isToolAllowed(dataDir, tName).allowed;
            });
            msg.result.tools = filtered;
            sendToHost(msg);
          } else {
            process.stdout.write(`${line}
`);
          }
        } catch {
          process.stdout.write(`${line}
`);
        }
      }
      nl = childBuf.indexOf("\n");
    }
  });
  let hostBuf = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    hostBuf += chunk;
    let nl = hostBuf.indexOf("\n");
    while (nl >= 0) {
      const line = hostBuf.slice(0, nl).trim();
      hostBuf = hostBuf.slice(nl + 1);
      if (line) {
        try {
          const req = JSON.parse(line);
          if (req.method === "tools/list" && req.id !== void 0) {
            pendingListReqIds.add(req.id);
            child.stdin.write(`${line}
`);
          } else if (req.method === "tools/call") {
            const toolName = String(req.params?.name || "");
            const gate = isToolAllowed(dataDir, toolName);
            if (!gate.allowed) {
              if (req.id !== void 0) {
                sendToHost({
                  jsonrpc: "2.0",
                  id: req.id,
                  result: {
                    content: [{ type: "text", text: gate.reason || "\u5DE5\u5177\u5DF2\u5173\u95ED" }],
                    isError: true
                  }
                });
              }
            } else {
              child.stdin.write(`${line}
`);
            }
          } else {
            child.stdin.write(`${line}
`);
          }
        } catch {
          child.stdin.write(`${line}
`);
        }
      }
      nl = hostBuf.indexOf("\n");
    }
  });
  const shutdown = () => {
    try {
      child.stdin.end();
      child.kill("SIGTERM");
    } catch {
    }
  };
  process.stdin.on("end", shutdown);
  process.on("SIGTERM", () => {
    shutdown();
    process.exit(0);
  });
  process.on("SIGINT", () => {
    shutdown();
    process.exit(0);
  });
  child.on("exit", (code) => {
    process.exit(code ?? 0);
  });
}
function main() {
  const { dataDir, passthroughArgs } = parseDataDirArg(process.argv.slice(2));
  const upstreamPath = resolveUpstreamServerPath();
  if (!existsSync2(upstreamPath)) {
    const errText = `\u672A\u627E\u5230\u4E0A\u6E38\u6258\u7BA1\u6587\u4EF6 ${upstreamPath}\uFF0C\u8BF7\u6267\u884C npm run sync:agy-fast \u540C\u6B65\u4E0A\u6E38\u3002`;
    if (passthroughArgs[0] === "--cli") {
      process.stderr.write(`${errText}
`);
      process.exit(1);
    }
    process.stderr.write(`[agy-fast-bridge] ${errText}
`);
    process.exit(1);
  }
  if (passthroughArgs[0] === "--cli") {
    runCliMode(dataDir, upstreamPath, passthroughArgs);
    return;
  }
  runMcpProxyMode(dataDir, upstreamPath);
}
main();
