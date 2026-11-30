import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_AUTO_TITLE_RULE_PRESET_ID, isAutoTitleRulePresetId } from './auto-title-preset-ids.js';
import {
  DEFAULT_CONTEXT_BUDGET_HARD_K,
  DEFAULT_CONTEXT_BUDGET_SOFT_K,
  normalizeContextBudgetK
} from './context-budget.js';
import { isAllowedWebhookUrl, normalizeReadonlyCommandCustomPrefixes, redactSecrets } from './security-utils.js';
import { isPrismThemeMode } from './theme-ids.js';

export { normalizeReadonlyCommandCustomPrefixes };
import {
  DEFAULT_AURORA_CUSTOM_COLORS,
  normalizeAuroraColorPreset,
  normalizeAuroraCustomColors
} from './aurora-preset-core.js';
import type {
  AutoTitleEffort,
  AutoTitleRuleMode,
  AutoTitleRulePresetId,
  CliHudStyle,
  FastEditsFormatMode,
  FastToolLoadingMode,
  FastUpstreamChannel,
  MascotSpecies,
  PluginSettings,
  PluginUpdateChannel,
  PrismAccentPreset,
  PrismAuroraPlacement,
  PrismMotionLevel,
  PrismThemeMode,
  QuickSwitcherShortcut,
  ReadonlyCommandPresetId,
  WebhookProvider
} from './types.js';

export const DEFAULT_AGY_FAST_REPO = 'https://github.com/INK-Q/agy-fast.git';
export const DEFAULT_PLUGIN_REPO_URL = 'https://github.com/superzzz123/agy-prism-suite';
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
    ruleMode: 'preset',
    rulePreset: DEFAULT_AUTO_TITLE_RULE_PRESET_ID,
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
  telemetry: {
    cacheTtlEnabled: true,
    cacheTtlOverridesSec: {},
    contextXrayEnabled: true,
    subagentAggregation: true,
    modelConsistencyCheck: true
  },
  notifications: {
    radarEnabled: true,
    stalledThresholdSec: 90,
    soundEnabled: false,
    osNotifyEnabled: false,
    webhookEnabled: false,
    webhookProvider: 'generic',
    webhookUrl: '',
    events: {
      done: true,
      error: true,
      waiting: true,
      stalled: true,
      lowQuota: false
    }
  },
  guardrails: {
    loopWarningEnabled: true,
    sensitiveFileGate: false,
    dangerousCommandGate: false,
    largeReadHint: false,
    preventWholeFileRewrite: false,
    wholeFileRewriteLineLimit: 300,
    ignoreFileReadGate: false,
    retryStormWarningEnabled: true,
    retryStormThreshold: 3,
    readonlyCommandAllowlistEnabled: false,
    readonlyCommandPresets: ['git_read', 'fs_read'],
    readonlyCommandCustomPrefixes: [],
    compactAnchorRulesEnabled: false,
    compactAnchorRules: [],
    contextBudgetWarnEnabled: true,
    contextBudgetSoftK: DEFAULT_CONTEXT_BUDGET_SOFT_K,
    contextBudgetHardK: DEFAULT_CONTEXT_BUDGET_HARD_K
  },
  performance: {
    domTurboEnabled: true,
    antiScrollJumpEnabled: true,
    lowSpecNoBlurMode: false,
    outputCompressionEnabled: true
  },
  workspaceUx: {
    quickLookEnabled: true,
    pathHoverPreviewEnabled: true,
    quickLookSingleClickOpen: false,
    quickSwitcherEnabled: true,
    quickSwitcherShortcut: 'mod+shift+k',
    sidebarBadgesEnabled: true,
    edgeDockEnabled: false,
    taxonomyEnabled: true,
    sidebarTreeEnabled: true,
    dragDropEnabled: true,
    draftVaultEnabled: true,
    promptQueueEnabled: true,
    promptQueueAutoSend: false,
    quoteTrayEnabled: true,
    snippetsEnabled: true
  },
  walUndo: {
    enabled: false,
    maxFileSizeMb: 5,
    maxTotalSizeMb: 100
  },
  cliHud: {
    style: 'prism',
    showQuota: true,
    showCacheTtl: true,
    showContext: true,
    showTps: false
  },
  updates: {
    channel: 'release',
    repoUrl: DEFAULT_PLUGIN_REPO_URL
  },
  layer2Cdp: {
    enabled: false,
    autoRelaunchCdp: true,
    theme: true,
    composerAurora: true,
    auroraPlacement: 'composer',
    auroraBreathing: true,
    auroraColorPreset: 'follow',
    auroraCustomColors: [...DEFAULT_AURORA_CUSTOM_COLORS],
    pointerFx: true,
    nativeEffortBar: true,
    modelHoldHint: true,
    linkInterceptor: true,
    vial: true,
    mascot: true,
    mascotQuickChat: true,
    mascotPrewarm: true,
    mascotSpecies: 'prism-sprite',
    mascotDuo: false,
    mascotRoster: ['prism-sprite'],
    mascotModel: DEFAULT_MASCOT_MODEL,
    mascotEffort: DEFAULT_MASCOT_EFFORT,
    taskProgress: true,
    unreadBadge: true,
    codeFold: false,
    compactLayout: false,
    thoughtSummary: true,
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

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function bool(raw: Record<string, unknown>, key: string, fallback: boolean): boolean {
  return typeof raw[key] === 'boolean' ? (raw[key] as boolean) : fallback;
}

function oneOf<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val) ? (val as T) : fallback;
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function normalizeTheme(val: unknown): PrismThemeMode {
  return isPrismThemeMode(val) ? val : DEFAULT_SETTINGS.appearance.theme;
}

