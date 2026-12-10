// 合规轻量化光学壁纸氛围层控制器（独立插件浮层，零宿主全局容器定位/模糊篡改）
// 特性：
// 1. 内置 4 套纯数学光学氛围渐变预设 + 支持校验白名单的本地图片 Data URI；
// 2. 纯内存 4 色主调提取器 extractDominantColorsFromPixels；
// 3. Alt+Shift+V 按住鉴赏模式（按住柔和提亮欣赏，松开或失焦立即平滑还原）；
// 4. 严守合规门禁：绝不触碰 html/body/main/aside/#root/#app 定位与模糊属性，自带完整 dispose()。

import type { PrismWallpaperPreset } from '../shared/types.js';

export const WALLPAPER_HOST_ID = 'agy-prism-l2-ambient-wallpaper';

export interface AmbientWallpaperOptions {
  preset: PrismWallpaperPreset;
  opacityPercent: number;
  isDark: boolean;
  customImageDataUrl?: string;
}

const PRESET_BACKGROUNDS: Record<Exclude<PrismWallpaperPreset, 'none'>, { dark: string; light: string }> = {
  nebula: {
    dark: 'radial-gradient(ellipse 80% 62% at 18% 12%, rgba(56, 189, 248, 0.42), transparent 62%), radial-gradient(ellipse 72% 58% at 84% 22%, rgba(167, 139, 250, 0.36), transparent 64%), radial-gradient(ellipse 64% 50% at 50% 92%, rgba(45, 212, 191, 0.28), transparent 68%)',
    light: 'radial-gradient(ellipse 80% 62% at 18% 12%, rgba(14, 165, 233, 0.22), transparent 62%), radial-gradient(ellipse 72% 58% at 84% 22%, rgba(139, 92, 246, 0.18), transparent 64%), radial-gradient(ellipse 64% 50% at 50% 92%, rgba(20, 184, 166, 0.16), transparent 68%)'
  },
  glacier: {
    dark: 'radial-gradient(ellipse 78% 60% at 24% 16%, rgba(125, 211, 252, 0.38), transparent 62%), radial-gradient(ellipse 70% 56% at 78% 82%, rgba(96, 165, 250, 0.30), transparent 66%), linear-gradient(145deg, rgba(15, 23, 42, 0.32), transparent 58%)',
    light: 'radial-gradient(ellipse 78% 60% at 24% 16%, rgba(56, 189, 248, 0.22), transparent 62%), radial-gradient(ellipse 70% 56% at 78% 82%, rgba(59, 130, 246, 0.16), transparent 66%)'
  },
  ember: {
    dark: 'radial-gradient(ellipse 76% 58% at 20% 18%, rgba(245, 158, 11, 0.34), transparent 62%), radial-gradient(ellipse 68% 54% at 82% 76%, rgba(244, 63, 94, 0.26), transparent 64%), radial-gradient(ellipse 56% 42% at 52% 96%, rgba(251, 146, 60, 0.22), transparent 68%)',
    light: 'radial-gradient(ellipse 76% 58% at 20% 18%, rgba(245, 158, 11, 0.20), transparent 62%), radial-gradient(ellipse 68% 54% at 82% 76%, rgba(251, 113, 133, 0.16), transparent 64%)'
  },
  mist: {
    dark: 'radial-gradient(ellipse 82% 62% at 22% 14%, rgba(52, 211, 153, 0.32), transparent 62%), radial-gradient(ellipse 70% 56% at 80% 78%, rgba(45, 212, 191, 0.28), transparent 66%)',
    light: 'radial-gradient(ellipse 82% 62% at 22% 14%, rgba(16, 185, 129, 0.19), transparent 62%), radial-gradient(ellipse 70% 56% at 80% 78%, rgba(20, 184, 166, 0.16), transparent 66%)'
  }
};

/** 校验用户自定义壁纸 Data URI（仅允许安全栅格图，严禁 SVG/脚本/超大图）。 */
export function isSafeWallpaperImageDataUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  return (
    /^data:image\/(?:png|jpeg|webp|avif);base64,[A-Za-z0-9+/=]+$/i.test(raw.trim()) &&
    raw.length <= 6_000_000
  );
}

/**
 * 纯内存像素量化器：从 RGBA 像素数组提取最具代表性的 4 色主调 Hex，供壁纸主色自适应。
 */
