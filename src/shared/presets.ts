// 4 套场景一键预设（Observe 纯观测 / Eco 极致省流 / Focus 专注编码 / Prism 全效光学）
// 场景仅调整功能开关，保留用户自定义数组、数值阈值、快捷键和单击打开偏好。

import { normalizePluginLocale } from '../i18n/locale-utils.js';
import type { PrismScenePresetId } from './types.js';

export interface ScenePresetDefinition {
  id: PrismScenePresetId;
  title: string;
  subtitle: string;
  patch: Record<string, unknown>;
}

export const PRISM_SCENE_PRESETS: readonly ScenePresetDefinition[] = [
  {
    id: 'observe',
    title: '纯净观测 Observe',
    subtitle: '只读监控与统计',
    patch: {
      appearance: { motionLevel: 'off', vialAnimation: false, compactDensity: false },
      fastSuite: { enabled: false, sessionSnapshot: false },
      telemetry: { cacheTtlEnabled: true, contextXrayEnabled: true, subagentAggregation: true, modelConsistencyCheck: true },
      guardrails: {
        loopWarningEnabled: true, sensitiveFileGate: false, dangerousCommandGate: false, largeReadHint: false,
        preventWholeFileRewrite: false, ignoreFileReadGate: false, retryStormWarningEnabled: true,
        readonlyCommandAllowlistEnabled: false, compactAnchorRulesEnabled: false
      },
      performance: {
        domTurboEnabled: false, antiScrollJumpEnabled: true, lowSpecNoBlurMode: true,
        outputCompressionEnabled: false
      },
      workspaceUx: {
        quickLookEnabled: false, quickSwitcherEnabled: false, sidebarBadgesEnabled: false, edgeDockEnabled: false,
        taxonomyEnabled: true, dragDropEnabled: false, draftVaultEnabled: false,
        promptQueueEnabled: false, promptQueueAutoSend: false,
        quoteTrayEnabled: false, snippetsEnabled: false
      },
      walUndo: { enabled: false },
      layer2Cdp: { enabled: false, theme: false, vial: false, mascot: false, effortSlider: false }
    }
  },
  {
    id: 'eco',
    title: '极致省流 Eco',
    subtitle: '加速省额，关闭动效与宠物',
    patch: {
      appearance: { motionLevel: 'off', vialAnimation: false, compactDensity: true },
      fastSuite: { enabled: true, sessionSnapshot: true },
      telemetry: { cacheTtlEnabled: true, contextXrayEnabled: true, subagentAggregation: true, modelConsistencyCheck: true },
      guardrails: {
        loopWarningEnabled: true, sensitiveFileGate: false, dangerousCommandGate: false, largeReadHint: true,
        preventWholeFileRewrite: true, ignoreFileReadGate: true, retryStormWarningEnabled: true,
        readonlyCommandAllowlistEnabled: false, compactAnchorRulesEnabled: false
      },
      performance: {
        domTurboEnabled: true, antiScrollJumpEnabled: true, lowSpecNoBlurMode: true,
        outputCompressionEnabled: true
      },
      workspaceUx: {
        quickLookEnabled: true, quickSwitcherEnabled: true, sidebarBadgesEnabled: false, edgeDockEnabled: false,
        taxonomyEnabled: true, dragDropEnabled: false, draftVaultEnabled: true,
        promptQueueEnabled: true, promptQueueAutoSend: false,
        quoteTrayEnabled: true, snippetsEnabled: true
      },
      walUndo: { enabled: false },
      layer2Cdp: { enabled: true, theme: true, vial: false, mascot: false, effortSlider: true }
    }
  },
  {
    id: 'focus',
    title: '专注编码 Focus',
    subtitle: '紧凑布局与安全护栏',
    patch: {
      appearance: { motionLevel: 'subtle', vialAnimation: true, compactDensity: true },
      fastSuite: { enabled: true, sessionSnapshot: true },
      telemetry: { cacheTtlEnabled: true, contextXrayEnabled: true, subagentAggregation: true, modelConsistencyCheck: true },
      guardrails: {
        loopWarningEnabled: true, sensitiveFileGate: true, dangerousCommandGate: true, largeReadHint: false,
        preventWholeFileRewrite: true, ignoreFileReadGate: false, retryStormWarningEnabled: true,
        readonlyCommandAllowlistEnabled: false, compactAnchorRulesEnabled: false
      },
      performance: {
        domTurboEnabled: true, antiScrollJumpEnabled: true, lowSpecNoBlurMode: false,
        outputCompressionEnabled: true
      },
      workspaceUx: {
        quickLookEnabled: true, quickSwitcherEnabled: true, sidebarBadgesEnabled: true, edgeDockEnabled: false,
        taxonomyEnabled: true, dragDropEnabled: true, draftVaultEnabled: true,
        promptQueueEnabled: true, promptQueueAutoSend: false,
        quoteTrayEnabled: true, snippetsEnabled: true
      },
      walUndo: { enabled: false },
      layer2Cdp: { enabled: true, theme: true, vial: true, mascot: false, effortSlider: true }
    }
  },
  {
    id: 'prism',
    title: '全效棱镜 Prism',
    subtitle: '主题、动效与宠物全开',
    patch: {
      appearance: { motionLevel: 'full', vialAnimation: true, compactDensity: false },
      fastSuite: { enabled: true, sessionSnapshot: true },
      telemetry: { cacheTtlEnabled: true, contextXrayEnabled: true, subagentAggregation: true, modelConsistencyCheck: true },
      guardrails: {
        loopWarningEnabled: true, sensitiveFileGate: false, dangerousCommandGate: false, largeReadHint: false,
        preventWholeFileRewrite: false, ignoreFileReadGate: false, retryStormWarningEnabled: true,
        readonlyCommandAllowlistEnabled: false, compactAnchorRulesEnabled: false
      },
      performance: {
        domTurboEnabled: true, antiScrollJumpEnabled: true, lowSpecNoBlurMode: false,
        outputCompressionEnabled: true
      },
      workspaceUx: {
        quickLookEnabled: true, quickSwitcherEnabled: true, sidebarBadgesEnabled: true, edgeDockEnabled: true,
        taxonomyEnabled: true, dragDropEnabled: true, draftVaultEnabled: true,
        promptQueueEnabled: true, promptQueueAutoSend: false,
        quoteTrayEnabled: true, snippetsEnabled: true
      },
      walUndo: { enabled: false },
      layer2Cdp: { enabled: true, theme: true, vial: true, mascot: true, effortSlider: true }
    }
  }
];

