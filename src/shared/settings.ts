import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isPrismThemeMode } from './themes.js';
import type {
  AutoTitleEffort,
  FastEditsFormatMode,
  FastToolLoadingMode,
  FastUpstreamChannel,
  MascotSpecies,
  PluginSettings,
  PrismAccentPreset,
  PrismMotionLevel,
  PrismThemeMode
} from './types.js';

export const DEFAULT_AGY_FAST_REPO = 'https://github.com/INK-Q/agy-fast.git';
export const DEFAULT_AUTO_TITLE_MODEL = 'gemini-3.8-flash';
export const DEFAULT_MASCOT_MODEL = 'auto';
export const DEFAULT_MASCOT_EFFORT: AutoTitleEffort = 'low';

export const DEFAULT_SETTINGS: PluginSettings = {
  version: 1,
  appearance: {
    theme: 'obsidian',
    motionLevel: 'full',
    accentPreset: 'prism',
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
    effort: 'low',
    respectManualRename: true,
    avoidSiblingDuplicate: true,
    customPrompt: ''
  },
  fastSuite: {
    enabled: true,
    sessionSnapshot: true,
    toolLoading: 'eager',
    editsFormat: 'auto',
    upstreamRepo: DEFAULT_AGY_FAST_REPO,
    upstreamChannel: 'release',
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
    locale: 'zh-CN',
    translateHostUi: true,
    translatePluginUi: true
  },
  defaultModel: {
    enabled: false,
    modelLabel: '',
    effort: 'High',
    elementSymbol: ''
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
    mascotSpecies: 'prism-sprite',
    mascotDuo: false,
    mascotRoster: ['prism-sprite'],
    mascotModel: DEFAULT_MASCOT_MODEL,
    mascotEffort: DEFAULT_MASCOT_EFFORT,
    taskProgress: true,
    unreadBadge: true,
    codeFold: false,
    effortSlider: true,
    contextMenuBtw: true
  }
};

