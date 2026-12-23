// 自动命名模型预设、思考档位组合解析与预置命名规则（前端 MCP App 与后端引擎共享，零 Node 依赖）

import { normalizePluginLocale, toTraditionalZh } from '../i18n/locale-utils.js';
import {
  DEFAULT_AUTO_TITLE_RULE_PRESET_ID,
  isAutoTitleRulePresetId
} from './auto-title-preset-ids.js';
import {
  AUTO_TITLE_EFFORT_SPECS,
  AUTO_TITLE_MODEL_PRESETS,
  resolveCliModelAndEffort,
  type AutoTitleModelPreset
} from './auto-title-models.js';
import type { AutoTitleEffort, AutoTitleRulePresetId } from './types.js';

export {
  AUTO_TITLE_EFFORT_SPECS,
  AUTO_TITLE_MODEL_PRESETS,
  DEFAULT_AUTO_TITLE_RULE_PRESET_ID,
  isAutoTitleRulePresetId,
  resolveCliModelAndEffort,
  type AutoTitleModelPreset
};

export interface AutoTitleRuleExample {
  scene: string;
  title: string;
}

export interface AutoTitleRulePreset {
  id: AutoTitleRulePresetId;
  label: string;
  badge?: string;
  summary: string;
  formatHint: string;
  examples: readonly AutoTitleRuleExample[];
  prompt: string;
  validationStyle: 'plain' | 'tag-lite' | 'legacy-emoji';
  minLength: number;
  maxLength: number;
}

const SHARED_STABILITY_AND_SAFETY_RULES = [
  '2. 主线稳定性：',
  '   - 仅当当前标题为空、偏离规范、或用户明确转向新主线时才返回 action="rename"；',
  '   - 若当前标题已准确概括主线且符合规则，必须返回 action="keep" 并原样保留旧标题；',
  '   - 若对话仅含寒暄、简单确认或信息不足，返回 action="keep"。',
  '3. 避重与安全：',
  '   - 避免与同项目已有标题完全重名，优先用有依据的模块、问题或目标差异区分；',
  '   - 严禁包含绝对路径、URL、密钥、Token、邮箱、手机号或换行符。'
];

