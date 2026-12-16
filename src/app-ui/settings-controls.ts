// 设置中心与工作台共享 UI 原子控件（对齐 ADG design/components/controls.tsx 与 card.tsx）

export type SettingsIconName =
  | 'sliders-horizontal'
  | 'palette'
  | 'monitor'
  | 'tag'
  | 'zap'
  | 'activity'
  | 'shield-check'
  | 'chevron-right'
  | 'chevron-down'
  | 'sun-moon'
  | 'refresh-cw'
  | 'sparkles'
  | 'flame'
  | 'moon'
  | 'droplet'
  | 'cat'
  | 'dog'
  | 'feather'
  | 'rabbit'
  | 'four-point-star'
  | 'search'
  | 'bar-chart-2'
  | 'trending-up'
  | 'message-square'
  | 'download'
  | 'upload'
  | 'folder'
  | 'arrow-up'
  | 'arrow-down'
  | 'grip-vertical'
  | 'github'
  | 'external-link'
  | 'arrow-up-circle'
  | 'terminal'
  | 'info'
  | 'x';

const ICON_PATHS: Record<SettingsIconName, string> = {
  'sliders-horizontal':
    '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  palette:
    '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".75" fill="currentColor"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
  'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'sun-moon': '<path d="M12 8a2.83 2.83 0 0 0 4 4 4 4 0 1 1-4-4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.3 17.7-1.4 1.4"/><path d="m19.1 4.9-1.4 1.4"/>',
  'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  cat: '<path d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z"/><path d="M8 14v.5"/><path d="M16 14v.5"/><path d="M11.25 16.25h1.5L12 17l-.75-.75Z"/>',
  dog: '<path d="M11.25 16.25h1.5L12 17l-.75-.75Z"/><path d="M16 14v.5"/><path d="M8 14v.5"/><path d="M4.42 11.247A13.152 13.152 0 0 0 4 14.556C4 18.728 7.582 21 12 21s8-2.272 8-6.444a11.702 11.702 0 0 0-.493-3.309"/><path d="M8 5a5 5 0 0 1 8 0"/><path d="M17.5 3.5c2 1 3.5 4.5 2.5 7.5"/><path d="M6.5 3.5C4.5 4.5 3 8 4 11"/>',
  feather: '<path d="M12.67 19a2 2 0 0 0 1.416-.588l6.154-6.172a6 6 0 0 0-8.49-8.49L5.586 9.914A2 2 0 0 0 5 11.328V18a1 1 0 0 0 1 1z"/><path d="M16 8 2 22"/><path d="M17.5 15H9"/>',
  rabbit: '<path d="M13 16a3 3 0 0 1 2.24 5"/><path d="M18 12h.01"/><path d="M18 21h-8a4 4 0 0 1-4-4 7 7 0 0 1 7-7h.2L9.6 6.4a1 1 0 1 1 2.8-2.8L15.8 7h.2c3.3 0 6 2.7 6 6v1a2 2 0 0 1-2 2h-1a3 3 0 0 0-3 3"/><path d="M20 8.54V4a2 2 0 1 0-4 0v3"/>',
  'four-point-star': '<path d="M12 2.2Q14.3 9.7 21.8 12Q14.3 14.3 12 21.8Q9.7 14.3 2.2 12Q9.7 9.7 12 2.2Z"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  'bar-chart-2': '<line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/>',
  'trending-up': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  'message-square': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  'arrow-up': '<path d="m18 15-6-6-6 6"/>',
  'arrow-down': '<path d="m6 9 6 6 6-6"/>',
  'grip-vertical': '<circle cx="9" cy="6" r="1" fill="currentColor"/><circle cx="15" cy="6" r="1" fill="currentColor"/><circle cx="9" cy="12" r="1" fill="currentColor"/><circle cx="15" cy="12" r="1" fill="currentColor"/><circle cx="9" cy="18" r="1" fill="currentColor"/><circle cx="15" cy="18" r="1" fill="currentColor"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  'arrow-up-circle': '<circle cx="12" cy="12" r="10"/><path d="m16 12-4-4-4 4"/><path d="M12 16V8"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'
};

export function renderSettingsIcon(name: SettingsIconName, size = 15, extraClass = ''): string {
  const cls = extraClass ? ` class="${extraClass}"` : '';
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
}

/** 在同组内循环定位。输入法、组合键和非导航键由调用方或浏览器处理。 */
export function nextTabIndex(index: number, count: number, key: string): number | null {
  if (count <= 0 || index < 0 || index >= count) return null;
  switch (key) {
    case 'Home': return 0;
    case 'End': return count - 1;
    case 'ArrowRight': return (index + 1) % count;
    case 'ArrowLeft': return (index + count - 1) % count;
    default: return null;
  }
}

