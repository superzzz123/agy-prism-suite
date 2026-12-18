// 任务页内实时 Codex 流式输出面板（Shadow DOM 物理隔离，紧贴底部输入框上方对齐主对话列，绝不修改宿主任何全局布局属性）
// 职责：
// 1. 当本机 Codex 开始干活时，立刻在当前任务页底部输入框正上方浮现实时流式面板，逐行展示思考、计划、命令终端流、改文件 Diff 与实时回复；
// 2. 自动跟随 Prism 21 套浅/暗主题与当前中英文语言，100% 实底高对比度，支持收起成单行脉冲胶囊、展开标准/大窗、简洁/详细切换；
// 3. 支持直接在任务页点「中止」「允许本次 / 本会话放行 / 拒绝」以及在输入框内回车即时注入中途纠偏或沿同上下文追问（严格保护 IME 输入法组合态）；
// 4. 全程提供 dispose() 彻底清理节点、观察器与定时器，关闭或卸载零残留。

import { cdpT, isCdpEnglish } from '../i18n/cdp-i18n.js';
import type {
  CodexRunSnapshot,
  PrismAccentPreset,
  PrismThemeMode
} from '../shared/types.js';
import {
  escapeHtml,
  formatCodexElapsed,
  isRunActive,
  renderCodexRunDetail,
  type CodexDetailMode
} from '../app-ui/codex-view.js';
import { HOST_SELECTORS, buildHostSelector } from './host-selectors.js';
import { opaqueColor } from './l2-utils.js';
import { resolveLayer2SurfacePalette } from './prism-fx.js';

export const CODEX_LIVE_DOCK_HOST_ID = 'agy-prism-codex-live-dock';
const RECENT_DONE_WINDOW_MS = 10 * 60_000;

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
  onAction: (payload: CodexLiveDockActionPayload) => void;
  onOpenFile?: (filePath: string) => void;
}

const EXCLUDED_COMPOSER_ANCESTOR = [
  ...HOST_SELECTORS.sideQuestionPanel.primary,
  ...HOST_SELECTORS.floatingComposer.primary,
  '[role="dialog"]',
  'dialog[open]'
].join(', ');

function findMainComposerElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const sel = buildHostSelector('composerCard');
  if (!sel) return null;
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(sel));
  for (const el of candidates) {
    if (el.closest(EXCLUDED_COMPOSER_ANCESTOR)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width >= 260 && rect.height >= 36 && rect.bottom > 80) {
      return el;
    }
  }
  return null;
}

function findMainComposerRect(): { el: HTMLElement; rect: DOMRect } | null {
  const el = findMainComposerElement();
  if (!el) return null;
  return { el, rect: el.getBoundingClientRect() };
}