export const AUTO_TITLE_RULE_PRESETS: readonly AutoTitleRulePreset[] = [
  {
    id: 'concise',
    label: '极简直述',
    badge: '推荐默认',
    summary: '一句自然短语直接概括对话核心，零表情、零分隔符，观感清爽。',
    formatHint: '自然短句 · 8~22 字 · 无表情/无竖线',
    examples: [
      { scene: '功能改造', title: '优化自动命名规则与预置设置' },
      { scene: '线上排查', title: '排查结算接口 502 连接池耗尽' },
      { scene: '技术调研', title: '对比 PostgreSQL 与 DuckDB 离线分析方案' }
    ],
    prompt: [
      '请按照以下「极简直述」规范为当前会话提炼干净、直接的侧边栏标题：',
      '1. 内容与风格：',
      '   - 用一句简短、自然的短语直接概括当前对话的核心意图与对象，像人手写的一样顺口。',
      '   - 禁止使用任何 emoji、图标、全角/半角竖线（｜/|）、方括号前缀、序号或其他装饰性分隔符。',
      '   - 优先体现具体对象与核心事项，避免泛泛表述（如“代码讨论”“帮我改一下”），也不堆砌琐碎的临时命令或单次测试步骤。',
      '   - 长度控制在 8~22 字（英文 3~7 词，最长不超过 36 字符），语言跟随用户近期主要交流语言，专业术语保留原文。',
      ...SHARED_STABILITY_AND_SAFETY_RULES
    ].join('\n'),
    validationStyle: 'plain',
    minLength: 3,
    maxLength: 42
  },
  {
    id: 'topic-first',
    label: '主题前置',
    summary: '核心模块或主题词置顶，用单空格衔接事项，侧边栏从左往右扫读更齐整。',
    formatHint: '<核心对象> <具体事项> · 8~24 字 · 无符号',
    examples: [
      { scene: '功能改造', title: '自动命名 默认规则优化与预置选择' },
      { scene: '线上排查', title: '结算接口 502 连接池耗尽排查' },
      { scene: '技术调研', title: '离线分析方案 PostgreSQL 与 DuckDB 对比' }
    ],
    prompt: [
      '请按照以下「主题前置」规范为当前会话提炼便于侧边栏扫读的标题：',
      '1. 内容与结构：',
      '   - 采用「核心对象 具体事项」语序：先把具体模块、系统、页面或主题词放在最前面，再用 1 个半角空格衔接核心动作或目标。',
      '   - 对象词不以“优化/排查/修复/帮我”等动词开头；后半段简短准确描述持续主线目标。',
      '   - 禁止使用任何 emoji、竖线（｜/|）、斜杠或方括号等装饰符号。',
      '   - 长度控制在 8~24 字（最长不超过 40 字符），语言跟随用户近期主要交流语言，专业术语保留原文。',
      ...SHARED_STABILITY_AND_SAFETY_RULES
    ].join('\n'),
    validationStyle: 'plain',
    minLength: 4,
    maxLength: 44
  },
  {
    id: 'tag-lite',
    label: '轻量标签',
    summary: '仅在开头使用 2 字方括号区分任务类型，零表情无竖线，兼顾分类与克制。',
    formatHint: '[类型] 一句话概括 · 开发/修复/排查/优化/设计/调研/文档/问答',
    examples: [
      { scene: '功能改造', title: '[优化] 自动命名预置规则与设置页' },
      { scene: '线上排查', title: '[排查] 结算接口偶发 502 连接池耗尽' },
      { scene: '技术调研', title: '[调研] PostgreSQL 与 DuckDB 离线分析对比' }
    ],
    prompt: [
      '请按照以下「轻量标签」规范为当前会话提炼带极简分类前缀的标题：',
      '1. 统一格式：[类型] 核心内容概括',
      '   - 类型前缀只能从以下 8 个 2 字词中择一，使用英文半角方括号包裹并后接 1 个半角空格：',
      '     [开发] / [修复] / [排查] / [优化] / [设计] / [调研] / [文档] / [问答]',
      '   - 禁止使用任何 emoji、图标或全角/半角竖线分隔符（｜/|）。',
      '   - 标签后直接用自然短语概括核心对象与目标，总长度控制在 10~26 字（最长不超过 44 字符），专业术语保留原文。',
      ...SHARED_STABILITY_AND_SAFETY_RULES
    ].join('\n'),
    validationStyle: 'tag-lite',
    minLength: 5,
    maxLength: 46
  },
  {
    id: 'ultra-short',
    label: '极短摘要',
    summary: '极致压缩冗余修饰词，控制在 5~14 字，专治窄侧边栏省略号截断。',
    formatHint: '紧凑关键词组 · 5~14 字 · 适配窄侧栏',
    examples: [
      { scene: '功能改造', title: '自动命名规则优化' },
      { scene: '线上排查', title: '结算接口 502 排查' },
      { scene: '技术调研', title: 'PG 与 DuckDB 方案对比' }
    ],
    prompt: [
      '请按照以下「极短摘要」规范为当前会话提炼紧凑、不易截断的短标题：',
      '1. 内容与长度：',
      '   - 只保留最核心的 1 个对象和 1 个关键动作/主题，省去“关于、进行、处理、相关问题”等一切冗余虚词。',
      '   - 严格控制在 5~14 字（英文 2~4 词，最长不超过 22 字符），确保在窄侧边栏中完整显示。',
      '   - 禁止使用任何 emoji、竖线（｜/|）、方括号或标点装饰；常见缩写可用（如 PG、K8S、SQL）。',
      ...SHARED_STABILITY_AND_SAFETY_RULES
    ].join('\n'),
    validationStyle: 'plain',
    minLength: 2,
    maxLength: 28
  },
  {
    id: 'issue-anchor',
    label: '工程检索风',
    summary: '优先保留 Bug 号、模块/接口标识或错误码等锚点，方便日后搜索回溯。',
    formatHint: '编号/模块锚点 + 核心动作 · 8~26 字 · 无表情',
    examples: [
      { scene: '功能改造', title: 'autoTitle 预置规则与示例预览改造' },
      { scene: '线上排查', title: 'Bug#128951 结算接口 502 排查' },
      { scene: '技术调研', title: 'DuckDB vs PostgreSQL 离线分析选型' }
    ],
    prompt: [
      '请按照以下「工程检索风」规范为当前会话提炼高检索价值的标题：',
      '1. 内容与锚点：',
      '   - 若对话中出现明确的 Bug 编号、工单/PR 号、服务/模块名、核心接口或错误码，优先保留在标题靠前位置（如 Bug#128951、autoTitle、HTTP 502）。',
      '   - 紧接其后用简短技术语言直述动作与目标，便于后续全文检索回溯。',
      '   - 禁止使用任何 emoji 或全角/半角竖线分隔符（｜/|）。',
      '   - 长度控制在 8~28 字（最长不超过 46 字符），语言跟随用户主要交流语言，代码标识符保持原样。',
      ...SHARED_STABILITY_AND_SAFETY_RULES
    ].join('\n'),
    validationStyle: 'plain',
    minLength: 3,
    maxLength: 48
  },
  {
    id: 'legacy-emoji',
    label: '经典图标｜竖线',
    badge: '旧版兼容',
    summary: '沿用早期版本的分类 emoji 与全角竖线格式，供习惯旧样式的用户切换。',
    formatHint: '<类别emoji> <核心对象>｜<持续目标>',
    examples: [
      { scene: '功能改造', title: '🧩 自动命名｜预置规则与示例预览' },
      { scene: '线上排查', title: '🔎 结算接口｜排查偶发 502 问题' },
      { scene: '技术调研', title: '🔎 离线分析｜PG 与 DuckDB 对比' }
    ],
    prompt: [
      '请按照以下「经典图标｜竖线」规范为当前会话提炼结构化侧边栏标题：',
      '1. 统一格式：<类别emoji> <核心对象>｜<持续目标>',
      '   - 类别 emoji 只能从以下 8 个中任选其一，后接 1 个半角空格：',
      '     🎬 内容制作（视频/脚本/剪辑/发布）',
      '     🧩 工具开发（代码/功能/插件/Bug 修复/脚本）',
      '     🔎 对比调研（模型对比/竞品分析/资料排查）',
      '     🎨 页面设计（布局/UI 美化/动效/样式还原）',
      '     📝 方法整理（文档/报告/方案/PPT/规范整理）',
      '     📅 日程安排（会议/日程/提醒/待办）',
      '     ⚙️ 环境配置（安装/部署/权限/连接配置）',
      '     💬 一般讨论（明确主题但不属于上述类别）',
      '   - 必须包含且仅包含 1 个全角竖线「｜」，左右均不可为空且竖线两侧不加空格。',
      '   - 对象在前（写具体模块、产品、工具或主题名，不以“优化/制作/修复”等动词开头）；目标在后（简短自然短语，表达持续主线目标，不堆叠临时测试或提交步骤）。',
      '   - 总长度控制在 8~36 字符（最长不超过 48 字符），语言跟随用户近期主要交流语言，专业术语保留原文。',
      ...SHARED_STABILITY_AND_SAFETY_RULES
    ].join('\n'),
    validationStyle: 'legacy-emoji',
    minLength: 4,
    maxLength: 48
  }
];

