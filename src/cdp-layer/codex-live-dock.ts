// 对话任务流内嵌 Codex 实时步骤流（方案 A：Native Step-Timeline Inline，Shadow DOM 物理隔离）
// 设计原则：
// 1. 彻底零悬浮弹窗、零遮挡正文：直接挂载在当前对话滚动流内（紧跟当前轮次步骤/消息之后），随对话自然滚动；
// 2. 执行中呈现极克制的原生步骤时间线（单行顶栏 + 1.5px 左侧竖线 + 历史步骤自动折单行 + 仅当前步展开终端尾）；
// 3. 完成后自动折成 1 行原生摘要（Codex 已完成 · N 条命令 · 修改 M 个文件 · 耗时 ▸），点击原地展开复查；
// 4. 默认无冗余常驻输入框，仅保留顶部「收起 / 纠偏 / 停止」轻量文字动作，审批仅在 pendingApproval 活跃时原位显现并批完即消；
// 5. 严格遵守安全边界：不修改宿主任何全局容器定位属性，不劫持页面滚动，保护 IME 输入法组合态，dispose() 零残留。

import { cdpT, isCdpEnglish } from '../i18n/cdp-i18n.js';
import type {
  CodexPendingApproval,
  CodexRunSnapshot,
  CodexTimelineItem,
  PrismAccentPreset,
  PrismThemeMode
} from '../shared/types.js';
import {
  escapeHtml,
  formatCodexElapsed,
  isRunActive,
  renderSafeMarkdown
} from '../app-ui/codex-view.js';
import { HOST_SELECTORS, buildHostSelector } from './host-selectors.js';
import { findPrimaryConversationView, resolveLayer2SurfacePalette } from './prism-fx.js';

export const CODEX_LIVE_DOCK_HOST_ID = 'agy-prism-codex-live-dock';
const INLINE_HOST_ATTR = 'data-agy-prism-codex-inline';
const MAX_VISIBLE_COMPLETED_STEPS = 5;

const ICON_EDIT_SVG =
  '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.5 2.5l2 2L5 13H3v-2l8.5-8.5z"/></svg>';

const EXCLUDED_ANCESTOR_SELECTOR = [
  ...HOST_SELECTORS.sideQuestionPanel.primary,
  ...HOST_SELECTORS.floatingComposer.primary,
  '.surface-composer-card',
  '[data-testid="agent-input-box"]',
  '[data-testid="sidebar"]',
  '[data-testid="conversation-list-sidebar"]',
  '[role="dialog"]',
  'dialog[open]',
  '[id^="agy-prism-"]'
].join(', ');

const FLOW_ITEM_SELECTOR = [
  '[data-testid="worked-for-collapsible"]',
  '[data-testid="tool-group-collapsible"]',
  '[data-testid="step-plan-chip"]',
  '[data-testid="agent-response"]',
  '[data-testid="user-message"]'
].join(', ');

export interface CodexLiveDockActionPayload {
  action: 'steer' | 'interrupt' | 'approve';
  runId: string;
  message?: string;
  decision?: 'accept' | 'acceptForSession' | 'decline' | 'cancel';
  approvalId?: string;
  answers?: Record<string, string[]>;
}

export interface CodexLiveDockOptions {
  enabled: boolean;
  isDark: boolean | (() => boolean);
  themeMode?: PrismThemeMode;
  accentPreset?: PrismAccentPreset;
  getConversationId?: () => string;
  onAction: (payload: CodexLiveDockActionPayload) => void;
  onOpenFile?: (filePath: string) => void;
}

/** 剥离 /bin/zsh -lc "..." 外壳，让命令单行展示干净直观。 */
export function formatCompactCommandLabel(raw: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  const unwrapped = s.replace(/^(?:\/bin\/(?:z|ba)?sh|(?:z|ba)?sh)\s+-[a-z]*c\s+(['"])([\s\S]*)\1$/i, '$2').trim();
  const firstLine = (unwrapped || s).split(/\r?\n/).find((line) => line.trim())?.trim() || unwrapped || s;
  return firstLine.length > 140 ? `${firstLine.slice(0, 139)}…` : firstLine;
}

/** 从 unified diff 中统计真实新增/删除行数。 */
export function countUnifiedDiffLines(diff?: string): { add: number; del: number } {
  if (!diff) return { add: 0, del: 0 };
  let add = 0;
  let del = 0;
  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith('+') && !line.startsWith('+++')) add += 1;
    else if (line.startsWith('-') && !line.startsWith('---')) del += 1;
  }
  return { add, del };
}

/** 提取终端输出的尾部若干行，避免在步骤流内塞入数千行导致页面卡顿。 */
function tailTerminalOutput(output: string, maxLines = 14, maxChars = 1800): string {
  const trimmed = (output || '').replace(/\s+$/, '');
  if (!trimmed) return '';
  const lines = trimmed.split(/\r?\n/);
  const sliced = lines.length > maxLines ? lines.slice(lines.length - maxLines) : lines;
  const joined = sliced.join('\n');
  const clipped = joined.length > maxChars ? joined.slice(joined.length - maxChars) : joined;
  return lines.length > maxLines ? `… (已省略前 ${lines.length - maxLines} 行)\n${clipped}` : clipped;
}

function shortModelLabel(model?: string): string {
  const m = (model || '').trim();
  if (!m || m === 'config.toml') return '';
  return m.length > 26 ? `${m.slice(0, 25)}…` : m;
}

function shortFileName(filePath: string): string {
  const clean = (filePath || '').replace(/\\/g, '/').replace(/\/+$/, '');
  const parts = clean.split('/');
  return parts[parts.length - 1] || filePath;
}

function resolveAbsoluteFilePath(filePath: string, cwd: string): string {
  if (!filePath) return '';
  if (filePath.startsWith('/') || /^[A-Za-z]:[\\/]/.test(filePath)) return filePath;
  const base = (cwd || '').replace(/\/+$/, '');
  return base ? `${base}/${filePath.replace(/^\.?\//, '')}` : filePath;
}

function isVerticalFlowContainer(el: HTMLElement): boolean {
  if (typeof getComputedStyle !== 'function') return true;
  const style = getComputedStyle(el);
  const display = style.display || '';
  if (display === 'inline' || display === 'inline-flex' || display === 'inline-grid' || display === 'contents') {
    return false;
  }
  if (display === 'flex' && style.flexDirection && style.flexDirection.startsWith('row')) {
    return false;
  }
  return true;
}

interface ConversationInlineAnchor {
  afterEl: HTMLElement | null;
  parentEl: HTMLElement;
  maxWidthPx: number | null;
}

function findMainComposerWidth(): number | null {
  if (typeof document === 'undefined') return null;
  const sel = buildHostSelector('composerCard');
  if (!sel) return null;
  for (const el of document.querySelectorAll<HTMLElement>(sel)) {
    if (el.closest(HOST_SELECTORS.sideQuestionPanel.primary.join(', '))) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width >= 260 && rect.height >= 36) return Math.round(rect.width);
  }
  return null;
}