export function resolveDataDir(explicitDir?: string): string {
  const fromArg = explicitDir?.trim();
  if (fromArg && !fromArg.includes('${PLUGIN_DATA}')) {
    return fromArg;
  }
  const fromEnv = process.env.PLUGIN_DATA?.trim();
  if (fromEnv && !fromEnv.includes('${PLUGIN_DATA}')) {
    return fromEnv;
  }
  return join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-prism-suite');
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function normalizeTheme(val: unknown): PrismThemeMode {
  if (isPrismThemeMode(val)) return val;
  return DEFAULT_SETTINGS.appearance.theme;
}

function normalizeMotionLevel(val: unknown): PrismMotionLevel {
  if (val === 'full' || val === 'subtle' || val === 'off') return val;
  return DEFAULT_SETTINGS.appearance.motionLevel;
}

function normalizeAccentPreset(val: unknown): PrismAccentPreset {
  if (val === 'prism' || val === 'iris' || val === 'amber' || val === 'cobalt' || val === 'model') return val;
  return DEFAULT_SETTINGS.appearance.accentPreset;
}

export const MAX_MASCOT_ROSTER = 3;
export const ALL_MASCOT_SPECIES: readonly MascotSpecies[] = [
  'prism-sprite',
  'quantum-fox',
  'astro-owl',
  'crystal-slime',
  'nebula-cat',
  'cyber-shiba',
  'aurora-dragon',
  'star-bunny'
];

function isMascotSpecies(val: unknown): val is MascotSpecies {
  return typeof val === 'string' && (ALL_MASCOT_SPECIES as readonly string[]).includes(val);
}

export function normalizeMascotSpecies(val: unknown): MascotSpecies {
  if (isMascotSpecies(val)) return val;
  return DEFAULT_SETTINGS.layer2Cdp.mascotSpecies;
}

function pickNextMascotSpecies(primary: MascotSpecies): MascotSpecies {
  const idx = ALL_MASCOT_SPECIES.indexOf(primary);
  return ALL_MASCOT_SPECIES[(idx + 1) % ALL_MASCOT_SPECIES.length];
}

export function normalizeMascotRoster(
  rawRoster: unknown,
  fallbackSpecies: MascotSpecies,
  fallbackDuo: boolean
): MascotSpecies[] {
  if (Array.isArray(rawRoster)) {
    const out: MascotSpecies[] = [];
    for (const item of rawRoster) {
      if (!isMascotSpecies(item) || out.includes(item)) continue;
      out.push(item);
      if (out.length >= MAX_MASCOT_ROSTER) break;
    }
    if (out.length > 0) return out;
  }
  return fallbackDuo ? [fallbackSpecies, pickNextMascotSpecies(fallbackSpecies)] : [fallbackSpecies];
}

function normalizeToolLoading(val: unknown): FastToolLoadingMode {
  return val === 'lazy' ? 'lazy' : 'eager';
}

function normalizeEditsFormat(val: unknown): FastEditsFormatMode {
  if (val === 'array' || val === 'string' || val === 'auto') return val;
  return 'auto';
}

function normalizeChannel(val: unknown): FastUpstreamChannel {
  return val === 'main' ? 'main' : 'release';
}

function normalizeRepoUrl(val: unknown): string {
  if (typeof val === 'string' && /^(https?:\/\/|git@|file:\/\/)/.test(val.trim())) {
    return val.trim();
  }
  return DEFAULT_AGY_FAST_REPO;
}

function normalizeAutoTitleEffort(val: unknown): AutoTitleEffort {
  if (val === 'low' || val === 'medium' || val === 'high' || val === 'xhigh') return val;
  return 'low';
}

function normalizeAutoTitleModel(val: unknown): string {
  if (typeof val === 'string') {
    const cleaned = val.trim().slice(0, 120);
    if (cleaned && /^[a-zA-Z0-9._:/-]+$/.test(cleaned)) return cleaned;
  }
  return DEFAULT_AUTO_TITLE_MODEL;
}

function normalizeMascotModel(val: unknown): string {
  if (typeof val === 'string') {
    const cleaned = val.trim().slice(0, 120);
    if (!cleaned || cleaned.toLowerCase() === 'auto') return DEFAULT_MASCOT_MODEL;
    if (/^[a-zA-Z0-9._:/-]+$/.test(cleaned)) return cleaned;
  }
  return DEFAULT_MASCOT_MODEL;
}

function normalizeCustomPrompt(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.slice(0, 8000);
}

function normalizeLocaleCode(val: unknown): string {
  if (typeof val === 'string') {
    const cleaned = val.trim().slice(0, 24);
    if (/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{2,8})*$/.test(cleaned)) {
      return cleaned;
    }
  }
  return DEFAULT_SETTINGS.localization.locale;
}