export function getAutoTitleRulePreset(id?: string): AutoTitleRulePreset {
  const found = AUTO_TITLE_RULE_PRESETS.find((p) => p.id === id);
  return found ?? AUTO_TITLE_RULE_PRESETS[0];
}

const EFFORT_LABEL_I18N: Record<AutoTitleEffort, readonly [string, string]> = {
  low: ['Low（極速低耗）', 'Low (Fast & light)'],
  medium: ['Medium（均衡）', 'Medium (Balanced)'],
  high: ['High（深度語意）', 'High (Deep semantics)'],
  xhigh: ['XHigh（極限推導）', 'XHigh (Max reasoning)']
};

const MODEL_DESC_I18N: Record<string, readonly [string, string]> = {
  'gemini-4-hydrogen': ['輕快新一代模型（推薦預設）', 'Fast next-gen model (Recommended)'],
  'gemini-helium': ['高能效全檔推理模型（512K 上下文）', 'Efficient all-tier reasoning (512K)'],
  'gemini-4-argon': ['準確度與速度均衡', 'Balanced accuracy & speed'],
  'gemini-4-carbon': ['複雜多輪語境理解更穩', 'Steady multi-turn context'],
  'gemini-4-neon': ['旗艦級標題提煉品質', 'Flagship title quality'],
  'claude-sonnet-5-5': ['中文與技術文案細膩準確', 'Sharp technical & bilingual phrasing'],
  'claude-opus-5-5': ['頂級語意總結能力', 'Top-tier semantic synthesis'],
  'gpt-oss-120b': ['開源大參數模型（固定 Medium）', 'Open-weight model (Medium only)']
};