/** 在主对话滚动视口中定位当前轮次的自然插入点（绝不触碰宿主全局容器属性，绝不回退为悬浮弹窗）。 */
function findConversationInlineAnchor(): ConversationInlineAnchor | null {
  if (typeof document === 'undefined') return null;
  const convView = findPrimaryConversationView();
  if (!convView) return null;
  const viewport = convView.querySelector<HTMLElement>('[data-testid="autoscroll-viewport"]') ?? convView;
  const viewportRect = viewport.getBoundingClientRect();
  if (viewportRect.width < 220 || viewportRect.height < 100) return null;

  const nodes = Array.from(viewport.querySelectorAll<HTMLElement>(FLOW_ITEM_SELECTOR)).filter((el) => {
    if (!el.isConnected || el.closest(EXCLUDED_ANCESTOR_SELECTOR)) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 || r.height > 0;
  });
  if (nodes.length === 0) return null;

  const lastNode = nodes[nodes.length - 1];
  const minColumnWidth = Math.min(400, viewportRect.width * 0.55);

  // 从最后一个消息/步骤节点向上寻找纵向流容器，确保插入位置与对话正文共享同一主对齐线
  let anchorChild: HTMLElement = lastNode;
  let parent: HTMLElement | null = lastNode.parentElement;
  while (parent && parent !== viewport && parent !== convView && parent !== document.body) {
    const pRect = parent.getBoundingClientRect();
    const cRect = anchorChild.getBoundingClientRect();
    if (isVerticalFlowContainer(parent) && pRect.width >= minColumnWidth && cRect.width >= Math.min(260, minColumnWidth)) {
      break;
    }
    anchorChild = parent;
    parent = parent.parentElement;
  }

  if (!parent || parent === document.body || !viewport.contains(parent)) {
    return null;
  }

  // 若容器比对话正文列宽很多（例如全宽视口容器），则对齐主输入框/正文列宽居中显示
  const parentWidth = Math.round(parent.getBoundingClientRect().width);
  const composerWidth = findMainComposerWidth();
  const proseWidth = composerWidth && composerWidth >= 320 ? composerWidth : Math.round(lastNode.getBoundingClientRect().width);
  const maxWidthPx = proseWidth >= 320 && parentWidth - proseWidth > 56 ? proseWidth : null;

  return { afterEl: anchorChild, parentEl: parent, maxWidthPx };
}