export function mergeSettings(raw: unknown): PluginSettings {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const app = obj.appearance && typeof obj.appearance === 'object'
    ? (obj.appearance as Record<string, unknown>)
    : {};
  const mod = obj.modules && typeof obj.modules === 'object'
    ? (obj.modules as Record<string, unknown>)
    : {};
  const atRaw = obj.autoTitle && typeof obj.autoTitle === 'object'
    ? (obj.autoTitle as Record<string, unknown>)
    : {};
  const fsRaw = obj.fastSuite && typeof obj.fastSuite === 'object'
    ? (obj.fastSuite as Record<string, unknown>)
    : {};
  const fsToolsRaw = fsRaw.tools && typeof fsRaw.tools === 'object'
    ? (fsRaw.tools as Record<string, unknown>)
    : {};
  const locRaw = obj.localization && typeof obj.localization === 'object'
    ? (obj.localization as Record<string, unknown>)
    : {};
  const dmRaw = obj.defaultModel && typeof obj.defaultModel === 'object'
    ? (obj.defaultModel as Record<string, unknown>)
    : {};
  const q = obj.quota && typeof obj.quota === 'object'
    ? (obj.quota as Record<string, unknown>)
    : {};
  const l2 = obj.layer2Cdp && typeof obj.layer2Cdp === 'object'
    ? (obj.layer2Cdp as Record<string, unknown>)
    : {};

  // 与旧字段 modules.fastTools / modules.autoTitle 保持双向兼容
  const hasModFast = typeof mod.fastTools === 'boolean';
  const hasSuiteEnabled = typeof fsRaw.enabled === 'boolean';
  const fastEnabled = hasSuiteEnabled
    ? (fsRaw.enabled as boolean)
    : hasModFast
      ? (mod.fastTools as boolean)
      : DEFAULT_SETTINGS.modules.fastTools;

  const hasModTitle = typeof mod.autoTitle === 'boolean';
  const hasAutoTitleEnabled = typeof atRaw.enabled === 'boolean';
  const autoTitleEnabled = hasAutoTitleEnabled
    ? (atRaw.enabled as boolean)
    : hasModTitle
      ? (mod.autoTitle as boolean)
      : DEFAULT_SETTINGS.modules.autoTitle;

  return {
    version: 1,
    appearance: {
      theme: normalizeTheme(app.theme),
      motionLevel: normalizeMotionLevel(app.motionLevel),
      accentPreset: normalizeAccentPreset(app.accentPreset),
      vialAnimation: typeof app.vialAnimation === 'boolean'
        ? app.vialAnimation
        : DEFAULT_SETTINGS.appearance.vialAnimation,
      compactDensity: typeof app.compactDensity === 'boolean'
        ? app.compactDensity
        : DEFAULT_SETTINGS.appearance.compactDensity
    },
    modules: {
      quotaMonitor: typeof mod.quotaMonitor === 'boolean' ? mod.quotaMonitor : DEFAULT_SETTINGS.modules.quotaMonitor,
      usageDashboard: typeof mod.usageDashboard === 'boolean' ? mod.usageDashboard : DEFAULT_SETTINGS.modules.usageDashboard,
      autoTitle: autoTitleEnabled,
      fastTools: fastEnabled,
      sessionSearch: typeof mod.sessionSearch === 'boolean' ? mod.sessionSearch : DEFAULT_SETTINGS.modules.sessionSearch,
      compactRehydrate: typeof mod.compactRehydrate === 'boolean' ? mod.compactRehydrate : DEFAULT_SETTINGS.modules.compactRehydrate
    },
    autoTitle: {
      enabled: autoTitleEnabled,
      model: normalizeAutoTitleModel(atRaw.model),
      effort: normalizeAutoTitleEffort(atRaw.effort),
      respectManualRename: typeof atRaw.respectManualRename === 'boolean'
        ? atRaw.respectManualRename
        : DEFAULT_SETTINGS.autoTitle.respectManualRename,
      avoidSiblingDuplicate: typeof atRaw.avoidSiblingDuplicate === 'boolean'
        ? atRaw.avoidSiblingDuplicate
        : DEFAULT_SETTINGS.autoTitle.avoidSiblingDuplicate,
      customPrompt: normalizeCustomPrompt(atRaw.customPrompt)
    },
    fastSuite: {
      enabled: fastEnabled,
      sessionSnapshot: typeof fsRaw.sessionSnapshot === 'boolean'
        ? fsRaw.sessionSnapshot
        : DEFAULT_SETTINGS.fastSuite.sessionSnapshot,
      toolLoading: normalizeToolLoading(fsRaw.toolLoading),
      editsFormat: normalizeEditsFormat(fsRaw.editsFormat),
      upstreamRepo: normalizeRepoUrl(fsRaw.upstreamRepo),
      upstreamChannel: normalizeChannel(fsRaw.upstreamChannel),
      tools: {
        batchSearch: typeof fsToolsRaw.batchSearch === 'boolean' ? fsToolsRaw.batchSearch : DEFAULT_SETTINGS.fastSuite.tools.batchSearch,
        applyEdits: typeof fsToolsRaw.applyEdits === 'boolean' ? fsToolsRaw.applyEdits : DEFAULT_SETTINGS.fastSuite.tools.applyEdits,
        quickOutline: typeof fsToolsRaw.quickOutline === 'boolean' ? fsToolsRaw.quickOutline : DEFAULT_SETTINGS.fastSuite.tools.quickOutline,
        readSlices: typeof fsToolsRaw.readSlices === 'boolean' ? fsToolsRaw.readSlices : DEFAULT_SETTINGS.fastSuite.tools.readSlices,
        runChecks: typeof fsToolsRaw.runChecks === 'boolean' ? fsToolsRaw.runChecks : DEFAULT_SETTINGS.fastSuite.tools.runChecks
      }
    },
    localization: {
      enabled: typeof locRaw.enabled === 'boolean' ? locRaw.enabled : DEFAULT_SETTINGS.localization.enabled,
      locale: normalizeLocaleCode(locRaw.locale),
      translateHostUi: typeof locRaw.translateHostUi === 'boolean'
        ? locRaw.translateHostUi
        : DEFAULT_SETTINGS.localization.translateHostUi,
      translatePluginUi: typeof locRaw.translatePluginUi === 'boolean'
        ? locRaw.translatePluginUi
        : DEFAULT_SETTINGS.localization.translatePluginUi
    },
    defaultModel: {
      enabled: typeof dmRaw.enabled === 'boolean' ? dmRaw.enabled : DEFAULT_SETTINGS.defaultModel.enabled,
      modelLabel: typeof dmRaw.modelLabel === 'string' ? dmRaw.modelLabel.trim().slice(0, 120) : '',
      effort: typeof dmRaw.effort === 'string' && dmRaw.effort.trim() ? dmRaw.effort.trim().slice(0, 32) : 'High',
      elementSymbol: typeof dmRaw.elementSymbol === 'string' ? dmRaw.elementSymbol.trim().slice(0, 8) : ''
    },
    quota: {
      foregroundIntervalSec: clampInt(q.foregroundIntervalSec, DEFAULT_SETTINGS.quota.foregroundIntervalSec, 30, 300),
      backgroundIntervalSec: clampInt(q.backgroundIntervalSec, DEFAULT_SETTINGS.quota.backgroundIntervalSec, 60, 600),
      lowThresholdPercent: clampInt(q.lowThresholdPercent, DEFAULT_SETTINGS.quota.lowThresholdPercent, 5, 50)
    },
    layer2Cdp: (() => {
      const fallbackSpecies = normalizeMascotSpecies(l2.mascotSpecies);
      const fallbackDuo = typeof l2.mascotDuo === 'boolean' ? l2.mascotDuo : DEFAULT_SETTINGS.layer2Cdp.mascotDuo;
      const mascotRoster = normalizeMascotRoster(l2.mascotRoster, fallbackSpecies, fallbackDuo);
      return {
        enabled: typeof l2.enabled === 'boolean' ? l2.enabled : DEFAULT_SETTINGS.layer2Cdp.enabled,
        autoRelaunchCdp:
          typeof l2.autoRelaunchCdp === 'boolean' ? l2.autoRelaunchCdp : DEFAULT_SETTINGS.layer2Cdp.autoRelaunchCdp,
        theme: typeof l2.theme === 'boolean' ? l2.theme : DEFAULT_SETTINGS.layer2Cdp.theme,
        vial: typeof l2.vial === 'boolean' ? l2.vial : DEFAULT_SETTINGS.layer2Cdp.vial,
        mascot: typeof l2.mascot === 'boolean' ? l2.mascot : DEFAULT_SETTINGS.layer2Cdp.mascot,
        mascotSpecies: mascotRoster[0],
        mascotDuo: mascotRoster.length >= 2,
        mascotRoster,
        mascotModel: normalizeMascotModel(l2.mascotModel),
        mascotEffort: normalizeAutoTitleEffort(l2.mascotEffort),
        taskProgress: typeof l2.taskProgress === 'boolean' ? l2.taskProgress : DEFAULT_SETTINGS.layer2Cdp.taskProgress,
        unreadBadge: typeof l2.unreadBadge === 'boolean' ? l2.unreadBadge : DEFAULT_SETTINGS.layer2Cdp.unreadBadge,
        codeFold: typeof l2.codeFold === 'boolean' ? l2.codeFold : DEFAULT_SETTINGS.layer2Cdp.codeFold,
        effortSlider: typeof l2.effortSlider === 'boolean' ? l2.effortSlider : DEFAULT_SETTINGS.layer2Cdp.effortSlider,
        contextMenuBtw: typeof l2.contextMenuBtw === 'boolean' ? l2.contextMenuBtw : DEFAULT_SETTINGS.layer2Cdp.contextMenuBtw
      };
    })()
  };
}