interface RulePresetLocalizedMeta {
  labelTw: string;
  labelEn: string;
  badgeTw?: string;
  badgeEn?: string;
  summaryTw: string;
  summaryEn: string;
  formatHintTw: string;
  formatHintEn: string;
  examplesTw: readonly AutoTitleRuleExample[];
  examplesEn: readonly AutoTitleRuleExample[];
  promptEn: string;
}

const SHARED_STABILITY_AND_SAFETY_RULES_EN = [
  '2. Stability:',
  '   - Return action="rename" only when the current title is empty, violates the rule, or the user shifts to a new main goal;',
  '   - Return action="keep" unchanged when the current title already summarizes the main goal accurately;',
  '   - Return action="keep" for greetings, short acknowledgments, or insufficient context.',
  '3. Deduplication & Safety:',
  '   - Avoid colliding with existing titles in the same project by distinguishing module, issue, or goal;',
  '   - Never include absolute paths, URLs, secrets, tokens, emails, phone numbers, or line breaks.'
];

const RULE_PRESET_I18N: Record<AutoTitleRulePresetId, RulePresetLocalizedMeta> = {
  concise: {
    labelTw: '極簡直述',
    labelEn: 'Concise Plain',
    badgeTw: '推薦預設',
    badgeEn: 'Recommended',
    summaryTw: '一句自然短語直接概括對話核心，零表情、零分隔符，觀感清爽。',
    summaryEn: 'One clean natural phrase summarizing the core topic — no emoji or dividers.',
    formatHintTw: '自然短句 · 8~22 字 · 無表情/無豎線',
    formatHintEn: 'Natural phrase · 3–7 words · No emoji or pipes',
    examplesTw: [
      { scene: '功能改造', title: '最佳化自動命名規則與預置設定' },
      { scene: '線上排查', title: '排查結算介面 502 連線池耗盡' },
      { scene: '技術調研', title: '比較 PostgreSQL 與 DuckDB 離線分析方案' }
    ],
    examplesEn: [
      { scene: 'Feature', title: 'Refine auto-title rules and presets' },
      { scene: 'Incident', title: 'Debug billing API 502 pool exhaustion' },
      { scene: 'Research', title: 'Compare PostgreSQL vs DuckDB offline analytics' }
    ],
    promptEn: [
      'Generate a clean, direct sidebar title following the "Concise Plain" rule:',
      '1. Content & Style:',
      '   - Use one short natural phrase capturing the core intent and subject.',
      '   - No emoji, icons, pipes (|), bracket prefixes, or decorative dividers.',
      '   - Stay specific; avoid vague phrases or transient single-step commands.',
      '   - Keep within 3–7 English words (max 36 chars), matching the user language.',
      ...SHARED_STABILITY_AND_SAFETY_RULES_EN
    ].join('\n')
  },
  'topic-first': {
    labelTw: '主題前置',
    labelEn: 'Topic First',
    summaryTw: '核心模組或主題詞置頂，用單空格銜接事項，側邊欄從左往右掃讀更齊整。',
    summaryEn: 'Put the module or topic first, followed by a space and task for fast scanning.',
    formatHintTw: '<核心對象> <具體事項> · 8~24 字 · 無符號',
    formatHintEn: '<Topic> <Action> · 3–8 words · No symbols',
    examplesTw: [
      { scene: '功能改造', title: '自動命名 預設規則最佳化與預置選擇' },
      { scene: '線上排查', title: '結算介面 502 連線池耗盡排查' },
      { scene: '技術調研', title: '離線分析方案 PostgreSQL 與 DuckDB 比較' }
    ],
    examplesEn: [
      { scene: 'Feature', title: 'Auto-title preset rules and picker' },
      { scene: 'Incident', title: 'Billing API 502 pool exhaustion fix' },
      { scene: 'Research', title: 'Offline analytics PostgreSQL vs DuckDB' }
    ],
    promptEn: [
      'Generate a scannable sidebar title following the "Topic First" rule:',
      '1. Structure:',
      '   - Format "<Topic> <Action>": lead with the concrete module, system, or subject, then one space and the goal.',
      '   - Avoid leading with verbs; avoid emoji, pipes (|), slashes, or brackets.',
      '   - Keep within 3–8 English words (max 40 chars), matching the user language.',
      ...SHARED_STABILITY_AND_SAFETY_RULES_EN
    ].join('\n')
  },
  'tag-lite': {
    labelTw: '輕量標籤',
    labelEn: 'Light Tag',
    summaryTw: '僅在開頭使用 2 字方括號區分任務類型，零表情無豎線，兼顧分類與克制。',
    summaryEn: 'Start with a short bracketed task tag — structured without visual clutter.',
    formatHintTw: '[類型] 一句話概括 · 開發/修復/排查/最佳化/設計/調研/文件/問答',
    formatHintEn: '[Type] Summary · Feat/Fix/Debug/Opt/Design/Research/Docs/Q&A',
    examplesTw: [
      { scene: '功能改造', title: '[最佳化] 自動命名預置規則與設定頁' },
      { scene: '線上排查', title: '[排查] 結算介面偶發 502 連線池耗盡' },
      { scene: '技術調研', title: '[調研] PostgreSQL 與 DuckDB 離線分析比較' }
    ],
    examplesEn: [
      { scene: 'Feature', title: '[Opt] Auto-title presets and settings UI' },
      { scene: 'Incident', title: '[Debug] Billing API 502 pool exhaustion' },
      { scene: 'Research', title: '[Research] PostgreSQL vs DuckDB analytics' }
    ],
    promptEn: [
      'Generate a lightly tagged sidebar title following the "Light Tag" rule:',
      '1. Format: [Type] Concise summary',
      '   - Pick one tag: [Feat] / [Fix] / [Debug] / [Opt] / [Design] / [Research] / [Docs] / [Q&A], followed by one space.',
      '   - No emoji, icons, or pipe separators (|); max 44 chars.',
      ...SHARED_STABILITY_AND_SAFETY_RULES_EN
    ].join('\n')
  },
  'ultra-short': {
    labelTw: '極短摘要',
    labelEn: 'Ultra Short',
    summaryTw: '極致壓縮冗餘修飾詞，控制在 5~14 字，專治窄側邊欄省略號截斷。',
    summaryEn: 'Tight keyword phrase (2–4 words) designed for narrow sidebars without ellipsis.',
    formatHintTw: '緊湊關鍵詞組 · 5~14 字 · 適配窄側欄',
    formatHintEn: 'Compact keywords · 2–4 words · Narrow sidebar fit',
    examplesTw: [
      { scene: '功能改造', title: '自動命名規則最佳化' },
      { scene: '線上排查', title: '結算介面 502 排查' },
      { scene: '技術調研', title: 'PG 與 DuckDB 方案比較' }
    ],
    examplesEn: [
      { scene: 'Feature', title: 'Auto-title rule polish' },
      { scene: 'Incident', title: 'Billing 502 fix' },
      { scene: 'Research', title: 'PG vs DuckDB' }
    ],
    promptEn: [
      'Generate a compact title following the "Ultra Short" rule:',
      '1. Content & Length:',
      '   - Keep only 1 core subject + 1 action; drop filler words.',
      '   - Strictly 2–4 English words (max 22 chars) to avoid sidebar truncation.',
      '   - No emoji, pipes (|), or brackets; common abbreviations (PG, K8S, SQL) allowed.',
      ...SHARED_STABILITY_AND_SAFETY_RULES_EN
    ].join('\n')
  },
  'issue-anchor': {
    labelTw: '工程檢索風',
    labelEn: 'Issue Anchor',
    summaryTw: '優先保留 Bug 號、模組/介面識別碼或錯誤碼等錨點，方便日後搜尋回溯。',
    summaryEn: 'Keep issue IDs, module names, or error codes up front for effortless search.',
    formatHintTw: '編號/模組錨點 + 核心動作 · 8~26 字 · 無表情',
    formatHintEn: 'ID / module anchor + action · No emoji',
    examplesTw: [
      { scene: '功能改造', title: 'autoTitle 預置規則與範例預覽改造' },
      { scene: '線上排查', title: 'Bug#128951 結算介面 502 排查' },
      { scene: '技術調研', title: 'DuckDB vs PostgreSQL 離線分析選型' }
    ],
    examplesEn: [
      { scene: 'Feature', title: 'autoTitle presets & preview UI' },
      { scene: 'Incident', title: 'Bug#128951 billing API 502 debug' },
      { scene: 'Research', title: 'DuckDB vs PostgreSQL analytics eval' }
    ],
    promptEn: [
      'Generate a search-friendly title following the "Issue Anchor" rule:',
      '1. Anchors & Content:',
      '   - Place explicit Bug/PR IDs, service/module identifiers, or error codes up front (e.g., Bug#128951, autoTitle, HTTP 502).',
      '   - Follow with a brief technical action; no emoji or pipes (|); max 46 chars.',
      ...SHARED_STABILITY_AND_SAFETY_RULES_EN
    ].join('\n')
  },
  'legacy-emoji': {
    labelTw: '經典圖示｜豎線',
    labelEn: 'Classic Emoji | Pipe',
    badgeTw: '舊版相容',
    badgeEn: 'Legacy',
    summaryTw: '沿用早期版本的分類 emoji 與全形豎線格式，供習慣舊樣式的使用者切換。',
    summaryEn: 'Classic category emoji + pipe separator format for users preferring the legacy style.',
    formatHintTw: '<類別emoji> <核心對象>｜<持續目標>',
    formatHintEn: '<Emoji> <Topic> | <Ongoing goal>',
    examplesTw: [
      { scene: '功能改造', title: '🧩 自動命名｜預置規則與範例預覽' },
      { scene: '線上排查', title: '🔎 結算介面｜排查偶發 502 問題' },
      { scene: '技術調研', title: '🔎 離線分析｜PG 與 DuckDB 比較' }
    ],
    examplesEn: [
      { scene: 'Feature', title: '🧩 Auto-title | Preset rules & preview' },
      { scene: 'Incident', title: '🔎 Billing API | Debug 502 pool issue' },
      { scene: 'Research', title: '🔎 Analytics | PG vs DuckDB comparison' }
    ],
    promptEn: [
      'Generate a structured legacy title following the "Classic Emoji | Pipe" rule:',
      '1. Format: <Category Emoji> <Subject> | <Ongoing Goal>',
      '   - Pick one emoji: 🎬 Media · 🧩 Dev · 🔎 Research · 🎨 UI · 📝 Docs · 📅 Schedule · ⚙️ Setup · 💬 Discussion.',
      '   - Include exactly one pipe separator; keep within 48 chars.',
      ...SHARED_STABILITY_AND_SAFETY_RULES_EN
    ].join('\n')
  }
};