const MOTION_LEVELS: readonly PrismMotionLevel[] = ['full', 'subtle', 'off'];
const ACCENT_PRESETS: readonly PrismAccentPreset[] = ['prism', 'iris', 'amber', 'cobalt', 'model'];
const AURORA_PLACEMENTS: readonly PrismAuroraPlacement[] = ['composer', 'conversation_bottom', 'both'];
const EDITS_FORMATS: readonly FastEditsFormatMode[] = ['array', 'string', 'auto'];
const AUTO_TITLE_EFFORTS: readonly AutoTitleEffort[] = ['low', 'medium', 'high', 'xhigh'];
const CLI_HUD_STYLES: readonly CliHudStyle[] = ['prism', 'minimal', 'ascii'];
const QUICK_SWITCHER_SHORTCUTS: readonly QuickSwitcherShortcut[] = ['mod+shift+k', 'mod+k', 'alt+space'];
const WEBHOOK_PROVIDERS: readonly WebhookProvider[] = [
  'generic', 'feishu', 'wecom', 'dingtalk', 'telegram', 'discord', 'bark'
];

export const MAX_MASCOT_ROSTER = 6;
export const ALL_MASCOT_SPECIES: readonly MascotSpecies[] = [
  'prism-sprite',
  'quantum-fox',
  'astro-owl',
  'crystal-slime',
  'nebula-cat',
  'cyber-shiba',
  'aurora-dragon',
  'star-bunny',
  'quad-star'
];

function isMascotSpecies(val: unknown): val is MascotSpecies {
  return typeof val === 'string' && (ALL_MASCOT_SPECIES as readonly string[]).includes(val);
}

export function normalizeMascotSpecies(val: unknown): MascotSpecies {
  return isMascotSpecies(val) ? val : DEFAULT_SETTINGS.layer2Cdp.mascotSpecies;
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

function normalizePluginRepoUrl(val: unknown): string {
  if (typeof val !== 'string') return DEFAULT_PLUGIN_REPO_URL;
  const s = val.trim().replace(/\/+$/, '').replace(/\.git$/i, '');
  return /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/i.test(s) ? s : DEFAULT_PLUGIN_REPO_URL;
}

function normalizeRepoUrl(val: unknown): string {
  if (typeof val === 'string' && /^(https?:\/\/|git@|file:\/\/)/.test(val.trim())) {
    return val.trim();
  }
  return DEFAULT_AGY_FAST_REPO;
}

function normalizeModelId(val: unknown, fallback: string, allowAuto = false): string {
  if (typeof val === 'string') {
    const cleaned = val.trim().slice(0, 120);
    if (allowAuto && (!cleaned || cleaned.toLowerCase() === 'auto')) return fallback;
    if (cleaned && /^[a-zA-Z0-9._:/-]+$/.test(cleaned)) return cleaned;
  }
  return fallback;
}

function normalizeCustomPrompt(val: unknown): string {
  return typeof val === 'string' ? val.slice(0, 8000) : '';
}

function normalizeAutoTitleRuleMode(val: unknown, customPrompt: string): AutoTitleRuleMode {
  if (val === 'preset' || val === 'custom') return val;
  return customPrompt.trim().length > 0 ? 'custom' : 'preset';
}

function normalizeLocaleCode(val: unknown): string {
  if (typeof val === 'string') {
    const cleaned = val.trim().slice(0, 24);
    if (/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{2,8})*$/.test(cleaned)) return cleaned;
  }
  return DEFAULT_SETTINGS.localization.locale;
}

function normalizeWebhookUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  return trimmed && isAllowedWebhookUrl(trimmed) ? trimmed : '';
}

function normalizeTtlOverrides(raw: unknown): Record<string, number> {
  const src = asRecord(raw);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(src)) {
    const key = k.trim().toLowerCase().slice(0, 48);
    if (!key || !/^[a-z0-9._-]+$/.test(key)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[key] = clampInt(v, 180, 30, 3600);
    }
  }
  return out;
}

export const ALL_READONLY_COMMAND_PRESETS: readonly ReadonlyCommandPresetId[] = ['git_read', 'fs_read', 'test_check'];

/** 保留合法且不重复的预设，显式空数组表示不启用任何预设。 */
export function normalizeReadonlyCommandPresets(raw: unknown): ReadonlyCommandPresetId[] {
  if (!Array.isArray(raw)) return [...DEFAULT_SETTINGS.guardrails.readonlyCommandPresets];
  const out: ReadonlyCommandPresetId[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !(ALL_READONLY_COMMAND_PRESETS as readonly string[]).includes(item)) continue;
    const preset = item as ReadonlyCommandPresetId;
    if (!out.includes(preset)) out.push(preset);
  }
  return out;
}