export function loadSettings(dataDir: string): PluginSettings {
  const filePath = join(dataDir, 'settings.json');
  try {
    if (!existsSync(filePath)) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    return mergeSettings(parsed);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(dataDir: string, patch: Partial<PluginSettings> | Record<string, unknown>): PluginSettings {
  mkdirSync(dataDir, { recursive: true });
  const current = loadSettings(dataDir);
  const patchObj = patch as Record<string, unknown>;
  const patchMod = patchObj.modules && typeof patchObj.modules === 'object'
    ? (patchObj.modules as Record<string, unknown>)
    : {};
  const patchAutoTitle = patchObj.autoTitle && typeof patchObj.autoTitle === 'object'
    ? (patchObj.autoTitle as Record<string, unknown>)
    : {};
  const patchFast = patchObj.fastSuite && typeof patchObj.fastSuite === 'object'
    ? (patchObj.fastSuite as Record<string, unknown>)
    : {};
  const patchFastTools = patchFast.tools && typeof patchFast.tools === 'object'
    ? (patchFast.tools as Record<string, unknown>)
    : {};

  // 保证 modules.fastTools <-> fastSuite.enabled 及 modules.autoTitle <-> autoTitle.enabled 双向同步
  let resolvedFastEnabled = current.fastSuite.enabled;
  if (typeof patchFast.enabled === 'boolean') {
    resolvedFastEnabled = patchFast.enabled;
  } else if (typeof patchMod.fastTools === 'boolean') {
    resolvedFastEnabled = patchMod.fastTools;
  }

  let resolvedAutoTitleEnabled = current.autoTitle.enabled;
  if (typeof patchAutoTitle.enabled === 'boolean') {
    resolvedAutoTitleEnabled = patchAutoTitle.enabled;
  } else if (typeof patchMod.autoTitle === 'boolean') {
    resolvedAutoTitleEnabled = patchMod.autoTitle;
  }

  const next = mergeSettings({
    appearance: {
      ...current.appearance,
      ...(patchObj.appearance && typeof patchObj.appearance === 'object' ? patchObj.appearance : {})
    },
    modules: {
      ...current.modules,
      ...patchMod,
      autoTitle: resolvedAutoTitleEnabled,
      fastTools: resolvedFastEnabled
    },
    autoTitle: {
      ...current.autoTitle,
      ...patchAutoTitle,
      enabled: resolvedAutoTitleEnabled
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
    localization: {
      ...current.localization,
      ...(patchObj.localization && typeof patchObj.localization === 'object' ? patchObj.localization : {})
    },
    defaultModel: {
      ...current.defaultModel,
      ...(patchObj.defaultModel && typeof patchObj.defaultModel === 'object' ? patchObj.defaultModel : {})
    },
    quota: {
      ...current.quota,
      ...(patchObj.quota && typeof patchObj.quota === 'object' ? patchObj.quota : {})
    },
    layer2Cdp: (() => {
      const patchL2 =
        patchObj.layer2Cdp && typeof patchObj.layer2Cdp === 'object'
          ? (patchObj.layer2Cdp as Record<string, unknown>)
          : {};
      const mergedL2: Record<string, unknown> = {
        ...current.layer2Cdp,
        ...patchL2
      };
      // 兼容旧调用仅更新 mascotSpecies / mascotDuo 而未传 mascotRoster 的场景
      if (!Array.isArray(patchL2.mascotRoster) && (patchL2.mascotSpecies !== undefined || typeof patchL2.mascotDuo === 'boolean')) {
        const nextPrimary = normalizeMascotSpecies(
          patchL2.mascotSpecies !== undefined ? patchL2.mascotSpecies : current.layer2Cdp.mascotSpecies
        );
        const curRoster = current.layer2Cdp.mascotRoster;
        if (typeof patchL2.mascotDuo === 'boolean') {
          if (patchL2.mascotDuo) {
            const partner = curRoster.find((sp) => sp !== nextPrimary) ?? pickNextMascotSpecies(nextPrimary);
            mergedL2.mascotRoster = [nextPrimary, partner];
          } else {
            mergedL2.mascotRoster = [nextPrimary];
          }
        } else {
          const rest = curRoster.filter((sp) => sp !== nextPrimary);
          mergedL2.mascotRoster = [nextPrimary, ...rest].slice(0, Math.max(1, curRoster.length));
        }
      }
      return mergedL2;
    })()
  });

  const filePath = join(dataDir, 'settings.json');
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmpPath, `${JSON.stringify(next, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  renameSync(tmpPath, filePath);
  return next;
}
