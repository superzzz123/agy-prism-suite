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
function isPrismThemeMode(val) {
  return typeof val === "string" && THEME_BY_ID.has(val);
}

// src/shared/settings.ts
var DEFAULT_AGY_FAST_REPO = "https://github.com/INK-Q/agy-fast.git";
var DEFAULT_AUTO_TITLE_MODEL = "gemini-3.8-flash";
var DEFAULT_MASCOT_MODEL = "auto";
var DEFAULT_MASCOT_EFFORT = "low";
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
    autoRelaunchCdp: true,
    theme: true,
    vial: true,
    mascot: true,
    mascotSpecies: "prism-sprite",
    mascotDuo: false,
    mascotRoster: ["prism-sprite"],
    mascotModel: DEFAULT_MASCOT_MODEL,
    mascotEffort: DEFAULT_MASCOT_EFFORT,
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
  if (isPrismThemeMode(val)) return val;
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
var MAX_MASCOT_ROSTER = 6;
var ALL_MASCOT_SPECIES = [
  "prism-sprite",
  "quantum-fox",
  "astro-owl",
  "crystal-slime",
  "nebula-cat",
  "cyber-shiba",
  "aurora-dragon",
  "star-bunny"
];
function isMascotSpecies(val) {
  return typeof val === "string" && ALL_MASCOT_SPECIES.includes(val);
}
function normalizeMascotSpecies(val) {
  if (isMascotSpecies(val)) return val;
  return DEFAULT_SETTINGS.layer2Cdp.mascotSpecies;
}
function pickNextMascotSpecies(primary) {
  const idx = ALL_MASCOT_SPECIES.indexOf(primary);
  return ALL_MASCOT_SPECIES[(idx + 1) % ALL_MASCOT_SPECIES.length];
}
function normalizeMascotRoster(rawRoster, fallbackSpecies, fallbackDuo) {
  if (Array.isArray(rawRoster)) {
    const out = [];
    for (const item of rawRoster) {
      if (!isMascotSpecies(item) || out.includes(item)) continue;
      out.push(item);
      if (out.length >= MAX_MASCOT_ROSTER) break;
    }
    if (out.length > 0) return out;
  }
  return fallbackDuo ? [fallbackSpecies, pickNextMascotSpecies(fallbackSpecies)] : [fallbackSpecies];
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
function normalizeMascotModel(val) {
  if (typeof val === "string") {
    const cleaned = val.trim().slice(0, 120);
    if (!cleaned || cleaned.toLowerCase() === "auto") return DEFAULT_MASCOT_MODEL;
    if (/^[a-zA-Z0-9._:/-]+$/.test(cleaned)) return cleaned;
  }
  return DEFAULT_MASCOT_MODEL;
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
    layer2Cdp: (() => {
      const fallbackSpecies = normalizeMascotSpecies(l2.mascotSpecies);
      const fallbackDuo = typeof l2.mascotDuo === "boolean" ? l2.mascotDuo : DEFAULT_SETTINGS.layer2Cdp.mascotDuo;
      const mascotRoster = normalizeMascotRoster(l2.mascotRoster, fallbackSpecies, fallbackDuo);
      return {
        enabled: typeof l2.enabled === "boolean" ? l2.enabled : DEFAULT_SETTINGS.layer2Cdp.enabled,
        autoRelaunchCdp: typeof l2.autoRelaunchCdp === "boolean" ? l2.autoRelaunchCdp : DEFAULT_SETTINGS.layer2Cdp.autoRelaunchCdp,
        theme: typeof l2.theme === "boolean" ? l2.theme : DEFAULT_SETTINGS.layer2Cdp.theme,
        vial: typeof l2.vial === "boolean" ? l2.vial : DEFAULT_SETTINGS.layer2Cdp.vial,
        mascot: typeof l2.mascot === "boolean" ? l2.mascot : DEFAULT_SETTINGS.layer2Cdp.mascot,
        mascotSpecies: mascotRoster[0],
        mascotDuo: mascotRoster.length >= 2,
        mascotRoster,
        mascotModel: normalizeMascotModel(l2.mascotModel),
        mascotEffort: normalizeAutoTitleEffort(l2.mascotEffort),
        taskProgress: typeof l2.taskProgress === "boolean" ? l2.taskProgress : DEFAULT_SETTINGS.layer2Cdp.taskProgress,
        unreadBadge: typeof l2.unreadBadge === "boolean" ? l2.unreadBadge : DEFAULT_SETTINGS.layer2Cdp.unreadBadge,
        codeFold: typeof l2.codeFold === "boolean" ? l2.codeFold : DEFAULT_SETTINGS.layer2Cdp.codeFold,
        effortSlider: typeof l2.effortSlider === "boolean" ? l2.effortSlider : DEFAULT_SETTINGS.layer2Cdp.effortSlider,
        contextMenuBtw: typeof l2.contextMenuBtw === "boolean" ? l2.contextMenuBtw : DEFAULT_SETTINGS.layer2Cdp.contextMenuBtw
      };
    })()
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
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true
    }).trim();
    const statusLines = execFileSync("git", [...baseArgs, "status", "--short"], {
      cwd,
      encoding: "utf8",
      timeout: 700,
      env,
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true
    }).split("\n").filter((l) => l.trim().length > 0);
    const logLines = execFileSync("git", [...baseArgs, "log", "-n", "3", "--oneline"], {
      cwd,
      encoding: "utf8",
      timeout: 700,
      env,
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true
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
  const res = spawnSync(process.execPath, [upstreamScript], {
    input: rawStdin,
    encoding: "utf8",
    timeout: 3200,
    maxBuffer: 256 * 1024,
    windowsHide: true,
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
  if (process.env.PRISM_MASCOT_WORKER === "1" || process.env.PRISM_TITLE_WORKER === "1") {
    process.stdout.write("{}\n");
    return;
  }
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