export function renderWorkbenchHeader(opts: {
  tabs: ReadonlyArray<{ id: string; label: string; dot?: boolean }>;
  activeTab: string;
  syncedAt: string;
  themeLabelText: string;
  refreshLabelText: string;
  loadingOverview: boolean;
  esc: (s: string) => string;
  navAriaLabel?: string;
  syncedAtLabel?: string;
}): string {
  const {
    tabs,
    activeTab,
    syncedAt,
    themeLabelText,
    refreshLabelText,
    loadingOverview,
    esc,
    navAriaLabel = '主导航',
    syncedAtLabel = '更新于'
  } = opts;
  return `
    <header class="ps-header">
      <nav class="ps-tabs" role="tablist" aria-label="${esc(navAriaLabel)}">
        ${tabs
          .map(
            (t) =>
              `<button type="button" class="ps-tab-btn tab-btn${activeTab === t.id ? ' is-active' : ''}" data-tab="${esc(t.id)}" id="ps-tab-${esc(t.id)}" role="tab" aria-controls="tab-content" aria-selected="${activeTab === t.id}" tabindex="${activeTab === t.id ? 0 : -1}"><span>${esc(t.label)}</span>${t.dot ? '<span class="ps-tab-dot" aria-hidden="true"></span>' : ''}</button>`
          )
          .join('')}
      </nav>
      <div class="ps-header-actions">
        <span class="ps-synced-at">
          <span>${esc(syncedAtLabel)}</span>
          <span class="ps-mono ps-tabular">${esc(syncedAt)}</span>
        </span>
        <button type="button" id="quick-theme-btn" class="ps-btn ps-btn-secondary">
          ${renderSettingsIcon('sun-moon', 14, 'ps-ico-muted')}
          <span>${esc(themeLabelText)}</span>
        </button>
        <button type="button" id="refresh-btn" class="ps-btn ps-btn-primary"${loadingOverview ? ' disabled' : ''}>
          ${renderSettingsIcon('refresh-cw', 13)}
          <span>${esc(refreshLabelText)}</span>
        </button>
      </div>
    </header>
  `;
}

export function renderPsSwitch(opts: {
  key?: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  extraAttr?: string;
  esc: (s: string) => string;
}): string {
  const { key, label, checked, disabled = false, extraAttr = '', esc } = opts;
  const keyAttr = key ? ` data-toggle-key="${esc(key)}"` : '';
  const disAttr = disabled ? ' disabled' : '';
  return `
    <label class="ps-switch${disabled ? ' is-disabled' : ''}" aria-label="${esc(label)}">
      <input type="checkbox" role="switch" aria-checked="${checked ? 'true' : 'false'}"${keyAttr}${extraAttr}${checked ? ' checked' : ''}${disAttr} />
      <span class="ps-switch-track"><span class="ps-switch-knob"></span></span>
    </label>
  `;
}

export interface PsSegmentOption {
  id: string;
  label: string;
  btnClass: string;
  dataAttr: string;
  disabled?: boolean;
  title?: string;
}

export function renderPsSegmented(
  options: readonly PsSegmentOption[],
  activeId: string,
  esc: (s: string) => string
): string {
  return `
    <div class="ps-segmented" role="group">
      ${options
        .map((opt) => {
          const active = opt.id === activeId;
          const cls = [
            'ps-seg-btn',
            opt.btnClass,
            active ? 'is-active' : '',
            opt.disabled ? 'is-dim' : ''
          ]
            .filter(Boolean)
            .join(' ');
          const titleAttr = opt.title ? ` title="${esc(opt.title)}"` : '';
          const disAttr = opt.disabled ? ' disabled' : '';
          return `<button type="button" class="${cls}" ${opt.dataAttr} aria-pressed="${active ? 'true' : 'false'}"${titleAttr}${disAttr}>${esc(opt.label)}</button>`;
        })
        .join('')}
    </div>
  `;
}

export function renderPsSelect(opts: {
  id?: string;
  optionsHtml: string;
  extraClass?: string;
  attrs?: string;
  disabled?: boolean;
}): string {
  const idAttr = opts.id ? ` id="${opts.id}"` : '';
  const cls = `ps-select${opts.extraClass ? ` ${opts.extraClass}` : ''}`;
  const extra = opts.attrs ? ` ${opts.attrs}` : '';
  const dis = opts.disabled ? ' disabled' : '';
  return `<span class="ps-select-wrap"><select${idAttr} class="${cls}"${extra}${dis}>${opts.optionsHtml}</select>${renderSettingsIcon('chevron-down', 13, 'ps-select-chev')}</span>`;
}

