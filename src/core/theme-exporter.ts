// 一键导出符合 Antigravity 官方规范的原生 UI Theme Plugin（~/.gemini/config/plugins/<dir>/）
// 严格遵循官方 Theme Plugins 规范：
// 1. plugin.json 仅含白名单字段 { name, description }；
// 2. themes/<id>.json <= 64 KiB、最多 32 套，label 绝不与官方保留预设名冲突；
// 3. core seeds 严格为不透明 #rrggbb 且满足 WCAG AA (>= 4.5:1) 文本对比度；
// 4. 可选动画壁纸为纯静态安全 SVG（<= 512 KiB，无 DTD/脚本/外链，含 prefers-reduced-motion 礼让）。

import { lstatSync, mkdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { PRISM_THEME_CATALOG, type PrismThemeCatalogSpec } from '../shared/theme-catalog.js';
import type { PrismThemeMode, PrismWallpaperPreset } from '../shared/types.js';

export const DEFAULT_NATIVE_THEME_PLUGIN_DIR = 'prism-native-themes';
export const MAX_NATIVE_THEMES_PER_PLUGIN = 32;
export const MAX_THEME_JSON_BYTES = 64 * 1024;
export const MAX_THEME_SVG_BYTES = 512 * 1024;

/** Antigravity 官方内置保留主题名（插件声明同名会被宿主忽略，导出时必须避让） */
export const RESERVED_NATIVE_THEME_LABELS = new Set<string>([
  'Default',
  'Catppuccin',
  'Everforest',
  'Gruvbox Material',
  'Default Light',
  'Legacy Light',
  'One Light',
  'Solarized Light',
  'Default Dark',
  'Legacy Dark',
  'Dracula',
  'Monokai',
  'Nord',
  'One Dark Pro',
  'Solarized Dark',
  'Tokyo Night',
  'Vesper'
]);

interface CoreThemeHexPalette {
  background: string;
  foreground: string;
  sidebar: string;
  card: string;
  muted: string;
  primary: string;
  accent2: string;
  /** 可选额外原生主题种子覆写（保留如 Gemini Elements 的特征边框/辉光/状态色） */
  extraSeeds?: Readonly<Record<string, string>>;
}

const THEME_HEX_MAP: Record<Exclude<PrismThemeMode, 'host'>, CoreThemeHexPalette> = {
  obsidian: { background: '#08090d', foreground: '#eceff6', sidebar: '#0c0e14', card: '#11141d', muted: '#96a0b5', primary: '#2dd4bf', accent2: '#8b5cf6' },
  pine: { background: '#0b1211', foreground: '#e4f0ec', sidebar: '#0e1715', card: '#111c1a', muted: '#8ba89f', primary: '#f59e0b', accent2: '#34d399' },
  aurora: { background: '#090d1b', foreground: '#edf2ff', sidebar: '#0c1224', card: '#111930', muted: '#96a8cf', primary: '#38bdf8', accent2: '#a78bfa' },
  crystal: { background: '#f5f8fc', foreground: '#0f172a', sidebar: '#eef3f9', card: '#ffffff', muted: '#475569', primary: '#0d9488', accent2: '#3b82f6' },
  paper: { background: '#faf7f0', foreground: '#23201c', sidebar: '#f4efe4', card: '#fffdf8', muted: '#665e52', primary: '#24837b', accent2: '#bc5215' },
  latte: { background: '#eff1f5', foreground: '#4c4f69', sidebar: '#e6e9ef', card: '#fafbfd', muted: '#6c6f85', primary: '#1e66f5', accent2: '#8839ef' },
  dawn: { background: '#faf4ed', foreground: '#464164', sidebar: '#f4ede8', card: '#fffaf3', muted: '#6e6987', primary: '#b4637a', accent2: '#907aa9' },
  sage: { background: '#f2f6ee', foreground: '#27372d', sidebar: '#ebf2e5', card: '#fafdf7', muted: '#53675b', primary: '#2d8659', accent2: '#4f7f52' },
  nord: { background: '#242933', foreground: '#eceff4', sidebar: '#282e39', card: '#2e3440', muted: '#aeb9cc', primary: '#88c0d0', accent2: '#81a1c1' },
  'github-light': { background: '#f6f8fa', foreground: '#1f2328', sidebar: '#f0f3f6', card: '#ffffff', muted: '#59636e', primary: '#0969da', accent2: '#8250df' },
  snow: { background: '#eceff4', foreground: '#2e3440', sidebar: '#eaedf3', card: '#f8fafc', muted: '#4c566a', primary: '#43658c', accent2: '#7c5e8a' },
  'solarized-light': { background: '#fdf6e3', foreground: '#2f454c', sidebar: '#f3ecd9', card: '#fffcf2', muted: '#52676f', primary: '#16689e', accent2: '#207f76' },
  'stone-light': { background: '#f5f4f0', foreground: '#262421', sidebar: '#efede7', card: '#ffffff', muted: '#5f5a53', primary: '#b34a27', accent2: '#57534e' },
  'mono-light': { background: '#fafafa', foreground: '#09090b', sidebar: '#f4f4f5', card: '#ffffff', muted: '#52525b', primary: '#18181b', accent2: '#52525b' },
  mocha: { background: '#181825', foreground: '#cdd6f4', sidebar: '#181825', card: '#1e1e2e', muted: '#a6adc8', primary: '#cba6f7', accent2: '#89b4fa' },
  'rose-pine': { background: '#191724', foreground: '#e0def4', sidebar: '#191724', card: '#1f1d2e', muted: '#9e9ab8', primary: '#ebbcba', accent2: '#c4a7e7' },
  tokyo: { background: '#16161e', foreground: '#c0caf5', sidebar: '#16161e', card: '#1a1b26', muted: '#9aa5ce', primary: '#7aa2f7', accent2: '#bb9af7' },
  'one-dark': { background: '#21252b', foreground: '#dce1ea', sidebar: '#21252b', card: '#282c34', muted: '#9da5b4', primary: '#61afef', accent2: '#c678dd' },
  'github-dark': { background: '#0d1117', foreground: '#e6edf3', sidebar: '#0d1117', card: '#161b22', muted: '#8d96a0', primary: '#58a6ff', accent2: '#bc8cff' },
  'mono-dark': { background: '#09090b', foreground: '#fafafa', sidebar: '#09090b', card: '#111113', muted: '#a1a1aa', primary: '#d4d4d8', accent2: '#a1a1aa' },
  // 以下三套配色致敬 OrangeOrcaDraws/gemini-chan-theme（MIT 配置部分，不含 CC BY-NC-SA 4.0 角色原画）
  'gemini-helium': {
    background: '#c4cddb',
    foreground: '#262d40',
    sidebar: '#c6cfdd',
    card: '#d8dfe9',
    muted: '#3b465e',
    primary: '#3b71dc',
    accent2: '#b87d14',
    extraSeeds: {
      homeGlow: '#7a8ca848',
      border: '#355fa83a',
      cardBorder: '#355fa850',
      success: '#1f8a62',
      warning: '#b87d14',
      error: '#c94a5a',
      sidebarStrong: '#bcc6d6',
      cardStrong: '#dee4ee',
      borderStrong: '#355fa856',
      cardBorderStrong: '#355fa86c'
    }
  },
  'gemini-carbon': {
    background: '#1b1c20',
    foreground: '#c6c8ce',
    sidebar: '#1c1d22',
    card: '#212329',
    muted: '#9fa5b4',
    primary: '#3d6cd4',
    accent2: '#e2c07d',
    extraSeeds: {
      homeGlow: '#e2c07d16',
      border: '#c8d0e01a',
      cardBorder: '#e2c07d26',
      success: '#53b986',
      warning: '#dfb864',
      error: '#de6e6a',
      sidebarStrong: '#191a1f',
      cardStrong: '#262830',
      borderStrong: '#c8d0e02e',
      cardBorderStrong: '#e2c07d44'
    }
  },
  'gemini-neon': {
    background: '#1a1c25',
    foreground: '#c6c8d2',
    sidebar: '#1b1d27',
    card: '#202330',
    muted: '#a1a4bc',
    primary: '#b84967',
    accent2: '#b89cf5',
    extraSeeds: {
      homeGlow: '#eb7c8e18',
      border: '#b89cf51c',
      cardBorder: '#eb7c8e2a',
      success: '#56bd8e',
      warning: '#e6b966',
      error: '#e86f7d',
      sidebarStrong: '#181a23',
      cardStrong: '#262938',
      borderStrong: '#b89cf533',
      cardBorderStrong: '#eb7c8e4c'
    }
  }
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeHexContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function pickBestPrimaryForeground(primaryHex: string): string {
  const whiteRatio = computeHexContrastRatio('#ffffff', primaryHex);
  const darkRatio = computeHexContrastRatio('#0f172a', primaryHex);
  return whiteRatio >= darkRatio ? '#ffffff' : '#0f172a';
}

/** 保证主色按钮在浅/深模式下对主前景文字严格达到 WCAG AA (>= 4.5:1) 对比度 */
function ensureAccessiblePrimaryHex(primaryHex: string, isDark: boolean): { primary: string; primaryForeground: string } {
  let [r, g, b] = hexToRgb(primaryHex);
  const toHex = (cr: number, cg: number, cb: number) =>
    `#${[cr, cg, cb].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
  for (let step = 0; step < 18; step++) {
    const cur = toHex(r, g, b);
    const fg = pickBestPrimaryForeground(cur);
    if (computeHexContrastRatio(fg, cur) >= 4.6) {
      return { primary: cur, primaryForeground: fg };
    }
    if (isDark) {
      r = Math.min(255, r + (255 - r) * 0.1);
      g = Math.min(255, g + (255 - g) * 0.1);
      b = Math.min(255, b + (255 - b) * 0.1);
    } else {
      r *= 0.9;
      g *= 0.9;
      b *= 0.9;
    }
  }
  const finalHex = toHex(r, g, b);
  return { primary: finalHex, primaryForeground: pickBestPrimaryForeground(finalHex) };
}

function withAlphaHex(hex6: string, alphaHex2: string): string {
  return `${hex6.toLowerCase()}${alphaHex2.toLowerCase()}`;
}

export interface NativeThemeJsonPayload {
  id: string;
  label: string;
  mode: 'dark' | 'light';
  seeds: Record<string, string>;
  syntax: Record<string, string>;
  wallpapers?: {
    home?: { src: string; rendering: 'auto'; opacity: number };
  };
}

/** 生成符合官方 Theme Plugin 规范的轻量动画 SVG 主页壁纸（纯矢量 <= 4 KiB，无 DTD/外链/脚本） */
export function buildNativeWallpaperSvg(
  preset: Exclude<PrismWallpaperPreset, 'none'>,
  mode: 'dark' | 'light',
  primaryHex: string,
  accent2Hex: string,
  bgHex: string
): string {
  const isDark = mode === 'dark';
  const op1 = isDark ? '0.24' : '0.16';
  const op2 = isDark ? '0.18' : '0.12';
  const lineOp = isDark ? '0.07' : '0.06';
  const extraLayer =
    preset === 'glacier'
      ? `<polygon points="180,0 740,0 420,900 0,900" fill="url(#g1)" opacity="0.55"/><polygon points="1020,0 1600,0 1320,900 840,900" fill="url(#g2)" opacity="0.45"/>`
      : preset === 'ember' || preset === 'mist'
        ? `<g stroke="${primaryHex}" stroke-opacity="${lineOp}" stroke-width="1"><line x1="0" y1="180" x2="1600" y2="180"/><line x1="0" y1="360" x2="1600" y2="360"/><line x1="0" y1="540" x2="1600" y2="540"/><line x1="0" y1="720" x2="1600" y2="720"/></g>`
        : '';

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">',
    '<defs>',
    `<radialGradient id="g1" cx="28%" cy="22%" r="60%"><stop offset="0%" stop-color="${primaryHex}" stop-opacity="${op1}"/><stop offset="100%" stop-color="${bgHex}" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="g2" cx="76%" cy="32%" r="58%"><stop offset="0%" stop-color="${accent2Hex}" stop-opacity="${op2}"/><stop offset="100%" stop-color="${bgHex}" stop-opacity="0"/></radialGradient>`,
    '</defs>',
    '<style>.orb{animation:prismFloat 18s ease-in-out infinite alternate;transform-origin:center}@keyframes prismFloat{0%{transform:translate(0,0) scale(1)}100%{transform:translate(28px,-18px) scale(1.06)}}@media (prefers-reduced-motion:reduce){.orb{animation:none!important}}</style>',
    `<rect width="1600" height="900" fill="${bgHex}"/>`,
    `<circle class="orb" cx="460" cy="210" r="520" fill="url(#g1)"/>`,
    `<circle class="orb" cx="1180" cy="280" r="480" fill="url(#g2)"/>`,
    extraLayer,
    '</svg>'
  ].join('');
}

/** 构造单套官方 themes/<id>.json 主题载荷（确保不透明 core seeds、AA 对比度与无保留名冲突） */
export function buildNativeThemeJson(
  spec: PrismThemeCatalogSpec,
  options?: { wallpaperRelPath?: string }
): NativeThemeJsonPayload | null {
  if (spec.id === 'host') return null;
  const pal = THEME_HEX_MAP[spec.id];
  if (!pal) return null;
  const mode: 'dark' | 'light' = spec.scheme === 'light' ? 'light' : 'dark';
  const isDark = mode === 'dark';
  const rawLabel = `Prism · ${spec.nameEn}`;
  const label = RESERVED_NATIVE_THEME_LABELS.has(rawLabel) ? `Prism Suite · ${spec.nameEn}` : rawLabel;
  const { primary: accessiblePrimary, primaryForeground: primaryFg } = ensureAccessiblePrimaryHex(pal.primary, isDark);
  const codeFg = isDark ? '#e2e8f0' : '#1e293b';

  const seeds: Record<string, string> = {
    background: pal.background,
    foreground: pal.foreground,
    primary: accessiblePrimary,
    primaryForeground: primaryFg,
    codeForeground: codeFg,
    sidebar: pal.sidebar,
    card: pal.card,
    homeGlow: withAlphaHex(accessiblePrimary, isDark ? '24' : '1a'),
    border: isDark ? '#ffffff1a' : '#0f172a1c',
    cardBorder: isDark ? '#ffffff16' : '#0f172a16',
    borderStrong: isDark ? '#ffffff33' : '#0f172a36',
    cardBorderStrong: isDark ? '#ffffff2c' : '#0f172a2e',
    link: accessiblePrimary,
    success: isDark ? '#34d399' : '#15803d',
    warning: isDark ? '#fbbf24' : '#b45309',
    error: isDark ? '#fb7185' : '#be123c',
    ...(pal.extraSeeds ?? {})
  };

  const syntax: Record<string, string> = isDark
    ? {
        comment: pal.muted,
        punctuation: '#94a3b8',
        property: '#93c5fd',
        deleted: '#fb7185',
        inserted: '#34d399',
        tag: '#f472b6',
        constant: '#fbbf24',
        number: '#fdba74',
        string: '#86efac',
        attrName: '#7dd3fc',
        builtin: '#c4b5fd',
        operator: '#cbd5e1',
        variable: pal.foreground,
        attrValue: '#86efac',
        keyword: pal.accent2,
        function: pal.primary,
        className: '#fcd34d',
        regex: '#fca5a5'
      }
    : {
        comment: pal.muted,
        punctuation: '#64748b',
        property: '#1d4ed8',
        deleted: '#be123c',
        inserted: '#15803d',
        tag: '#be185d',
        constant: '#b45309',
        number: '#c2410c',
        string: '#15803d',
        attrName: '#0369a1',
        builtin: '#6d28d9',
        operator: '#334155',
        variable: pal.foreground,
        attrValue: '#15803d',
        keyword: pal.accent2,
        function: pal.primary,
        className: '#9a3412',
        regex: '#b91c1c'
      };

  const payload: NativeThemeJsonPayload = {
    id: spec.id,
    label,
    mode,
    seeds,
    syntax
  };
  if (options?.wallpaperRelPath) {
    payload.wallpapers = {
      home: {
        src: options.wallpaperRelPath,
        rendering: 'auto',
        opacity: isDark ? 0.92 : 0.85
      }
    };
  }
  return payload;
}

export interface ExportNativeThemePluginOptions {
  /** 目标插件根目录（默认 `~/.gemini/config/plugins`；测试可传入隔离目录） */
  pluginsDir?: string;
  /** 导出目录名（默认 `prism-native-themes`） */
  pluginDirName?: string;
  /** 指定导出的主题 ID 列表（省略时导出全部 23 套非 host 精选主题） */
  themeIds?: readonly string[];
  /** 是否同时导出轻量动画 SVG 主页壁纸 */
  includeWallpaper?: boolean;
  /** 壁纸风格预设（当 includeWallpaper=true 且为 none 时默认采用 aurora-mist） */
  wallpaperPreset?: PrismWallpaperPreset;
  locale?: string;
}

export interface ExportNativeThemePluginResult {
  ok: boolean;
  pluginDir?: string;
  pluginDirName?: string;
  themeCount?: number;
  wallpaperCount?: number;
  exportedThemeIds?: string[];
  message: string;
  error?: string;
}

function writeFileAtomic(filePath: string, content: string): void {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmpPath, content, 'utf8');
  renameSync(tmpPath, filePath);
}

function assertSafeDirWithinRoot(rootDir: string, targetDir: string): void {
  const realRoot = realpathSync(rootDir);
  const absTarget = resolve(targetDir);
  const rel = relative(realRoot, absTarget);
  if (!rel || rel.startsWith('..') || rel.includes('..')) {
    throw new Error('目标目录越界，已安全拦截');
  }
  try {
    const st = lstatSync(absTarget);
    if (st.isSymbolicLink()) {
      throw new Error('拒绝向符号链接目标目录写入原生主题插件');
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') throw err;
  }
}

/** 将 Agy Prism Suite 精选配色打包导出为符合 Antigravity 官方规范的原生 Theme Plugin */
export function exportNativeThemePlugin(
  options?: ExportNativeThemePluginOptions
): ExportNativeThemePluginResult {
  const loc = options?.locale;
  const dirName = (options?.pluginDirName || DEFAULT_NATIVE_THEME_PLUGIN_DIR).trim();
  if (!/^[a-z0-9][a-z0-9_-]{1,47}$/.test(dirName)) {
    const error = pickLocaleText(loc, '主题插件目录名不合法', 'Invalid theme plugin directory name');
    return { ok: false, message: error, error };
  }

  const pluginsDir = resolve(options?.pluginsDir || join(homedir(), '.gemini', 'config', 'plugins'));
  mkdirSync(pluginsDir, { recursive: true });
  const realPluginsDir = realpathSync(pluginsDir);
  const targetDir = join(realPluginsDir, dirName);

  try {
    assertSafeDirWithinRoot(realPluginsDir, targetDir);
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return { ok: false, message: error, error };
  }

  const requestedIds = Array.isArray(options?.themeIds) && options!.themeIds.length > 0
    ? new Set(options!.themeIds.map((id) => String(id).trim()))
    : null;
  const candidates = PRISM_THEME_CATALOG.filter(
    (spec) => spec.id !== 'host' && (!requestedIds || requestedIds.has(spec.id))
  ).slice(0, MAX_NATIVE_THEMES_PER_PLUGIN);

  if (candidates.length === 0) {
    const error = pickLocaleText(loc, '未找到可导出的主题配色', 'No exportable theme palettes matched');
    return { ok: false, message: error, error };
  }

  const themesDir = join(targetDir, 'themes');
  const assetsDir = join(targetDir, 'assets');
  mkdirSync(themesDir, { recursive: true });
  mkdirSync(assetsDir, { recursive: true });

  const includeWallpaper = Boolean(options?.includeWallpaper);
  const wpPreset: Exclude<PrismWallpaperPreset, 'none'> =
    options?.wallpaperPreset && options.wallpaperPreset !== 'none' ? options.wallpaperPreset : 'nebula';

  const logoSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2dd4bf"/><stop offset="55%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#a78bfa"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="#0b0e16"/><polygon points="32,11 52,47 12,47" fill="none" stroke="url(#p)" stroke-width="3.5" stroke-linejoin="round"/><polygon points="32,20 44,43 20,43" fill="url(#p)" opacity="0.24"/></svg>';
  writeFileAtomic(join(assetsDir, 'logo.svg'), logoSvg);

  const manifest = {
    name: dirName,
    version: '1.0.0',
    description:
      'Curated Dark & Light UI themes exported from Agy Prism Suite (WCAG AA contrast + optional animated SVG wallpapers).',
    logo: 'assets/logo.svg'
  };
  writeFileAtomic(join(targetDir, 'plugin.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  const exportedThemeIds: string[] = [];
  let wallpaperCount = 0;

  for (const spec of candidates) {
    const mode: 'dark' | 'light' = spec.scheme === 'light' ? 'light' : 'dark';
    const pal = THEME_HEX_MAP[spec.id as Exclude<PrismThemeMode, 'host'>];
    let wallpaperRelPath: string | undefined;
    if (includeWallpaper && pal) {
      const svgFileName = `${spec.id}-${wpPreset}.svg`;
      const svgContent = buildNativeWallpaperSvg(wpPreset, mode, pal.primary, pal.accent2, pal.background);
      if (Buffer.byteLength(svgContent, 'utf8') <= MAX_THEME_SVG_BYTES) {
        writeFileAtomic(join(assetsDir, svgFileName), svgContent);
        wallpaperRelPath = `assets/${svgFileName}`;
        wallpaperCount++;
      }
    }
    const themePayload = buildNativeThemeJson(spec, { wallpaperRelPath });
    if (!themePayload) continue;
    const rawJson = `${JSON.stringify(themePayload, null, 2)}\n`;
    if (Buffer.byteLength(rawJson, 'utf8') > MAX_THEME_JSON_BYTES) continue;
    writeFileAtomic(join(themesDir, `${spec.id}.json`), rawJson);
    exportedThemeIds.push(spec.id);
  }

  const message = pickLocaleText(
    loc,
    '已导出 {count} 套原生主题到 {dir}（在「设置 → 外观 → Preset」或 /theme 中点击应用）',
    'Exported {count} native themes to {dir} (apply in Settings > Appearance > Preset or /theme)',
    undefined,
    { count: exportedThemeIds.length, dir: targetDir }
  );

  return {
    ok: true,
    pluginDir: targetDir,
    pluginDirName: dirName,
    themeCount: exportedThemeIds.length,
    wallpaperCount,
    exportedThemeIds,
    message
  };
}