// normalizeReadonlyCommandCustomPrefixes 已统一收口至 ./security-utils.ts 并由上方 re-export，避免循环/重型依赖。

/** 压缩锚点先脱敏再限长，全部规则共用字符预算。 */
export function normalizeCompactAnchorRules(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  let totalChars = 0;
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    // 换行和制表符作为词间空格保留，其余控制字符直接去除。
    let rule = redactSecrets(item.replace(/[\x00-\x08\x0e-\x1f\x7f]/g, '').replace(/\s+/g, ' ').trim());
    if (!rule || out.includes(rule)) continue;
    const remaining = 400 - totalChars;
    if (rule.length > remaining) {
      if (remaining < 8) break;
      // 避免截断代理对留下不完整字符，且不在截断后才执行凭据识别。
      rule = rule.slice(0, remaining).replace(/[\uD800-\uDBFF]$/, '').trimEnd();
    }
    if (!rule || out.includes(rule)) continue;
    out.push(rule);
    totalChars += rule.length;
    if (out.length >= 5 || totalChars >= 400) break;
  }
  return out;
}

export function normalizeQuickSwitcherShortcut(val: unknown): QuickSwitcherShortcut {
  return oneOf(val, QUICK_SWITCHER_SHORTCUTS, 'mod+shift+k');
}

