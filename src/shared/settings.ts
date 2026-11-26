import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { PluginSettings, PrismThemeMode } from './types.js';

export const DEFAULT_SETTINGS: PluginSettings = {
  version: 1,
  appearance: {
    theme: 'obsidian',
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
  if (val === 'obsidian' || val === 'crystal' || val === 'host') return val;
  return DEFAULT_SETTINGS.appearance.theme;
}

export function mergeSettings(raw: unknown): PluginSettings {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const app = obj.appearance && typeof obj.appearance === 'object'
    ? (obj.appearance as Record<string, unknown>)
    : {};
  const mod = obj.modules && typeof obj.modules === 'object'
    ? (obj.modules as Record<string, unknown>)
    : {};
  const q = obj.quota && typeof obj.quota === 'object'
    ? (obj.quota as Record<string, unknown>)
    : {};
  const l2 = obj.layer2Cdp && typeof obj.layer2Cdp === 'object'
    ? (obj.layer2Cdp as Record<string, unknown>)
    : {};

  return {
    version: 1,
    appearance: {
      theme: normalizeTheme(app.theme),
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
      autoTitle: typeof mod.autoTitle === 'boolean' ? mod.autoTitle : DEFAULT_SETTINGS.modules.autoTitle,
      fastTools: typeof mod.fastTools === 'boolean' ? mod.fastTools : DEFAULT_SETTINGS.modules.fastTools,
      sessionSearch: typeof mod.sessionSearch === 'boolean' ? mod.sessionSearch : DEFAULT_SETTINGS.modules.sessionSearch,
      compactRehydrate: typeof mod.compactRehydrate === 'boolean' ? mod.compactRehydrate : DEFAULT_SETTINGS.modules.compactRehydrate
    },
    quota: {
      foregroundIntervalSec: clampInt(q.foregroundIntervalSec, DEFAULT_SETTINGS.quota.foregroundIntervalSec, 30, 300),
      backgroundIntervalSec: clampInt(q.backgroundIntervalSec, DEFAULT_SETTINGS.quota.backgroundIntervalSec, 60, 600),
      lowThresholdPercent: clampInt(q.lowThresholdPercent, DEFAULT_SETTINGS.quota.lowThresholdPercent, 5, 50)
    },
    layer2Cdp: {
      enabled: typeof l2.enabled === 'boolean' ? l2.enabled : DEFAULT_SETTINGS.layer2Cdp.enabled,
      theme: typeof l2.theme === 'boolean' ? l2.theme : DEFAULT_SETTINGS.layer2Cdp.theme,
      vial: typeof l2.vial === 'boolean' ? l2.vial : DEFAULT_SETTINGS.layer2Cdp.vial,
      mascot: typeof l2.mascot === 'boolean' ? l2.mascot : DEFAULT_SETTINGS.layer2Cdp.mascot,
      effortSlider: typeof l2.effortSlider === 'boolean' ? l2.effortSlider : DEFAULT_SETTINGS.layer2Cdp.effortSlider,
      contextMenuBtw: typeof l2.contextMenuBtw === 'boolean' ? l2.contextMenuBtw : DEFAULT_SETTINGS.layer2Cdp.contextMenuBtw
    }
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
  const next = mergeSettings({
    appearance: {
      ...current.appearance,
      ...(patchObj.appearance && typeof patchObj.appearance === 'object' ? patchObj.appearance : {})
    },
    modules: {
      ...current.modules,
      ...(patchObj.modules && typeof patchObj.modules === 'object' ? patchObj.modules : {})
    },
    quota: {
      ...current.quota,
      ...(patchObj.quota && typeof patchObj.quota === 'object' ? patchObj.quota : {})
    },
    layer2Cdp: {
      ...current.layer2Cdp,
      ...(patchObj.layer2Cdp && typeof patchObj.layer2Cdp === 'object' ? patchObj.layer2Cdp : {})
    }
  });

  const filePath = join(dataDir, 'settings.json');
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmpPath, `${JSON.stringify(next, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  renameSync(tmpPath, filePath);
  return next;
}
