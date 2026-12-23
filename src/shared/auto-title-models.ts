// 自动命名与桌面宠物共享的模型/思考档位轻量解析（不含 16KB 命名规则 Prompt，避免污染 cdp-client 与后端助手）

import type { AutoTitleEffort } from './types.js';

export interface AutoTitleModelPreset {
  id: string;
  label: string;
  desc: string;
  supportedEfforts: AutoTitleEffort[];
}

export const AUTO_TITLE_EFFORT_SPECS: Array<{ id: AutoTitleEffort; label: string; shortLabel: string }> = [
  { id: 'low', label: 'Low（极速低耗）', shortLabel: 'Low' },
  { id: 'medium', label: 'Medium（均衡）', shortLabel: 'Med' },
  { id: 'high', label: 'High（深度语义）', shortLabel: 'High' },
  { id: 'xhigh', label: 'XHigh（极限推导）', shortLabel: 'XHigh' }
];

export const DEFAULT_AUTO_TITLE_MODEL_ID = 'gemini-4-hydrogen';

/** 已下架历史模型族自动迁移映射（保障旧版 settings.json 升级后无缝切换至现行有效模型 ID） */
const DEPRECATED_MODEL_FAMILY_FALLBACK: Readonly<Record<string, string>> = {
  'gemini-3.8-flash': DEFAULT_AUTO_TITLE_MODEL_ID,
  // CLI v1.5.29 起退役 gemini-3.1-flash-lite-preview，直接切换至正式版 gemini-3.1-flash-lite
  'gemini-3.1-flash-lite-preview': 'gemini-3.1-flash-lite'
};

export const AUTO_TITLE_MODEL_PRESETS: AutoTitleModelPreset[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    desc: '轻快新一代模型（推荐默认）',
    supportedEfforts: ['low', 'medium', 'high', 'xhigh']
  },
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    desc: '高能效全档推理模型（512K 上下文）',
    supportedEfforts: ['low', 'medium', 'high', 'xhigh']
  },
  {
    id: 'gemini-4-argon',
    label: 'Gemini 4 Argon',
    desc: '准确度与速度均衡',
    supportedEfforts: ['low', 'medium', 'high']
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    desc: '复杂多轮语境理解更稳',
    supportedEfforts: ['low', 'medium', 'high']
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    desc: '旗舰级标题提炼质量',
    supportedEfforts: ['low', 'medium', 'high', 'xhigh']
  },
  {
    id: 'claude-sonnet-5-5',
    label: 'Claude Sonnet 5.5',
    desc: '中文与技术文案细腻准确',
    supportedEfforts: ['low', 'medium', 'high']
  },
  {
    id: 'claude-opus-5-5',
    label: 'Claude Opus 5.5',
    desc: '顶级语义总结能力',
    supportedEfforts: ['low', 'medium', 'high']
  },
  {
    id: 'gpt-oss-120b',
    label: 'GPT-OSS 120B',
    desc: '开源大参数模型（固定 Medium）',
    supportedEfforts: ['medium']
  }
];

const EFFORT_ORDER: readonly AutoTitleEffort[] = ['low', 'medium', 'high', 'xhigh'];

function lookupDeprecatedFallback(familyKey: string): string | undefined {
  return Object.hasOwn(DEPRECATED_MODEL_FAMILY_FALLBACK, familyKey)
    ? DEPRECATED_MODEL_FAMILY_FALLBACK[familyKey]
    : undefined;
}

/** 若传入已下架的旧版默认模型（含带 effort 后缀形式），自动迁移为现行默认模型族 ID */
export function migrateDeprecatedModelId(model: string): string {
  const cleaned = model.trim();
  if (!cleaned) return DEFAULT_AUTO_TITLE_MODEL_ID;
  const suffixMatch = /^(.*?)-(low|medium|high|xhigh)$/i.exec(cleaned);
  const rawFamily = (suffixMatch ? suffixMatch[1] : cleaned).toLowerCase();
  return lookupDeprecatedFallback(rawFamily) ?? cleaned;
}

/** 将用户配置的模型（模型族名或完整 ID）与思考等级解析为本机 agy CLI 精确参数 */
export function resolveCliModelAndEffort(
  configuredModel: string,
  configuredEffort: AutoTitleEffort
): { cliModel: string; effectiveEffort: AutoTitleEffort; displayLabel: string; preset?: AutoTitleModelPreset } {
  const raw = (configuredModel || '').trim() || DEFAULT_AUTO_TITLE_MODEL_ID;
  const suffixMatch = /^(.*?)-(low|medium|high|xhigh)$/i.exec(raw);
  const rawFamily = (suffixMatch ? suffixMatch[1] : raw).toLowerCase();
  const baseFamily = lookupDeprecatedFallback(rawFamily) ?? rawFamily;
  const preset = AUTO_TITLE_MODEL_PRESETS.find((p) => p.id === baseFamily);

  let effectiveEffort: AutoTitleEffort = configuredEffort;
  if (preset && !preset.supportedEfforts.includes(configuredEffort)) {
    const wantIdx = EFFORT_ORDER.indexOf(configuredEffort);
    let best = preset.supportedEfforts[0];
    let bestDist = 99;
    for (const cand of preset.supportedEfforts) {
      const d = Math.abs(EFFORT_ORDER.indexOf(cand) - wantIdx);
      if (d < bestDist) {
        bestDist = d;
        best = cand;
      }
    }
    effectiveEffort = best;
  }

  if (preset) {
    const cliModel = `${preset.id}-${effectiveEffort}`;
    const effTag = effectiveEffort === 'xhigh' ? 'XHigh' : effectiveEffort[0].toUpperCase() + effectiveEffort.slice(1);
    return {
      cliModel,
      effectiveEffort,
      displayLabel: `${preset.label} (${effTag})`,
      preset
    };
  }

  const migratedRaw = lookupDeprecatedFallback(rawFamily) ?? raw;
  return {
    cliModel: migratedRaw,
    effectiveEffort,
    displayLabel: `${migratedRaw} (${effectiveEffort})`
  };
}