export function extractDominantColorsFromPixels(rgba: Uint8Array | Uint8ClampedArray, count = 4): string[] {
  const buckets = new Map<string, { r: number; g: number; b: number; weight: number }>();
  const stride = Math.max(4, Math.floor(rgba.length / 4 / 1200) * 4);
  for (let i = 0; i + 3 < rgba.length; i += stride) {
    const a = rgba[i + 3];
    if (a < 120) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    // 按 32 级量化聚合相近色，并轻微加权非纯黑/纯白像素
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const satBoost = 1 + (max - min) / 160;
    const key = `${r >> 5},${g >> 5},${b >> 5}`;
    const prev = buckets.get(key);
    if (prev) {
      prev.r += r * satBoost;
      prev.g += g * satBoost;
      prev.b += b * satBoost;
      prev.weight += satBoost;
    } else {
      buckets.set(key, { r: r * satBoost, g: g * satBoost, b: b * satBoost, weight: satBoost });
    }
  }
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return [...buckets.values()]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, Math.max(1, count))
    .map((b) => `#${toHex(b.r / b.weight)}${toHex(b.g / b.weight)}${toHex(b.b / b.weight)}`);
}

/** 生成指定预设的轻量氛围背景 CSS 字符串（供 MCP App 与宿主浮层共用）。 */
export function resolveAmbientWallpaperBackground(opts: AmbientWallpaperOptions): string {
  if (opts.customImageDataUrl && isSafeWallpaperImageDataUrl(opts.customImageDataUrl)) {
    return `url("${opts.customImageDataUrl}") center / cover no-repeat`;
  }
  if (opts.preset === 'none') return 'none';
  const entry = PRESET_BACKGROUNDS[opts.preset];
  if (!entry) return 'none';
  return opts.isDark ? entry.dark : entry.light;
}

/**
 * 宿主窗口独立合规氛围壁纸浮层（pointer-events: none，不改任何宿主容器布局/模糊）。
 * 支持 `Alt+Shift+V` 按住鉴赏提亮，松开或失焦自动复原。
 * @author wangrong
 */
export class AmbientWallpaperController {
  private opts: AmbientWallpaperOptions;
  private host: HTMLElement | null = null;
  private peeking = false;
  private disposed = false;
  private readonly cleanups: Array<() => void> = [];

  constructor(opts: AmbientWallpaperOptions) {
    this.opts = { ...opts };
    this.bindPeekShortcuts();
    this.sync();
  }

  private bindPeekShortcuts(): void {
    if (typeof window === 'undefined') return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (this.disposed || this.opts.preset === 'none') return;
      if (ev.altKey && ev.shiftKey && (ev.code === 'KeyV' || ev.key.toLowerCase() === 'v')) {
        if (!this.peeking) {
          this.peeking = true;
          this.applyOpacity();
        }
      }
    };
    const release = () => {
      if (!this.peeking) return;
      this.peeking = false;
      this.applyOpacity();
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', release, true);
    window.addEventListener('blur', release);
    this.cleanups.push(() => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', release, true);
      window.removeEventListener('blur', release);
    });
  }

  public updateOptions(patch: Partial<AmbientWallpaperOptions>): void {
    if (this.disposed) return;
    this.opts = { ...this.opts, ...patch };
    this.sync();
  }

  public isPeeking(): boolean {
    return this.peeking;
  }

  private effectiveOpacity(): number {
    const base = Math.max(0, Math.min(45, Number.isFinite(this.opts.opacityPercent) ? this.opts.opacityPercent : 16)) / 100;
    return this.peeking ? Math.min(0.68, Math.max(base * 2.1, 0.42)) : base;
  }

  private applyOpacity(): void {
    if (!this.host) return;
    this.host.style.opacity = this.effectiveOpacity().toFixed(3);
  }

  private sync(): void {
    if (typeof document === 'undefined' || !document.body) return;
    const bg = resolveAmbientWallpaperBackground(this.opts);
    if (bg === 'none' || this.opts.opacityPercent <= 0) {
      this.host?.remove();
      this.host = null;
      return;
    }
    if (!this.host) {
      const el = document.createElement('div');
      el.id = WALLPAPER_HOST_ID;
      el.setAttribute('aria-hidden', 'true');
      el.style.cssText =
        'position:fixed;inset:0;pointer-events:none;z-index:0;transition:opacity 200ms ease;will-change:opacity;';
      document.body.appendChild(el);
      this.host = el;
    }
    this.host.style.background = bg;
    this.applyOpacity();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const fn of this.cleanups.splice(0)) fn();
    this.host?.remove();
    this.host = null;
  }
}