export function getAutoTitleEffortLabel(id: AutoTitleEffort, locale?: string | null): string {
  const norm = normalizePluginLocale(locale);
  if (norm === 'en') return EFFORT_LABEL_I18N[id][1];
  if (norm === 'zh-TW') return EFFORT_LABEL_I18N[id][0];
  return AUTO_TITLE_EFFORT_SPECS.find((s) => s.id === id)?.label ?? id;
}

export function getAutoTitleModelDesc(preset: AutoTitleModelPreset, locale?: string | null): string {
  const norm = normalizePluginLocale(locale);
  const row = MODEL_DESC_I18N[preset.id];
  if (norm === 'en') return row?.[1] ?? preset.desc;
  if (norm === 'zh-TW') return row?.[0] ?? preset.desc;
  return preset.desc;
}

export function getAutoTitleRuleLocalized(
  preset: AutoTitleRulePreset,
  locale?: string | null
): {
  label: string;
  badge?: string;
  summary: string;
  formatHint: string;
  examples: readonly AutoTitleRuleExample[];
  prompt: string;
} {
  const norm = normalizePluginLocale(locale);
  const meta = RULE_PRESET_I18N[preset.id];
  if (norm === 'en') {
    return {
      label: meta.labelEn,
      badge: meta.badgeEn,
      summary: meta.summaryEn,
      formatHint: meta.formatHintEn,
      examples: meta.examplesEn,
      prompt: meta.promptEn
    };
  }
  if (norm === 'zh-TW') {
    return {
      label: meta.labelTw,
      badge: meta.badgeTw,
      summary: meta.summaryTw,
      formatHint: meta.formatHintTw,
      examples: meta.examplesTw,
      prompt: toTraditionalZh(preset.prompt)
    };
  }
  return {
    label: preset.label,
    badge: preset.badge,
    summary: preset.summary,
    formatHint: preset.formatHint,
    examples: preset.examples,
    prompt: preset.prompt
  };
}

export const DEFAULT_AUTO_TITLE_PROMPT = /* @__PURE__ */ getAutoTitleRulePreset(DEFAULT_AUTO_TITLE_RULE_PRESET_ID).prompt;
