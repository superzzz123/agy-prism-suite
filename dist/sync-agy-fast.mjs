#!/usr/bin/env node


// src/cli/sync-agy-fast.ts
import { dirname as dirname2, resolve as resolve2 } from "node:path";
import { fileURLToPath } from "node:url";

// src/core/agy-fast-sync.ts
import { createHash } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";

// src/shared/themes.ts
var PRISM_THEME_SPECS = [
  // ===== 精选浅色主题（5 套） =====
  {
    id: "crystal",
    scheme: "light",
    name: "\u51B0\u5DDD\u7409\u7483",
    nameTw: "\u51B0\u5DDD\u7409\u7483",
    nameEn: "Glacier Quartz",
    desc: "\u901A\u900F\u51B7\u767D\u51B0\u84DD\u6D45\u8272",
    swatch: "linear-gradient(135deg,#f4f7fc 0%,#e0f2fe 54%,#0d9488 100%)",
    dots: ["#f4f7fc", "#ffffff", "#0d9488"],
    popover: {
      panelBg: "rgba(255, 255, 255, 0.985)",
      cardBg: "#f6f9fd",
      subCardBg: "#ffffff",
      border: "rgba(148, 163, 184, 0.28)",
      borderSub: "rgba(148, 163, 184, 0.19)",
      text: "#0f172a",
      muted: "#5b6b82",
      hoverBg: "rgba(15, 23, 42, 0.045)",
      trackBg: "rgba(15, 23, 42, 0.08)",
      indigo: "#0d9488",
      rim: "linear-gradient(90deg, transparent 8%, rgba(14, 165, 233, 0.48) 50%, transparent 92%)",
      theadBg: "#f3f7fc",
      heatEmptyBg: "#e6ecf5",
      heatEmptyBorder: "rgba(100, 116, 139, 0.24)"
    }
  },
  {
    id: "paper",
    scheme: "light",
    name: "\u6696\u7EB8\u4E66\u5377",
    nameTw: "\u6696\u7D19\u66F8\u5377",
    nameEn: "Flexoki Paper",
    desc: "\u7C73\u767D\u7F8A\u76AE\u7EB8\u6696\u8C03\u62A4\u773C",
    swatch: "linear-gradient(135deg,#faf7f0 0%,#efe7d6 54%,#24837b 100%)",
    dots: ["#faf7f0", "#fffdf8", "#24837b"],
    popover: {
      panelBg: "rgba(253, 250, 243, 0.985)",
      cardBg: "#f4efe3",
      subCardBg: "#fffdf8",
      border: "rgba(92, 80, 62, 0.22)",
      borderSub: "rgba(92, 80, 62, 0.13)",
      text: "#23201c",
      muted: "#665e52",
      hoverBg: "rgba(65, 53, 36, 0.05)",
      trackBg: "rgba(65, 53, 36, 0.09)",
      indigo: "#24837b",
      rim: "linear-gradient(90deg, transparent 8%, rgba(188, 82, 21, 0.42) 50%, transparent 92%)",
      theadBg: "#f1ebe0",
      heatEmptyBg: "#ebe4d5",
      heatEmptyBorder: "rgba(92, 80, 62, 0.22)"
    }
  },
  {
    id: "latte",
    scheme: "light",
    name: "\u62FF\u94C1\u67D4\u96FE",
    nameTw: "\u62FF\u9435\u67D4\u9727",
    nameEn: "Catppuccin Latte",
    desc: "\u67D4\u548C\u5976\u6CB9\u7C89\u5F69\u84DD\u7D2B",
    swatch: "linear-gradient(135deg,#eff1f5 0%,#dce0e8 50%,#1e66f5 78%,#8839ef 100%)",
    dots: ["#eff1f5", "#fafbfd", "#1e66f5"],
    popover: {
      panelBg: "rgba(248, 249, 252, 0.985)",
      cardBg: "#eff1f5",
      subCardBg: "#ffffff",
      border: "rgba(76, 79, 105, 0.20)",
      borderSub: "rgba(76, 79, 105, 0.12)",
      text: "#4c4f69",
      muted: "#6c6f85",
      hoverBg: "rgba(76, 79, 105, 0.055)",
      trackBg: "rgba(76, 79, 105, 0.10)",
      indigo: "#1e66f5",
      rim: "linear-gradient(90deg, transparent 8%, rgba(136, 57, 239, 0.44) 50%, transparent 92%)",
      theadBg: "#e8ebf1",
      heatEmptyBg: "#e4e8f0",
      heatEmptyBorder: "rgba(76, 79, 105, 0.22)"
    }
  },
  {
    id: "dawn",
    scheme: "light",
    name: "\u73AB\u7470\u6668\u66E6",
    nameTw: "\u73AB\u7470\u6668\u66E6",
    nameEn: "Ros\xE9 Pine Dawn",
    desc: "\u4F4E\u9971\u548C\u67D4\u7C89\u66AE\u7D2B\u96C5\u81F4",
    swatch: "linear-gradient(135deg,#faf4ed 0%,#f2e9e1 52%,#b4637a 82%,#907aa9 100%)",
    dots: ["#faf4ed", "#fffaf3", "#b4637a"],
    popover: {
      panelBg: "rgba(255, 250, 244, 0.985)",
      cardBg: "#f5eee6",
      subCardBg: "#fffcf8",
      border: "rgba(87, 82, 121, 0.20)",
      borderSub: "rgba(87, 82, 121, 0.12)",
      text: "#464164",
      muted: "#6e6987",
      hoverBg: "rgba(87, 82, 121, 0.05)",
      trackBg: "rgba(87, 82, 121, 0.095)",
      indigo: "#b4637a",
      rim: "linear-gradient(90deg, transparent 8%, rgba(180, 99, 122, 0.45) 50%, transparent 92%)",
      theadBg: "#f2eae1",
      heatEmptyBg: "#eee4db",
      heatEmptyBorder: "rgba(87, 82, 121, 0.21)"
    }
  },
  {
    id: "sage",
    scheme: "light",
    name: "\u9752\u5C9A\u7AF9\u97F5",
    nameTw: "\u9752\u5D50\u7AF9\u97FB",
    nameEn: "Everforest Sage",
    desc: "\u6E05\u96C5\u6DE1\u9752\u68EE\u7CFB\u62A4\u773C",
    swatch: "linear-gradient(135deg,#f2f6ee 0%,#e2ecdc 52%,#2d8659 100%)",
    dots: ["#f2f6ee", "#fafdf7", "#2d8659"],
    popover: {
      panelBg: "rgba(249, 252, 246, 0.985)",
      cardBg: "#ecf2e7",
      subCardBg: "#fcfef9",
      border: "rgba(39, 55, 45, 0.19)",
      borderSub: "rgba(39, 55, 45, 0.11)",
      text: "#27372d",
      muted: "#53675b",
      hoverBg: "rgba(39, 55, 45, 0.05)",
      trackBg: "rgba(39, 55, 45, 0.09)",
      indigo: "#2d8659",
      rim: "linear-gradient(90deg, transparent 8%, rgba(45, 134, 89, 0.44) 50%, transparent 92%)",
      theadBg: "#e7efe1",
      heatEmptyBg: "#e0ebda",
      heatEmptyBorder: "rgba(39, 55, 45, 0.21)"
    }
  },
  // ===== 深邃暗色与自适应主题（5 套） =====
  {
    id: "obsidian",
    scheme: "dark",
    name: "\u661F\u8680\u66DC\u77F3",
    nameTw: "\u661F\u8755\u66DC\u77F3",
    nameEn: "Eclipse Obsidian",
    desc: "\u51B7\u77F3\u58A8\u65D7\u8230\u6697\u8272",
    swatch: "linear-gradient(135deg,#0b0d12 0%,#1a1e28 55%,#2dd4bf 100%)",
    dots: ["#0b0d12", "#1a1e28", "#2dd4bf"],
    popover: {
      panelBg: "rgba(17, 19, 26, 0.98)",
      cardBg: "rgba(255, 255, 255, 0.035)",
      subCardBg: "rgba(255, 255, 255, 0.032)",
      border: "rgba(255, 255, 255, 0.11)",
      borderSub: "rgba(255, 255, 255, 0.072)",
      text: "#eceef2",
      muted: "#949cad",
      hoverBg: "rgba(255, 255, 255, 0.07)",
      trackBg: "rgba(255, 255, 255, 0.09)",
      indigo: "#818cf8",
      rim: "linear-gradient(90deg, transparent 8%, rgba(45, 212, 191, 0.45) 50%, transparent 92%)",
      theadBg: "#181b24",
      heatEmptyBg: "#23283a",
      heatEmptyBorder: "rgba(148, 163, 184, 0.20)"
    }
  },
  {
    id: "pine",
    scheme: "dark",
    name: "\u677E\u70DF\u58A8\u97F5",
    nameTw: "\u677E\u7159\u58A8\u97FB",
    nameEn: "Smoky Pine",
    desc: "\u4F4E\u84DD\u5149\u6696\u70AD\u62A4\u773C",
    swatch: "linear-gradient(135deg,#11100e 0%,#26211a 55%,#f59e0b 100%)",
    dots: ["#11100e", "#221f1b", "#f59e0b"],
    popover: {
      panelBg: "rgba(22, 20, 17, 0.98)",
      cardBg: "rgba(245, 232, 210, 0.04)",
      subCardBg: "rgba(245, 232, 210, 0.034)",
      border: "rgba(245, 232, 210, 0.13)",
      borderSub: "rgba(245, 232, 210, 0.08)",
      text: "#f3ede2",
      muted: "#aba08e",
      hoverBg: "rgba(245, 232, 210, 0.08)",
      trackBg: "rgba(245, 232, 210, 0.10)",
      indigo: "#fbbf24",
      rim: "linear-gradient(90deg, transparent 8%, rgba(245, 158, 11, 0.48) 50%, transparent 92%)",
      theadBg: "#1f1c18",
      heatEmptyBg: "#2d2720",
      heatEmptyBorder: "rgba(245, 232, 210, 0.19)"
    }
  },
  {
    id: "aurora",
    scheme: "dark",
    name: "\u6781\u5149\u5E7B\u5883",
    nameTw: "\u6975\u5149\u5E7B\u5883",
    nameEn: "Aurora Borealis",
    desc: "\u6DF1\u84DD\u591C\u5E55\u6D41\u52A8\u5149\u5E26",
    swatch: "linear-gradient(135deg,#070b16 0%,#1e3a8a 48%,#38bdf8 78%,#a78bfa 100%)",
    dots: ["#070b16", "#151e34", "#38bdf8"],
    popover: {
      panelBg: "rgba(13, 19, 36, 0.98)",
      cardBg: "rgba(148, 187, 255, 0.048)",
      subCardBg: "rgba(148, 187, 255, 0.036)",
      border: "rgba(148, 187, 255, 0.16)",
      borderSub: "rgba(148, 187, 255, 0.10)",
      text: "#edf4ff",
      muted: "#93a7cc",
      hoverBg: "rgba(125, 211, 252, 0.09)",
      trackBg: "rgba(148, 187, 255, 0.12)",
      indigo: "#38bdf8",
      rim: "linear-gradient(90deg, transparent 8%, rgba(56, 189, 248, 0.52) 45%, rgba(167, 139, 250, 0.5) 65%, transparent 92%)",
      theadBg: "#131c32",
      heatEmptyBg: "#1d2946",
      heatEmptyBorder: "rgba(148, 187, 255, 0.22)"
    }
  },
  {
    id: "nord",
    scheme: "dark",
    name: "\u5317\u6B27\u6781\u591C",
    nameTw: "\u5317\u6B50\u6975\u591C",
    nameEn: "Nord Polar Night",
    desc: "\u7ECF\u5178\u51B0\u971C\u96FE\u84DD\u4F4E\u75B2\u52B3",
    swatch: "linear-gradient(135deg,#242933 0%,#3b4252 54%,#88c0d0 100%)",
    dots: ["#242933", "#2e3440", "#88c0d0"],
    popover: {
      panelBg: "rgba(40, 46, 57, 0.985)",
      cardBg: "rgba(236, 239, 244, 0.048)",
      subCardBg: "rgba(236, 239, 244, 0.038)",
      border: "rgba(216, 222, 233, 0.15)",
      borderSub: "rgba(216, 222, 233, 0.09)",
      text: "#eceff4",
      muted: "#aeb9cc",
      hoverBg: "rgba(136, 192, 208, 0.11)",
      trackBg: "rgba(216, 222, 233, 0.12)",
      indigo: "#88c0d0",
      rim: "linear-gradient(90deg, transparent 8%, rgba(136, 192, 208, 0.52) 50%, transparent 92%)",
      theadBg: "#2c3340",
      heatEmptyBg: "#3c4456",
      heatEmptyBorder: "rgba(216, 222, 233, 0.22)"
    }
  },
  {
    id: "host",
    scheme: "auto",
    name: "\u8DDF\u968F\u7CFB\u7EDF",
    nameTw: "\u8DDF\u96A8\u7CFB\u7D71",
    nameEn: "Follow System",
    desc: "\u81EA\u9002\u5E94\u5F53\u524D\u4E3B\u754C\u9762",
    swatch: "linear-gradient(135deg,#0f172a 0%,#0f172a 50%,#f1f5f9 50%,#f1f5f9 100%)",
    dots: ["#0f172a", "#64748b", "#f1f5f9"]
  }
];
var PRISM_THEME_IDS = PRISM_THEME_SPECS.map((t) => t.id);
var THEME_BY_ID = new Map(PRISM_THEME_SPECS.map((t) => [t.id, t]));

