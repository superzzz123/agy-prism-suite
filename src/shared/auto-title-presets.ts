// 自动命名模型预设、思考档位组合解析与默认命名规则（前端 MCP App 与后端引擎共享，零 Node 依赖）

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

export const AUTO_TITLE_MODEL_PRESETS: AutoTitleModelPreset[] = [
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    desc: '极速低开销（推荐默认）',
    supportedEfforts: ['low', 'medium', 'high']
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    desc: '轻快新一代模型',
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

export const DEFAULT_AUTO_TITLE_PROMPT = [
  '请按照以下默认规范为当前会话提炼简明、稳定的侧边栏标题：',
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
  '2. 主线稳定性：',
  '   - 仅当当前标题为空、不符合规范、或用户明确转向新主线时才返回 action="rename"；',
  '   - 若当前标题已经符合规范且主线仍然准确，必须返回 action="keep" 并原样保留旧标题；',
  '   - 若对话仅含问候、确认或信息不足，返回 action="keep"。',
  '3. 避重与安全：',
  '   - 避免与同项目已有标题完全重名，优先用有依据的模块名或目标差异区分；',
  '   - 严禁包含绝对路径、URL、密钥、Token、邮箱、手机号或换行符。'
].join('\n');

const EFFORT_ORDER: AutoTitleEffort[] = ['low', 'medium', 'high', 'xhigh'];

/** 将用户配置的模型（模型族名或完整 ID）与思考等级解析为本机 agy CLI 精确参数 */
export function resolveCliModelAndEffort(
  configuredModel: string,
  configuredEffort: AutoTitleEffort
): { cliModel: string; effectiveEffort: AutoTitleEffort; displayLabel: string; preset?: AutoTitleModelPreset } {
  const raw = (configuredModel || 'gemini-3.8-flash').trim();
  const suffixMatch = /^(.*?)-(low|medium|high|xhigh)$/i.exec(raw);
  const baseFamily = (suffixMatch ? suffixMatch[1] : raw).toLowerCase();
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

  return {
    cliModel: raw,
    effectiveEffort,
    displayLabel: `${raw} (${effectiveEffort})`
  };
}
