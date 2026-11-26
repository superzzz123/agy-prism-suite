#!/usr/bin/env node


// src/hooks/session-start.ts
import { execFileSync } from "node:child_process";
import { existsSync as existsSync3, readdirSync, readFileSync as readFileSync3, statSync as statSync2 } from "node:fs";
import { homedir as homedir2 } from "node:os";
import { basename, join as join3, resolve } from "node:path";

// src/shared/audit.ts
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";
var MAX_AUDIT_BYTES = 256 * 1024;
function appendHookAudit(dataDir, entry) {
  try {
    mkdirSync(dataDir, { recursive: true });
    const filePath = join(dataDir, "hooks-audit.jsonl");
    if (existsSync(filePath) && statSync(filePath).size >= MAX_AUDIT_BYTES) {
      renameSync(filePath, join(dataDir, "hooks-audit.previous.jsonl"));
    }
    appendFileSync(filePath, `${JSON.stringify(entry)}
`, { encoding: "utf8", mode: 384 });
  } catch {
  }
}

// src/shared/settings.ts
import { existsSync as existsSync2, mkdirSync as mkdirSync2, readFileSync as readFileSync2, renameSync as renameSync2, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join as join2 } from "node:path";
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
  return join2(homedir(), ".gemini", "antigravity", "plugin_data", "agy-prism-suite");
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
function loadSettings(dataDir) {
  const filePath = join2(dataDir, "settings.json");
  try {
    if (!existsSync2(filePath)) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(readFileSync2(filePath, "utf8"));
    return mergeSettings(parsed);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

// src/hooks/session-start.ts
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
    return readFileSync3(0, "utf8");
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
  const pkgPath = join3(cwd, "package.json");
  if (existsSync3(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync3(pkgPath, "utf8"));
      const scripts = Object.keys(pkg.scripts ?? {}).slice(0, 8).join(", ");
      notes.push(`package.json(${pkg.name || basename(cwd)}): scripts=[${scripts}]`);
    } catch {
    }
  }
  for (const name of ["pom.xml", "build.gradle", "pyproject.toml", "Cargo.toml", "go.mod", "Makefile"]) {
    if (existsSync3(join3(cwd, name))) notes.push(name);
  }
  return notes.length > 0 ? `Manifests: ${notes.join(" | ")}` : "";
}
function scanTwoLevelTree(cwd) {
  const resolved = resolve(cwd);
  if (resolved === "/" || resolved === resolve(homedir2())) {
    return "";
  }
  const deadline = Date.now() + SCAN_DEADLINE_MS;
  const lines = [];
  try {
    const entries = readdirSync(resolved).sort();
    for (const name of entries) {
      if (Date.now() > deadline || lines.length >= 24) break;
      if (SKIP_DIRS.has(name)) continue;
      const full = join3(resolved, name);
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
function main() {
  const dataDir = resolveDataDir();
  const settings = loadSettings(dataDir);
  if (!settings.modules.fastTools) {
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
  if (!cwd || !existsSync3(cwd)) {
    process.stdout.write("{}\n");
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
    summary: `\u6CE8\u5165\u5DE5\u4F5C\u533A\u542F\u52A8\u5FEB\u7167 (${Buffer.byteLength(message, "utf8")}B)`,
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