// src/shared/settings.ts
var DEFAULT_AGY_FAST_REPO = "https://github.com/INK-Q/agy-fast.git";

// src/core/agy-fast-sync.ts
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
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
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
  mkdirSync(dirname(targetPath), { recursive: true });
  const tmp = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, content, "utf8");
  renameSync(tmp, targetPath);
}
function readAgyFastUpstreamState(pluginRoot2) {
  const vendorDir = resolveVendorDir(pluginRoot2);
  const metaPath = join(vendorDir, "upstream.json");
  const missingFiles = AGY_FAST_REQUIRED_FILES.filter((rel) => !existsSync(join(vendorDir, rel)));
  let meta = {};
  if (existsSync(metaPath)) {
    try {
      meta = JSON.parse(readFileSync(metaPath, "utf8"));
    } catch {
      meta = {};
    }
  }
  return {
    installed: existsSync(metaPath) && missingFiles.length === 0,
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
    env: gitEnv,
    windowsHide: true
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
    const child = spawn(process.execPath, [mcpServerPath], {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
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
  const vendorRulesPath = join(resolveVendorDir(pluginRoot2), "rules", "AGENTS.md");
  const mainRulesPath = resolve(pluginRoot2, "rules", "AGENTS.md");
  if (!existsSync(vendorRulesPath)) return false;
  const upstreamRaw = readFileSync(vendorRulesPath, "utf8");
  const syncedBlock = renderSyncedRulesMarkdown(upstreamRaw, version);
  const headerBase = [
    "# Agy Prism Suite \u8DEF\u7531\u4E0E\u4F53\u9A8C\u89C4\u5219",
    "",
    "\u672C\u63D2\u4EF6\u4E25\u683C\u8FD0\u884C\u5728 Google Antigravity \u5B98\u65B9\u5408\u89C4\u6846\u67B6\u5185\uFF0C\u6574\u5408\u5149\u5B66\u76D1\u63A7\u770B\u677F\uFF08`agy-prism-suite_prism`\uFF09\u4E0E\u6258\u7BA1\u4E0A\u6E38 `INK-Q/agy-fast` \u6279\u91CF\u63D0\u901F\u5957\u4EF6\uFF08`agy-prism-suite_fast`\uFF09\u3002",
    "",
    "## 1. \u9762\u677F\u4E0E\u989D\u5EA6\u67E5\u8BE2",
    "- \u7528\u6237\u8BE2\u95EE\u5B9E\u65F6 5h/7d \u6A21\u578B\u989D\u5EA6\u3001\u4E0A\u4E0B\u6587\u6C34\u4F4D\u300153 \u5468\u70ED\u529B\u56FE\u6216\u5E0C\u671B\u4F7F\u7528 Model Lab \u5143\u7D20\u5468\u671F\u8868\u67E5\u770B\u6A21\u578B\u4F59\u91CF\u65F6\uFF0C\u8C03\u7528 `open_prism_dashboard`\uFF08\u5168\u5C4F\u770B\u677F\uFF09\u3002",
    "- \u5207\u52FF\u731C\u6D4B\u989D\u5EA6\u6216\u7F16\u9020\u6A21\u578B\u5269\u4F59\u6BD4\u4F8B\u3002",
    "- \u82E5\u68C0\u6D4B\u5230 `SessionStart` \u6CE8\u5165\u7684\u542F\u52A8\u5FEB\u7167\uFF08`[agy-fast` \u6216 `[agy-prism-suite startup snapshot]`\uFF09\uFF0C\u76F4\u63A5\u590D\u7528\u5176 Git \u4E0E\u76EE\u5F55\u4FE1\u606F\uFF0C\u52FF\u91CD\u590D\u8FD0\u884C `ls` \u6216 `git status`\u3002",
    ""
  ].join("\n");
  let nextDoc = "";
  if (existsSync(mainRulesPath)) {
    const existing = readFileSync(mainRulesPath, "utf8");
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
async function syncAgyFastUpstream(pluginRoot2, options) {
  const prev = readAgyFastUpstreamState(pluginRoot2);
  const repoUrl = options?.repoUrl?.trim() || prev.repoUrl || DEFAULT_AGY_FAST_REPO;
  const channel = options?.channel || prev.channel || "release";
  const stageDir = mkdtempSync(join(tmpdir(), "agy-fast-sync-"));
  try {
    let sourceDir = "";
    let resolvedVersion = "local";
    let resolvedCommit = "";
    if (options?.fromDir) {
      sourceDir = resolve(options.fromDir);
      if (!existsSync(sourceDir)) {
        throw new Error(`\u672C\u5730\u6E90\u76EE\u5F55\u4E0D\u5B58\u5728\uFF1A${sourceDir}`);
      }
      const pkgPath = join(sourceDir, "plugin.json");
      if (existsSync(pkgPath)) {
        try {
          const manifest = JSON.parse(readFileSync(pkgPath, "utf8"));
          if (manifest.version) resolvedVersion = `v${manifest.version.replace(/^v/, "")}`;
        } catch {
        }
      }
      resolvedCommit = "local-dir";
    } else {
      const remote = await resolveRemoteTarget(repoUrl, channel, options?.ref);
      resolvedVersion = remote.version;
      resolvedCommit = remote.commit;
      sourceDir = join(stageDir, "upstream");
      const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" };
      await execFileAsync(
        "git",
        ["clone", "--depth", "1", "--branch", remote.ref, "--single-branch", repoUrl, sourceDir],
        { timeout: 45e3, maxBuffer: 4e6, env: gitEnv, windowsHide: true }
      );
      try {
        const { stdout } = await execFileAsync("git", ["-C", sourceDir, "rev-parse", "HEAD"], {
          timeout: 5e3,
          env: gitEnv,
          windowsHide: true
        });
        if (stdout.trim()) resolvedCommit = stdout.trim();
      } catch {
      }
    }
    for (const rel of AGY_FAST_REQUIRED_FILES) {
      if (!existsSync(join(sourceDir, rel))) {
        throw new Error(`\u4E0A\u6E38\u7F3A\u5C11\u5FC5\u9700\u6587\u4EF6\uFF1A${rel}`);
      }
    }
    const licenseText = readFileSync(join(sourceDir, "LICENSE"), "utf8");
    if (!/MIT License/i.test(licenseText) || /GNU General Public/i.test(licenseText)) {
      throw new Error("\u4E0A\u6E38 LICENSE \u6821\u9A8C\u672A\u901A\u8FC7\uFF1A\u4EC5\u5141\u8BB8 MIT \u534F\u8BAE\u540C\u6B65");
    }
    const toolsVerified = await smokeTestUpstreamMcp(join(sourceDir, "dist", "mcp-server.mjs"));
    const vendorDir = resolveVendorDir(pluginRoot2);
    const filesHash = {};
    for (const rel of AGY_FAST_REQUIRED_FILES) {
      const srcPath = join(sourceDir, rel);
      const dstPath = join(vendorDir, rel);
      mkdirSync(dirname(dstPath), { recursive: true });
      const tmpDst = `${dstPath}.${process.pid}.tmp`;
      copyFileSync(srcPath, tmpDst);
      renameSync(tmpDst, dstPath);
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
    atomicWriteText(join(vendorDir, "upstream.json"), `${JSON.stringify(meta, null, 2)}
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
    rmSync(stageDir, { recursive: true, force: true });
  }
}

// src/cli/sync-agy-fast.ts
var __dirname = dirname2(fileURLToPath(import.meta.url));
var pluginRoot = resolve2(__dirname, "..");
function parseArgs(argv) {
  let checkOnly = false;
  let ref;
  let repoUrl;
  let channel;
  let fromDir;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") checkOnly = true;
    else if (a === "--ref" && argv[i + 1]) ref = argv[++i];
    else if (a.startsWith("--ref=")) ref = a.slice("--ref=".length);
    else if (a === "--repo" && argv[i + 1]) repoUrl = argv[++i];
    else if (a.startsWith("--repo=")) repoUrl = a.slice("--repo=".length);
    else if (a === "--channel" && argv[i + 1]) channel = argv[++i] === "main" ? "main" : "release";
    else if (a.startsWith("--channel=")) channel = a.slice("--channel=".length) === "main" ? "main" : "release";
    else if (a === "--from-dir" && argv[i + 1]) fromDir = argv[++i];
    else if (a.startsWith("--from-dir=")) fromDir = a.slice("--from-dir=".length);
    else if (a === "--help" || a === "-h") {
      console.log(
        [
          "\u7528\u6CD5: node dist/sync-agy-fast.mjs [\u9009\u9879]",
          "  --check                  \u4EC5\u68C0\u67E5\u4E0A\u6E38\u6700\u65B0\u7248\u672C\uFF0C\u4E0D\u4FEE\u6539\u672C\u5730\u6587\u4EF6",
          "  --channel release|main   \u540C\u6B65\u901A\u9053\uFF08\u9ED8\u8BA4 release \u7A33\u5B9A\u6807\u7B7E\uFF09",
          "  --ref <tag|branch>       \u6307\u5B9A\u540C\u6B65\u7684\u6807\u7B7E\u6216\u5206\u652F\uFF08\u5982 v0.3.2 \u6216 main\uFF09",
          "  --repo <gitUrl>          \u6307\u5B9A\u81EA\u5B9A\u4E49\u4E0A\u6E38\u4ED3\u5E93\u6216\u955C\u50CF\u5730\u5740",
          "  --from-dir <dir>         \u4ECE\u672C\u5730\u5DF2\u514B\u9686\u76EE\u5F55\u79BB\u7EBF\u540C\u6B65\uFF08\u7528\u4E8E\u5185\u7F51\u6216\u6D4B\u8BD5\uFF09"
        ].join("\n")
      );
      process.exit(0);
    }
  }
  return { checkOnly, ref, repoUrl, channel, fromDir };
}
async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.checkOnly) {
    const cur = readAgyFastUpstreamState(pluginRoot);
    const res2 = await checkAgyFastUpstreamUpdate(pluginRoot, {
      repoUrl: opts.repoUrl,
      channel: opts.channel,
      ref: opts.ref
    });
    if (!res2.ok) {
      console.error(`[sync:agy-fast] \u68C0\u67E5\u5931\u8D25: ${res2.error}`);
      process.exit(1);
    }
    console.log(
      `[sync:agy-fast] \u672C\u5730\u7248\u672C: ${cur.version} (${cur.commit.slice(0, 7) || "-"}) | \u4E0A\u6E38\u6700\u65B0: ${res2.latestVersion} (${res2.latestCommit.slice(0, 7) || "-"}) | ${res2.hasUpdate ? "\u6709\u53EF\u7528\u66F4\u65B0" : "\u5DF2\u662F\u6700\u65B0"}`
    );
    return;
  }
  console.log("[sync:agy-fast] \u6B63\u5728\u62C9\u53D6\u5E76\u5192\u70DF\u6821\u9A8C\u4E0A\u6E38 INK-Q/agy-fast...");
  const res = await syncAgyFastUpstream(pluginRoot, {
    repoUrl: opts.repoUrl,
    channel: opts.channel,
    ref: opts.ref,
    fromDir: opts.fromDir
  });
  if (!res.ok) {
    console.error(`[sync:agy-fast] \u540C\u6B65\u5931\u8D25: ${res.error}`);
    process.exit(1);
  }
  console.log(
    `[sync:agy-fast] \u540C\u6B65\u6210\u529F: ${res.previousVersion} -> ${res.newVersion} (${res.commit.slice(0, 7)}) | \u6821\u9A8C\u901A\u8FC7\u5DE5\u5177: ${res.toolsVerified.join(", ")} | \u89C4\u5219\u5DF2\u540C\u6B65: ${res.rulesUpdated}`
  );
}
main().catch((err) => {
  console.error("[sync:agy-fast] \u672A\u9884\u671F\u5F02\u5E38:", err);
  process.exit(1);
});