/** 按 Prism 21 套主题动态生成方案 A 原生步骤流样式（无厚重外框、高对比、flex-shrink:0 防挤压）。 */
export function buildInlineTimelineCss(
  isDark: boolean,
  themeMode?: PrismThemeMode,
  accentPreset?: PrismAccentPreset
): string {
  const pal = resolveLayer2SurfacePalette(
    themeMode || (isDark ? 'obsidian' : 'crystal'),
    isDark,
    accentPreset || 'prism'
  );
  const text = pal.text || (isDark ? '#eef2f8' : '#111827');
  const textSecondary = isDark ? '#cbd5e1' : '#334155';
  const textMuted = pal.muted || (isDark ? '#94a3b8' : '#64748b');
  const textDim = isDark ? '#64748b' : '#8c95a6';
  const rail = isDark ? 'rgba(148, 163, 184, 0.28)' : '#e2e8f0';
  const chipBg = isDark ? 'rgba(255, 255, 255, 0.06)' : '#f3f5f8';
  const chipBorder = isDark ? 'rgba(255, 255, 255, 0.11)' : '#e5e9f0';
  const chipHover = isDark ? 'rgba(255, 255, 255, 0.1)' : '#eaeff5';
  const termBg = isDark ? '#11151d' : '#f3f5f8';
  const termBorder = isDark ? 'rgba(255, 255, 255, 0.09)' : '#e6eaf0';
  const accent = pal.accent || (isDark ? '#2dd4bf' : '#0d9488');
  const accentBg = isDark ? 'rgba(45, 212, 191, 0.14)' : '#e6f6f4';
  const accentText = isDark ? '#5eead4' : '#0f766e';
  const ok = isDark ? '#34d399' : '#10b981';
  const edit = isDark ? '#818cf8' : '#4f46e5';
  const err = isDark ? '#fb7185' : '#dc2626';
  const diffAdd = isDark ? '#34d399' : '#059669';
  const diffDel = isDark ? '#fb7185' : '#e11d48';
  const warnBg = isDark ? 'rgba(245, 158, 11, 0.12)' : '#fffbeb';
  const warnBorder = isDark ? 'rgba(245, 158, 11, 0.34)' : '#fde68a';
  const warnText = isDark ? '#fcd34d' : '#92400e';
  const primaryBtnBg = isDark ? '#eef2f8' : '#14181f';
  const primaryBtnFg = isDark ? '#0f172a' : '#ffffff';
  const inputBg = isDark ? '#11151d' : '#ffffff';

  return `
:host {
  display: block;
  width: 100%;
  margin: 10px 0 12px;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Inter", "Segoe UI", sans-serif;
  font-size: 13px;
  line-height: 1.55;
  color: ${text};
  -webkit-font-smoothing: antialiased;
}
* { box-sizing: border-box; }
.mono {
  font-family: "SF Mono", ui-monospace, Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
}

.tl-root {
  display: flex;
  flex-direction: column;
  gap: 7px;
  width: 100%;
  min-width: 0;
}

/* 完成后自动折叠的 1 行原生摘要 */
.tl-collapsed {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  width: fit-content;
  padding: 5px 11px 5px 9px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: ${chipBg};
  color: ${textMuted};
  font: inherit;
  font-size: 12.5px;
  line-height: 1.4;
  cursor: pointer;
  text-align: left;
  transition: background-color 140ms ease, border-color 140ms ease;
}
.tl-collapsed:hover {
  background: ${chipHover};
  border-color: ${chipBorder};
}
.tl-collapsed:focus-visible {
  outline: 2px solid ${accent};
  outline-offset: 2px;
}
.tl-collapsed-title {
  color: ${text};
  font-weight: 550;
  white-space: nowrap;
}
.tl-collapsed-meta {
  color: ${textMuted};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.tl-chevron {
  color: ${textDim};
  font-size: 11px;
  flex: 0 0 auto;
}

/* 展开态单行顶栏（零套娃边框） */
.tl-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 24px;
}
.tl-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 auto;
}
.tl-head-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: ${text};
  font: inherit;
  font-size: 13px;
  font-weight: 550;
  cursor: pointer;
  text-align: left;
}
.tl-head-toggle:focus-visible {
  outline: 2px solid ${accent};
  outline-offset: 2px;
  border-radius: 4px;
}
.tl-model-tag {
  font-size: 11px;
  font-weight: 600;
  color: ${accentText};
  background: ${accentBg};
  padding: 1px 7px;
  border-radius: 999px;
  white-space: nowrap;
  flex: 0 0 auto;
}
.tl-meta {
  font-size: 12px;
  color: ${textDim};
  font-weight: 400;
  white-space: nowrap;
  flex: 0 0 auto;
}
.tl-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 0 0 auto;
}
.tl-link-btn {
  padding: 2px 4px;
  border: 0;
  background: transparent;
  color: ${textMuted};
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  border-radius: 4px;
  transition: color 120ms ease, background-color 120ms ease;
}
.tl-link-btn:hover {
  color: ${text};
  background: ${chipBg};
}
.tl-link-btn.is-danger {
  color: ${err};
}
.tl-link-btn.is-danger:hover {
  background: ${isDark ? 'rgba(251, 113, 133, 0.14)' : '#fff1f2'};
}
.tl-link-btn:focus-visible {
  outline: 2px solid ${accent};
  outline-offset: 1px;
}

/* 状态呼吸点 */
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: 0 0 auto;
}
.dot-live {
  background: ${accent};
  box-shadow: 0 0 0 3px ${isDark ? 'rgba(45, 212, 191, 0.18)' : 'rgba(13, 148, 136, 0.16)'};
  animation: tlPulse 1.6s ease-in-out infinite;
}
.dot-wait {
  background: #d97706;
  box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.18);
  animation: tlPulse 1.4s ease-in-out infinite;
}
.dot-done { background: ${ok}; }
.dot-err { background: ${err}; }
.dot-muted { background: ${textDim}; }

@keyframes tlPulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.42; transform: scale(0.84); }
}

/* 左侧 1.5px 原生时间线轨道 */
.tl-rail {
  margin-left: 3px;
  padding-left: 16px;
  border-left: 1.5px solid ${rail};
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}
.tl-rail > * {
  flex-shrink: 0;
}

.tl-thought {
  font-size: 12.5px;
  color: ${textMuted};
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}
.tl-plan {
  font-size: 12px;
  color: ${textMuted};
}
.tl-older-btn {
  align-self: flex-start;
  padding: 2px 6px;
  margin-left: -6px;
  border: 0;
  background: transparent;
  color: ${textDim};
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  border-radius: 5px;
}
.tl-older-btn:hover {
  color: ${text};
  background: ${chipBg};
}

/* 单行步骤条目（绝不挤压裁切） */
.tl-step {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.tl-step-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 22px;
  width: 100%;
  padding: 1px 4px;
  margin-left: -4px;
  border: 0;
  background: transparent;
  color: ${textSecondary};
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  border-radius: 5px;
}
button.tl-step-row {
  cursor: pointer;
}
button.tl-step-row:hover {
  background: ${chipBg};
}
button.tl-step-row:focus-visible {
  outline: 2px solid ${accent};
  outline-offset: 1px;
}
.tl-step-left {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex: 1 1 auto;
}
.tl-icon {
  width: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  flex: 0 0 14px;
}
.tl-icon.is-ok { color: ${ok}; }
.tl-icon.is-run { color: ${accent}; }
.tl-icon.is-edit { color: ${edit}; }
.tl-icon.is-err { color: ${err}; }
.tl-icon.is-warn { color: ${warnText}; }

.tl-cmd {
  color: ${textSecondary};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.tl-step-row.is-active .tl-cmd {
  color: ${text};
  font-weight: 500;
}
.tl-dur {
  font-size: 11.5px;
  color: ${textDim};
  white-space: nowrap;
  flex: 0 0 auto;
}
.tl-dur.is-live { color: ${accent}; }
.tl-dur.is-err { color: ${err}; }

/* 文件变更微胶囊 */
.tl-file-list {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.tl-file-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid ${chipBorder};
  background: ${chipBg};
  color: ${text};
  font-size: 12px;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}
.tl-file-chip:hover {
  background: ${chipHover};
  border-color: ${accent};
}
.tl-file-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 280px;
}
.diff-add { color: ${diffAdd}; font-weight: 600; }
.diff-del { color: ${diffDel}; font-weight: 600; }

/* 柔色终端尾输出（只给当前步或点击展开的命令） */
.tl-term {
  margin-left: 21px;
  padding: 8px 11px;
  border-radius: 8px;
  border: 1px solid ${termBorder};
  background: ${termBg};
  color: ${textSecondary};
  font-size: 11.5px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 185px;
  overflow-y: auto;
}

/* 审批条：仅在 run.pendingApproval 活跃时原位出现，批完即消 */
.tl-approval {
  margin-left: 21px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 8px 11px;
  border-radius: 8px;
  border: 1px solid ${warnBorder};
  background: ${warnBg};
  color: ${warnText};
  font-size: 12px;
}
.tl-approval-text {
  flex: 1 1 220px;
  min-width: 0;
  word-break: break-word;
}
.tl-approval-code {
  padding: 1px 5px;
  border-radius: 4px;
  background: ${isDark ? 'rgba(0,0,0,0.28)' : 'rgba(146, 64, 14, 0.08)'};
  word-break: break-all;
}
.tl-approval-btns {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}

.tl-btn {
  padding: 3px 10px;
  height: 25px;
  border-radius: 6px;
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  border: 1px solid transparent;
}
.tl-btn:focus-visible {
  outline: 2px solid ${accent};
  outline-offset: 1px;
}
.tl-btn-primary {
  background: ${primaryBtnBg};
  color: ${primaryBtnFg};
}
.tl-btn-ghost {
  background: ${inputBg};
  color: ${textSecondary};
  border-color: ${chipBorder};
}
.tl-btn-ghost:hover {
  border-color: ${accent};
  color: ${text};
}

/* Codex 流式草稿 / 展开后的答复摘录 */
.tl-reply {
  margin-left: 21px;
  padding: 7px 11px;
  border-radius: 8px;
  background: ${chipBg};
  color: ${textSecondary};
  font-size: 12.5px;
  line-height: 1.55;
  word-break: break-word;
}
.tl-reply p { margin: 0 0 6px; }
.tl-reply p:last-child { margin-bottom: 0; }
.tl-reply ul, .tl-reply ol { margin: 4px 0 6px; padding-left: 18px; }
.tl-reply pre {
  margin: 6px 0;
  padding: 7px 9px;
  border-radius: 6px;
  background: ${termBg};
  border: 1px solid ${termBorder};
  overflow-x: auto;
  font-size: 11.5px;
}
.tl-reply code {
  font-family: "SF Mono", ui-monospace, Menlo, Consolas, monospace;
  font-size: 11.5px;
}

.tl-err-line {
  margin-left: 21px;
  font-size: 12px;
  color: ${err};
  word-break: break-word;
}

/* 按需打开的轻量纠偏输入行（默认隐藏） */
.tl-steer-form {
  margin-left: 21px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.tl-steer-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 28px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1px solid ${chipBorder};
  background: ${inputBg};
  color: ${text};
  font: inherit;
  font-size: 12px;
}
.tl-steer-input:focus-visible {
  outline: 2px solid ${accent};
  outline-offset: 1px;
  border-color: transparent;
}
.tl-feedback {
  margin-left: 21px;
  font-size: 11.5px;
  color: ${textDim};
}

@media (prefers-reduced-motion: reduce) {
  .dot-live, .dot-wait { animation: none; }
  .tl-collapsed, .tl-link-btn, .tl-file-chip { transition: none; }
}
`;
}

