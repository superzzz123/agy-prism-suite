// Layer 2 注入组件共享的纯工具函数（实色校验、HTML 转义、深浅态判定与剪贴板回退）

const SOLID_HEX_RE = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;
const SOLID_RGB_RE = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i;
const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

/** 仅接受 3/6 位十六进制或合法 rgb() 不透明纯色，防止透明底或 CSS 注入。@author wangrong */
export function opaqueColor(value: string | undefined, fallback: string): string {
  const color = value?.trim() ?? '';
  if (SOLID_HEX_RE.test(color)) return color;
  const rgb = SOLID_RGB_RE.exec(color);
  return rgb && rgb.slice(1).every((channel) => Number(channel) <= 255) ? color : fallback;
}

/** 严格仅接受 3/6 位不透明十六进制颜色（用于空间组件主题覆写）。@author wangrong */
export function opaqueHexColor(value: string | undefined, fallback: string): string {
  return typeof value === 'string' && SOLID_HEX_RE.test(value) ? value : fallback;
}

/** 转义 HTML 关键元字符。@author wangrong */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char]!);
}

/** 统一解析宿主深浅外观偏好，缺省回退 prefers-color-scheme。@author wangrong */
export function resolveHostDark(
  preference: boolean | (() => boolean) | undefined,
  doc?: Document | null
): boolean {
  const explicit = typeof preference === 'function' ? preference() : preference;
  if (explicit !== undefined) return explicit;
  const view = doc?.defaultView ?? (typeof window !== 'undefined' ? window : undefined);
  return view?.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
}

/** 受限 WebView 下隐藏 textarea 的同步剪贴板复制回退。@author wangrong */
export function copyTextFallback(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.readOnly = true;
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