function buildDockShadowCss(isDark: boolean, themeMode?: PrismThemeMode, accentPreset?: PrismAccentPreset): string {
  const pal = resolveLayer2SurfacePalette(
    themeMode || (isDark ? 'obsidian' : 'crystal'),
    isDark,
    accentPreset || 'prism'
  );
  const bg = opaqueColor(pal.panelBg, isDark ? '#0f131b' : '#ffffff');
  const surface = opaqueColor(pal.surfaceRaised, isDark ? '#151a24' : '#f8fafc');
  const surface2 = opaqueColor(pal.surfaceWell, isDark ? '#1c2230' : '#f1f5f9');
  const border = pal.border || (isDark ? 'rgba(255,255,255,0.14)' : '#d8e1ee');
  const borderStrong = pal.borderStrong || (isDark ? 'rgba(255,255,255,0.24)' : '#bac8dc');
  const text = pal.text || (isDark ? '#eef2f8' : '#0f172a');
  const textMuted = pal.muted || (isDark ? '#9aa5b8' : '#475569');
  const textDim = isDark ? '#707b90' : '#64748b';
  const accent = pal.accent || (isDark ? '#2dd4bf' : '#0d9488');
  const accentBg = isDark ? 'rgba(45,212,191,0.15)' : 'rgba(13,148,136,0.11)';
  const accentBorder = isDark ? 'rgba(45,212,191,0.45)' : 'rgba(13,148,136,0.36)';
  const ok = isDark ? '#5eead4' : '#0f766e';
  const okBg = isDark ? 'rgba(20,184,166,0.16)' : '#e6f6f4';
  const warn = isDark ? '#fcd34d' : '#b45309';
  const warnBg = isDark ? 'rgba(245,158,11,0.16)' : '#fef3c7';
  const err = isDark ? '#fda4af' : '#be123c';
  const errBg = isDark ? 'rgba(244,63,94,0.16)' : '#ffe4e6';
  const shadow = isDark
    ? '0 14px 36px rgba(0, 0, 0, 0.52), 0 2px 8px rgba(0, 0, 0, 0.32)'
    : '0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 8px rgba(15, 23, 42, 0.08)';

  return `
:host {
  --cdx-bg: ${bg};
  --cdx-surface: ${surface};
  --cdx-surface-2: ${surface2};
  --cdx-terminal: #090c12;
  --cdx-border: ${border};
  --cdx-border-strong: ${borderStrong};
  --cdx-text: ${text};
  --cdx-text-muted: ${textMuted};
  --cdx-text-dim: ${textDim};
  --cdx-accent: ${accent};
  --cdx-accent-bg: ${accentBg};
  --cdx-accent-border: ${accentBorder};
  --cdx-ok: ${ok};
  --cdx-ok-bg: ${okBg};
  --cdx-warn: ${warn};
  --cdx-warn-bg: ${warnBg};
  --cdx-err: ${err};
  --cdx-err-bg: ${errBg};
  --cdx-diff-add-bg: ${isDark ? 'rgba(16,185,129,0.16)' : '#dcfce7'};
  --cdx-diff-add-text: ${isDark ? '#6ee7b7' : '#166534'};
  --cdx-diff-del-bg: ${isDark ? 'rgba(244,63,94,0.16)' : '#ffe4e6'};
  --cdx-diff-del-text: ${isDark ? '#fda4af' : '#9f1239'};
  --cdx-font-ui: -apple-system, BlinkMacSystemFont, "PingFang SC", "Inter", "Segoe UI", sans-serif;
  --cdx-font-mono: "SF Mono", ui-monospace, Menlo, Consolas, monospace;
  font-family: var(--cdx-font-ui);
  font-size: 13px;
  line-height: 1.5;
  color: var(--cdx-text);
  all: initial;
}
* { box-sizing: border-box; font-family: var(--cdx-font-ui); }
.cdx-mono { font-family: var(--cdx-font-mono); }
.cdx-tabular { font-variant-numeric: tabular-nums; }

.dock-wrap {
  position: relative;
  border-radius: 13px;
  background: var(--cdx-surface);
  border: 1px solid var(--cdx-border-strong);
  box-shadow: ${shadow};
  overflow: hidden;
  color: var(--cdx-text);
  font-size: 13px;
  line-height: 1.5;
}
.dock-chrome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 10px;
  background: var(--cdx-surface-2);
  border-bottom: 1px solid var(--cdx-border);
  font-size: 11.5px;
  color: var(--cdx-text-muted);
}
.dock-chrome-left, .dock-chrome-right { display: flex; align-items: center; gap: 6px; min-width: 0; }
.dock-brand {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 700;
  color: var(--cdx-accent);
  white-space: nowrap;
}
.dock-chrome-btn {
  border: 1px solid var(--cdx-border);
  background: var(--cdx-bg);
  color: var(--cdx-text-muted);
  border-radius: 6px;
  padding: 2px 7px;
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
}
.dock-chrome-btn:hover { color: var(--cdx-text); border-color: var(--cdx-border-strong); }

.dock-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  padding: 6px 11px;
  border-radius: 999px;
  background: var(--cdx-surface);
  border: 1px solid var(--cdx-accent-border);
  box-shadow: ${shadow};
  color: var(--cdx-text);
  font-size: 12px;
}
.dock-pill-title {
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.cdx-detail-shell { display: flex; flex-direction: column; background: var(--cdx-surface); }
.cdx-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 11px; background: var(--cdx-surface-2); border-bottom: 1px solid var(--cdx-border); flex-wrap: wrap; }
.cdx-head-main { display: flex; align-items: center; gap: 7px; min-width: 0; flex: 1 1 180px; }
.cdx-title { font-weight: 600; font-size: 12.5px; color: var(--cdx-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cdx-head-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.cdx-status-pill { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
.cdx-status-pill.is-live { background: var(--cdx-accent-bg); color: var(--cdx-accent); }
.cdx-status-pill.is-ok { background: var(--cdx-ok-bg); color: var(--cdx-ok); }
.cdx-status-pill.is-warn { background: var(--cdx-warn-bg); color: var(--cdx-warn); }
.cdx-status-pill.is-err { background: var(--cdx-err-bg); color: var(--cdx-err); }
.cdx-status-pill.is-muted { background: var(--cdx-bg); color: var(--cdx-text-muted); border: 1px solid var(--cdx-border); }
.cdx-status-dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; flex-shrink: 0; }
.cdx-status-dot.is-pulse { animation: cdxDockPulse 1.35s ease-in-out infinite; }
@keyframes cdxDockPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
.cdx-chip { padding: 1px 6px; border-radius: 5px; font-size: 11px; color: var(--cdx-text-muted); background: var(--cdx-bg); border: 1px solid var(--cdx-border); max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cdx-timer { font-size: 11px; color: var(--cdx-text-muted); min-width: 34px; text-align: right; }
.cdx-seg { display: inline-flex; padding: 2px; background: var(--cdx-bg); border: 1px solid var(--cdx-border); border-radius: 6px; }
.cdx-seg-btn { border: 0; background: transparent; color: var(--cdx-text-muted); font-size: 11px; padding: 1px 7px; border-radius: 4px; cursor: pointer; }
.cdx-seg-btn.is-active { background: var(--cdx-accent-bg); color: var(--cdx-accent); font-weight: 600; }
.cdx-subbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 11px; font-size: 11px; color: var(--cdx-text-dim); border-bottom: 1px solid var(--cdx-border); background: var(--cdx-surface); }
.cdx-subbar-path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.cdx-subbar-stats { white-space: nowrap; }

.cdx-approval-card { margin: 8px 11px 0; padding: 9px 11px; border-radius: 8px; background: var(--cdx-warn-bg); border: 1px solid var(--cdx-warn); }
.cdx-approval-head { display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 12px; color: var(--cdx-warn); }
.cdx-approval-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--cdx-warn); }
.cdx-approval-cmd { margin: 5px 0; padding: 6px 8px; border-radius: 6px; background: var(--cdx-terminal); color: #e2e8f0; font-family: var(--cdx-font-mono); font-size: 11.5px; overflow-x: auto; white-space: pre-wrap; word-break: break-all; }
.cdx-approval-reason, .cdx-approval-detail { margin: 4px 0 7px; font-size: 12px; color: var(--cdx-text); }
.cdx-approval-actions { display: flex; flex-wrap: wrap; gap: 6px; }

.cdx-plan-strip { display: flex; flex-direction: column; gap: 3px; padding: 6px 11px; background: var(--cdx-surface-2); border-bottom: 1px solid var(--cdx-border); font-size: 12px; }
.cdx-plan-step { display: flex; align-items: baseline; gap: 6px; }
.cdx-plan-step.is-done { color: var(--cdx-text-dim); text-decoration: line-through; }
.cdx-plan-step.is-now { color: var(--cdx-accent); font-weight: 600; }
.cdx-plan-step.is-todo { color: var(--cdx-text-muted); }

.cdx-stream-scroll { overflow-y: auto; padding: 9px 11px; display: flex; flex-direction: column; gap: 7px; min-height: 96px; max-height: 290px; }
.dock-wrap.is-tall .cdx-stream-scroll { max-height: 480px; }
.cdx-prompt-echo { display: flex; align-items: baseline; gap: 7px; padding: 5px 8px; border-radius: 7px; background: var(--cdx-surface-2); font-size: 12px; color: var(--cdx-text-muted); }
.cdx-prompt-text { white-space: pre-wrap; word-break: break-word; }

.cdx-item { border-radius: 8px; border: 1px solid var(--cdx-border); background: var(--cdx-bg); overflow: hidden; }
.cdx-item-reasoning { border-left: 2px solid var(--cdx-border-strong); }
.cdx-item-message { border-color: var(--cdx-accent-border); padding: 8px 10px; }
.cdx-item-steer { display: flex; align-items: baseline; gap: 7px; padding: 6px 9px; background: var(--cdx-accent-bg); border-color: var(--cdx-accent-border); }
.cdx-item-error { padding: 7px 10px; background: var(--cdx-err-bg); border-color: var(--cdx-err); }
.cdx-item-tool { display: flex; align-items: center; gap: 7px; padding: 5px 9px; font-size: 12px; color: var(--cdx-text-muted); }
.cdx-item-summary { display: flex; align-items: center; gap: 6px; padding: 6px 9px; cursor: pointer; list-style: none; user-select: none; }
.cdx-item-summary::-webkit-details-marker { display: none; }
.cdx-tag { display: inline-flex; align-items: center; padding: 1px 6px; border-radius: 4px; font-size: 10.5px; font-weight: 600; flex-shrink: 0; }
.cdx-tag-muted { background: var(--cdx-surface-2); color: var(--cdx-text-muted); }
.cdx-tag-cmd { background: #1e293b; color: #38bdf8; font-family: var(--cdx-font-mono); }
.cdx-tag-file { background: var(--cdx-ok-bg); color: var(--cdx-ok); }
.cdx-tag-accent { background: var(--cdx-accent-bg); color: var(--cdx-accent); }
.cdx-tag-err { background: var(--cdx-err-bg); color: var(--cdx-err); }
.cdx-summary-text, .cdx-cmd-title { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.cdx-cmd-title { font-family: var(--cdx-font-mono); color: var(--cdx-text); }
.cdx-badge { padding: 1px 6px; border-radius: 999px; font-size: 10.5px; font-weight: 600; font-family: var(--cdx-font-mono); flex-shrink: 0; }
.cdx-badge.is-live { background: var(--cdx-accent-bg); color: var(--cdx-accent); }
.cdx-badge.is-ok { background: var(--cdx-ok-bg); color: var(--cdx-ok); }
.cdx-badge.is-warn { background: var(--cdx-warn-bg); color: var(--cdx-warn); }
.cdx-badge.is-err { background: var(--cdx-err-bg); color: var(--cdx-err); }
.cdx-reasoning-body { padding: 5px 9px 8px; font-size: 12px; color: var(--cdx-text-muted); white-space: pre-wrap; word-break: break-word; border-top: 1px solid var(--cdx-border); }
.cdx-terminal-out { margin: 0; padding: 7px 9px; background: var(--cdx-terminal); color: #dce4f2; font-family: var(--cdx-font-mono); font-size: 11.5px; line-height: 1.45; max-height: 200px; overflow: auto; white-space: pre-wrap; word-break: break-all; border-top: 1px solid var(--cdx-border); }
.cdx-empty-stream { padding: 7px 9px; font-size: 12px; color: var(--cdx-text-dim); }
.cdx-file-list { display: flex; flex-direction: column; gap: 5px; padding: 6px 9px 8px; border-top: 1px solid var(--cdx-border); }
.cdx-file-head { display: flex; align-items: center; gap: 6px; }
.cdx-file-badge { font-size: 10px; font-weight: 700; padding: 1px 5px; border-radius: 4px; }
.cdx-file-badge.is-add { background: var(--cdx-diff-add-bg); color: var(--cdx-diff-add-text); }
.cdx-file-badge.is-del { background: var(--cdx-diff-del-bg); color: var(--cdx-diff-del-text); }
.cdx-file-badge.is-mod { background: var(--cdx-accent-bg); color: var(--cdx-accent); }
.cdx-file-link { border: 0; background: transparent; color: var(--cdx-accent); font-family: var(--cdx-font-mono); font-size: 12px; padding: 0; cursor: pointer; text-align: left; word-break: break-all; }
.cdx-file-link:hover { text-decoration: underline; }
.cdx-diff-drawer { margin-top: 4px; }
.cdx-diff-drawer summary { font-size: 11px; color: var(--cdx-text-muted); cursor: pointer; }
.cdx-diff-body { margin-top: 4px; border-radius: 6px; overflow: auto; max-height: 180px; background: var(--cdx-surface-2); font-family: var(--cdx-font-mono); font-size: 11px; line-height: 1.45; padding: 4px 0; }
.cdx-diff-line { padding: 0 8px; white-space: pre; }
.cdx-diff-line.is-add { background: var(--cdx-diff-add-bg); color: var(--cdx-diff-add-text); }
.cdx-diff-line.is-del { background: var(--cdx-diff-del-bg); color: var(--cdx-diff-del-text); }
.cdx-diff-line.is-hunk { color: var(--cdx-text-dim); }
.cdx-msg-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 5px; }
.cdx-streaming-pill { font-size: 11px; color: var(--cdx-accent); }
.cdx-md-body { font-size: 12.5px; color: var(--cdx-text); }
.cdx-md-p { margin: 0 0 5px; white-space: pre-wrap; word-break: break-word; }
.cdx-md-p:last-child { margin-bottom: 0; }
.cdx-md-gap { height: 4px; }
.cdx-md-heading { font-weight: 600; margin: 5px 0 3px; }
.cdx-md-list { margin: 3px 0 5px; padding-left: 18px; }
.cdx-inline-code { padding: 1px 4px; border-radius: 4px; background: var(--cdx-surface-2); font-family: var(--cdx-font-mono); font-size: 11.5px; }
.cdx-code-block { margin: 5px 0; padding: 7px 9px; border-radius: 6px; background: var(--cdx-terminal); color: #e2e8f0; font-family: var(--cdx-font-mono); font-size: 11.5px; overflow-x: auto; }
.cdx-code-lang { display: block; font-size: 10px; color: #94a3b8; margin-bottom: 3px; }
.cdx-error-text { margin-top: 3px; font-size: 12px; color: var(--cdx-err); white-space: pre-wrap; word-break: break-word; }

.cdx-footer { padding: 7px 11px; background: var(--cdx-surface-2); border-top: 1px solid var(--cdx-border); }
.cdx-steer-form { display: flex; align-items: center; gap: 6px; }
.cdx-steer-input { flex: 1 1 auto; min-width: 0; height: 28px; padding: 0 9px; border-radius: 6px; border: 1px solid var(--cdx-border-strong); background: var(--cdx-bg); color: var(--cdx-text); font-size: 12px; }
.cdx-steer-input:focus-visible { outline: 2px solid var(--cdx-accent); outline-offset: 1px; }
.cdx-btn { display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; border: 1px solid transparent; font-weight: 600; cursor: pointer; white-space: nowrap; padding: 4px 10px; font-size: 11.5px; }
.cdx-btn-xs { padding: 3px 9px; font-size: 11px; height: 26px; }
.cdx-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.cdx-btn-primary { background: var(--cdx-accent); color: ${isDark ? '#04201d' : '#ffffff'}; }
.cdx-btn-soft { background: var(--cdx-bg); color: var(--cdx-text); border-color: var(--cdx-border-strong); }
.cdx-btn-danger { background: var(--cdx-err-bg); color: var(--cdx-err); border-color: var(--cdx-err); }
.cdx-feedback { margin-top: 4px; font-size: 11px; color: var(--cdx-text-muted); }

.dock-jump-bottom {
  position: absolute;
  right: 14px;
  bottom: 48px;
  border: 1px solid var(--cdx-accent-border);
  background: var(--cdx-surface);
  color: var(--cdx-accent);
  border-radius: 999px;
  padding: 2px 9px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: ${shadow};
}

@media (prefers-reduced-motion: reduce) {
  .cdx-status-dot.is-pulse { animation: none; }
}
`;
}

