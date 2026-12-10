// 物理弹簧预编译 CSS linear(...) 曲线与径向扩散 View Transition 换肤引擎
// 100% 洁净室实现：零 JS rAF 循环，所有缓动预编译为原生 CSS linear(...) 走 GPU 合成器；
// 严格遵守无障碍底线（prefers-reduced-motion / motionLevel === 'off' 自动降级）。

import type { PrismMotionLevel } from '../shared/types.js';

export interface SpringPhysicsParams {
  /** 刚度 k（推荐 180 ~ 420） */
  stiffness: number;
  /** 阻尼 c（推荐 18 ~ 34） */
  damping: number;
  /** 质量 m（默认 1） */
  mass?: number;
  /** 离散采样点数（默认 24，兼顾曲线平滑与 CSS 体积） */
  samples?: number;
}

/**
 * 求解二阶欠阻尼/临界阻尼/过阻尼弹簧微分方程：m·x'' + c·x' + k·(x - 1) = 0
 * 并将轨迹预编译为原生 CSS `linear(...)` 缓动函数，全程由浏览器 GPU 合成线程执行。
 */
export function compileSpringToCssLinear(params: SpringPhysicsParams): string {
  const k = Math.max(10, Number.isFinite(params.stiffness) ? params.stiffness : 280);
  const c = Math.max(1, Number.isFinite(params.damping) ? params.damping : 26);
  const m = Math.max(0.1, Number.isFinite(params.mass) ? params.mass! : 1);
  const samples = Math.min(48, Math.max(8, Math.round(params.samples ?? 22)));

  // 估算稳定收敛时间（保证尾帧精准停在 1.000）
  const omega0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));
  const settleSec = Math.min(1.4, Math.max(0.28, (zeta >= 1 ? 5.2 : 4.6) / Math.max(0.2, zeta * omega0)));

  const evalPosition = (t: number): number => {
    if (t <= 0) return 0;
    if (zeta < 1) {
      const wd = omega0 * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * omega0 * t);
      return 1 - decay * (Math.cos(wd * t) + ((zeta * omega0) / wd) * Math.sin(wd * t));
    }
    if (Math.abs(zeta - 1) < 1e-4) {
      const decay = Math.exp(-omega0 * t);
      return 1 - decay * (1 + omega0 * t);
    }
    const root = Math.sqrt(zeta * zeta - 1);
    const r1 = -omega0 * (zeta - root);
    const r2 = -omega0 * (zeta + root);
    const a = r2 / (r2 - r1);
    const b = -r1 / (r2 - r1);
    return 1 - (a * Math.exp(r1 * t) + b * Math.exp(r2 * t));
  };

  const points: string[] = ['0'];
  for (let i = 1; i < samples; i += 1) {
    const t = (i / samples) * settleSec;
    const val = evalPosition(t);
    points.push(Number(val.toFixed(4)).toString());
  }
  points.push('1');
  return `linear(${points.join(', ')})`;
}

/** 预编译三档光学物理弹簧缓动常量（启动期一次性计算，零运行时损耗）。 */
export const PRISM_SPRING_EASINGS = {
  /** 弹窗、气泡与按钮按压快弹 */
  snappy: compileSpringToCssLinear({ stiffness: 360, damping: 28, mass: 1, samples: 20 }),
  /** 抽屉展开、面板切换与滑块收束 */
  gentle: compileSpringToCssLinear({ stiffness: 220, damping: 26, mass: 1, samples: 22 }),
  /** 徽章弹入与卡片轻回弹 */
  bouncy: compileSpringToCssLinear({ stiffness: 320, damping: 20, mass: 1, samples: 24 })
} as const;

/** 生成物理弹簧 CSS 变量与 View Transition 径向切肤样式。 */
export function buildMotionSpringsCss(motionLevel: PrismMotionLevel = 'full'): string {
  const disabled = motionLevel === 'off';
  const snappy = disabled ? 'linear' : PRISM_SPRING_EASINGS.snappy;
  const gentle = disabled ? 'linear' : PRISM_SPRING_EASINGS.gentle;
  const bouncy = disabled ? 'linear' : PRISM_SPRING_EASINGS.bouncy;
  return `
    :root {
      --prism-spring-snappy: ${snappy};
      --prism-spring-gentle: ${gentle};
      --prism-spring-bouncy: ${bouncy};
      --prism-dur-fast: ${disabled ? '0ms' : motionLevel === 'subtle' ? '130ms' : '180ms'};
      --prism-dur-panel: ${disabled ? '0ms' : motionLevel === 'subtle' ? '200ms' : '280ms'};
    }
    ::view-transition-old(agy-prism-theme),
    ::view-transition-new(agy-prism-theme) {
      animation: none;
      mix-blend-mode: normal;
    }
    @media (prefers-reduced-motion: reduce) {
      :root {
        --prism-dur-fast: 0ms;
        --prism-dur-panel: 0ms;
      }
    }
  `;
}

export interface RadialTransitionOrigin {
  x?: number;
  y?: number;
}

/**
 * 使用浏览器原生 `document.startViewTransition` 执行径向圆形扩散切肤转场；
 * 当环境不支持、动效关闭或用户开启 `prefers-reduced-motion` 时立即同步降级执行。
 */
export function runRadialThemeTransition(
  applyTheme: () => void,
  opts?: { motionLevel?: PrismMotionLevel; origin?: RadialTransitionOrigin }
): boolean {
  const motionOff = opts?.motionLevel === 'off';
  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = typeof document !== 'undefined'
    ? (document as Document & {
        startViewTransition?: (cb: () => void) => { ready?: Promise<void> };
      })
    : null;

  if (motionOff || reduced || !doc || typeof doc.startViewTransition !== 'function') {
    applyTheme();
    return false;
  }

  try {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const x = typeof opts?.origin?.x === 'number' && Number.isFinite(opts.origin.x) ? opts.origin.x : vw - 48;
    const y = typeof opts?.origin?.y === 'number' && Number.isFinite(opts.origin.y) ? opts.origin.y : 28;
    const maxRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
    const duration = opts?.motionLevel === 'subtle' ? 240 : 380;

    const transition = doc.startViewTransition(() => {
      applyTheme();
    });
    void transition?.ready?.then(() => {
      try {
        document.documentElement?.animate?.(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${Math.ceil(maxRadius)}px at ${x}px ${y}px)`]
          },
          {
            duration,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)'
          }
        );
      } catch {
        // 动画不可用时静默回退默认过渡
      }
    });
    return true;
  } catch {
    applyTheme();
    return false;
  }
}
