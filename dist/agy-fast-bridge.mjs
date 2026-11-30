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
  const res = spawnSync(process.execPath, [upstreamPath, ...cliArgs], {
    stdio: "inherit",
    windowsHide: true,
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
  const child = spawn(process.execPath, [upstreamPath], {
    stdio: ["pipe", "pipe", "inherit"],
    windowsHide: true,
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