export class CodexLiveDockController {
  private opts: CodexLiveDockOptions;
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private styleEl: HTMLStyleElement | null = null;
  private containerEl: HTMLDivElement | null = null;

  private run: CodexRunSnapshot | null = null;
  private dismissedRunId = '';
  private minimized = false;
  private tall = false;
  private detailMode: CodexDetailMode = 'detailed';
  private steerDraft = '';
  private feedback = '';
  private isComposing = false;
  private autoFollow = true;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private resizeHandler: (() => void) | null = null;
  private composerObserver: ResizeObserver | null = null;
  private observedComposerEl: HTMLElement | null = null;
  private disposed = false;

  constructor(opts: CodexLiveDockOptions) {
    this.opts = { ...opts };
    this.resizeHandler = () => this.reposition();
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.resizeHandler, { passive: true });
    }
    this.tickTimer = setInterval(() => {
      if (this.disposed || !this.run || !isRunActive(this.run.status) || !this.shadow) return;
      const el = this.shadow.querySelector<HTMLElement>('.cdx-timer');
      if (el) el.textContent = formatCodexElapsed(this.run.startedAtMs, this.run.completedAtMs);
    }, 1000);
    (this.tickTimer as unknown as { unref?: () => void })?.unref?.();
  }

  public refreshLocale(): void {
    if (!this.disposed && this.run && this.containerEl) {
      this.render();
    }
  }

  private resolveDark(): boolean {
    return typeof this.opts.isDark === 'function' ? this.opts.isDark() : Boolean(this.opts.isDark);
  }

  public updateOptions(patch: Partial<CodexLiveDockOptions>): void {
    this.opts = { ...this.opts, ...patch };
    if (!this.opts.enabled) {
      this.unmount();
      return;
    }
    if (this.styleEl) {
      this.styleEl.textContent = buildDockShadowCss(this.resolveDark(), this.opts.themeMode, this.opts.accentPreset);
    }
    if (this.run) this.render();
  }

  public updateRun(nextRun: CodexRunSnapshot | null, isInitialHydrate = false): void {
    if (this.disposed || !this.opts.enabled) return;
    if (!nextRun) {
      this.run = null;
      this.unmount();
      return;
    }

    const active = isRunActive(nextRun.status);
    // 刚打开页面回放旧数据时，超过 10 分钟前结束的历史任务不主动弹出打扰
    if (isInitialHydrate && !active) {
      const doneAt = nextRun.completedAtMs ?? nextRun.updatedAtMs ?? nextRun.startedAtMs;
      if (Date.now() - doneAt > RECENT_DONE_WINDOW_MS) {
        return;
      }
    }

    const isNewRun = this.run?.runId !== nextRun.runId;
    if (isNewRun) {
      // 新任务到来时自动唤醒面板（即使旧任务被用户手动关过）
      if (nextRun.runId !== this.dismissedRunId) {
        this.minimized = false;
        this.autoFollow = true;
        this.feedback = '';
      }
    } else if (nextRun.status === 'waiting_approval' && this.run?.status !== 'waiting_approval') {
      // 触发审批时自动从最小化展开，防止漏批
      this.minimized = false;
      this.dismissedRunId = '';
    }

    this.run = nextRun;
    if (this.dismissedRunId === nextRun.runId) {
      this.unmount();
      return;
    }
    this.ensureMounted();
    this.render();
  }

  private ensureMounted(): void {
    if (this.host && this.host.isConnected) return;
    if (typeof document === 'undefined' || !document.body) return;
    const existing = document.getElementById(CODEX_LIVE_DOCK_HOST_ID);
    if (existing) existing.remove();

    const host = document.createElement('div');
    host.id = CODEX_LIVE_DOCK_HOST_ID;
    host.setAttribute('data-agy-prism-codex-dock', '1');
    host.style.cssText = 'position:fixed;z-index:2147482600;pointer-events:auto;';
    const shadow = host.attachShadow({ mode: 'open' });
    const styleEl = document.createElement('style');
    styleEl.textContent = buildDockShadowCss(this.resolveDark(), this.opts.themeMode, this.opts.accentPreset);
    const containerEl = document.createElement('div');
    shadow.append(styleEl, containerEl);
    document.body.appendChild(host);

    this.host = host;
    this.shadow = shadow;
    this.styleEl = styleEl;
    this.containerEl = containerEl;
    this.reposition();
  }

  private unmount(): void {
    if (this.composerObserver) {
      this.composerObserver.disconnect();
      this.composerObserver = null;
      this.observedComposerEl = null;
    }
    if (this.host) {
      this.host.remove();
      this.host = null;
      this.shadow = null;
      this.styleEl = null;
      this.containerEl = null;
    }
  }

  private reposition(): void {
    if (!this.host || typeof window === 'undefined') return;
    const vw = window.innerWidth || 1200;
    const vh = window.innerHeight || 800;
    const found = findMainComposerRect();

    if (found) {
      const { el, rect } = found;
      if (typeof ResizeObserver !== 'undefined' && this.observedComposerEl !== el) {
        this.composerObserver?.disconnect();
        this.composerObserver = new ResizeObserver(() => this.reposition());
        this.composerObserver.observe(el);
        this.observedComposerEl = el;
      }
      const width = this.minimized
        ? Math.min(460, Math.max(260, Math.round(rect.width)))
        : Math.min(820, Math.max(320, Math.round(rect.width)));
      const centerOffset = this.minimized ? Math.max(0, Math.round((rect.width - width) / 2)) : 0;
      const left = Math.max(12, Math.min(vw - width - 12, Math.round(rect.left + centerOffset)));
      const bottom = Math.max(16, Math.min(vh - 160, Math.round(vh - rect.top + 10)));
      this.host.style.left = `${left}px`;
      this.host.style.right = 'auto';
      this.host.style.bottom = `${bottom}px`;
      this.host.style.width = this.minimized ? 'auto' : `${width}px`;
      this.host.style.maxWidth = `${Math.max(280, vw - 24)}px`;
    } else {
      const width = this.minimized ? 'auto' : `${Math.min(720, Math.max(320, vw - 40))}px`;
      this.host.style.left = 'auto';
      this.host.style.right = '20px';
      this.host.style.bottom = '84px';
      this.host.style.width = width;
      this.host.style.maxWidth = `${Math.max(280, vw - 32)}px`;
    }
  }

  private render(): void {
    if (this.disposed || this.isComposing || !this.containerEl || !this.run) return;
    const run = this.run;
    const isEn = isCdpEnglish();
    const active = isRunActive(run.status);

    const prevScroll = this.shadow?.getElementById('cdx-stream-scroll');
    const savedScrollTop = prevScroll ? prevScroll.scrollTop : 0;
    const activeEl = this.shadow?.activeElement;
    const wasEditingSteer = activeEl instanceof HTMLInputElement && activeEl.classList.contains('cdx-steer-input');
    const selStart = wasEditingSteer ? activeEl.selectionStart : null;
    const selEnd = wasEditingSteer ? activeEl.selectionEnd : null;

    if (this.minimized) {
      this.containerEl.innerHTML = `
        <div class="dock-pill">
          <span class="cdx-status-dot${active ? ' is-pulse' : ''}" style="color:${active ? 'var(--cdx-accent)' : run.status === 'failed' ? 'var(--cdx-err)' : 'var(--cdx-ok)'}"></span>
          <span class="dock-brand">Codex</span>
          <span class="dock-pill-title" title="${escapeHtml(run.title)}">${escapeHtml(run.title)}</span>
          <span class="cdx-timer cdx-mono cdx-tabular">${formatCodexElapsed(run.startedAtMs, run.completedAtMs)}</span>
          <button type="button" class="dock-chrome-btn" data-dock-expand="1">${cdpT('展开输出', 'Expand')}</button>
          ${active ? `<button type="button" class="cdx-btn cdx-btn-danger cdx-btn-xs" data-dock-stop="1">${cdpT('中止', 'Stop')}</button>` : ''}
          <button type="button" class="dock-chrome-btn" data-dock-close="1" title="${cdpT('关闭', 'Close')}">×</button>
        </div>`;
      this.reposition();
      this.containerEl.querySelector<HTMLButtonElement>('[data-dock-expand]')?.addEventListener('click', () => {
        this.minimized = false;
        this.render();
      });
      this.containerEl.querySelector<HTMLButtonElement>('[data-dock-stop]')?.addEventListener('click', () => {
        this.opts.onAction({ action: 'interrupt', runId: run.runId });
      });
      this.containerEl.querySelector<HTMLButtonElement>('[data-dock-close]')?.addEventListener('click', () => {
        this.dismissedRunId = run.runId;
        this.unmount();
      });
      return;
    }

    const detailHtml = renderCodexRunDetail({
      run,
      detailMode: this.detailMode,
      actionBusy: false,
      actionFeedback: this.feedback,
      steerDraft: this.steerDraft,
      isEn,
      compactHeader: true
    });

    this.containerEl.innerHTML = `
      <div class="dock-wrap${this.tall ? ' is-tall' : ''}">
        <div class="dock-chrome">
          <div class="dock-chrome-left">
            <span class="dock-brand">◆ ${cdpT('Codex 任务页实时输出', 'Codex Live Output')}</span>
            <span class="cdx-mono">${escapeHtml(run.runId)}</span>
          </div>
          <div class="dock-chrome-right">
            <button type="button" class="dock-chrome-btn" data-dock-tall="1">${this.tall ? cdpT('标准高度', 'Compact') : cdpT('拉高视窗', 'Taller')}</button>
            <button type="button" class="dock-chrome-btn" data-dock-min="1">${cdpT('收起', 'Minimize')}</button>
            <button type="button" class="dock-chrome-btn" data-dock-close="1" title="${cdpT('关闭', 'Close')}">×</button>
          </div>
        </div>
        ${detailHtml}
        <button type="button" class="dock-jump-bottom" data-dock-bottom="1" style="display:${this.autoFollow ? 'none' : 'inline-flex'}">↓ ${cdpT('回到底部', 'Latest')}</button>
      </div>`;

    this.reposition();

    const scrollBox = this.shadow?.getElementById('cdx-stream-scroll');
    const jumpBtn = this.shadow?.querySelector<HTMLButtonElement>('[data-dock-bottom]');
    if (scrollBox) {
      scrollBox.scrollTop = this.autoFollow ? scrollBox.scrollHeight : savedScrollTop;
      scrollBox.addEventListener('scroll', () => {
        const atBottom = scrollBox.scrollHeight - scrollBox.scrollTop - scrollBox.clientHeight <= 32;
        if (this.autoFollow !== atBottom) {
          this.autoFollow = atBottom;
          if (jumpBtn) jumpBtn.style.display = atBottom ? 'none' : 'inline-flex';
        }
      });
    }

    this.containerEl.querySelector<HTMLButtonElement>('[data-dock-tall]')?.addEventListener('click', () => {
      this.tall = !this.tall;
      this.render();
    });
    this.containerEl.querySelector<HTMLButtonElement>('[data-dock-min]')?.addEventListener('click', () => {
      this.minimized = true;
      this.render();
    });
    this.containerEl.querySelector<HTMLButtonElement>('[data-dock-close]')?.addEventListener('click', () => {
      this.dismissedRunId = run.runId;
      this.unmount();
    });
    this.containerEl.querySelector<HTMLButtonElement>('[data-dock-bottom]')?.addEventListener('click', () => {
      this.autoFollow = true;
      if (scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
      this.render();
    });

    for (const btn of this.containerEl.querySelectorAll<HTMLButtonElement>('[data-detail-mode]')) {
      btn.addEventListener('click', () => {
        this.detailMode = btn.dataset.detailMode === 'concise' ? 'concise' : 'detailed';
        this.render();
      });
    }

    this.containerEl.querySelector<HTMLButtonElement>('.cdx-stop-btn')?.addEventListener('click', () => {
      this.feedback = cdpT('已发送中止指令…', 'Stop signal sent…');
      this.opts.onAction({ action: 'interrupt', runId: run.runId });
      this.render();
    });

    for (const btn of this.containerEl.querySelectorAll<HTMLButtonElement>('.cdx-approve-btn')) {
      btn.addEventListener('click', () => {
        const approvalId = btn.dataset.approvalId;
        const questionId = btn.dataset.questionId;
        const answer = btn.dataset.answer;
        this.feedback = cdpT('审批决策已发送…', 'Decision submitted…');
        if (questionId && answer) {
          this.opts.onAction({ action: 'approve', runId: run.runId, approvalId, decision: 'accept', answers: { [questionId]: [answer] } });
        } else {
          const decision = (btn.dataset.decision || 'accept') as 'accept' | 'acceptForSession' | 'decline' | 'cancel';
          this.opts.onAction({ action: 'approve', runId: run.runId, approvalId, decision });
        }
        this.render();
      });
    }

    for (const btn of this.containerEl.querySelectorAll<HTMLButtonElement>('[data-open-file]')) {
      btn.addEventListener('click', () => {
        const target = btn.dataset.openFile;
        if (target) this.opts.onOpenFile?.(target);
      });
    }

    const form = this.containerEl.querySelector<HTMLFormElement>('.cdx-steer-form');
    const input = this.containerEl.querySelector<HTMLInputElement>('.cdx-steer-input');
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
      this.feedback = active ? cdpT('已向 Codex 注入中途纠偏…', 'Steering sent to Codex…') : cdpT('已沿同一上下文发起追问…', 'Follow-up sent…');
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
    if (this.resizeHandler && typeof window !== 'undefined') {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    this.unmount();
  }
}
