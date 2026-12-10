// Smoked Obsidian 洁净室原创纯 CSS 宿主组件精修层
// 核心工艺原则（严格遵循合规门禁与 frontend-ui-craft.md）：
// 1. 绝不对宿主全局容器（html/body/main/aside/#root/#app）设置 position / transform / z-index / backdrop-filter；
// 2. 零实时模糊开销：使用「实底 + 172° 斜向微光泽 + 1px 顶缘 Specular 内高光 + 羽化分割线」打造烟熏切面质感；
// 3. 全程支持独立开关与秒级热更新，尊重 prefers-reduced-motion 与 motionLevel === 'off'。

import type {
  PrismAccentPreset,
  PrismAmbientIntensity,
  PrismBubbleStyle,
  PrismCornerStyle,
  PrismMotionLevel
} from '../shared/types.js';
import { resolveAccentPalette, resolveCornerRadiusTokens } from './prism-fx.js';

export interface SurfacePolishOptions {
  enabled: boolean;
  isDark: boolean;
  accentPreset?: PrismAccentPreset;
  cornerStyle?: PrismCornerStyle;
  ambientIntensity?: PrismAmbientIntensity;
  bubbleStyle?: PrismBubbleStyle;
  motionLevel?: PrismMotionLevel;
  lowSpecNoBlurMode?: boolean;
}

let cachedNoiseUri: string | null = null;

/**
 * 一次性生成极轻静态微颗粒蓝噪 Data URI（0fps，仅在浏览器端首次调用离屏 Canvas 生成 128×128 静态 PNG 并缓存；
 * Node/SSR 环境返回内置轻量 SVG feTurbulence 静态纹理降级，无运行时帧耗）。
 */
export function getStaticBlueNoiseDataUri(): string {
  if (cachedNoiseUri !== null) return cachedNoiseUri;
  try {
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const img = ctx.createImageData(128, 128);
        const data = img.data;
        // 确定性哈希蓝噪近似分布（高频抖动、无周期条纹）
        for (let y = 0; y < 128; y += 1) {
          for (let x = 0; x < 128; x += 1) {
            const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
            const n = h - Math.floor(h);
            const v = Math.floor(n * 255);
            const idx = (y * 128 + x) * 4;
            data[idx] = v;
            data[idx + 1] = v;
            data[idx + 2] = v;
            data[idx + 3] = 28;
          }
        }
        ctx.putImageData(img, 0, 0);
        const url = canvas.toDataURL('image/png');
        if (url.startsWith('data:image/png;base64,')) {
          cachedNoiseUri = url;
          return cachedNoiseUri;
        }
      }
    }
  } catch {
    // 非浏览器环境或受限 Canvas 回退静态纹理
  }
  cachedNoiseUri =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='64' height='64' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E";
  return cachedNoiseUri;
}

/**
 * 构建 13-stop 平滑 Scrim 顶缘渐变（避免线性渐变硬边折痕）。
 */
export function buildSmoothScrimGradient(isDark: boolean, alphaScale: number): string {
  const baseRgb = isDark ? '8, 10, 15' : '244, 246, 250';
  const stops: ReadonlyArray<[number, number]> = [
    [0, 0.72], [8, 0.65], [16, 0.56], [25, 0.46], [34, 0.36],
    [44, 0.27], [54, 0.19], [64, 0.13], [74, 0.08], [82, 0.045],
    [89, 0.02], [95, 0.008], [100, 0]
  ];
  const parts = stops.map(([pct, a]) => `rgba(${baseRgb}, ${(a * alphaScale).toFixed(3)}) ${pct}%`);
  return `linear-gradient(180deg, ${parts.join(', ')})`;
}

/**
 * 构建 Smoked Obsidian 纯 CSS 宿主组件精修样式。
 * 关闭时返回空字符串，保证 100% 可逆。
 */