export function mergeSettings(raw: unknown): PluginSettings {
  const d = DEFAULT_SETTINGS;
  const obj = asRecord(raw);
  const app = asRecord(obj.appearance);
  const mod = asRecord(obj.modules);
  const atRaw = asRecord(obj.autoTitle);
  const fsRaw = asRecord(obj.fastSuite);
  const fsToolsRaw = asRecord(fsRaw.tools);
  const locRaw = asRecord(obj.localization);
  const dmRaw = asRecord(obj.defaultModel);
  const q = asRecord(obj.quota);
  const telRaw = asRecord(obj.telemetry);
  const notifRaw = asRecord(obj.notifications);
  const notifEventsRaw = asRecord(notifRaw.events);
  const guardRaw = asRecord(obj.guardrails);
  const perfRaw = asRecord(obj.performance);
  const uxRaw = asRecord(obj.workspaceUx);
  const walRaw = asRecord(obj.walUndo);
  const cliHudRaw = asRecord(obj.cliHud);
  const updRaw = asRecord(obj.updates);
  const l2 = asRecord(obj.layer2Cdp);

  // 与旧字段 modules.fastTools / modules.autoTitle 保持双向兼容
  const fastEnabled = typeof fsRaw.enabled === 'boolean'
    ? fsRaw.enabled
    : bool(mod, 'fastTools', d.modules.fastTools);
  const autoTitleEnabled = typeof atRaw.enabled === 'boolean'
    ? atRaw.enabled
    : bool(mod, 'autoTitle', d.modules.autoTitle);

  const customPrompt = normalizeCustomPrompt(atRaw.customPrompt);
  const fallbackSpecies = normalizeMascotSpecies(l2.mascotSpecies);
  const fallbackDuo = bool(l2, 'mascotDuo', d.layer2Cdp.mascotDuo);
  const mascotRoster = normalizeMascotRoster(l2.mascotRoster, fallbackSpecies, fallbackDuo);

  return {
    version: 1,
    appearance: {
      theme: normalizeTheme(app.theme),
      motionLevel: oneOf(app.motionLevel, MOTION_LEVELS, d.appearance.motionLevel),
      accentPreset: oneOf(app.accentPreset, ACCENT_PRESETS, d.appearance.accentPreset),
      vialAnimation: bool(app, 'vialAnimation', d.appearance.vialAnimation),
      compactDensity: bool(app, 'compactDensity', d.appearance.compactDensity)
    },
    modules: {
      quotaMonitor: bool(mod, 'quotaMonitor', d.modules.quotaMonitor),
      usageDashboard: bool(mod, 'usageDashboard', d.modules.usageDashboard),
      autoTitle: autoTitleEnabled,
      fastTools: fastEnabled,
      sessionSearch: bool(mod, 'sessionSearch', d.modules.sessionSearch),
      compactRehydrate: bool(mod, 'compactRehydrate', d.modules.compactRehydrate)
    },
    autoTitle: {
      enabled: autoTitleEnabled,
      model: normalizeModelId(atRaw.model, DEFAULT_AUTO_TITLE_MODEL),
      effort: oneOf(atRaw.effort, AUTO_TITLE_EFFORTS, 'low'),
      respectManualRename: bool(atRaw, 'respectManualRename', d.autoTitle.respectManualRename),
      avoidSiblingDuplicate: bool(atRaw, 'avoidSiblingDuplicate', d.autoTitle.avoidSiblingDuplicate),
      ruleMode: normalizeAutoTitleRuleMode(atRaw.ruleMode, customPrompt),
      rulePreset: isAutoTitleRulePresetId(atRaw.rulePreset) ? atRaw.rulePreset : DEFAULT_AUTO_TITLE_RULE_PRESET_ID,
      customPrompt
    },
    fastSuite: {
      enabled: fastEnabled,
      sessionSnapshot: bool(fsRaw, 'sessionSnapshot', d.fastSuite.sessionSnapshot),
      toolLoading: fsRaw.toolLoading === 'lazy' ? 'lazy' : 'eager',
      editsFormat: oneOf(fsRaw.editsFormat, EDITS_FORMATS, 'auto'),
      upstreamRepo: normalizeRepoUrl(fsRaw.upstreamRepo),
      upstreamChannel: (fsRaw.upstreamChannel === 'main' ? 'main' : 'release') as FastUpstreamChannel,
      tools: {
        batchSearch: bool(fsToolsRaw, 'batchSearch', d.fastSuite.tools.batchSearch),
        applyEdits: bool(fsToolsRaw, 'applyEdits', d.fastSuite.tools.applyEdits),
        quickOutline: bool(fsToolsRaw, 'quickOutline', d.fastSuite.tools.quickOutline),
        readSlices: bool(fsToolsRaw, 'readSlices', d.fastSuite.tools.readSlices),
        runChecks: bool(fsToolsRaw, 'runChecks', d.fastSuite.tools.runChecks)
      }
    },
    localization: {
      enabled: bool(locRaw, 'enabled', d.localization.enabled),
      locale: normalizeLocaleCode(locRaw.locale),
      translateHostUi: bool(locRaw, 'translateHostUi', d.localization.translateHostUi),
      translatePluginUi: bool(locRaw, 'translatePluginUi', d.localization.translatePluginUi)
    },
    defaultModel: {
      enabled: bool(dmRaw, 'enabled', d.defaultModel.enabled),
      modelLabel: typeof dmRaw.modelLabel === 'string' ? dmRaw.modelLabel.trim().slice(0, 120) : '',
      effort: typeof dmRaw.effort === 'string' && dmRaw.effort.trim() ? dmRaw.effort.trim().slice(0, 32) : 'High',
      elementSymbol: typeof dmRaw.elementSymbol === 'string' ? dmRaw.elementSymbol.trim().slice(0, 8) : ''
    },
    quota: {
      foregroundIntervalSec: clampInt(q.foregroundIntervalSec, d.quota.foregroundIntervalSec, 30, 300),
      backgroundIntervalSec: clampInt(q.backgroundIntervalSec, d.quota.backgroundIntervalSec, 60, 600),
      lowThresholdPercent: clampInt(q.lowThresholdPercent, d.quota.lowThresholdPercent, 5, 50)
    },
    telemetry: {
      cacheTtlEnabled: bool(telRaw, 'cacheTtlEnabled', d.telemetry.cacheTtlEnabled),
      cacheTtlOverridesSec: normalizeTtlOverrides(telRaw.cacheTtlOverridesSec),
      contextXrayEnabled: bool(telRaw, 'contextXrayEnabled', d.telemetry.contextXrayEnabled),
      subagentAggregation: bool(telRaw, 'subagentAggregation', d.telemetry.subagentAggregation),
      modelConsistencyCheck: bool(telRaw, 'modelConsistencyCheck', d.telemetry.modelConsistencyCheck)
    },
    notifications: {
      radarEnabled: bool(notifRaw, 'radarEnabled', d.notifications.radarEnabled),
      stalledThresholdSec: clampInt(notifRaw.stalledThresholdSec, d.notifications.stalledThresholdSec, 30, 900),
      soundEnabled: bool(notifRaw, 'soundEnabled', d.notifications.soundEnabled),
      osNotifyEnabled: bool(notifRaw, 'osNotifyEnabled', d.notifications.osNotifyEnabled),
      webhookEnabled: bool(notifRaw, 'webhookEnabled', d.notifications.webhookEnabled),
      webhookProvider: oneOf(notifRaw.webhookProvider, WEBHOOK_PROVIDERS, d.notifications.webhookProvider),
      webhookUrl: normalizeWebhookUrl(notifRaw.webhookUrl),
      events: {
        done: bool(notifEventsRaw, 'done', d.notifications.events.done),
        error: bool(notifEventsRaw, 'error', d.notifications.events.error),
        waiting: bool(notifEventsRaw, 'waiting', d.notifications.events.waiting),
        stalled: bool(notifEventsRaw, 'stalled', d.notifications.events.stalled),
        lowQuota: bool(notifEventsRaw, 'lowQuota', d.notifications.events.lowQuota)
      }
    },
    guardrails: (() => {
      const budget = normalizeContextBudgetK(
        typeof guardRaw.contextBudgetSoftK === 'number' ? guardRaw.contextBudgetSoftK : undefined,
        typeof guardRaw.contextBudgetHardK === 'number' ? guardRaw.contextBudgetHardK : undefined
      );
      return {
        loopWarningEnabled: bool(guardRaw, 'loopWarningEnabled', d.guardrails.loopWarningEnabled),
        sensitiveFileGate: bool(guardRaw, 'sensitiveFileGate', d.guardrails.sensitiveFileGate),
        dangerousCommandGate: bool(guardRaw, 'dangerousCommandGate', d.guardrails.dangerousCommandGate),
        largeReadHint: bool(guardRaw, 'largeReadHint', d.guardrails.largeReadHint),
        preventWholeFileRewrite: bool(guardRaw, 'preventWholeFileRewrite', d.guardrails.preventWholeFileRewrite),
        wholeFileRewriteLineLimit: clampInt(guardRaw.wholeFileRewriteLineLimit, d.guardrails.wholeFileRewriteLineLimit, 100, 2000),
        ignoreFileReadGate: bool(guardRaw, 'ignoreFileReadGate', d.guardrails.ignoreFileReadGate),
        retryStormWarningEnabled: bool(guardRaw, 'retryStormWarningEnabled', d.guardrails.retryStormWarningEnabled),
        retryStormThreshold: clampInt(guardRaw.retryStormThreshold, d.guardrails.retryStormThreshold, 2, 8),
        readonlyCommandAllowlistEnabled: bool(guardRaw, 'readonlyCommandAllowlistEnabled', d.guardrails.readonlyCommandAllowlistEnabled),
        readonlyCommandPresets: normalizeReadonlyCommandPresets(guardRaw.readonlyCommandPresets),
        readonlyCommandCustomPrefixes: normalizeReadonlyCommandCustomPrefixes(guardRaw.readonlyCommandCustomPrefixes),
        compactAnchorRulesEnabled: bool(guardRaw, 'compactAnchorRulesEnabled', d.guardrails.compactAnchorRulesEnabled),
        compactAnchorRules: normalizeCompactAnchorRules(guardRaw.compactAnchorRules),
        contextBudgetWarnEnabled: bool(guardRaw, 'contextBudgetWarnEnabled', d.guardrails.contextBudgetWarnEnabled),
        contextBudgetSoftK: budget.softK,
        contextBudgetHardK: budget.hardK
      };
    })(),
    performance: {
      domTurboEnabled: bool(perfRaw, 'domTurboEnabled', d.performance.domTurboEnabled),
      antiScrollJumpEnabled: bool(perfRaw, 'antiScrollJumpEnabled', d.performance.antiScrollJumpEnabled),
      lowSpecNoBlurMode: bool(perfRaw, 'lowSpecNoBlurMode', d.performance.lowSpecNoBlurMode),
      outputCompressionEnabled: bool(perfRaw, 'outputCompressionEnabled', d.performance.outputCompressionEnabled)
    },
    workspaceUx: {
      quickLookEnabled: bool(uxRaw, 'quickLookEnabled', d.workspaceUx.quickLookEnabled),
      pathHoverPreviewEnabled: bool(uxRaw, 'pathHoverPreviewEnabled', d.workspaceUx.pathHoverPreviewEnabled),
      quickLookSingleClickOpen: bool(uxRaw, 'quickLookSingleClickOpen', d.workspaceUx.quickLookSingleClickOpen),
      quickSwitcherEnabled: bool(uxRaw, 'quickSwitcherEnabled', d.workspaceUx.quickSwitcherEnabled),
      quickSwitcherShortcut: normalizeQuickSwitcherShortcut(uxRaw.quickSwitcherShortcut),
      sidebarBadgesEnabled: bool(uxRaw, 'sidebarBadgesEnabled', d.workspaceUx.sidebarBadgesEnabled),
      edgeDockEnabled: bool(uxRaw, 'edgeDockEnabled', d.workspaceUx.edgeDockEnabled),
      taxonomyEnabled: bool(uxRaw, 'taxonomyEnabled', d.workspaceUx.taxonomyEnabled),
      sidebarTreeEnabled: bool(uxRaw, 'sidebarTreeEnabled', d.workspaceUx.sidebarTreeEnabled),
      dragDropEnabled: bool(uxRaw, 'dragDropEnabled', d.workspaceUx.dragDropEnabled),
      draftVaultEnabled: bool(uxRaw, 'draftVaultEnabled', d.workspaceUx.draftVaultEnabled),
      promptQueueEnabled: bool(uxRaw, 'promptQueueEnabled', d.workspaceUx.promptQueueEnabled),
      promptQueueAutoSend: bool(uxRaw, 'promptQueueAutoSend', d.workspaceUx.promptQueueAutoSend),
      quoteTrayEnabled: bool(uxRaw, 'quoteTrayEnabled', d.workspaceUx.quoteTrayEnabled),
      snippetsEnabled: bool(uxRaw, 'snippetsEnabled', d.workspaceUx.snippetsEnabled)
    },
    walUndo: {
      enabled: bool(walRaw, 'enabled', d.walUndo.enabled),
      maxFileSizeMb: clampInt(walRaw.maxFileSizeMb, d.walUndo.maxFileSizeMb, 1, 20),
      maxTotalSizeMb: clampInt(walRaw.maxTotalSizeMb, d.walUndo.maxTotalSizeMb, 20, 500)
    },
    cliHud: {
      style: oneOf(cliHudRaw.style, CLI_HUD_STYLES, d.cliHud.style),
      showQuota: bool(cliHudRaw, 'showQuota', d.cliHud.showQuota),
      showCacheTtl: bool(cliHudRaw, 'showCacheTtl', d.cliHud.showCacheTtl),
      showContext: bool(cliHudRaw, 'showContext', d.cliHud.showContext),
      showTps: bool(cliHudRaw, 'showTps', d.cliHud.showTps)
    },
    updates: {
      channel: (updRaw.channel === 'main' ? 'main' : 'release') as PluginUpdateChannel,
      repoUrl: normalizePluginRepoUrl(updRaw.repoUrl)
    },
    layer2Cdp: {
      enabled: bool(l2, 'enabled', d.layer2Cdp.enabled),
      autoRelaunchCdp: bool(l2, 'autoRelaunchCdp', d.layer2Cdp.autoRelaunchCdp),
      theme: bool(l2, 'theme', d.layer2Cdp.theme),
      composerAurora: bool(l2, 'composerAurora', d.layer2Cdp.composerAurora),
      auroraPlacement: oneOf(l2.auroraPlacement, AURORA_PLACEMENTS, d.layer2Cdp.auroraPlacement),
      auroraBreathing: bool(l2, 'auroraBreathing', d.layer2Cdp.auroraBreathing),
      auroraColorPreset: normalizeAuroraColorPreset(l2.auroraColorPreset),
      auroraCustomColors: normalizeAuroraCustomColors(l2.auroraCustomColors),
      pointerFx: bool(l2, 'pointerFx', d.layer2Cdp.pointerFx),
      nativeEffortBar: bool(l2, 'nativeEffortBar', d.layer2Cdp.nativeEffortBar),
      modelHoldHint: bool(l2, 'modelHoldHint', d.layer2Cdp.modelHoldHint),
      linkInterceptor: bool(l2, 'linkInterceptor', d.layer2Cdp.linkInterceptor),
      vial: bool(l2, 'vial', d.layer2Cdp.vial),
      mascot: bool(l2, 'mascot', d.layer2Cdp.mascot),
      mascotQuickChat: bool(l2, 'mascotQuickChat', d.layer2Cdp.mascotQuickChat),
      mascotPrewarm: bool(l2, 'mascotPrewarm', d.layer2Cdp.mascotPrewarm),
      mascotSpecies: mascotRoster[0],
      mascotDuo: mascotRoster.length >= 2,
      mascotRoster,
      mascotModel: normalizeModelId(l2.mascotModel, DEFAULT_MASCOT_MODEL, true),
      mascotEffort: oneOf(l2.mascotEffort, AUTO_TITLE_EFFORTS, 'low'),
      taskProgress: bool(l2, 'taskProgress', d.layer2Cdp.taskProgress),
      unreadBadge: bool(l2, 'unreadBadge', d.layer2Cdp.unreadBadge),
      codeFold: bool(l2, 'codeFold', d.layer2Cdp.codeFold),
      compactLayout: bool(l2, 'compactLayout', d.layer2Cdp.compactLayout),
      thoughtSummary: bool(l2, 'thoughtSummary', d.layer2Cdp.thoughtSummary),
      effortSlider: bool(l2, 'effortSlider', d.layer2Cdp.effortSlider),
      contextMenuBtw: bool(l2, 'contextMenuBtw', d.layer2Cdp.contextMenuBtw)
    }
  };
}

