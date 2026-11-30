// 自动命名预置规则 ID 轻量白名单（零文案/提示词负载，供 settings.ts 等 Node 产物安全导入）

import type { AutoTitleRulePresetId } from './types.js';

export const DEFAULT_AUTO_TITLE_RULE_PRESET_ID: AutoTitleRulePresetId = 'concise';

export const AUTO_TITLE_RULE_PRESET_IDS: readonly AutoTitleRulePresetId[] = [
  'concise',
  'topic-first',
  'tag-lite',
  'ultra-short',
  'issue-anchor',
  'legacy-emoji'
];

const VALID_RULE_PRESET_ID_SET = /* @__PURE__ */ new Set<string>(AUTO_TITLE_RULE_PRESET_IDS);

export function isAutoTitleRulePresetId(val: unknown): val is AutoTitleRulePresetId {
  return typeof val === 'string' && VALID_RULE_PRESET_ID_SET.has(val);
}
