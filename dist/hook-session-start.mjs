#!/usr/bin/env node


// src/hooks/session-start.ts
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync as existsSync4, readdirSync, readFileSync as readFileSync4, statSync as statSync2 } from "node:fs";
import { homedir as homedir2 } from "node:os";
import { basename, dirname as dirname2, join as join4, resolve as resolve2 } from "node:path";
import { fileURLToPath } from "node:url";

// src/core/agy-fast-sync.ts
import { execFile, spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync as existsSync2,
  mkdirSync as mkdirSync2,
  mkdtempSync,
  readFileSync as readFileSync2,
  renameSync as renameSync2,
  rmSync,
  writeFileSync as writeFileSync2
} from "node:fs";
import { dirname, join as join2, resolve } from "node:path";
import { promisify } from "node:util";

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

// src/core/agy-fast-sync.ts
var execFileAsync = promisify(execFile);
var AGY_FAST_REQUIRED_FILES = [
  "LICENSE",
  "dist/mcp-server.mjs",
  "dist/session-start.mjs",
  "dist/benchmark.mjs",
  "rules/AGENTS.md"
];
function resolveVendorDir(pluginRoot2) {
  return resolve(pluginRoot2, "vendor", "agy-fast");
}
function readAgyFastUpstreamState(pluginRoot2) {
  const vendorDir = resolveVendorDir(pluginRoot2);
  const metaPath = join2(vendorDir, "upstream.json");
  const missingFiles = AGY_FAST_REQUIRED_FILES.filter((rel) => !existsSync2(join2(vendorDir, rel)));
  let meta = {};
  if (existsSync2(metaPath)) {
    try {
      meta = JSON.parse(readFileSync2(metaPath, "utf8"));
    } catch {
      meta = {};
    }
  }
  return {
    installed: existsSync2(metaPath) && missingFiles.length === 0,
    repoUrl: typeof meta.repoUrl === "string" && meta.repoUrl ? meta.repoUrl : DEFAULT_AGY_FAST_REPO,
    channel: meta.channel === "main" ? "main" : "release",
    version: typeof meta.version === "string" && meta.version ? meta.version : "\u672A\u540C\u6B65",
    commit: typeof meta.commit === "string" ? meta.commit : "",
    syncedAtMs: typeof meta.syncedAtMs === "number" ? meta.syncedAtMs : null,
    filesReady: missingFiles.length === 0,
    missingFiles
  };
}

// src/shared/audit.ts
import { appendFileSync, existsSync as existsSync3, mkdirSync as mkdirSync3, readFileSync as readFileSync3, renameSync as renameSync3, statSync } from "node:fs";
import { join as join3 } from "node:path";
var MAX_AUDIT_BYTES = 256 * 1024;
function appendHookAudit(dataDir, entry) {
  try {
    mkdirSync3(dataDir, { recursive: true });
    const filePath = join3(dataDir, "hooks-audit.jsonl");
    if (existsSync3(filePath) && statSync(filePath).size >= MAX_AUDIT_BYTES) {
      renameSync3(filePath, join3(dataDir, "hooks-audit.previous.jsonl"));
    }
    appendFileSync(filePath, `${JSON.stringify(entry)}
`, { encoding: "utf8", mode: 384 });
  } catch {
  }
}