const settingsFileCache = new Map<string, { stamp: string; settings: PluginSettings }>();

function readSettingsStamp(filePath: string): string | null {
  try {
    const st = statSync(filePath, { bigint: true });
    return `${st.ino}:${st.size}:${st.mtimeNs}:${st.ctimeNs}`;
  } catch {
    return null;
  }
}

export function loadSettings(dataDir: string): PluginSettings {
  const filePath = join(dataDir, 'settings.json');
  try {
    const stamp = readSettingsStamp(filePath);
    if (!stamp) {
      settingsFileCache.delete(filePath);
      return structuredClone(DEFAULT_SETTINGS);
    }
    const cached = settingsFileCache.get(filePath);
    if (cached && cached.stamp === stamp) {
      return structuredClone(cached.settings);
    }
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    const normalized = mergeSettings(parsed);
    if (settingsFileCache.size >= 32) {
      const oldest = settingsFileCache.keys().next().value;
      if (oldest) settingsFileCache.delete(oldest);
    }
    settingsFileCache.set(filePath, { stamp, settings: normalized });
    return structuredClone(normalized);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(
  dataDir: string,
  patch: Partial<PluginSettings> | Record<string, unknown>,
  options?: { replaceCacheTtlOverrides?: boolean }
): PluginSettings {
  mkdirSync(dataDir, { recursive: true });
  const current = loadSettings(dataDir);
  const patchObj = asRecord(patch);
  const patchMod = asRecord(patchObj.modules);
  const patchAutoTitle = asRecord(patchObj.autoTitle);
  const patchFast = asRecord(patchObj.fastSuite);
  const patchFastTools = asRecord(patchFast.tools);
  const patchTel = asRecord(patchObj.telemetry);
  const patchOverrides =
    patchTel.cacheTtlOverridesSec && typeof patchTel.cacheTtlOverridesSec === 'object' && !Array.isArray(patchTel.cacheTtlOverridesSec)
      ? (patchTel.cacheTtlOverridesSec as Record<string, unknown>)
      : undefined;
  const patchNotif = asRecord(patchObj.notifications);
  const patchL2 = asRecord(patchObj.layer2Cdp);

  // 保证 modules.fastTools <-> fastSuite.enabled 及 modules.autoTitle <-> autoTitle.enabled 双向同步
  const resolvedFastEnabled = typeof patchFast.enabled === 'boolean'
    ? patchFast.enabled
    : bool(patchMod, 'fastTools', current.fastSuite.enabled);
  const resolvedAutoTitleEnabled = typeof patchAutoTitle.enabled === 'boolean'
    ? patchAutoTitle.enabled
    : bool(patchMod, 'autoTitle', current.autoTitle.enabled);

  let resolvedAutoTitleRuleMode = current.autoTitle.ruleMode;
  if (patchAutoTitle.ruleMode === 'preset' || patchAutoTitle.ruleMode === 'custom') {
    resolvedAutoTitleRuleMode = patchAutoTitle.ruleMode;
  } else if (typeof patchAutoTitle.customPrompt === 'string') {
    resolvedAutoTitleRuleMode = patchAutoTitle.customPrompt.trim().length > 0 ? 'custom' : 'preset';
  } else if (isAutoTitleRulePresetId(patchAutoTitle.rulePreset)) {
    resolvedAutoTitleRuleMode = 'preset';
  }

  const mergeSec = <T extends object>(cur: T, rawPatch: unknown): Record<string, unknown> => ({
    ...cur,
    ...asRecord(rawPatch)
  });

  const mergedL2: Record<string, unknown> = { ...current.layer2Cdp, ...patchL2 };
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

  const next = mergeSettings({
    appearance: mergeSec(current.appearance, patchObj.appearance),
    modules: { ...current.modules, ...patchMod, autoTitle: resolvedAutoTitleEnabled, fastTools: resolvedFastEnabled },
    autoTitle: { ...current.autoTitle, ...patchAutoTitle, enabled: resolvedAutoTitleEnabled, ruleMode: resolvedAutoTitleRuleMode },
    fastSuite: {
      ...current.fastSuite,
      ...patchFast,
      enabled: resolvedFastEnabled,
      tools: { ...current.fastSuite.tools, ...patchFastTools }
    },
    localization: mergeSec(current.localization, patchObj.localization),
    defaultModel: mergeSec(current.defaultModel, patchObj.defaultModel),
    quota: mergeSec(current.quota, patchObj.quota),
    telemetry: {
      ...current.telemetry,
      ...patchTel,
      cacheTtlOverridesSec: patchOverrides
        ? options?.replaceCacheTtlOverrides
          ? { ...patchOverrides }
          : { ...current.telemetry.cacheTtlOverridesSec, ...patchOverrides }
        : current.telemetry.cacheTtlOverridesSec
    },
    notifications: {
      ...current.notifications,
      ...patchNotif,
      events: mergeSec(current.notifications.events, patchNotif.events)
    },
    guardrails: mergeSec(current.guardrails, patchObj.guardrails),
    performance: mergeSec(current.performance, patchObj.performance),
    workspaceUx: mergeSec(current.workspaceUx, patchObj.workspaceUx),
    walUndo: mergeSec(current.walUndo, patchObj.walUndo),
    cliHud: mergeSec(current.cliHud, patchObj.cliHud),
    updates: mergeSec(current.updates, patchObj.updates),
    layer2Cdp: mergedL2
  });

  const filePath = join(dataDir, 'settings.json');
  const tmpPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    writeFileSync(tmpPath, `${JSON.stringify(next, null, 2)}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    renameSync(tmpPath, filePath);
    const nextStamp = readSettingsStamp(filePath);
    if (nextStamp) settingsFileCache.set(filePath, { stamp: nextStamp, settings: structuredClone(next) });
    else settingsFileCache.delete(filePath);
  } catch (err) {
    try { unlinkSync(tmpPath); } catch { /* 临时文件尚未创建或已替换 */ }
    throw err;
  }
  return next;
}

export const SETTINGS_BUNDLE_SCHEMA = 'agy-prism-suite-settings-v1';
const MAX_IMPORT_BYTES = 256 * 1024;
export const KNOWN_SETTING_SECTIONS = [
  'appearance', 'modules', 'autoTitle', 'fastSuite', 'localization', 'defaultModel',
  'quota', 'telemetry', 'notifications', 'guardrails', 'walUndo', 'cliHud', 'updates', 'layer2Cdp',
  'performance', 'workspaceUx'
] as const;

function hasRepoCredentialsOrLocalPath(repoUrl: string): boolean {
  const s = repoUrl.trim();
  if (!s) return false;
  if (/^file:\/\//i.test(s)) return true;
  try {
    const parsed = new URL(s);
    if (parsed.username || parsed.password) return true;
  } catch {
    if (/@/.test(s) && /:\/\/[^/\s]+:[^/\s]+@/.test(s)) return true;
  }
  return false;
}

/** 生成脱敏后的设置副本及被移除/改写的敏感字段列表（供脱敏导出与全量备份复用） */
export function sanitizeSettingsForExport(current: PluginSettings): {
  settings: PluginSettings;
  strippedFields: string[];
} {
  const cloned = structuredClone(current);
  const strippedFields: string[] = [];
  if (cloned.notifications.webhookUrl) {
    cloned.notifications.webhookUrl = '';
    cloned.notifications.webhookEnabled = false;
    strippedFields.push('notifications.webhookUrl');
  }
  if (hasRepoCredentialsOrLocalPath(cloned.fastSuite.upstreamRepo)) {
    cloned.fastSuite.upstreamRepo = DEFAULT_AGY_FAST_REPO;
    strippedFields.push('fastSuite.upstreamRepo');
  }
  if (hasRepoCredentialsOrLocalPath(cloned.updates.repoUrl)) {
    cloned.updates.repoUrl = DEFAULT_PLUGIN_REPO_URL;
    strippedFields.push('updates.repoUrl');
  }
  if (cloned.autoTitle.customPrompt) {
    const safePrompt = redactSecrets(cloned.autoTitle.customPrompt);
    if (safePrompt !== cloned.autoTitle.customPrompt) {
      cloned.autoTitle.customPrompt = safePrompt;
      strippedFields.push('autoTitle.customPrompt');
    }
  }
  const safeAnchorRules = cloned.guardrails.compactAnchorRules.map((rule) => redactSecrets(rule));
  if (safeAnchorRules.some((rule, index) => rule !== cloned.guardrails.compactAnchorRules[index])) {
    cloned.guardrails.compactAnchorRules = normalizeCompactAnchorRules(safeAnchorRules);
    strippedFields.push('guardrails.compactAnchorRules');
  }
  // 导出时移除本机用户目录与脱敏后失效的前缀，避免把凭据或个人路径迁移到其他机器。
  const safePrefixes = normalizeReadonlyCommandCustomPrefixes(
    cloned.guardrails.readonlyCommandCustomPrefixes
      .map((prefix) => redactSecrets(prefix))
      .filter((prefix) => !/(?:\/(?:Users|home|root)(?:\/|$)|[A-Za-z]:[\\/]Users(?:[\\/]|$))/i.test(prefix))
  );
  if (safePrefixes.length !== cloned.guardrails.readonlyCommandCustomPrefixes.length
    || safePrefixes.some((prefix, index) => prefix !== cloned.guardrails.readonlyCommandCustomPrefixes[index])) {
    cloned.guardrails.readonlyCommandCustomPrefixes = safePrefixes;
    strippedFields.push('guardrails.readonlyCommandCustomPrefixes');
  }
  return { settings: cloned, strippedFields };
}

/**
 * 导出脱敏配置 JSON（强制剔除 Webhook URL、含凭据/本地路径的仓库地址及提示词中的凭据，可安全跨机迁移与备份）
 */
export function exportSanitizedSettings(dataDir: string): { json: string; strippedFields: string[] } {
  const { settings: cloned, strippedFields } = sanitizeSettingsForExport(loadSettings(dataDir));
  const bundle = {
    schema: SETTINGS_BUNDLE_SCHEMA,
    exportedAtIso: new Date().toISOString(),
    strippedFields,
    settings: cloned
  };
  return {
    json: `${JSON.stringify(bundle, null, 2)}\n`,
    strippedFields
  };
}

/**
 * 导入配置 JSON（校验大小、schema 与有效节；强制忽略外来 Webhook 配置防劫持，并完整替换 cacheTtlOverridesSec）
 */
export function importSanitizedSettings(
  dataDir: string,
  rawJson: string
): { ok: boolean; settings?: PluginSettings; error?: string } {
  try {
    if (typeof rawJson !== 'string' || !rawJson.trim()) {
      return { ok: false, error: '配置内容不能为空' };
    }
    if (Buffer.byteLength(rawJson, 'utf8') > MAX_IMPORT_BYTES) {
      return { ok: false, error: '配置文件体积超过 256 KB 上限' };
    }
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: '配置 JSON 格式非法，须为对象结构' };
    }
    if (parsed.schema !== undefined && parsed.schema !== SETTINGS_BUNDLE_SCHEMA) {
      return { ok: false, error: `不支持的配置 schema：${String(parsed.schema)}` };
    }
    const payload =
      parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
        ? (parsed.settings as Record<string, unknown>)
        : parsed;
    const hasKnownSection = KNOWN_SETTING_SECTIONS.some(
      (key) => payload[key] && typeof payload[key] === 'object' && !Array.isArray(payload[key])
    );
    if (!hasKnownSection) {
      return { ok: false, error: '未识别到有效的 Agy Prism Suite 配置节，已中止导入避免覆盖本机设置' };
    }
    const current = loadSettings(dataDir);
    const cleaned = mergeSettings(payload);
    // 安全策略：外部导入包不得写入或启用陌生 Webhook 与更新源仓库地址，一律沿用本机原有配置
    cleaned.notifications.webhookUrl = current.notifications.webhookUrl;
    cleaned.notifications.webhookEnabled = current.notifications.webhookEnabled;
    cleaned.updates.repoUrl = current.updates.repoUrl;
    cleaned.fastSuite.upstreamRepo = current.fastSuite.upstreamRepo;
    const saved = saveSettings(dataDir, cleaned, { replaceCacheTtlOverrides: true });
    return { ok: true, settings: saved };
  } catch (err) {
    return { ok: false, error: `解析 JSON 失败：${String(err)}` };
  }
}