/** 过滤历史非拒绝审批项与空思考项，整理出清晰步骤列表。 */
export function selectVisibleTimelineItems(items: readonly CodexTimelineItem[]): {
  latestThought: CodexTimelineItem | null;
  steps: CodexTimelineItem[];
  streamingReply: CodexTimelineItem | null;
} {
  let latestThought: CodexTimelineItem | null = null;
  let streamingReply: CodexTimelineItem | null = null;
  const steps: CodexTimelineItem[] = [];

  for (const item of items) {
    if (item.kind === 'approval') {
      // 仅保留用户显式拒绝/取消的记录，彻底根除历史「等待审批」刷屏
      if (item.status === 'declined') steps.push(item);
      continue;
    }
    if (item.kind === 'reasoning') {
      if ((item.text || '').trim()) latestThought = item;
      continue;
    }
    if (item.kind === 'message') {
      if ((item.text || '').trim()) streamingReply = item;
      continue;
    }
    steps.push(item);
  }
  return { latestThought, steps, streamingReply };
}

export class CodexLiveDockController {
  private opts: CodexLiveDockOptions;
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private styleEl: HTMLStyleElement | null = null;
  private containerEl: HTMLDivElement | null = null;

  private run: CodexRunSnapshot | null = null;
  private boundConversationId = '';
  private expanded = true;
  private userToggledExpand = false;
  private showOlderSteps = false;
  private showSteerInput = false;
  private expandedItemIds = new Set<string>();
  private steerDraft = '';
  private feedback = '';
  private isComposing = false;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private domObserver: MutationObserver | null = null;
  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(opts: CodexLiveDockOptions) {
    this.opts = { ...opts };
    this.tickTimer = setInterval(() => {
      if (this.disposed || !this.run || !isRunActive(this.run.status) || !this.shadow) return;
      const el = this.shadow.querySelector<HTMLElement>('[data-tl-elapsed]');
      if (el) el.textContent = formatCodexElapsed(this.run.startedAtMs, this.run.completedAtMs);
    }, 1000);
    (this.tickTimer as unknown as { unref?: () => void })?.unref?.();

    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) {
      this.domObserver = new MutationObserver(() => {
        if (this.disposed || !this.run) return;
        if (!this.host || !this.host.isConnected) {
          this.scheduleSyncAnchor();
        }
      });
      this.domObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  private resolveDark(): boolean {
    return typeof this.opts.isDark === 'function' ? this.opts.isDark() : Boolean(this.opts.isDark);
  }

  private resolveCurrentConversationId(): string {
    try {
      return (this.opts.getConversationId?.() || '').trim();
    } catch {
      return '';
    }
  }

  private scheduleSyncAnchor(): void {
    if (this.syncTimer !== null || this.disposed) return;
    this.syncTimer = setTimeout(() => {
      this.syncTimer = null;
      this.syncAnchor();
    }, 120);
    (this.syncTimer as unknown as { unref?: () => void })?.unref?.();
  }

  public updateOptions(patch: Partial<CodexLiveDockOptions>): void {
    this.opts = { ...this.opts, ...patch };
    if (!this.opts.enabled) {
      this.unmount();
      return;
    }
    if (this.styleEl) {
      this.styleEl.textContent = buildInlineTimelineCss(
        this.resolveDark(),
        this.opts.themeMode,
        this.opts.accentPreset
      );
    }
    if (this.run) this.render();
  }

  public refreshLocale(): void {
    if (!this.disposed && this.run && this.containerEl) {
      this.render();
    }
  }

  /** 对话切换或主视图刷新时校准挂载位置，避免已完成任务串台到其他无关会话。 */
  public syncAnchor(): void {
    if (this.disposed || !this.opts.enabled || !this.run) return;
    const curCid = this.resolveCurrentConversationId();

    // 首次启动时若刚创建对话尚未分配 CID，等 CID 就绪后再补绑定
    if (!this.boundConversationId && curCid) {
      this.boundConversationId = curCid;
    }
    // 严格按会话隔离：切到其他对话时卸载，切回原对话时自动恢复
    if (this.boundConversationId && curCid && curCid !== this.boundConversationId) {
      this.unmount();
      return;
    }

    if (!this.host || !this.host.isConnected) {
      if (this.ensureMounted()) {
        this.render();
      }
    }
  }

  public updateRun(nextRun: CodexRunSnapshot | null, isInitialHydrate = false): void {
    if (this.disposed || !this.opts.enabled) return;
    if (!nextRun) {
      this.run = null;
      this.boundConversationId = '';
      this.unmount();
      return;
    }

    const nextActive = isRunActive(nextRun.status);
    // 刷新页面 / 重启 Sidecar 回放历史数据时，已完成旧任务不主动插进当前随便打开的对话里
    if (isInitialHydrate && !nextActive) {
      return;
    }

    const prevRun = this.run;
    const prevActive = prevRun ? isRunActive(prevRun.status) : false;
    const isNewRun = prevRun?.runId !== nextRun.runId;

    if (isNewRun) {
      this.boundConversationId = this.resolveCurrentConversationId();
      this.expanded = nextActive || nextRun.status === 'failed';
      this.userToggledExpand = false;
      this.showOlderSteps = false;
      this.showSteerInput = false;
      this.expandedItemIds.clear();
      this.feedback = '';
    } else if (nextRun.status === 'waiting_approval' && prevRun?.status !== 'waiting_approval') {
      // 触发人工审批时自动展开，防止漏批
      this.expanded = true;
    } else if (prevActive && !nextActive) {
      // 关键体验：任务完成后自动折叠为 1 行原生摘要（失败态保留展开方便直接看到原因）
      this.showSteerInput = false;
      this.feedback = '';
      if (!this.userToggledExpand) {
        this.expanded = nextRun.status === 'failed';
      }
    }

    this.run = nextRun;

    const curCid = this.resolveCurrentConversationId();
    if (!this.boundConversationId && curCid) {
      this.boundConversationId = curCid;
    }
    if (this.boundConversationId && curCid && curCid !== this.boundConversationId) {
      this.unmount();
      return;
    }

    if (!this.ensureMounted()) return;
    this.render();
  }

  private ensureMounted(): boolean {
    if (this.host && this.host.isConnected) return true;
    if (typeof document === 'undefined' || !document.body) return false;

    const anchor = findConversationInlineAnchor();
    if (!anchor) return false;

    const existing = document.getElementById(CODEX_LIVE_DOCK_HOST_ID);
    if (existing) existing.remove();

    const host = document.createElement('div');
    host.id = CODEX_LIVE_DOCK_HOST_ID;
    host.setAttribute(INLINE_HOST_ATTR, '1');
    host.style.display = 'block';
    host.style.width = '100%';
    if (anchor.maxWidthPx) {
      host.style.maxWidth = `${anchor.maxWidthPx}px`;
      host.style.marginLeft = 'auto';
      host.style.marginRight = 'auto';
    }

    const shadow = host.attachShadow({ mode: 'open' });
    const styleEl = document.createElement('style');
    styleEl.textContent = buildInlineTimelineCss(
      this.resolveDark(),
      this.opts.themeMode,
      this.opts.accentPreset
    );
    const containerEl = document.createElement('div');
    shadow.append(styleEl, containerEl);

    if (anchor.afterEl && anchor.afterEl.parentElement === anchor.parentEl) {
      anchor.afterEl.insertAdjacentElement('afterend', host);
    } else {
      anchor.parentEl.appendChild(host);
    }

    this.host = host;
    this.shadow = shadow;
    this.styleEl = styleEl;
    this.containerEl = containerEl;
    return true;
  }

  private unmount(): void {
    if (this.host) {
      this.host.remove();
      this.host = null;
      this.shadow = null;
      this.styleEl = null;
      this.containerEl = null;
    }
  }

  private renderApprovalHtml(approval: CodexPendingApproval, runId: string, isEn: boolean): string {
    if (approval.kind === 'user_input' && approval.questions && approval.questions.length > 0) {
      const q = approval.questions[0];
      const opts = (q.options || [])
        .map(
          (opt) =>
            `<button type="button" class="tl-btn tl-btn-primary" data-tl-approve="1" data-approval-id="${escapeHtml(approval.approvalId)}" data-question-id="${escapeHtml(q.id)}" data-answer="${escapeHtml(opt.label)}">${escapeHtml(opt.label)}</button>`
        )
        .join('');
      return `
        <div class="tl-approval" role="alert">
          <div class="tl-approval-text">${escapeHtml(q.question)}</div>
          <div class="tl-approval-btns">${opts}</div>
        </div>`;
    }

    const prefix =
      approval.kind === 'command'
        ? isEn ? 'Confirm command:' : '需要确认命令：'
        : isEn ? 'Confirm file write:' : '需要确认写文件：';
    const rawDetail = approval.command
      ? formatCompactCommandLabel(approval.command)
      : approval.grantRoot || approval.reason || '';

    return `
      <div class="tl-approval" role="alert">
        <div class="tl-approval-text">
          <span>${prefix}</span>${rawDetail ? `<code class="tl-approval-code mono" title="${escapeHtml(approval.command || rawDetail)}">${escapeHtml(rawDetail)}</code>` : ''}
        </div>
        <div class="tl-approval-btns">
          <button type="button" class="tl-btn tl-btn-primary" data-tl-approve="1" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="accept">${isEn ? 'Allow' : '允许'}</button>
          <button type="button" class="tl-btn tl-btn-ghost" data-tl-approve="1" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="acceptForSession">${isEn ? 'Session' : '本会话'}</button>
          <button type="button" class="tl-btn tl-btn-ghost" data-tl-approve="1" data-run-id="${escapeHtml(runId)}" data-approval-id="${escapeHtml(approval.approvalId)}" data-decision="decline">${isEn ? 'Decline' : '拒绝'}</button>
        </div>
      </div>`;
  }

  private renderStepHtml(item: CodexTimelineItem, cwd: string, isEn: boolean): string {
    if (item.kind === 'command') {
      const running = item.status === 'running';
      const failed = item.status === 'failed';
      const cmdLabel = formatCompactCommandLabel(item.command || item.title);
      const hasOut = Boolean(item.output && item.output.trim());
      const open = running || failed || this.expandedItemIds.has(item.id);
      const iconCls = running ? 'is-run' : failed ? 'is-err' : 'is-ok';
      const iconGlyph = running ? '●' : failed ? '✕' : '✓';
      const durText = running
        ? isEn ? 'Running…' : '运行中…'
        : failed
          ? `exit ${item.exitCode ?? '!'}`
          : item.durationMs
            ? `${(item.durationMs / 1000).toFixed(1)}s`
            : '✓';
      const durCls = running ? 'is-live' : failed ? 'is-err' : '';

      return `
        <div class="tl-step">
          <button type="button" class="tl-step-row${running ? ' is-active' : ''}" data-tl-item-toggle="${escapeHtml(item.id)}" title="${escapeHtml(item.command || item.title)}">
            <span class="tl-step-left">
              <span class="tl-icon ${iconCls}">${iconGlyph}</span>
              <span class="tl-cmd mono">${escapeHtml(cmdLabel)}</span>
            </span>
            <span class="tl-dur mono ${durCls}">${escapeHtml(durText)}</span>
          </button>
          ${open && hasOut ? `<pre class="tl-term mono" data-tl-term="${escapeHtml(item.id)}">${escapeHtml(tailTerminalOutput(item.output || ''))}</pre>` : ''}
        </div>`;
    }

    if (item.kind === 'file_change') {
      const files = item.files || [];
      const chips = files
        .map((f) => {
          const abs = resolveAbsoluteFilePath(f.path, cwd);
          const counts = countUnifiedDiffLines(f.diff);
          const countHtml =
            counts.add || counts.del
              ? `${counts.add ? `<span class="diff-add mono">+${counts.add}</span>` : ''}${counts.del ? `<span class="diff-del mono">-${counts.del}</span>` : ''}`
              : '';
          return `<button type="button" class="tl-file-chip" data-tl-open-file="${escapeHtml(abs)}" title="${escapeHtml(f.path)}"><span class="tl-file-name mono">${escapeHtml(shortFileName(f.path))}</span>${countHtml}</button>`;
        })
        .join('');
      const statusLabel = item.status === 'running' ? (isEn ? 'Writing…' : '写入中…') : isEn ? 'Updated' : '已写入';
      return `
        <div class="tl-step">
          <div class="tl-step-row">
            <span class="tl-step-left">
              <span class="tl-icon is-edit">${ICON_EDIT_SVG}</span>
              <span class="tl-file-list">${chips || escapeHtml(item.title)}</span>
            </span>
            <span class="tl-dur">${statusLabel}</span>
          </div>
        </div>`;
    }

    if (item.kind === 'steer') {
      return `
        <div class="tl-step">
          <div class="tl-step-row">
            <span class="tl-step-left">
              <span class="tl-icon is-run">↳</span>
              <span class="tl-cmd">${escapeHtml(isEn ? `Steered: ${item.text}` : `已纠偏：${item.text}`)}</span>
            </span>
          </div>
        </div>`;
    }

    if (item.kind === 'error') {
      return `<div class="tl-err-line">${escapeHtml(item.text || item.title)}</div>`;
    }

    if (item.kind === 'approval' && item.status === 'declined') {
      return `
        <div class="tl-step">
          <div class="tl-step-row">
            <span class="tl-step-left">
              <span class="tl-icon is-warn">!</span>
              <span class="tl-cmd">${escapeHtml(item.title)}</span>
            </span>
          </div>
        </div>`;
    }

    return `
      <div class="tl-step">
        <div class="tl-step-row">
          <span class="tl-step-left">
            <span class="tl-icon is-ok">✓</span>
            <span class="tl-cmd">${escapeHtml(item.title)}</span>
          </span>
        </div>
      </div>`;
  }

  private render(): void {
    if (this.disposed || this.isComposing || !this.containerEl || !this.run) return;
    const run = this.run;
    const isEn = isCdpEnglish();
    const active = isRunActive(run.status);
    const elapsed = formatCodexElapsed(run.startedAtMs, run.completedAtMs);

    // 保留输入框聚焦光标和终端内部滚动位置
    const activeEl = this.shadow?.activeElement;
    const wasEditingSteer = activeEl instanceof HTMLInputElement && activeEl.classList.contains('tl-steer-input');
    const selStart = wasEditingSteer ? activeEl.selectionStart : null;
    const selEnd = wasEditingSteer ? activeEl.selectionEnd : null;

    const dotClass =
      run.status === 'waiting_approval'
        ? 'dot-wait'
        : active
          ? 'dot-live'
          : run.status === 'failed'
            ? 'dot-err'
            : run.status === 'interrupted'
              ? 'dot-muted'
              : 'dot-done';

    const statusLabel =
      run.status === 'waiting_approval'
        ? cdpT('Codex 等待确认', 'Codex waiting for approval')
        : active
          ? cdpT('Codex 正在执行', 'Codex working')
          : run.status === 'failed'
            ? cdpT('Codex 执行异常', 'Codex failed')
            : run.status === 'interrupted'
              ? cdpT('Codex 已中止', 'Codex stopped')
              : cdpT('Codex 已完成', 'Codex completed');

    const { latestThought, steps, streamingReply } = selectVisibleTimelineItems(run.items || []);

    // 收起态：极简 1 行原生摘要（任务完成后自动进入此态，不占篇幅）
    if (!this.expanded) {
      const parts: string[] = [];
      if (run.commandCount > 0) parts.push(cdpT(`${run.commandCount} 条命令`, `${run.commandCount} cmds`));
      if (run.changedFilesCount > 0) parts.push(cdpT(`修改 ${run.changedFilesCount} 个文件`, `${run.changedFilesCount} files`));
      parts.push(elapsed);
      const summaryMeta = parts.join(' · ');

      this.containerEl.innerHTML = `
        <div class="tl-root">
          <button type="button" class="tl-collapsed" data-tl-toggle="1" aria-expanded="false">
            <span class="dot ${dotClass}"></span>
            <span class="tl-collapsed-title">${escapeHtml(statusLabel)}</span>
            <span class="tl-collapsed-meta">· ${escapeHtml(summaryMeta)}</span>
            <span class="tl-chevron">▸</span>
          </button>
        </div>`;

      this.containerEl.querySelector<HTMLButtonElement>('[data-tl-toggle]')?.addEventListener('click', () => {
        this.expanded = true;
        this.userToggledExpand = true;
        this.render();
      });
      return;
    }

    // 展开态：原生步骤流时间线（无弹窗、无厚重边框）
    const modelChip = shortModelLabel(run.model);
    const stepCount = steps.length || run.commandCount;
    const stepCountText = stepCount > 0 ? cdpT(` · 第 ${stepCount} 步`, ` · step ${stepCount}`) : '';

    // 超过 5 条已完成步骤时自动折叠更早步骤，避免长任务拖成长瀑布
    const completedIndices: number[] = [];
    for (let i = 0; i < steps.length; i += 1) {
      if (steps[i].status !== 'running' && steps[i].status !== 'failed') completedIndices.push(i);
    }
    const hiddenCount =
      !this.showOlderSteps && completedIndices.length > MAX_VISIBLE_COMPLETED_STEPS
        ? completedIndices.length - MAX_VISIBLE_COMPLETED_STEPS
        : 0;
    const hiddenSet = new Set(completedIndices.slice(0, hiddenCount));
    const visibleStepsHtml = steps
      .map((item, idx) => (hiddenSet.has(idx) ? '' : this.renderStepHtml(item, run.cwd, isEn)))
      .filter(Boolean)
      .join('');

    const thoughtText = latestThought?.text.trim() || '';
    const thoughtSnippet = thoughtText.length > 220 ? `${thoughtText.slice(0, 219)}…` : thoughtText;
    const activePlan = (run.planSteps || []).find((p) => p.status === 'inProgress');
    const donePlanCount = (run.planSteps || []).filter((p) => p.status === 'completed').length;
    const planLineHtml = activePlan
      ? `<div class="tl-plan">${cdpT(`当前计划（${donePlanCount + 1}/${run.planSteps.length}）：`, `Plan (${donePlanCount + 1}/${run.planSteps.length}): `)}${escapeHtml(activePlan.step)}</div>`
      : '';

    const replyHtml =
      streamingReply && (streamingReply.status === 'running' || !active)
        ? `<div class="tl-reply">${renderSafeMarkdown(
            streamingReply.text.length > 1600 ? `${streamingReply.text.slice(0, 1600)}…` : streamingReply.text
          )}</div>`
        : '';

    const approvalHtml = run.pendingApproval
      ? this.renderApprovalHtml(run.pendingApproval, run.runId, isEn)
      : '';

    const errorHtml = run.errorMessage
      ? `<div class="tl-err-line">${escapeHtml(run.errorMessage)}</div>`
      : '';

    const steerFormHtml = this.showSteerInput
      ? `
        <form class="tl-steer-form" data-tl-steer-form="1">
          <input type="text" class="tl-steer-input" value="${escapeHtml(this.steerDraft)}" placeholder="${escapeHtml(
            active
              ? cdpT('给 Codex 补一句纠偏指令，回车发送…', 'Send a steering instruction to Codex…')
              : cdpT('沿同一 Codex 上下文继续追问，回车发送…', 'Follow up on the same Codex thread…')
          )}" />
          <button type="submit" class="tl-btn tl-btn-primary">${cdpT('发送', 'Send')}</button>
          <button type="button" class="tl-btn tl-btn-ghost" data-tl-steer-cancel="1">${cdpT('取消', 'Cancel')}</button>
        </form>`
      : '';

    const emptyHint =
      !thoughtSnippet && !visibleStepsHtml && !approvalHtml && !replyHtml && !errorHtml && active
        ? `<div class="tl-thought">${cdpT('正在连接本机 Codex 并分析任务…', 'Connecting to local Codex…')}</div>`
        : '';

    this.containerEl.innerHTML = `
      <div class="tl-root">
        <div class="tl-head">
          <div class="tl-head-left">
            <button type="button" class="tl-head-toggle" data-tl-toggle="1" aria-expanded="true">
              <span class="dot ${dotClass}"></span>
              <span>${escapeHtml(statusLabel)}</span>
              ${modelChip ? `<span class="tl-model-tag">${escapeHtml(modelChip)}</span>` : ''}
              <span class="tl-meta mono"><span data-tl-elapsed="1">${escapeHtml(elapsed)}</span>${escapeHtml(stepCountText)}</span>
            </button>
          </div>
          <div class="tl-actions">
            <button type="button" class="tl-link-btn" data-tl-steer-toggle="1">${active ? cdpT('纠偏', 'Steer') : cdpT('追问', 'Follow up')}</button>
            ${active ? `<button type="button" class="tl-link-btn is-danger" data-tl-stop="1">${cdpT('停止', 'Stop')}</button>` : `<button type="button" class="tl-link-btn" data-tl-toggle="1">${cdpT('收起', 'Collapse')}</button>`}
          </div>
        </div>
        <div class="tl-rail">
          ${thoughtSnippet ? `<div class="tl-thought">${escapeHtml(thoughtSnippet)}</div>` : ''}
          ${planLineHtml}
          ${hiddenCount > 0 ? `<button type="button" class="tl-older-btn" data-tl-older="1">▸ ${cdpT(`展开更早的 ${hiddenCount} 个步骤`, `Show ${hiddenCount} earlier steps`)}</button>` : ''}
          ${visibleStepsHtml}
          ${emptyHint}
          ${approvalHtml}
          ${replyHtml}
          ${errorHtml}
          ${steerFormHtml}
          ${this.feedback ? `<div class="tl-feedback">${escapeHtml(this.feedback)}</div>` : ''}
        </div>
      </div>`;

    // 终端尾块自动贴底展示最新输出（仅滚动 185px 小框内部，绝不触碰外层主对话滚动条）
    for (const term of this.containerEl.querySelectorAll<HTMLElement>('[data-tl-term]')) {
      term.scrollTop = term.scrollHeight;
    }

    for (const btn of this.containerEl.querySelectorAll<HTMLButtonElement>('[data-tl-toggle]')) {
      btn.addEventListener('click', () => {
        this.expanded = !this.expanded;
        this.userToggledExpand = true;
        this.render();
      });
    }

    this.containerEl.querySelector<HTMLButtonElement>('[data-tl-older]')?.addEventListener('click', () => {
      this.showOlderSteps = true;
      this.render();
    });

    for (const btn of this.containerEl.querySelectorAll<HTMLButtonElement>('[data-tl-item-toggle]')) {
      btn.addEventListener('click', () => {
        const id = btn.dataset.tlItemToggle;
        if (!id) return;
        if (this.expandedItemIds.has(id)) this.expandedItemIds.delete(id);
        else this.expandedItemIds.add(id);
        this.render();
      });
    }

    for (const btn of this.containerEl.querySelectorAll<HTMLButtonElement>('[data-tl-open-file]')) {
      btn.addEventListener('click', () => {
        const filePath = btn.dataset.tlOpenFile;
        if (filePath) this.opts.onOpenFile?.(filePath);
      });
    }

    this.containerEl.querySelector<HTMLButtonElement>('[data-tl-stop]')?.addEventListener('click', () => {
      this.feedback = cdpT('已发送停止指令…', 'Stop signal sent…');
      this.opts.onAction({ action: 'interrupt', runId: run.runId });
      this.render();
    });

    for (const btn of this.containerEl.querySelectorAll<HTMLButtonElement>('[data-tl-approve]')) {
      btn.addEventListener('click', () => {
        const approvalId = btn.dataset.approvalId;
        const questionId = btn.dataset.questionId;
        const answer = btn.dataset.answer;
        this.feedback = cdpT('已提交确认…', 'Submitted…');
        if (questionId && answer) {
          this.opts.onAction({ action: 'approve', runId: run.runId, approvalId, decision: 'accept', answers: { [questionId]: [answer] } });
        } else {
          const decision = (btn.dataset.decision || 'accept') as 'accept' | 'acceptForSession' | 'decline' | 'cancel';
          this.opts.onAction({ action: 'approve', runId: run.runId, approvalId, decision });
        }
        this.render();
      });
    }

    this.containerEl.querySelector<HTMLButtonElement>('[data-tl-steer-toggle]')?.addEventListener('click', () => {
      this.showSteerInput = !this.showSteerInput;
      this.render();
      if (this.showSteerInput) {
        this.shadow?.querySelector<HTMLInputElement>('.tl-steer-input')?.focus();
      }
    });

    this.containerEl.querySelector<HTMLButtonElement>('[data-tl-steer-cancel]')?.addEventListener('click', () => {
      this.showSteerInput = false;
      this.steerDraft = '';
      this.render();
    });

    const form = this.containerEl.querySelector<HTMLFormElement>('[data-tl-steer-form]');
    const input = this.containerEl.querySelector<HTMLInputElement>('.tl-steer-input');
    if (input) {
      input.addEventListener('compositionstart', () => { this.isComposing = true; });
      input.addEventListener('compositionend', () => { this.isComposing = false; this.steerDraft = input.value; });
      input.addEventListener('input', () => { this.steerDraft = input.value; });
      if (wasEditingSteer) {
        input.focus();
        if (selStart !== null && selEnd !== null) input.setSelectionRange(selStart, selEnd);
      }
    }
    form?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (this.isComposing) return;
      const text = (input?.value || this.steerDraft).trim();
      if (!text) return;
      this.steerDraft = '';
      this.showSteerInput = false;
      this.feedback = active ? cdpT('已发送纠偏指令…', 'Steering sent…') : cdpT('已沿同上下文发起追问…', 'Follow-up sent…');
      this.opts.onAction({ action: 'steer', runId: run.runId, message: text });
      this.render();
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.syncTimer !== null) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    if (this.domObserver) {
      this.domObserver.disconnect();
      this.domObserver = null;
    }
    this.unmount();
  }
}