// src/hooks/session-start.ts
var __dirname = dirname2(fileURLToPath(import.meta.url));
var pluginRoot = resolve2(__dirname, "..");
var MAX_BYTES = 1500;
var SCAN_DEADLINE_MS = 240;
var SKIP_DIRS = /* @__PURE__ */ new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "target",
  ".next",
  ".nuxt",
  ".venv",
  "venv",
  "__pycache__",
  ".cache",
  "Library",
  "Desktop",
  "Documents",
  "Downloads",
  "Pictures",
  "Movies",
  "Music",
  "AppData",
  "Windows",
  "System32",
  ".ssh",
  ".aws",
  ".gnupg"
]);
function readStdinSafe() {
  try {
    return readFileSync4(0, "utf8");
  } catch {
    return "";
  }
}
function safeGitSummary(cwd) {
  try {
    const baseArgs = [
      "--no-optional-locks",
      "-c",
      "core.fsmonitor=false",
      "-c",
      "gpg.program=false",
      "--no-pager"
    ];
    const env = { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" };
    const branch = execFileSync("git", [...baseArgs, "rev-parse", "--abbrev-ref", "HEAD"], {
      cwd,
      encoding: "utf8",
      timeout: 700,
      env,
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();
    const statusLines = execFileSync("git", [...baseArgs, "status", "--short"], {
      cwd,
      encoding: "utf8",
      timeout: 700,
      env,
      stdio: ["ignore", "pipe", "ignore"]
    }).split("\n").filter((l) => l.trim().length > 0);
    const logLines = execFileSync("git", [...baseArgs, "log", "-n", "3", "--oneline"], {
      cwd,
      encoding: "utf8",
      timeout: 700,
      env,
      stdio: ["ignore", "pipe", "ignore"]
    }).split("\n").filter((l) => l.trim().length > 0);
    const out = [`Git: branch \`${branch}\`${statusLines.length > 0 ? ` (${statusLines.length} modified)` : " (clean)"}`];
    if (statusLines.length > 0) {
      out.push(`Dirty: ${statusLines.slice(0, 5).map((s) => s.trim()).join(", ")}`);
    }
    if (logLines.length > 0) {
      out.push("Recent commits:");
      for (const l of logLines) out.push(`  - ${l.slice(0, 100)}`);
    }
    return out.join("\n");
  } catch {
    return "";
  }
}
function detectManifests(cwd) {
  const notes = [];
  const pkgPath = join4(cwd, "package.json");
  if (existsSync4(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync4(pkgPath, "utf8"));
      const scripts = Object.keys(pkg.scripts ?? {}).slice(0, 8).join(", ");
      notes.push(`package.json(${pkg.name || basename(cwd)}): scripts=[${scripts}]`);
    } catch {
    }
  }
  for (const name of ["pom.xml", "build.gradle", "pyproject.toml", "Cargo.toml", "go.mod", "Makefile"]) {
    if (existsSync4(join4(cwd, name))) notes.push(name);
  }
  return notes.length > 0 ? `Manifests: ${notes.join(" | ")}` : "";
}
function scanTwoLevelTree(cwd) {
  const resolved = resolve2(cwd);
  if (resolved === "/" || resolved === resolve2(homedir2())) {
    return "";
  }
  const deadline = Date.now() + SCAN_DEADLINE_MS;
  const lines = [];
  try {
    const entries = readdirSync(resolved).sort();
    for (const name of entries) {
      if (Date.now() > deadline || lines.length >= 24) break;
      if (SKIP_DIRS.has(name)) continue;
      const full = join4(resolved, name);
      let isDir = false;
      try {
        isDir = statSync2(full).isDirectory();
      } catch {
        continue;
      }
      if (isDir) {
        let subNames = [];
        try {
          subNames = readdirSync(full).filter((s) => !SKIP_DIRS.has(s)).sort().slice(0, 6);
        } catch {
          subNames = [];
        }
        lines.push(`  ${name}/ (${subNames.join(", ")})`);
      } else {
        lines.push(`  ${name}`);
      }
    }
  } catch {
    return "";
  }
  return lines.length > 0 ? `Layout:
${lines.join("\n")}` : "";
}
function trimToUtf8Bytes(text, maxBytes) {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  let cut = text;
  while (cut.length > 0 && Buffer.byteLength(`${cut}
...[truncated]`, "utf8") > maxBytes) {
    cut = cut.slice(0, Math.floor(cut.length * 0.85));
  }
  return `${cut}
...[truncated]`;
}
function tryUpstreamSessionStart(rawStdin, editsFormat) {
  const vendorDir = resolve2(pluginRoot, "vendor", "agy-fast");
  const upstreamScript = join4(vendorDir, "dist", "session-start.mjs");
  if (!existsSync4(upstreamScript)) return null;
  const res = spawnSync("node", [upstreamScript], {
    input: rawStdin,
    encoding: "utf8",
    timeout: 3200,
    maxBuffer: 256 * 1024,
    env: {
      ...process.env,
      PLUGIN_ROOT: vendorDir,
      AGY_PLUGIN_ROOT: vendorDir,
      AGY_FAST_AUTO_UPDATE: "off",
      AGY_FAST_EDITS_FORMAT: editsFormat
    }
  });
  if (res.status !== 0 || !res.stdout?.trim()) return null;
  try {
    const parsed = JSON.parse(res.stdout);
    const msg = parsed?.injectSteps?.[0]?.systemMessage?.systemMessage || "";
    if (!msg) return null;
    return {
      rawOutput: `${JSON.stringify(parsed)}
`,
      injectedBytes: Buffer.byteLength(msg, "utf8")
    };
  } catch {
    return null;
  }
}
function main() {
  const dataDir = resolveDataDir();
  const settings = loadSettings(dataDir);
  if (!settings.modules.fastTools || !settings.fastSuite.enabled || !settings.fastSuite.sessionSnapshot) {
    process.stdout.write("{}\n");
    return;
  }
  const raw = readStdinSafe();
  if (!raw.trim()) {
    process.stdout.write("{}\n");
    return;
  }
  let input = {};
  try {
    input = JSON.parse(raw);
  } catch {
    process.stdout.write("{}\n");
    return;
  }
  const cwd = input.cwd || input.workspacePaths?.[0];
  if (!cwd || !existsSync4(cwd)) {
    process.stdout.write("{}\n");
    return;
  }
  const upstream = tryUpstreamSessionStart(raw, settings.fastSuite.editsFormat);
  if (upstream) {
    const upMeta = readAgyFastUpstreamState(pluginRoot);
    appendHookAudit(dataDir, {
      tsMs: Date.now(),
      hook: "session-start",
      conversationId: input.conversationId || "",
      status: "applied",
      summary: `\u6CE8\u5165\u4E0A\u6E38 agy-fast(${upMeta.version}) \u542F\u52A8\u5FEB\u7167 (${upstream.injectedBytes}B)`,
      detail: cwd
    });
    process.stdout.write(upstream.rawOutput);
    return;
  }
  const parts = [`[agy-prism-suite startup snapshot] Workspace: ${cwd}`];
  const git = safeGitSummary(cwd);
  if (git) parts.push(git);
  const manifests = detectManifests(cwd);
  if (manifests) parts.push(manifests);
  const tree = scanTwoLevelTree(cwd);
  if (tree) parts.push(tree);
  const message = trimToUtf8Bytes(parts.join("\n"), MAX_BYTES);
  appendHookAudit(dataDir, {
    tsMs: Date.now(),
    hook: "session-start",
    conversationId: input.conversationId || "",
    status: "applied",
    summary: `\u6CE8\u5165\u5185\u7F6E\u5DE5\u4F5C\u533A\u542F\u52A8\u5FEB\u7167 (${Buffer.byteLength(message, "utf8")}B)`,
    detail: cwd
  });
  process.stdout.write(
    `${JSON.stringify({
      injectSteps: [{ systemMessage: { systemMessage: message } }]
    })}
`
  );
}
try {
  main();
} catch {
  process.stdout.write("{}\n");
}