export function getScenePreset(id: string): ScenePresetDefinition | null {
  return PRISM_SCENE_PRESETS.find((p) => p.id === id) ?? null;
}

const SCENE_PRESET_I18N: Record<
  PrismScenePresetId,
  readonly [string, string, string, string, string, string]
> = {
  observe: ['观测', '觀測', 'Observe', '唯讀監控與統計', 'Observe', 'Read-only monitoring & stats'],
  eco: ['省流', '省流', 'Eco', '加速省額，關閉動效與寵物', 'Eco', 'Speed up & save quota; effects off'],
  focus: ['专注', '專注', 'Focus', '緊湊版面與安全護欄', 'Focus', 'Compact layout & safety guardrails'],
  prism: ['全效', '全效', 'Prism', '主題、動效與寵物全開', 'Prism', 'Full themes, motion & pets']
};

export function getScenePresetShortLabel(id: PrismScenePresetId, locale?: string | null): string {
  const row = SCENE_PRESET_I18N[id];
  const norm = normalizePluginLocale(locale);
  if (norm === 'en') return row[2];
  if (norm === 'zh-TW') return row[1];
  return row[0];
}

export function getScenePresetTitle(preset: ScenePresetDefinition, locale?: string | null): string {
  const row = SCENE_PRESET_I18N[preset.id];
  const norm = normalizePluginLocale(locale);
  if (norm === 'en') return row[4];
  if (norm === 'zh-TW') {
    return preset.title
      .replace('纯净观测', '純淨觀測')
      .replace('极致省流', '極致省流')
      .replace('专注编码', '專注編碼')
      .replace('全效棱镜', '全效稜鏡');
  }
  return preset.title;
}

export function getScenePresetSubtitle(preset: ScenePresetDefinition, locale?: string | null): string {
  const row = SCENE_PRESET_I18N[preset.id];
  const norm = normalizePluginLocale(locale);
  if (norm === 'en') return row[5];
  if (norm === 'zh-TW') return row[3];
  return preset.subtitle;
}