export function renderPsStatusDot(
  tone: 'ok' | 'warning' | 'danger' | 'muted',
  title?: string,
  esc?: (s: string) => string
): string {
  const titleAttr = title ? ` title="${esc ? esc(title) : title}"` : '';
  return `<span class="ps-status-dot is-${tone}"${titleAttr} aria-hidden="true"></span>`;
}

export function renderPsStatusBadge(
  label: string,
  tone: 'ok' | 'warning' | 'danger' | 'muted' = 'muted',
  mono = false,
  esc?: (s: string) => string
): string {
  const safe = esc ? esc(label) : label;
  return `<span class="ps-badge is-${tone}${mono ? ' ps-mono ps-tabular' : ''}">${safe}</span>`;
}

export function renderPsChevronHint(label?: string, esc?: (s: string) => string): string {
  const safe = label ? (esc ? esc(label) : label) : '';
  return `<span class="ps-chevron-hint">${safe ? `<span>${safe}</span>` : ''}${renderSettingsIcon('chevron-right', 14, 'ps-ico-muted')}</span>`;
}

export function renderPsActionButton(opts: {
  label: string;
  variant?: 'secondary' | 'primary';
  id?: string;
  extraClass?: string;
  attrs?: string;
  disabled?: boolean;
  esc: (s: string) => string;
}): string {
  const { label, variant = 'secondary', id, extraClass = '', attrs = '', disabled = false, esc } = opts;
  const idAttr = id ? ` id="${esc(id)}"` : '';
  const cls = `ps-btn ps-btn-${variant}${extraClass ? ` ${extraClass}` : ''}`;
  return `<button type="button"${idAttr} class="${cls}"${attrs}${disabled ? ' disabled' : ''}>${esc(label)}</button>`;
}

export function renderPsPanelCard(content: string, extraClass = ''): string {
  return `<section class="ps-card${extraClass ? ` ${extraClass}` : ''}">${content}</section>`;
}

export function renderPsPageHeader(
  title: string,
  subtitle: string,
  actionHtml: string,
  esc: (s: string) => string
): string {
  return `
    <div class="ps-page-head">
      <div class="ps-page-head-copy">
        <h1 class="ps-page-title">${esc(title)}</h1>
        <p class="ps-page-sub ps-tabular">${esc(subtitle)}</p>
      </div>
      ${actionHtml ? `<div class="ps-page-head-act">${actionHtml}</div>` : ''}
    </div>
  `;
}

export function renderPsSectionLabel(title: string, meta?: string, esc?: (s: string) => string): string {
  const t = esc ? esc(title) : title;
  const m = meta ? (esc ? esc(meta) : meta) : '';
  return `
    <div class="ps-sec-label">
      <span>${t}</span>
      ${m ? `<span class="ps-sec-meta ps-tabular">${m}</span>` : ''}
    </div>
  `;
}

export function renderPsSettingRow(opts: {
  label: string;
  meta?: string;
  actionHtml: string;
  borderTop?: boolean;
  disabled?: boolean;
  esc: (s: string) => string;
}): string {
  const { label, meta, actionHtml, borderTop = false, disabled = false, esc } = opts;
  return `
    <div class="ps-row${borderTop ? ' has-top' : ''}${disabled ? ' is-disabled' : ''}">
      <div class="ps-row-copy">
        <span class="ps-row-label">${esc(label)}</span>
        ${meta ? `<span class="ps-row-meta">${esc(meta)}</span>` : ''}
      </div>
      <div class="ps-row-act">${actionHtml}</div>
    </div>
  `;
}

export function renderPsSettingGridCell(opts: {
  label: string;
  meta?: string;
  actionHtml: string;
  borderTop?: boolean;
  borderLeft?: boolean;
  disabled?: boolean;
  esc: (s: string) => string;
}): string {
  const { label, meta, actionHtml, borderTop = false, borderLeft = false, disabled = false, esc } = opts;
  const cls = [
    'ps-grid-cell',
    borderTop ? 'has-top' : '',
    borderLeft ? 'has-left' : '',
    disabled ? 'is-disabled' : ''
  ]
    .filter(Boolean)
    .join(' ');
  return `
    <div class="${cls}">
      <div class="ps-grid-cell-copy">
        <span class="ps-grid-cell-label">${esc(label)}</span>
        ${meta ? `<span class="ps-grid-cell-meta">${esc(meta)}</span>` : ''}
      </div>
      <div class="ps-grid-cell-act">${actionHtml}</div>
    </div>
  `;
}