export function buildHostSurfacePolishCss(opts: SurfacePolishOptions): string {
  if (!opts.enabled) return '';

  const accent = resolveAccentPalette(opts.accentPreset, opts.isDark);
  const corners = resolveCornerRadiusTokens(opts.cornerStyle);
  const ambientRaw = typeof opts.ambientIntensity === 'number' ? opts.ambientIntensity : 70;
  const ambient = Math.max(0, Math.min(1, ambientRaw / 100));
  const motionOff = opts.motionLevel === 'off';
  const bubbleStyle = opts.bubbleStyle || 'subtle';

  const sheenTop = opts.isDark
    ? `rgba(255, 255, 255, ${(0.042 * ambient).toFixed(3)})`
    : `rgba(255, 255, 255, ${(0.72 * ambient).toFixed(3)})`;
  const sheenBottom = opts.isDark
    ? `rgba(0, 0, 0, ${(0.12 * ambient).toFixed(3)})`
    : `rgba(15, 23, 42, ${(0.025 * ambient).toFixed(3)})`;
  const specular = opts.isDark
    ? `inset 0 1px 0 rgba(255, 255, 255, ${(0.075 * Math.max(0.25, ambient)).toFixed(3)})`
    : `inset 0 1px 0 rgba(255, 255, 255, ${(0.85 * Math.max(0.25, ambient)).toFixed(3)})`;
  const hairBorder = opts.isDark ? 'rgba(255, 255, 255, 0.085)' : 'rgba(15, 23, 42, 0.08)';
  const subtleBg = opts.isDark ? 'rgba(255, 255, 255, 0.028)' : 'rgba(15, 23, 42, 0.028)';
  const noiseCss =
    !opts.lowSpecNoBlurMode && ambient >= 0.35
      ? `background-image: linear-gradient(174deg, ${sheenTop} 0%, transparent 46%, ${sheenBottom} 100%), url("${getStaticBlueNoiseDataUri()}");`
      : `background-image: linear-gradient(174deg, ${sheenTop} 0%, transparent 46%, ${sheenBottom} 100%);`;
  const scrimGradient = buildSmoothScrimGradient(opts.isDark, Math.max(0.35, ambient));

  let userBubbleCss = `
    [data-testid="user-message"] {
      border-radius: ${corners.lg};
      box-shadow: ${specular};
      background-image: linear-gradient(172deg, ${sheenTop} 0%, transparent 52%);
    }
  `;
  if (bubbleStyle === 'prism') {
    userBubbleCss = `
      [data-testid="user-message"] {
        position: relative;
        border-radius: ${corners.lg};
        box-shadow: ${specular};
        background-image: linear-gradient(172deg, ${sheenTop} 0%, transparent 52%);
      }
      [data-testid="user-message"]::before {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        padding: 1px;
        background: linear-gradient(135deg, rgba(${accent.rgb}, ${(0.48 * Math.max(0.4, ambient)).toFixed(2)}), rgba(${accent.rgb2}, ${(0.22 * Math.max(0.4, ambient)).toFixed(2)}), transparent 68%);
        -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        mask-composite: exclude;
        pointer-events: none;
      }
    `;
  } else if (bubbleStyle === 'aurora') {
    userBubbleCss = `
      [data-testid="user-message"] {
        border-radius: ${corners.lg};
        border: 1px solid rgba(${accent.rgb}, ${(0.28 * Math.max(0.4, ambient)).toFixed(2)});
        background-image: radial-gradient(110% 90% at 0% 0%, rgba(${accent.rgb}, ${(0.12 * ambient).toFixed(3)}), transparent 62%), radial-gradient(90% 80% at 100% 100%, rgba(${accent.rgb2}, ${(0.09 * ambient).toFixed(3)}), transparent 64%);
        box-shadow: ${specular}, 0 6px 18px rgba(${accent.rgb}, ${(0.08 * ambient).toFixed(3)});
      }
    `;
  }

  const stopRingCss = motionOff
    ? `
      button[data-testid="stop-button"],
      button[aria-label*="Stop execution" i],
      button[aria-label*="停止执行"] {
        box-shadow: 0 0 0 1.5px rgba(244, 63, 94, 0.55) !important;
      }
    `
    : `
      @keyframes agy-prism-stop-orbit {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      button[data-testid="stop-button"],
      button[aria-label*="Stop execution" i],
      button[aria-label*="停止执行"] {
        position: relative;
        isolation: isolate;
      }
      button[data-testid="stop-button"]::after,
      button[aria-label*="Stop execution" i]::after,
      button[aria-label*="停止执行"]::after {
        content: "";
        position: absolute;
        inset: -2px;
        border-radius: inherit;
        padding: 1.5px;
        background: conic-gradient(from 0deg, rgba(244, 63, 94, 0.85), rgba(${accent.rgb}, 0.55), transparent 62%, rgba(244, 63, 94, 0.85));
        -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        mask-composite: exclude;
        animation: agy-prism-stop-orbit 2.4s linear infinite;
        pointer-events: none;
      }
    `;

  return `
    /* ===== Smoked Obsidian 纯 CSS 组件精修层（零全局实时模糊开销） ===== */
    /* 1. 全界面等宽数字稳定性与 CJK 排印微调 */
    [data-testid="conversation-view"],
    [data-testid="conversation-list-sidebar"] {
      font-variant-numeric: tabular-nums;
      -webkit-font-smoothing: antialiased;
    }

    /* 2. 烟熏切面卡片（实底 + 174° 斜向光泽 + 1px 顶缘高光 + 静态蓝噪纹） */
    .surface-composer-card,
    [data-testid="agent-input-box"] {
      ${noiseCss}
    }

    /* 3. 去双框工艺：收敛工具变更卡、折叠工具组与行内芯片的冗余套娃边框 */
    [data-testid="changed-files-card"],
    [data-testid="tool-group-collapsible"],
    [data-testid="worked-for-collapsible"] {
      border-radius: ${corners.md};
      border: 1px solid ${hairBorder};
      box-shadow: ${specular};
    }
    [data-testid="changed-files-card"] > div,
    [data-testid="tool-group-collapsible"] > div {
      border-color: transparent;
    }
    [data-testid="step-plan-chip"] {
      border-radius: ${corners.sm};
      border-color: ${hairBorder};
      background-color: ${subtleBg};
    }

    /* 4. 羽化渐隐分割线 */
    [data-testid="conversation-view"] hr {
      border: 0;
      height: 1px;
      background: linear-gradient(90deg, transparent, ${hairBorder} 18%, ${hairBorder} 82%, transparent);
    }

    /* 5. 用户消息气泡风格（subtle / prism 棱镜镂空细边 / aurora 极光） */
    ${userBubbleCss}

    /* 6. 石墨键帽底槽背光「允许执行」主按钮 */
    button[data-testid="approve-button"],
    button[data-testid="allow-button"],
    button[data-action="allow"] {
      border-radius: ${corners.sm};
      box-shadow: ${specular}, inset 0 -2px 0 rgba(16, 185, 129, 0.42), 0 4px 14px rgba(16, 185, 129, ${(0.18 * Math.max(0.3, ambient)).toFixed(2)});
      transition: transform 120ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 150ms ease;
    }
    button[data-testid="approve-button"]:active,
    button[data-testid="allow-button"]:active,
    button[data-action="allow"]:active {
      transform: translateY(1px);
    }

    /* 7. 旋转圆锥微光停止键 */
    ${stopRingCss}

    /* 8. 原生侧栏悬停与活跃行 3px 光条 + 径向微光晕染 + 高对比内描边 + 主会话/子代理形态区分 */
    [data-testid="conversation-row-sidebar"] {
      position: relative;
      border-radius: ${corners.sm};
      transition: background-color 120ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 120ms ease;
    }
    [data-testid="conversation-row-sidebar"]:hover,
    [data-testid="conversation-row-sidebar"]:focus-within {
      background-color: rgba(${accent.rgb}, ${opts.isDark ? '0.16' : '0.10'});
      box-shadow: inset 2.5px 0 0 rgba(${accent.rgb}, 0.85), inset 0 0 0 1px rgba(${accent.rgb}, ${opts.isDark ? '0.38' : '0.28'});
    }
    [data-testid="conversation-row-sidebar"][aria-current="page"],
    [data-testid="conversation-row-sidebar"][data-active="true"],
    [data-testid="conversation-row-sidebar"][aria-selected="true"],
    [data-testid="conversation-row-sidebar"][data-agy-prism-sidebar-active="1"] {
      position: relative;
      border-radius: ${corners.sm};
      background-color: rgba(${accent.rgb}, ${opts.isDark ? '0.22' : '0.13'});
      background-image: radial-gradient(92% 125% at 0% 50%, rgba(${accent.rgb}, ${(0.24 * Math.max(0.45, ambient)).toFixed(3)}), transparent 78%);
      box-shadow: inset 0 0 0 1px rgba(${accent.rgb}, ${opts.isDark ? '0.52' : '0.38'}), ${specular};
    }
    [data-testid="conversation-row-sidebar"][aria-current="page"]::before,
    [data-testid="conversation-row-sidebar"][data-active="true"]::before,
    [data-testid="conversation-row-sidebar"][aria-selected="true"]::before,
    [data-testid="conversation-row-sidebar"][data-agy-prism-sidebar-active="1"]::before {
      content: "";
      position: absolute;
      left: 0;
      top: 4px;
      bottom: 4px;
      width: 3px;
      border-radius: 999px;
      background: ${accent.hex};
      box-shadow: 0 0 8px rgba(${accent.rgb}, ${opts.isDark ? '0.58' : '0.34'});
      pointer-events: none;
      z-index: 1;
    }
    [data-testid="conversation-row-sidebar"][data-subagent="true"]::after {
      content: "";
      display: inline-block;
      width: 7px;
      height: 2px;
      border-radius: 999px;
      background: rgba(${accent.rgb}, 0.72);
      margin-left: 4px;
      vertical-align: middle;
    }

    /* 9. ask_question 交互选项卡片选中态明确高亮 */
    [data-testid*="question-option"][aria-checked="true"],
    [data-testid*="question-option"][aria-selected="true"],
    [data-testid*="ask-question"] [role="radio"][aria-checked="true"],
    [data-testid*="ask-question"] [role="checkbox"][aria-checked="true"] {
      border-color: rgba(${accent.rgb}, 0.56) !important;
      background-color: rgba(${accent.rgb}, ${opts.isDark ? '0.13' : '0.09'}) !important;
      box-shadow: ${specular};
    }

    /* 10. 对话区顶部 13-stop 平滑 Scrim 护字与嵌套滚动条阶梯错位 */
    [data-testid="conversation-view"] [data-testid="autoscroll-viewport"]::before {
      content: "";
      position: sticky;
      top: 0;
      display: block;
      height: 14px;
      margin-bottom: -14px;
      background: ${scrimGradient};
      pointer-events: none;
      z-index: 2;
    }
    pre::-webkit-scrollbar,
    [data-testid="diff-view"]::-webkit-scrollbar {
      width: 5px;
      height: 5px;
    }

    @media (prefers-reduced-motion: reduce) {
      button[data-testid="stop-button"]::after,
      button[aria-label*="Stop execution" i]::after,
      button[aria-label*="停止执行"]::after {
        animation: none !important;
      }
    }
  `;
}
