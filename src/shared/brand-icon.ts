// 统一品牌 SVG 矢量图标（与 assets/logo.svg 保持一致视觉基因，自动适配深浅双主题）

export function renderPrismBrandSvg(size = 28): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="${size}" height="${size}" aria-hidden="true" style="display:block;flex-shrink:0;">
    <defs>
      <linearGradient id="pmFacetL" x1="18%" y1="12%" x2="72%" y2="92%">
        <stop offset="0%" stop-color="#7dd3fc" stop-opacity="0.78"/>
        <stop offset="100%" stop-color="#818cf8" stop-opacity="0.68"/>
      </linearGradient>
      <linearGradient id="pmFacetR" x1="25%" y1="10%" x2="88%" y2="88%">
        <stop offset="0%" stop-color="#c4b5fd" stop-opacity="0.7"/>
        <stop offset="100%" stop-color="#5eead4" stop-opacity="0.68"/>
      </linearGradient>
      <linearGradient id="pmFacetB" x1="0%" y1="50%" x2="100%" y2="50%">
        <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.48"/>
        <stop offset="50%" stop-color="#a78bfa" stop-opacity="0.46"/>
        <stop offset="100%" stop-color="#34d399" stop-opacity="0.52"/>
      </linearGradient>
    </defs>
    <ellipse cx="64" cy="70" rx="48" ry="17" fill="none" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.8" stroke-dasharray="4 4" transform="rotate(-12 64 70)"/>
    <line x1="12" y1="68" x2="43" y2="59" stroke="currentColor" stroke-opacity="0.42" stroke-width="2.6" stroke-linecap="round"/>
    <line x1="81" y1="58" x2="116" y2="47" stroke="#38bdf8" stroke-opacity="0.82" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="83" y1="63" x2="118" y2="61" stroke="#a78bfa" stroke-opacity="0.82" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="84" y1="68" x2="115" y2="76" stroke="#34d399" stroke-opacity="0.82" stroke-width="2.8" stroke-linecap="round"/>
    <polygon points="64,19 28,92 64,79" fill="url(#pmFacetL)"/>
    <polygon points="64,19 100,92 64,79" fill="url(#pmFacetR)"/>
    <polygon points="28,92 64,79 100,92 64,104" fill="url(#pmFacetB)"/>
    <polygon points="64,19 100,92 64,104 28,92" fill="none" stroke="currentColor" stroke-opacity="0.54" stroke-width="2.3" stroke-linejoin="round"/>
    <line x1="64" y1="19" x2="64" y2="79" stroke="#ffffff" stroke-opacity="0.68" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="64" cy="19" r="3.4" fill="#7dd3fc"/>
  </svg>`;
}
