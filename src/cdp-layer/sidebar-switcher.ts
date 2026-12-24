import type { PrismAccentPreset, PrismMotionLevel, PrismThemeMode, ProjectFolderNode, QuickSwitcherShortcut, QuoteChipItem, RadarSessionState, SessionTaxonomyStore, WorkspaceTreeEntry, WorkspaceTreeResult } from '../shared/types.js';
import { UUID_PROJECT_KEY_RE, isPathLikeProjectKey, normalizeUuidProjectKey, normalizeWorkspacePathKey } from '../shared/path-key.js';
import { cdpT, getCdpLocale, isCdpEnglish } from '../i18n/cdp-i18n.js';
import { HOST_SELECTORS, extractHostSidebarProjects, queryHostSelector, type ExtractedHostSidebarProjects } from './host-selectors.js';
export { extractHostSidebarProjects, type ExtractedHostSidebarProjects };
import {
  buildNativeSidebarRowCss,
  resolveLayer2SurfacePalette,
  resolveNativeSidebarPalette,
  type Layer2SurfacePalette
} from './prism-fx.js';
import { escapeHtml, estimatePreviewTokens, resolveSpaceTheme, QUICK_PREVIEW_HOST_ID } from './quick-preview.js';
import type { QuickLookOpenRequest, QuickLookThemeOverride } from './quick-preview.js';

export const QUICK_SWITCHER_HOST_ID = 'agy-prism-l2-quick-switcher';
export const FOLDER_PROMPT_HOST_ID = 'agy-prism-l2-folder-prompt';
export const EDGE_DOCK_HOST_ID = 'agy-prism-l2-edge-dock';
export const DROPZONE_HOST_ID = 'agy-prism-l2-drag-dropzone';
export const SIDEBAR_BADGE_ATTR = 'data-agy-prism-sidebar-badge';
export const SIDEBAR_ACTIVE_ATTR = 'data-agy-prism-sidebar-active';
export const SIDEBAR_MANAGED_ATTR = 'data-agy-prism-sidebar-managed';
export const SIDEBAR_STATE_ATTR = 'data-agy-prism-sidebar-state';
export const SIDEBAR_COMPACT_ATTR = 'data-agy-prism-sidebar-compact';
export const NATIVE_TIME_ATTR = 'data-agy-prism-native-time';
export const NATIVE_TIME_HIDDEN_ATTR = 'data-agy-prism-native-time-hidden';
export const NATIVE_UNREAD_HIDDEN_ATTR = 'data-agy-prism-native-unread-hidden';
export const SIDEBAR_LOCATE_PULSE_ATTR = 'data-agy-prism-locate-pulse';
export const SIDEBAR_TREE_HOST_ID = 'agy-prism-l2-sidebar-tree';
export const NATIVE_ROW_TOOLTIP_HOST_ID = 'agy-prism-l2-native-row-tip';
const NATIVE_ROW_TOOLTIP_SR_ID = 'agy-prism-l2-native-row-tip-sr';
const NATIVE_ROW_TIP_DELAY_MS = 480;
export const SIDEBAR_TREE_BASE_Z_INDEX = 25;
export const SIDEBAR_TREE_MAX_Z_INDEX = 45;
export const SIDEBAR_TREE_STICKY_HEADER_MAX_Z_INDEX = 95;
export const SIDEBAR_VIEW_MODE_STORAGE_KEY = 'agy_prism_l2_sidebar_view_mode_v1';
export const SIDEBAR_PREFS_STORAGE_KEY = 'agy_prism_l2_sidebar_prefs_v1';
export const SIDEBAR_FOLD_STATE_STORAGE_KEY = 'agy_prism_l2_sidebar_fold_state_v1';
export const SIDEBAR_RECENT_EMOJIS_STORAGE_KEY = 'agy_prism_l2_recent_emojis_v1';
const MAX_RECENT_EMOJIS = 8;
export const DEFAULT_FOLDER_PAGE_SIZE = 10;
export const DEFAULT_FLAT_LIST_PAGE_SIZE = 50;

/** 侧栏面板内部布局视图：按分区树展示或按日平铺列表展示。@author wangrong */
export type SidebarTreeLayoutMode = 'tree' | 'list';

/** 侧栏分区树会话排序模式。@author wangrong */
export type SidebarTreeSortMode = 'default' | 'recent' | 'title';

/** 侧栏分区树行距密度档位。@author wangrong */
export type SidebarTreeDensity = '' | 'tight' | 'spacious';
const SIDEBAR_CONTAINER_SELECTOR = 'aside, [data-testid="sidebar"], [role="navigation"]';
const SIDEBAR_SECTION_HEADER_SELECTOR = '[data-testid="section-header"], [data-section-id="main-section-header"]';
const REMOTE_SIDEBAR_SECTION_RE =
  /(?:remote|computer|device|machine|paired|远程(?:电脑|设备|主机)|远端(?:电脑|装置|主机)|遠端(?:電腦|裝置)|已配对|已配對)/i;

function isRemoteControlSidebarHeader(header: HTMLElement): boolean {
  const secId = (header.getAttribute?.('data-section-id') || '').trim();
  const testId = (header.getAttribute?.('data-testid') || '').trim();
  if ((secId && REMOTE_SIDEBAR_SECTION_RE.test(secId)) || (testId && REMOTE_SIDEBAR_SECTION_RE.test(testId))) {
    return true;
  }
  const titleNode = header.querySelector?.('h2, [data-testid="section-header-title"]');
  const titleText = ((titleNode?.textContent ?? header.textContent) || '').trim().slice(0, 64);
  return Boolean(titleText && /^(?:remote\s+(?:control|computers?|devices?|machines?)|paired\s+(?:computers?|devices?|machines?)|远程(?:控制|电脑|设备|主机)|远端(?:控制|电脑|装置)|遠端(?:控制|電腦|裝置)|已配对(?:电脑|设备)|已配對(?:電腦|裝置))$/i.test(titleText));
}
const SIDEBAR_NATIVE_HEADER_ACTIONS_SELECTOR = [
  '[data-testid="customize-sidebar-button"]',
  '[data-testid="sidebar-add-project-button"]',
  '[data-testid="section-hover-reveal"]',
  'button[aria-haspopup="menu"]',
  'button[aria-haspopup="dialog"]'
].join(', ');
const NATIVE_SIDEBAR_CUSTOMIZE_SELECTION_SELECTOR = [
  '[data-testid^="customize-group-by-option-"]',
  '[data-testid^="filter-sort-by-"]',
  '[data-testid="customize-inbox-mode"]',
  '[data-testid="customize-archived-only"]',
  '[data-testid="customize-fold-working"]',
  '[data-testid^="group-by-option-"]',
  '[data-testid^="sort-option-"]',
  '[data-testid^="folder-sort-option-"]',
  '[data-testid^="group-header-sort-"]'
].join(', ');

/** 侧栏顶部原生操作区避让与工具栏响应式压缩几何参数。@author wangrong */
export interface SidebarHeaderClearance {
  toolbarHeight: number;
  padLeft: number;
  padRight: number;
  compactTier: 'full' | 'short' | 'icon' | 'tight';
}

/**
 * 动态探测侧栏顶部宿主 section-header 的左右占用区间，确保插件「原生列表 / 分区」页签与定位按钮
 * 永不遮挡宿主左侧分组标题与右侧原生操作按钮（含新建项目与自定义侧边栏分组/排序按钮）。
 * 中段空间不足时按 full（原生列表）→ short（列表）→ icon → tight 逐级收缩。
 * @author wangrong
 */
export function resolveSidebarHeaderClearance(
  anchor: HTMLElement | null | undefined,
  anchorRect?: { left: number; right: number; top: number; width: number; height: number } | null
): SidebarHeaderClearance {
  const rect = anchorRect ?? anchor?.getBoundingClientRect?.();
  if (!rect || !Number.isFinite(rect.width) || rect.width <= 0) {
    return { toolbarHeight: 29, padLeft: 64, padRight: 52, compactTier: 'full' };
  }
  let toolbarHeight = 29;
  const baseLeft = rect.width <= 355 ? 55 : 64;
  let desiredLeft = baseLeft;
  let padRight = rect.width <= 355 ? 46 : 52;

  // 定位当前位于侧栏顶部的宿主 section-header（兼容 Projects / Conversations / Pinned / 自定义分组 / Status，跳过远程控制配对电脑块）
  const headers = typeof anchor?.querySelectorAll === 'function'
    ? [...anchor.querySelectorAll<HTMLElement>(SIDEBAR_SECTION_HEADER_SELECTOR)]
    : [];
  let topHeader: HTMLElement | null = null;
  let bestDelta = Number.POSITIVE_INFINITY;
  for (const header of headers) {
    if (isRemoteControlSidebarHeader(header)) continue;
    const hr = header.getBoundingClientRect?.();
    if (!hr || hr.width <= 0 || hr.height <= 0) continue;
    const delta = Math.abs(hr.top - rect.top);
    if (hr.top >= rect.top - 10 && hr.top <= rect.top + 24 && delta < bestDelta) {
      bestDelta = delta;
      topHeader = header;
    }
  }

  if (topHeader) {
    const hr = topHeader.getBoundingClientRect?.();
    if (hr && hr.height >= 20 && hr.height <= 40) {
      toolbarHeight = Math.max(29, Math.min(40, Math.round(hr.height)));
    }
    const titleEl = typeof topHeader.querySelector === 'function'
      ? (topHeader.querySelector<HTMLElement>('h2')?.querySelector<HTMLElement>('button')
        ?? topHeader.querySelector<HTMLElement>('h2, [data-testid="section-header-title"]')
        ?? null)
      : null;
    const tr = titleEl?.getBoundingClientRect?.();
    if (tr && tr.width > 0 && tr.right > rect.left) {
      desiredLeft = Math.max(baseLeft, Math.ceil(tr.right - rect.left) + 8);
    }
    const actionEls = typeof topHeader.querySelectorAll === 'function'
      ? [...topHeader.querySelectorAll<HTMLElement>(SIDEBAR_NATIVE_HEADER_ACTIONS_SELECTOR)]
      : [];
    let minActionLeft = Number.POSITIVE_INFINITY;
    const midX = rect.left + rect.width * 0.42;
    for (const act of actionEls) {
      const ar = act.getBoundingClientRect?.();
      if (!ar || ar.width <= 0 || ar.height <= 0) continue;
      if (ar.left >= midX && ar.left < minActionLeft) {
        minActionLeft = ar.left;
      }
    }
    if (Number.isFinite(minActionLeft)) {
      padRight = Math.max(38, Math.ceil(rect.right - minActionLeft) + 4);
    }
  }

  // 根据剩余中段安全通道自适应压缩页签（原生列表 → 列表 → 仅图标 → 紧凑图标），永远优先保全右侧原生按钮。
  const fullGroupWidth = isCdpEnglish() ? 204 : 176;
  const shortGroupWidth = 136;
  const iconGroupWidth = 82;
  const tightGroupWidth = 68;
  const availableMid = rect.width - desiredLeft - padRight;
  if (availableMid >= fullGroupWidth) {
    return { toolbarHeight, padLeft: desiredLeft, padRight, compactTier: 'full' };
  }
  if (availableMid >= shortGroupWidth) {
    return { toolbarHeight, padLeft: desiredLeft, padRight, compactTier: 'short' };
  }
  if (availableMid >= iconGroupWidth) {
    return { toolbarHeight, padLeft: desiredLeft, padRight, compactTier: 'icon' };
  }
  if (availableMid >= tightGroupWidth) {
    return { toolbarHeight, padLeft: desiredLeft, padRight, compactTier: 'tight' };
  }
  const clampedTightLeft = Math.max(8, Math.floor(rect.width - padRight - tightGroupWidth));
  return { toolbarHeight, padLeft: Math.min(desiredLeft, clampedTightLeft), padRight, compactTier: 'tight' };
}

/**
 * 判断点击目标是否为新版 Antigravity 原生侧栏分组/排序/归档/收件箱切换项（严格排除子菜单触发器与禁用项）。
 * @author wangrong
 */
export function isNativeSidebarCustomizeSelection(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as Element;
  if (typeof el.closest !== 'function') return false;
  // 排除插件自有 Shadow 宿主内部点击
  if (el.closest('[id^="agy-prism-"]')) return false;
  const roleItem = el.closest<HTMLElement>('[role="menuitemradio"], [role="menuitemcheckbox"]');
  const matched =
    el.closest<HTMLElement>(NATIVE_SIDEBAR_CUSTOMIZE_SELECTION_SELECTOR)
    ?? (roleItem && roleItem.closest('[data-testid="customize-sidebar-menu"]') ? roleItem : null);
  if (!matched) return false;
  if (matched.getAttribute('aria-disabled') === 'true' || matched.hasAttribute('data-disabled')) return false;
  if (matched.getAttribute('aria-haspopup') === 'menu') return false;
  const tid = matched.getAttribute('data-testid') || '';
  if (tid === 'filter-sort-by' || tid === 'customize-group-by' || tid === 'customize-advanced-trigger') return false;
  return true;
}

const FORBIDDEN_PROJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * 动态探测侧栏分区树浮层的安全 z-index：
 * 始终高于侧栏内部的粘性/抬层标题栏（含新版多分组累加粘性顶栏），
 * 同时严格低于宿主全局设置弹窗与 Portal（常见 z-50 及 z-[6000] 菜单）。
 * @author wangrong
 */
export function resolveSidebarTreeZIndex(
  anchor: HTMLElement | null | undefined,
  container?: HTMLElement | null | undefined
): number {
  let maxLocalZ = 0;
  let maxStickyHeaderZ = 0;
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return SIDEBAR_TREE_BASE_Z_INDEX;
  }
  const anchorRect = anchor?.getBoundingClientRect?.();
  const anchorTop = anchorRect?.top ?? 0;
  const hasAnchorGeom = Boolean(anchorRect && anchorRect.height > 0);
  const visited = new Set<Element>();
  const queue: Array<{ el: HTMLElement; depth: number }> = [];
  const enqueueChildren = (parent: HTMLElement | null | undefined, depth: number) => {
    if (!parent || depth > 3) return;
    const kids = parent.children;
    if (!kids) return;
    const limit = Math.min(kids.length, 24);
    for (let i = 0; i < limit; i += 1) {
      const child = kids[i] as HTMLElement | undefined;
      if (!child || child.id === SIDEBAR_TREE_HOST_ID || visited.has(child)) continue;
      visited.add(child);
      queue.push({ el: child, depth });
    }
  };
  enqueueChildren(anchor, 0);
  if (container && container !== anchor) enqueueChildren(container, 0);

  let inspected = 0;
  while (queue.length > 0 && inspected < 48) {
    const item = queue.shift()!;
    const el = item.el;
    inspected += 1;
    let cs: CSSStyleDeclaration | null = null;
    try {
      cs = window.getComputedStyle(el);
    } catch {
      cs = null;
    }
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden') continue;
    const pos = cs.position;
    if (pos === 'sticky' || pos === 'fixed' || pos === 'absolute' || pos === 'relative') {
      const rawZ = Number.parseInt(cs.zIndex || '', 10);
      if (Number.isFinite(rawZ) && rawZ > 0) {
        const rect = el.getBoundingClientRect?.();
        const nearTop = !hasAnchorGeom || !rect || rect.height <= 0 || Math.abs(rect.top - anchorTop) <= 120;
        const isStickySectionHeader =
          pos === 'sticky'
          && typeof el.querySelector === 'function'
          && Boolean(el.matches?.(SIDEBAR_SECTION_HEADER_SELECTOR) || el.querySelector(SIDEBAR_SECTION_HEADER_SELECTOR));
        if (isStickySectionHeader && nearTop && rawZ < SIDEBAR_TREE_STICKY_HEADER_MAX_Z_INDEX) {
          if (rawZ > maxStickyHeaderZ) maxStickyHeaderZ = rawZ;
        } else if (rawZ < SIDEBAR_TREE_MAX_Z_INDEX && nearTop && rawZ > maxLocalZ) {
          maxLocalZ = rawZ;
        }
      }
    }
    if (item.depth < 3) enqueueChildren(el, item.depth + 1);
  }
  const baseCap = Math.min(SIDEBAR_TREE_MAX_Z_INDEX, Math.max(SIDEBAR_TREE_BASE_Z_INDEX, maxLocalZ + 1));
  if (maxStickyHeaderZ > 0) {
    return Math.min(SIDEBAR_TREE_STICKY_HEADER_MAX_Z_INDEX, Math.max(baseCap, maxStickyHeaderZ + 1));
  }
  return baseCap;
}

/** 原生虚拟列表与独立分区树的显示模式。@author wangrong */
export type SidebarViewMode = 'native' | 'tree';

/** 侧边栏对话行按容器宽度的渐进展示档位：窄仅保留标题与状态，随宽度递增依次显示时间、所属分区与标签。@author wangrong */
export type SidebarWidthTier = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/** 按侧栏有效像素宽度划分渐进展示档位，确保窄侧栏优先保护对话标题。@author wangrong */
export function resolveSidebarWidthTier(widthPx: number): SidebarWidthTier {
  if (!Number.isFinite(widthPx) || widthPx <= 0) return 'xl';
  if (widthPx < 220) return 'xs';
  if (widthPx < 300) return 'sm';
  if (widthPx < 380) return 'md';
  if (widthPx < 430) return 'lg';
  return 'xl';
}

/** 原生会话列表基于容器宽度的对齐与缩进档位（355px 收紧，220px 极窄再收紧）。 */
export type NativeSidebarLayoutTier = 'wide' | 'narrow' | 'xs';

/** 解析原生列表布局档位：>355px 标准间距，<=355px 收紧，<=220px 极窄模式。 */
export function resolveNativeSidebarLayoutTier(widthPx: number): NativeSidebarLayoutTier {
  if (!Number.isFinite(widthPx) || widthPx <= 0) return 'wide';
  if (widthPx <= 220) return 'xs';
  if (widthPx <= 355) return 'narrow';
  return 'wide';
}

/** 查询中的筛选前缀和普通关键词。@author wangrong */
export interface ParsedQuickSwitcherQuery { raw: string; projects: string[]; tags: string[]; folders: string[]; states: string[]; keywords: string[]; times: TimeBucket[] }

/** 对话状态的几何与颜色语义。@author wangrong */
export type SessionStatusKind = 'running' | 'waiting' | 'unread' | 'read' | 'error';

/** 原生微标与影子树共用的状态视觉契约。@author wangrong */
export interface SessionStatusVisual {
  state: RadarSessionState; kind: SessionStatusKind; shortLabel: string;
  label: string; hollow: boolean; pulse: boolean; boldTitle: boolean; dotColor: string;
  pillText: string; pillBg: string; pillBorder: string; haloColor: string;
}

/** 按本地自然日划分的四档会话时间。@author wangrong */
export type TimeBucket = 'recent' | 'today' | 'week' | 'older';

/** 时间微标与目录眉标的统一文案。@author wangrong */
export interface SessionTimeDisplay {
  bucket: TimeBucket; shortLabel: string; groupLabel: string; text: string;
}

/** 会话列表与雷达快照的前端交集。@author wangrong */
export interface SwitcherSessionItem {
  conversationId: string; title: string; projectKey?: string; projectId?: string; projectLabel?: string; workspace?: string; state?: RadarSessionState;
  preview?: string; summary?: string; headline?: string; contextUsagePercent?: number; totalTokens?: number;
  activeSubagentCount?: number; thinkingActive?: boolean;
  updatedAtMs?: number; lastModifiedMs?: number; pinned?: boolean; starred?: boolean; archived?: boolean;
  folderId?: string | null; tags?: readonly string[]; sortOrder?: number;
  forkedFromConversationId?: string; forkStepIndex?: number | null; childForkIds?: readonly string[];
  sessionKind?: 'root' | 'fork' | 'btw' | 'subagent';
  worktreeId?: string | null; worktreeBranch?: string | null; worktreePath?: string | null; mainRepoPath?: string | null;
}

/** 分类覆盖合并后的排序结果，分数越高越靠前。@author wangrong */
export interface RankedSwitcherSession extends SwitcherSessionItem {
  projectKey: string; projectLabel: string; state: RadarSessionState; folderId: string | null; folderPath: string; tags: string[]; updatedAtMs: number; score: number;
}

/** 多级分区树节点，计数包含全部后代。@author wangrong */
export interface ProjectFolderTreeNode extends ProjectFolderNode { children: ProjectFolderTreeNode[]; sessions: RankedSwitcherSession[]; totalSessionCount: number }

/** 分区树及未分组会话，另保留被断开的环节点。@author wangrong */
export interface ProjectFolderTreeResult { roots: ProjectFolderTreeNode[]; ungrouped: RankedSwitcherSession[]; totalSessionCount: number; cycleFolderIds: string[] }

/** 合并历史项目别名后的侧栏项目分组。@author wangrong */
export interface SidebarProjectGroup { projectKey: string; label: string; isActive: boolean; tree: ProjectFolderTreeResult; totalSessionCount: number }

/** 项目行快速状态筛选的原子状态键（五类正交语义，支持任意多选叠加）。@author wangrong */
export type ProjectQuickStatusKey = 'unread_done' | 'running' | 'waiting' | 'issue' | 'idle';

/** 项目行快速状态筛选输入：支持空值、单键、attention 组合预设或多选集合。@author wangrong */
export type ProjectQuickStatusFilter = '' | ProjectQuickStatusKey | 'attention' | ReadonlyArray<ProjectQuickStatusKey> | ReadonlySet<ProjectQuickStatusKey>;

/** 单个项目在当前全局过滤下的各状态实时计数。@author wangrong */
export interface ProjectStatusCounts {
  total: number;
  unread_done: number;
  running: number;
  waiting: number;
  waiting_input: number;
  waiting_approval: number;
  issue: number;
  error: number;
  stalled: number;
  idle: number;
  attention: number;
}

/** 可在无浏览器环境验证的快捷键输入。@author wangrong */
export interface ShortcutKeyEventLike { key: string; code?: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean; shiftKey?: boolean; isComposing?: boolean; keyCode?: number; repeat?: boolean }

/** 仅携带会话标识、分区标识或相对路径的拖拽载荷。@author wangrong */
export interface SidebarDragPayload {
  kind: 'sessions' | 'file' | 'folder'; conversationIds?: readonly string[]; sourceFolderId?: string | null; sourceFolderIds?: readonly (string | null)[];
  folderId?: string; parentId?: string | null; projectKey?: string; projectKeys?: readonly string[];
  rootDir?: string; relPath?: string; allPinned?: boolean;
}

/** 分区行拖拽三区命中语义：上边缘插前、中段设为子分区、下边缘插后。@author wangrong */
export type FolderDropPosition = 'before' | 'inside' | 'after';

/** 拖拽目标的语义，不读取或修改宿主 DOM。@author wangrong */
export interface SidebarDropTarget {
  kind: 'folder' | 'project_root' | 'tag' | 'reorder' | 'dock' | 'input'; folderId?: string | null; parentId?: string | null; projectKey?: string; tagId?: string;
  conversationId?: string; position?: FolderDropPosition; action?: 'quote_summary' | 'pin_or_archive' | 'export_md'; archive?: boolean;
}

/** 交给接线层持久化或插入输入框的动作。@author wangrong */
export interface SidebarDropAction {
  type: 'move_sessions' | 'add_tag' | 'reorder_sessions' | 'reorder_folders' | 'move_folder' | 'quote_summary' | 'pin_or_archive' | 'export_md' | 'add_quote_chip';
  conversationIds: string[]; folderId?: string | null; parentId?: string | null; projectKey?: string; tagId?: string; orderedIds?: string[]; chip?: QuoteChipItem; archive?: boolean;
}

/** 右键菜单调整分区层级时的可选目标项（顶级为 null）。@author wangrong */
export interface FolderMoveTargetOption {
  id: string | null;
  label: string;
  depth: number;
  color?: string;
  current?: boolean;
}

/** 侧栏浮层使用与快览一致的实色覆盖项。@author wangrong */
export interface SidebarSwitcherThemeOverride extends QuickLookThemeOverride {}

/** 接线层推送的会话、分类和已加载文件目录。@author wangrong */
export interface SidebarSwitcherDataPayload {
  sessions?: readonly SwitcherSessionItem[]; taxonomy?: SessionTaxonomyStore | null; activeProject?: string; rootDir?: string;
  files?: readonly WorkspaceTreeEntry[]; fileTree?: WorkspaceTreeResult; projectLabels?: Record<string, string>;
  projectAliases?: Record<string, string>; hostProjects?: readonly string[]; activeConversationId?: string;
}

/** 所有业务写入通过回调交给上层，控制器只管理界面状态。@author wangrong */
export interface SidebarSwitcherOptions {
  themeMode?: PrismThemeMode; isDark?: boolean | (() => boolean); motionLevel?: PrismMotionLevel; themeOverride?: SidebarSwitcherThemeOverride;
  accentPreset?: PrismAccentPreset;
  quickSwitcherEnabled?: boolean; quickSwitcherShortcut?: QuickSwitcherShortcut; sidebarBadgesEnabled?: boolean; edgeDockEnabled?: boolean;
  taxonomyEnabled?: boolean; dragDropEnabled?: boolean; isMac?: boolean; initialData?: SidebarSwitcherDataPayload;
  sidebarTreeEnabled?: boolean; sidebarForkTreeEnabled?: boolean; defaultSidebarViewMode?: SidebarViewMode;
  onSwitchSession?: (conversationId: string) => void | Promise<void>;
  onAcknowledgeSession?: (conversationId: string, updatedAtMs?: number) => void;
  onCopyHandoff?: (session: SwitcherSessionItem) => void | Promise<void>;
  onExportMarkdown?: (conversationIds: string[]) => void | Promise<void>;
  onAddQuoteChip?: (chip: QuoteChipItem) => void;
  onSessionAction?: (action: { conversationId: string; pinned?: boolean; starred?: boolean; archived?: boolean }) => void | Promise<void>;
  onDropAction?: (action: SidebarDropAction) => void | Promise<void>;
  onCreateFolder?: (folder: { name: string; projectKey: string; parentId: string | null; color?: string; icon?: string }) => void | boolean | Promise<void | boolean>;
  onRenameFolder?: (payload: { folderId: string; name: string; projectKey: string; color?: string; icon?: string }) => void | boolean | Promise<void | boolean>;
  onSetFolderPrompt?: (payload: { folderId: string; projectKey: string; customPrompt: string }) => void | boolean | Promise<void | boolean>;
  onSetFoldersCollapsed?: (collapsedById: Record<string, boolean>) => void | boolean | Promise<void | boolean>;
  onGenerateFolderPrompt?: (payload: {
    folderId: string;
    projectKey: string;
    conversationIds: string[];
  }) => Promise<{
    ok: boolean;
    mode?: 'flash' | 'offline';
    prompt?: string;
    sampledCount?: number;
    totalMatchingCount?: number;
    fallbackReason?: string;
    error?: string;
  } | null>;
  onUpdateProjectStyle?: (payload: { projectKey: string; icon?: string; color?: string }) => void | boolean | Promise<void | boolean>;
  onDeleteFolder?: (payload: { folderId: string; projectKey: string }) => void | boolean | Promise<void | boolean>;
  onReorderFolders?: (payload: { projectKey: string; parentId: string | null; orderedFolderIds: string[] }) => void | boolean | Promise<void | boolean>;
  onMoveFolder?: (payload: { folderId: string; parentId: string | null; projectKey: string; orderedFolderIds?: string[] }) => void | boolean | Promise<void | boolean>;
  onNewSession?: (payload: { projectKey: string; folderId?: string | null; folderName?: string }) => void | Promise<void>;
  onDeleteConversations?: (payload: { conversationIds: string[]; titles: string[] }) => void | Promise<void>;
  onOpenSessionContextMenu?: (payload: {
    conversationId: string;
    title: string;
    selectedConversationIds?: string[];
    selectedTitles?: string[];
    clientX: number;
    clientY: number;
  }) => void;
  onOpenFolderContextMenu?: (payload: { folderId: string; folderName: string; projectKey: string; color?: string; icon?: string; customPrompt?: string; parentId?: string | null; siblingIds?: string[]; reorderProjectKey?: string; moveTargets?: FolderMoveTargetOption[]; clientX: number; clientY: number }) => void;
  onOpenUngroupedContextMenu?: (payload: { projectKey: string; projectLabel: string; clientX: number; clientY: number }) => void;
  onOpenProjectContextMenu?: (payload: { projectKey: string; projectLabel: string; color?: string; icon?: string; clientX: number; clientY: number }) => void;
  onRequestRefresh?: () => void | Promise<void>;
  onOpenFile?: (request: QuickLookOpenRequest) => void | Promise<void>;
  onRequestFiles?: (request: { rootDir: string; relDir: string }) => void | Promise<void>;
  onOpenSettings?: () => void | Promise<void>;
  onAddProject?: () => boolean | void | Promise<boolean | void>;
  onShowToast?: (message: string) => void;
}

const STATE_ALIASES: Record<string, string> = {
  运行中: 'running', 運行中: 'running', 等待: 'waiting', 待处理: 'waiting', 待處理: 'waiting', pending: 'pending', 报错: 'error', 報錯: 'error',
  停滞: 'stalled', 停滯: 'stalled', 异常停滞: 'issue', 異常停滯: 'issue', issue: 'issue',
  未读: 'unread_done', 未讀: 'unread_done', unread: 'unread_done', 空闲: 'idle', 空閒: 'idle', 需关注: 'attention', 需關注: 'attention', attention: 'attention',
  等待批准: 'waiting_approval', 等待输入: 'waiting_input', 等待輸入: 'waiting_input', 待批准: 'waiting_approval', 待输入: 'waiting_input', 待輸入: 'waiting_input',
  已读: 'idle', 已讀: 'idle', read: 'idle', 异常: 'error', 異常: 'error',
  forked: 'forked', fork: 'forked', 分支: 'forked', 分支会话: 'forked', 分支對話: 'forked',
  worktree: 'worktree', wt: 'worktree', 工作树: 'worktree', 工作樹: 'worktree',
};
const TIME_ALIASES: Record<string, TimeBucket> = { recent: 'recent', 近期: 'recent', today: 'today', 今天: 'today', week: 'week', 本周: 'week', 本週: 'week', older: 'older', 较久: 'older', 較久: 'older', 较久远: 'older', 較久遠: 'older' };
const TAG_ALIASES: Record<string, string> = { 标星: 'starred', 標星: 'starred', 已标星: 'starred', 已標星: 'starred', 置顶: 'pinned', 置頂: 'pinned', starred: 'starred', pinned: 'pinned' };
const STATE_PRIORITY: Record<RadarSessionState, number> = { error: 6, waiting_approval: 5, waiting_input: 5, stalled: 4, running: 3, unread_done: 2, idle: 0 };
/** 格式化侧栏与菜单内的会话计数：999 及以下正常显示，超过 999 显示 999+。 */
export function formatCompactCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '0';
  const n = Math.floor(count);
  return n > 999 ? '999+' : String(n);
}

const normalized = (value: string) => value.trim().toLocaleLowerCase();
const unique = (items: readonly string[]) => [...new Set(items.filter(Boolean))];
const sessionProjectKey = (session: SwitcherSessionItem) => session.projectKey ?? session.projectId ?? session.workspace ?? '';

/** 项目显示名优先使用映射，再兼容历史工作区名称。@author wangrong */
export function resolveProjectDisplayName(projectKey: string, projectLabels?: Record<string, string>, fallbackWorkspace?: string): string {
  const label = projectLabels && Object.hasOwn(projectLabels, projectKey) ? projectLabels[projectKey] : '';
  return label.trim() || fallbackWorkspace?.trim() || projectKey.trim() || cdpT('未归属项目', 'No Project');
}

function inferProjectLabels(sessions: readonly SwitcherSessionItem[], labels: Record<string, string> = {}): Record<string, string> {
  const inferred: Record<string, string> = Object.create(null);
  for (const session of sessions) {
    const key = sessionProjectKey(session);
    const label = session.projectLabel?.trim() || session.workspace?.trim();
    if (key && label && normalized(key) !== normalized(label)) inferred[key] = label;
  }
  return { ...inferred, ...labels };
}

function buildExplicitAliasMap(extraAliases?: Record<string, string>): Map<string, string> {
  const map = new Map<string, string>();
  if (!extraAliases) return map;
  for (const [alias, target] of Object.entries(extraAliases)) {
    const cleanAlias = alias.trim();
    const cleanTarget = normalizeUuidProjectKey(target);
    if (!cleanAlias || !cleanTarget || cleanAlias === cleanTarget || UUID_PROJECT_KEY_RE.test(cleanAlias)) continue;
    map.set(cleanAlias, cleanTarget);
    const normAlias = normalizeWorkspacePathKey(cleanAlias);
    if (normAlias) map.set(normAlias, cleanTarget);
  }
  return map;
}

function lookupExplicitAlias(explicit: Map<string, string>, rawKey: string): string | undefined {
  const trimmed = rawKey.trim();
  if (!trimmed || UUID_PROJECT_KEY_RE.test(trimmed)) return undefined;
  const direct = explicit.get(trimmed);
  if (direct) return direct;
  const norm = normalizeWorkspacePathKey(trimmed);
  return norm ? explicit.get(norm) : undefined;
}

function canonicalProjectKey(key: string, labels: Record<string, string> = {}, extraAliases?: Record<string, string>): string {
  const normalizedKey = normalizeUuidProjectKey(key);
  if (extraAliases) {
    const explicit = buildExplicitAliasMap(extraAliases);
    const mapped = lookupExplicitAlias(explicit, normalizedKey);
    if (mapped) return mapped;
  }
  if (Object.hasOwn(labels, normalizedKey)) return normalizedKey;
  // 路径类项目键（尤其 Linux/POSIX 大小写敏感目录）仅通过显式路径别名表归并，禁止走大小写不敏感的名称合并防串键。
  if (isPathLikeProjectKey(normalizedKey)) return normalizedKey;
  const matches = Object.keys(labels).filter(
    (id) => labels[id].trim() && !isPathLikeProjectKey(labels[id]) && normalized(labels[id]) === normalized(normalizedKey)
  );
  // 同名的两个真实项目不能互相拖入；只有唯一对应的历史名称才合并。
  return matches.length === 1 ? normalizeUuidProjectKey(matches[0]) : normalizedKey;
}

function projectKeyResolver(
  sessions: readonly SwitcherSessionItem[],
  labels: Record<string, string>,
  extraAliases?: Record<string, string>
): (key: string) => string {
  const explicit = buildExplicitAliasMap(extraAliases);
  const aliases = new Map<string, Set<string>>();
  const identities = new Set(
    Object.keys(labels)
      .filter((k) => !lookupExplicitAlias(explicit, k))
      .map(normalizeUuidProjectKey)
  );
  const add = (alias: string | undefined, key: string) => {
    if (!alias?.trim() || isPathLikeProjectKey(alias) || normalized(alias) === normalized(key)) return;
    const matches = aliases.get(normalized(alias)) ?? new Set<string>(); matches.add(key); aliases.set(normalized(alias), matches);
  };
  for (const [key, label] of Object.entries(labels)) {
    const target = lookupExplicitAlias(explicit, key) ?? normalizeUuidProjectKey(key);
    add(label, target);
  }
  for (const session of sessions) {
    const key = canonicalProjectKey(sessionProjectKey(session), labels, extraAliases);
    // 显示名可能已改名，历史 workspace 仍是合法别名，不能被显示名映射覆盖掉。
    add(session.workspace, key); add(session.projectLabel, key);
    if (key !== session.workspace && key !== session.projectLabel) identities.add(key);
  }
  return (rawKey) => {
    const key = normalizeUuidProjectKey(rawKey);
    const mapped = lookupExplicitAlias(explicit, key);
    if (mapped) return mapped;
    if (identities.has(key) || isPathLikeProjectKey(key)) return key;
    const matches = aliases.get(normalized(key));
    return matches?.size === 1 ? matches.values().next().value! : key;
  };
}

function projectAliases(session: RankedSwitcherSession, labels: Record<string, string>, canonicalKey: string): string[] {
  return [session.projectKey, canonicalKey, session.projectLabel, session.workspace ?? '', Object.hasOwn(labels, canonicalKey) ? labels[canonicalKey] : ''].map(normalized).filter(Boolean);
}

export function parseQuickSwitcherQuery(raw: string): ParsedQuickSwitcherQuery {
  const result: ParsedQuickSwitcherQuery = { raw, projects: [], tags: [], folders: [], states: [], keywords: [], times: [] };
  const tokens: string[] = [];
  let token = '';
  let quote = '';
  for (let index = 0; index < raw.length; index++) {
    const char = raw[index];
    if (char === '\\' && index + 1 < raw.length && /["'\\]/.test(raw[index + 1])) { token += raw[++index]; continue; }
    if (quote) { if (char === quote) quote = ''; else token += char; }
    else if (char === '"' || char === "'") quote = char;
    else if (/\s/.test(char)) { if (token) tokens.push(token); token = ''; }
    else token += char;
  }
  if (token) tokens.push(token);
  for (const entry of tokens) {
    const prefix = entry[0];
    const value = normalized(entry.slice(1));
    if (value && prefix === '@') result.projects.push(['当前项目', '當前項目', 'current'].includes(value) ? 'current' : value);
    else if (value && prefix === '#') result.tags.push(TAG_ALIASES[value] ?? value);
    else if (value && prefix === '/') result.folders.push(['未分组', '未分組', 'ungrouped'].includes(value) ? 'ungrouped' : value);
    else if (value && prefix === '!') result.states.push(STATE_ALIASES[value] ?? value);
    else if (/^is:/i.test(entry)) {
      const token = normalized(entry.slice(3));
      const state = Object.hasOwn(STATE_ALIASES, token) ? STATE_ALIASES[token] : token;
      if (Object.hasOwn(TIME_ALIASES, token)) result.times.push(TIME_ALIASES[token]);
      else if (state === 'waiting' || state === 'pending' || state === 'issue' || state === 'attention' || state === 'forked' || state === 'worktree' || Object.hasOwn(STATE_PRIORITY, state)) result.states.push(state);
      else result.keywords.push(normalized(entry));
    }
    else result.keywords.push(normalized(entry));
  }
  for (const key of ['projects', 'tags', 'folders', 'states', 'keywords'] as const) result[key] = unique(result[key]);
  result.times = [...new Set(result.times)];
  return result;
}

function safeFolderParents(folders: readonly ProjectFolderNode[]): { folders: Map<string, ProjectFolderNode>; parents: Map<string, string | null>; cycles: Set<string> } {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const parents = new Map<string, string | null>();
  for (const folder of byId.values()) {
    const parent = folder.parentId ? byId.get(folder.parentId) : undefined;
    parents.set(folder.id, parent?.projectKey === folder.projectKey ? parent.id : null);
  }
  const visited = new Set<string>();
  const cycles = new Set<string>();
  for (const id of byId.keys()) {
    const chain: string[] = [];
    const positions = new Map<string, number>();
    let current: string | null = id;
    while (current !== null && !visited.has(current)) {
      const position = positions.get(current);
      if (position !== undefined) { for (const cyclicId of chain.slice(position)) cycles.add(cyclicId); break; }
      positions.set(current, chain.length); chain.push(current); current = parents.get(current) ?? null;
    }
    for (const member of chain) visited.add(member);
  }
  // 环内每个节点各自降级为根，非环后代仍可正常挂在原父节点下。
  for (const id of cycles) parents.set(id, null);
  return { folders: byId, parents, cycles };
}

function mergeSessions(
  sessions: readonly SwitcherSessionItem[],
  taxonomy: SessionTaxonomyStore | null | undefined,
  folders = taxonomy?.folders ?? [],
  projectLabels?: Record<string, string>,
  projectAliases?: Record<string, string>
): RankedSwitcherSession[] {
  const labels = inferProjectLabels(sessions, projectLabels);
  const canonical = projectKeyResolver(sessions, labels, projectAliases);
  const graph = safeFolderParents(folders.map((folder) => ({ ...folder, projectKey: canonical(folder.projectKey) })));
  const paths = new Map<string, string>();
  const folderPath = (id: string): string => {
    if (paths.has(id)) return paths.get(id)!;
    const chain: string[] = [];
    let current: string | null = id;
    while (current && !paths.has(current)) { chain.push(current); current = graph.parents.get(current) ?? null; }
    let prefix = current ? paths.get(current)! : '';
    for (const member of chain.reverse()) { prefix = [prefix, graph.folders.get(member)?.name ?? ''].filter(Boolean).join('/'); paths.set(member, prefix); }
    return paths.get(id) ?? '';
  };
  return sessions.map((session) => {
    const override = taxonomy?.sessions[session.conversationId];
    const projectKey = sessionProjectKey(session);
    const chosenFolder = override && Object.hasOwn(override, 'folderId') ? override.folderId : session.folderId;
    const folder = chosenFolder ? graph.folders.get(chosenFolder) : undefined;
    const folderId = folder && (!projectKey || folder.projectKey === canonical(projectKey)
      || folder.projectKey === session.workspace || folder.projectKey === labels[projectKey]) ? folder.id : null;
    return { ...session, projectKey, projectLabel: resolveProjectDisplayName(projectKey, projectLabels, session.workspace || session.projectLabel), folderId, folderPath: folderId ? folderPath(folderId) : '',
      tags: unique(override?.tags ?? session.tags ?? []), sortOrder: override?.sortOrder ?? session.sortOrder,
      // 分类的移动、标签与排序时间不能伪装成会话的新回复。
      updatedAtMs: Math.max(session.lastModifiedMs ?? 0, session.updatedAtMs ?? 0),
      state: session.state ?? 'idle', score: 0 };
  });
}

export function filterAndRankSessions(
  sessions: readonly SwitcherSessionItem[],
  taxonomy: SessionTaxonomyStore | null | undefined,
  query: string | ParsedQuickSwitcherQuery,
  activeProject = '',
  projectLabels?: Record<string, string>,
  nowMs = Date.now(),
  projectKeyAliases?: Record<string, string>
): RankedSwitcherSession[] {
  const parsed = typeof query === 'string' ? parseQuickSwitcherQuery(query) : query;
  const tags = new Map(taxonomy?.tags.map((tag) => [tag.id, normalized(tag.name)]) ?? []);
  const labels = inferProjectLabels(sessions, projectLabels);
  const canonical = projectKeyResolver(sessions, labels, projectKeyAliases);
  const current = normalized(canonical(activeProject));
  const isCurrent = (session: RankedSwitcherSession) => !!current && normalized(canonical(session.projectKey)) === current;
  const results = mergeSessions(sessions, taxonomy, taxonomy?.folders, projectLabels, projectKeyAliases).filter((session) => {
    const projects = projectAliases(session, labels, canonical(session.projectKey));
    const tagNames = session.tags.flatMap((tag) => [normalized(tag), tags.get(tag) ?? '']);
    return parsed.projects.every((item) => item === 'current' ? isCurrent(session) : projects.some((project) => project.includes(item)))
      && parsed.tags.every((item) => item === 'starred' ? session.starred : item === 'pinned' ? session.pinned : tagNames.includes(item))
      && parsed.folders.every((item) => item === 'ungrouped' ? !session.folderId : normalized(session.folderPath).includes(item) || normalized(session.folderId ?? '') === item)
      && parsed.states.every((item) => item === 'waiting' ? session.state === 'waiting_input' || session.state === 'waiting_approval'
        : item === 'pending' ? session.state === 'waiting_input' || session.state === 'waiting_approval' || session.state === 'error' || session.state === 'stalled'
        : item === 'issue' ? session.state === 'error' || session.state === 'stalled'
        : item === 'attention' ? session.state !== 'idle'
        : item === 'forked' ? Boolean(session.forkedFromConversationId)
        : item === 'worktree' ? Boolean(session.worktreePath || session.worktreeBranch || session.worktreeId)
        : session.state === item)
      && (!parsed.times?.length || parsed.times.includes(classifySessionTimeBucket(session.updatedAtMs, nowMs)))
      && parsed.keywords.every((item) => normalized([session.title, session.summary, session.preview, session.headline, session.folderPath, ...projects, ...tagNames].filter(Boolean).join(' ')).includes(item));
  });
  for (const session of results) {
    const title = normalized(session.title);
    const phrase = parsed.keywords.join(' ');
    const titleScore = phrase && title === phrase ? 4_000 : phrase && title.startsWith(phrase) ? 3_000
      : parsed.keywords.length && parsed.keywords.every((word) => title.includes(word)) ? 2_000 : 0;
    session.score = STATE_PRIORITY[session.state] * 10_000 + titleScore + (session.pinned ? 800 : 0) + (session.starred ? 400 : 0)
      + (isCurrent(session) ? 200 : 0);
  }
  return results.sort((left, right) => right.score - left.score || right.updatedAtMs - left.updatedAtMs || left.conversationId.localeCompare(right.conversationId));
}

export function buildProjectFolderTree(
  folders: readonly ProjectFolderNode[],
  sessions: readonly SwitcherSessionItem[],
  options: { projectKey?: string; taxonomy?: SessionTaxonomyStore | null; projectLabels?: Record<string, string>; projectAliases?: Record<string, string> } = {}
): ProjectFolderTreeResult {
  const labels = inferProjectLabels(sessions, options.projectLabels);
  const canonical = projectKeyResolver(sessions, labels, options.projectAliases);
  const projectKey = options.projectKey === undefined ? undefined : canonical(options.projectKey);
  const relevantFolders = folders.map((folder) => ({ ...folder, projectKey: canonical(folder.projectKey) })).filter((folder) => projectKey === undefined || folder.projectKey === projectKey);
  const graph = safeFolderParents(relevantFolders);
  const nodes = new Map<string, ProjectFolderTreeNode>();
  for (const folder of graph.folders.values()) nodes.set(folder.id, { ...folder, parentId: graph.parents.get(folder.id) ?? null, children: [], sessions: [], totalSessionCount: 0 });
  const roots: ProjectFolderTreeNode[] = [];
  for (const node of nodes.values()) { const parent = node.parentId ? nodes.get(node.parentId) : undefined; if (parent) parent.children.push(node); else roots.push(node); }
  const ungrouped: RankedSwitcherSession[] = [];
  const merged = mergeSessions(sessions, options.taxonomy, relevantFolders, labels, options.projectAliases).map((session) => ({ ...session, projectKey: canonical(session.projectKey) }))
    .filter((session) => projectKey === undefined || session.projectKey === projectKey);
  for (const session of merged) { const node = session.folderId ? nodes.get(session.folderId) : undefined; if (node) node.sessions.push(session); else ungrouped.push(session); }
  const orderSessions = (items: RankedSwitcherSession[], folderId: string | null) => {
    // 顺序表使用分区标识为键；未分组兼容空键和显式名称。
    const order = options.taxonomy?.orderMap[folderId ?? 'ungrouped'] ?? (folderId === null ? options.taxonomy?.orderMap[''] : undefined) ?? [];
    items.sort((left, right) => right.updatedAtMs - left.updatedAtMs || left.conversationId.localeCompare(right.conversationId));
    // 手工顺序只占用原成员的时间槽位，新移入的会话仍留在真实回复时间的位置。
    const ranks = new Map(unique(order).map((id, index) => [id, index]));
    const slots: number[] = [];
    items.forEach((item, index) => { if (ranks.has(item.conversationId)) slots.push(index); });
    const manual = slots.map((index) => items[index]).sort((left, right) => ranks.get(left.conversationId)! - ranks.get(right.conversationId)!);
    slots.forEach((slot, index) => { items[slot] = manual[index]; });
  };
  const orderFolders = (items: ProjectFolderTreeNode[]) => items.sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
  orderFolders(roots); orderSessions(ungrouped, null);
  const stack = [...roots];
  const traversal: ProjectFolderTreeNode[] = [];
  while (stack.length) {
    const node = stack.pop()!; traversal.push(node); orderFolders(node.children); orderSessions(node.sessions, node.id); stack.push(...node.children);
  }
  for (const node of traversal.reverse()) node.totalSessionCount = node.sessions.length + node.children.reduce((count, child) => count + child.totalSessionCount, 0);
  return { roots, ungrouped, totalSessionCount: merged.length, cycleFolderIds: [...graph.cycles] };
}

/** 聚合项目别名并按查询裁剪目录树，计数始终只包含可见结果。@author wangrong */
export function buildSidebarProjectGroups(folders: readonly ProjectFolderNode[], sessions: readonly SwitcherSessionItem[], options: {
  taxonomy?: SessionTaxonomyStore | null; activeProject?: string; projectLabels?: Record<string, string>; projectAliases?: Record<string, string>; hostProjects?: readonly string[]; filterQuery?: string;
} = {}): SidebarProjectGroup[] {
  const labels = inferProjectLabels(sessions, options.projectLabels);
  const canonical = projectKeyResolver(sessions, labels, options.projectAliases);
  const projectFolders = new Map<string, ProjectFolderNode[]>();
  const projectSessions = new Map<string, SwitcherSessionItem[]>();
  for (const folder of folders) { const key = canonical(folder.projectKey); const items = projectFolders.get(key) ?? []; items.push(folder); projectFolders.set(key, items); }
  for (const session of sessions) { const key = canonical(sessionProjectKey(session)); const items = projectSessions.get(key) ?? []; items.push(session); projectSessions.set(key, items); }
  const keys = new Set([...projectFolders.keys(), ...projectSessions.keys()]);
  for (const rawHostProject of options.hostProjects ?? []) {
    const clean = typeof rawHostProject === 'string' ? rawHostProject.trim() : '';
    if (!clean) continue;
    const key = canonical(clean);
    if (key) keys.add(key);
  }
  if (options.activeProject) keys.add(canonical(options.activeProject));
  const query = options.filterQuery?.trim() ?? '';
  let matching: Set<string> | null = null;
  let folderMatches: Set<string> | null = null;
  if (query) {
    const normalizedFolders = folders.map((folder) => ({ ...folder, projectKey: canonical(folder.projectKey) }));
    const store = options.taxonomy ? { ...options.taxonomy, folders: normalizedFolders } : { version: 1, updatedAtMs: 0, folders: normalizedFolders, tags: [], sessions: {}, orderMap: {}, autoRules: [] };
    matching = new Set(filterAndRankSessions(sessions, store, query, options.activeProject, labels, Date.now(), options.projectAliases).map((session) => session.conversationId));
    const parsed = parseQuickSwitcherQuery(query);
    // 目录名命中也保留空目录；标签、状态和时间筛选不能凭空生成会话。
    folderMatches = new Set(parsed.tags.length || parsed.states.length || parsed.times.length ? [] : filterAndRankSessions(
      normalizedFolders.map((folder) => ({ conversationId: folder.id, title: folder.name, projectKey: folder.projectKey, folderId: folder.id })),
      { ...store, sessions: {} }, parsed, canonical(options.activeProject ?? ''), labels, Date.now(), options.projectAliases).map((session) => session.conversationId));
  }
  const groups: SidebarProjectGroup[] = [];
  for (const projectKey of keys) {
    // 每个项目仅遍历自己的条目，输入过滤不会随着项目数量重复扫描全部会话。
    const tree = buildProjectFolderTree(projectFolders.get(projectKey) ?? [], projectSessions.get(projectKey) ?? [], { projectKey, taxonomy: options.taxonomy, projectLabels: labels, projectAliases: options.projectAliases });
    if (query && matching && folderMatches) {
      const stack = [...tree.roots];
      const traversal: ProjectFolderTreeNode[] = [];
      while (stack.length) { const node = stack.pop()!; traversal.push(node); stack.push(...node.children); }
      const keep = (node: ProjectFolderTreeNode) => node.totalSessionCount > 0 || node.children.length > 0 || folderMatches!.has(node.id);
      for (const node of traversal.reverse()) {
        node.sessions = node.sessions.filter((session) => matching!.has(session.conversationId));
        node.children = node.children.filter(keep);
        node.totalSessionCount = node.sessions.length + node.children.reduce((count, child) => count + child.totalSessionCount, 0);
      }
      tree.roots = tree.roots.filter(keep); tree.ungrouped = tree.ungrouped.filter((session) => matching!.has(session.conversationId));
      tree.totalSessionCount = tree.ungrouped.length + tree.roots.reduce((count, node) => count + node.totalSessionCount, 0);
      if (!tree.roots.length && !tree.ungrouped.length) continue;
    }
    groups.push({ projectKey, label: resolveProjectDisplayName(projectKey, labels), isActive: !!options.activeProject && canonical(options.activeProject) === projectKey, tree, totalSessionCount: tree.totalSessionCount });
  }
  return groups.sort((left, right) => Number(right.isActive) - Number(left.isActive) || right.totalSessionCount - left.totalSessionCount || left.label.localeCompare(right.label) || left.projectKey.localeCompare(right.projectKey));
}

const PROJECT_STATUS_ORDER: readonly ProjectQuickStatusKey[] = ['unread_done', 'running', 'waiting', 'issue', 'idle'];
const PROJECT_ATTENTION_KEYS: readonly ProjectQuickStatusKey[] = ['unread_done', 'running', 'waiting', 'issue'];
const PROJECT_OTHER_KEYS: readonly ProjectQuickStatusKey[] = ['waiting', 'issue', 'idle'];

function normalizeProjectStatusFilterSet(filter: ProjectQuickStatusFilter | null | undefined): Set<ProjectQuickStatusKey> {
  const result = new Set<ProjectQuickStatusKey>();
  if (!filter) return result;
  if (typeof filter === 'string') {
    if (filter === 'attention') { for (const key of PROJECT_ATTENTION_KEYS) result.add(key); }
    else if (PROJECT_STATUS_ORDER.includes(filter as ProjectQuickStatusKey)) result.add(filter as ProjectQuickStatusKey);
    return result;
  }
  for (const item of filter) {
    if (PROJECT_STATUS_ORDER.includes(item)) result.add(item);
  }
  return result;
}

function matchesSingleProjectStatusKey(state: RadarSessionState, key: ProjectQuickStatusKey): boolean {
  if (key === 'waiting') return state === 'waiting_input' || state === 'waiting_approval';
  if (key === 'issue') return state === 'error' || state === 'stalled';
  return state === key;
}

/** 判定单个会话状态是否命中项目行快速状态筛选（支持单选或多选 OR 并集）。@author wangrong */
export function matchesProjectStatusFilter(state: RadarSessionState = 'idle', filter: ProjectQuickStatusFilter = ''): boolean {
  const keys = normalizeProjectStatusFilterSet(filter);
  if (!keys.size) return true;
  for (const key of keys) {
    if (matchesSingleProjectStatusKey(state, key)) return true;
  }
  return false;
}

/** 迭代统计单个项目树内各状态会话数量，不依赖递归调用栈。@author wangrong */
export function countProjectSessionsByStatus(tree: ProjectFolderTreeResult): ProjectStatusCounts {
  const counts: ProjectStatusCounts = {
    total: 0, unread_done: 0, running: 0, waiting: 0, waiting_input: 0, waiting_approval: 0,
    issue: 0, error: 0, stalled: 0, idle: 0, attention: 0,
  };
  const tally = (sessions: readonly RankedSwitcherSession[]) => {
    for (const session of sessions) {
      counts.total += 1;
      const state = session.state ?? 'idle';
      if (state === 'unread_done') counts.unread_done += 1;
      else if (state === 'running') counts.running += 1;
      else if (state === 'waiting_input') { counts.waiting += 1; counts.waiting_input += 1; }
      else if (state === 'waiting_approval') { counts.waiting += 1; counts.waiting_approval += 1; }
      else if (state === 'error') { counts.issue += 1; counts.error += 1; }
      else if (state === 'stalled') { counts.issue += 1; counts.stalled += 1; }
      else counts.idle += 1;
    }
  };
  tally(tree.ungrouped);
  const stack = [...tree.roots];
  while (stack.length) {
    const node = stack.pop()!;
    tally(node.sessions);
    stack.push(...node.children);
  }
  counts.attention = counts.total - counts.idle;
  return counts;
}

/** 按项目级快速状态筛选（支持多选并集）不可变地裁剪目录树，迭代剔除空分区并重算计数。@author wangrong */
export function filterProjectTreeByStatus(tree: ProjectFolderTreeResult, filter: ProjectQuickStatusFilter): ProjectFolderTreeResult {
  const keys = normalizeProjectStatusFilterSet(filter);
  if (!keys.size) return tree;
  const cloned = new Map<ProjectFolderTreeNode, ProjectFolderTreeNode>();
  const traversal: ProjectFolderTreeNode[] = [];
  const stack = [...tree.roots];
  while (stack.length) {
    const node = stack.pop()!;
    traversal.push(node);
    cloned.set(node, { ...node, children: [], sessions: node.sessions.filter((session) => matchesProjectStatusFilter(session.state, keys)), totalSessionCount: 0 });
    stack.push(...node.children);
  }
  for (const original of traversal.reverse()) {
    const copy = cloned.get(original)!;
    copy.children = original.children.map((child) => cloned.get(child)!).filter((child) => child.totalSessionCount > 0);
    copy.totalSessionCount = copy.sessions.length + copy.children.reduce((sum, child) => sum + child.totalSessionCount, 0);
  }
  const roots = tree.roots.map((root) => cloned.get(root)!).filter((root) => root.totalSessionCount > 0);
  const ungrouped = tree.ungrouped.filter((session) => matchesProjectStatusFilter(session.state, keys));
  const totalSessionCount = ungrouped.length + roots.reduce((sum, root) => sum + root.totalSessionCount, 0);
  return { roots, ungrouped, totalSessionCount, cycleFolderIds: [...tree.cycleFolderIds] };
}

export function matchQuickSwitcherShortcut(ev: ShortcutKeyEventLike, shortcut: QuickSwitcherShortcut, isMac = false): boolean {
  if (ev.isComposing === true || ev.keyCode === 229 || ev.key === 'Process' || ev.repeat) return false;
  if (shortcut === 'alt+space') return !!ev.altKey && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && (ev.key === ' ' || ev.code === 'Space');
  const mod = isMac ? ev.metaKey && !ev.ctrlKey : ev.ctrlKey && !ev.metaKey;
  return !!mod && !ev.altKey && ev.key.toLowerCase() === 'k' && !!ev.shiftKey === (shortcut === 'mod+shift+k');
}

export function resolveFiveStateBadge(state: RadarSessionState = 'idle'): { state: RadarSessionState; color: string; label: string; pulse: boolean } {
  const labels: Record<RadarSessionState, string> = {
    running: cdpT('运行中', 'Running'),
    waiting_approval: cdpT('等待批准', 'Waiting Approval'),
    waiting_input: cdpT('等待输入', 'Waiting Input'),
    stalled: cdpT('停滞', 'Stalled'),
    unread_done: cdpT('未读完成', 'Unread Done'),
    error: cdpT('报错', 'Error'),
    idle: cdpT('空闲', 'Idle')
  };
  const color = state === 'running' ? '#2dd4bf' : state.startsWith('waiting') ? '#f59e0b' : state === 'stalled' || state === 'error' ? '#f87171' : state === 'unread_done' ? '#60a5fa' : '#94a3b8';
  // 脉冲仅表达一次性提示意图，控制器不建立无限动画，空闲态保持零帧。
  return { state, color, label: labels[state], pulse: state === 'running' };
}

/** 统一深浅主题的状态对比度，已读用空心圆环区分未读；未知状态安全回落至 idle 防止属性注入或渲染崩溃。@author wangrong */
export function resolveSessionStatusVisual(rawState: RadarSessionState = 'idle', theme = resolveLayer2SurfacePalette('host', true)): SessionStatusVisual {
  const shortLabels: Record<RadarSessionState, string> = {
    running: cdpT('运行中', 'Running'),
    waiting_input: cdpT('待输入', 'Input'),
    waiting_approval: cdpT('待批准', 'Approve'),
    unread_done: cdpT('未读', 'Unread'),
    idle: cdpT('已读', 'Read'),
    error: cdpT('异常', 'Error'),
    stalled: cdpT('停滞', 'Stalled')
  };
  const state: RadarSessionState =
    typeof rawState === 'string' && Object.hasOwn(shortLabels, rawState) ? (rawState as RadarSessionState) : 'idle';
  const kind: SessionStatusKind = state === 'running' ? 'running' : state.startsWith('waiting') ? 'waiting'
    : state === 'unread_done' ? 'unread' : state === 'idle' ? 'read' : 'error';
  const dotColor = { running: theme.ok, waiting: theme.warn, unread: theme.accent, read: theme.muted, error: theme.danger }[kind];
  // 浅底的琥珀、翠青和玫瑰文字单独加深，圆点仍使用统一语义色。
  const pillText = theme.isDark ? dotColor : { running: '#047857', waiting: '#92400e', unread: theme.accent, read: theme.muted, error: '#be123c' }[kind];
  return { state, kind, shortLabel: shortLabels[state], label: state === 'idle' || state === 'error' ? shortLabels[state] : resolveFiveStateBadge(state).label,
    hollow: kind === 'read', pulse: kind === 'running', boldTitle: kind === 'unread', dotColor, pillText,
    pillBg: `color-mix(in srgb, ${dotColor} ${kind === 'read' ? 4 : theme.isDark ? 14 : 9}%, transparent)`,
    pillBorder: `color-mix(in srgb, ${dotColor} ${kind === 'read' ? 22 : theme.isDark ? 32 : 26}%, transparent)`,
    haloColor: kind === 'read' ? 'transparent' : `color-mix(in srgb, ${dotColor} ${theme.isDark ? 20 : 14}%, transparent)` };
}

function validSessionTime(timestampMs: number | undefined): timestampMs is number {
  return typeof timestampMs === 'number' && Number.isFinite(timestampMs) && timestampMs > 0 && Number.isFinite(new Date(timestampMs).getTime());
}

/** 近期优先于日界，周窗口按本地六个自然日回退以兼容夏令时。@author wangrong */
export function classifySessionTimeBucket(timestampMs: number | undefined, nowMs = Date.now()): TimeBucket {
  if (!validSessionTime(timestampMs)) return 'older';
  if (nowMs - timestampMs <= 2 * 60 * 60 * 1000) return 'recent';
  const today = new Date(nowMs); today.setHours(0, 0, 0, 0);
  if (timestampMs >= today.getTime()) return 'today';
  today.setDate(today.getDate() - 6);
  return timestampMs >= today.getTime() ? 'week' : 'older';
}

/** 以本地日期生成紧凑时间，不把跨午夜或夏令时误算为整二十四小时。@author wangrong */
export function formatSessionTimeDisplay(timestampMs: number | undefined, nowMs = Date.now()): SessionTimeDisplay {
  const bucket = classifySessionTimeBucket(timestampMs, nowMs);
  const shortLabel = {
    recent: cdpT('近期', 'Recent'),
    today: cdpT('今天', 'Today'),
    week: cdpT('本周', 'This Week'),
    older: cdpT('较久', 'Older')
  }[bucket];
  const groupLabel = bucket === 'older' ? cdpT('较久远', 'Earlier') : shortLabel;
  const display: SessionTimeDisplay = { bucket, shortLabel, groupLabel, text: '—' };
  if (!validSessionTime(timestampMs)) return display;
  const date = new Date(timestampMs); const now = new Date(nowMs);
  const pad = (value: number) => String(value).padStart(2, '0');
  if (bucket === 'recent') {
    const diffMin = Math.max(0, Math.floor((nowMs - timestampMs) / 60_000));
    display.text = diffMin < 1 ? cdpT('刚刚', 'Just now') : diffMin < 60 ? `${diffMin}m` : `${Math.floor(diffMin / 60)}h`;
  } else if (bucket === 'today') display.text = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  else if (bucket === 'week') {
    const day = (value: Date) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
    const days = Math.round((day(now) - day(date)) / 86_400_000);
    display.text = days === 1 ? cdpT('昨天', 'Yesterday') : cdpT(`${days}天前`, `${days}d ago`);
  } else display.text = `${date.getFullYear() === now.getFullYear() ? '' : `${pad(date.getFullYear() % 100)}/`}${pad(date.getMonth() + 1)}/${pad(date.getDate())}`;
  return display;
}

/** 原生时间胶囊、树行与分界眉标共用同源色阶。@author wangrong */
export function resolveSessionTimeColor(bucket: TimeBucket, theme = resolveLayer2SurfacePalette('host', true)): string {
  return { recent: theme.accent, today: theme.isDark ? '#7dd3fc' : '#2563eb', week: theme.muted, older: `color-mix(in srgb, ${theme.muted} 72%, transparent)` }[bucket];
}

function statusVariables(visual: SessionStatusVisual): string {
  return `--status-color:${visual.dotColor};--status-halo:${visual.haloColor};--pill-text:${visual.pillText};--pill-bg:${visual.pillBg};--pill-border:${visual.pillBorder};`;
}

function safeRelativePath(path: string): string | null {
  const normalizedPath = path.replace(/\\/g, '/').replace(/^\.\//, '');
  if (!normalizedPath || normalizedPath.startsWith('/') || /^[a-z]:/i.test(normalizedPath) || /[\u0000-\u001f]/.test(normalizedPath)
    || normalizedPath.split('/').some((part) => part === '..' || part === '')) return null;
  return normalizedPath;
}

const MAX_SIDEBAR_FOLDER_DEPTH = 32;

/** 按指针在目标分区行内的纵向比例判定投放语义：上 25% 插前、中 50% 设为子分区、下 25% 插后。@author wangrong */
export function resolveFolderDropPosition(
  clientY: number,
  rect: { top: number; height: number }
): FolderDropPosition {
  if (!Number.isFinite(rect.height) || rect.height <= 0) {
    return clientY > rect.top ? 'after' : 'before';
  }
  const ratio = (clientY - rect.top) / rect.height;
  if (ratio < 0.25) return 'before';
  if (ratio > 0.75) return 'after';
  return 'inside';
}

type FolderHierarchyLike = Pick<ProjectFolderNode, 'id' | 'parentId' | 'projectKey' | 'sortOrder' | 'name'>;

function folderHierarchyMetrics(folders: readonly FolderHierarchyLike[], sourceId: string): {
  byId: Map<string, FolderHierarchyLike>;
  descendants: Set<string>;
  sourceHeight: number;
  depthOf: (id: string) => number;
} {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const childrenByParent = new Map<string, string[]>();
  for (const folder of folders) {
    if (!folder.parentId) continue;
    const list = childrenByParent.get(folder.parentId);
    if (list) list.push(folder.id);
    else childrenByParent.set(folder.parentId, [folder.id]);
  }
  const descendants = new Set<string>();
  let sourceHeight = 0;
  const seen = new Set<string>([sourceId]);
  const stack: Array<{ id: string; height: number }> = [{ id: sourceId, height: 0 }];
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur.height > sourceHeight) sourceHeight = cur.height;
    for (const childId of childrenByParent.get(cur.id) ?? []) {
      if (seen.has(childId)) continue;
      seen.add(childId);
      descendants.add(childId);
      stack.push({ id: childId, height: cur.height + 1 });
    }
  }
  const depthOf = (id: string): number => {
    let depth = 0;
    const walked = new Set<string>([id]);
    let cur = byId.get(id)?.parentId ?? null;
    while (cur && !walked.has(cur) && depth <= MAX_SIDEBAR_FOLDER_DEPTH + 1) {
      walked.add(cur);
      depth += 1;
      cur = byId.get(cur)?.parentId ?? null;
    }
    return depth;
  };
  return { byId, descendants, sourceHeight, depthOf };
}

export function resolveDragDropAction(
  drag: SidebarDragPayload,
  target: SidebarDropTarget,
  options: {
    currentOrderedIds?: readonly string[];
    folders?: readonly FolderHierarchyLike[];
    nowMs?: number;
    projectLabels?: Record<string, string>;
    projectAliases?: Record<string, string>;
  } = {}
): SidebarDropAction | null {
  if (drag.kind === 'file') {
    const path = safeRelativePath(drag.relPath ?? '');
    if (target.kind !== 'input' || !path) return null;
    const now = options.nowMs ?? Date.now();
    const content = `@${path}`;
    return { type: 'add_quote_chip', conversationIds: [], chip: { id: `file-path:${now}:${encodeURIComponent(path)}`, kind: 'file_path',
      label: content, sourcePath: path, content, estTokens: estimatePreviewTokens(content), createdAtMs: now } };
  }
  if (drag.kind === 'folder') {
    const sourceId = drag.folderId?.trim() ?? '';
    if (!sourceId) return null;
    const sameProject = (leftKey: string, rightKey: string) =>
      canonicalProjectKey(leftKey, options.projectLabels, options.projectAliases)
      === canonicalProjectKey(rightKey, options.projectLabels, options.projectAliases);
    if (target.projectKey !== undefined && drag.projectKey !== undefined && !sameProject(drag.projectKey, target.projectKey)) return null;

    if (options.folders) {
      const { byId, descendants, sourceHeight, depthOf } = folderHierarchyMetrics(options.folders, sourceId);
      const source = byId.get(sourceId);
      if (!source) return null;
      const sourceParentId = source.parentId ?? null;
      const sourceCanonical = canonicalProjectKey(source.projectKey, options.projectLabels, options.projectAliases);
      if (target.projectKey !== undefined && canonicalProjectKey(target.projectKey, options.projectLabels, options.projectAliases) !== sourceCanonical) {
        return null;
      }
      const sortedSiblingsOf = (parentId: string | null): string[] =>
        options.folders!
          .filter((item) =>
            canonicalProjectKey(item.projectKey, options.projectLabels, options.projectAliases) === sourceCanonical
            && (item.parentId ?? null) === parentId
          )
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
          .map((item) => item.id);

      if (target.kind === 'project_root') {
        if (sourceParentId === null) return null;
        const ordered = [...sortedSiblingsOf(null).filter((id) => id !== sourceId), sourceId];
        return {
          type: 'move_folder',
          conversationIds: [],
          projectKey: target.projectKey ?? drag.projectKey ?? source.projectKey,
          parentId: null,
          folderId: sourceId,
          orderedIds: ordered
        };
      }

      const targetId = target.folderId?.trim() ?? '';
      if (target.kind !== 'folder' || !targetId || sourceId === targetId) return null;
      const targetFolder = byId.get(targetId);
      if (!targetFolder || canonicalProjectKey(targetFolder.projectKey, options.projectLabels, options.projectAliases) !== sourceCanonical) {
        return null;
      }

      if (target.position === 'inside') {
        if (descendants.has(targetId) || sourceParentId === targetId) return null;
        if (depthOf(targetId) + 1 + sourceHeight > MAX_SIDEBAR_FOLDER_DEPTH) return null;
        const ordered = [...sortedSiblingsOf(targetId).filter((id) => id !== sourceId), sourceId];
        return {
          type: 'move_folder',
          conversationIds: [],
          projectKey: target.projectKey ?? drag.projectKey ?? targetFolder.projectKey,
          parentId: targetId,
          folderId: sourceId,
          orderedIds: ordered
        };
      }

      const targetParentId = targetFolder.parentId ?? null;
      if (targetParentId && (targetParentId === sourceId || descendants.has(targetParentId))) return null;
      if (targetParentId && depthOf(targetParentId) + 1 + sourceHeight > MAX_SIDEBAR_FOLDER_DEPTH) return null;
      const currentTargetSiblings = sortedSiblingsOf(targetParentId);
      const without = currentTargetSiblings.filter((id) => id !== sourceId);
      const targetIdx = without.indexOf(targetId);
      if (targetIdx < 0) return null;
      const at = targetIdx + (target.position === 'after' ? 1 : 0);
      without.splice(at, 0, sourceId);
      if (sourceParentId === targetParentId) {
        if (without.every((id, index) => id === currentTargetSiblings[index])) return null;
        return {
          type: 'reorder_folders',
          conversationIds: [],
          projectKey: target.projectKey ?? drag.projectKey ?? source.projectKey,
          parentId: targetParentId,
          folderId: sourceId,
          orderedIds: without
        };
      }
      return {
        type: 'move_folder',
        conversationIds: [],
        projectKey: target.projectKey ?? drag.projectKey ?? targetFolder.projectKey,
        parentId: targetParentId,
        folderId: sourceId,
        orderedIds: without
      };
    }

    // 轻量纯函数调用（未传 folders 树时的兼容路径）
    if (target.kind === 'project_root') {
      if ((drag.parentId ?? null) === null) return null;
      const current = unique(options.currentOrderedIds ?? []).filter((id) => id !== sourceId);
      return {
        type: 'move_folder',
        conversationIds: [],
        projectKey: target.projectKey ?? drag.projectKey,
        parentId: null,
        folderId: sourceId,
        ...(current.length ? { orderedIds: [...current, sourceId] } : {})
      };
    }
    const targetId = target.folderId?.trim() ?? '';
    if (target.kind !== 'folder' || !targetId || sourceId === targetId) return null;
    if (target.position === 'inside') {
      if ((drag.parentId ?? null) === targetId) return null;
      const current = unique(options.currentOrderedIds ?? []).filter((id) => id !== sourceId);
      return {
        type: 'move_folder',
        conversationIds: [],
        projectKey: target.projectKey ?? drag.projectKey,
        parentId: targetId,
        folderId: sourceId,
        ...(current.length ? { orderedIds: [...current, sourceId] } : {})
      };
    }
    const targetParentId = target.parentId ?? null;
    const current = unique(options.currentOrderedIds ?? []);
    if ((drag.parentId ?? null) === targetParentId) {
      if (!current.includes(sourceId) || !current.includes(targetId)) return null;
      const ordered = current.filter((id) => id !== sourceId);
      const at = ordered.indexOf(targetId) + (target.position === 'after' ? 1 : 0);
      ordered.splice(at, 0, sourceId);
      if (ordered.every((id, index) => id === current[index])) return null;
      return { type: 'reorder_folders', conversationIds: [], projectKey: target.projectKey ?? drag.projectKey, parentId: targetParentId, folderId: sourceId, orderedIds: ordered };
    }
    if (!current.includes(targetId)) return null;
    const ordered = current.filter((id) => id !== sourceId);
    const at = ordered.indexOf(targetId) + (target.position === 'after' ? 1 : 0);
    ordered.splice(at, 0, sourceId);
    return { type: 'move_folder', conversationIds: [], projectKey: target.projectKey ?? drag.projectKey, parentId: targetParentId, folderId: sourceId, orderedIds: ordered };
  }
  const ids = unique(drag.conversationIds ?? []);
  const sameProject = (key: string) => canonicalProjectKey(key, options.projectLabels, options.projectAliases) === canonicalProjectKey(target.projectKey ?? '', options.projectLabels, options.projectAliases);
  if (!ids.length || (target.projectKey !== undefined && drag.projectKey !== undefined && !sameProject(drag.projectKey))) return null;
  if (target.projectKey !== undefined && drag.projectKeys?.some((project) => !sameProject(project))) return null;
  if (target.kind === 'folder') return { type: 'move_sessions', conversationIds: ids, folderId: target.folderId ?? null, projectKey: target.projectKey ?? drag.projectKey };
  if (target.kind === 'tag' && target.tagId) return { type: 'add_tag', conversationIds: ids, tagId: target.tagId };
  if (target.kind === 'dock' && target.action) return { type: target.action, conversationIds: ids, ...(target.action === 'pin_or_archive' ? { archive: target.archive ?? drag.allPinned ?? false } : {}) };
  if (target.kind !== 'reorder' || (drag.sourceFolderId ?? null) !== (target.folderId ?? null) || !target.conversationId || ids.includes(target.conversationId)) return null;
  if (drag.sourceFolderIds?.some((folderId) => folderId !== (target.folderId ?? null))) return null;
  const current = unique(options.currentOrderedIds ?? []);
  if (!ids.every((id) => current.includes(id)) || !current.includes(target.conversationId)) return null;
  const selected = new Set(ids);
  const ordered = current.filter((id) => !selected.has(id));
  const at = ordered.indexOf(target.conversationId) + (target.position === 'after' ? 1 : 0);
  ordered.splice(at, 0, ...current.filter((id) => selected.has(id)));
  if (ordered.every((id, index) => id === current[index])) return null;
  return { type: 'reorder_sessions', conversationIds: ids, folderId: target.folderId ?? null, orderedIds: ordered };
}

// 图标仅使用内置路径，统一线宽、视觉重心与尺寸，避免引入外部资源或混用 Unicode 符号导致不齐。
// Apple Finder 风格 7 色标签调色板（项目头、分区右键与思源风选择器共用）。
export const APPLE_FOLDER_COLORS: ReadonlyArray<{ hex: string; zh: string; en: string }> = [
  { hex: '#007AFF', zh: '蓝', en: 'Blue' },
  { hex: '#34C759', zh: '绿', en: 'Green' },
  { hex: '#FF9500', zh: '橙', en: 'Orange' },
  { hex: '#FF3B30', zh: '红', en: 'Red' },
  { hex: '#AF52DE', zh: '紫', en: 'Purple' },
  { hex: '#5856D6', zh: '靛', en: 'Indigo' },
  { hex: '#8E8E93', zh: '灰', en: 'Gray' },
];

const DEFAULT_PROJECT_PALETTE = ['#5856D6', '#007AFF', '#AF52DE', '#FF9500', '#34C759', '#FF2D55', '#32ADE6'] as const;

/** 按项目键稳定分配默认 Apple 系统色，确保不同项目在未自定义颜色时仍一眼可辨。@author wangrong */
export function resolveDefaultProjectColor(projectKey: string): string {
  const clean = projectKey.trim();
  if (!clean) return DEFAULT_PROJECT_PALETTE[0];
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i += 1) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return DEFAULT_PROJECT_PALETTE[(hash >>> 0) % DEFAULT_PROJECT_PALETTE.length];
}

/** 思源风格精选 Emoji 单项定义（带中英文检索关键词）。@author wangrong */
export interface CuratedEmojiOption {
  emoji: string;
  keywords: string;
}

/** 思源风格精选 Emoji 分组定义。@author wangrong */
export interface CuratedEmojiGroup {
  id: string;
  zh: string;
  en: string;
  icon?: string;
  items: ReadonlyArray<CuratedEmojiOption>;
}

/** 识别用户直接输入或粘贴的单个自定义 Emoji（含 ZWJ / 国旗 / 键帽序列）。@author wangrong */
export function extractCustomEmojiCandidate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 24) return '';
  if (!/\p{Extended_Pictographic}|(?:\p{Regional_Indicator}{2})|\u20e3/u.test(trimmed)) return '';
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segs = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(trimmed)].map((s) => s.segment);
    return segs.length === 1 ? segs[0] : '';
  }
  return [...trimmed].length <= 4 ? trimmed : '';
}

/** 496 个全场景精选 Emoji 图标库（10 分类，每组 8 列整行对齐，支持中英文关键词实时搜索与自定义粘贴）。@author wangrong */
export const CURATED_EMOJI_GROUPS: ReadonlyArray<CuratedEmojiGroup> = [
  {
    id: 'common',
    zh: '高频工作',
    en: 'Frequent',
    icon: '⚡',
    items: [
      { emoji: '✨', keywords: 'ai spark star 灵感 智能 编程' },
      { emoji: '💼', keywords: 'work briefcase job 工作 项目 业务' },
      { emoji: '🚀', keywords: 'rocket launch release 发布 上线 冲刺' },
      { emoji: '⚡', keywords: 'bolt fast perf speed 性能 提速 闪电' },
      { emoji: '🌐', keywords: 'globe web online prod 线上 网络 生产' },
      { emoji: '🐛', keywords: 'bug fix debug issue 缺陷 排查 报错' },
      { emoji: '🔥', keywords: 'fire hot urgent 紧急 热门 告警' },
      { emoji: '📊', keywords: 'chart data report stats 数据 报表 统计' },
      { emoji: '🗄️', keywords: 'db database sql storage 数据库 存储 归档' },
      { emoji: '📚', keywords: 'books docs wiki knowledge 文档 知识库 笔记' },
      { emoji: '🛠️', keywords: 'tools build wrench 工具 脚本 运维' },
      { emoji: '📦', keywords: 'box package release build 打包 仓库 模块' },
      { emoji: '🧪', keywords: 'test lab experiment 测试 实验 验证' },
      { emoji: '🎯', keywords: 'target goal focus 目标 重点 专项' },
      { emoji: '🧩', keywords: 'plugin puzzle component 插件 组件 扩展' },
      { emoji: '🛡️', keywords: 'shield security guard 安全 权限 防护' },
    ],
  },
  {
    id: 'dev',
    zh: '研发系统',
    en: 'Engineering',
    icon: '💻',
    items: [
      { emoji: '💻', keywords: 'laptop code dev 开发 代码 电脑' },
      { emoji: '⚙️', keywords: 'gear config setting 配置 设置 系统' },
      { emoji: '🔍', keywords: 'search find log inspect 查询 搜索 日志' },
      { emoji: '🤖', keywords: 'robot agent bot 智能体 机器人 自动化' },
      { emoji: '🧠', keywords: 'brain think model llm 模型 思考 记忆' },
      { emoji: '📡', keywords: 'api signal stream network 接口 推送 监控' },
      { emoji: '🔌', keywords: 'plug mcp connect 接入 集成 插件' },
      { emoji: '🔐', keywords: 'lock auth key token 认证 密钥 登录' },
      { emoji: '🧱', keywords: 'infra brick core 架构 基础 底层' },
      { emoji: '🌿', keywords: 'git branch tree 分支 仓库 代码树' },
      { emoji: '🔀', keywords: 'merge diff sync 合并 同步 路由' },
      { emoji: '📋', keywords: 'list todo plan task 清单 计划 任务' },
      { emoji: '📝', keywords: 'note draft memo 草稿 记录 评审' },
      { emoji: '📁', keywords: 'folder dir 目录 文件夹 分区' },
      { emoji: '🗂️', keywords: 'index archive group 分类 索引 整理' },
      { emoji: '💾', keywords: 'save cache disk 缓存 备份 磁盘' },
      { emoji: '🖥️', keywords: 'desktop monitor screen 桌面 显示器 终端' },
      { emoji: '⌨️', keywords: 'keyboard type cli shortcut 键盘 命令行 快捷键' },
      { emoji: '🖱️', keywords: 'mouse click ui cursor 鼠标 点击 交互' },
      { emoji: '🖨️', keywords: 'printer output export 打印 导出 报表' },
      { emoji: '💿', keywords: 'cd image iso media 镜像 光盘 介质' },
      { emoji: '🧮', keywords: 'abacus compute calc math 计算 算法 算力' },
      { emoji: '🔁', keywords: 'repeat loop retry ci 循环 重试 流水线' },
      { emoji: '🔄', keywords: 'refresh sync reload 刷新 同步 轮询' },
      { emoji: '🔗', keywords: 'link url webhook chain 链接 关联 回调' },
      { emoji: '🧲', keywords: 'magnet attract hook 吸引 钩子 捕获' },
      { emoji: '🔧', keywords: 'wrench fix patch repair 修复 调试 补丁' },
      { emoji: '🔨', keywords: 'hammer build refactor 构建 改造 敲定' },
      { emoji: '🪛', keywords: 'screwdriver tune tweak 微调 螺丝刀 装配' },
      { emoji: '🔩', keywords: 'bolt nut hardware 硬件 零件 底层' },
      { emoji: '🧰', keywords: 'toolbox kit sdk utils 工具箱 套件 脚手架' },
      { emoji: '🔬', keywords: 'microscope trace profile 剖析 显微镜 诊断' },
      { emoji: '🔭', keywords: 'telescope observe monitor 观测 探索 巡检' },
      { emoji: '🧬', keywords: 'dna genome pipeline 基因 链路 演化' },
      { emoji: '🧫', keywords: 'petri sandbox staging 沙盒 预发 培育' },
      { emoji: '🌡️', keywords: 'thermometer load heat 负载 温度 压力' },
      { emoji: '⚖️', keywords: 'scale balance rule policy 平衡 规则 权重' },
      { emoji: '📐', keywords: 'ruler spec layout align 规范 尺寸 对齐' },
      { emoji: '🛰️', keywords: 'satellite edge cloud 卫星 边缘 遥测' },
      { emoji: '🛸', keywords: 'ufo beta preview lab 未知 先行 实验室' },
      { emoji: '📶', keywords: 'signal latency qos 信号 延迟 带宽' },
      { emoji: '📱', keywords: 'mobile app ios android 移动 手机 端侧' },
      { emoji: '☎️', keywords: 'phone call oncall support 电话 值班 热线' },
      { emoji: '🔋', keywords: 'battery power energy quota 电量 续航 额度' },
      { emoji: '🕹️', keywords: 'joystick control debug 操控 摇杆 模拟' },
      { emoji: '🎛️', keywords: 'knobs panel control 控制台 调参 仪表' },
      { emoji: '📟', keywords: 'pager oncall alert 寻呼 值班 告警' },
      { emoji: '📻', keywords: 'radio broadcast pubsub 广播 订阅 频道' },
    ],
  },
  {
    id: 'biz',
    zh: '办公协作',
    en: 'Business',
    icon: '📁',
    items: [
      { emoji: '💳', keywords: 'pay billing charge 计费 支付 扣费' },
      { emoji: '💰', keywords: 'money fund settle 资金 结算 账单' },
      { emoji: '📈', keywords: 'trend growth kpi 增长 趋势 指标' },
      { emoji: '🧾', keywords: 'invoice bill order 账单 发票 订单' },
      { emoji: '💬', keywords: 'chat message im 对话 沟通 群聊' },
      { emoji: '📣', keywords: 'notice announce 公告 汇报 通知' },
      { emoji: '👥', keywords: 'team group member 团队 小组 协作' },
      { emoji: '🏢', keywords: 'corp company org 公司 企业 部门' },
      { emoji: '📅', keywords: 'calendar schedule 日程 排期 会议' },
      { emoji: '⏰', keywords: 'cron timer schedule 定时 提醒 巡检' },
      { emoji: '📌', keywords: 'pin top important 置顶 固定 重要' },
      { emoji: '🔖', keywords: 'bookmark tag mark 书签 标记 收藏' },
      { emoji: '🏷️', keywords: 'label tag price 标签 价格 规格' },
      { emoji: '✉️', keywords: 'mail email inbox 邮件 邮箱 收件' },
      { emoji: '🔔', keywords: 'alert bell notify 通知 提醒 告警' },
      { emoji: '🎓', keywords: 'learn study guide 学习 教程 调研' },
      { emoji: '📂', keywords: 'open folder workspace 目录 打开 空间' },
      { emoji: '📆', keywords: 'date sprint milestone 迭代 里程碑 日期' },
      { emoji: '🗓️', keywords: 'planner roadmap quarter 规划 路线图 排班' },
      { emoji: '📇', keywords: 'contacts directory index 通讯录 名片 索引' },
      { emoji: '📉', keywords: 'decline cost drop 降本 下降 波动' },
      { emoji: '📄', keywords: 'page doc file spec 文档 页面 方案' },
      { emoji: '📃', keywords: 'contract scroll license 合同 协议 条款' },
      { emoji: '📑', keywords: 'tabs summary outline 摘要 大纲 书签页' },
      { emoji: '🗒️', keywords: 'notepad minutes meeting 纪要 便签 备忘' },
      { emoji: '📰', keywords: 'news digest weekly 日报 周报 资讯' },
      { emoji: '📓', keywords: 'notebook journal log 日志 手册 笔记本' },
      { emoji: '📔', keywords: 'manual handbook sop 手册 流程 指南' },
      { emoji: '📒', keywords: 'ledger account audit 台账 账本 审计' },
      { emoji: '📕', keywords: 'redbook rule spec 红皮书 规范 必读' },
      { emoji: '📗', keywords: 'greenbook guide onboarding 入门 指南 绿皮书' },
      { emoji: '📘', keywords: 'bluebook api manual 蓝皮书 参考 文档' },
      { emoji: '📙', keywords: 'orangebook playbook 剧本 排障 演练' },
      { emoji: '🗃️', keywords: 'archive box records 归档 档案 历史' },
      { emoji: '🗳️', keywords: 'vote poll decision 投票 决策 评审' },
      { emoji: '📎', keywords: 'paperclip attach file 附件 关联 夹子' },
      { emoji: '🖇️', keywords: 'clips bundle group 组合 附件 绑定' },
      { emoji: '✂️', keywords: 'scissors cut trim split 裁剪 拆分 精简' },
      { emoji: '🗑️', keywords: 'trash clean cleanup 清理 回收 废弃' },
      { emoji: '📏', keywords: 'measure metric sla 尺子 度量 标准' },
      { emoji: '✏️', keywords: 'pencil edit write 编辑 撰写 修改' },
      { emoji: '✒️', keywords: 'nib sign approve 签字 审批 落款' },
      { emoji: '🖋️', keywords: 'fountain pen author 写作 专栏 定稿' },
      { emoji: '🖊️', keywords: 'pen review comment 批注 评论 审阅' },
      { emoji: '🔑', keywords: 'key access secret 钥匙 秘钥 权限' },
      { emoji: '🗝️', keywords: 'oldkey legacy vault 遗留 密钥 保险库' },
      { emoji: '🔒', keywords: 'locked private freeze 锁定 私有 冻结' },
      { emoji: '🔓', keywords: 'unlocked open public 解锁 公开 放行' },
      { emoji: '🪙', keywords: 'coin credit token quota 积分 额度 代币' },
      { emoji: '💵', keywords: 'dollar usd budget 美元 预算 费用' },
      { emoji: '💴', keywords: 'yen rmb cny cost 人民币 成本 报价' },
      { emoji: '💶', keywords: 'euro eur billing 欧元 跨境 计价' },
      { emoji: '💷', keywords: 'pound gbp finance 英镑 财务 汇率' },
      { emoji: '🏦', keywords: 'bank treasury settle 银行 对公 清算' },
      { emoji: '💹', keywords: 'market stock revenue 营收 行情 收益' },
      { emoji: '🛒', keywords: 'cart mall order buy 商城 采购 下单' },
      { emoji: '📧', keywords: 'email send smtp 邮件 发送 抄送' },
      { emoji: '📨', keywords: 'incoming reply message 收信 回复 来信' },
      { emoji: '📩', keywords: 'download receive inbox 接收 通知 投递' },
      { emoji: '📤', keywords: 'outbox publish upload 发件 上传 推送' },
      { emoji: '📥', keywords: 'inbox triage collect 收件箱 分诊 收集' },
      { emoji: '📮', keywords: 'postbox feedback submit 反馈 投递 邮箱' },
      { emoji: '📢', keywords: 'loudspeaker broadcast 广播 宣贯 通知' },
      { emoji: '🔕', keywords: 'mute quiet silent 静音 免打扰 忽略' },
    ],
  },
  {
    id: 'mood',
    zh: '标记灵感',
    en: 'Markers',
    icon: '💡',
    items: [
      { emoji: '💡', keywords: 'idea tip light 想法 方案 创意' },
      { emoji: '⭐', keywords: 'star favorite 标星 精选 重要' },
      { emoji: '❤️', keywords: 'heart love like 喜欢 关注 核心' },
      { emoji: '✅', keywords: 'done check ok 完成 通过 已验收' },
      { emoji: '⏳', keywords: 'wait pending queue 等待 排队 待处理' },
      { emoji: '🚨', keywords: 'alarm error incident 故障 紧急 线上' },
      { emoji: '🎉', keywords: 'party done launch 庆祝 发布 里程碑' },
      { emoji: '🏆', keywords: 'trophy award best 成果 优胜 目标' },
      { emoji: '🎨', keywords: 'design ui style 设计 界面 美化' },
      { emoji: '🌈', keywords: 'prism color theme 主题 配色 光学' },
      { emoji: '🌴', keywords: 'env island life 环境 个人 生活' },
      { emoji: '🏠', keywords: 'home local repo 本地 主仓 个人' },
      { emoji: '💎', keywords: 'gem quality core 精品 核心 资产' },
      { emoji: '🧭', keywords: 'compass nav guide 导航 路线 规划' },
      { emoji: '🪐', keywords: 'space universe 空间 沙盒 探索' },
      { emoji: '🧸', keywords: 'pet sidecar cute 个人 趣味 周边' },
      { emoji: '🌟', keywords: 'glow star highlight 亮点 推荐 闪耀' },
      { emoji: '💫', keywords: 'dizzy magic orbit 魔力 流星 动态' },
      { emoji: '🎊', keywords: 'confetti celebrate 彩带 庆功 上线' },
      { emoji: '🎈', keywords: 'balloon light event 气球 活动 轻松' },
      { emoji: '🎁', keywords: 'gift bonus reward 礼物 福利 彩蛋' },
      { emoji: '🎀', keywords: 'ribbon wrap polish 蝴蝶结 精装 装饰' },
      { emoji: '🪄', keywords: 'wand magic auto 魔法 自动 生成' },
      { emoji: '🔮', keywords: 'crystal predict forecast 预测 水晶球 展望' },
      { emoji: '🥇', keywords: 'gold first p0 top 第一 优先 金牌' },
      { emoji: '🥈', keywords: 'silver second p1 第二 次优 银牌' },
      { emoji: '🥉', keywords: 'bronze third p2 第三 备选 铜牌' },
      { emoji: '🏅', keywords: 'medal honor badge 勋章 荣誉 认证' },
      { emoji: '🎖️', keywords: 'military merit award 功勋 里程碑 致敬' },
      { emoji: '👑', keywords: 'crown vip king master 皇冠 主分支 顶级' },
      { emoji: '🕯️', keywords: 'candle focus night 专注 夜间 烛光' },
      { emoji: '🏮', keywords: 'lantern festival warm 灯笼 节日 暖色' },
    ],
  },
  {
    id: 'smileys',
    zh: '表情人物',
    en: 'Smileys',
    icon: '😀',
    items: [
      { emoji: '😀', keywords: 'grin smile happy 开心 微笑 笑脸' },
      { emoji: '😃', keywords: 'smiley joy glad 愉快 高兴 笑' },
      { emoji: '😄', keywords: 'smile laugh happy 大笑 快乐 喜悦' },
      { emoji: '😁', keywords: 'beaming grin teeth 露齿笑 得意 开心' },
      { emoji: '😆', keywords: 'laughing haha funny 哈哈 爆笑 爽朗' },
      { emoji: '😅', keywords: 'sweat smile relief 尴尬 苦笑 汗颜' },
      { emoji: '😂', keywords: 'joy tears lol 笑哭 破涕为笑 搞笑' },
      { emoji: '🤣', keywords: 'rofl laugh funny 笑翻 狂笑 爆笑' },
      { emoji: '😊', keywords: 'blush warm smile 微笑 温和 友善' },
      { emoji: '😇', keywords: 'angel innocent good 天使 乖巧 善良' },
      { emoji: '🙂', keywords: 'slight smile ok 微笑 礼貌 淡定' },
      { emoji: '🙃', keywords: 'upside down ironic 倒笑 无奈 调侃' },
      { emoji: '😉', keywords: 'wink hint playful 眨眼 暗示 俏皮' },
      { emoji: '😌', keywords: 'relieved calm peace 安心 放松 舒心' },
      { emoji: '😍', keywords: 'heart eyes love 喜爱 花痴 惊艳' },
      { emoji: '🥰', keywords: 'smiling hearts adore 喜欢 温暖 宠爱' },
      { emoji: '😘', keywords: 'kiss thank love 飞吻 感谢 亲切' },
      { emoji: '😋', keywords: 'yum delicious tasty 馋 美味 享受' },
      { emoji: '😛', keywords: 'tongue playful joke 吐舌 调皮 玩笑' },
      { emoji: '😜', keywords: 'wink tongue crazy 鬼脸 顽皮 搞怪' },
      { emoji: '🤪', keywords: 'zany goofy wild 疯癫 滑稽 放飞' },
      { emoji: '🤨', keywords: 'raised eyebrow doubt 挑眉 怀疑 审视' },
      { emoji: '🧐', keywords: 'monocle inspect audit 仔细 审查 探究' },
      { emoji: '🤓', keywords: 'nerd geek study 极客 书呆子 钻研' },
      { emoji: '😎', keywords: 'cool sunglasses pro 酷 墨镜 大佬' },
      { emoji: '🥸', keywords: 'disguise incognito mask 伪装 匿名 隐藏' },
      { emoji: '🤩', keywords: 'star struck wow amazing 星星眼 惊叹 崇拜' },
      { emoji: '🥳', keywords: 'party celebrate hooray 派对 庆祝 狂欢' },
      { emoji: '😏', keywords: 'smirk confident clever 坏笑 自信 机智' },
      { emoji: '😒', keywords: 'unamused meh bored 无语 嫌弃 郁闷' },
      { emoji: '😔', keywords: 'pensive sad down 失落 叹气 沉思' },
      { emoji: '😟', keywords: 'worried concern anxious 担心 忧虑 焦虑' },
      { emoji: '😕', keywords: 'confused unsure puzzle 困惑 疑惑 不解' },
      { emoji: '🙁', keywords: 'frown unhappy sad 皱眉 不开心 遗憾' },
      { emoji: '😣', keywords: 'persevere struggle hard 咬牙 坚持 痛苦' },
      { emoji: '😖', keywords: 'confounded frustrated 纠结 难受 崩溃' },
      { emoji: '😫', keywords: 'tired exhausted weary 累 疲惫 崩溃' },
      { emoji: '😩', keywords: 'weary sigh tired 叹气 疲倦 无力' },
      { emoji: '🥺', keywords: 'pleading puppy eyes 委屈 拜托 可怜' },
      { emoji: '😢', keywords: 'cry tear sad 流泪 难过 伤心' },
      { emoji: '😭', keywords: 'sob loud cry 大哭 破防 泪目' },
      { emoji: '😤', keywords: 'triumph huff steam 哼 得意 傲娇' },
      { emoji: '😠', keywords: 'angry mad upset 生气 愤怒 不满' },
      { emoji: '😡', keywords: 'rage furious error 暴怒 怒火 抓狂' },
      { emoji: '🤯', keywords: 'mind blown shocked 炸裂 震惊 醍醐灌顶' },
      { emoji: '😳', keywords: 'flushed shy oops 脸红 尴尬 吃惊' },
      { emoji: '🥵', keywords: 'hot overload burn 过热 燥热 高温' },
      { emoji: '🥶', keywords: 'cold freeze chill 冰冷 冻结 冷静' },
      { emoji: '😱', keywords: 'scream panic horror 惊恐 吓死 意外' },
      { emoji: '😨', keywords: 'fearful nervous scared 害怕 紧张 忐忑' },
      { emoji: '🤔', keywords: 'thinking hmm ponder 思考 琢磨 考虑' },
      { emoji: '🫣', keywords: 'peeking shy watch 偷看 捂眼 害羞' },
      { emoji: '🫡', keywords: 'salute respect yes sir 致敬 收到 敬礼' },
      { emoji: '🤫', keywords: 'shush quiet secret 嘘 保密 安静' },
      { emoji: '🤭', keywords: 'giggle oops cover 偷笑 捂嘴 哎呀' },
      { emoji: '🥱', keywords: 'yawn sleepy boring 哈欠 犯困 无聊' },
      { emoji: '😴', keywords: 'sleep zzz idle rest 睡觉 休眠 挂机' },
      { emoji: '😵', keywords: 'dizzy crash stun 晕 眩晕 宕机' },
      { emoji: '🤐', keywords: 'zipper mouth mute 闭嘴 封口 保密' },
      { emoji: '🤒', keywords: 'sick fever ill 生病 异常 故障' },
      { emoji: '😷', keywords: 'mask isolate safe 口罩 隔离 防护' },
      { emoji: '🤠', keywords: 'cowboy wild pioneer 牛仔 开拓 侠客' },
      { emoji: '🤡', keywords: 'clown joke funny 小丑 整活 搞笑' },
      { emoji: '👻', keywords: 'ghost stealth phantom 幽灵 隐身 灵异' },
      { emoji: '💀', keywords: 'skull dead fatal 骷髅 崩溃 致命' },
      { emoji: '👽', keywords: 'alien weird outer 外星人 奇特 探索' },
      { emoji: '👾', keywords: 'monster retro game 像素 怪兽 游戏' },
      { emoji: '🤝', keywords: 'handshake deal collab 合作 握手 达成' },
      { emoji: '👍', keywords: 'thumbs up ok approve 点赞 同意 很好' },
      { emoji: '👎', keywords: 'thumbs down reject 反对 驳回 不行' },
      { emoji: '👏', keywords: 'clap bravo applause 鼓掌 称赞 厉害' },
      { emoji: '🙌', keywords: 'hands celebrate yay 欢呼 万岁 太棒了' },
      { emoji: '🫶', keywords: 'heart hands care 比心 感谢 暖心' },
      { emoji: '🙏', keywords: 'pray please thanks 拜托 感谢 祈祷' },
      { emoji: '💪', keywords: 'muscle strong power 加油 力量 硬核' },
      { emoji: '👀', keywords: 'eyes watch review 关注 查看 围观' },
      { emoji: '👤', keywords: 'user profile account 用户 个人 账号' },
      { emoji: '🧑‍💻', keywords: 'developer coder engineer 程序员 研发 工程师' },
      { emoji: '🧑‍🎨', keywords: 'designer artist ui 设计师 美术 创意' },
      { emoji: '🧑‍🔬', keywords: 'scientist researcher qa 研究员 科学家 评测' },
    ],
  },
  {
    id: 'nature',
    zh: '自然动物',
    en: 'Nature',
    icon: '🌿',
    items: [
      { emoji: '🌱', keywords: 'seedling sprout init 嫩芽 孵化 起步' },
      { emoji: '🍀', keywords: 'clover lucky four leaf 幸运 四叶草 顺利' },
      { emoji: '🎍', keywords: 'bamboo zen clean 竹子 节节高 清新' },
      { emoji: '🎋', keywords: 'tanabata wish tree 许愿 竹枝 祈愿' },
      { emoji: '🍃', keywords: 'leaf wind fresh 绿叶 轻量 清风' },
      { emoji: '🍂', keywords: 'fallen leaf autumn 落叶 秋天 沉淀' },
      { emoji: '🍁', keywords: 'maple leaf canada 枫叶 红叶 金秋' },
      { emoji: '🌾', keywords: 'rice harvest grain 稻穗 丰收 收获' },
      { emoji: '🌺', keywords: 'hibiscus flower bloom 扶桑 花朵 绽放' },
      { emoji: '🌻', keywords: 'sunflower sunny bright 向日葵 阳光 积极' },
      { emoji: '🌼', keywords: 'blossom daisy fresh 雏菊 小花 清新' },
      { emoji: '🌷', keywords: 'tulip spring elegant 郁金香 春天 优雅' },
      { emoji: '🥀', keywords: 'wilted deprecated old 枯萎 过期 废弃' },
      { emoji: '🌹', keywords: 'rose classic romance 玫瑰 经典 浪漫' },
      { emoji: '🪷', keywords: 'lotus calm zen 莲花 静心 纯净' },
      { emoji: '🌸', keywords: 'cherry blossom sakura 樱花 春日 粉色' },
      { emoji: '💐', keywords: 'bouquet thanks honor 花束 致谢 祝贺' },
      { emoji: '🌲', keywords: 'evergreen pine tree 松树 常青 稳定' },
      { emoji: '🌳', keywords: 'tree forest growth 大树 森林 成长' },
      { emoji: '🌵', keywords: 'cactus resilient dry 仙人掌 顽强 抗压' },
      { emoji: '☀️', keywords: 'sun bright clear day 太阳 晴朗 白天' },
      { emoji: '🌤️', keywords: 'partly sunny mild 晴转多云 温和 舒爽' },
      { emoji: '⛅', keywords: 'cloud sun hybrid 云朵 多云 混合云' },
      { emoji: '🌧️', keywords: 'rain cloud drizzle 下雨 阴雨 冷静' },
      { emoji: '⛈️', keywords: 'storm thunder alert 雷暴 风暴 强告警' },
      { emoji: '🌩️', keywords: 'lightning cloud strike 闪电 雷击 突发' },
      { emoji: '❄️', keywords: 'snowflake cold freeze 雪花 冻结 缓存' },
      { emoji: '☃️', keywords: 'snowman winter fun 雪人 冬天 趣味' },
      { emoji: '🌊', keywords: 'wave flow stream sea 海浪 流量 潮流' },
      { emoji: '💧', keywords: 'droplet water pure 水滴 精简 纯净' },
      { emoji: '🌙', keywords: 'moon night dark mode 月亮 夜间 深色' },
      { emoji: '☄️', keywords: 'comet fast impact 彗星 冲击 飞速' },
      { emoji: '🌍', keywords: 'earth world global 地球 全球 国际' },
      { emoji: '🐶', keywords: 'dog puppy loyal 狗 小狗 忠诚' },
      { emoji: '🐱', keywords: 'cat kitty meow 猫 猫咪 萌宠' },
      { emoji: '🐭', keywords: 'mouse small quick 鼠 小巧 敏捷' },
      { emoji: '🐹', keywords: 'hamster cute stash 仓鼠 囤货 可爱' },
      { emoji: '🐰', keywords: 'rabbit bunny fast 兔子 敏捷 可爱' },
      { emoji: '🦊', keywords: 'fox clever agile 狐狸 机敏 灵巧' },
      { emoji: '🐻', keywords: 'bear steady strong 熊 稳重 憨厚' },
      { emoji: '🐼', keywords: 'panda cute china 熊猫 国宝 萌' },
      { emoji: '🐨', keywords: 'koala chill relaxed 考拉 悠闲 佛系' },
      { emoji: '🐯', keywords: 'tiger bold power 老虎 猛虎 强力' },
      { emoji: '🦁', keywords: 'lion brave leader 狮子 领袖 霸气' },
      { emoji: '🐮', keywords: 'cow steady solid 牛 稳健 踏实' },
      { emoji: '🐷', keywords: 'pig cute fun 猪 可爱 轻松' },
      { emoji: '🐸', keywords: 'frog leap jump 青蛙 跳跃 敏捷' },
      { emoji: '🐵', keywords: 'monkey playful smart 猴子 机灵 活泼' },
      { emoji: '🐔', keywords: 'chicken early morning 鸡 早起 晨会' },
      { emoji: '🐧', keywords: 'penguin linux oss 企鹅 开源 系统' },
      { emoji: '🐦', keywords: 'bird tweet swift 小鸟 轻快 消息' },
      { emoji: '🦅', keywords: 'eagle vision sharp 雄鹰 洞察 俯瞰' },
      { emoji: '🦉', keywords: 'owl wise night 猫头鹰 智慧 夜猫' },
      { emoji: '🦆', keywords: 'duck debug rubber 鸭子 橡皮鸭 排查' },
      { emoji: '🐝', keywords: 'bee busy hive worker 蜜蜂 勤劳 集群' },
      { emoji: '🦋', keywords: 'butterfly transform 蝴蝶 蜕变 美化' },
      { emoji: '🐞', keywords: 'ladybug bug beetle 瓢虫 捉虫 测试' },
      { emoji: '🐢', keywords: 'turtle slow steady 乌龟 慢查询 稳定' },
      { emoji: '🐍', keywords: 'snake python script 蛇 脚本 语言' },
      { emoji: '🐙', keywords: 'octopus multi async 章鱼 并发 多线程' },
      { emoji: '🐳', keywords: 'whale docker container 鲸鱼 容器 集群' },
      { emoji: '🐬', keywords: 'dolphin smart mysql 海豚 聪明 数据库' },
      { emoji: '🦈', keywords: 'shark sharp fast 鲨鱼 抓包 犀利' },
      { emoji: '🦄', keywords: 'unicorn startup rare 独角兽 稀有 创新' },
    ],
  },
  {
    id: 'food',
    zh: '饮食生活',
    en: 'Food',
    icon: '☕',
    items: [
      { emoji: '☕', keywords: 'coffee java break 咖啡 提神 休息' },
      { emoji: '🍵', keywords: 'tea green calm 茶 绿茶 静思' },
      { emoji: '🧋', keywords: 'boba milk tea 奶茶 快乐水 下午茶' },
      { emoji: '🧃', keywords: 'juice box fresh 果汁 饮品 清爽' },
      { emoji: '🍺', keywords: 'beer brew homebrew 啤酒 酿造 聚会' },
      { emoji: '🍻', keywords: 'cheers team celebrate 干杯 团建 庆祝' },
      { emoji: '🥂', keywords: 'champagne toast launch 香槟 庆功 举杯' },
      { emoji: '🍷', keywords: 'wine evening relax 红酒 晚间 优雅' },
      { emoji: '🥃', keywords: 'whiskey amber classic 威士忌 醇厚 经典' },
      { emoji: '🍸', keywords: 'cocktail mix blend 鸡尾酒 调制 融合' },
      { emoji: '🍹', keywords: 'tropical drink chill 热带 饮品 度假' },
      { emoji: '🧊', keywords: 'ice cube cool cold 冰块 冷静 冻结' },
      { emoji: '🍎', keywords: 'apple macos fruit 苹果 水果 桌面' },
      { emoji: '🍐', keywords: 'pear fresh fruit 梨 清脆 水果' },
      { emoji: '🍊', keywords: 'orange citrus warm 橘子 橙子 活力' },
      { emoji: '🍋', keywords: 'lemon fresh sour 柠檬 清新 酸爽' },
      { emoji: '🍌', keywords: 'banana nano energy 香蕉 能量 水果' },
      { emoji: '🍉', keywords: 'watermelon summer fun 西瓜 夏天 吃瓜' },
      { emoji: '🍇', keywords: 'grapes cluster purple 葡萄 紫色 集群' },
      { emoji: '🍓', keywords: 'strawberry sweet red 草莓 甜美 红色' },
      { emoji: '🫐', keywords: 'blueberry berry blue 蓝莓 蓝色 精致' },
      { emoji: '🍒', keywords: 'cherry pick git 樱桃 摘取 精选' },
      { emoji: '🍑', keywords: 'peach soft pink 桃子 柔和 粉色' },
      { emoji: '🥭', keywords: 'mango tropical sweet 芒果 热带 鲜亮' },
      { emoji: '🍍', keywords: 'pineapple bright fun 菠萝 亮黄 热带' },
      { emoji: '🥥', keywords: 'coconut clean shell 椰子 清爽 外壳' },
      { emoji: '🥝', keywords: 'kiwi green fresh 猕猴桃 绿色 清新' },
      { emoji: '🍅', keywords: 'tomato pomodoro focus 番茄 专注 计时' },
      { emoji: '🥑', keywords: 'avocado health green 牛油果 健康 轻食' },
      { emoji: '🥐', keywords: 'croissant morning bake 可颂 早餐 烘焙' },
      { emoji: '🍞', keywords: 'bread toast basic 面包 吐司 日常' },
      { emoji: '🧀', keywords: 'cheese rich snack 奶酪 芝士 零食' },
      { emoji: '🍕', keywords: 'pizza team slice 披萨 团队 加餐' },
      { emoji: '🍔', keywords: 'burger menu fast 汉堡 菜单 快餐' },
      { emoji: '🍟', keywords: 'fries snack casual 薯条 零食 轻松' },
      { emoji: '🌭', keywords: 'hotdog quick bite 热狗 快餐 简餐' },
      { emoji: '🌮', keywords: 'taco spicy wrap 塔可 卷饼 风味' },
      { emoji: '🍜', keywords: 'ramen noodles warm 拉面 面条 宵夜' },
      { emoji: '🍣', keywords: 'sushi craft neat 寿司 精致 匠心' },
      { emoji: '🍱', keywords: 'bento box layout 便当 盒饭 布局' },
      { emoji: '🥟', keywords: 'dumpling warm home 饺子 团圆 美食' },
      { emoji: '🍰', keywords: 'cake slice treat 蛋糕 甜点 奖励' },
      { emoji: '🎂', keywords: 'birthday milestone 生日 周年 纪念' },
      { emoji: '🧁', keywords: 'cupcake sweet small 纸杯蛋糕 甜品 精致' },
      { emoji: '🍩', keywords: 'donut ring snack 甜甜圈 圆环 零食' },
      { emoji: '🍪', keywords: 'cookie web session 饼干 缓存 会话' },
      { emoji: '🍫', keywords: 'chocolate energy bar 巧克力 能量 补给' },
      { emoji: '🍯', keywords: 'honey pot sweet 蜂蜜 蜜罐 甜润' },
    ],
  },
  {
    id: 'activities',
    zh: '创意娱乐',
    en: 'Activities',
    icon: '🎮',
    items: [
      { emoji: '🖌️', keywords: 'paintbrush style theme 画笔 样式 绘制' },
      { emoji: '🖍️', keywords: 'crayon sketch draft 蜡笔 草图 涂鸦' },
      { emoji: '🎭', keywords: 'theater persona role 戏剧 角色 面具' },
      { emoji: '🎬', keywords: 'clapper video demo 视频 演示 录制' },
      { emoji: '🎤', keywords: 'mic speech voice talk 麦克风 语音 演讲' },
      { emoji: '🎧', keywords: 'headphone audio focus 耳机 音频 专注' },
      { emoji: '🎼', keywords: 'score music compose 乐谱 编排 节奏' },
      { emoji: '🎹', keywords: 'piano keys synth 钢琴 键盘 合成' },
      { emoji: '🥁', keywords: 'drum beat rhythm 鼓点 节奏 推进' },
      { emoji: '🎸', keywords: 'guitar rock solo 吉他 摇滚 激情' },
      { emoji: '🎻', keywords: 'violin classic string 小提琴 古典 弦乐' },
      { emoji: '🎷', keywords: 'saxophone jazz smooth 萨克斯 爵士 流畅' },
      { emoji: '🎺', keywords: 'trumpet announce fanfare 小号 号角 宣告' },
      { emoji: '📷', keywords: 'camera photo capture 相机 拍照 截图' },
      { emoji: '📸', keywords: 'snapshot screenshot 抓拍 截屏 快照' },
      { emoji: '🎥', keywords: 'movie record stream 摄像 录像 直播' },
      { emoji: '🎞️', keywords: 'film frames replay 胶片 回放 帧' },
      { emoji: '📺', keywords: 'tv screen dashboard 电视 大屏 看板' },
      { emoji: '🎲', keywords: 'dice random sample 骰子 随机 抽样' },
      { emoji: '♟️', keywords: 'chess strategy plan 棋局 策略 博弈' },
      { emoji: '🎳', keywords: 'bowling strike clean 保龄球 全中 击破' },
      { emoji: '🎮', keywords: 'gamepad play game 手柄 游戏 互动' },
      { emoji: '🎰', keywords: 'slot jackpot luck 抽奖 概率 运气' },
      { emoji: '⚽', keywords: 'soccer football sport 足球 运动 团队' },
      { emoji: '🏀', keywords: 'basketball dunk sport 篮球 投篮 运动' },
      { emoji: '🏈', keywords: 'football sprint tackle 橄榄球 冲刺 推进' },
      { emoji: '⚾', keywords: 'baseball pitch hit 棒球 击球 节奏' },
      { emoji: '🎾', keywords: 'tennis rally fast 网球 对打 敏捷' },
      { emoji: '🏐', keywords: 'volleyball relay team 排球 接力 配合' },
      { emoji: '🏓', keywords: 'pingpong echo latency 乒乓 回声 往返' },
      { emoji: '🏸', keywords: 'badminton agile sport 羽毛球 轻盈 运动' },
      { emoji: '🥊', keywords: 'boxing fight challenge 拳击 攻坚 对抗' },
      { emoji: '🏋️', keywords: 'lift heavy benchmark 举重 压测 负重' },
      { emoji: '🚴', keywords: 'cycling sprint pace 骑行 迭代 节奏' },
      { emoji: '🏊', keywords: 'swim flow smooth 游泳 顺畅 泳道' },
      { emoji: '⛷️', keywords: 'ski fast glide 滑雪 滑行 疾驰' },
      { emoji: '🧗', keywords: 'climb summit goal 攀岩 登顶 突破' },
      { emoji: '🧘', keywords: 'meditate zen calm 冥想 禅意 专注' },
      { emoji: '🎡', keywords: 'ferris wheel cycle 摩天轮 轮转 视野' },
      { emoji: '🎢', keywords: 'rollercoaster spike 过山车 波动 峰值' },
    ],
  },
  {
    id: 'travel',
    zh: '地点出行',
    en: 'Travel',
    icon: '🗺️',
    items: [
      { emoji: '🏡', keywords: 'garden house cozy 小屋 个人 温馨' },
      { emoji: '🏬', keywords: 'store mall center 商场 中心 平台' },
      { emoji: '🏭', keywords: 'factory build worker 工厂 产线 生成' },
      { emoji: '🏛️', keywords: 'museum classic pillar 殿堂 架构 经典' },
      { emoji: '🏰', keywords: 'castle fortress guard 城堡 堡垒 守护' },
      { emoji: '🏯', keywords: 'japanese castle tower 城楼 塔楼 基地' },
      { emoji: '🗼', keywords: 'tower beacon signal 铁塔 信号 地标' },
      { emoji: '🗽', keywords: 'liberty statue icon 雕像 地标 自由' },
      { emoji: '🏟️', keywords: 'stadium arena large 体育场 竞技 压测' },
      { emoji: '🏥', keywords: 'hospital health triage 医院 健康 诊断' },
      { emoji: '🏫', keywords: 'school academy train 学校 学院 培训' },
      { emoji: '🏪', keywords: 'shop 24h always on 便利店 全天候 服务' },
      { emoji: '🏨', keywords: 'hotel stay trip 酒店 差旅 驻场' },
      { emoji: '⛺', keywords: 'tent camp base 帐篷 营地 临时' },
      { emoji: '🏕️', keywords: 'camping outdoor base 露营 户外 基地' },
      { emoji: '🏖️', keywords: 'beach vacation relax 海滩 休假 放松' },
      { emoji: '🏝️', keywords: 'island isolated sandbox 孤岛 隔离 独立' },
      { emoji: '🏜️', keywords: 'desert dry sparse 沙漠 荒漠 稀疏' },
      { emoji: '🏔️', keywords: 'snow mountain peak 雪山 高峰 挑战' },
      { emoji: '⛰️', keywords: 'mountain climb stable 山峰 稳固 攀登' },
      { emoji: '🌋', keywords: 'volcano erupt alert 火山 爆发 危机' },
      { emoji: '🗻', keywords: 'fuji mountain zen 富士山 静谧 标志' },
      { emoji: '🚗', keywords: 'car drive commute 汽车 出行 通勤' },
      { emoji: '🚕', keywords: 'taxi dispatch ride 出租 调度 快车' },
      { emoji: '🚙', keywords: 'suv utility travel 越野 实用 远行' },
      { emoji: '🚌', keywords: 'bus event queue batch 公交 总线 批处理' },
      { emoji: '🏎️', keywords: 'racecar turbo perf 赛车 极速 性能' },
      { emoji: '🚑', keywords: 'ambulance hotfix rescue 救护 抢修 急救' },
      { emoji: '🚒', keywords: 'firetruck incident fix 消防 救火 止损' },
      { emoji: '🚓', keywords: 'police patrol audit 警车 巡检 稽核' },
      { emoji: '🚲', keywords: 'bike light eco green 自行车 轻量 环保' },
      { emoji: '🛵', keywords: 'scooter nimble fast 摩托 灵活 快捷' },
      { emoji: '🚂', keywords: 'train engine pipeline 火车 引擎 列车' },
      { emoji: '🚄', keywords: 'bullet train express 高铁 专线 疾速' },
      { emoji: '🚇', keywords: 'metro tunnel subway 地铁 通道 专线' },
      { emoji: '✈️', keywords: 'airplane deploy flight 飞机 跨区 远程' },
      { emoji: '🚁', keywords: 'helicopter overview 直升机 俯瞰 机动' },
      { emoji: '⛵', keywords: 'sailboat cruise sail 帆船 启航 探索' },
      { emoji: '🚢', keywords: 'ship release cargo 轮船 交付 发货' },
      { emoji: '🗺️', keywords: 'map architecture atlas 地图 全景 拓扑' },
    ],
  },
  {
    id: 'symbols',
    zh: '符号色标',
    en: 'Symbols',
    icon: '🔴',
    items: [
      { emoji: '🧡', keywords: 'orange heart warm 橙心 温暖 关注' },
      { emoji: '💛', keywords: 'yellow heart bright 黄心 活力 喜爱' },
      { emoji: '💚', keywords: 'green heart healthy 绿心 健康 环保' },
      { emoji: '💙', keywords: 'blue heart trust 蓝心 信任 冷静' },
      { emoji: '💜', keywords: 'purple heart creative 紫心 灵感 独特' },
      { emoji: '🖤', keywords: 'black heart dark 黑心 极简 暗黑' },
      { emoji: '🤍', keywords: 'white heart pure 白心 纯净 留白' },
      { emoji: '🤎', keywords: 'brown heart earth 棕心 大地 沉稳' },
      { emoji: '💔', keywords: 'broken heart fail 碎心 失败 断开' },
      { emoji: '💕', keywords: 'two hearts pair 双心 结对 亲密' },
      { emoji: '💞', keywords: 'revolving hearts sync 旋转心 联动 共鸣' },
      { emoji: '💓', keywords: 'heartbeat pulse alive 心跳 探活 健康' },
      { emoji: '💗', keywords: 'growing heart boost 递增 增强 喜爱' },
      { emoji: '💖', keywords: 'sparkling heart shine 闪耀 精选 心动' },
      { emoji: '💘', keywords: 'arrow heart hit 命中 精准 击中' },
      { emoji: '💝', keywords: 'ribbon heart gift 礼盒 心意 专属' },
      { emoji: '🔴', keywords: 'red dot p0 error high 红点 紧急 高优' },
      { emoji: '🟠', keywords: 'orange dot p1 warn 橙点 警告 中优' },
      { emoji: '🟡', keywords: 'yellow dot pending 黄点 待定 关注' },
      { emoji: '🟢', keywords: 'green dot ok online 绿点 正常 在线' },
      { emoji: '🔵', keywords: 'blue dot info active 蓝点 信息 进行中' },
      { emoji: '🟣', keywords: 'purple dot feature 紫点 特性 专题' },
      { emoji: '⚫', keywords: 'black dot closed 暗点 归档 关闭' },
      { emoji: '⚪', keywords: 'white dot blank empty 白点 空置 待分配' },
      { emoji: '🟤', keywords: 'brown dot legacy 棕点 历史 沉淀' },
      { emoji: '🟥', keywords: 'red square block 红块 阻断 严重' },
      { emoji: '🟧', keywords: 'orange square tag 橙块 标记 提醒' },
      { emoji: '🟨', keywords: 'yellow square note 黄块 备忘 提示' },
      { emoji: '🟩', keywords: 'green square pass 绿块 通过 达标' },
      { emoji: '🟦', keywords: 'blue square module 蓝块 模块 基准' },
      { emoji: '🟪', keywords: 'purple square lab 紫块 实验 方案' },
      { emoji: '⬛', keywords: 'black square dark 黑块 深色 禁用' },
      { emoji: '⬜', keywords: 'white square light 白块 浅色 占位' },
      { emoji: '🔶', keywords: 'orange diamond key 橙菱形 重点 节点' },
      { emoji: '🔷', keywords: 'blue diamond node 蓝菱形 关键 节点' },
      { emoji: '🔸', keywords: 'small orange dot 小橙菱 子项 分支' },
      { emoji: '🔹', keywords: 'small blue dot 小蓝菱 子项 条目' },
      { emoji: '🔺', keywords: 'red triangle up 红三角 上升 提示' },
      { emoji: '🔻', keywords: 'red triangle down 倒三角 下降 警示' },
      { emoji: '💥', keywords: 'boom crash impact 爆炸 崩溃 冲击' },
      { emoji: '💢', keywords: 'anger conflict clash 冲突 报错 暴躁' },
      { emoji: '💨', keywords: 'dash fast speed 疾风 极速 逃逸' },
      { emoji: '💦', keywords: 'sweat effort hard 汗水 努力 奔波' },
      { emoji: '💤', keywords: 'zzz sleep idle 休眠 待机 静默' },
      { emoji: '💭', keywords: 'thought bubble idea 想法 思考 气泡' },
      { emoji: '☑️', keywords: 'checkbox done tick 勾选 已选 完成' },
      { emoji: '✔️', keywords: 'check mark pass 对勾 确认 通过' },
      { emoji: '❌', keywords: 'cross error cancel 叉号 错误 取消' },
      { emoji: '➕', keywords: 'plus add new 加号 新增 添加' },
      { emoji: '➖', keywords: 'minus remove sub 减号 移除 精简' },
      { emoji: '♾️', keywords: 'infinity loop forever 无限 持续 永续' },
      { emoji: '❓', keywords: 'question help faq 问号 疑问 帮助' },
      { emoji: '❗', keywords: 'exclamation notice 感叹号 重要 注意' },
      { emoji: '⚠️', keywords: 'warning caution risk 警告 风险 注意' },
      { emoji: '🚫', keywords: 'prohibited block ban 禁止 拦截 禁用' },
      { emoji: '⛔', keywords: 'no entry stop block 禁入 停止 阻断' },
      { emoji: '♻️', keywords: 'recycle refactor loop 回收 重构 复用' },
      { emoji: '🔰', keywords: 'beginner newbie start 新手 入门 引导' },
      { emoji: '🆕', keywords: 'new fresh feature 新增 特性 最新' },
      { emoji: '🆓', keywords: 'free open trial 免费 开放 试用' },
      { emoji: '🆙', keywords: 'up upgrade level 升级 提升 上移' },
      { emoji: '🆗', keywords: 'ok ready good 好的 就绪 没问题' },
      { emoji: '🚩', keywords: 'flag milestone mark 红旗 里程碑 标记' },
      { emoji: '🏁', keywords: 'checkered finish done 终点 冲线 完结' },
    ],
  },
];

const SPACE_ICON_PATHS = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"></circle><path d="m16 16 4.5 4.5"></path>',
  chevron: '<path d="m9 6 6 6-6 6"></path>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"></path>',
  folderTree: '<path d="M5 4v12a2 2 0 0 0 2 2h3M5 9h5M13 6h6v4h-6zM13 15h6v4h-6z"></path>',
  folder: '<path d="M2.5 7.2A2.7 2.7 0 0 1 5.2 4.5h3.7c.8 0 1.5.36 2 .98l.95 1.15c.26.31.64.49 1.05.49h5.9A2.7 2.7 0 0 1 21.5 9.8v7.5a2.7 2.7 0 0 1-2.7 2.7H5.2a2.7 2.7 0 0 1-2.7-2.7V7.2Z" fill="currentColor" fill-opacity="0.16" stroke="none"></path><path d="M2.5 10a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v7.3a2.7 2.7 0 0 1-2.7 2.7H5.2a2.7 2.7 0 0 1-2.7-2.7V10Z" fill="currentColor" fill-opacity="0.90" stroke="none"></path>',
  folderOpen: '<path d="M2.5 7.2A2.7 2.7 0 0 1 5.2 4.5h3.7c.8 0 1.5.36 2 .98l.95 1.15c.26.31.64.49 1.05.49h5.9A2.7 2.7 0 0 1 21.5 9.8v1.2H2.5V7.2Z" fill="currentColor" fill-opacity="0.18" stroke="none"></path><path d="M2.3 11.4A2 2 0 0 1 4.26 9.8h15.48a2 2 0 0 1 1.96 2.38l-1.1 5.65A2.7 2.7 0 0 1 17.95 20H6.05a2.7 2.7 0 0 1-2.65-2.17l-1.1-5.65Z" fill="currentColor" fill-opacity="0.92" stroke="none"></path>',
  projCube: '<path d="M12 3.2 4.5 7.4v9.2L12 20.8l7.5-4.2V7.4L12 3.2Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.65"></path><path d="M4.5 7.4 12 11.6l7.5-4.2M12 11.6v9.2" stroke="currentColor" stroke-width="1.65"></path>',
  tray: '<path d="M5 4.5A2.5 2.5 0 0 0 2.5 7v10A2.5 2.5 0 0 0 5 19.5h14a2.5 2.5 0 0 0 2.5-2.5V7A2.5 2.5 0 0 0 19 4.5H5Zm-.5 8.5V7c0-.3.2-.5.5-.5h14c.3 0 .5.2.5.5v6h-4.2a1 1 0 0 0-.88.53l-.55 1.02a1.5 1.5 0 0 1-1.32.78h-1.1a1.5 1.5 0 0 1-1.32-.78l-.55-1.02A1 1 0 0 0 8.7 13H4.5Z" fill="currentColor" stroke="none"></path>',
  bolt: '<path d="M13.5 2.5 5 13.5h6l-1 8 9-11h-6l.5-8Z" fill="currentColor" stroke="none"></path>',
  alertCircle: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-.9 4.8a.9.9 0 0 1 1.8 0v4.8a.9.9 0 0 1-1.8 0V7.8Zm.9 9a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4Z" fill="currentColor" stroke="none"></path>',
  chatBubble: '<path d="M12 3.5c-4.7 0-8.5 3.3-8.5 7.4 0 2.3 1.2 4.3 3.1 5.7-.2 1.4-.9 2.7-1.6 3.5 1.8-.1 3.6-.7 4.9-1.5.7.1 1.4.2 2.1.2 4.7 0 8.5-3.3 8.5-7.4S16.7 3.5 12 3.5Z" fill="currentColor" stroke="none"></path>',
  trayTile: '<path d="M4.5 6A2.5 2.5 0 0 1 7 3.5h10A2.5 2.5 0 0 1 19.5 6v12a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 18V6Zm3 7.5v2.8c0 .7.5 1.2 1.2 1.2h6.6c.7 0 1.2-.5 1.2-1.2v-2.8H14l-1 1.5h-2l-1-1.5H7.5Z" fill="currentColor" stroke="none"></path>',
  folderPlus: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.8l1.7 1.9h7.5A2.5 2.5 0 0 1 21 9.4v7.6a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17V7.5Z" fill="currentColor" fill-opacity="0.12"></path><path d="M12 10.5v5M9.5 13h5"></path>',
  folderMove: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.8l1.7 1.9h7.5A2.5 2.5 0 0 1 21 9.4v7.6a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17V7.5Z"></path><path d="M9.5 13h5m-2-2 2 2-2 2"></path>',
  locate: '<line x1="2.5" x2="5.3" y1="12" y2="12"></line><line x1="18.7" x2="21.5" y1="12" y2="12"></line><line x1="12" x2="12" y1="2.5" y2="5.3"></line><line x1="12" x2="12" y1="18.7" y2="21.5"></line><circle cx="12" cy="12" r="6.5"></circle><circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"></circle>',
  chatPlus: '<path d="M12 20h7a2 2 0 0 0 2-2v-7"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L11 15l-4 1 1-4 8.5-8.5Z"></path>',
  ellipsisCircle: '<circle cx="12" cy="12" r="9"></circle><circle cx="8.5" cy="12" r="1.1" fill="currentColor" stroke="none"></circle><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"></circle><circle cx="15.5" cy="12" r="1.1" fill="currentColor" stroke="none"></circle>',
  sliders: '<path d="M4 7h16M7 12h10M10 17h4"></path>',
  tileGrid: '<rect x="3.5" y="4" width="7" height="7" rx="2"></rect><rect x="13.5" y="4" width="7" height="7" rx="2"></rect><rect x="3.5" y="13.5" width="7" height="6.5" rx="2"></rect><rect x="13.5" y="13.5" width="7" height="6.5" rx="2"></rect>',
  fifoPin: '<path d="M4 7h10M4 12h7M4 17h6"></path><path d="M17 7v10m-2.5-2.5L17 17l2.5-2.5"></path>',
  shuffle: '<path d="M16 4h4v4M4 20 20 4M16 20h4v-4M14 14l6 6M4 4l6 6"></path>',
  smile: '<circle cx="12" cy="12" r="9"></circle><path d="M8.5 14.5c1 1.5 2.2 2.2 3.5 2.2s2.5-.7 3.5-2.2"></path><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"></circle><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"></circle>',
  spark: '<path d="m12 3 2.1 5.9L20 11l-5.9 2.1L12 19l-2.1-5.9L4 11l5.9-2.1Z"></path>',
  palette: '<circle cx="12" cy="12" r="9"></circle><circle cx="9.2" cy="9.5" r="1.2" fill="currentColor" stroke="none"></circle><circle cx="14.8" cy="9.5" r="1.2" fill="currentColor" stroke="none"></circle><circle cx="9.2" cy="14.5" r="1.2" fill="currentColor" stroke="none"></circle><circle cx="14.8" cy="14.5" r="1.2" fill="currentColor" stroke="none"></circle>',
  plus: '<path d="M12 5v14M5 12h14"></path>',
  edit: '<path d="M16.4 4.6a2.1 2.1 0 0 1 3 3L8.2 18.8 4.5 19.5l.7-3.7Z"></path>',
  close: '<path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"></path>',
  pin: '<path d="m9 4 6 0-1 6 3 3v2H7v-2l3-3-1-6Zm3 11v5"></path>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"></path>',
  handoff: '<path d="M9 5H4v15h12v-5M9 10h12m-4-4 4 4-4 4"></path>',
  archive: '<path d="M3 3h18v5H3zM5 8v13h14V8m-10 5h6"></path>',
  quote: '<path d="M5 7h5v6H5v-6Zm9 0h5v6h-5V7ZM10 13c0 4-2 5-5 5m14-5c0 4-2 5-5 5"></path>',
  export: '<path d="M14 3H5v18h14V8l-5-5Zm0 0v5h5M8 13h8m-8 4h6"></path>',
  arrowUp: '<path d="m18 15-6-6-6 6"></path>',
  arrowDown: '<path d="m6 9 6 6 6-6"></path>',
  expandAll: '<path d="m7 9 5-4.5L17 9M7 15l5 4.5L17 15"></path>',
  collapseAll: '<path d="M5 12h14M8 5.5 12 9.2 16 5.5M8 18.5 12 14.8 16 18.5"></path>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"></path>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"></path>',
  ptDown: '<path d="m6 9 6 6 6-6"></path>',
  ptSearch: '<circle cx="10.5" cy="10.5" r="7.3"></circle><path d="m16 16 5 5"></path>',
  ptLocate: '<circle cx="12" cy="12" r="7.4"></circle><path d="M12 1.7v4m0 12.6v4M1.7 12h4m12.6 0h4"></path><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"></circle>',
  ptMore: '<path stroke-width="3.4" d="M4.5 12h.01m7.49 0h.01m7.49 0h.01"></path>',
  ptTree: '<rect x="3" y="3.3" width="6.1" height="5" rx="1.1"></rect><path d="M6 8.3v8a2 2 0 0 0 2 2h4M6 11h6"></path><rect x="12" y="8.5" width="8.4" height="5" rx="1.1"></rect><rect x="12" y="15.8" width="8.4" height="5" rx="1.1"></rect>',
  ptList: '<path d="M8.5 5.5H21m-12.5 6.5H21M8.5 18.5H21"></path><path stroke-width="2.8" d="M3.3 5.5h.01M3.3 12h.01M3.3 18.5h.01"></path>',
  ptFilter: '<path d="M3 7h4m5 0h9M3 17h9m5 0h4"></path><circle cx="9.5" cy="7" r="2.5"></circle><circle cx="14.5" cy="17" r="2.5"></circle>',
  ptFold: '<path d="m7 3 5 5 5-5M4 12h16m-13 9 5-5 5 5"></path>',
  ptExpand: '<path d="m7 8 5-5 5 5M4 12h16m-13 4 5 5 5-5"></path>',
  ptVersions: '<g stroke-width="2"><circle cx="6" cy="5" r="2.55"></circle><circle cx="6" cy="19" r="2.55"></circle><circle cx="18" cy="6" r="2.55"></circle><path d="M6 7.6v8.8m12-7.8c0 7-12 .8-12 7.8"></path></g>',
  ptWork: '<rect x="2.3" y="6.6" width="19.4" height="14" rx="3" fill="currentColor" fill-opacity=".09"></rect><path d="M8 6.4V5c0-1.25 1-2 2.2-2h3.6C15 3 16 3.75 16 5v1.4M2.5 11.2c5.2 2.6 13.8 2.6 19 0M12 12.9v2.2"></path>',
  ptIncident: '<path d="M3 11.8V6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5V17.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-5.7Z" fill="currentColor" fill-opacity=".06"></path><path d="M3 12h4.4l2.6-4.1 3.8 8.2 2.6-4.1H21"></path>',
  ptFolder: '<path d="M2.3 6A2 2 0 0 1 4.4 4h5l2.3 2.5h7.9c1.2 0 2.1.8 2.1 2v9.2c0 1.2-.9 2.1-2.1 2.1H4.4a2.1 2.1 0 0 1-2.1-2.1Z" fill="currentColor" fill-opacity=".09"></path>',
  ptFolderPlus: '<path d="M2.3 6A2 2 0 0 1 4.4 4h5l2.3 2.5h7.9c1.2 0 2.1.8 2.1 2v9.2c0 1.2-.9 2.1-2.1 2.1H4.4a2.1 2.1 0 0 1-2.1-2.1Z" fill="currentColor" fill-opacity=".09"></path><path d="M12 10.5v5.4M9.3 13.2h5.4"></path>',
  ptFolderOpen: '<path d="M2.4 17.8V6.3c0-1.3.8-2.2 2-2.2h5.1l2.4 2.6h6.5c1.5 0 2 .7 2 2v1.1"></path><path d="M2.45 17.7 5 10.9c.22-.63.7-1.05 1.5-1.05h14.3c1.1 0 1.65.77 1.3 1.8l-2.32 6.8a2.1 2.1 0 0 1-2 1.43H4.2c-1.28 0-2.17-.96-1.75-2.18Z" fill="currentColor" fill-opacity=".14"></path>',
  ptFocus: '<path d="M8.8 4H5.5A1.5 1.5 0 0 0 4 5.5v3.3M15.2 4h3.3A1.5 1.5 0 0 1 20 5.5v3.3M20 15.2v3.3a1.5 1.5 0 0 1-1.5 1.5h-3.3M8.8 20H5.5A1.5 1.5 0 0 1 4 18.5v-3.3"></path><circle cx="12" cy="12" r="2.6"></circle>',
  ptBack: '<path d="M3 12h18M10 5l-7 7 7 7"></path>',
  ptClose: '<path d="m6 6 12 12M18 6 6 18"></path>',
  ptCheck: '<path d="m4 12 5 5L20 6"></path>',
  ptGear: '<path d="m9.5 3 .45-1h4.1l.7 2.35 2.16 1.25 2.4-.56 2.05 3.54-1.73 1.88v2.95l1.73 1.98-2.05 3.55-2.4-.58-2.16 1.27-.7 2.37h-4.1l-.7-2.37-2.2-1.27-2.37.58-2.04-3.55 1.7-1.98v-2.95l-1.7-1.88 2.04-3.54 2.37.56 2.2-1.25Z"></path><circle cx="12" cy="12" r="3.4"></circle>',
  ptSort: '<path d="M3 5h11M3 11h8M3 17h5M17 5v15m-4-4 4 4 4-4"></path>',
  ptRight: '<path d="m9 6 6 6-6 6"></path>',
  ptReset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path>',
  ptClock: '<circle cx="12" cy="12" r="9"></circle><path d="M12 6v6l4 2"></path>',
  ptTray: '<path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h12a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5v-9Z" fill="currentColor" fill-opacity=".07"></path><path d="M3.5 13h4.5l1.4 2.2h5.2L16 13h4.5"></path>',
  ntWave: '<path d="M3 11v2m4-7v12m5-15v18m5-14v10m4-7v4" stroke-width="2.45"></path>',
  ntApproval: '<path d="m4 12 5 5 11-11"></path><circle cx="12" cy="12" r="10"></circle>',
  ntInput: '<path d="M8 10h8m-8 4h5M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"></path>',
  ntIssue: '<circle cx="12" cy="12" r="9"></circle><path d="M12 7.5v5m0 4h.01" stroke-width="2"></path>',
  ntPause: '<circle cx="12" cy="12" r="9"></circle><path d="M9.5 9v6m5-6v6"></path>',
};

/** 分区可选内置矢量图标（不按中文名称硬编码，供图标选择器与用户自定义选用）。@author wangrong */
export const BUILTIN_FOLDER_SVG_ICONS: ReadonlyArray<{
  key: string;
  iconName: keyof typeof SPACE_ICON_PATHS;
  defaultColor: string;
  zh: string;
  en: string;
}> = [
  { key: 'svg:versions', iconName: 'ptVersions', defaultColor: '#7856c0', zh: '分支', en: 'Branch' },
  { key: 'svg:work', iconName: 'ptWork', defaultColor: '#4b69bd', zh: '公文包', en: 'Briefcase' },
  { key: 'svg:incident', iconName: 'ptIncident', defaultColor: '#c66c37', zh: '监控', en: 'Monitor' },
  { key: 'svg:folder', iconName: 'ptFolder', defaultColor: '#5965d0', zh: '文件夹', en: 'Folder' },
];

const BUILTIN_FOLDER_SVG_MAP = new Map(BUILTIN_FOLDER_SVG_ICONS.map((item) => [item.key, item]));

const DEFAULT_ROOT_FOLDER_PALETTE = ['#4b69bd', '#7856c0', '#c66c37', '#2f8572', '#5965d0', '#b85d79'] as const;

function resolveDefaultRootFolderColor(folderId: string): string {
  const clean = folderId.trim();
  if (!clean) return DEFAULT_ROOT_FOLDER_PALETTE[0];
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i += 1) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return DEFAULT_ROOT_FOLDER_PALETTE[(hash >>> 0) % DEFAULT_ROOT_FOLDER_PALETTE.length];
}

function ptIcon(name: keyof typeof SPACE_ICON_PATHS, size = 16, className = ''): string {
  return `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SPACE_ICON_PATHS[name]}</svg>`;
}

function projectBrandSvg(sizeW = 19, sizeH = 19, className = 'pt-brand'): string {
  return `<svg class="${className}" width="${sizeW}" height="${sizeH}" viewBox="0 0 26 26" fill="none" aria-hidden="true">`
    + '<path d="M2 15.7 12.13 21a1.92 1.92 0 0 0 1.74 0L24 15.7v3.04c0 .49-.27.94-.7 1.17l-9.33 4.83a2.13 2.13 0 0 1-1.94 0L2.7 19.91a1.3 1.3 0 0 1-.7-1.17z" fill="#35439e"></path>'
    + '<path d="M2 10.3 12.13 15.6a1.92 1.92 0 0 0 1.74 0L24 10.3v3.04c0 .49-.27.94-.7 1.17l-9.33 4.83a2.13 2.13 0 0 1-1.94 0L2.7 14.51A1.3 1.3 0 0 1 2 13.34z" fill="#5365d0"></path>'
    + '<path d="M12.02 1.5a2.15 2.15 0 0 1 1.96 0l9.52 5a1 1 0 0 1 0 1.77l-9.52 5a2.15 2.15 0 0 1-1.96 0l-9.52-5a1 1 0 0 1 0-1.77z" fill="#798af3"></path>'
    + '<path d="m7.35 3.96 5.28 2.8c.24.12.5.12.74 0l5.28-2.8-4.67-2.46a2.15 2.15 0 0 0-1.96 0z" fill="#a7b4ff"></path>'
    + '<path d="M13 13.51V6.85a.83.83 0 0 0 .37-.09l5.28-2.8 4.85 2.55a1 1 0 0 1 0 1.77l-9.52 5a2.1 2.1 0 0 1-.98.23Z" fill="#6375e5"></path>'
    + '</svg>';
}

function highlightTreeText(text: string, keywords: readonly string[]): string {
  if (!keywords.length || !text) return escapeHtml(text);
  const terms = [...new Set(keywords.map((k) => k.trim().toLowerCase()).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!terms.length) return escapeHtml(text);
  const lower = text.toLowerCase();
  const ranges: Array<[number, number]> = [];
  for (const term of terms) {
    let from = 0;
    while (from < lower.length) {
      const idx = lower.indexOf(term, from);
      if (idx < 0) break;
      ranges.push([idx, idx + term.length]);
      from = idx + term.length;
    }
  }
  if (!ranges.length) return escapeHtml(text);
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: Array<[number, number]> = [];
  for (const [start, end] of ranges) {
    const prev = merged.at(-1);
    if (prev && start <= prev[1]) prev[1] = Math.max(prev[1], end);
    else merged.push([start, end]);
  }
  let out = '';
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) out += escapeHtml(text.slice(cursor, start));
    out += `<mark>${escapeHtml(text.slice(start, end))}</mark>`;
    cursor = end;
  }
  if (cursor < text.length) out += escapeHtml(text.slice(cursor));
  return out;
}

function sessionLocalDayKey(timestampMs: number | undefined): string {
  if (!validSessionTime(timestampMs)) return '';
  const d = new Date(timestampMs);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function sessionDateGroupLabel(timestampMs: number | undefined, nowMs = Date.now()): string {
  const display = formatSessionTimeDisplay(timestampMs, nowMs);
  if (display.bucket === 'recent' || display.bucket === 'today') return cdpT('今天', 'Today');
  if (display.text === '—') return cdpT('较早', 'Earlier');
  return display.text;
}

function isRepeatableDateDisplay(display: SessionTimeDisplay): boolean {
  return (display.bucket === 'week' || display.bucket === 'older') && display.text !== '—';
}

function spaceIcon(name: keyof typeof SPACE_ICON_PATHS, size: number, className = ''): string {
  return `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SPACE_ICON_PATHS[name]}</svg>`;
}

function folderIcons(color = 'var(--accent)', isUngrouped = false, customIcon = '', triggerAttrs = ''): string {
  if (isUngrouped) {
    return `${spaceIcon('chevron', 11, 'tree-chevron')}<span class="folder-icons ungrouped-icon">${spaceIcon('tray', 15, 'folder-tray')}</span>`;
  }
  const inner = customIcon
    ? `<span class="folder-icons folder-emoji-icon">${escapeHtml(customIcon)}</span>`
    : `<span class="folder-icons" style="color:${color}">${spaceIcon('folder', 16, 'folder-closed')}${spaceIcon('folderOpen', 16, 'folder-open')}</span>`;
  if (triggerAttrs) {
    return `${spaceIcon('chevron', 11, 'tree-chevron')}<span class="node-icon-trigger folder-icon-trigger" role="button" tabindex="-1" ${triggerAttrs}>${inner}</span>`;
  }
  return `${spaceIcon('chevron', 11, 'tree-chevron')}${inner}`;
}

function sidebarCss(
  theme: Layer2SurfacePalette,
  motion: PrismMotionLevel,
  hostId?: string,
  themeMode: PrismThemeMode = 'host',
  accentPreset?: PrismAccentPreset
): string {
  // 按 Shadow 宿主按需切分样式表，避免 4 个独立 Shadow Root 重复解析全部 CSS。
  const baseCss = `:host{--sidebar-bg:${theme.sidebarBg};--panel:${theme.panelBg};--card:${theme.surfaceRaised};--raised:${theme.surfaceRaised};--selected:${theme.surfaceSelected};--well:${theme.surfaceWell};--border:${theme.border};--border-strong:${theme.borderStrong};--scrim:${theme.scrim};--shadow:${theme.shadow};--text:${theme.text};--muted:${theme.muted};--accent:${theme.accent};--accent-fg:${theme.accentFg};--accent-soft:${theme.accentSoft};--ok:${theme.ok};--warn:${theme.warn};--danger:${theme.danger};font:12px/1.6 system-ui,sans-serif;color:var(--text);font-variant-numeric:tabular-nums;color-scheme:${theme.isDark ? 'dark' : 'light'}}
    *{box-sizing:border-box}[hidden]{display:none!important}button,input,select{font:inherit;color:inherit}svg{flex:none}
    button,select{cursor:pointer;background:var(--raised);border:1px solid var(--border);border-radius:6px;padding:4px 8px}button:hover{color:var(--accent)}button:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:1px}button:disabled{opacity:.5;cursor:default}
    input{background:var(--raised);border:1px solid var(--border);border-radius:8px;padding:8px 10px;min-width:0}h3{margin:0 0 8px;font-size:14px}p{margin:6px 0}
    .card{background:var(--panel);border:1px solid var(--border-strong);border-radius:12px;box-shadow:var(--shadow);overflow:hidden;animation:arrive 120ms cubic-bezier(0.2, 0, 0, 1)}
    .muted{color:var(--muted)}.status{color:var(--muted);font-size:11px;padding:5px 12px;min-height:24px}.empty{padding:24px;color:var(--muted)}
    [data-drop-active=true]{outline:2px solid var(--accent);outline-offset:-2px}`;
  const statusCss = `.session-row{width:100%;display:block;text-align:left;margin:2px 0;padding:9px 10px;border:1px solid transparent;border-radius:8px;background:var(--panel);transition:background 120ms cubic-bezier(0.22,1,0.36,1),border-color 120ms ease,box-shadow 120ms ease,color 120ms ease}.session-row:hover{background:color-mix(in srgb,var(--accent) ${theme.isDark ? '17%' : '11%'},var(--raised));border-color:color-mix(in srgb,var(--accent) ${theme.isDark ? '42%' : '32%'},transparent);color:var(--text)}.session-row[aria-selected=true]{background:color-mix(in srgb,var(--accent) ${theme.isDark ? '24%' : '15%'},var(--selected));border-color:color-mix(in srgb,var(--accent) ${theme.isDark ? '54%' : '42%'},transparent);color:var(--text)}
    .row-title{display:flex;gap:7px;align-items:center;min-width:0}.title{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}.dot{display:inline-block;width:6px;height:6px;border-radius:50%;flex:none}.row-meta{display:flex;gap:5px;align-items:center;color:var(--muted);font-size:10px;margin-top:3px;overflow:hidden}.folder-path{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;flex:1}.tag{display:inline-block;font-size:10px;line-height:14px;border:1px solid var(--border);border-radius:6px;padding:0 4px;white-space:nowrap;background:var(--raised)}
    ${Object.keys(STATE_PRIORITY).map((state) => ['.session-row', '.preview-status', '.psf-chip', '.psf-dot', '.psf-menu-item'].map((selector) => `${selector}[data-state=${state}]{${statusVariables(resolveSessionStatusVisual(state as RadarSessionState, theme))}}`).join('')).join('')}
    .status-dot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--status-color);box-shadow:0 0 0 2px var(--status-halo)}
    .status-dot[data-hollow=true]{background:transparent!important;border:1.5px solid var(--status-color);box-shadow:none}
    .status-dot[data-pulse=true]{animation:status-pulse 2s ease-in-out infinite}
    .status-pill{flex:none;font-size:10px;line-height:14px;padding:0 4px;border-radius:999px;border:1px solid var(--pill-border);background:var(--pill-bg);color:var(--pill-text);white-space:nowrap}
    ${(Object.keys({ recent: 0, today: 0, week: 0, older: 0 }) as TimeBucket[]).map((bucket) => `.session-time[data-time-bucket=${bucket}]{color:${resolveSessionTimeColor(bucket, theme)}}.tree-time-divider[data-time-bucket=${bucket}]{color:${resolveSessionTimeColor(bucket, theme)}}`).join('')}
    .tree-session[data-status-kind=unread] .title,.session-row[data-status-kind=unread] .title{font-weight:600}
    @keyframes status-pulse{0%,100%{box-shadow:0 0 0 0 var(--status-halo)}50%{box-shadow:0 0 0 3px var(--status-halo)}}`;
  const folderSharedCss = `.folder{margin:5px 0 5px 6px;border-left:1px solid color-mix(in srgb,var(--border) 60%,transparent);padding-left:6px}summary{position:relative;cursor:pointer;padding:5px 34px 5px 3px;overflow-wrap:anywhere;list-style:none}summary::-webkit-details-marker{display:none}
    .count{position:absolute;right:8px;top:50%;transform:translateY(-50%);min-width:20px;text-align:right;font-size:11px;opacity:0.72;color:var(--muted);transition:opacity 120ms cubic-bezier(0.2, 0, 0, 1)}
    .tree-chevron{color:var(--muted);transition:transform 120ms cubic-bezier(0.2, 0, 0, 1)}details[open]>summary>.tree-chevron{transform:rotate(90deg)}.folder-icons{display:inline-flex}.folder-open{display:none}details[open]>summary>.folder-icons .folder-closed{display:none}details[open]>summary>.folder-icons .folder-open{display:block}
    summary[data-drop-position=before]::before,summary[data-drop-position=after]::after{content:'';position:absolute;left:4px;right:6px;height:2px;border-radius:999px;background:var(--pt-accent,var(--accent));box-shadow:0 0 0 1px color-mix(in srgb,var(--pt-accent,var(--accent)) 22%,transparent);pointer-events:none;z-index:3}summary[data-drop-position=before]::before{top:-1px}summary[data-drop-position=after]::after{bottom:-1px}
    summary[data-drop-position=inside],.pt-project[data-drop-position=inside],.folder-header[data-drop-position=inside]{outline:none!important;background:color-mix(in srgb,var(--pt-accent,var(--accent)) 14%,transparent)!important;box-shadow:inset 0 0 0 1.5px var(--pt-accent,var(--accent));border-radius:7px}
    :is(summary,.pt-project,.folder-header)[data-drop-position=inside][data-drop-hint]{position:relative}
    :is(summary,.pt-project,.folder-header)[data-drop-position=inside][data-drop-hint]>.count,:is(summary,.pt-project,.folder-header)[data-drop-position=inside][data-drop-hint]>.tree-chevron,:is(summary,.pt-project,.folder-header)[data-drop-position=inside][data-drop-hint]>.tree-actions,:is(summary,.pt-project,.folder-header)[data-drop-position=inside][data-drop-hint]>.project-status-filters{opacity:0!important;pointer-events:none!important}
    :is(summary,.pt-project,.folder-header)[data-drop-position=inside][data-drop-hint]::after{content:attr(data-drop-hint);position:absolute;inset-inline:auto;left:auto;right:8px;top:50%;bottom:auto;transform:translateY(-50%);height:auto;padding:1px 7px;border-radius:999px;background:var(--pt-accent,var(--accent));color:var(--accent-fg,#ffffff);font-size:10px;font-weight:600;line-height:16px;white-space:nowrap;pointer-events:none;z-index:5;box-shadow:0 1px 4px rgba(0,0,0,0.18)}
    .folder[data-dragging=true]{opacity:.45}.folder[data-dragging=true]>summary{opacity:1}`;
  const switcherCss = `.switcher-backdrop{position:absolute;inset:0;display:grid;place-items:center;background:var(--scrim);padding:12px}
    .switcher{position:relative;width:min(680px,92vw);height:min(480px,76vh);display:flex;flex-direction:column}.switcher:before{content:'';position:absolute;left:12px;right:12px;top:0;height:1px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--accent) 42%,transparent),transparent);pointer-events:none}
    .search{display:flex;align-items:center;gap:8px;padding:14px 14px 8px}.search-field{display:flex;align-items:center;gap:8px;flex:1;min-width:0;padding-left:10px;border:1px solid var(--border);border-radius:8px;background:var(--raised);color:var(--muted)}.search input{flex:1;border:0;color:var(--text);background:var(--raised)}
    .kbd-close{background:transparent;border-color:transparent;padding:3px}kbd{display:inline-block;min-width:19px;padding:0 4px;font:10px/18px system-ui,sans-serif;border:1px solid var(--border);border-radius:4px;background:var(--raised);color:var(--muted)}
    .filters{display:flex;gap:5px;padding:0 14px 10px;flex-wrap:wrap}.filters button{font-size:11px;border-radius:999px;background:var(--raised)}.filters button[aria-pressed=true]{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)}
    .results{display:grid;grid-template-columns:55% 45%;min-height:0;flex:1;border-top:1px solid var(--border)}.list{overflow:auto;overscroll-behavior:contain;padding:6px;border-right:1px solid var(--border)}.preview{padding:16px;overflow:auto;background:var(--panel);overflow-wrap:anywhere}
    .summary{white-space:pre-wrap;max-height:150px;overflow:auto}.actions{display:flex;gap:5px;flex-wrap:wrap;margin-top:12px}.actions button{background:var(--raised)}.actions [data-action=switch]{background:var(--accent);color:var(--accent-fg);font-weight:600;border-color:transparent}
    .token-meter{height:6px;border-radius:999px;background:var(--well);overflow:hidden;margin:6px 0}.token-meter-fill{height:100%;border-radius:inherit}.token-meter[data-level=ok] .token-meter-fill{background:linear-gradient(90deg,#2dd4bf,#38bdf8)}.token-meter[data-level=warn] .token-meter-fill{background:#f59e0b}.token-meter[data-level=danger] .token-meter-fill{background:#f43f5e}
    .switcher>.status:empty{display:none}.switcher-footer{width:100%;padding:8px 14px;border-top:1px solid var(--border);color:var(--muted);font-size:11px;flex:none}
    .preview-status{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
    @media(max-width:480px){.results{grid-template-columns:55% 45%}.preview{padding:10px}.row-meta .tag{display:none}}`;
  const edgeCss = `.edge{width:min(320px,92vw);height:min(680px,80vh);pointer-events:none;position:relative}.sensor{position:absolute;left:0;top:15%;width:4px;height:90px;padding:0;border:0;border-radius:0 6px 6px 0;background:var(--accent);opacity:.4;pointer-events:auto}.sensor:hover{opacity:.75}.drawer{animation:none;height:100%;display:flex;flex-direction:column;pointer-events:none;transform:translateX(-100%);opacity:0;transition:transform 120ms cubic-bezier(0.2, 0, 0, 1),opacity 120ms cubic-bezier(0.2, 0, 0, 1);border-radius:0 12px 12px 0}.edge[data-open=true] .drawer{transform:translateX(0);opacity:1;pointer-events:auto}.edge[data-open=true] .sensor{left:auto;right:-4px}
    .dock-tabs{display:flex;gap:3px;padding:12px 8px;border-bottom:1px solid var(--border)}.dock-tabs button{flex:1;padding:4px;font-size:11px}.dock-tabs [aria-selected=true]{color:var(--accent);background:var(--panel)}.dock-body{flex:1;overflow:auto;padding:8px;overscroll-behavior:contain}
    .folder-header{display:flex;gap:6px;padding:6px}.folder-header input{width:100%;padding:4px 7px}.new-folder{margin:6px;display:flex;gap:4px}.new-folder input{width:100%;padding:5px}.tag-filter{display:flex;gap:4px;flex-wrap:wrap;padding:4px}.tag-filter [aria-pressed=true]{color:var(--accent);border-color:var(--accent)}.files button{display:block;width:100%;text-align:left;background:var(--panel);margin:3px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    @media(max-width:480px){.row-meta .tag{display:none}}`;
  const dropzoneCss = `.dropzone{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px;max-width:96vw;transition:transform 120ms cubic-bezier(0.2, 0, 0, 1),opacity 120ms cubic-bezier(0.2, 0, 0, 1)}.dropzone button{display:flex;align-items:center;gap:8px;padding:14px;white-space:nowrap;border-radius:8px;background:var(--raised)}.dropzone button span{text-align:left}.dropzone small{display:block;font-size:10px;color:var(--muted)}.dropzone>.muted{grid-column:1/-1}.dropzone[data-closing=true]{opacity:0;transform:translateY(14px)}.ghost{position:absolute;left:0;top:0;border:1px solid var(--accent);background:var(--panel);border-radius:8px;padding:6px 12px;pointer-events:none;transform:translateY(-150%)}
    @media(max-width:480px){.dropzone{gap:3px;padding:6px}.dropzone button{font-size:10px;padding:10px 6px}}`;
  // 新版分区树样式限定在 SIDEBAR_TREE_HOST_ID 内：保留 native 模式透明避让顶栏，tree 模式与宿主侧栏统一底色。
  const nativePal = resolveNativeSidebarPalette(themeMode, theme.isDark, accentPreset, theme);
  const useDefaultLightPalette = !theme.isDark && !accentPreset && (themeMode === 'host' || themeMode === 'crystal');
  const isNeutralLight = !theme.isDark && (themeMode === 'host' || themeMode === 'crystal');
  // 统一侧栏背景来源：面板直接沿用 --sidebar-bg（宿主优先 --sidebar，Prism 主题使用各自 sidebarBg），顶栏与滚动区透出同一底色。
  const ptPaper = 'var(--sidebar-bg)';
  const ptAccent = useDefaultLightPalette
    ? '#4555c7'
    : (theme.isDark && !accentPreset && themeMode === 'host' ? 'var(--primary, #8b9cf8)' : 'var(--accent)');
  const ptTabLine = useDefaultLightPalette ? '#5966d6' : ptAccent;
  const ptActiveBg = useDefaultLightPalette
    ? '#edf0ff'
    : (theme.isDark ? `color-mix(in srgb,${ptAccent} 18%,${ptPaper})` : `color-mix(in srgb,${ptAccent} 11%,${ptPaper})`);
  const ptActiveHover = useDefaultLightPalette
    ? '#e5eaff'
    : (theme.isDark ? `color-mix(in srgb,${ptAccent} 24%,${ptPaper})` : `color-mix(in srgb,${ptAccent} 16%,${ptPaper})`);
  const ptActiveFg = useDefaultLightPalette
    ? '#3547af'
    : (theme.isDark ? `color-mix(in srgb,${ptAccent} 46%,#ffffff)` : `color-mix(in srgb,${ptAccent} 82%,#111827)`);
  const ptActiveMuted = useDefaultLightPalette
    ? '#606cb0'
    : (theme.isDark ? `color-mix(in srgb,${ptAccent} 36%,var(--muted))` : `color-mix(in srgb,${ptAccent} 58%,var(--muted))`);
  const ptActiveBar = useDefaultLightPalette ? '#5965d0' : ptAccent;
  const ptActiveBranch = useDefaultLightPalette
    ? '#6878c5'
    : (theme.isDark ? `color-mix(in srgb,${ptAccent} 72%,#ffffff)` : `color-mix(in srgb,${ptAccent} 74%,${ptPaper})`);
  const treeCss = `:host{
      --sidebar-bg:${themeMode === 'host' ? `var(--sidebar, ${theme.sidebarBg})` : theme.sidebarBg};
      --text:${themeMode === 'host' ? `var(--foreground, ${theme.text})` : theme.text};
      --muted:${themeMode === 'host' ? `var(--secondary-foreground, ${theme.muted})` : theme.muted};
      --accent:${themeMode === 'host' && !accentPreset ? `var(--primary, ${theme.accent})` : theme.accent};
      --accent-fg:${themeMode === 'host' && !accentPreset ? `var(--primary-foreground, ${theme.accentFg})` : theme.accentFg};
      --accent-soft:color-mix(in srgb,var(--accent) 14%,transparent);
      --panel:var(--sidebar-bg);
      --raised:color-mix(in srgb,var(--sidebar-bg) 94%,var(--text));
      --selected:color-mix(in srgb,var(--sidebar-bg) 88%,var(--text));
      --well:var(--sidebar-bg);
      --border:color-mix(in srgb,var(--text) 12%,transparent);
      --border-strong:color-mix(in srgb,var(--text) 22%,transparent);
      --ap-blue:${theme.isDark ? '#0A84FF' : '#007AFF'};
      --ap-green:${theme.isDark ? '#30D158' : '#34C759'};
      --ap-orange:${theme.isDark ? '#FF9F0A' : '#FF9500'};
      --ap-red:${theme.isDark ? '#FF453A' : '#FF3B30'};
      --ap-gray:${theme.isDark ? '#8E8E93' : '#636366'};
      --ap-tile-bg:${theme.isDark ? 'rgba(255,255,255,0.075)' : 'rgba(255,255,255,0.82)'};
      --ap-tile-bd:${theme.isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.065)'};
      --ap-glass:${theme.isDark ? '#28282c' : '#ffffff'};
      --ap-glass-bd:${theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.09)'};
      --ap-glass-spec:${theme.isDark ? 'inset 0 1px 0 rgba(255,255,255,0.14)' : 'inset 0 1px 0 rgba(255,255,255,0.98)'};
      --ap-search-bg:${theme.isDark ? 'rgba(118,118,128,0.24)' : 'rgba(118,118,128,0.12)'};
      --ap-hover:${theme.isDark ? 'rgba(255,255,255,0.068)' : 'rgba(0,0,0,0.052)'};
      --ap-seg-track:${theme.isDark ? 'rgba(118,118,128,0.24)' : 'rgba(118,118,128,0.13)'};
      --ap-seg-thumb:${theme.isDark ? 'rgba(255,255,255,0.16)' : '#ffffff'};
      --ap-seg-shadow:${theme.isDark ? '0 1px 3px rgba(0,0,0,0.36)' : '0 1px 3px rgba(0,0,0,0.12)'};
      --ap-label-2:${theme.isDark ? 'rgba(255,255,255,0.56)' : 'rgba(0,0,0,0.52)'};
      --ap-label-3:${theme.isDark ? 'rgba(255,255,255,0.36)' : 'rgba(0,0,0,0.34)'};
      --ap-pop-shadow:${theme.isDark ? '0 18px 44px rgba(0,0,0,0.54)' : '0 16px 38px rgba(0,0,0,0.16)'};
      --ap-spring:cubic-bezier(0.22,1,0.36,1);
      --pt-paper:${ptPaper};
      --pt-ink:${isNeutralLight ? '#1d202b' : 'var(--text)'};
      --pt-text:${isNeutralLight ? '#373944' : (theme.isDark ? 'color-mix(in srgb,var(--text) 90%,var(--pt-paper))' : 'var(--text)')};
      --pt-muted:${isNeutralLight ? '#707582' : 'var(--muted)'};
      --pt-light:${isNeutralLight ? '#858b99' : 'color-mix(in srgb,var(--muted) 78%,var(--pt-paper))'};
      --pt-line:${theme.isDark ? 'color-mix(in srgb,var(--text) 10%,transparent)' : 'rgba(18, 24, 44, 0.085)'};
      --pt-accent:${ptAccent};
      --pt-tab-line:${ptTabLine};
      --pt-active-bg:${ptActiveBg};
      --pt-active-hover:${ptActiveHover};
      --pt-active-fg:${ptActiveFg};
      --pt-active-muted:${ptActiveMuted};
      --pt-active-bar:${ptActiveBar};
      --pt-active-branch:${ptActiveBranch};
      --pt-hover:${theme.isDark ? 'rgba(255,255,255,0.065)' : 'rgba(18, 24, 44, 0.052)'};
      --pt-press:${theme.isDark ? 'rgba(255,255,255,0.11)' : 'rgba(18, 24, 44, 0.09)'};
      --pt-btn-hover:${theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(18, 24, 44, 0.065)'};
      --pt-connector:${theme.isDark ? 'color-mix(in srgb,var(--text) 18%,transparent)' : 'rgba(18, 24, 44, 0.14)'};
      --pt-success:${theme.isDark ? '#34d399' : '#138261'};
      --pt-success-dot:${theme.isDark ? '#34d399' : '#18a579'};
      --pt-success-bg:${theme.isDark ? 'rgba(52,211,153,0.16)' : '#e3f3ed'};
      --pt-success-fg:${theme.isDark ? '#6ee7b7' : '#127755'};
      --pt-warn:${theme.isDark ? '#fbbf24' : '#b45309'};
      --pt-danger:${theme.isDark ? '#fb7185' : '#be123c'};
      --pt-icon-fg:${isNeutralLight ? '#626775' : 'color-mix(in srgb,var(--text) 68%,var(--pt-paper))'};
      --pt-project-count:${isNeutralLight ? '#797f8e' : 'var(--pt-muted)'};
      --pt-state-fg:${isNeutralLight ? '#555b68' : 'color-mix(in srgb,var(--text) 78%,var(--pt-paper))'};
      --pt-divider:${theme.isDark ? 'color-mix(in srgb,var(--text) 14%,transparent)' : 'rgba(18, 24, 44, 0.11)'};
      --pt-group-count:${isNeutralLight ? '#777e8d' : 'var(--pt-muted)'};
      --pt-chev:${isNeutralLight ? '#7e8493' : 'color-mix(in srgb,var(--muted) 84%,var(--pt-paper))'};
      --pt-sub-fg:${isNeutralLight ? '#3a3e4b' : 'color-mix(in srgb,var(--text) 88%,var(--pt-paper))'};
      --pt-sub-count:${isNeutralLight ? '#858996' : 'color-mix(in srgb,var(--muted) 86%,var(--pt-paper))'};
      --pt-sub-folder:var(--pt-accent);
      --pt-sub-folder-void:var(--pt-accent);
      --pt-sub-chev:${isNeutralLight ? '#8c93a3' : 'color-mix(in srgb,var(--muted) 84%,var(--pt-paper))'};
      --pt-more-fg:${isNeutralLight ? '#666f85' : 'var(--pt-muted)'};
      --pt-focus-bg:${useDefaultLightPalette ? '#e9edfc' : `color-mix(in srgb,${ptAccent} ${theme.isDark ? '20%' : '12%'},transparent)`};
      --pt-filter-bg:${useDefaultLightPalette ? '#e8ebfb' : `color-mix(in srgb,${ptAccent} ${theme.isDark ? '20%' : '12%'},transparent)`};
      --pt-find-bd:${useDefaultLightPalette ? '#c9cfee' : `color-mix(in srgb,${ptAccent} 48%,transparent)`};
      --pt-find-ring:${useDefaultLightPalette ? '#5164cd0d' : `color-mix(in srgb,${ptAccent} 16%,transparent)`};
      --pt-focus-ring:${useDefaultLightPalette ? '#6270d8' : ptAccent};
      --pt-pop-bg:${theme.isDark ? 'var(--ap-glass)' : (isNeutralLight ? '#ffffff' : 'var(--panel)')};
      --pt-pop-bd:${theme.isDark ? 'var(--ap-glass-bd)' : 'rgba(18, 24, 44, 0.11)'};
      --pt-pop-shadow:${theme.isDark ? '0 4px 12px rgba(0,0,0,0.36),0 14px 36px rgba(0,0,0,0.48)' : '0 2px 6px rgb(18 24 44 / 5%), 0 10px 26px rgb(18 24 44 / 11%)'};
      --pt-mark-bg:${theme.isDark ? 'rgba(250,204,21,0.28)' : '#fff0ad'};
      --pt-mark-fg:${theme.isDark ? '#fef08a' : '#59470b'};
      --pt-readout-bg:${theme.isDark ? '#1e2230' : '#303448'};
      --pt-readout-fg:#ffffff;
      --pt-ease:cubic-bezier(.22,1,.36,1);
      --nt-ink:${nativePal.ink};
      --nt-muted:${nativePal.muted};
      --nt-icon:${nativePal.icon};
      --nt-line:${nativePal.line};
      --nt-accent:${nativePal.accent};
      --nt-tab-line:${nativePal.tabLine};
      --nt-hover:${nativePal.hoverBg};
      --nt-focus-ring:${nativePal.focusRing};
      --nt-pop-bg:${nativePal.popBg};
      --nt-pop-bd:${nativePal.popBorder};
      --nt-pop-shadow:${nativePal.popShadow};
      --nt-running:${nativePal.running};
      --nt-waiting:${nativePal.waiting};
      --nt-issue:${nativePal.issue};
      color-scheme:${theme.isDark ? 'dark' : 'light'};
    }
    .sidebar-tree{position:relative;height:100%;display:flex;flex-direction:column;background:transparent;overflow:hidden;pointer-events:none;container:sidebar-tree / inline-size;font:13px -apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei",system-ui,sans-serif;font-variant-numeric:tabular-nums;color:var(--pt-ink);-webkit-font-smoothing:antialiased}
    :where(.tree-panel) button,:where(.tree-panel) input{border:0;border-radius:0;background:none;margin:0;padding:0;font:inherit;font-variant-numeric:tabular-nums;color:inherit}
    :where(.tree-panel) button{cursor:pointer;display:flex;align-items:center;justify-content:center;white-space:nowrap;gap:6px;user-select:none;-webkit-user-select:none;transition:background .14s ease,color .14s ease,box-shadow .14s ease}
    :where(.tree-panel) :is(button,input,summary):focus-visible{outline:2px solid var(--pt-focus-ring);outline-offset:-2px}
    :where(.tree-panel) button:disabled{color:var(--pt-light);opacity:.6;cursor:default;background:transparent}
    /* native 模式保留透明避让顶栏：「原生列表 / 分区」图标文字页签 + 2px 激活底线 + 右靠定位按钮，零遮挡宿主左右原生操作 */
    .tree-toolbar{--nt-edge:18px;--nt-right:18px;position:relative;height:var(--toolbar-height,29px);min-height:var(--toolbar-height,29px);padding:0 var(--toolbar-pad-right,52px) 0 var(--toolbar-pad-left,64px);display:flex;align-items:stretch;justify-content:space-between;gap:6px;background:transparent;pointer-events:none}
    .tree-toolbar::after{content:'';position:absolute;height:1px;bottom:0;left:var(--nt-edge);right:var(--nt-right);background:var(--nt-line);pointer-events:none}
    .tree-mode-group{display:flex;align-items:stretch;justify-content:space-between;gap:8px;flex:1;min-width:0;pointer-events:none}
    .tree-toolbar button{padding:0;line-height:1;font-size:12.5px;border:0;border-radius:0;background:transparent;cursor:pointer}
    .tree-toolbar [role=tablist]{display:inline-flex;align-items:stretch;gap:18px;flex:none;height:100%;background:transparent;border:0;padding:0;border-radius:0;pointer-events:auto}
    .tree-toolbar [role=tab]{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:100%;min-width:24px;padding:0;border:0;border-radius:0;background:transparent;font-size:12.5px;font-weight:500;line-height:1;color:var(--nt-icon);white-space:nowrap;transition:color 120ms ease}
    .tree-toolbar [role=tab] .view-tab-ico{opacity:1;flex:none}
    .tree-toolbar [role=tab]:hover{color:var(--nt-accent)}
    .tree-toolbar [role=tab]:focus-visible,.tree-toolbar .tree-locate-btn:focus-visible{outline:2px solid var(--nt-focus-ring);outline-offset:-2px;border-radius:6px}
    .tree-toolbar [role=tab][aria-selected=true]{background:transparent;color:var(--nt-accent);font-weight:600;box-shadow:none}
    .tree-toolbar [role=tab][aria-selected=true]::after{content:'';position:absolute;left:0;right:0;bottom:0;height:2px;border-radius:2px;background:var(--nt-tab-line);z-index:1}
    .tree-toolbar .tab-label-short{display:none}
    .tree-toolbar .tree-locate-btn{display:inline-flex;align-items:center;justify-content:center;align-self:center;margin-left:auto;width:28px;height:28px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--nt-icon);pointer-events:auto;flex:none;transition:background-color 120ms ease,color 120ms ease}
    .tree-toolbar .tree-locate-btn:hover{color:var(--nt-ink);background:var(--nt-hover)}
    .tree-toolbar .tree-locate-btn:active{transform:scale(0.94)}
    .sidebar-tree[data-toolbar-compact=short] .tree-toolbar .tab-label-full{display:none}
    .sidebar-tree[data-toolbar-compact=short] .tree-toolbar .tab-label-short{display:inline}
    .sidebar-tree[data-toolbar-compact=short] .tree-toolbar [role=tablist]{gap:14px}
    .sidebar-tree[data-toolbar-compact=icon] .tree-toolbar [role=tab] span,.sidebar-tree[data-toolbar-compact=tight] .tree-toolbar [role=tab] span{display:none}
    .sidebar-tree[data-toolbar-compact=icon] .tree-toolbar [role=tablist]{gap:8px}
    .sidebar-tree[data-toolbar-compact=icon] .tree-toolbar [role=tab]{width:26px;min-width:26px;padding:0}
    .sidebar-tree[data-toolbar-compact=tight] .tree-toolbar [role=tablist]{gap:4px}
    .sidebar-tree[data-toolbar-compact=tight] .tree-toolbar [role=tab]{width:22px;min-width:22px;padding:0}
    .sidebar-tree[data-toolbar-compact=tight] .tree-mode-group{gap:4px}
    .sidebar-tree[data-toolbar-compact=tight] .tree-toolbar .tree-locate-btn{width:24px;height:24px}
    @container sidebar-tree (max-width: 355px){
      .tree-toolbar{--nt-edge:14px;--nt-right:14px}
      .tree-toolbar [role=tablist]{gap:15px}
    }
    @container sidebar-tree (max-width: 285px){
      .sidebar-tree .tree-toolbar [role=tab] span,.sidebar-tree[data-toolbar-compact=short] .tree-toolbar .tab-label-short{display:none}
      .tree-toolbar [role=tablist]{gap:8px}
      .tree-toolbar [role=tab]{width:26px;min-width:26px}
    }
    @container sidebar-tree (max-width: 220px){
      .tree-toolbar{--nt-edge:11px;--nt-right:11px}
      .tree-toolbar [role=tablist]{gap:3px}
      .tree-toolbar .tree-locate-btn{width:24px;height:24px}
    }
    .sidebar-tree[data-mode=native]{background:transparent}
    .sidebar-tree[data-mode=native] .tree-toolbar{background:transparent;pointer-events:none}
    .sidebar-tree[data-mode=native] .tree-panel{display:none}
    .sidebar-tree[data-mode=tree] .tree-toolbar{display:none}
    /* 分区树主面板：统一列宽与对称中轴对齐变量体系，底色与宿主侧栏连贯一致 */
    .tree-panel{--edge:18px;--inset:10px;--title-x:44px;--base-title-x:44px;--pg-indent:18px;--step:10px;--deep-step:14px;--axis:calc(var(--edge) + 8px);--session-x:calc(var(--title-x) + var(--step));--folder-x:calc(var(--title-x) + 2 * var(--step));--child-x:calc(var(--title-x) + 3 * var(--step));--folder-axis:calc(var(--axis) + 2 * var(--step));--tool-pad:calc(var(--axis) - 14px);--rh:29px;position:relative;display:flex;flex:1;flex-direction:column;min-height:0;background-color:var(--pt-paper);background-image:none;color:var(--pt-ink);pointer-events:auto;overflow:hidden}
    .sidebar-tree[data-density=tight] .tree-panel{--rh:26px}
    .sidebar-tree[data-density=spacious] .tree-panel{--rh:34px}
    .sidebar-tree[data-show-time=false] .tree-session .pt-right:not(.running):not(.pt-status-live){display:none}
    /* 两行顶栏（49px + 37px）：透出面板统一底色，以留白与上下内缩细线区隔宿主导航和会话区 */
    .tree-header{position:relative;flex:none;background:transparent;background-image:none;box-shadow:none}
    .tree-header::before,.tree-header::after{content:'';position:absolute;inset-inline:var(--edge);height:1px;background:var(--pt-line);pointer-events:none}
    .tree-header::before{top:0}
    .tree-header::after{bottom:0}
    .pt-bar,.pt-tabs,.pt-actions,.pt-tools,.pt-find{display:flex;align-items:center}
    .pt-bar,.pt-tabs{justify-content:space-between}
    .pt-bar{height:49px;padding:5px var(--tool-pad) 0 calc(var(--axis) - 16px);gap:4px}
    .pt-bar[data-searching=true] .pt-project,.pt-bar[data-searching=true] .pt-actions{display:none}
    .pt-project{height:36px;padding:0 4px;min-width:0;border-radius:8px;gap:6px;justify-content:flex-start}
    .pt-project:hover{background:var(--pt-hover)}
    .pt-project:active{background:var(--pt-press)}
    .pt-brand-wrap{width:24px;height:26px;flex:none;display:inline-flex;align-items:center;justify-content:center;margin-right:calc(var(--title-x) - var(--axis) - 18px)}
    .pt-brand{width:19px;height:19px;display:block}
    .pt-brand-emoji{font-size:16px;line-height:1}
    .pt-project-name{font-size:14px;font-weight:500;letter-spacing:-.1px;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;color:var(--pt-ink)}
    .pt-project .pt-count{font-size:11.5px;font-weight:400;margin:1px 0 0 1px;color:var(--pt-project-count);flex:none}
    .pt-project .pt-v{color:var(--pt-muted);margin-left:0;flex:none}
    .pt-actions{gap:4px;flex:none}
    .pt-icon{width:28px;height:28px;border-radius:7px;color:var(--pt-icon-fg);flex:none}
    .pt-icon:hover,.pt-icon[aria-expanded=true],.pt-project[aria-expanded=true]{background:var(--pt-btn-hover);color:var(--pt-ink)}
    .pt-icon:active{background:var(--pt-press)}
    .pt-tabs{height:37px;padding:0 var(--tool-pad) 0 var(--edge);gap:6px}
    .pt-view{height:100%;display:flex;align-items:stretch;gap:19px;position:relative;flex:none}
    .pt-tab{font-size:12.5px;font-weight:500;color:var(--pt-muted);position:relative;padding:0 0 3px;gap:calc(var(--title-x) - var(--edge) - 16px)}
    .pt-tab:hover{background:none;color:var(--pt-ink)}
    .pt-tab[aria-pressed=true],.pt-tab[aria-selected=true]{color:var(--pt-accent);font-weight:600}
    .pt-tab[aria-pressed=true]::after,.pt-tab[aria-selected=true]::after{content:'';position:absolute;bottom:0;left:0;right:0;height:2px;background:var(--pt-tab-line);border-radius:2px;z-index:1}
    .pt-tools{gap:4px;padding-bottom:3px;flex:none}
    .pt-state{gap:6px;height:25px;padding:0 6px;color:var(--pt-state-fg);border-radius:6px;font-size:12px;font-weight:450;flex:none}
    .pt-state:hover{background:var(--pt-hover);color:var(--pt-ink)}
    .pt-state[aria-pressed=true]{background:var(--pt-success-bg);color:var(--pt-success-fg)}
    .pt-state .n{font-size:11.5px}
    .pt-sdot{width:6px;height:6px;border-radius:50%;background:var(--pt-success-dot);flex:none}
    .pt-divider{width:1px;height:13px;background:var(--pt-divider);margin:0 5px 0 6px;flex:none}
    .pt-tools .pt-icon{width:28px;height:28px}
    .pt-tools .pt-icon[aria-pressed=true]{color:var(--pt-accent);background:var(--pt-filter-bg)}
    /* 搜索激活态替换顶栏第一行，图标与输入框起点对齐对称中轴 */
    .pt-find{flex:1;min-width:0;margin:0 calc(var(--inset) - var(--tool-pad)) 0 calc(var(--inset) - var(--axis) + 16px);padding:0 calc(var(--axis) - var(--inset) - 13px) 0 calc(var(--edge) - var(--inset) - 1px);gap:calc(var(--title-x) - var(--edge) - 16px);background:var(--pt-pop-bg);border:1px solid var(--pt-find-bd);border-radius:8px;box-shadow:0 0 0 2px var(--pt-find-ring);color:var(--pt-muted)}
    .pt-find input{height:31px;flex:1;width:0;min-width:0;color:var(--pt-ink);outline:none;font-size:13px}
    .pt-find input::placeholder{color:var(--pt-light)}
    .pt-find input:focus-visible{outline:none}
    .pt-find .pt-icon{width:24px;height:24px}
    /* 搜索结果摘要栏与未读清理条 */
    .pt-resultline{font-size:12px;color:var(--pt-muted);padding:8px calc(var(--edge) - 6px) 5px var(--edge);display:flex;align-items:center;justify-content:space-between;gap:8px;flex:none}
    .pt-resultline button,.pt-empty button{color:var(--pt-accent);padding:4px 6px;border-radius:5px;font-size:12px}
    .pt-resultline button:hover,.pt-empty button:hover{background:var(--pt-hover)}
    .tree-unread-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;height:26px;margin:4px var(--edge) 2px;padding:0 6px 0 10px;border-radius:7px;background:var(--pt-active-bg);color:var(--pt-active-fg);font-size:11.5px;flex:none}
    .tree-unread-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .tree-clear-unread-btn{height:20px;padding:0 8px;border-radius:999px;font-size:11px;font-weight:560;color:#ffffff;background:var(--pt-accent);white-space:nowrap;flex:none}
    .tree-clear-unread-btn:hover{filter:brightness(1.08);color:#ffffff}
    /* 主体树滚动区：自然延伸至宿主底部设置上方，多选时按操作条实测高度留白 */
    .tree-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:none;padding:3px 0 6px;scroll-padding-block:6px}
    .tree-scroll::-webkit-scrollbar{display:none}
    .sidebar-tree[data-multi-select=true] .tree-scroll{padding-bottom:calc(var(--selection-bar-h,76px) + 16px)}
    .tree-scroll .folder,.tree-scroll .ungrouped{margin:0;padding:0;border-left:0}
    .tree-scroll details>summary{list-style:none;user-select:none;-webkit-user-select:none}
    .tree-scroll details>summary::-webkit-details-marker{display:none}
    /* 一级分区（10px 分隔间距 + 两端 --edge 细线 + 34px 标题行） */
    .tree-scroll .pt-section{position:relative}
    .tree-scroll .pt-section+.pt-section{margin-top:5px;padding-top:5px}
    .tree-scroll .pt-section+.pt-section::before{content:'';position:absolute;inset-inline:var(--edge);top:0;height:1px;background:var(--pt-line);pointer-events:none}
    .tree-scroll .pt-section>summary.pt-heading{position:relative;display:flex;align-items:center;height:34px;min-height:34px;margin:0 var(--inset);padding:0 calc(var(--axis) - var(--inset) - 8px) 0 calc(var(--axis) - var(--inset) - 9px);gap:0;border:0;border-radius:7px;cursor:pointer;transition:background .14s ease,color .14s ease}
    .tree-scroll .pt-section>summary.pt-heading:hover{background:var(--pt-hover)}
    .tree-scroll .pt-section>summary.pt-heading:active{background:var(--pt-press)}
    /* 已聚焦分区的吸顶返回标题栏：不新增常驻底栏，滚动时贴顶展示「← 显示所有分区」 */
    .tree-scroll details[data-focused=true]>summary.pt-focused-heading{position:sticky;top:0;z-index:4;margin:0;padding:0 var(--edge) 0 calc(var(--axis) - 9px);border-radius:0;background:var(--pt-paper);cursor:default}
    .tree-scroll details[data-focused=true]>summary.pt-focused-heading::after{content:'';position:absolute;inset-inline:var(--edge);bottom:0;height:1px;background:var(--pt-line);pointer-events:none}
    .tree-scroll details[data-focused=true]>summary.pt-focused-heading:hover,.tree-scroll details[data-focused=true]>summary.pt-focused-heading:active{background:var(--pt-paper)}
    .tree-scroll details[data-focused=true]>summary.pt-focused-heading>.count{margin-right:8px}
    .pt-focus-exit{flex:none;margin-left:auto;height:24px;padding:0 8px;border-radius:6px;gap:4px;font-size:12px;font-weight:500;color:var(--pt-accent);background:var(--pt-active-bg)}
    .pt-focus-exit:hover{background:var(--pt-active-hover);color:var(--pt-active-fg)}
    .pt-symbol{flex:0 0 18px;width:18px;height:18px;margin-right:calc(var(--title-x) - var(--axis) - 9px);display:inline-grid;place-items:center;color:var(--pt-accent)}
    .pt-symbol .folder-icons{display:inline-flex;align-items:center;justify-content:center}
    .pt-symbol .folder-open{display:none}
    details.pt-section[open]:not([data-empty=true])>summary .pt-symbol .folder-closed{display:none}
    details.pt-section[open]:not([data-empty=true])>summary .pt-symbol .folder-open{display:block}
    .pt-symbol-emoji{font-size:15px;line-height:1;display:inline-flex;align-items:center;justify-content:center}
    .tree-scroll .pt-section>summary .folder-name{font-size:13.5px;line-height:19px;letter-spacing:.05px;font-weight:600;color:var(--pt-ink);flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .tree-scroll .pt-section>summary>.count{position:static;right:auto;top:auto;transform:none;min-width:auto;text-align:left;flex:none;margin-left:7px;margin-right:34px;line-height:18px;font-size:11.5px;color:var(--pt-group-count);font-weight:400;letter-spacing:0;opacity:1}
    .tree-scroll .pt-section:not([data-focused=true])>summary.pt-heading:hover>.count,.tree-scroll .pt-section:not([data-focused=true])>summary.pt-heading:focus-within>.count{margin-right:88px}
    .tree-scroll .ungrouped.pt-section:not([data-focused=true])>summary.pt-heading:hover>.count,.tree-scroll .ungrouped.pt-section:not([data-focused=true])>summary.pt-heading:focus-within>.count{margin-right:62px}
    .tree-scroll .pt-section>summary>.tree-chevron,.tree-scroll .pt-sub-node>summary>.tree-chevron{width:16px;height:16px;margin-left:auto;color:var(--pt-chev);flex:none;transform:none;transition:transform .22s var(--pt-ease)}
    .tree-scroll .pt-sub-node>summary>.tree-chevron{padding:.5px;color:var(--pt-sub-chev)}
    .tree-scroll details.pt-section:not([open])>summary>.tree-chevron,.tree-scroll details.pt-sub-node:not([open])>summary>.tree-chevron{transform:rotate(-90deg)}
    .tree-scroll details.pt-section[open]>summary>.tree-chevron,.tree-scroll details.pt-sub-node[open]>summary>.tree-chevron{transform:none}
    /* 悬停/聚焦操作区：常态零噪音，已聚焦时保留聚焦按钮高亮，不移动右侧箭头与标题列 */
    .tree-actions{position:absolute;right:calc(var(--axis) - var(--inset) + 14px);top:50%;transform:translateY(-50%);display:flex;align-items:center;gap:2px;pointer-events:none;z-index:2}
    .tree-actions button{width:24px;height:24px;min-width:24px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--pt-muted);opacity:0;pointer-events:none;transition:opacity .14s ease,background .14s ease,color .14s ease}
    .tree-actions .pt-focus-btn{width:26px;height:26px;min-width:26px;border-radius:7px}
    .tree-scroll summary:hover>.tree-actions,.tree-scroll summary:focus-within>.tree-actions{pointer-events:auto}
    .tree-scroll summary:hover>.tree-actions button,.tree-scroll summary:focus-within>.tree-actions button{opacity:1;pointer-events:auto}
    .tree-actions .pt-focus-btn[aria-pressed=true]{opacity:1;pointer-events:auto;color:var(--pt-accent);background:var(--pt-focus-bg)}
    .tree-actions button:hover{background:var(--pt-btn-hover);color:var(--pt-ink)}
    .tree-actions .pt-focus-btn[aria-pressed=true]:hover{background:var(--pt-active-hover);color:var(--pt-accent)}
    .tree-actions button[data-tree-action=delete]:hover{color:var(--pt-danger);background:color-mix(in srgb,var(--pt-danger) 12%,transparent)}
    /* 二级及更深子目录（按 --depth 自动向右阶梯缩进） */
    .tree-scroll .pt-sub-node{--depth-extra:calc((var(--depth,1) - 1) * var(--deep-step));--node-axis:calc(var(--folder-axis) + var(--depth-extra));--node-title-x:calc(var(--folder-x) + var(--depth-extra))}
    .tree-scroll .pt-sub-node>summary.pt-sub{position:relative;display:flex;align-items:center;justify-content:flex-start;gap:0;height:var(--rh);min-height:var(--rh);margin:0 var(--inset) 0 calc(var(--node-axis) - 14px);padding:0 calc(var(--axis) - var(--inset) - 8px) 0 6px;border:0;border-radius:6px;color:var(--pt-sub-fg);cursor:pointer;transition:background .14s ease,color .14s ease}
    .tree-scroll .pt-sub-node>summary.pt-sub:hover{background:var(--pt-hover)}
    .tree-scroll .pt-sub-node>summary.pt-sub:active{background:var(--pt-press)}
    .pt-sub-icon{width:16px;height:16px;flex:none;display:inline-flex;align-items:center;justify-content:center;color:var(--pt-sub-folder);margin-right:calc(var(--node-title-x) - var(--node-axis) - 8px)}
    .pt-sub-icon .folder-icons{display:inline-flex;align-items:center;justify-content:center}
    .pt-sub-icon .folder-open{display:none}
    details.pt-sub-node[open]:not([data-empty=true])>summary .pt-sub-icon .folder-closed{display:none}
    details.pt-sub-node[open]:not([data-empty=true])>summary .pt-sub-icon .folder-open{display:block}
    .tree-scroll .pt-sub-node>summary .folder-name{font-size:13px;font-weight:500;flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .tree-scroll .pt-sub-node>summary>.count{position:static;right:auto;top:auto;transform:none;min-width:auto;text-align:left;flex:none;margin:0 8px 0 7px;color:var(--pt-sub-count);font-size:11px;font-weight:400;opacity:1}
    .tree-scroll .pt-sub-node>summary.pt-sub:hover>.count,.tree-scroll .pt-sub-node>summary.pt-sub:focus-within>.count{margin-right:60px}
    .tree-scroll .pt-sub-node[data-empty=true]>summary.pt-sub:hover,.tree-scroll .pt-sub-node[data-empty=true]>summary.pt-sub:focus-within{padding-right:84px}
    .tree-scroll .pt-sub-node[data-empty=true]>summary.pt-sub{color:var(--pt-muted)}
    .tree-scroll .pt-sub-node[data-empty=true]>summary .pt-sub-icon{color:var(--pt-sub-folder-void)}
    .tree-scroll .pt-sub-node[data-empty=true]>summary .folder-name{font-weight:400}
    .tree-scroll .pt-sub-node[data-empty=true]>summary>.count,.tree-scroll .pt-sub-node[data-empty=true]>summary>.tree-chevron{display:none}
    /* 可点击更换图标的热区（不破坏中轴尺寸） */
    .node-icon-trigger{display:inline-flex;align-items:center;justify-content:center;border-radius:5px;flex:none;cursor:pointer;transition:transform 120ms var(--pt-ease)}
    .node-icon-trigger:hover{transform:scale(1.08)}
    .folder-prompt-badge{flex:none;width:18px;height:18px;min-width:18px;padding:0;margin-left:4px;border:0;border-radius:5px;display:inline-flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--pt-accent) 12%,transparent);color:var(--pt-accent);cursor:pointer;opacity:.88;transition:opacity 120ms ease,background 120ms ease,transform 120ms var(--pt-ease)}
    .folder-prompt-badge:hover{opacity:1;background:color-mix(in srgb,var(--pt-accent) 20%,transparent);transform:scale(1.06)}
    .folder-prompt-badge:focus-visible{outline:2px solid var(--pt-accent);outline-offset:1px;opacity:1}
    .project-emoji-icon,.folder-emoji-icon{font-size:14.5px;line-height:1;display:inline-flex;align-items:center;justify-content:center}
    /* 全部项目模式下的项目分组头：独立容器头底色、细描边与胶囊计数，与内缩分区树形成明确层级落差 */
    .project-group{position:relative;margin:0}
    .project-group+.project-group{margin-top:8px;padding-top:8px}
    details.project-group[open]+.project-group{margin-top:11px;padding-top:10px}
    .project-group+.project-group::before{content:'';position:absolute;inset-inline:var(--edge);top:0;height:1px;background:color-mix(in srgb,var(--pt-text) ${theme.isDark ? '13%' : '10%'},transparent);pointer-events:none}
    .tree-scroll .project-group>summary{position:relative;display:flex;align-items:center;height:36px;min-height:36px;margin:2px var(--inset) 4px;padding:0 calc(var(--edge) - var(--inset) - 1px) 0 calc(var(--axis) - var(--inset) - 11px);gap:0;border:1px solid color-mix(in srgb,var(--pt-text) ${theme.isDark ? '12%' : '9.5%'},transparent);border-radius:8px;background:color-mix(in srgb,var(--pt-text) ${theme.isDark ? '7.5%' : '5%'},var(--pt-paper));cursor:pointer;transition:background .14s ease,border-color .14s ease}
    .tree-scroll .project-group>summary:hover{background:color-mix(in srgb,var(--pt-text) ${theme.isDark ? '11%' : '7.5%'},var(--pt-paper));border-color:color-mix(in srgb,var(--pt-text) ${theme.isDark ? '18%' : '14%'},transparent)}
    .tree-scroll details.project-group[open]>summary{background:color-mix(in srgb,var(--pt-accent) ${theme.isDark ? '12%' : '6.5%'},color-mix(in srgb,var(--pt-text) ${theme.isDark ? '5%' : '3.2%'},var(--pt-paper)));border-color:color-mix(in srgb,var(--pt-accent) ${theme.isDark ? '28%' : '20%'},transparent)}
    .tree-scroll details.project-group[open]>summary:hover{background:color-mix(in srgb,var(--pt-accent) ${theme.isDark ? '16%' : '9.5%'},color-mix(in srgb,var(--pt-text) ${theme.isDark ? '6%' : '3.5%'},var(--pt-paper)));border-color:color-mix(in srgb,var(--pt-accent) ${theme.isDark ? '38%' : '28%'},transparent)}
    .tree-scroll .project-group>summary>.tree-chevron{width:14px;height:14px;color:var(--pt-chev);flex:none;margin-left:0;transform:none;transition:transform .22s var(--pt-ease)}
    .tree-scroll details.project-group:not([open])>summary>.tree-chevron{transform:rotate(-90deg)}
    .tree-scroll .project-group>summary>.project-name{font-size:13.5px;font-weight:700;letter-spacing:-.15px;color:var(--pt-ink);flex:0 1 auto;min-width:24px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .tree-scroll .project-group>summary>.count{position:static;right:auto;top:auto;transform:none;min-width:auto;display:inline-flex;align-items:center;justify-content:center;height:18px;padding:0 6px;border-radius:999px;background:color-mix(in srgb,var(--pt-text) ${theme.isDark ? '11%' : '7%'},transparent);text-align:center;flex:none;margin-left:7px;font-size:11px;font-weight:600;line-height:1;color:var(--pt-group-count);opacity:1}
    .tree-scroll details.project-group[open]>summary>.count{background:color-mix(in srgb,var(--pt-accent) ${theme.isDark ? '22%' : '12%'},transparent);color:var(--pt-accent)}
    .tree-scroll .project-group[data-project-status-filter]:not([data-project-status-filter=""])>summary>.count{color:var(--pt-accent);font-weight:600}
    .project-group .project-icon-trigger{width:20px;height:20px;margin-right:calc(var(--title-x) - var(--axis) - 10px)}
    /* 项目内挂载的一级分区：向右缩进至项目标题起点下方、左侧以项目图标正下方细竖线串联，去通栏横线、降轻字重与行高 */
    .tree-scroll .project-group>.pt-section{--pg-spine-x:calc(var(--edge) + 8px);--pg-row-left:calc(var(--pg-spine-x) + 8px);--axis:calc(var(--edge) + 8px + var(--pg-indent));--title-x:calc(var(--base-title-x) + var(--pg-indent));--session-x:calc(var(--title-x) + var(--step));--folder-x:calc(var(--title-x) + 2 * var(--step));--child-x:calc(var(--title-x) + 3 * var(--step));--folder-axis:calc(var(--axis) + 2 * var(--step))}
    .tree-scroll .project-group>.pt-section::after{content:'';position:absolute;left:var(--pg-spine-x);top:0;bottom:0;width:1.5px;border-radius:1px;background:color-mix(in srgb,var(--pt-text) ${theme.isDark ? '14%' : '11%'},transparent);pointer-events:none;z-index:1}
    .tree-scroll .project-group>.pt-section:first-of-type::after{top:2px}
    .tree-scroll .project-group>.pt-section:last-of-type::after{bottom:8px}
    .tree-scroll .project-group>.pt-section+.pt-section{margin-top:1px;padding-top:0}
    .tree-scroll .project-group>.pt-section+.pt-section::before{display:none}
    .tree-scroll .project-group>.pt-section>summary.pt-heading{height:30px;min-height:30px;margin:0 var(--inset) 0 var(--pg-row-left);padding:0 calc(var(--edge) - var(--inset)) 0 calc(var(--axis) - var(--pg-row-left) - 8px);border-radius:6px}
    .tree-scroll .project-group>.pt-section>summary.pt-heading .pt-symbol{flex:0 0 16px;width:16px;height:16px;margin-right:calc(var(--title-x) - var(--axis) - 8px);opacity:.9}
    .tree-scroll .project-group>.pt-section>summary.pt-heading .folder-name{font-size:13px;line-height:18px;font-weight:500;color:var(--pt-sub-fg)}
    .tree-scroll .project-group>.pt-section>summary.pt-heading>.count{font-size:11px;color:var(--pt-sub-count)}
    .tree-scroll .project-group>.pt-section>summary.pt-heading>.tree-actions{right:calc(var(--edge) - var(--inset) + 22px)}
    .tree-scroll .project-group>.pt-section>.tree-session{--row-left:var(--pg-row-left)}
    .tree-scroll .project-group>.pt-section .pt-sub-node>summary.pt-sub{padding-right:calc(var(--edge) - var(--inset))}
    .tree-scroll .project-group>.pt-section .pt-sub-node>summary.pt-sub>.tree-actions{right:calc(var(--edge) - var(--inset) + 22px)}
    .tree-scroll .project-group>.pt-section[data-focused=true]::after{display:none}
    .tree-scroll .project-group>.pt-section[data-focused=true]>summary.pt-focused-heading{margin:0;padding:0 var(--edge) 0 calc(var(--axis) - 9px);height:34px;min-height:34px;border-radius:0}
    .tree-scroll .project-group>.project-filter-empty{margin-left:calc(var(--edge) + 16px)}
    /* 项目行操作按钮参与弹性流并在悬停/聚焦时从零宽展开，避免与左侧状态快筛胶囊重叠 */
    .tree-scroll .project-group>summary>.tree-actions{position:static;right:auto;top:auto;transform:none;margin-left:auto;padding-left:0;margin-right:0;flex:none;max-width:0;overflow:hidden;transition:max-width 160ms var(--pt-ease),padding-left 160ms var(--pt-ease),margin-right 160ms var(--pt-ease)}
    .tree-scroll .project-group>summary:hover>.tree-actions,.tree-scroll .project-group>summary:focus-within>.tree-actions{max-width:60px;padding-left:6px;margin-right:4px;overflow:visible}
    .project-group .project-status-filters{display:inline-flex;align-items:center;gap:3px;flex:none;margin-left:0;transition:opacity 140ms ease,max-width 160ms var(--pt-ease),margin-left 160ms var(--pt-ease)}
    .project-status-filters[data-has-active=false]{max-width:0;overflow:hidden;opacity:0;pointer-events:none}
    .tree-scroll .project-group>summary:hover .project-status-filters,.tree-scroll .project-group>summary:focus-within .project-status-filters,.project-status-filters[data-has-active=true],.project-status-filters[data-menu-open=true]{max-width:220px;margin-left:6px;overflow:visible;opacity:1;pointer-events:auto}
    .psf-chip{display:inline-flex;align-items:center;gap:3px;height:18px;padding:0 5px;border-radius:6px;border:1px solid color-mix(in srgb,var(--border) ${theme.isDark ? '80%' : '88%'},transparent);background:transparent;font-size:10px;line-height:1;font-weight:500;color:var(--muted);white-space:nowrap}
    .psf-chip[data-has-count=false][aria-pressed=false]{opacity:.62;border-color:color-mix(in srgb,var(--border) 58%,transparent)}
    .psf-chip[data-has-count=true][aria-pressed=false]{opacity:1;color:color-mix(in srgb,var(--text) 84%,var(--muted))}
    .psf-chip[aria-pressed=false]:hover{opacity:1;color:var(--text);border-color:var(--border-strong);background:var(--pt-hover)}
    .psf-chip[aria-pressed=true]{opacity:1;font-weight:600;color:var(--pill-text,var(--pt-accent));background:color-mix(in srgb,var(--status-color,var(--pt-accent)) ${theme.isDark ? '19%' : '11%'},var(--pt-paper));border-color:color-mix(in srgb,var(--status-color,var(--pt-accent)) ${theme.isDark ? '58%' : '50%'},transparent)}
    .psf-chip[data-state=idle][aria-pressed=true]{color:var(--text);background:color-mix(in srgb,var(--muted) ${theme.isDark ? '22%' : '13%'},var(--pt-paper));border-color:color-mix(in srgb,var(--muted) ${theme.isDark ? '62%' : '54%'},transparent)}
    .psf-check-badge{display:inline-flex;align-items:center;justify-content:center;width:11px;height:11px;border-radius:3px;flex:none;background:var(--status-color,var(--pt-accent));color:${theme.isDark ? '#0f172a' : '#ffffff'}}
    .psf-clear-btn{width:18px;padding:0;justify-content:center;border-color:transparent;color:var(--muted)}
    .psf-clear-btn:hover{color:var(--pt-danger);background:color-mix(in srgb,var(--pt-danger) 10%,transparent)}
    .psf-dot{width:5.5px;height:5.5px;border-radius:50%;flex:none;background:var(--status-color,var(--muted))}
    .psf-dot[data-hollow=true]{background:transparent!important;border:1.4px solid var(--status-color,var(--muted));box-shadow:none}
    .psf-dot-attention{background:linear-gradient(135deg,var(--pt-accent),var(--pt-success))}
    .psf-num{font-size:10px;line-height:1;opacity:.88}
    .psf-more-btn{min-width:19px;padding:0 3px;justify-content:center;gap:2px}
    .psf-more-btn .psf-caret{opacity:.76;transition:transform 120ms ease}
    .psf-more-btn[aria-expanded=true] .psf-caret{transform:rotate(180deg);opacity:1}
    .project-filter-empty{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:4px var(--edge);padding:6px 10px;border-radius:8px;background:var(--pt-hover);color:var(--pt-muted);font-size:12px}
    .project-filter-empty button{flex:none;padding:3px 8px;font-size:11.5px;border-radius:6px;color:var(--pt-accent);font-weight:550}
    .project-filter-empty button:hover{background:var(--pt-active-bg)}
    /* 会话行：选中背景与文字对齐分离计算，统一右时间列 */
    .tree-session{--row-left:var(--inset);--text-x:var(--session-x);position:relative;display:flex;align-items:center;justify-content:space-between;height:var(--rh);min-height:var(--rh);width:calc(100% - var(--row-left) - var(--inset));margin:0 var(--inset) 0 var(--row-left);padding:0 calc(var(--edge) - var(--inset)) 0 calc(var(--text-x) - var(--row-left));border:0;border-radius:7px;background:transparent;color:var(--pt-text);font-size:13px;line-height:1.4;text-align:left;gap:9px;box-shadow:none;transition:background .14s ease,color .14s ease,box-shadow .14s ease}
    .tree-session:hover{background:var(--pt-hover);border-color:transparent;color:var(--pt-ink)}
    .tree-session:active{background:var(--pt-press)}
    .tree-session .row-title{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:1;width:100%;min-width:0;overflow:hidden}
    .tree-session .pt-title-group{display:flex;align-items:center;gap:5px;flex:1;min-width:0;overflow:hidden}
    .tree-session .title{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0;text-align:left}
    /* 普通会话不增加图标；未读用极轻量左中轴圆点标识且不推移标题左缘 */
    .tree-session .status-dot{display:none}
    .tree-session[data-status-kind=unread]:not([data-current=true])::before{content:'';position:absolute;left:calc(var(--axis) - var(--row-left));top:50%;transform:translate(-50%,-50%);width:6px;height:6px;border-radius:50%;background:var(--pt-accent);pointer-events:none}
    .tree-session[data-status-kind=unread] .title{font-weight:600}
    .tree-session .status-pill{display:none}
    /* 右侧时间与实时状态列 */
    .tree-session .pt-right{display:flex;align-items:center;justify-content:flex-end;flex:none;color:var(--pt-muted);font-weight:400;font-size:11.5px;white-space:nowrap;gap:5px}
    .tree-session .session-time{flex:none;font-size:11.5px;color:inherit;margin:0;white-space:nowrap}
    .tree-session .pt-right.pt-repeat{opacity:0;transition:opacity .14s ease}
    .tree-session:hover .pt-right.pt-repeat,.tree-session:focus-visible .pt-right.pt-repeat,.tree-session[data-current=true] .pt-right.pt-repeat{opacity:1}
    .tree-session .pt-right.running{color:var(--pt-success);gap:6px;font-weight:500}
    .tree-session .pt-right.pt-status-waiting{color:var(--pt-warn);gap:5px;font-weight:500}
    .tree-session .pt-right.pt-status-error{color:var(--pt-danger);gap:5px;font-weight:500}
    .tree-session .pt-right.running .session-time,.tree-session .pt-right.pt-status-live .session-time{display:none}
    .pt-live-dot{width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}
    .pt-wave{display:flex;gap:2px;align-items:center;height:13px;flex:none}
    .pt-wave i{display:block;width:2px;border-radius:1px;height:6px;background:currentColor;animation:pt-sound 1s ease-in-out infinite alternate}
    .pt-wave i:nth-child(2){height:12px;animation-delay:-.55s}
    .pt-wave i:nth-child(3){height:8px;animation-delay:-.25s}
    @keyframes pt-sound{from{transform:scaleY(.55)}to{transform:scaleY(1.08)}}
    /* 批量选中态 vs 当前会话态 vs 键盘焦点态清晰分层 */
    .tree-session[aria-selected=true]{background:color-mix(in srgb,var(--pt-accent) ${theme.isDark ? '14%' : '8%'},transparent);border-color:transparent;color:var(--pt-ink)}
    .tree-session[aria-selected=true]:hover{background:color-mix(in srgb,var(--pt-accent) ${theme.isDark ? '20%' : '12%'},transparent);color:var(--pt-ink)}
    .sidebar-tree[data-multi-select=true] .tree-session[aria-selected=true]{background:color-mix(in srgb,var(--pt-accent) ${theme.isDark ? '18%' : '10%'},transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--pt-accent) 36%,transparent)}
    .tree-session[data-current=true]{color:var(--pt-active-fg);background:var(--pt-active-bg);font-weight:500;border-color:transparent}
    .tree-session[data-current=true] .title{color:var(--pt-active-fg);font-weight:500}
    .tree-session[data-current=true] .pt-right:not(.running):not(.pt-status-live){color:var(--pt-active-muted)}
    .tree-session[data-current=true]::before{content:'';position:absolute;left:calc(var(--axis) - var(--row-left));top:50%;transform:translate(-50%,-50%);width:3px;height:13px;background:var(--pt-active-bar);border-radius:3px;pointer-events:none}
    .tree-session[data-current=true]:hover{background:var(--pt-active-hover);color:var(--pt-active-fg)}
    .tree-session[data-locate-pulse=true]{animation:locate-pulse 1.25s ease-out}
    .tree-session:focus{outline:none}
    .tree-session:focus-visible{outline:2px solid var(--pt-focus-ring);outline-offset:-2px}
    /* 二级及更深子目录下的会话：单条用短弯线，多条自动以连续竖干贯通至末项，杜绝浮空断连 */
    .tree-scroll .pt-sub-node>.tree-session{--row-left:calc(var(--node-axis) - 14px);--text-x:calc(var(--child-x) + var(--depth-extra,0px))}
    .tree-scroll .pt-sub-node>.tree-session::after{content:'';position:absolute;box-sizing:border-box;left:14px;transform:translateX(-.5px);top:0;width:calc(var(--child-x) - var(--folder-axis) - 10px);height:calc(50% + .5px);border:solid var(--pt-connector);border-width:0 0 1px 1px;border-bottom-left-radius:6px;pointer-events:none;z-index:1}
    .tree-scroll .pt-sub-node>.tree-session[data-current=true]::before,.tree-scroll .pt-sub-node>.tree-session[data-status-kind=unread]::before{display:none}
    .tree-scroll .pt-sub-node>.tree-session:has(~ .tree-session,~ .pt-sub-node)::before{display:block;content:'';position:absolute;left:14px;transform:translateX(-.5px);top:calc(50% - 6px);bottom:0;width:1px;height:auto;background:var(--pt-connector);border-radius:0;pointer-events:none;z-index:0}
    .tree-scroll .pt-sub-node>.tree-session[data-current=true]::after{border-color:var(--pt-active-branch)}
    /* 会话悬停/键盘聚焦时显露快速归档钮，不遮挡重复日期 */
    .tree-session .session-quick-move{display:inline-flex;align-items:center;justify-content:center;width:0;height:20px;overflow:hidden;opacity:0;border-radius:5px;color:var(--pt-muted);flex:none;cursor:pointer;transition:width .12s ease,opacity .12s ease,background .12s ease,color .12s ease}
    .tree-session:hover .session-quick-move,.tree-session:focus-within .session-quick-move{width:20px;opacity:.85}
    .tree-session .session-quick-move:hover{opacity:1;background:var(--pt-btn-hover);color:var(--pt-ink)}
    .tree-session .tag{font-size:10px;line-height:14px;padding:0 5px;max-width:52px;min-width:0;overflow:hidden;text-overflow:ellipsis;border-color:transparent;border-radius:4px;background:var(--pt-hover);color:var(--pt-muted);flex:none}
    .tree-session .session-mark{color:var(--pt-light);font-size:10px;flex:none}
    .fork-glyph{flex:none;font-size:10.5px;line-height:1;color:var(--pt-accent);opacity:.85}
    .btw-glyph{flex:none;font-size:9.5px;line-height:14px;padding:0 4px;border-radius:4px;background:var(--pt-active-bg);color:var(--pt-accent);font-weight:600}
    .fork-wt-chip{flex:none;font-size:9.5px;line-height:14px;padding:0 5px;max-width:68px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:4px;background:var(--pt-hover);color:var(--pt-muted);border:0}
    .fork-toggle-btn{flex:none;display:inline-flex;align-items:center;gap:2px;font-size:9.5px;line-height:14px;padding:0 5px;border-radius:4px;border:0;background:var(--pt-hover);color:var(--pt-muted);cursor:pointer}
    .fork-toggle-btn:hover{background:var(--pt-active-bg);color:var(--pt-accent)}
    .tree-fork-children{position:relative}
    .tree-fork-children>.tree-session{--text-x:calc(var(--session-x) + 14px)}
    .tree-scroll .pt-sub-node .tree-fork-children>.tree-session{--row-left:calc(var(--node-axis) - 14px);--text-x:calc(var(--child-x) + var(--depth-extra,0px) + 14px)}
    /* 聚焦按日分组与平铺列表视图 */
    .pt-date{height:30px;display:flex;align-items:center;margin:9px var(--edge) 3px;color:var(--pt-muted);font-size:11.5px;gap:10px}
    .pt-date::after{content:'';height:1px;background:var(--pt-line);flex:1}
    .pt-byday>.tree-session{--text-x:var(--session-x);height:calc(var(--rh) + 4px);min-height:calc(var(--rh) + 4px)}
    .pt-byday>.tree-folder-pager{margin-top:5px}
    .pt-alt>.pt-date{margin:3px var(--edge) 0}
    .pt-alt>.tree-session{--text-x:var(--title-x)}
    .pt-alt>.tree-folder-pager{margin-left:calc(var(--title-x) - 9px)}
    /* 分页条：与会话文字左缘严格对齐，高 28px */
    .tree-folder-pager{position:relative;display:flex;align-items:center;gap:4px;height:28px;margin:0 var(--edge) 0 calc(var(--session-x) - 9px);padding:0}
    .tree-scroll .pt-sub-node>.tree-folder-pager{margin-left:calc(var(--child-x) + var(--depth-extra,0px) - 9px)}
    .tree-folder-pager .pager-more-btn{height:28px;padding:0 9px;border:0;border-radius:6px;background:transparent;color:var(--pt-more-fg);font-size:12px;font-weight:450;gap:5px;justify-content:flex-start;min-width:0;overflow:hidden;text-overflow:ellipsis}
    .tree-folder-pager .pager-more-btn:hover{background:var(--pt-hover);color:var(--pt-accent)}
    .tree-folder-pager .pager-chev{color:inherit;flex:none}
    .tree-folder-pager .pager-sub-btn{height:24px;padding:0 6px;border:0;border-radius:5px;background:transparent;color:var(--pt-light);font-size:11px;font-weight:450;flex:none}
    .tree-folder-pager .pager-sub-btn:hover{background:var(--pt-hover);color:var(--pt-accent)}
    .tree-folder-pager .pager-progress{display:none;flex:none;font-size:10.5px;color:var(--pt-light);margin-left:auto}
    .tree-folder-pager:hover .pager-progress,.tree-folder-pager:focus-within .pager-progress{display:inline}
    /* 空态与高亮词 */
    .pt-empty{height:100%;min-height:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:var(--pt-muted);font-size:13px;padding:20px}
    .pt-empty.pt-empty-project{height:auto;min-height:112px;padding:22px 16px 16px}
    .pt-empty-actions{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap}
    .pt-empty svg{margin-bottom:4px;opacity:.75}
    .tree-panel mark{color:var(--pt-mark-fg);border-radius:3px;background:var(--pt-mark-bg);padding:0 1px}
    /* 统一弹出菜单 .pt-pop：项目菜单 274px 四列齐排，选项菜单含行间距分段选择 */
    .pt-pop{position:absolute;z-index:26;background:var(--pt-pop-bg);min-width:176px;max-width:calc(100% - 20px);padding:5px;border-radius:11px;border:1px solid var(--pt-pop-bd);box-shadow:var(--pt-pop-shadow);transform-origin:top;animation:pt-appear .15s var(--pt-ease);max-height:calc(100% - 50px);overflow-x:hidden;overflow-y:auto;pointer-events:auto;outline:none}
    .pt-pop:focus{outline:none}
    .pt-pop[data-menu-kind=project]{width:274px}
    .pt-pop[data-menu-kind=options]{min-width:224px}
    @keyframes pt-appear{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}
    .pt-pop button{width:100%;height:31px;border-radius:6px;justify-content:flex-start;padding:0 9px;gap:8px;font-size:12.5px;color:var(--pt-ink)}
    .pt-pop button:hover:not(:disabled){background:var(--pt-hover);color:var(--pt-ink)}
    .pt-pop button svg{color:var(--pt-muted);flex:none}
    .pt-pop button.pt-pop-project-row{display:grid;grid-template-columns:15px minmax(0,1fr) auto 15px;align-items:center;gap:0 8px;padding:0 9px}
    .pt-pop button.pt-pop-project-row .pt-pop-ico{width:15px;height:15px;display:inline-flex;align-items:center;justify-content:center}
    .pt-pop button.pt-pop-project-row .pt-pop-num{text-align:right;font-size:11.5px;color:var(--pt-muted);font-variant-numeric:tabular-nums;white-space:nowrap;padding-right:2px}
    .pt-pop button.pt-pop-project-row .pt-pop-check{width:15px;height:15px;display:inline-flex;align-items:center;justify-content:center;color:var(--pt-accent)}
    .pt-pop button.pt-pop-project-row .pt-pop-check svg{color:var(--pt-accent)}
    .pt-pop button.pt-pop-project-row[aria-checked=true]{background:var(--pt-active-bg);color:var(--pt-active-fg);font-weight:500}
    .pt-pop button.pt-pop-project-row[aria-checked=true] .pt-pop-ico svg{color:var(--pt-active-fg)}
    .pt-pop button.pt-pop-project-row[aria-checked=true] .pt-pop-num{color:var(--pt-active-muted)}
    .pt-pop button.pt-pop-project-row[aria-checked=true]:hover{background:var(--pt-active-hover);color:var(--pt-active-fg)}
    .pt-pop .pt-pop-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
    .pt-pop .pt-pop-end{margin-left:auto;display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--pt-muted);flex:none}
    .pt-pop .pt-pop-end svg{color:var(--pt-accent)}
    .pt-pop .pt-pop-end svg.pt-sub-arrow{color:var(--pt-light)}
    .pt-pop .pt-pop-subhead{font-weight:550;color:var(--pt-ink)}
    .pt-pop .pt-pop-seg-row{display:flex;align-items:center;justify-content:space-between;height:32px;padding:0 6px 0 9px;gap:8px;font-size:12.5px;color:var(--pt-ink)}
    .pt-pop .pt-pop-seg-label{flex:none;white-space:nowrap}
    .pt-pop .pt-seg{display:inline-flex;align-items:center;padding:2px;border-radius:7px;background:var(--pt-hover);gap:1px;flex:none}
    .pt-pop .pt-seg-btn{width:auto;height:22px;padding:0 8px;border-radius:5px;justify-content:center;gap:0;font-size:11.5px;font-weight:450;color:var(--pt-muted);background:transparent}
    .pt-pop .pt-seg-btn:hover{background:transparent;color:var(--pt-ink)}
    .pt-pop .pt-seg-btn[aria-pressed=true]{background:var(--pt-pop-bg);color:var(--pt-ink);font-weight:600;box-shadow:0 1px 2px rgba(18,24,44,0.10)}
    .pt-pop hr{border:none;height:1px;background:var(--pt-line);margin:4px}
    .pt-pop .pt-caption{color:var(--pt-muted);font-size:11px;margin:4px 9px 3px;display:flex;align-items:center;justify-content:space-between}
    .pt-pop .pt-pop-dot{width:7px;height:7px;border-radius:50%;flex:none}
    .pt-pop .pt-pop-dot.hollow{background:transparent!important;border:1.5px solid var(--pt-muted)}
    /* 窄栏溢出完整标题提示浮条（零定时器，悬停与键盘聚焦同源） */
    .pt-readout{position:absolute;left:12px;right:12px;z-index:20;line-height:1.55;width:max-content;max-width:calc(100% - 24px);color:var(--pt-readout-fg);background:var(--pt-readout-bg);box-shadow:0 3px 10px rgba(25,32,57,0.18);border-radius:7px;padding:6px 9px;pointer-events:none;overflow-wrap:anywhere;font-size:12.5px;animation:pt-appear .13s var(--pt-ease)}
    /* 多选按需底部操作岛（贴近面板底缘，滚动区按实测高度留白确保末行可点） */
    .tree-selection{position:absolute;left:10px;right:10px;bottom:8px;z-index:18;display:flex;flex-direction:column;gap:6px;margin:0;padding:8px 10px;border-radius:12px;background:var(--pt-pop-bg);border:1px solid color-mix(in srgb,var(--pt-accent) 42%,var(--pt-pop-bd));box-shadow:var(--pt-pop-shadow);color:var(--pt-ink);font-size:11.5px;animation:pt-appear 140ms var(--pt-ease)}
    .tree-selection-row{display:flex;align-items:center;gap:5px;min-width:0;flex-wrap:wrap}
    .tree-selection-count{font-weight:650;color:var(--pt-accent);white-space:nowrap;font-size:11.5px}
    .tree-selection-spacer{flex:1;min-width:4px}
    .tree-selection select{flex:1;min-width:96px;max-width:100%;height:24px;padding:0 22px 0 8px;font-size:11px;border-radius:7px;background-color:var(--pt-hover);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%237e8493' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 6px center;background-size:12px 12px;appearance:none;-webkit-appearance:none;border:1px solid var(--pt-line);color:var(--pt-ink)}
    .tree-selection button{display:inline-flex;align-items:center;gap:3px;height:24px;padding:0 8px;font-size:11px;border-radius:7px;white-space:nowrap;border:1px solid var(--pt-line);background:var(--pt-paper);color:var(--pt-ink)}
    .tree-selection button:hover{background:var(--pt-hover)}
    .tree-selection button.batch-primary{background:var(--pt-accent);color:#ffffff;border-color:transparent;font-weight:600}
    .tree-selection button.batch-primary:hover{filter:brightness(1.06);color:#ffffff}
    .tree-selection button.batch-danger{color:var(--pt-danger);border-color:color-mix(in srgb,var(--pt-danger) 34%,transparent);background:color-mix(in srgb,var(--pt-danger) 10%,transparent)}
    .tree-selection button.batch-danger:hover{background:var(--pt-danger);color:#ffffff;border-color:transparent}
    .tree-delete-confirm{display:flex;flex-direction:column;gap:5px;padding-top:6px;border-top:1px solid color-mix(in srgb,var(--pt-danger) 28%,var(--pt-line));font-size:11px;color:var(--pt-ink)}
    .tree-delete-confirm-actions{display:flex;justify-content:flex-end;gap:4px}
    /* 内联新建/重命名/删除微卡片 */
    .tree-editor{padding:8px;display:flex;flex-direction:column;gap:7px;background:var(--pt-pop-bg);border:1px solid var(--pt-pop-bd);border-radius:11px;box-shadow:var(--pt-pop-shadow);max-width:calc(100% - 20px);min-width:0;animation:pt-appear 130ms var(--pt-ease);margin:4px var(--inset) 6px var(--inset);width:calc(100% - 2 * var(--inset))}
    .tree-editor input{padding:5px 8px;width:100%;min-width:60px;font-size:12px;border-radius:7px;background:var(--pt-hover);border:1px solid transparent;color:var(--pt-ink)}
    .tree-editor input:focus{background:var(--pt-paper);border-color:var(--pt-find-bd);outline:none;box-shadow:0 0 0 2px var(--pt-find-ring)}
    .tree-editor p{width:100%;font-size:11.5px;line-height:1.45;margin:0;color:var(--pt-muted)}
    .tree-editor-colors{display:flex;align-items:center;gap:7px;padding:1px 2px}
    .tree-color-dot{width:15px;height:15px;min-width:15px;padding:0;border-radius:50%;border:0;cursor:pointer;transition:transform 120ms var(--pt-ease),box-shadow 120ms ease}
    .tree-color-dot:hover{transform:scale(1.18)}
    .tree-color-dot[aria-pressed=true]{box-shadow:0 0 0 2px var(--pt-pop-bg),0 0 0 3.6px currentColor}
    .tree-color-dot-reset{background:transparent;border:1.5px dashed var(--pt-light);color:var(--pt-muted);display:inline-flex;align-items:center;justify-content:center;font-size:9px;line-height:1}
    .tree-editor-actions{display:flex;align-items:center;justify-content:flex-end;gap:5px}
    .tree-editor-actions button{height:24px;padding:0 10px;border-radius:7px;font-size:11.5px;font-weight:550;border:1px solid var(--pt-line);background:var(--pt-paper);color:var(--pt-ink)}
    .tree-editor-actions button:hover{background:var(--pt-hover)}
    .tree-editor-actions button[type=submit]{background:var(--pt-accent);border-color:transparent;color:#ffffff}
    .tree-editor[data-editor=delete] .tree-editor-actions button[type=submit]{background:var(--pt-danger);color:#ffffff}
    .tree-panel>.status{min-height:0;padding:0 10px;font-size:10.5px;position:absolute;left:0;right:0;bottom:8px;pointer-events:none;text-align:center;color:var(--pt-muted)}
    .sidebar-tree[data-multi-select=true] .tree-panel>.status{bottom:calc(var(--selection-bar-h,76px) + 14px)}
    .tree-panel>.status:empty{display:none}
    /* Finder 7 色菜单、项目状态菜单、图标选择器与 Quick Move 弹层 */
    .project-status-menu{position:fixed;z-index:30;min-width:196px;max-width:240px;padding:5px;background:var(--pt-pop-bg);border:1px solid var(--pt-pop-bd);border-radius:11px;box-shadow:var(--pt-pop-shadow);display:flex;flex-direction:column;gap:1px;animation:pt-appear 140ms var(--pt-ease);pointer-events:auto}
    .psf-menu-header{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 6px 4px 8px;font-size:10.5px;color:var(--pt-muted);user-select:none}
    .psf-menu-clear-link{padding:2px 6px;border:0;border-radius:4px;background:transparent;color:var(--pt-accent);font-size:10.5px;line-height:1.2}
    .psf-menu-clear-link:hover{background:var(--pt-active-bg);color:var(--pt-accent)}
    .psf-menu-item{display:flex;align-items:center;gap:6px;width:100%;height:28px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--pt-ink);font-size:12px;text-align:left;justify-content:flex-start}
    .psf-menu-item:hover,.psf-menu-item:focus-visible{background:var(--pt-hover);color:var(--pt-ink)}
    .psf-menu-item[aria-checked=true]{background:var(--pt-active-bg);color:var(--pt-active-fg);font-weight:550}
    .psf-menu-item[data-empty=true]:not([aria-checked=true]){color:var(--pt-muted);opacity:.72}
    .psf-menu-box{width:13px;height:13px;border-radius:3.5px;border:1.3px solid color-mix(in srgb,var(--border-strong) 92%,transparent);display:inline-flex;align-items:center;justify-content:center;flex:none;background:transparent;color:transparent}
    .psf-menu-item[aria-checked=true] .psf-menu-box{border-color:var(--status-color,var(--pt-accent));background:var(--status-color,var(--pt-accent));color:#ffffff}
    .psf-menu-item[data-project-status-preset][aria-checked=true] .psf-menu-box{border-color:var(--pt-accent);background:var(--pt-accent);color:#ffffff}
    .psf-menu-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .psf-menu-count{flex:none;font-size:11px;color:var(--pt-muted);min-width:14px;text-align:right}
    .psf-menu-sep{height:1px;margin:3px 6px;background:var(--pt-line)}
    .folder-action-menu{position:fixed;z-index:35;width:204px;padding:6px;border-radius:11px;background:var(--pt-pop-bg);border:1px solid var(--pt-pop-bd);box-shadow:var(--pt-pop-shadow);display:flex;flex-direction:column;gap:1px;animation:pt-appear 140ms var(--pt-ease);pointer-events:auto}
    .folder-color-strip{display:flex;align-items:center;justify-content:space-between;padding:4px 5px 6px}
    .folder-menu-sep{height:1px;margin:3px 6px;background:var(--pt-line)}
    .folder-menu-item{width:100%;height:28px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--pt-ink);font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left}
    .folder-menu-item:hover:not(:disabled),.folder-menu-item:focus-visible:not(:disabled){background:var(--pt-active-bg);color:var(--pt-active-fg);outline:none}
    .folder-menu-item.danger{color:var(--pt-danger)}
    .folder-menu-item.danger:hover:not(:disabled),.folder-menu-item.danger:focus-visible:not(:disabled){background:color-mix(in srgb,var(--pt-danger) 12%,transparent);color:var(--pt-danger)}
    .folder-menu-kbd{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-size:10px;color:var(--pt-light)}
    .icon-picker-pop{position:fixed;inset:auto;margin:0;z-index:40;overflow:visible;width:min(304px,calc(100vw - 16px));max-height:calc(100vh - 16px);padding:9px;border-radius:12px;background:var(--pt-pop-bg);border:1px solid var(--pt-pop-bd);box-shadow:var(--pt-pop-shadow);display:flex;flex-direction:column;gap:7px;animation:pt-appear 140ms var(--pt-ease);pointer-events:auto}
    .icon-picker-pop::backdrop{display:none}
    .ip-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex:none}
    .ip-tabs{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:var(--ap-seg-track)}
    .ip-tab{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:24px;padding:0 9px;border:0;border-radius:6px;background:transparent;color:var(--pt-muted);font-size:11.5px;font-weight:560;line-height:1;white-space:nowrap}
    .ip-tab:hover{color:var(--pt-ink)}
    .ip-tab[aria-selected=true]{background:var(--ap-seg-thumb);color:var(--pt-ink);font-weight:640;box-shadow:var(--ap-seg-shadow)}
    .ip-tools{display:inline-flex;align-items:center;gap:2px}
    .ip-tool-btn{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--pt-muted)}
    .ip-tool-btn:hover{background:var(--pt-hover);color:var(--pt-ink)}
    .ip-tool-btn[data-ip-action=clear]:hover{color:var(--pt-danger);background:color-mix(in srgb,var(--pt-danger) 12%,transparent)}
    .ip-search{width:100%;min-width:0;height:29px;padding:0 10px;border-radius:8px;border:1px solid transparent;background:var(--pt-hover);color:var(--pt-ink);font-size:12px;line-height:1.2}
    .ip-search:focus{background:var(--pt-paper);border-color:var(--pt-find-bd);outline:none;box-shadow:0 0 0 2px var(--pt-find-ring)}
    .ip-cat-bar{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:2px;padding:2px;border-radius:8px;background:var(--pt-hover);flex:none}
    .ip-cat-btn{display:inline-flex;align-items:center;justify-content:center;width:100%;min-width:0;height:24px;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--pt-muted);font-size:13px;line-height:1;opacity:.76;transition:background 120ms ease,opacity 120ms ease}
    .ip-cat-btn:hover{background:var(--pt-paper);color:var(--pt-ink);opacity:1}
    .ip-cat-btn[aria-pressed=true]{background:var(--ap-seg-thumb);color:var(--pt-ink);opacity:1;box-shadow:var(--ap-seg-shadow)}
    .ip-scroll{position:relative;max-height:256px;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;scrollbar-width:thin;display:flex;flex-direction:column;gap:8px;padding-right:2px}
    .ip-group{display:flex;flex-direction:column;gap:4px}
    .ip-group-title{display:flex;align-items:center;justify-content:space-between;font-size:10.5px;font-weight:600;color:var(--pt-muted);padding:0 2px;line-height:1.3}
    .ip-group-count{font-size:10px;font-weight:500;color:var(--pt-light)}
    .ip-grid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:2px}
    .ip-vector-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
    .ip-vector-btn{display:inline-flex;align-items:center;justify-content:flex-start;gap:6px;width:100%;min-width:0;height:28px;padding:0 9px;border-radius:7px;border:1px solid var(--pt-line);background:var(--pt-paper);color:var(--pt-ink);font-size:11.5px;line-height:1;white-space:nowrap;overflow:hidden}
    .ip-vector-btn:hover{background:var(--pt-hover);color:var(--pt-ink)}
    .ip-vector-btn[aria-pressed=true]{background:var(--pt-active-bg);border-color:var(--pt-accent);color:var(--pt-active-fg)}
    .ip-vector-ico{display:inline-flex;align-items:center;justify-content:center;flex:none}
    .ip-vector-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ip-emoji-btn{height:30px;width:100%;min-width:0;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--pt-ink);font-size:16.5px;line-height:1;display:inline-flex;align-items:center;justify-content:center;transition:background 100ms ease,transform 100ms var(--pt-ease)}
    .ip-emoji-btn:hover{background:var(--pt-hover);color:var(--pt-ink);transform:scale(1.12)}
    .ip-emoji-btn[aria-pressed=true]{background:var(--pt-active-bg);border-color:var(--pt-accent)}
    .ip-custom-btn{display:inline-flex;align-items:center;justify-content:flex-start;gap:8px;width:100%;min-width:0;height:32px;padding:0 10px;border-radius:8px;border:1px dashed var(--pt-accent);background:var(--pt-active-bg);color:var(--pt-active-fg);font-size:12px;font-weight:550;line-height:1;white-space:nowrap;overflow:hidden}
    .ip-custom-btn:hover{background:var(--pt-active-hover);color:var(--pt-active-fg)}
    .ip-custom-glyph{font-size:16px;line-height:1;flex:none}
    .ip-custom-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ip-empty{padding:18px 8px;text-align:center;font-size:11.5px;color:var(--pt-muted);line-height:1.5}
    .ip-color-panel{display:flex;flex-direction:column;gap:8px;padding:2px 2px 4px}
    .ip-color-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
    .ip-color-chip{display:flex;align-items:center;gap:5px;min-width:0;height:28px;padding:0 7px;border-radius:8px;border:1px solid var(--pt-line);background:var(--pt-paper);color:var(--pt-ink);font-size:11px;font-weight:540;line-height:1;white-space:nowrap;overflow:hidden}
    .ip-color-chip:hover{background:var(--pt-hover);color:var(--pt-ink)}
    .ip-color-chip[aria-pressed=true]{border-color:var(--pt-accent);background:var(--pt-active-bg);color:var(--pt-active-fg);font-weight:640}
    .ip-color-chip>span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ip-color-swatch{width:11px;height:11px;border-radius:50%;flex:none}
    .ip-color-reset{display:inline-flex;align-items:center;justify-content:center;width:100%;height:28px;padding:0 8px;border-radius:7px;border:1px solid var(--pt-line);background:transparent;color:var(--pt-muted);font-size:11.5px;font-weight:540;white-space:nowrap}
    .ip-color-reset:hover{background:var(--pt-hover);color:var(--pt-ink)}
    .ip-hint{font-size:10.5px;line-height:1.45;color:var(--pt-light);margin:0;padding:0 2px}
    .quick-move-pop{position:absolute;left:10px;right:10px;top:52px;z-index:38;padding:8px;border-radius:12px;background:var(--pt-pop-bg);border:1px solid var(--pt-pop-bd);box-shadow:var(--pt-pop-shadow);display:flex;flex-direction:column;gap:5px;animation:pt-appear 140ms var(--pt-ease);pointer-events:auto}
    .qm-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 2px;font-size:11px;font-weight:600;color:var(--pt-muted)}
    .qm-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .qm-input{width:100%;height:29px;padding:0 9px;border-radius:8px;border:1px solid transparent;background:var(--pt-hover);color:var(--pt-ink);font-size:12px}
    .qm-input:focus{background:var(--pt-paper);border-color:var(--pt-find-bd);outline:none;box-shadow:0 0 0 2px var(--pt-find-ring)}
    .qm-list{max-height:200px;overflow-y:auto;display:flex;flex-direction:column;gap:1px}
    .qm-item{width:100%;height:28px;padding:0 8px;border:0;border-radius:7px;background:transparent;color:var(--pt-ink);font-size:12px;display:flex;align-items:center;gap:7px;text-align:left;justify-content:flex-start}
    .qm-item:hover,.qm-item[aria-selected=true]{background:var(--pt-active-bg);color:var(--pt-active-fg)}
    .qm-item-ico{display:inline-flex;align-items:center;flex:none}
    .qm-item-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .qm-item-tag{font-size:10px;color:var(--pt-light);flex:none;margin-left:auto}
    .qm-empty{padding:10px 8px;font-size:11.5px;color:var(--pt-muted);text-align:center}
    /* 响应式：按容器宽度逐级收紧间距与状态胶囊文字，确保窄栏项目行/分区行按钮零重叠 */
    @container sidebar-tree (max-width: 395px){
      .project-status-filters:not([data-selected-count="0"]):not([data-selected-count="1"]) .psf-chip:not([data-other-multi=true]) .psf-label{display:none}
      .project-status-filters:not([data-selected-count="0"]):not([data-selected-count="1"]) .psf-chip:not([data-other-multi=true]):not(.psf-clear-btn){min-width:18px;padding:0 4px;justify-content:center}
    }
    @container sidebar-tree (max-width: 355px){
      .tree-panel{--edge:14px;--inset:8px;--title-x:38px;--base-title-x:38px;--pg-indent:14px;--step:8px;--deep-step:10px}
      .pt-view{gap:11px}
      .pt-actions,.pt-tools{gap:0}
      .pt-divider{margin-inline:3px}
      .pt-state{padding:0 4px}
      .tree-scroll .pt-section>summary .folder-name{font-size:13px}
      .project-group .project-status-filters{gap:2px}
      .tree-scroll .project-group>summary:hover .project-status-filters,.tree-scroll .project-group>summary:focus-within .project-status-filters,.project-status-filters[data-has-active=true],.project-status-filters[data-menu-open=true]{margin-left:5px}
      .psf-chip[data-project-status-btn][aria-pressed=false] .psf-label{display:none}
      .psf-chip[data-project-status-btn][aria-pressed=false]{min-width:18px;padding:0 4px;justify-content:center}
      .tree-scroll .project-group>summary>.tree-actions{gap:1px}
      .tree-scroll .project-group>summary>.tree-actions button{width:22px;height:22px;min-width:22px}
      .tree-scroll .project-group>summary:hover>.tree-actions,.tree-scroll .project-group>summary:focus-within>.tree-actions{max-width:54px;padding-left:5px;margin-right:3px}
    }
    @container sidebar-tree (max-width: 300px){
      .pt-tab svg,.pt-project .pt-count,.pt-divider,.pt-state .n{display:none}
      .tree-panel{--tool-pad:calc(var(--axis) - 12px)}
      .pt-tools .pt-icon,.pt-actions .pt-icon{width:24px}
      .pt-project-name{font-size:13.5px}
      .tree-actions{gap:1px}
      .tree-actions button{width:22px;height:22px;min-width:22px}
      .tree-actions .pt-focus-btn{width:24px;height:24px;min-width:24px}
      .tree-scroll .pt-section:not([data-focused=true])>summary.pt-heading:hover>.count,.tree-scroll .pt-section:not([data-focused=true])>summary.pt-heading:focus-within>.count{margin-right:80px}
      .tree-scroll .ungrouped.pt-section:not([data-focused=true])>summary.pt-heading:hover>.count,.tree-scroll .ungrouped.pt-section:not([data-focused=true])>summary.pt-heading:focus-within>.count{margin-right:56px}
      .tree-scroll .pt-sub-node>summary.pt-sub:hover>.count,.tree-scroll .pt-sub-node>summary.pt-sub:focus-within>.count{margin-right:54px}
      .tree-scroll .pt-sub-node[data-empty=true]>summary.pt-sub:hover,.tree-scroll .pt-sub-node[data-empty=true]>summary.pt-sub:focus-within{padding-right:76px}
      .tree-scroll .project-group>summary>.project-name{font-size:13.5px}
      .tree-scroll .project-group>summary:hover>.count,.tree-scroll .project-group>summary:focus-within>.count{display:none}
      .tree-scroll .project-group>summary>.tree-actions button{width:20px;height:20px;min-width:20px}
      .tree-scroll .project-group>summary:hover>.tree-actions,.tree-scroll .project-group>summary:focus-within>.tree-actions{max-width:48px;padding-left:4px;margin-right:2px}
      .psf-chip:not([data-other-multi=true]) .psf-label{display:none}
      .psf-chip:not([data-other-multi=true]):not(.psf-clear-btn){min-width:17px;padding:0 3px;justify-content:center;gap:2px}
      .psf-more-btn{min-width:17px;padding:0 3px;gap:1.5px}
      .psf-clear-btn{width:17px}
    }
    .sidebar-tree[data-width-tier=xs] .tree-panel{--edge:10px;--inset:6px;--title-x:32px;--base-title-x:32px;--pg-indent:10px;--step:6px;--deep-step:6px}
    .sidebar-tree[data-width-tier=xs] .tree-session .pt-right:not(.running):not(.pt-status-live),.sidebar-tree[data-width-tier=xs] .tree-session .session-mark,.sidebar-tree[data-width-tier=xs] .tree-session .tag,.sidebar-tree[data-width-tier=xs] .tree-session .fork-wt-chip,.sidebar-tree[data-width-tier=xs] .psf-chip .psf-label{display:none}
    .sidebar-tree[data-width-tier=sm] .tree-session .session-mark,.sidebar-tree[data-width-tier=sm] .tree-session .tag,.sidebar-tree[data-width-tier=sm] .tree-session .fork-wt-chip{display:none}
    .sidebar-tree[data-width-tier=md] .tree-session .session-mark,.sidebar-tree[data-width-tier=md] .tree-session .tag{display:none}
    @container sidebar-tree (min-width: 300px) and (max-width: 379px){.tree-session .session-mark,.tree-session .tag{display:none}}
    @container sidebar-tree (min-width: 220px) and (max-width: 299px){.tree-session .session-mark,.tree-session .tag,.tree-session .fork-wt-chip{display:none}}
    @container sidebar-tree (max-width: 245px){
      .psf-chip[data-project-status-btn][aria-pressed=false] .psf-label{display:none}
      .psf-chip[data-project-status-btn][aria-pressed=false]{padding:0 3px}
      .project-status-filters:not([data-selected-count="0"]):not([data-selected-count="1"]) .psf-chip .psf-num{display:none}
      .tree-scroll .project-group>summary:hover .project-status-filters,.tree-scroll .project-group>summary:focus-within .project-status-filters,.project-status-filters[data-has-active=true],.project-status-filters[data-menu-open=true]{margin-left:4px}
    }
    @container sidebar-tree (max-width: 219px){
      .tree-session .pt-right:not(.running):not(.pt-status-live),.tree-session .session-mark,.tree-session .tag,.tree-session .fork-wt-chip,.psf-chip .psf-label,.psf-chip .psf-num,.pt-actions [data-tree-action="add-project"]{display:none}
      .pt-view{gap:8px}
      .pt-state{padding:0 5px;gap:3px}
      .pt-state>span:not(.pt-sdot):not(.n){display:none}
      .pt-state .n{display:inline}
      .project-group .project-status-filters{gap:1.5px}
      .psf-chip{height:16px;padding:0 2.5px;font-size:9.5px}
      .psf-chip:not(.psf-clear-btn){min-width:15px}
      .psf-check-badge{width:10px;height:10px}
      .psf-more-btn{min-width:16px;padding:0 2.5px;gap:1px}
      .psf-more-btn .psf-caret{width:8px;height:8px}
      .psf-clear-btn{width:15px}
      .project-group .project-icon-trigger{width:18px;height:18px;margin-right:calc(var(--title-x) - var(--axis) - 9px)}
      .tree-scroll .project-group>summary>.project-name{min-width:14px}
      .tree-scroll .project-group>summary>.tree-actions button{width:19px;height:19px;min-width:19px}
      .tree-scroll .project-group>summary:hover>.tree-actions,.tree-scroll .project-group>summary:focus-within>.tree-actions{max-width:44px;padding-left:3px;margin-right:2px}
      .tree-scroll .project-group>summary>.tree-chevron{width:12px;height:12px}
    }
    @media(hover:none){.tree-actions .pt-focus-btn{opacity:1;pointer-events:auto}.tree-session .pt-right.pt-repeat{opacity:1}}
    @keyframes locate-pulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--pt-accent) 55%,transparent)}40%{box-shadow:0 0 0 4px color-mix(in srgb,var(--pt-accent) 32%,transparent)}100%{box-shadow:0 0 0 0 transparent}}`;
  const nativeTipCss = `:host{--nt-ink:${nativePal.ink};--nt-muted:${nativePal.muted};--nt-icon:${nativePal.icon};--nt-accent:${nativePal.accent};--nt-pop-bg:${nativePal.popBg};--nt-pop-bd:${nativePal.popBorder};--nt-pop-shadow:${nativePal.popShadow};--nt-running:${nativePal.running};--nt-waiting:${nativePal.waiting};--nt-issue:${nativePal.issue};font:13px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei",system-ui,sans-serif;font-variant-numeric:tabular-nums;color-scheme:${nativePal.isDark ? 'dark' : 'light'}}
    .native-row-tip{position:fixed;z-index:1;background:var(--nt-pop-bg);color:var(--nt-ink);box-shadow:var(--nt-pop-shadow);border-radius:10px;border:1px solid var(--nt-pop-bd);pointer-events:none;min-width:min(195px,calc(100vw - 20px));max-width:min(315px,calc(var(--tip-max-w,340px) - 20px));width:max-content;padding:10px 12px;line-height:1.5;overflow-wrap:anywhere}
    .native-row-tip strong{font-size:12.5px;font-weight:500;display:block;color:var(--nt-ink);margin-bottom:4px}
    .native-row-tip .path,.native-row-tip .detail,.native-row-tip .tags{display:flex;align-items:center}
    .native-row-tip .path{font-size:12px;color:var(--nt-ink);gap:6px;margin-top:0}
    .native-row-tip .path span{min-width:0;white-space:normal}
    .native-row-tip .path svg{color:var(--nt-icon);flex:none}
    .native-row-tip .detail{font-size:11.5px;color:var(--nt-muted);flex-wrap:wrap;gap:3px 7px;margin-top:4px}
    .native-row-tip .detail:first-child{margin-top:0}
    .native-row-tip[data-has-path="true"] .detail,.native-row-tip[data-has-path="true"] .tags{padding-left:20px}
    .native-row-tip .split{display:inline-block;width:2px;height:2px;background:currentColor;opacity:.65;border-radius:50%;flex:none}
    .native-row-tip .state-unread{color:var(--nt-accent);font-weight:500}
    .native-row-tip .state-running{color:var(--nt-running);font-weight:500}
    .native-row-tip .state-waiting{color:var(--nt-waiting);font-weight:500}
    .native-row-tip .state-error{color:var(--nt-issue);font-weight:500}
    .native-row-tip .tags{flex-wrap:wrap;gap:4px;margin-top:5px}
    .native-row-tip .tip-tag{display:inline-block;font-size:10.5px;line-height:15px;padding:0 5px;border-radius:5px;color:var(--nt-muted);background:color-mix(in srgb,var(--nt-ink) 6%,transparent);border:1px solid color-mix(in srgb,var(--nt-ink) 9%,transparent);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`;
  const folderPromptCss = `
    .fp-backdrop{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:18px;background:${theme.scrim};pointer-events:auto;animation:arrive 140ms cubic-bezier(0.22,1,0.36,1)}
    .fp-dialog{width:min(500px,calc(100vw - 32px));max-height:calc(100vh - 48px);display:flex;flex-direction:column;border-radius:14px;background:${theme.panelBg};border:1px solid ${theme.borderStrong};box-shadow:${theme.shadow};color:${theme.text};overflow:hidden;font:400 13px/1.5 -apple-system,BlinkMacSystemFont,"Inter","PingFang SC",sans-serif}
    .fp-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px 11px;border-bottom:1px solid ${theme.border}}
    .fp-head-main{display:flex;align-items:center;gap:8px;min-width:0}
    .fp-head-ico{width:26px;height:26px;border-radius:8px;flex:none;display:inline-flex;align-items:center;justify-content:center;background:color-mix(in srgb,${theme.accent} 14%,transparent);color:${theme.accent}}
    .fp-head-text{min-width:0;display:flex;flex-direction:column;gap:1px}
    .fp-title{margin:0;font-size:14px;font-weight:650;color:${theme.text};line-height:1.3}
    .fp-path{font-size:11.5px;color:${theme.muted};overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fp-close{width:28px;height:28px;min-width:28px;padding:0;border:0;border-radius:7px;background:transparent;color:${theme.muted};cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:none}
    .fp-close:hover{background:${theme.surfaceRaised};color:${theme.text}}
    .fp-close:focus-visible{outline:2px solid ${theme.accent};outline-offset:1px}
    .fp-body{padding:14px 16px;display:flex;flex-direction:column;gap:10px;overflow-y:auto}
    .fp-inherited{border-radius:9px;padding:9px 11px;background:${theme.surfaceRaised};border:1px solid ${theme.border};display:flex;flex-direction:column;gap:6px}
    .fp-inherited-title{font-size:11.5px;font-weight:600;color:${theme.muted}}
    .fp-inherited-list{display:flex;flex-direction:column;gap:5px;max-height:104px;overflow-y:auto}
    .fp-inherited-item{font-size:12px;line-height:1.45;color:${theme.text};white-space:pre-wrap;word-break:break-word}
    .fp-inherited-name{font-weight:600;color:${theme.accent};margin-right:4px}
    .fp-label-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .fp-label{font-size:12px;font-weight:600;color:${theme.text}}
    .fp-ai-btn{height:26px;padding:0 10px;border-radius:7px;border:1px solid color-mix(in srgb,${theme.accent} 34%,${theme.borderStrong});background:color-mix(in srgb,${theme.accent} 10%,transparent);color:${theme.accent};font:500 12px/1 -apple-system,BlinkMacSystemFont,"Inter","PingFang SC",sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:background 120ms ease,border-color 120ms ease}
    .fp-ai-btn:hover:not(:disabled){background:color-mix(in srgb,${theme.accent} 18%,transparent);border-color:${theme.accent};color:${theme.accent}}
    .fp-ai-btn:focus-visible{outline:2px solid ${theme.accent};outline-offset:1px}
    .fp-ai-btn:disabled{opacity:.52;cursor:not-allowed}
    .fp-ai-btn[aria-busy="true"] svg{animation:fp-pulse 1.1s ease-in-out infinite}
    @keyframes fp-pulse{0%,100%{opacity:.45;transform:scale(.94)}50%{opacity:1;transform:scale(1.08)}}
    .fp-textarea{width:100%;min-height:132px;max-height:280px;resize:vertical;box-sizing:border-box;padding:10px 12px;border-radius:9px;border:1px solid ${theme.borderStrong};background:${theme.surfaceRaised};color:${theme.text};font:400 13px/1.55 -apple-system,BlinkMacSystemFont,"Inter","PingFang SC",sans-serif;outline:none;transition:border-color 120ms ease,box-shadow 120ms ease}
    .fp-textarea:focus{border-color:${theme.accent};box-shadow:0 0 0 2px color-mix(in srgb,${theme.accent} 20%,transparent)}
    .fp-textarea::placeholder{color:${theme.muted};opacity:.78}
    .fp-meta{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:11.5px;color:${theme.muted}}
    .fp-counter{flex:none;font-variant-numeric:tabular-nums}
    .fp-counter[data-near-limit="true"]{color:${theme.warn};font-weight:600}
    .fp-notice{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;border-radius:8px;font-size:12px;line-height:1.4;color:${theme.text};background:color-mix(in srgb,${theme.accent} 9%,${theme.surfaceRaised});border:1px solid color-mix(in srgb,${theme.accent} 24%,${theme.border})}
    .fp-notice-text{min-width:0;flex:1}
    .fp-notice-undo{flex:none;height:22px;padding:0 8px;border-radius:6px;border:1px solid ${theme.borderStrong};background:transparent;color:${theme.accent};font-size:11.5px;font-weight:500;cursor:pointer}
    .fp-notice-undo:hover{background:${theme.surfaceRaised}}
    .fp-error{padding:7px 10px;border-radius:8px;font-size:12px;line-height:1.4;color:${theme.danger};background:color-mix(in srgb,${theme.danger} 10%,transparent);border:1px solid color-mix(in srgb,${theme.danger} 28%,transparent)}
    .fp-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 16px 14px;border-top:1px solid ${theme.border}}
    .fp-foot-right{display:flex;align-items:center;gap:8px;margin-left:auto}
    .fp-btn{height:32px;padding:0 13px;border-radius:8px;border:1px solid ${theme.borderStrong};background:transparent;color:${theme.text};font:500 12.5px/1 -apple-system,BlinkMacSystemFont,"Inter","PingFang SC",sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
    .fp-btn:hover:not(:disabled){background:${theme.surfaceRaised};color:${theme.text}}
    .fp-btn:focus-visible{outline:2px solid ${theme.accent};outline-offset:1px}
    .fp-btn:disabled{opacity:.48;cursor:not-allowed}
    .fp-btn-primary{background:${theme.accent};border-color:${theme.accent};color:${theme.accentFg};font-weight:600}
    .fp-btn-primary:hover:not(:disabled){filter:brightness(1.06);background:${theme.accent};color:${theme.accentFg}}
    .fp-btn-danger{border-color:transparent;color:${theme.danger};padding:0 8px}
    .fp-btn-danger:hover:not(:disabled){background:color-mix(in srgb,${theme.danger} 12%,transparent);color:${theme.danger}}
    .fp-kbd{font-size:10.5px;opacity:.78;font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace}`;
  const motionCss = `@keyframes arrive{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
    ${motion === 'off' ? '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}' : ''}
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}`;
  const parts = [baseCss];
  if (!hostId || hostId === QUICK_SWITCHER_HOST_ID) parts.push(statusCss, switcherCss);
  if (!hostId || hostId === FOLDER_PROMPT_HOST_ID) parts.push(folderPromptCss);
  if (!hostId || hostId === EDGE_DOCK_HOST_ID) parts.push(hostId ? statusCss : '', folderSharedCss, edgeCss);
  if (!hostId || hostId === DROPZONE_HOST_ID) parts.push(dropzoneCss);
  if (!hostId || hostId === SIDEBAR_TREE_HOST_ID) parts.push(hostId ? statusCss : '', hostId ? folderSharedCss : '', treeCss);
  if (hostId === NATIVE_ROW_TOOLTIP_HOST_ID) parts.push(nativeTipCss);
  parts.push(motionCss);
  return parts.filter(Boolean).join('\n');
}

const NATIVE_RELATIVE_TIME_RE = /^(?:(?:\d+|a|an)\s*(?:s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks|mo|month|months|y|yr|yrs|year|years|秒钟?|分|分钟|分鐘|小时|小時|天|日|周|週|个月|個月|月|年)(?:\s*(?:ago|前))?|just now|刚刚|剛剛|几秒钟?前|幾秒鐘?前|yesterday|昨天|前天|\d{1,2}:\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)$/i;
const NATIVE_UNREAD_DOT_SIZE_CLASS_RE = /(?:^|\s)(?:w|h|size)-(?:1\.5|2|2\.5|\[(?:[4-9]|1[0-2])px\])(?:\s|$)/;
const NATIVE_UNREAD_DOT_COLOR_CLASS_RE = /\bbg-(?:blue|sky|indigo|primary|accent|violet|cyan|brand)/i;

function isLiveNativeState(state: RadarSessionState): boolean {
  return state === 'running'
    || state === 'waiting_approval'
    || state === 'waiting_input'
    || state === 'error'
    || state === 'stalled';
}

function nativeLiveGlyph(state: RadarSessionState): keyof typeof SPACE_ICON_PATHS | null {
  if (state === 'running') return 'ntWave';
  if (state === 'waiting_approval') return 'ntApproval';
  if (state === 'waiting_input') return 'ntInput';
  if (state === 'error') return 'ntIssue';
  if (state === 'stalled') return 'ntPause';
  return null;
}

function isInsideManagedBadge(node: Element | null | undefined): boolean {
  return Boolean(node && typeof node.closest === 'function' && node.closest(`[${SIDEBAR_BADGE_ATTR}]`));
}

function findNativeTitleNode(row: HTMLElement): HTMLElement | null {
  const explicit = row.querySelector<HTMLElement>('[data-testid="conversation-title"]');
  if (explicit && !isInsideManagedBadge(explicit)) return explicit;
  for (const cand of row.querySelectorAll<HTMLElement>('a[href*="/c/"] span.truncate, a[href*="/c/"] p.truncate, span.truncate, p.truncate')) {
    if (isInsideManagedBadge(cand) || cand.closest?.('button')) continue;
    return cand;
  }
  const link = row.querySelector<HTMLElement>('a[href*="/c/"]');
  return link && !isInsideManagedBadge(link) ? link : null;
}

function findNativeTimeNode(row: HTMLElement, titleNode: HTMLElement | null): HTMLElement | null {
  for (const cand of row.querySelectorAll<HTMLElement>('time, [data-testid*="time"]')) {
    if (isInsideManagedBadge(cand)) continue;
    return cand;
  }
  for (const cand of row.querySelectorAll<HTMLElement>('span, div, p')) {
    if (isInsideManagedBadge(cand) || cand.closest?.('button')) continue;
    if (titleNode && (cand === titleNode || titleNode.contains(cand) || cand.contains(titleNode))) continue;
    if (cand.children && cand.children.length > 0) continue;
    const text = (cand.textContent ?? '').trim();
    if (text && text.length <= 16 && NATIVE_RELATIVE_TIME_RE.test(text)) return cand;
  }
  return null;
}

function findNativeUnreadDot(row: HTMLElement, titleNode: HTMLElement | null, timeNode: HTMLElement | null): HTMLElement | null {
  for (const cand of row.querySelectorAll<HTMLElement>('[data-testid*="unread"], [data-unread-dot], [aria-label*="unread"], [aria-label*="Unread"], [aria-label*="未读"], [aria-label*="未讀"]')) {
    if (isInsideManagedBadge(cand) || cand.closest?.('button')) continue;
    if (cand === timeNode || (timeNode && (timeNode.contains(cand) || cand.contains(timeNode)))) continue;
    if (titleNode && (cand === titleNode || cand.contains(titleNode))) continue;
    return cand;
  }
  for (const cand of row.querySelectorAll<HTMLElement>('span, div, i')) {
    if (isInsideManagedBadge(cand) || cand.closest?.('button')) continue;
    if (cand === timeNode || (timeNode && (timeNode.contains(cand) || cand.contains(timeNode)))) continue;
    if (titleNode && (cand === titleNode || titleNode.contains(cand) || cand.contains(titleNode))) continue;
    if ((cand.children && cand.children.length > 0) || (cand.textContent ?? '').trim().length > 0) continue;
    const cls = typeof cand.className === 'string' ? cand.className : '';
    const inlineStyle = cand.getAttribute?.('style') ?? '';
    const isRoundClass = /\brounded-full\b/.test(cls) || /border-radius\s*:\s*(?:50%|999)/i.test(inlineStyle);
    if (!isRoundClass) continue;
    const hasClassSize = NATIVE_UNREAD_DOT_SIZE_CLASS_RE.test(cls);
    const hasInlineSize = /(?:^|;)\s*width\s*:\s*(?:[4-9]|1[0-2])px/i.test(inlineStyle) && /(?:^|;)\s*height\s*:\s*(?:[4-9]|1[0-2])px/i.test(inlineStyle);
    let hasSize = hasClassSize || hasInlineSize;
    if (!hasSize) {
      const rect = cand.getBoundingClientRect?.();
      hasSize = Boolean(rect && rect.width >= 4 && rect.width <= 12 && rect.height >= 4 && rect.height <= 12 && Math.abs(rect.width - rect.height) <= 2);
    }
    if (!hasSize) continue;
    const afterTitle = !titleNode || typeof titleNode.compareDocumentPosition !== 'function'
      || Boolean(titleNode.compareDocumentPosition(cand) & 4);
    if (afterTitle || NATIVE_UNREAD_DOT_COLOR_CLASS_RE.test(cls)) return cand;
  }
  return null;
}

function findNativeActionSlot(row: HTMLElement): HTMLElement | null {
  return row.querySelector<HTMLElement>('button[data-testid="conversation-kebab"], button[aria-haspopup="menu"]');
}

function hasVisibleHostTooltipOrMenu(): boolean {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return false;
  for (const node of document.querySelectorAll<HTMLElement>('[role="tooltip"], [role="menu"], [data-testid="customize-sidebar-menu"]')) {
    if (node.id?.startsWith('agy-prism-') || node.closest?.('[id^="agy-prism-"]')) continue;
    if (node.hidden || node.getAttribute('aria-hidden') === 'true' || node.getAttribute('data-state') === 'closed') continue;
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      try {
        const cs = window.getComputedStyle(node);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) <= 0.05) continue;
      } catch { /* 忽略样式读取失败 */ }
    }
    const r = node.getBoundingClientRect?.();
    if (!r || (r.width === 0 && r.height === 0)) {
      // 在无真实布局的测试 DOM 中，若明确挂载了未隐藏的宿主 tooltip 且有文本内容，也予以礼让。
      if (node.getAttribute('role') === 'tooltip' && (node.textContent ?? '').trim().length > 0) return true;
      continue;
    }
    return true;
  }
  return false;
}

function hostRowInfo(row: HTMLElement): { conversationId: string; title: string } | null {
  // 对齐宿主右键菜单的链接、标题定位，同时支持没有链接的虚拟行。
  const link = row.querySelector<HTMLAnchorElement>('a[href*="/c/"]') || row.closest<HTMLAnchorElement>('a[href*="/c/"]');
  const match = (link?.getAttribute('href') ?? '').match(/\/c\/([a-zA-Z0-9_-]+)/);
  const conversationId = match?.[1] ?? row.getAttribute('data-cascade-id') ?? row.getAttribute('data-conversation-id');
  if (!conversationId) return null;
  const titleNode = findNativeTitleNode(row) || link;
  const title = (titleNode?.textContent ?? row.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim();
  return { conversationId, title: title || conversationId.slice(0, 8) };
}

/** 只替换本次返回目录的直接子项。先确定移除集合，再统一清理后代，避免每删一项扫描整棵树。 */
function mergeFileTree(files: Map<string, WorkspaceTreeEntry>, tree: WorkspaceTreeResult): void {
  const prefix = tree.relDir ? tree.relDir + '/' : '';
  const incoming = new Set(tree.entries.map((file) => file.relPath));
  const removed = new Set<string>();
  for (const path of files.keys()) {
    if (path.startsWith(prefix) && !path.includes('/', prefix.length) && !incoming.has(path)) removed.add(path);
  }
  if (removed.size) {
    for (const path of files.keys()) {
      if (!path.startsWith(prefix)) continue;
      const end = path.indexOf('/', prefix.length);
      if (removed.has(end < 0 ? path : path.slice(0, end))) files.delete(path);
    }
  }
  for (const file of tree.entries) files.set(file.relPath, file);
}

/** 极速切换、侧栏微标、贴边抽屉与拖拽投放的独立控制器。@author wangrong */
export class SidebarSwitcherController {
  private options: SidebarSwitcherOptions;
  private data: SidebarSwitcherDataPayload = { sessions: [] };
  private readonly hosts = new Map<string, HTMLElement>();
  private readonly hostCleanups = new Map<string, Array<() => void>>();
  private readonly cleanups: Array<() => void> = [];
  private readonly badges = new Map<HTMLElement, { badge: HTMLElement; signature: string }>();
  private readonly managedRows = new Map<HTMLElement, {
    conversationId: string;
    timeNode: HTMLElement | null;
    unreadDot: HTMLElement | null;
    signature: string;
  }>();
  private readonly activeRows = new Set<HTMLElement>();
  private badgeStyle: HTMLStyleElement | null = null;
  private nativeLayoutTier: NativeSidebarLayoutTier = 'wide';
  private nativeTipTimer: ReturnType<typeof setTimeout> | null = null;
  private nativeTipRow: HTMLElement | null = null;
  private nativeTipTitleEl: HTMLElement | null = null;
  private nativeTipConversationId = '';
  private nativeTipDescribedEl: HTMLElement | null = null;
  private nativeTipPrevDescribedBy: string | null = null;
  private nativeTipSrNode: HTMLElement | null = null;
  private lastInputWasKeyboard = false;
  private readonly savedNativeTitles = new Map<HTMLElement, string>();
  private observer: MutationObserver | null = null;
  private observedSidebar: HTMLElement | null = null;
  private syncQueued = false;
  private disposed = false;
  private query = '';
  private ranked: RankedSwitcherSession[] = [];
  private activeIndex = 0;
  private switcherFocus: HTMLElement | null = null;
  private composing = false;
  private edgeOpen = false;
  private edgeTab = 'sessions';
  private tagFilter = '';
  private selected = new Set<string>();
  private selectionAnchor: string | null = null;
  private closedFolders = new Set<string>();
  private knownFolders = new Set<string>();
  private fileEntries = new Map<string, WorkspaceTreeEntry>();
  private openFiles = new Set<string>();
  private drag: SidebarDragPayload | null = null;
  private dropHighlight: HTMLElement | null = null;
  private hideDropTimer: ReturnType<typeof setTimeout> | null = null;
  private springOpenTimer: ReturnType<typeof setTimeout> | null = null;
  private springTarget: HTMLDetailsElement | null = null;
  private springOpenedNodes = new Set<HTMLDetailsElement>();
  private pendingCollapsedSync = new Map<string, boolean>();
  private collapsedSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private resizeThrottleTimer: ReturnType<typeof setTimeout> | null = null;
  private siblingTransitionTimer: ReturnType<typeof setTimeout> | null = null;
  private resizeThrottlePending = false;
  private sidebarViewMode: SidebarViewMode = 'native';
  private viewModeExplicit = false;
  private treeAutoGuided = false;
  private treeQuery = '';
  private treeStatusFilter = '';
  private treeTimeFilter: TimeBucket | '' = '';
  private treeFilterOpen = false;
  private treeRenderPending = false;
  private treePointerActive = false;
  private treePointerReleaseTimer: ReturnType<typeof setTimeout> | null = null;
  private lastTreeHtml = '';
  private dataLoaded = false;
  private sidebarAnchor: HTMLElement | null = null;
  private lastSidebarRect: { left: number; right: number; top: number; bottom: number; width: number; height: number } | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private sidebarWidthTier: SidebarWidthTier = 'xl';
  private projectOpen = new Map<string, boolean>();
  private ungroupedClosed = new Set<string>();
  private folderVisibleLimits = new Map<string, number>();
  private collapsedForkParents = new Set<string>();
  private fifoStableOrder = false;
  private fifoRankMap = new Map<string, number>();
  private locatePulseTimer: ReturnType<typeof setTimeout> | null = null;
  private locateSettleTimer: ReturnType<typeof setTimeout> | null = null;
  private nativeCustomizeSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private nativeCustomizeResyncTimer: ReturnType<typeof setTimeout> | null = null;
  private addProjectInlineCheckTimer: ReturnType<typeof setTimeout> | null = null;
  private addProjectFocusResyncTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingAddProject: { beforeKeys: Set<string>; expiresAtMs: number } | null = null;
  private lastHostProjectsSig = '';
  private locatePulseRow: HTMLElement | null = null;
  private treeFilterOpenState: {
    closedFolders: Set<string>;
    projectOpen: Map<string, boolean>;
    ungroupedClosed: Set<string>;
    focusedFolder: { projectKey: string; folderId: string | null } | null;
    scrollTop: number;
    activeId: string;
  } | null = null;
  private projectScope: string | null = null;
  private projectScopeExplicit = false;
  private focusedFolder: { projectKey: string; folderId: string | null } | null = null;
  private focusOrigin: {
    projectScope: string | null;
    projectScopeExplicit: boolean;
    scrollTop: number;
    activeId: string;
  } | null = null;
  private treeLayoutMode: SidebarTreeLayoutMode = 'tree';
  private treeSortMode: SidebarTreeSortMode = 'default';
  private showTime = true;
  private mergeRepeatDates = false;
  private mergeRepeatDatesExplicit = false;
  private showEmptyFolders = true;
  private treeDensity: SidebarTreeDensity = '';
  private treeStatusFilters = new Set<ProjectQuickStatusKey>();
  private headerMenuKind: 'project' | 'options' | 'status' | null = null;
  private optionsSubmenu: 'sort' | null = null;
  private headerMenuAnchor: HTMLElement | null = null;
  private hostFooterHasSettings = false;
  private lastHeaderSig = '';
  private projectStatusFilters = new Map<string, Set<ProjectQuickStatusKey>>();
  private projectStatusOpenStates = new Map<string, { projectOpen: boolean | undefined; closedFolders: Set<string>; ungroupedClosed: boolean }>();
  private projectStatusMenuProjectKey: string | null = null;
  private projectStatusMenuAnchorRect: { left: number; right: number; top: number; bottom: number } | null = null;
  private lastProjectStatusMenuHtml = '';
  private lastSmartTilesHtml = '';
  private folderActionMenuState: { folderId: string; anchorRect: { left: number; right: number; top: number; bottom: number } | null } | null = null;
  private lastFolderActionMenuHtml = '';
  private lastIconPickerScrollHtml = '';
  private quickMoveState: { conversationIds: string[]; projectKey: string; title: string; currentFolderId: string | null; query: string; activeIndex: number } | null = null;
  private iconPickerState: {
    kind: 'project' | 'folder';
    projectKey: string;
    folderId?: string;
    title: string;
    currentIcon: string;
    currentColor: string;
    tab: 'emoji' | 'color';
    query: string;
    activeCategory: string;
    anchorRect: { left: number; right: number; top: number; bottom: number } | null;
  } | null = null;
  private iconPickerScrollCleanup: (() => void) | null = null;
  private recentEmojis: string[] = [];
  private folderPromptState: {
    folderId: string;
    projectKey: string;
    hadSavedPrompt: boolean;
    saving: boolean;
    generating: boolean;
    generateSeq: number;
    previousDraft: string | null;
  } | null = null;
  private folderPromptFocus: HTMLElement | null = null;

  constructor(options: SidebarSwitcherOptions = {}) {
    this.options = options;
    // 用户偏好优先；存储不可用时仍保留本次会话的显式选择。
    let stored: string | null = null;
    try { stored = window.localStorage.getItem(SIDEBAR_VIEW_MODE_STORAGE_KEY); } catch { /* 宿主可能禁用存储。 */ }
    if (stored === 'native' || stored === 'tree') { this.sidebarViewMode = stored; this.viewModeExplicit = true; }
    else if (options.defaultSidebarViewMode) { this.sidebarViewMode = options.defaultSidebarViewMode; this.viewModeExplicit = true; }
    this.loadSidebarPrefs();
    this.loadSidebarFoldState();
    this.loadRecentEmojis();
    this.listen(document, 'keydown', (event) => this.onKey(event as KeyboardEvent), true);
    this.listen(document, 'pointerdown', (event) => this.onOutside(event), true);
    this.listen(document, 'click', (event) => this.onHostNativeCustomizeClick(event as MouseEvent), { capture: true, passive: true });
    this.listen(document, 'contextmenu', () => this.hideNativeRowTooltip(), { capture: true, passive: true });
    this.listen(document, 'pointerover', (event) => this.onNativeRowPointerOver(event as PointerEvent), { passive: true });
    this.listen(document, 'pointerout', (event) => this.onNativeRowPointerOut(event as PointerEvent), { passive: true });
    this.listen(document, 'focusin', (event) => this.onNativeRowFocusIn(event as FocusEvent), { passive: true });
    this.listen(document, 'focusout', (event) => this.onNativeRowFocusOut(event as FocusEvent), { passive: true });
    this.listen(document, 'dragover', (event) => this.onDragOver(event as DragEvent));
    this.listen(document, 'dragleave', (event) => this.onDragLeave(event as DragEvent));
    this.listen(document, 'drop', (event) => this.onDrop(event as DragEvent));
    this.listen(document, 'dragend', () => this.finishDrag());
    this.listen(document, 'pointerup', () => this.releaseTreePointer(true), true);
    this.listen(document, 'pointercancel', () => this.releaseTreePointer(), true);
    this.listen(window, 'blur', () => { this.composing = false; this.releaseTreePointer(); this.finishDrag(); this.hideNativeRowTooltip(); });
    this.listen(window, 'focus', () => this.onHostWindowFocus());
    // Leading+Trailing 50ms 节流：首次 resize 立即同步更新几何，连续拖拽窗口合并尾帧避免高频强回流。
    this.listen(window, 'resize', () => {
      if (this.resizeThrottleTimer === null) {
        this.hideNativeRowTooltip();
        this.closeHeaderMenu(false);
        this.closeProjectStatusMenu(false);
        this.closeFolderActionMenu(false);
        this.closeIconPicker(false);
        this.syncSidebarTreeGeometry();
        this.resizeThrottleTimer = setTimeout(() => {
          this.resizeThrottleTimer = null;
          if (!this.disposed && this.resizeThrottlePending) {
            this.resizeThrottlePending = false;
            this.hideNativeRowTooltip();
            this.closeHeaderMenu(false);
            this.closeProjectStatusMenu(false);
            this.closeFolderActionMenu(false);
            this.closeIconPicker(false);
            this.syncSidebarTreeGeometry();
          }
        }, 50);
      } else {
        this.resizeThrottlePending = true;
      }
    });
    this.listen(document, 'scroll', (event) => {
      if (this.nativeTipRow || this.nativeTipTimer !== null) this.hideNativeRowTooltip();
      if (!this.treeEnabled() || !this.hosts.has(SIDEBAR_TREE_HOST_ID)) return;
      const target = event.target;
      // 右侧对话滚动无需重新找锚点或测量；只有页面和包含侧栏的祖先会改变浮层位置。
      if (target === document || target === document.documentElement || target === document.body
        || (target instanceof Node && this.sidebarAnchor && target.contains(this.sidebarAnchor))) this.syncSidebarTreeGeometry();
    }, { capture: true, passive: true });
    this.listen(document, 'wheel', () => {
      if (this.nativeTipRow || this.nativeTipTimer !== null) this.hideNativeRowTooltip();
    }, { capture: true, passive: true });
    this.setData(options.initialData ?? {});
    this.configureObserver();
  }

  private listen(target: EventTarget, type: string, handler: EventListener, capture: boolean | AddEventListenerOptions = false, hostId?: string): void {
    target.addEventListener(type, handler, capture);
    const dispose = () => target.removeEventListener(type, handler, capture);
    if (hostId) this.hostCleanups.get(hostId)!.push(dispose); else this.cleanups.push(dispose);
  }

  private mount(id: string, positioning: string, html: string): HTMLElement {
    const existing = this.hosts.get(id); if (existing) return existing;
    const host = document.createElement('div'); host.id = id;
    const layer = id === FOLDER_PROMPT_HOST_ID
      ? 2147483632
      : id === QUICK_SWITCHER_HOST_ID
        ? 2147483630
        : id === DROPZONE_HOST_ID
          ? 2147483640
          : id === NATIVE_ROW_TOOLTIP_HOST_ID
            ? 2147483615
            : id === SIDEBAR_TREE_HOST_ID
              ? SIDEBAR_TREE_BASE_Z_INDEX
              : 2147483605;
    host.style.cssText = `position:fixed;z-index:${layer};${positioning}`;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style></style>${html}`;
    this.hosts.set(id, host); this.hostCleanups.set(id, []);
    this.listen(root, 'click', (event) => this.onClick(event as MouseEvent, id), false, id);
    this.listen(root, 'dblclick', (event) => this.onDoubleClick(event, id), false, id);
    if (id === SIDEBAR_TREE_HOST_ID) {
      this.lastTreeHtml = '';
      this.listen(root, 'pointerdown', () => {
        if (this.treePointerReleaseTimer !== null) clearTimeout(this.treePointerReleaseTimer);
        this.treePointerReleaseTimer = null; this.treePointerActive = true;
      }, true, id);
      this.listen(root, 'contextmenu', (event) => this.onTreeContextMenu(event as MouseEvent), false, id);
      const scrollBox = root.querySelector('.tree-scroll');
      if (scrollBox) {
        this.listen(scrollBox, 'scroll', () => {
          this.hideReadout();
          if (this.headerMenuKind) this.closeHeaderMenu(false);
          if (this.projectStatusMenuProjectKey) this.closeProjectStatusMenu(false);
          if (this.folderActionMenuState) this.closeFolderActionMenu(false);
          if (this.iconPickerState) this.closeIconPicker(false);
        }, { passive: true }, id);
        this.listen(scrollBox, 'pointerover', (event) => this.revealReadout(event), false, id);
        this.listen(scrollBox, 'focusin', (event) => this.revealReadout(event), false, id);
        this.listen(scrollBox, 'pointerleave', () => this.hideReadout(), false, id);
        this.listen(scrollBox, 'focusout', () => this.hideReadout(), false, id);
      }
    }
    this.listen(root, 'input', (event) => this.onInput(event), false, id);
    this.listen(root, 'submit', (event) => this.onCreateFolder(event), false, id);
    this.listen(root, 'compositionstart', () => { this.composing = true; }, false, id);
    this.listen(root, 'compositionend', (event) => { this.composing = false; this.onInput(event); }, false, id);
    this.listen(root, 'toggle', (event) => this.onToggle(event), true, id);
    this.listen(root, 'dragstart', (event) => this.onDragStart(event as DragEvent, id), false, id);
    if (id === SIDEBAR_TREE_HOST_ID || id === EDGE_DOCK_HOST_ID) {
      // 同一影子树内部移动时，相关目标会在文档层被重定向；在根上直接接收移出事件。
      this.listen(root, 'dragleave', (event) => this.onDragLeave(event as DragEvent), false, id);
    }
    if (id !== SIDEBAR_TREE_HOST_ID) document.body.appendChild(host);
    this.applyStyle(host);
    return host;
  }

  private removeHost(id: string): void {
    // 宿主卸载时重置 IME 组合态标志，避免在中文拼写中途关闭弹层/切换模式后 this.composing 永久卡死
    this.composing = false;
    if (id === SIDEBAR_TREE_HOST_ID) {
      if (this.treePointerReleaseTimer !== null) clearTimeout(this.treePointerReleaseTimer);
      this.treePointerReleaseTimer = null; this.treePointerActive = false; this.treeRenderPending = false; this.lastTreeHtml = '';
      this.projectStatusMenuProjectKey = null; this.projectStatusMenuAnchorRect = null; this.lastProjectStatusMenuHtml = '';
      this.folderActionMenuState = null; this.lastFolderActionMenuHtml = ''; this.lastSmartTilesHtml = '';
      this.headerMenuKind = null; this.optionsSubmenu = null; this.headerMenuAnchor = null; this.lastHeaderSig = '';
      this.quickMoveState = null; this.iconPickerState = null;
      this.iconPickerScrollCleanup?.(); this.iconPickerScrollCleanup = null;
    }
    for (const cleanup of this.hostCleanups.get(id) ?? []) cleanup();
    this.hostCleanups.delete(id); this.hosts.get(id)?.remove(); this.hosts.delete(id);
  }

  private applyStyle(host: HTMLElement): void {
    const style = host.shadowRoot?.querySelector('style'); if (!style) return;
    style.textContent = sidebarCss(this.currentTheme(), this.options.motionLevel ?? 'full', host.id, this.options.themeMode ?? 'host', this.options.accentPreset);
  }

  private currentTheme(): Layer2SurfacePalette {
    const dark = typeof this.options.isDark === 'function' ? this.options.isDark() : this.options.isDark ?? window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    return this.options.themeOverride
      ? resolveSpaceTheme(this.options.themeMode ?? 'host', dark, this.options.themeOverride, this.options.accentPreset)
      : resolveLayer2SurfacePalette(this.options.themeMode ?? 'host', dark, this.options.accentPreset);
  }

  private lastLocale = getCdpLocale();

  /** 语言切换时重建静态 Shadow DOM 骨架并刷新原生徽标 */
  refreshLocale(): void {
    if (this.disposed) return;
    const cur = getCdpLocale();
    if (cur === this.lastLocale) return;
    this.lastLocale = cur;
    const switcherOpen = this.hosts.has(QUICK_SWITCHER_HOST_ID);
    const hadTree = this.hosts.has(SIDEBAR_TREE_HOST_ID);
    const hadEdge = this.hosts.has(EDGE_DOCK_HOST_ID);
    if (hadTree) this.removeHost(SIDEBAR_TREE_HOST_ID);
    if (hadEdge) this.removeHost(EDGE_DOCK_HOST_ID);
    if (switcherOpen) {
      this.removeHost(QUICK_SWITCHER_HOST_ID);
      this.openSwitcher();
    }
    this.lastTreeHtml = '';
    this.syncSidebarBadges();
    if (hadEdge || this.options.edgeDockEnabled) { this.ensureEdge(); this.renderEdge(); }
    this.syncSidebarTreeGeometry();
    this.renderSidebarTree();
  }

  openSwitcher(): void {
    if (this.disposed || this.options.quickSwitcherEnabled === false) return;
    if (!this.hosts.has(QUICK_SWITCHER_HOST_ID)) this.switcherFocus = document.activeElement as HTMLElement | null;
    const mod = (this.options.isMac ?? /Mac|iPhone|iPad/.test(navigator.platform)) ? '⌘' : 'Ctrl';
    const quickFilters = isCdpEnglish()
      ? ['@current', '!running', '!forked', '!worktree', '#starred', '/ungrouped']
      : [cdpT('@当前项目', '@current'), cdpT('!运行中', '!running'), cdpT('!分支', '!forked'), cdpT('!工作树', '!worktree'), cdpT('#标星', '#starred'), cdpT('/未分组', '/ungrouped')];
    const host = this.mount(QUICK_SWITCHER_HOST_ID, 'inset:0;',
      `<div class="switcher-backdrop"><section class="card switcher" role="dialog" aria-modal="true" aria-label="${escapeHtml(cdpT('极速切换', 'Quick Switcher'))}"><div class="search"><div class="search-field">${spaceIcon('search', 15)}<input data-search role="combobox" aria-label="${escapeHtml(cdpT('搜索项目、标签、分区或会话', 'Search projects, tags, folders, or chats'))}" aria-expanded="true" aria-controls="switcher-list" placeholder="${escapeHtml(cdpT('搜索会话 · @项目 #标签 /分区 !状态', 'Search chats · @project #tag /folder !status'))}"></div><button data-action="close-switcher" class="kbd-close" aria-label="${escapeHtml(cdpT('关闭', 'Close'))}"><kbd>Esc</kbd></button></div><div class="filters">` + quickFilters.map((filter) => `<button data-filter="${escapeHtml(filter)}">${escapeHtml(filter)}</button>`).join('') + `</div><div class="results"></div><div class="status" role="status"></div><footer class="switcher-footer"><kbd>↑</kbd><kbd>↓</kbd> ${escapeHtml(cdpT('选择', 'Select'))} · <kbd>↵</kbd> ${escapeHtml(cdpT('切换', 'Switch'))} · <kbd>${mod}↵</kbd> ${escapeHtml(cdpT('交接包', 'Handoff'))} · <kbd>Esc</kbd> ${escapeHtml(cdpT('关闭', 'Close'))}</footer></section></div>`);
    const input = host.shadowRoot!.querySelector<HTMLInputElement>('[data-search]')!; input.value = this.query;
    this.renderSwitcher(); input.focus();
  }

  closeSwitcher(): void {
    const host = this.hosts.get(QUICK_SWITCHER_HOST_ID);
    const restore = !!host && document.activeElement === host;
    this.removeHost(QUICK_SWITCHER_HOST_ID); this.composing = false;
    if (restore && this.switcherFocus?.isConnected) this.switcherFocus.focus();
    this.switcherFocus = null;
  }

  /** 打开分区专属提示词多行编辑弹窗（展示父分区继承链并支持保存或清空）。 */
  openFolderPromptModal(folderId: string): void {
    if (this.disposed) return;
    const folders = this.taxonomy()?.folders ?? [];
    const folder = folders.find((item) => item.id === folderId);
    if (!folder) return;
    this.closeHeaderMenu(false);
    this.closeFolderActionMenu(false);
    this.closeIconPicker(false);
    this.closeQuickMove(false);
    this.hideReadout();
    if (!this.hosts.has(FOLDER_PROMPT_HOST_ID)) {
      this.folderPromptFocus = document.activeElement as HTMLElement | null;
    } else {
      this.removeHost(FOLDER_PROMPT_HOST_ID);
    }

    const byId = new Map(folders.map((item) => [item.id, item]));
    const chain: ProjectFolderNode[] = [];
    const seen = new Set<string>();
    let cur: ProjectFolderNode | undefined = folder;
    while (cur && !seen.has(cur.id) && chain.length < 32) {
      seen.add(cur.id);
      chain.push(cur);
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    chain.reverse();
    const pathText = chain.map((item) => item.name).join(' / ');
    const inheritedParents = chain.slice(0, -1).filter((item) => Boolean(item.customPrompt?.trim()));
    const initialPrompt = folder.customPrompt ?? '';
    const isMac = this.options.isMac ?? /Mac|iPhone|iPad/.test(navigator.platform);
    const modHint = isMac ? '⌘↵' : 'Ctrl↵';
    const maxChars = 4000;

    const inheritedHtml = inheritedParents.length
      ? `<div class="fp-inherited"><div class="fp-inherited-title">${escapeHtml(cdpT('继承自父分区（按父到子自动拼接在最前）', 'Inherited from parent folders (prepended in order)'))}</div><div class="fp-inherited-list">${inheritedParents.map((p) => `<div class="fp-inherited-item"><span class="fp-inherited-name">${escapeHtml(p.name)}：</span>${escapeHtml(p.customPrompt!.trim())}</div>`).join('')}</div></div>`
      : '';

    const aiDraftBtnHtml = this.options.onGenerateFolderPrompt
      ? `<button type="button" class="fp-ai-btn" data-fp-action="generate" title="${escapeHtml(cdpT('一键分析本分区已有会话内容，提炼简洁的分区提示词草稿', 'Analyze existing chats in this folder to draft a concise folder prompt'))}">${spaceIcon('spark', 12)}<span>${escapeHtml(cdpT('AI 提炼', 'AI Draft'))}</span></button>`
      : '';

    const html = `<div class="fp-backdrop" data-fp-backdrop="true">`
      + `<section class="fp-dialog" role="dialog" aria-modal="true" aria-labelledby="fp-title">`
      + `<header class="fp-head">`
      + `<div class="fp-head-main"><span class="fp-head-ico" aria-hidden="true">${spaceIcon('spark', 15)}</span>`
      + `<div class="fp-head-text"><h2 id="fp-title" class="fp-title">${escapeHtml(cdpT('分区专属提示词', 'Folder Custom Prompt'))}</h2><div class="fp-path" title="${escapeHtml(pathText)}">${escapeHtml(pathText)}</div></div></div>`
      + `<button type="button" class="fp-close" data-fp-action="close" aria-label="${escapeHtml(cdpT('关闭', 'Close'))}">${spaceIcon('close', 15)}</button>`
      + `</header>`
      + `<div class="fp-body">`
      + inheritedHtml
      + `<div class="fp-label-row"><label class="fp-label" for="fp-textarea">${escapeHtml(cdpT('当前分区提示词', 'Prompt for this folder'))}</label>${aiDraftBtnHtml}</div>`
      + `<textarea id="fp-textarea" class="fp-textarea" data-folder-prompt-input="true" rows="6" maxlength="${maxChars}" placeholder="${escapeHtml(cdpT('输入该分区的业务背景、常用目录、技术栈或工作约定。\n例如：本分区负责核心业务模块，改动后先运行单元测试再总结影响范围。', 'Describe this folder’s domain context, key paths, stack, or conventions.\ne.g. Focused on a specific module; run unit tests before summarizing changes.'))}">${escapeHtml(initialPrompt)}</textarea>`
      + `<div class="fp-meta"><span>${escapeHtml(cdpT('该分区新建或移入的对话会自动作为系统上下文注入，不占用输入框', 'Automatically injected as system context for new or moved chats in this folder'))}</span><span class="fp-counter" data-fp-counter="true" data-near-limit="${initialPrompt.length >= 3600}">${initialPrompt.length} / ${maxChars}</span></div>`
      + `<div class="fp-notice" data-fp-notice="true" role="status" hidden><span class="fp-notice-text" data-fp-notice-text="true"></span><button type="button" class="fp-notice-undo" data-fp-action="restore-draft" hidden>${escapeHtml(cdpT('还原原内容', 'Restore'))}</button></div>`
      + `<div class="fp-error" data-fp-error="true" role="alert" hidden></div>`
      + `</div>`
      + `<footer class="fp-foot">`
      + `<button type="button" class="fp-btn fp-btn-danger" data-fp-action="clear" ${initialPrompt.trim() ? '' : 'hidden'}>${escapeHtml(cdpT('清空提示词', 'Clear Prompt'))}</button>`
      + `<div class="fp-foot-right">`
      + `<button type="button" class="fp-btn" data-fp-action="close">${escapeHtml(cdpT('取消', 'Cancel'))}</button>`
      + `<button type="button" class="fp-btn fp-btn-primary" data-fp-action="save"><span>${escapeHtml(cdpT('保存', 'Save'))}</span><span class="fp-kbd">${modHint}</span></button>`
      + `</div>`
      + `</footer>`
      + `</section></div>`;

    this.folderPromptState = {
      folderId: folder.id,
      projectKey: folder.projectKey,
      hadSavedPrompt: Boolean(initialPrompt.trim()),
      saving: false,
      generating: false,
      generateSeq: 0,
      previousDraft: null
    };
    const host = this.mount(FOLDER_PROMPT_HOST_ID, 'inset:0;', html);
    const textarea = host.shadowRoot?.querySelector<HTMLTextAreaElement>('[data-folder-prompt-input]');
    if (textarea) {
      textarea.focus();
      const end = textarea.value.length;
      try { textarea.setSelectionRange(end, end); } catch { /* 忽略非浏览器 DOM 模拟环境 */ }
    }
  }

  closeFolderPromptModal(restoreFocus = false): void {
    const prevFocus = this.folderPromptFocus;
    this.folderPromptState = null;
    this.folderPromptFocus = null;
    this.removeHost(FOLDER_PROMPT_HOST_ID);
    if (restoreFocus && prevFocus?.isConnected) {
      try { prevFocus.focus(); } catch { /* 忽略焦点恢复失败 */ }
    }
  }

  private updateFolderPromptModalCounter(textarea: HTMLTextAreaElement): void {
    const root = this.hosts.get(FOLDER_PROMPT_HOST_ID)?.shadowRoot;
    if (!root) return;
    const len = textarea.value.length;
    const counter = root.querySelector<HTMLElement>('[data-fp-counter]');
    if (counter) {
      counter.textContent = `${len} / 4000`;
      counter.dataset.nearLimit = String(len >= 3600);
    }
    const clearBtn = root.querySelector<HTMLButtonElement>('[data-fp-action="clear"]');
    if (clearBtn && this.folderPromptState) {
      clearBtn.hidden = !this.folderPromptState.hadSavedPrompt && !textarea.value.trim();
    }
    const errBox = root.querySelector<HTMLElement>('[data-fp-error]');
    if (errBox && !errBox.hidden) {
      errBox.hidden = true;
      errBox.textContent = '';
    }
  }

  private collectFolderSubtreeSessionIds(folderId: string): string[] {
    const folders = this.taxonomy()?.folders ?? [];
    const childrenByParent = new Map<string, string[]>();
    for (const f of folders) {
      if (!f.parentId) continue;
      const list = childrenByParent.get(f.parentId);
      if (list) list.push(f.id);
      else childrenByParent.set(f.parentId, [f.id]);
    }
    const subtree = new Set<string>();
    const stack = [folderId];
    while (stack.length) {
      const id = stack.pop()!;
      if (subtree.has(id)) continue;
      subtree.add(id);
      for (const childId of childrenByParent.get(id) ?? []) {
        if (!subtree.has(childId)) stack.push(childId);
      }
    }
    const ids: string[] = [];
    const seen = new Set<string>();
    const taxSessions = this.taxonomy()?.sessions ?? {};
    for (const s of this.sessions()) {
      const assigned = Object.hasOwn(taxSessions, s.conversationId) ? taxSessions[s.conversationId]?.folderId : s.folderId;
      if (assigned && subtree.has(assigned) && !seen.has(s.conversationId)) {
        seen.add(s.conversationId);
        ids.push(s.conversationId);
      }
    }
    for (const [cid, meta] of Object.entries(taxSessions)) {
      if (meta?.folderId && subtree.has(meta.folderId) && !seen.has(cid)) {
        seen.add(cid);
        ids.push(cid);
      }
    }
    return ids.slice(0, 60);
  }

  private async triggerFolderPromptAiDraft(): Promise<void> {
    const state = this.folderPromptState;
    const root = this.hosts.get(FOLDER_PROMPT_HOST_ID)?.shadowRoot;
    if (!state || state.saving || state.generating || !root || !this.options.onGenerateFolderPrompt) return;

    const textarea = root.querySelector<HTMLTextAreaElement>('[data-folder-prompt-input]');
    const genBtn = root.querySelector<HTMLButtonElement>('[data-fp-action="generate"]');
    const saveBtn = root.querySelector<HTMLButtonElement>('[data-fp-action="save"]');
    const clearBtn = root.querySelector<HTMLButtonElement>('[data-fp-action="clear"]');
    const errBox = root.querySelector<HTMLElement>('[data-fp-error]');
    const noticeBox = root.querySelector<HTMLElement>('[data-fp-notice]');
    const noticeText = root.querySelector<HTMLElement>('[data-fp-notice-text]');
    const undoBtn = root.querySelector<HTMLButtonElement>('[data-fp-action="restore-draft"]');
    const genLabel = genBtn?.querySelector('span');
    const origGenLabel = genLabel?.textContent ?? cdpT('AI 提炼', 'AI Draft');

    const seq = ++state.generateSeq;
    state.generating = true;
    genBtn?.setAttribute('disabled', '');
    genBtn?.setAttribute('aria-busy', 'true');
    saveBtn?.setAttribute('disabled', '');
    clearBtn?.setAttribute('disabled', '');
    if (genLabel) genLabel.textContent = cdpT('提炼中…', 'Drafting…');
    if (errBox) { errBox.hidden = true; errBox.textContent = ''; }
    if (noticeBox) noticeBox.hidden = true;

    try {
      const conversationIds = this.collectFolderSubtreeSessionIds(state.folderId);
      const res = await this.options.onGenerateFolderPrompt({
        folderId: state.folderId,
        projectKey: state.projectKey,
        conversationIds
      });
      if (this.disposed || this.folderPromptState !== state || state.generateSeq !== seq) return;
      if (!res?.ok || !res.prompt?.trim()) {
        throw new Error(res?.error || cdpT('AI 提炼未生成内容，请重试', 'AI extraction returned empty draft, please retry'));
      }
      const nextPrompt = res.prompt.trim().slice(0, 4000);
      const currentValue = textarea?.value ?? '';
      if (currentValue.trim() && currentValue.trim() !== nextPrompt) {
        state.previousDraft = currentValue;
      } else {
        state.previousDraft = null;
      }
      if (textarea) {
        textarea.value = nextPrompt;
        this.updateFolderPromptModalCounter(textarea);
        textarea.focus();
      }
      if (noticeBox && noticeText) {
        const sampled = res.sampledCount ?? 0;
        noticeText.textContent = res.mode === 'flash'
          ? cdpT(`已由 AI 提炼本分区 ${sampled} 条会话生成草稿（尚未保存）`, `AI drafted from ${sampled} chat(s) in this folder (unsaved)`)
          : cdpT(`已基于本分区 ${sampled} 条会话本地提炼草稿（未检测到 agy CLI 或超时，尚未保存）`, `Drafted locally from ${sampled} chat(s) (agy CLI unavailable or timed out, unsaved)`);
        if (undoBtn) undoBtn.hidden = state.previousDraft === null;
        noticeBox.hidden = false;
      }
    } catch (err) {
      if (this.disposed || this.folderPromptState !== state || state.generateSeq !== seq) return;
      if (errBox) {
        errBox.textContent = err instanceof Error && err.message ? err.message : cdpT('AI 提炼失败，请稍后重试', 'AI extraction failed, please retry');
        errBox.hidden = false;
      }
    } finally {
      if (!this.disposed && this.folderPromptState === state && state.generateSeq === seq) {
        state.generating = false;
        genBtn?.removeAttribute('disabled');
        genBtn?.removeAttribute('aria-busy');
        saveBtn?.removeAttribute('disabled');
        clearBtn?.removeAttribute('disabled');
        if (genLabel) genLabel.textContent = origGenLabel;
      }
    }
  }

  private async submitFolderPromptModal(overrideValue?: string): Promise<void> {
    const state = this.folderPromptState;
    const root = this.hosts.get(FOLDER_PROMPT_HOST_ID)?.shadowRoot;
    if (!state || state.saving || state.generating || !root) return;
    const textarea = root.querySelector<HTMLTextAreaElement>('[data-folder-prompt-input]');
    const rawValue = overrideValue !== undefined ? overrideValue : (textarea?.value ?? '');
    const cleaned = rawValue
      .replace(/\r\n?/g, '\n')
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '')
      .trim()
      .slice(0, 4000);

    const saveBtn = root.querySelector<HTMLButtonElement>('[data-fp-action="save"]');
    const clearBtn = root.querySelector<HTMLButtonElement>('[data-fp-action="clear"]');
    const errBox = root.querySelector<HTMLElement>('[data-fp-error]');
    const saveLabel = saveBtn?.querySelector('span');
    const origLabel = saveLabel?.textContent ?? cdpT('保存', 'Save');

    state.saving = true;
    saveBtn?.setAttribute('disabled', '');
    clearBtn?.setAttribute('disabled', '');
    if (saveLabel) saveLabel.textContent = cdpT('保存中…', 'Saving…');
    if (errBox) { errBox.hidden = true; errBox.textContent = ''; }

    try {
      const outcome = await this.options.onSetFolderPrompt?.({
        folderId: state.folderId,
        projectKey: state.projectKey,
        customPrompt: cleaned
      });
      if (outcome === false) {
        throw new Error(cdpT('保存分区提示词失败，请重试', 'Failed to save folder prompt, please retry'));
      }
      if (this.disposed) return;
      const baseTax = this.taxonomy();
      if (baseTax) {
        const nextFolders = baseTax.folders.map((item) => {
          if (item.id !== state.folderId) return item;
          const next = { ...item, updatedAtMs: Date.now() };
          if (cleaned) next.customPrompt = cleaned;
          else delete next.customPrompt;
          return next;
        });
        this.data = { ...this.data, taxonomy: { ...baseTax, folders: nextFolders } };
      }
      this.closeFolderPromptModal(true);
      this.lastTreeHtml = '';
      this.renderSidebarTree();
    } catch (err) {
      if (this.disposed || this.folderPromptState !== state) return;
      state.saving = false;
      saveBtn?.removeAttribute('disabled');
      clearBtn?.removeAttribute('disabled');
      if (saveLabel) saveLabel.textContent = origLabel;
      if (errBox) {
        errBox.textContent = err instanceof Error && err.message ? err.message : cdpT('保存失败，请重试', 'Save failed, please retry');
        errBox.hidden = false;
      }
    }
  }
  toggleSwitcher(): void { if (this.hosts.has(QUICK_SWITCHER_HOST_ID)) this.closeSwitcher(); else this.openSwitcher(); }

  toggleEdgeDock(forceOpen?: boolean): void {
    if (this.disposed || !this.options.edgeDockEnabled) return;
    this.edgeOpen = forceOpen ?? !this.edgeOpen;
    this.ensureEdge(); this.paintEdgeOpen();
  }

  setData(payload: SidebarSwitcherDataPayload): void {
    if (this.disposed) return;
    if (getCdpLocale() !== this.lastLocale) this.refreshLocale();
    const prevActiveId = (this.data.activeConversationId ?? '').trim();
    const rootDir = payload.rootDir ?? payload.fileTree?.rootDir ?? this.data.rootDir;
    if (rootDir !== this.data.rootDir) { this.fileEntries.clear(); this.openFiles.clear(); }
    this.data = { ...this.data, ...payload, rootDir };
    if (Array.isArray(payload.hostProjects)) {
      this.lastHostProjectsSig = this.buildHostProjectsSignature(payload.hostProjects, this.data.projectLabels ?? {});
    }
    const nextActiveId = (this.data.activeConversationId ?? '').trim();
    const activeChanged = Object.hasOwn(payload, 'activeConversationId') && nextActiveId !== prevActiveId;
    if (Array.isArray(payload.sessions)) this.dataLoaded = true;
    let foldKeysMigrated = false;
    if (payload.projectLabels || payload.projectAliases || payload.sessions) {
      const canonical = this.canonicalProject();
      // 官方项目标识补齐时迁移旧名称；筛选前的偏好也必须迁移，避免清空筛选后丢失折叠态。
      const migrateOpen = (state: Map<string, boolean>) => new Map([...state].map(([key, open]) => [canonical(key), state.get(canonical(key)) ?? open]));
      const nextProjectOpen = migrateOpen(this.projectOpen);
      const nextUngroupedClosed = new Set([...this.ungroupedClosed].map(canonical));
      if (
        nextProjectOpen.size !== this.projectOpen.size
        || [...nextProjectOpen.entries()].some(([k, v]) => this.projectOpen.get(k) !== v)
        || nextUngroupedClosed.size !== this.ungroupedClosed.size
        || [...nextUngroupedClosed].some((k) => !this.ungroupedClosed.has(k))
      ) {
        foldKeysMigrated = true;
      }
      this.projectOpen = nextProjectOpen;
      this.ungroupedClosed = nextUngroupedClosed;
      const nextStatusFilters = new Map<string, Set<ProjectQuickStatusKey>>();
      for (const [key, filterSet] of this.projectStatusFilters) {
        const targetKey = canonical(key);
        const merged = nextStatusFilters.get(targetKey) ?? new Set<ProjectQuickStatusKey>();
        for (const item of filterSet) merged.add(item);
        if (merged.size) nextStatusFilters.set(targetKey, merged);
      }
      this.projectStatusFilters = nextStatusFilters;
      const nextStatusOpenStates = new Map<string, { projectOpen: boolean | undefined; closedFolders: Set<string>; ungroupedClosed: boolean }>();
      for (const [key, state] of this.projectStatusOpenStates) {
        const targetKey = canonical(key);
        const existing = nextStatusOpenStates.get(targetKey);
        if (!existing) {
          nextStatusOpenStates.set(targetKey, {
            projectOpen: state.projectOpen,
            closedFolders: new Set(state.closedFolders),
            ungroupedClosed: state.ungroupedClosed
          });
        } else {
          // 合并多条旧别名恢复态，不因遍历顺序覆盖已保存的折叠集合
          for (const fid of state.closedFolders) existing.closedFolders.add(fid);
          if (existing.projectOpen === undefined) existing.projectOpen = state.projectOpen;
        }
      }
      this.projectStatusOpenStates = nextStatusOpenStates;
      if (this.projectStatusMenuProjectKey) this.projectStatusMenuProjectKey = canonical(this.projectStatusMenuProjectKey);
      if (this.projectScope && this.projectScope !== 'all') this.projectScope = canonical(this.projectScope);
      if (this.focusedFolder) this.focusedFolder = { ...this.focusedFolder, projectKey: canonical(this.focusedFolder.projectKey) };
      if (this.focusOrigin?.projectScope && this.focusOrigin.projectScope !== 'all') {
        this.focusOrigin.projectScope = canonical(this.focusOrigin.projectScope);
      }
      if (this.treeFilterOpenState) {
        this.treeFilterOpenState.projectOpen = migrateOpen(this.treeFilterOpenState.projectOpen);
        this.treeFilterOpenState.ungroupedClosed = new Set([...this.treeFilterOpenState.ungroupedClosed].map(canonical));
        if (this.treeFilterOpenState.focusedFolder) {
          this.treeFilterOpenState.focusedFolder = {
            ...this.treeFilterOpenState.focusedFolder,
            projectKey: canonical(this.treeFilterOpenState.focusedFolder.projectKey)
          };
        }
      }
    }
    if (this.data.activeConversationId) this.acknowledgeSession(this.data.activeConversationId);
    if (payload.files) { this.fileEntries.clear(); for (const file of payload.files) this.fileEntries.set(file.relPath, file); }
    if (payload.fileTree?.ok) mergeFileTree(this.fileEntries, payload.fileTree);
    const ids = new Set(this.data.sessions?.map((item) => item.conversationId));
    this.selected = new Set([...this.selected].filter((id) => ids.has(id)));
    // 活跃会话变更（如新建会话、切回空白页或外部跳转）时清理旧选区，避免旧会话 aria-selected 与新会话 data-current 双高亮；
    // 若单选集已精确指向 nextActiveId（用户在侧栏刚单击该行），则保留选区以便继续 Ctrl/Shift 多选。
    const isJustSelectedNextActive = Boolean(nextActiveId) && this.selected.size === 1 && this.selected.has(nextActiveId);
    if (activeChanged && !isJustSelectedNextActive) {
      this.selected.clear();
      this.batchDeleteConfirmOpen = false;
      this.selectionAnchor = nextActiveId || null;
    }
    let foldStateHydrated = false;
    const baseClosedFolders = this.treeFilterOpenState?.closedFolders ?? this.closedFolders;
    const canonicalProjectKey = this.canonicalProject();
    for (const folder of this.data.taxonomy?.folders ?? []) {
      if (!this.knownFolders.has(folder.id)) {
        this.knownFolders.add(folder.id);
        if (folder.collapsed) {
          baseClosedFolders.add(folder.id);
          const statusSnap = this.projectStatusOpenStates.get(canonicalProjectKey(folder.projectKey));
          if (statusSnap) statusSnap.closedFolders.add(folder.id);
          foldStateHydrated = true;
        }
      }
    }
    if (foldStateHydrated || foldKeysMigrated) this.saveSidebarFoldState();
    this.syncSidebarBadges();
    if (!this.composing) this.renderSwitcher();
    this.ensureEdge(); this.renderEdge(); this.syncSidebarTreeGeometry(); this.renderSidebarTree();
    if (this.pendingAddProject && (Array.isArray(payload.hostProjects) || Array.isArray(payload.sessions))) {
      const candidateKeys = [
        ...(this.data.hostProjects ?? []),
        ...(this.data.sessions ?? []).map((item) => sessionProjectKey(item)).filter(Boolean)
      ];
      this.resolvePendingAddProject(candidateKeys, this.data.projectLabels ?? {});
    }
  }

  updateOptions(opts: Partial<SidebarSwitcherOptions>): void {
    if (this.disposed) return;
    this.options = { ...this.options, ...opts };
    if (this.options.quickSwitcherEnabled === false) this.closeSwitcher();
    if (!this.options.edgeDockEnabled) { this.edgeOpen = false; this.removeHost(EDGE_DOCK_HOST_ID); }
    if (this.options.dragDropEnabled === false) this.finishDrag(true);
    if (this.options.sidebarBadgesEnabled === false) this.hideNativeRowTooltip();
    if (getCdpLocale() !== this.lastLocale) {
      this.configureObserver();
      this.refreshLocale();
      return;
    }
    for (const host of this.hosts.values()) this.applyStyle(host);
    // 纯外观热更新保留焦点与选区，不为换色重建正在交互的影子树。
    if (Object.keys(opts).every((key) => ['themeMode', 'isDark', 'accentPreset', 'themeOverride', 'motionLevel'].includes(key))) {
      this.syncSidebarBadges(); return;
    }
    this.configureObserver(); this.syncSidebarBadges(); this.ensureEdge(); this.renderEdge(); this.renderSwitcher();
    this.syncSidebarTreeGeometry(); this.renderSidebarTree();
  }

  private taxonomy(): SessionTaxonomyStore | null | undefined { return this.options.taxonomyEnabled === false ? null : this.data.taxonomy; }
  private projectLabels(): Record<string, string> { return inferProjectLabels(this.data.sessions ?? [], this.data.projectLabels); }
  private canonicalProject(): (key: string) => string { return projectKeyResolver(this.data.sessions ?? [], this.projectLabels(), this.data.projectAliases); }
  private sessions(): RankedSwitcherSession[] { return filterAndRankSessions(this.data.sessions ?? [], this.taxonomy(), '', this.data.activeProject, this.projectLabels(), Date.now(), this.data.projectAliases); }
  private findSession(id: string): RankedSwitcherSession | undefined { return this.sessions().find((session) => session.conversationId === id); }
  private tagName(id: string): string { return this.taxonomy()?.tags.find((tag) => tag.id === id)?.name ?? id; }
  private matchesTag(session: SwitcherSessionItem): boolean {
    return !this.tagFilter || (session.tags ?? []).some((tag) => normalized(this.tagName(tag)) === normalized(this.tagName(this.tagFilter)));
  }
  private tagHtml(tags: readonly string[], droppable = false): string {
    return tags.map((tag) => `<span class="tag"${droppable ? ` data-drop-kind="tag" data-tag="${escapeHtml(tag)}"` : ''}>${escapeHtml(this.tagName(tag))}</span>`).join('');
  }
  private statusTooltip(visual: SessionStatusVisual, session: SwitcherSessionItem): string {
    const isLive =
      visual.state === 'running' ||
      visual.state === 'waiting_input' ||
      visual.state === 'waiting_approval' ||
      visual.state === 'stalled';
    const detail = isLive ? (session.headline || '').trim() : '';
    if (detail && detail !== visual.label && detail !== '空闲待命' && detail !== '空閒待命' && detail !== 'Idle') {
      return `${visual.label} · ${detail}`;
    }
    return visual.label;
  }
  private rowHtml(
    session: RankedSwitcherSession,
    selected: boolean,
    index?: number,
    compact = false,
    forkMeta?: { childCount?: number; collapsed?: boolean; parentTitle?: string; nested?: boolean },
    treeMeta?: { repeatDate?: boolean; keywords?: readonly string[] }
  ): string {
    const visual = resolveSessionStatusVisual(session.state, this.currentTheme());
    const tip = escapeHtml(this.statusTooltip(visual, session));
    const time = formatSessionTimeDisplay(session.updatedAtMs);
    const fullTimeTip = validSessionTime(session.updatedAtMs) ? new Date(session.updatedAtMs).toLocaleString() : time.groupLabel;
    // 颜色放入主题样式表，热更新时保留正在聚焦或拖动的行节点。
    const status = `data-state="${visual.state}" data-status-kind="${visual.kind}"`;
    const dot = `<span class="dot status-dot" data-hollow="${visual.hollow}" data-pulse="${visual.pulse}" title="${tip}"></span>`;
    const pill = `<span class="status-pill" title="${tip}">${escapeHtml(visual.shortLabel)}</span>`;
    const timestamp = `<time class="session-time" data-time-bucket="${time.bucket}" title="${escapeHtml(fullTimeTip)}">${escapeHtml(time.text)}</time>`;
    const draggable = index === undefined && this.options.dragDropEnabled !== false;
    const forkParentId = session.forkedFromConversationId || '';
    const isBtw = session.sessionKind === 'btw';
    const forkTip = forkParentId
      ? cdpT(
          `${isBtw ? '旁白分支自' : '分支自'}：${forkMeta?.parentTitle || forkParentId.slice(0, 8)}${typeof session.forkStepIndex === 'number' ? `（第 ${session.forkStepIndex} 步）` : ''}`,
          `${isBtw ? '/btw from' : 'Forked from'}: ${forkMeta?.parentTitle || forkParentId.slice(0, 8)}${typeof session.forkStepIndex === 'number' ? ` (step ${session.forkStepIndex})` : ''}`
        )
      : '';
    const forkGlyph = forkParentId
      ? isBtw
        ? `<span class="btw-glyph" title="${escapeHtml(forkTip)}" aria-label="${escapeHtml(forkTip)}">/btw</span>`
        : `<span class="fork-glyph" title="${escapeHtml(forkTip)}" aria-label="${escapeHtml(forkTip)}">⑂</span>`
      : '';
    const wtChip = session.worktreeBranch
      ? `<span class="fork-wt-chip" title="${escapeHtml(cdpT(`Git Worktree：${session.worktreeBranch}`, `Git Worktree: ${session.worktreeBranch}`))}">⎇ ${escapeHtml(session.worktreeBranch)}</span>`
      : '';
    const childCount = forkMeta?.childCount ?? 0;
    const forkToggle = childCount > 0
      ? `<span class="fork-toggle-btn" role="button" tabindex="-1" data-fork-toggle="${escapeHtml(session.conversationId)}" aria-expanded="${!forkMeta?.collapsed}" title="${escapeHtml(forkMeta?.collapsed ? cdpT(`展开 ${childCount} 个子分支`, `Expand ${childCount} fork(s)`) : cdpT(`折叠 ${childCount} 个子分支`, `Collapse ${childCount} fork(s)`))}">⑂${forkMeta?.collapsed ? `+${childCount}` : `−${childCount}`}</span>`
      : '';
    const forkAttrs = `${forkParentId ? ` data-fork-parent="${escapeHtml(forkParentId)}"` : ''}${forkMeta?.nested ? ' data-fork-nested="true"' : ''}`;
    const quickMoveBtn = compact
      ? `<span class="session-quick-move" role="button" tabindex="-1" data-tree-action="quick-move" data-session-id="${escapeHtml(session.conversationId)}" aria-label="${escapeHtml(cdpT('快速归档到分区', 'Quick move to folder'))}" title="${escapeHtml(cdpT('快速归档到分区 (⌘⇧M)', 'Quick move to folder (⌘⇧M)'))}">${spaceIcon('folderMove', 13)}</span>`
      : '';
    if (compact) {
      const titleHtml = treeMeta?.keywords?.length ? highlightTreeText(session.title, treeMeta.keywords) : escapeHtml(session.title);
      const isRunning = visual.state === 'running';
      const isWaiting = visual.kind === 'waiting';
      const isError = visual.kind === 'error';
      const repeatClass = !isRunning && !isWaiting && !isError && treeMeta?.repeatDate && this.mergeRepeatDates ? ' pt-repeat' : '';
      const rightHtml = isRunning
        ? `<span class="pt-right running" title="${tip}"><span class="pt-wave" aria-hidden="true"><i></i><i></i><i></i></span><span class="pt-state-text">${escapeHtml(visual.shortLabel)}</span>${timestamp}</span>`
        : isWaiting
          ? `<span class="pt-right pt-status-live pt-status-waiting" title="${tip}"><span class="pt-live-dot" aria-hidden="true"></span><span class="pt-state-text">${escapeHtml(visual.shortLabel)}</span>${timestamp}</span>`
          : isError
            ? `<span class="pt-right pt-status-live pt-status-error" title="${tip}"><span class="pt-live-dot" aria-hidden="true"></span><span class="pt-state-text">${escapeHtml(visual.shortLabel)}</span>${timestamp}</span>`
            : `<span class="pt-right${repeatClass}">${timestamp}</span>`;
      const rowTip = `${session.title} · ${isRunning || isWaiting || isError ? visual.shortLabel : time.text}`;
      const marks = `${session.pinned ? '⌃' : ''}${session.starred ? '☆' : ''}`;
      return `<button class="session-row tree-session" ${status}${forkAttrs} data-session="${escapeHtml(session.conversationId)}" data-folder="${escapeHtml(session.folderId ?? '')}" data-project="${escapeHtml(session.projectKey)}" data-drop-kind="reorder" draggable="${draggable}" aria-pressed="${selected}" aria-selected="${selected}" data-current="${session.conversationId === this.data.activeConversationId}" ${session.conversationId === this.data.activeConversationId ? 'aria-current="true"' : ''} title="${escapeHtml(rowTip)}"><span class="row-title">${dot}<span class="pt-title-group">${forkGlyph}<span class="title">${titleHtml}</span>${forkToggle}${wtChip}${marks ? `<span class="session-mark">${marks}</span>` : ''}${this.tagHtml(session.tags.slice(0, 2), draggable)}</span>${quickMoveBtn}${pill}${rightHtml}</span></button>`;
    }
    return `<button class="session-row" ${status}${forkAttrs} data-session="${escapeHtml(session.conversationId)}" data-folder="${escapeHtml(session.folderId ?? '')}" data-project="${escapeHtml(session.projectKey)}" ${index !== undefined ? `id="switcher-option-${index}" data-index="${index}" role="option"` : 'data-drop-kind="reorder"'} draggable="${draggable}" aria-selected="${selected}"><span class="row-title">${dot}${forkGlyph}<span class="title">${escapeHtml(session.title)}</span>${wtChip}${pill}${session.pinned ? '⌃' : session.starred ? '☆' : ''}</span><span class="row-meta"><span class="folder-path">${escapeHtml(session.folderPath || cdpT('未分组', 'Ungrouped'))}</span>${this.tagHtml(session.tags.slice(0, 2), draggable)}${timestamp}</span></button>`;
  }

  private previewHtml(session: RankedSwitcherSession): string {
    const visual = resolveSessionStatusVisual(session.state, this.currentTheme());
    const time = formatSessionTimeDisplay(session.updatedAtMs);
    const timestamp = validSessionTime(session.updatedAtMs) ? new Date(session.updatedAtMs).toLocaleString() : time.groupLabel;
    const usage = Number.isFinite(session.contextUsagePercent) ? Math.max(0, Math.min(100, session.contextUsagePercent!)) : 0;
    const level = usage < 65 ? 'ok' : usage <= 85 ? 'warn' : 'danger';
    const id = escapeHtml(session.conversationId);
    const action = (key: string, label: string, enabled: boolean, targetId = id) => `<button data-action="${key}" data-id="${targetId}" ${enabled ? '' : 'disabled'}>${escapeHtml(label)}</button>`;
    const title = `<h3>${escapeHtml(session.title)}</h3>`;
    const parentSession = session.forkedFromConversationId ? this.findSession(session.forkedFromConversationId) : undefined;
    const forkLine = session.forkedFromConversationId
      ? `<p class="muted">⑂ ${escapeHtml(cdpT(`分支自：${parentSession?.title || session.forkedFromConversationId.slice(0, 8)}${typeof session.forkStepIndex === 'number' ? `（第 ${session.forkStepIndex} 步）` : ''}`, `Forked from: ${parentSession?.title || session.forkedFromConversationId.slice(0, 8)}${typeof session.forkStepIndex === 'number' ? ` (step ${session.forkStepIndex})` : ''}`))}${session.worktreeBranch ? ` · ⎇ ${escapeHtml(session.worktreeBranch)}` : ''}</p>`
      : session.worktreeBranch
        ? `<p class="muted">⎇ Git Worktree · ${escapeHtml(session.worktreeBranch)}</p>`
        : '';
    const parentAction = session.forkedFromConversationId
      ? action('switch', cdpT('跳转原会话', 'Go to Parent'), !!this.options.onSwitchSession, escapeHtml(session.forkedFromConversationId))
      : '';
    return `${title}<p class="muted preview-status" data-state="${visual.state}"><span class="dot status-dot" data-hollow="${visual.hollow}" data-pulse="${visual.pulse}" title="${escapeHtml(visual.label)}"></span><span class="status-pill">${escapeHtml(visual.shortLabel)}</span> · ${escapeHtml(session.folderPath || cdpT('未分组', 'Ungrouped'))} · <time class="session-time" data-time-bucket="${time.bucket}" title="${escapeHtml(timestamp)}">${escapeHtml(time.text)}</time></p>${forkLine}<p>${this.tagHtml(session.tags)}</p><p class="summary">${escapeHtml(session.summary || session.preview || session.headline || cdpT('暂无末条摘要', 'No recent summary'))}</p><p class="muted">${escapeHtml(cdpT('上下文', 'Context'))} ${usage.toFixed(0)}%${session.totalTokens !== undefined ? ` · ${session.totalTokens.toLocaleString()} tok` : ''}</p><div class="token-meter" data-level="${level}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${usage}" aria-label="${escapeHtml(cdpT('Token 水位', 'Token level'))}"><div class="token-meter-fill" style="width:${usage}%"></div></div><div class="actions">${action('switch', cdpT('切换', 'Switch'), !!this.options.onSwitchSession) + parentAction + action('handoff', cdpT('复制交接包', 'Copy Handoff'), !!this.options.onCopyHandoff) + action('export', cdpT('导出 MD', 'Export MD'), !!this.options.onExportMarkdown) + action('quote', cdpT('引用摘要', 'Quote Summary'), !!this.options.onAddQuoteChip)}</div>`;
  }

  private renderSwitcher(): void {
    const root = this.hosts.get(QUICK_SWITCHER_HOST_ID)?.shadowRoot;
    if (!root || this.composing) return;
    const previous = this.ranked[this.activeIndex]?.conversationId;
    this.ranked = filterAndRankSessions(this.data.sessions ?? [], this.taxonomy(), this.query, this.data.activeProject, this.projectLabels(), Date.now(), this.data.projectAliases);
    const retained = this.ranked.findIndex((session) => session.conversationId === previous);
    this.activeIndex = Math.max(0, Math.min(retained >= 0 ? retained : this.activeIndex, this.ranked.length - 1));
    const selected = this.ranked[this.activeIndex];
    for (const chip of root.querySelectorAll<HTMLElement>('[data-filter]')) {
      chip.setAttribute('aria-pressed', String(!!chip.dataset.filter && this.query.includes(chip.dataset.filter)));
    }
    root.querySelector('.results')!.innerHTML = `<div class="list" id="switcher-list" role="listbox" aria-label="${escapeHtml(cdpT('匹配会话', 'Matching chats'))}">${this.ranked.map((session, index) => this.rowHtml(session, index === this.activeIndex, index)).join('') || `<div class="empty">${escapeHtml(cdpT('没有匹配的会话', 'No matching chats'))}</div>`}</div><aside class="preview">${selected ? this.previewHtml(selected) : `<p class="muted">${escapeHtml(cdpT('试试修改关键词或筛选条件。', 'Try adjusting your keywords or filters.'))}</p>`}</aside>`;
    const input = root.querySelector('[data-search]');
    if (selected) input?.setAttribute('aria-activedescendant', `switcher-option-${this.activeIndex}`); else input?.removeAttribute('aria-activedescendant');
  }

  getSidebarViewMode(): SidebarViewMode { return this.sidebarViewMode; }

  getTreeLayoutMode(): SidebarTreeLayoutMode { return this.treeLayoutMode; }

  setTreeLayoutMode(mode: SidebarTreeLayoutMode): void {
    if (this.disposed || (mode !== 'tree' && mode !== 'list')) return;
    this.treeLayoutMode = mode;
    this.focusedFolder = null;
    this.focusOrigin = null;
    this.closeHeaderMenu(false);
    this.closeProjectStatusMenu(false);
    this.closeFolderActionMenu(false);
    this.closeIconPicker(false);
    this.hideReadout();
    this.saveSidebarPrefs();
    this.lastTreeHtml = '';
    this.renderSidebarTree();
    const scrollBox = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('.tree-scroll');
    if (scrollBox) scrollBox.scrollTop = 0;
  }

  setSidebarViewMode(mode: SidebarViewMode): void {
    if (this.disposed || (mode !== 'native' && mode !== 'tree')) return;
    const prevMode = this.sidebarViewMode;
    this.sidebarViewMode = mode; this.viewModeExplicit = true;
    this.closeHeaderMenu(false);
    this.closeProjectStatusMenu(false);
    this.closeFolderActionMenu(false);
    this.closeQuickMove(false);
    this.closeIconPicker(false);
    this.hideReadout();
    this.hideNativeRowTooltip();
    try { window.localStorage.setItem(SIDEBAR_VIEW_MODE_STORAGE_KEY, mode); } catch { /* 存储失败不影响当前视图。 */ }
    this.finishDrag(true); this.syncSidebarTreeGeometry(); this.renderSidebarTree();
    if (prevMode !== 'tree' && mode === 'tree' && this.options.onRequestRefresh) this.run(() => this.options.onRequestRefresh!());
  }

  private treeEnabled(): boolean { return this.options.taxonomyEnabled !== false && this.options.sidebarTreeEnabled !== false; }

  private ensureSidebarTree(): HTMLElement | undefined {
    if (this.disposed || !this.treeEnabled()) {
      if (this.options.sidebarBadgesEnabled === false) {
        this.resizeObserver?.disconnect(); this.resizeObserver = null; this.sidebarAnchor = null; this.lastSidebarRect = null;
      }
      if (this.hosts.has(SIDEBAR_TREE_HOST_ID)) { this.finishDrag(true); this.composing = false; this.removeHost(SIDEBAR_TREE_HOST_ID); }
      return undefined;
    }
    if (!this.viewModeExplicit && !this.treeAutoGuided && this.taxonomy()?.folders.length) { this.sidebarViewMode = 'tree'; this.treeAutoGuided = true; }
    // native 模式保留顶栏透明避让胶囊；tree 模式使用 49+37 两行顶栏 + 分区树主体（不添加重复底栏，直达宿主底部设置上方）。
    const modHint = (this.options.isMac ?? /Mac|iPhone|iPad/.test(navigator.platform)) ? '⌘ K' : 'Ctrl K';
    return this.mount(
      SIDEBAR_TREE_HOST_ID,
      'display:none;pointer-events:none;',
      `<section class="sidebar-tree" aria-label="${escapeHtml(cdpT('项目会话', 'Project chats'))}">`
        + `<div class="tree-toolbar"><div class="tree-mode-group"><div role="tablist" aria-label="${escapeHtml(cdpT('切换会话视图', 'Switch chat view'))}"><button type="button" role="tab" data-view-mode="native" aria-label="${escapeHtml(cdpT('原生列表', 'Native List'))}" title="${escapeHtml(cdpT('原生列表', 'Native List'))}">${ptIcon('ptList', 15, 'view-tab-ico')}<span class="tab-label-full">${escapeHtml(cdpT('原生列表', 'Native List'))}</span><span class="tab-label-short">${escapeHtml(cdpT('列表', 'List'))}</span></button><button type="button" role="tab" data-view-mode="tree" aria-label="${escapeHtml(cdpT('分区', 'Folders'))}" title="${escapeHtml(cdpT('分区', 'Folders'))}">${ptIcon('ptTree', 15, 'view-tab-ico')}<span>${escapeHtml(cdpT('分区', 'Folders'))}</span></button></div><button type="button" class="tree-locate-btn" data-tree-action="locate-current" aria-label="${escapeHtml(cdpT('定位当前会话', 'Locate current chat'))}" title="${escapeHtml(cdpT('定位当前会话', 'Locate current chat'))}">${ptIcon('ptLocate', 16)}</button></div></div>`
        + `<div class="tree-panel">`
        + `<div class="tree-header">`
        + `<div class="pt-bar">`
        + `<button type="button" class="pt-project" data-tree-action="toggle-project-menu" aria-haspopup="true" aria-expanded="false" title="${escapeHtml(cdpT('选择项目', 'Select project'))}"><span class="pt-brand-wrap">${projectBrandSvg(19, 19)}</span><span class="pt-project-name"></span><span class="pt-count">0</span>${ptIcon('ptDown', 14, 'pt-v')}</button>`
        + `<div class="pt-actions">`
        + `<button type="button" class="pt-icon" data-tree-action="add-project" aria-label="${escapeHtml(cdpT('添加项目', 'Add Project'))}" title="${escapeHtml(cdpT('添加项目', 'Add Project'))}">${ptIcon('ptFolderPlus', 17)}</button>`
        + `<button type="button" class="pt-icon" data-tree-action="toggle-filter" aria-label="${escapeHtml(cdpT('搜索会话', 'Search chats'))}" title="${escapeHtml(cdpT(`搜索会话  ${modHint}`, `Search chats  ${modHint}`))}" aria-expanded="false" aria-controls="tree-filter">${ptIcon('ptSearch', 17)}</button>`
        + `<button type="button" class="pt-icon" data-tree-action="locate-current" aria-label="${escapeHtml(cdpT('定位当前会话', 'Locate current chat'))}" title="${escapeHtml(cdpT('定位当前会话', 'Locate current chat'))}">${ptIcon('ptLocate', 17)}</button>`
        + `<button type="button" class="pt-icon" data-tree-action="toggle-options-menu" aria-label="${escapeHtml(cdpT('视图选项', 'View options'))}" title="${escapeHtml(cdpT('视图选项', 'View options'))}" aria-haspopup="true" aria-expanded="false">${ptIcon('ptMore', 17)}</button>`
        + `</div>`
        + `<div id="tree-filter" class="pt-find" hidden><span class="pt-find-ico">${ptIcon('ptSearch', 16)}</span><input data-tree-search aria-label="${escapeHtml(cdpT('搜索会话或分区', 'Search chats or folders'))}" placeholder="${escapeHtml(cdpT('搜索会话或分区', 'Search chats or folders'))}" autocomplete="off"><button type="button" class="pt-icon" data-tree-action="close-search" aria-label="${escapeHtml(cdpT('退出搜索', 'Exit search'))}" title="${escapeHtml(cdpT('退出搜索  Esc', 'Exit search  Esc'))}">${ptIcon('ptClose', 16)}</button></div>`
        + `</div>`
        + `<div class="pt-tabs">`
        + `<div class="pt-view" role="tablist" aria-label="${escapeHtml(cdpT('视图', 'View'))}">`
        + `<button type="button" class="pt-tab" role="tab" data-layout-mode="tree" aria-selected="true" aria-pressed="true" title="${escapeHtml(cdpT('按分区层级查看会话', 'View chats grouped by folders'))}">${ptIcon('ptTree', 16)}<span>${escapeHtml(cdpT('分区', 'Folders'))}</span></button>`
        + `<button type="button" class="pt-tab" role="tab" data-layout-mode="list" aria-selected="false" aria-pressed="false" title="${escapeHtml(cdpT('按时间分组平铺查看会话', 'View chats in a flat date-grouped list'))}">${ptIcon('ptList', 16)}<span>${escapeHtml(cdpT('列表', 'List'))}</span></button>`
        + `</div>`
        + `<div class="pt-tools">`
        + `<button type="button" class="pt-state" data-tree-action="toggle-running" aria-pressed="false" title="${escapeHtml(cdpT('只看运行中的会话', 'Show running chats only'))}"><span class="pt-sdot" aria-hidden="true"></span><span>${escapeHtml(cdpT('运行中', 'Running'))}</span><span class="n">0</span></button>`
        + `<span class="pt-divider" aria-hidden="true"></span>`
        + `<button type="button" class="pt-icon" data-tree-action="toggle-status-menu" aria-label="${escapeHtml(cdpT('状态筛选', 'Status filter'))}" title="${escapeHtml(cdpT('状态筛选', 'Status filter'))}" aria-haspopup="true" aria-expanded="false" aria-pressed="false">${ptIcon('ptFilter', 16)}</button>`
        + `<button type="button" class="pt-icon" data-tree-action="collapse-all" data-pt-fold="true" aria-label="${escapeHtml(cdpT('全部折叠', 'Collapse all'))}" title="${escapeHtml(cdpT('全部折叠', 'Collapse all'))}">${ptIcon('ptFold', 16)}</button>`
        + `</div>`
        + `</div>`
        + `</div>`
        + `<div class="tree-unread-bar" hidden><span class="tree-unread-text"></span><button type="button" class="tree-clear-unread-btn" data-tree-action="clear-unread" aria-label="${escapeHtml(cdpT('全部标为已读', 'Mark all as read'))}" title="${escapeHtml(cdpT('一键标记所有未读完成对话为已读', 'Mark all unread completed chats as read'))}" hidden><span>${escapeHtml(cdpT('全标已读', 'Read all'))}</span></button></div>`
        + `<div class="tree-scroll" tabindex="-1"></div>`
        + `<div class="tree-selection" hidden></div>`
        + `<div class="pt-readout" aria-hidden="true" hidden></div>`
        + `<div class="pt-pop" role="menu" tabindex="-1" hidden></div>`
        + `<div class="status" role="status"></div>`
        + `</div></section>`
    );
  }

  private ensureSidebarResizeObserver(anchor: HTMLElement | null): void {
    if (anchor === this.sidebarAnchor) return;
    this.resizeObserver?.disconnect(); this.resizeObserver = null; this.sidebarAnchor = anchor;
    if (anchor && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.disposed) return;
        if (this.treeEnabled()) this.syncSidebarTreeGeometry();
        else this.syncSidebarWidthTier(anchor);
      });
      this.resizeObserver.observe(anchor);
    }
  }

  private applySidebarWidthTier(widthPx: number): SidebarWidthTier {
    const tier = resolveSidebarWidthTier(widthPx);
    const nativeTier = resolveNativeSidebarLayoutTier(widthPx);
    const nativeTierChanged = nativeTier !== this.nativeLayoutTier;
    this.sidebarWidthTier = tier;
    this.nativeLayoutTier = nativeTier;
    const treeSection = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('.sidebar-tree');
    if (treeSection && treeSection.dataset.widthTier !== tier) treeSection.dataset.widthTier = tier;
    if (treeSection && treeSection.dataset.nativeLayout !== nativeTier) treeSection.dataset.nativeLayout = nativeTier;
    for (const row of this.managedRows.keys()) {
      if (row.getAttribute(SIDEBAR_COMPACT_ATTR) !== nativeTier) row.setAttribute(SIDEBAR_COMPACT_ATTR, nativeTier);
    }
    for (const entry of this.badges.values()) {
      if (entry.badge.dataset.widthTier !== tier) entry.badge.dataset.widthTier = tier;
      if (entry.badge.dataset.nativeLayout !== nativeTier) entry.badge.dataset.nativeLayout = nativeTier;
    }
    if (nativeTierChanged && (this.nativeTipRow || this.nativeTipTimer !== null)) this.hideNativeRowTooltip();
    return tier;
  }

  private syncSidebarWidthTier(anchor?: HTMLElement | null, fallbackRow?: HTMLElement | null): SidebarWidthTier {
    const rect = anchor?.getBoundingClientRect?.();
    if (rect && rect.width > 0) return this.applySidebarWidthTier(rect.width);
    const rowRect = fallbackRow?.getBoundingClientRect?.();
    return this.applySidebarWidthTier(rowRect && rowRect.width > 0 ? rowRect.width : 0);
  }

  syncSidebarTreeGeometry(): void {
    const anchor = queryHostSelector<HTMLElement>(document, 'sidebarContainer', false)?.element ?? null;
    const host = this.ensureSidebarTree();
    if (!host) {
      if (this.options.sidebarBadgesEnabled !== false) {
        this.ensureSidebarResizeObserver(anchor);
        this.syncSidebarWidthTier(anchor);
      }
      return;
    }
    this.observeSidebar(anchor);
    this.ensureSidebarResizeObserver(anchor);
    const rect = anchor?.getBoundingClientRect();
    const container = this.resolveSidebarContainer(anchor, true);
    let anchorStyle: CSSStyleDeclaration | null = null;
    if (anchor && typeof window.getComputedStyle === 'function') {
      try { anchorStyle = window.getComputedStyle(anchor); } catch { anchorStyle = null; }
    }
    const anchorHidden = Boolean(
      anchorStyle && (
        anchorStyle.display === 'none'
        || anchorStyle.visibility === 'hidden'
        || anchorStyle.pointerEvents === 'none'
        || (anchorStyle.opacity !== '' && Number(anchorStyle.opacity) <= 0.05)
      )
    );
    const outOfViewport = Boolean(
      rect
      && typeof window.innerWidth === 'number' && window.innerWidth > 0
      && typeof window.innerHeight === 'number' && window.innerHeight > 0
      && (rect.right <= 0 || rect.left >= window.innerWidth || rect.bottom <= 0 || rect.top >= window.innerHeight)
    );
    if (!container || !rect || rect.width < 120 || rect.height < 80 || anchorHidden || outOfViewport) { this.lastSidebarRect = null; host.style.display = 'none'; return; }
    this.lastSidebarRect = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
    // Keep the overlay in the sidebar stack and inherit its live theme without touching the virtual list.
    if (host.parentElement !== container) container.appendChild(host);
    const targetZ = String(resolveSidebarTreeZIndex(anchor, container));
    if (host.style.zIndex !== targetZ) host.style.zIndex = targetZ;
    const clearance = resolveSidebarHeaderClearance(anchor, rect);
    host.style.display = 'block'; host.style.left = `${rect.left}px`; host.style.top = `${rect.top}px`; host.style.width = `${rect.width}px`;
    host.style.height = this.sidebarViewMode === 'native' ? `${clearance.toolbarHeight}px` : `${rect.height}px`;
    // 宿主容器双模式保持 pointer-events:none，仅交互子区（.tree-mode-group 与 .tree-panel）接管事件，
    // 确保顶栏左侧宿主标题与右侧原生按钮（新建项目 / 自定义侧边栏分组排序）在双模式下均 100% 透出可点。
    host.style.pointerEvents = 'none';
    const section = host.shadowRoot!.querySelector<HTMLElement>('.sidebar-tree')!;
    section.dataset.mode = this.sidebarViewMode;
    section.dataset.toolbarCompact = clearance.compactTier;
    if (typeof section.style?.setProperty === 'function') {
      section.style.setProperty('--toolbar-height', `${clearance.toolbarHeight}px`);
      section.style.setProperty('--toolbar-pad-left', `${clearance.padLeft}px`);
      section.style.setProperty('--toolbar-pad-right', `${clearance.padRight}px`);
    }
    this.applySidebarWidthTier(rect.width);
    this.hostFooterHasSettings = this.detectHostFooterSettingsButton(container, rect);
    this.applyTreePanelAttributes(section);
  }

  private detectHostFooterSettingsButton(container: HTMLElement | null, anchorRect: { bottom: number }): boolean {
    if (!container || typeof container.querySelectorAll !== 'function') return false;
    const selector = [
      '[data-testid*="settings"]',
      'a[href*="/settings"]',
      'button[aria-label*="Settings" i]',
      'button[aria-label*="Preferences" i]',
      'button[aria-label*="设置"]',
      'button[aria-label*="偏好设置"]',
      'button[aria-label*="設定"]',
      'button[aria-label*="偏好設定"]'
    ].join(', ');
    for (const el of container.querySelectorAll<HTMLElement>(selector)) {
      if (el.closest?.('[id^="agy-prism-"]')) continue;
      const r = el.getBoundingClientRect?.();
      if (!r || r.width <= 0 || r.height <= 0) continue;
      if (r.top >= anchorRect.bottom - 8) return true;
    }
    return false;
  }

  private findHostFooterSettingsButton(): HTMLElement | null {
    const anchor = this.sidebarAnchor ?? queryHostSelector<HTMLElement>(document, 'sidebarContainer', false)?.element ?? null;
    const container = this.resolveSidebarContainer(anchor, true);
    const rect = anchor?.getBoundingClientRect?.();
    if (!container || !rect || typeof container.querySelectorAll !== 'function') return null;
    const selector = [
      '[data-testid*="settings"]',
      'a[href*="/settings"]',
      'button[aria-label*="Settings" i]',
      'button[aria-label*="Preferences" i]',
      'button[aria-label*="设置"]',
      'button[aria-label*="偏好设置"]',
      'button[aria-label*="設定"]',
      'button[aria-label*="偏好設定"]'
    ].join(', ');
    for (const el of container.querySelectorAll<HTMLElement>(selector)) {
      if (el.closest?.('[id^="agy-prism-"]')) continue;
      const r = el.getBoundingClientRect?.();
      if (r && r.width > 0 && r.height > 0 && r.top >= rect.bottom - 8) return el;
    }
    return null;
  }

  /** 定位宿主原生侧栏中的「新建/添加项目」按钮（即使当前被分区树浮层覆盖仍可精准命中）。 */
  private findHostAddProjectButton(): HTMLElement | null {
    const anchor = this.sidebarAnchor?.isConnected
      ? this.sidebarAnchor
      : queryHostSelector<HTMLElement>(document, 'sidebarContainer', false)?.element ?? null;
    const container = this.resolveSidebarContainer(anchor, true);
    const isUsable = (el: HTMLElement): boolean => {
      if (el.closest?.('[id^="agy-prism-"]')) return false;
      if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('hidden')) return false;
      if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
        try {
          const cs = window.getComputedStyle(el);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
        } catch {
          // 忽略受限样式读取异常
        }
      }
      return true;
    };
    const pickFrom = (scope: ParentNode | null, primaryOnly = false): HTMLElement | null => {
      if (!scope || typeof scope.querySelectorAll !== 'function') return null;
      const spec = HOST_SELECTORS.sidebarAddProjectButton;
      const selectors = primaryOnly ? spec.primary : [...spec.primary, ...spec.fallback];
      const candidates: HTMLElement[] = [];
      const seen = new Set<Element>();
      for (const selector of selectors) {
        let list: NodeListOf<HTMLElement> | HTMLElement[] = [];
        try {
          list = scope.querySelectorAll<HTMLElement>(selector);
        } catch {
          continue;
        }
        for (const el of list) {
          if (seen.has(el)) continue;
          seen.add(el);
          if (isUsable(el)) candidates.push(el);
        }
      }
      if (!candidates.length) return null;
      return candidates.find((el) => Boolean(el.closest?.(SIDEBAR_SECTION_HEADER_SELECTOR))) ?? candidates[0];
    };
    return pickFrom(anchor, false)
      ?? (container && container !== anchor ? pickFrom(container, false) : null)
      ?? pickFrom(document, true);
  }

  private hasVisibleNativeSidebarInlineInput(anchor: HTMLElement | null): boolean {
    if (!anchor || typeof anchor.querySelectorAll !== 'function') return false;
    const portalGuard = '[role="dialog"], [aria-modal="true"], dialog[open], [data-base-ui-portal], [data-radix-portal], [data-floating-ui-portal], [id^="agy-prism-"]';
    for (const field of anchor.querySelectorAll<HTMLElement>('input, textarea, [contenteditable="true"]')) {
      if (field.closest?.(portalGuard)) continue;
      if (field.hasAttribute('hidden') || field.getAttribute('type') === 'hidden') continue;
      if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
        try {
          const cs = window.getComputedStyle(field);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) continue;
        } catch {
          // 忽略受限样式读取异常
        }
      }
      return true;
    }
    return false;
  }

  private buildHostProjectsSignature(projectKeys: readonly string[], labels: Record<string, string>): string {
    if (!projectKeys.length) return '';
    return projectKeys.map((k) => `${k}=${labels[k] ?? ''}`).join('\0');
  }

  private collectKnownProjectKeysForAddDiff(): Set<string> {
    const canonical = this.canonicalProject();
    const known = new Set<string>();
    for (const g of this.buildGroups('')) {
      if (g.projectKey) known.add(canonical(g.projectKey));
    }
    const live = extractHostSidebarProjects();
    for (const k of live.projectKeys) {
      const ck = canonical(k);
      if (ck) known.add(ck);
    }
    for (const k of this.data.hostProjects ?? []) {
      const ck = canonical(k);
      if (ck) known.add(ck);
    }
    return known;
  }

  private beginPendingAddProjectWatch(beforeKeys: Set<string>, checkInlineInput: boolean, hadInlineInputBefore: boolean): void {
    this.pendingAddProject = { beforeKeys, expiresAtMs: Date.now() + 120_000 };
    if (this.addProjectInlineCheckTimer !== null) {
      clearTimeout(this.addProjectInlineCheckTimer);
      this.addProjectInlineCheckTimer = null;
    }
    if (!checkInlineInput) return;
    this.addProjectInlineCheckTimer = setTimeout(() => {
      this.addProjectInlineCheckTimer = null;
      if (this.disposed || this.sidebarViewMode !== 'tree') return;
      const anchor = this.sidebarAnchor?.isConnected
        ? this.sidebarAnchor
        : queryHostSelector<HTMLElement>(document, 'sidebarContainer', false)?.element ?? null;
      if (!anchor) return;
      const portalGuard = '[role="dialog"], [aria-modal="true"], dialog[open], [data-base-ui-portal], [data-radix-portal], [data-floating-ui-portal], [id^="agy-prism-"]';
      const activeEl = document.activeElement as HTMLElement | null;
      const activeInlineInAnchor = Boolean(
        activeEl
        && typeof anchor.contains === 'function'
        && anchor.contains(activeEl)
        && !activeEl.closest?.(portalGuard)
        && typeof activeEl.matches === 'function'
        && activeEl.matches('input, textarea, [contenteditable="true"]')
      );
      const appearedInlineInput = !hadInlineInputBefore && this.hasVisibleNativeSidebarInlineInput(anchor);
      if (activeInlineInAnchor || appearedInlineInput) {
        this.setSidebarViewMode('native');
        if (activeInlineInAnchor && activeEl?.isConnected) {
          try { activeEl.focus(); } catch { /* 忽略焦点恢复异常 */ }
        }
        this.notifyLocateMessage(
          cdpT('已切至原生列表以填写新项目，完成后可随时点「分区」切回', 'Switched to Native List to finish adding the project; click Folders anytime to return')
        );
      }
    }, 80);
  }

  private resolvePendingAddProject(candidateKeys: readonly string[], labels: Record<string, string>): boolean {
    if (!this.pendingAddProject) return false;
    if (Date.now() > this.pendingAddProject.expiresAtMs) {
      this.pendingAddProject = null;
      return false;
    }
    const canonical = this.canonicalProject();
    const addedRaw = candidateKeys.find((k) => {
      const ck = canonical(k);
      return Boolean(ck) && !this.pendingAddProject!.beforeKeys.has(ck);
    });
    if (!addedRaw) return false;
    this.pendingAddProject = null;
    const addedKey = canonical(addedRaw);
    const mergedLabels = { ...this.projectLabels(), ...labels };
    const addedLabel = labels[addedRaw] || resolveProjectDisplayName(addedKey, mergedLabels);
    if (this.sidebarViewMode === 'tree') {
      if (this.getProjectScope() !== 'all') {
        this.setProjectScope(addedKey);
      } else {
        this.projectOpen.set(addedKey, true);
        this.lastTreeHtml = '';
        this.renderSidebarTree();
      }
    }
    this.notifyLocateMessage(cdpT(`已添加项目「${addedLabel}」`, `Added project "${addedLabel}"`));
    return true;
  }

  private schedulePendingAddProjectResync(delayMs: number): void {
    if (this.disposed || !this.pendingAddProject) return;
    if (Date.now() > this.pendingAddProject.expiresAtMs) {
      this.pendingAddProject = null;
      return;
    }
    if (this.addProjectFocusResyncTimer !== null) clearTimeout(this.addProjectFocusResyncTimer);
    this.addProjectFocusResyncTimer = setTimeout(() => {
      this.addProjectFocusResyncTimer = null;
      if (!this.disposed) this.syncHostProjectsFromDom();
    }, delayMs);
  }

  private onHostWindowFocus(): void {
    if (this.disposed || !this.pendingAddProject) return;
    if (Date.now() > this.pendingAddProject.expiresAtMs) {
      this.pendingAddProject = null;
      return;
    }
    this.syncHostProjectsFromDom();
    this.schedulePendingAddProjectResync(350);
  }

  private syncHostProjectsFromDom(): void {
    if (this.disposed) return;
    if (this.pendingAddProject && Date.now() > this.pendingAddProject.expiresAtMs) {
      this.pendingAddProject = null;
    }
    const live = extractHostSidebarProjects();
    if (!live.projectKeys.length) return;
    const sig = this.buildHostProjectsSignature(live.projectKeys, live.labels);
    const sigChanged = sig !== this.lastHostProjectsSig;
    if (!sigChanged && !this.pendingAddProject) return;

    const mergedLabels: Record<string, string> = { ...(this.data.projectLabels ?? {}) };
    const aliases = this.data.projectAliases;
    const normalizedAliasPaths = aliases
      ? new Set(Object.keys(aliases).map((k) => normalizeWorkspacePathKey(k)).filter(Boolean))
      : null;
    for (const [key, label] of Object.entries(live.labels)) {
      if (!label || FORBIDDEN_PROJECT_KEYS.has(key)) continue;
      if (aliases && Object.hasOwn(aliases, key)) continue;
      const norm = normalizedAliasPaths ? normalizeWorkspacePathKey(key) : '';
      if (norm && normalizedAliasPaths?.has(norm)) continue;
      mergedLabels[key] = label;
    }

    if (sigChanged) {
      this.lastHostProjectsSig = sig;
      this.data = {
        ...this.data,
        hostProjects: live.projectKeys,
        projectLabels: mergedLabels
      };
      this.lastTreeHtml = '';
      this.renderSidebarTree();
    }

    const resolvedPending = this.resolvePendingAddProject(live.projectKeys, mergedLabels);
    if ((sigChanged || resolvedPending) && this.options.onRequestRefresh) {
      this.run(() => this.options.onRequestRefresh!());
    }
  }

  /** 在插件分区树视图中直接触发宿主「添加项目」流程，并在新项目落地后自动透出并切换。 */
  triggerAddProject(): boolean {
    if (this.disposed) return false;
    this.closeHeaderMenu(false);
    this.closeProjectStatusMenu(false);
    this.closeFolderActionMenu(false);
    this.closeQuickMove(false);
    this.closeIconPicker(false);
    const beforeKeys = this.collectKnownProjectKeysForAddDiff();
    const anchor = this.sidebarAnchor?.isConnected
      ? this.sidebarAnchor
      : queryHostSelector<HTMLElement>(document, 'sidebarContainer', false)?.element ?? null;
    const hadInlineInputBefore = this.hasVisibleNativeSidebarInlineInput(anchor);

    if (this.options.onAddProject) {
      try {
        const res = this.options.onAddProject();
        if (res && typeof (res as Promise<unknown>).then === 'function') {
          this.beginPendingAddProjectWatch(beforeKeys, false, hadInlineInputBefore);
          this.run(async () => {
            const ok = await (res as Promise<boolean | void>);
            if (ok === false && !this.disposed) {
              this.pendingAddProject = null;
            }
          });
          return true;
        }
        if (res !== false) {
          this.beginPendingAddProjectWatch(beforeKeys, false, hadInlineInputBefore);
          return true;
        }
      } catch {
        this.status(cdpT('操作未完成，请重试', 'Action failed. Please try again.'));
        return false;
      }
    }

    const nativeBtn = this.findHostAddProjectButton();
    if (nativeBtn && typeof nativeBtn.click === 'function') {
      nativeBtn.click();
      this.beginPendingAddProjectWatch(beforeKeys, true, hadInlineInputBefore);
      return true;
    }

    if (this.sidebarViewMode !== 'native') {
      this.setSidebarViewMode('native');
    }
    this.notifyLocateMessage(
      cdpT(
        '当前宿主原生侧栏未显示「添加项目」按钮，已切至原生列表，请先切换为「项目」分组后添加',
        'Host Add Project button is not available in the current native view; switched to Native List so you can group by Projects and add one'
      )
    );
    return false;
  }

  private loadSidebarPrefs(): void {
    try {
      const raw = window.localStorage.getItem(SIDEBAR_PREFS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed.layoutMode === 'tree' || parsed.layoutMode === 'list') this.treeLayoutMode = parsed.layoutMode;
      if (parsed.sortMode === 'default' || parsed.sortMode === 'recent' || parsed.sortMode === 'title') this.treeSortMode = parsed.sortMode;
      if (typeof parsed.showTime === 'boolean') this.showTime = parsed.showTime;
      if (typeof parsed.mergeRepeatDates === 'boolean') {
        // 历史版本默认开启合并重复日期，修改其他视图偏好时会把旧默认值 true 写入本地存储；
        // 仅在旧存储显式关闭，或新版本手动切换过该项时沿用存储值。
        if (!parsed.mergeRepeatDates || parsed.mergeRepeatDatesExplicit === true) {
          this.mergeRepeatDates = parsed.mergeRepeatDates;
        }
      }
      if (parsed.mergeRepeatDatesExplicit === true) this.mergeRepeatDatesExplicit = true;
      if (typeof parsed.showEmptyFolders === 'boolean') this.showEmptyFolders = parsed.showEmptyFolders;
      if (parsed.density === '' || parsed.density === 'tight' || parsed.density === 'spacious') this.treeDensity = parsed.density;
    } catch { /* 忽略本地存储读取异常 */ }
  }

  private loadRecentEmojis(): void {
    try {
      const raw = window.localStorage.getItem(SIDEBAR_RECENT_EMOJIS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of parsed) {
        if (typeof item !== 'string') continue;
        const clean = item.trim();
        if (!clean || clean.startsWith('svg:') || seen.has(clean)) continue;
        seen.add(clean);
        out.push(clean);
        if (out.length >= MAX_RECENT_EMOJIS) break;
      }
      this.recentEmojis = out;
    } catch { /* 忽略本地存储读取异常 */ }
  }

  private recordRecentEmoji(emoji: string): void {
    const clean = emoji.trim();
    if (!clean || clean.startsWith('svg:')) return;
    this.recentEmojis = [clean, ...this.recentEmojis.filter((e) => e !== clean)].slice(0, MAX_RECENT_EMOJIS);
    try {
      window.localStorage.setItem(SIDEBAR_RECENT_EMOJIS_STORAGE_KEY, JSON.stringify(this.recentEmojis));
    } catch { /* 忽略本地存储写入异常 */ }
  }

  private saveSidebarPrefs(): void {
    try {
      window.localStorage.setItem(SIDEBAR_PREFS_STORAGE_KEY, JSON.stringify({
        layoutMode: this.treeLayoutMode,
        sortMode: this.treeSortMode,
        showTime: this.showTime,
        mergeRepeatDates: this.mergeRepeatDates,
        mergeRepeatDatesExplicit: this.mergeRepeatDatesExplicit,
        showEmptyFolders: this.showEmptyFolders,
        density: this.treeDensity
      }));
    } catch { /* 忽略本地存储写入异常 */ }
  }

  private loadSidebarFoldState(): void {
    try {
      const raw = window.localStorage.getItem(SIDEBAR_FOLD_STATE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, unknown> | null;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      const forbidden = new Set(['__proto__', 'constructor', 'prototype']);
      if (Array.isArray(parsed.closedFolders)) {
        for (const item of parsed.closedFolders.slice(0, 2000)) {
          if (typeof item === 'string' && item.trim() && !forbidden.has(item.trim())) {
            const id = item.trim();
            this.closedFolders.add(id);
            this.knownFolders.add(id);
          }
        }
      }
      if (Array.isArray(parsed.knownFolders)) {
        for (const item of parsed.knownFolders.slice(0, 4000)) {
          if (typeof item === 'string' && item.trim() && !forbidden.has(item.trim())) {
            this.knownFolders.add(item.trim());
          }
        }
      }
      if (Array.isArray(parsed.ungroupedClosed)) {
        for (const item of parsed.ungroupedClosed.slice(0, 500)) {
          if (typeof item === 'string' && item.trim() && !forbidden.has(item.trim())) {
            this.ungroupedClosed.add(item.trim());
          }
        }
      }
      if (parsed.projectOpen && typeof parsed.projectOpen === 'object' && !Array.isArray(parsed.projectOpen)) {
        for (const [key, value] of Object.entries(parsed.projectOpen as Record<string, unknown>).slice(0, 500)) {
          const cleanKey = key.trim();
          if (cleanKey && !forbidden.has(cleanKey) && typeof value === 'boolean') {
            this.projectOpen.set(cleanKey, value);
          }
        }
      }
    } catch { /* 忽略本地存储读取异常 */ }
  }

  /** 计算剔除临时筛选覆盖后的用户权威折叠基态，确保临时筛选展开绝不污染持久化记录。 */
  private getAuthoritativeFoldState(): {
    closedFolders: Set<string>;
    ungroupedClosed: Set<string>;
    projectOpen: Map<string, boolean>;
  } {
    const base = this.treeFilterOpenState ?? {
      closedFolders: this.closedFolders,
      ungroupedClosed: this.ungroupedClosed,
      projectOpen: this.projectOpen
    };
    const closedFolders = new Set(base.closedFolders);
    const ungroupedClosed = new Set(base.ungroupedClosed);
    const projectOpen = new Map(base.projectOpen);
    if (this.projectStatusOpenStates.size > 0) {
      const canonical = this.canonicalProject();
      const folders = this.taxonomy()?.folders ?? [];
      for (const [projectKey, snap] of this.projectStatusOpenStates) {
        if (snap.projectOpen === undefined) projectOpen.delete(projectKey);
        else projectOpen.set(projectKey, snap.projectOpen);
        if (snap.ungroupedClosed) ungroupedClosed.add(projectKey);
        else ungroupedClosed.delete(projectKey);
        for (const folder of folders) {
          if (canonical(folder.projectKey) !== projectKey) continue;
          if (snap.closedFolders.has(folder.id)) closedFolders.add(folder.id);
          else closedFolders.delete(folder.id);
        }
      }
    }
    return { closedFolders, ungroupedClosed, projectOpen };
  }

  private saveSidebarFoldState(): void {
    try {
      const state = this.getAuthoritativeFoldState();
      const folders = this.data.taxonomy?.folders;
      const canPrune = Boolean(this.dataLoaded && Array.isArray(folders) && folders.length > 0);
      const validIds = canPrune ? new Set(folders!.map((f) => f.id)) : null;
      const closedList = [...state.closedFolders]
        .filter((id) => !validIds || validIds.has(id))
        .slice(0, 2000);
      const knownList = [...this.knownFolders]
        .filter((id) => !validIds || validIds.has(id))
        .slice(0, 4000);
      const projectOpenObj: Record<string, boolean> = {};
      let projCount = 0;
      for (const [k, v] of state.projectOpen) {
        if (projCount >= 500) break;
        projectOpenObj[k] = v;
        projCount += 1;
      }
      window.localStorage.setItem(SIDEBAR_FOLD_STATE_STORAGE_KEY, JSON.stringify({
        version: 1,
        updatedAtMs: Date.now(),
        closedFolders: closedList,
        knownFolders: knownList,
        ungroupedClosed: [...state.ungroupedClosed].slice(0, 500),
        projectOpen: projectOpenObj
      }));
    } catch { /* 忽略本地存储写入异常 */ }
  }

  private isTemporaryFilterFoldContext(projectKey?: string): boolean {
    if (this.treeFilterOpenState !== null) return true;
    if (projectKey) {
      const canonicalKey = this.canonicalProject()(projectKey);
      if (this.projectStatusOpenStates.has(canonicalKey)) return true;
    }
    return false;
  }

  private schedulePersistFoldersCollapsed(updates: Record<string, boolean>, immediate = false): void {
    const entries = Object.entries(updates);
    if (!entries.length) return;
    if (this.data.taxonomy?.folders?.length) {
      const updateMap = new Map(entries);
      let anyDiff = false;
      const nextFolders = this.data.taxonomy.folders.map((item) => {
        const nextCollapsed = updateMap.get(item.id);
        if (nextCollapsed === undefined || Boolean(item.collapsed) === nextCollapsed) return item;
        anyDiff = true;
        return { ...item, collapsed: nextCollapsed };
      });
      if (anyDiff) {
        this.data = { ...this.data, taxonomy: { ...this.data.taxonomy, folders: nextFolders } };
      }
    }
    if (!this.options.onSetFoldersCollapsed) return;
    for (const [id, collapsed] of entries) {
      this.pendingCollapsedSync.set(id, collapsed);
    }
    if (immediate) {
      this.flushPendingCollapsedSync();
      return;
    }
    if (this.collapsedSyncTimer !== null) clearTimeout(this.collapsedSyncTimer);
    this.collapsedSyncTimer = setTimeout(() => {
      this.collapsedSyncTimer = null;
      this.flushPendingCollapsedSync();
    }, 50);
  }

  private flushPendingCollapsedSync(): void {
    if (this.collapsedSyncTimer !== null) {
      clearTimeout(this.collapsedSyncTimer);
      this.collapsedSyncTimer = null;
    }
    if (this.pendingCollapsedSync.size === 0 || !this.options.onSetFoldersCollapsed) {
      this.pendingCollapsedSync.clear();
      return;
    }
    const payload = Object.fromEntries(this.pendingCollapsedSync);
    this.pendingCollapsedSync.clear();
    try {
      void Promise.resolve(this.options.onSetFoldersCollapsed(payload)).catch(() => { /* 后台持久化失败已由本地存储兜底 */ });
    } catch { /* 忽略同步异常 */ }
  }

  private applyTreePanelAttributes(section?: HTMLElement | null): void {
    const target = section ?? this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('.sidebar-tree');
    if (!target) return;
    target.dataset.treeLayout = this.treeLayoutMode;
    target.dataset.density = this.treeDensity;
    target.dataset.showTime = String(this.showTime);
    target.dataset.hostSettings = String(this.hostFooterHasSettings);
  }

  private hideReadout(): void {
    const readout = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('.pt-readout');
    if (readout && !readout.hidden) readout.hidden = true;
  }

  private revealReadout(event: Event): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const panel = root?.querySelector<HTMLElement>('.tree-panel');
    const readout = root?.querySelector<HTMLElement>('.pt-readout');
    if (!root || !panel || !readout) return;
    if (this.headerMenuKind || this.folderActionMenuState || this.projectStatusMenuProjectKey || this.iconPickerState || this.quickMoveState) {
      readout.hidden = true;
      return;
    }
    const target = event.target as Element | null;
    const row = target?.closest?.<HTMLElement>('.tree-session, summary.pt-sub, summary.pt-heading');
    const label = row?.querySelector<HTMLElement>('.title, .folder-name');
    if (!row || !label || typeof label.scrollWidth !== 'number' || typeof label.clientWidth !== 'number' || label.scrollWidth <= label.clientWidth) {
      readout.hidden = true;
      return;
    }
    const r = row.getBoundingClientRect?.();
    const p = panel.getBoundingClientRect?.();
    if (!r || !p || !r.height || !p.height) { readout.hidden = true; return; }
    readout.textContent = label.textContent ?? '';
    readout.hidden = false;
    const h = readout.offsetHeight || 30;
    readout.style.top = `${Math.round(r.bottom + h < p.bottom - 6 ? r.bottom - p.top + 3 : Math.max(4, r.top - p.top - h - 3))}px`;
  }

  private buildGroups(filterQuery = ''): SidebarProjectGroup[] {
    const taxonomy = this.taxonomy();
    return buildSidebarProjectGroups(taxonomy?.folders ?? [], this.data.sessions ?? [], {
      taxonomy,
      activeProject: this.data.activeProject,
      projectLabels: this.projectLabels(),
      projectAliases: this.data.projectAliases,
      hostProjects: this.data.hostProjects,
      filterQuery
    });
  }

  /** 返回当前分区树生效的项目范围（规范项目键或 'all'）。 */
  getProjectScope(): string {
    const allGroups = this.buildGroups('');
    return this.resolveEffectiveProjectScope(allGroups);
  }

  /** 切换当前分区树项目范围（支持 'all' 或任意项目键/别名）。 */
  setProjectScope(scope: string): void {
    if (this.disposed) return;
    const trimmed = scope.trim();
    const next = !trimmed || trimmed === 'all' ? 'all' : this.canonicalProject()(trimmed);
    this.projectScope = next;
    this.projectScopeExplicit = true;
    this.focusedFolder = null;
    this.focusOrigin = null;
    this.closeHeaderMenu(false);
    this.lastTreeHtml = '';
    this.renderSidebarTree();
  }

  private resolveEffectiveProjectScope(allGroups: readonly SidebarProjectGroup[]): string {
    const canonical = this.canonicalProject();
    const keys = new Set(allGroups.map((g) => g.projectKey));
    if (this.projectScopeExplicit && this.projectScope) {
      if (this.projectScope === 'all') return 'all';
      const normalizedScope = canonical(this.projectScope);
      if (keys.has(normalizedScope)) return normalizedScope;
    }
    const activeId = (this.data.activeConversationId ?? '').trim();
    if (activeId) {
      const activeSession = (this.data.sessions ?? []).find((s) => s.conversationId === activeId);
      if (activeSession) {
        const activeSessionProj = canonical(sessionProjectKey(activeSession));
        if (activeSessionProj && keys.has(activeSessionProj)) return activeSessionProj;
      }
    }
    const active = this.data.activeProject ? canonical(this.data.activeProject) : '';
    if (active && keys.has(active)) return active;
    if (allGroups.length === 1) return allGroups[0].projectKey;
    return 'all';
  }

  private effectiveTreeStatusSet(): Set<ProjectQuickStatusKey> {
    const out = new Set<ProjectQuickStatusKey>(this.treeStatusFilters);
    const raw = this.treeStatusFilter.trim();
    if (raw) {
      if (raw === 'pending') { out.add('waiting'); out.add('issue'); }
      else if (raw === 'attention') { for (const k of PROJECT_ATTENTION_KEYS) out.add(k); }
      else if (PROJECT_STATUS_ORDER.includes(raw as ProjectQuickStatusKey)) out.add(raw as ProjectQuickStatusKey);
    }
    return out;
  }

  private hasActiveTreeFilter(): boolean {
    return Boolean(this.treeQuery.trim()) || Boolean(this.treeTimeFilter) || this.effectiveTreeStatusSet().size > 0;
  }

  private toggleFolderFocus(projectKey: string, folderId: string | null): void {
    const canonical = this.canonicalProject();
    const key = canonical(projectKey);
    const same = Boolean(this.focusedFolder && this.focusedFolder.projectKey === key && this.focusedFolder.folderId === folderId);
    this.closeHeaderMenu(false);
    if (same) {
      this.exitFolderFocus();
      return;
    }
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const scrollBox = root?.querySelector<HTMLElement>('.tree-scroll');
    // 若当前处于筛选临时展开态，先还原用户真实折叠态，避免临时清空的 closedFolders 覆盖原折叠偏好。
    if (this.treeFilterOpenState) {
      this.closedFolders = this.treeFilterOpenState.closedFolders;
      this.projectOpen = this.treeFilterOpenState.projectOpen;
      this.ungroupedClosed = this.treeFilterOpenState.ungroupedClosed;
      this.treeFilterOpenState = null;
    }
    if (!this.focusOrigin) {
      this.focusOrigin = {
        projectScope: this.projectScope,
        projectScopeExplicit: this.projectScopeExplicit,
        scrollTop: scrollBox?.scrollTop ?? 0,
        activeId: this.resolveActiveConversationId()
      };
    }
    this.treeQuery = '';
    this.treeStatusFilter = '';
    this.treeStatusFilters.clear();
    this.treeTimeFilter = '';
    this.treeFilterOpen = false;
    if (this.treeLayoutMode !== 'tree') {
      this.treeLayoutMode = 'tree';
      this.saveSidebarPrefs();
    }
    // 聚焦视图渲染层已通过 isFocusedHere/isFocusedUngrouped 展示目标分区，不改写用户的持久折叠状态。
    this.focusedFolder = { projectKey: key, folderId };
    this.lastTreeHtml = '';
    this.renderSidebarTree();
    if (scrollBox) scrollBox.scrollTop = 0;
  }

  private exitFolderFocus(): void {
    const prev = this.focusOrigin;
    const targetFolder = this.focusedFolder;
    this.focusedFolder = null;
    this.focusOrigin = null;
    const currentActiveId = this.resolveActiveConversationId();
    if (prev) {
      this.projectScope = prev.projectScope;
      this.projectScopeExplicit = prev.projectScopeExplicit;
    }
    this.lastTreeHtml = '';
    this.renderSidebarTree();
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const scrollBox = root?.querySelector<HTMLElement>('.tree-scroll');
    if (prev && currentActiveId && currentActiveId !== prev.activeId) {
      root?.querySelector<HTMLElement>('[data-current="true"]')?.scrollIntoView?.({ block: 'nearest' });
    } else if (scrollBox && prev) {
      scrollBox.scrollTop = prev.scrollTop;
    } else if (targetFolder && root) {
      const targetEl = targetFolder.folderId
        ? [...root.querySelectorAll<HTMLElement>('[data-folder-node]')].find((el) => el.dataset.folderNode === targetFolder.folderId)
        : [...root.querySelectorAll<HTMLElement>('[data-ungrouped]')].find((el) => el.dataset.ungrouped === targetFolder.projectKey);
      targetEl?.scrollIntoView?.({ block: 'nearest' });
    }
  }

  private resolveCurrentSessionFocusTarget(
    rawGroups: readonly SidebarProjectGroup[],
    effectiveScope: string
  ): { projectKey: string; folderId: string | null; label: string } | null {
    const activeId = this.resolveActiveConversationId();
    if (!activeId) return null;
    const searchGroups = effectiveScope === 'all'
      ? rawGroups
      : rawGroups.filter((g) => g.projectKey === effectiveScope);
    for (const group of searchGroups) {
      if (group.tree.ungrouped.some((s) => s.conversationId === activeId)) {
        return { projectKey: group.projectKey, folderId: null, label: cdpT('未分组', 'Ungrouped') };
      }
      for (const rootNode of group.tree.roots) {
        const stack = [rootNode];
        while (stack.length) {
          const cur = stack.pop()!;
          if (cur.sessions.some((s) => s.conversationId === activeId)) {
            return { projectKey: group.projectKey, folderId: rootNode.id, label: rootNode.name };
          }
          stack.push(...cur.children);
        }
      }
    }
    return null;
  }

  private resetSidebarView(): void {
    this.treeLayoutMode = 'tree';
    this.treeSortMode = 'default';
    this.showTime = true;
    this.mergeRepeatDates = false;
    this.mergeRepeatDatesExplicit = false;
    this.showEmptyFolders = true;
    this.treeDensity = '';
    this.fifoStableOrder = false;
    this.fifoRankMap.clear();
    this.focusedFolder = null;
    this.focusOrigin = null;
    this.projectScope = null;
    this.projectScopeExplicit = false;
    // 恢复初始视图仅重置布局/排序/筛选，先还原筛选临时覆盖并保留用户手动设置的分区折叠状态。
    const authoritative = this.getAuthoritativeFoldState();
    this.treeQuery = '';
    this.treeStatusFilter = '';
    this.treeStatusFilters.clear();
    this.treeTimeFilter = '';
    this.treeFilterOpen = false;
    this.treeFilterOpenState = null;
    this.projectStatusFilters.clear();
    this.projectStatusOpenStates.clear();
    this.closedFolders = authoritative.closedFolders;
    this.ungroupedClosed = authoritative.ungroupedClosed;
    this.projectOpen = authoritative.projectOpen;
    this.folderVisibleLimits.clear();
    this.collapsedForkParents.clear();
    this.saveSidebarPrefs();
    this.closeHeaderMenu(false);
    this.applyTreePanelAttributes();
    this.lastTreeHtml = '';
    this.renderSidebarTree();
  }

  /** 读取指定项目的已选快速状态筛选列表（按固定规范顺序返回，支持项目别名归一化）。 */
  getProjectStatusFilters(projectKey: string): ProjectQuickStatusKey[] {
    const canonical = this.canonicalProject();
    const selected = this.projectStatusFilters.get(canonical(projectKey));
    return selected?.size ? PROJECT_STATUS_ORDER.filter((key) => selected.has(key)) : [];
  }

  /** 读取指定项目当前快速状态筛选摘要（空返回 ''，单项返回该键，多项返回逗号拼接）。 */
  getProjectStatusFilter(projectKey: string): string {
    return this.getProjectStatusFilters(projectKey).join(',');
  }

  /** 在多选集合中切换单个状态的勾选/取消；首次激活时自动展开该项目，全部清空时还原折叠偏好。 */
  toggleProjectStatusFilter(projectKey: string, statusKey: ProjectQuickStatusKey): void {
    if (this.disposed) return;
    const canonical = this.canonicalProject();
    const key = canonical(projectKey);
    const next = new Set(this.projectStatusFilters.get(key));
    if (next.has(statusKey)) next.delete(statusKey);
    else next.add(statusKey);
    this.setProjectStatusFilter(key, next);
  }

  /** 设置或清除单个项目的快速状态筛选集合（支持单键、多选数组/集合、attention 预设或空值清除）。 */
  setProjectStatusFilter(projectKey: string, filter: ProjectQuickStatusFilter): void {
    if (this.disposed) return;
    const canonical = this.canonicalProject();
    const key = canonical(projectKey);
    const previous = this.projectStatusFilters.get(key);
    const next = normalizeProjectStatusFilterSet(filter);
    const same = (previous?.size ?? 0) === next.size && [...next].every((item) => previous?.has(item));
    if (same) return;
    if (next.size) {
      if (!previous?.size) this.captureProjectOpenState(key);
      this.projectStatusFilters.set(key, next);
      this.expandProjectForStatusFilter(key, canonical);
    } else {
      this.projectStatusFilters.delete(key);
      this.restoreProjectOpenState(key);
    }
    this.lastTreeHtml = '';
    this.renderSidebarTree();
  }

  private captureProjectOpenState(projectKey: string): void {
    if (this.treeFilterOpenState || this.projectStatusOpenStates.has(projectKey)) return;
    const canonical = this.canonicalProject();
    const closedFolders = new Set<string>();
    for (const folder of this.taxonomy()?.folders ?? []) {
      if (canonical(folder.projectKey) === projectKey && this.closedFolders.has(folder.id)) closedFolders.add(folder.id);
    }
    this.projectStatusOpenStates.set(projectKey, {
      projectOpen: this.projectOpen.has(projectKey) ? this.projectOpen.get(projectKey) : undefined,
      closedFolders,
      ungroupedClosed: this.ungroupedClosed.has(projectKey),
    });
  }

  private expandProjectForStatusFilter(projectKey: string, canonical: (key: string) => string): void {
    this.projectOpen.set(projectKey, true);
    this.ungroupedClosed.delete(projectKey);
    for (const folder of this.taxonomy()?.folders ?? []) {
      if (canonical(folder.projectKey) === projectKey) this.closedFolders.delete(folder.id);
    }
  }

  private restoreProjectOpenState(projectKey: string): void {
    const snapshot = this.projectStatusOpenStates.get(projectKey);
    if (!snapshot) return;
    this.projectStatusOpenStates.delete(projectKey);
    const targetProjectOpen = this.treeFilterOpenState?.projectOpen ?? this.projectOpen;
    const targetUngroupedClosed = this.treeFilterOpenState?.ungroupedClosed ?? this.ungroupedClosed;
    const targetClosedFolders = this.treeFilterOpenState?.closedFolders ?? this.closedFolders;
    if (snapshot.projectOpen === undefined) targetProjectOpen.delete(projectKey);
    else targetProjectOpen.set(projectKey, snapshot.projectOpen);
    if (snapshot.ungroupedClosed) targetUngroupedClosed.add(projectKey);
    else targetUngroupedClosed.delete(projectKey);
    const canonical = this.canonicalProject();
    for (const folder of this.taxonomy()?.folders ?? []) {
      if (canonical(folder.projectKey) !== projectKey) continue;
      if (snapshot.closedFolders.has(folder.id)) targetClosedFolders.add(folder.id);
      else targetClosedFolders.delete(folder.id);
    }
  }

  private projectStatusFilterLabel(filter: ProjectQuickStatusKey): string {
    const labels: Record<ProjectQuickStatusKey, string> = {
      unread_done: cdpT('未读', 'Unread'),
      running: cdpT('运行中', 'Running'),
      waiting: cdpT('待处理', 'Waiting'),
      issue: cdpT('异常', 'Issue'),
      idle: cdpT('已读', 'Read'),
    };
    return labels[filter];
  }

  private projectStatusFiltersSummary(selected: ReadonlySet<ProjectQuickStatusKey>): string {
    return PROJECT_STATUS_ORDER.filter((key) => selected.has(key)).map((key) => this.projectStatusFilterLabel(key)).join(' / ');
  }

  private isAttentionPresetActive(selected: ReadonlySet<ProjectQuickStatusKey>): boolean {
    return selected.size === PROJECT_ATTENTION_KEYS.length && PROJECT_ATTENTION_KEYS.every((key) => selected.has(key));
  }

  private projectStatusFiltersHtml(group: SidebarProjectGroup, counts: ProjectStatusCounts, selected: ReadonlySet<ProjectQuickStatusKey>): string {
    const key = escapeHtml(group.projectKey);
    const unreadLabel = cdpT('未读', 'Unread');
    const runningLabel = cdpT('运行中', 'Running');
    const unreadActive = selected.has('unread_done');
    const runningActive = selected.has('running');
    const checkBadge = `<span class="psf-check-badge" aria-hidden="true">${spaceIcon('check', 8)}</span>`;
    const unreadTip = unreadActive
      ? cdpT(`已勾选：未读（${counts.unread_done}）· 点击取消（支持多选叠加）`, `Selected: Unread (${counts.unread_done}) · Click to uncheck (multi-select)`)
      : cdpT(`勾选筛选：未读（${counts.unread_done}）· 支持与运行中及其他状态多选`, `Check to filter Unread (${counts.unread_done}) · Multi-select supported`);
    const runningTip = runningActive
      ? cdpT(`已勾选：运行中（${counts.running}）· 点击取消（支持多选叠加）`, `Selected: Running (${counts.running}) · Click to uncheck (multi-select)`)
      : cdpT(`勾选筛选：运行中（${counts.running}）· 支持与未读及其他状态多选`, `Check to filter Running (${counts.running}) · Multi-select supported`);
    const selectedOthers = PROJECT_OTHER_KEYS.filter((item) => selected.has(item));
    const isOtherActive = selectedOthers.length > 0;
    const singleOther = selectedOthers.length === 1 ? selectedOthers[0] : null;
    const otherUrgentCount = counts.waiting + counts.issue;
    const alertKind = !isOtherActive && counts.issue > 0 ? 'error' : !isOtherActive && counts.waiting > 0 ? 'waiting' : '';
    const isMenuOpen = this.projectStatusMenuProjectKey === group.projectKey;
    const activeOtherState = singleOther === 'waiting' ? 'waiting_input' : singleOther === 'issue' ? 'error' : singleOther === 'idle' ? 'idle' : '';
    const activeOtherCount = singleOther === 'waiting' ? counts.waiting
      : singleOther === 'issue' ? counts.issue
      : singleOther === 'idle' ? counts.idle : 0;
    const moreInner = isOtherActive
      ? singleOther
        ? `${checkBadge}<span class="psf-label">${escapeHtml(this.projectStatusFilterLabel(singleOther))}</span>${activeOtherCount > 0 ? `<span class="psf-num">${formatCompactCount(activeOtherCount)}</span>` : ''}${spaceIcon('arrowDown', 10, 'psf-caret')}`
        : `${checkBadge}<span class="psf-label">+${selectedOthers.length}</span>${spaceIcon('arrowDown', 10, 'psf-caret')}`
      : alertKind
        ? `<span class="psf-dot" data-state="${alertKind === 'error' ? 'error' : 'waiting_input'}"></span><span class="psf-num">${formatCompactCount(otherUrgentCount)}</span>${spaceIcon('arrowDown', 10, 'psf-caret')}`
        : spaceIcon('arrowDown', 10, 'psf-caret');
    const selectedOtherNames = selectedOthers.map((item) => this.projectStatusFilterLabel(item)).join('、');
    const moreTip = isOtherActive
      ? cdpT(`已多选其他状态：${selectedOtherNames} · 点击继续勾选或取消`, `Selected other states: ${selectedOtherNames} · Click to adjust`)
      : otherUrgentCount > 0
        ? cdpT(`更多状态多选（待处理 ${counts.waiting} · 异常/停滞 ${counts.issue} · 已读 ${counts.idle}）`, `More states (multi-select · Waiting ${counts.waiting} · Issue ${counts.issue} · Read ${counts.idle})`)
        : cdpT(`更多状态多选（需关注 ${counts.attention} · 已读 ${counts.idle}）`, `More status filters (multi-select · Attention ${counts.attention} · Read ${counts.idle})`);
    const showQuickClear = selected.size >= 2 || isOtherActive;
    const clearTip = escapeHtml(cdpT(`清空已选状态（${this.projectStatusFiltersSummary(selected)}）`, `Clear selected filters (${this.projectStatusFiltersSummary(selected)})`));
    return `<span class="project-status-filters" role="group" data-has-active="${selected.size > 0}" data-selected-count="${selected.size}" data-menu-open="${isMenuOpen}" aria-label="${escapeHtml(cdpT(`${group.label} 多选状态快筛`, `${group.label} multi-select status filters`))}">`
      + `<button type="button" class="psf-chip" data-project-status-btn="unread_done" data-project="${key}" data-state="unread_done" data-has-count="${counts.unread_done > 0}" aria-pressed="${unreadActive}" aria-label="${escapeHtml(unreadTip)}" title="${escapeHtml(unreadTip)}">${unreadActive ? checkBadge : '<span class="psf-dot" data-state="unread_done"></span>'}<span class="psf-label">${escapeHtml(unreadLabel)}</span>${counts.unread_done > 0 ? `<span class="psf-num">${formatCompactCount(counts.unread_done)}</span>` : ''}</button>`
      + `<button type="button" class="psf-chip" data-project-status-btn="running" data-project="${key}" data-state="running" data-has-count="${counts.running > 0}" aria-pressed="${runningActive}" aria-label="${escapeHtml(runningTip)}" title="${escapeHtml(runningTip)}">${runningActive ? checkBadge : `<span class="psf-dot" data-state="running" data-pulse="${counts.running > 0}"></span>`}<span class="psf-label">${escapeHtml(runningLabel)}</span>${counts.running > 0 ? `<span class="psf-num">${formatCompactCount(counts.running)}</span>` : ''}</button>`
      + `<button type="button" class="psf-chip psf-more-btn" data-project-status-more="${key}" data-project="${key}"${activeOtherState ? ` data-state="${activeOtherState}"` : ''}${selectedOthers.length >= 2 ? ' data-other-multi="true"' : ''} data-other-active="${isOtherActive}" data-alert-kind="${alertKind}" aria-haspopup="menu" aria-expanded="${isMenuOpen}" aria-pressed="${isOtherActive}" aria-label="${escapeHtml(moreTip)}" title="${escapeHtml(moreTip)}">${moreInner}</button>`
      + (showQuickClear ? `<button type="button" class="psf-chip psf-clear-btn" data-project-status-clear="${key}" aria-label="${clearTip}" title="${clearTip}">${spaceIcon('close', 9)}</button>` : '')
      + `</span>`;
  }

  private renderProjectStatusMenu(groups: readonly SidebarProjectGroup[], countsByProject: Map<string, ProjectStatusCounts>): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const section = root?.querySelector<HTMLElement>('.sidebar-tree');
    if (!root || !section) return;
    const openKey = this.projectStatusMenuProjectKey;
    if (!openKey || this.sidebarViewMode !== 'tree') {
      root.querySelector('.project-status-menu')?.remove();
      this.projectStatusMenuProjectKey = null;
      this.projectStatusMenuAnchorRect = null;
      this.lastProjectStatusMenuHtml = '';
      return;
    }
    const group = groups.find((item) => item.projectKey === openKey);
    const counts = countsByProject.get(openKey);
    if (!group || !counts) { this.closeProjectStatusMenu(false); return; }
    const selected = this.projectStatusFilters.get(openKey) ?? new Set<ProjectQuickStatusKey>();
    const attentionActive = this.isAttentionPresetActive(selected);
    const key = escapeHtml(openKey);
    const checkSvg = spaceIcon('check', 9);
    const item = (value: ProjectQuickStatusKey, label: string, count: number, dotHtml: string, stateAttr: string) => {
      const checked = selected.has(value);
      const countTip = count > 999 ? ` title="${escapeHtml(cdpT(`共 ${count} 条`, `${count} total`))}"` : '';
      return `<button type="button" class="psf-menu-item" role="menuitemcheckbox" aria-checked="${checked}" data-project-status-toggle="${value}" data-project="${key}" data-state="${stateAttr}" data-empty="${count === 0}"><span class="psf-menu-box" aria-hidden="true">${checked ? checkSvg : ''}</span>${dotHtml}<span class="psf-menu-label">${escapeHtml(label)}</span><span class="psf-menu-count"${countTip}>${formatCompactCount(count)}</span></button>`;
    };
    const headerRight = selected.size > 0
      ? `<button type="button" class="psf-menu-clear-link" data-project-status-clear="${key}">${escapeHtml(cdpT('清空筛选', 'Clear all'))}</button>`
      : `<span${counts.total > 999 ? ` title="${escapeHtml(cdpT(`共 ${counts.total} 条`, `${counts.total} total`))}"` : ''}>${escapeHtml(cdpT(`全部 ${formatCompactCount(counts.total)}`, `All ${formatCompactCount(counts.total)}`))}</span>`;
    const attentionTip = counts.attention > 999 ? ` title="${escapeHtml(cdpT(`共 ${counts.attention} 条`, `${counts.attention} total`))}"` : '';
    const menuHtml = `<div class="psf-menu-header" role="presentation"><span>${escapeHtml(cdpT('多选状态（可叠加）', 'Multi-select states'))}</span>${headerRight}</div>`
      + `<button type="button" class="psf-menu-item" role="menuitemcheckbox" aria-checked="${attentionActive}" data-project-status-preset="attention" data-project="${key}" data-empty="${counts.attention === 0}"><span class="psf-menu-box" aria-hidden="true">${attentionActive ? checkSvg : ''}</span><span class="psf-dot psf-dot-attention"></span><span class="psf-menu-label">${escapeHtml(cdpT('仅看需关注（非已读）', 'Needs Attention (All Active)'))}</span><span class="psf-menu-count"${attentionTip}>${formatCompactCount(counts.attention)}</span></button>`
      + '<div class="psf-menu-sep" role="separator"></div>'
      + item('waiting', cdpT('待输入 / 待批准', 'Waiting Input / Approval'), counts.waiting, '<span class="psf-dot" data-state="waiting_input"></span>', 'waiting_input')
      + item('issue', cdpT('异常 / 停滞', 'Error / Stalled'), counts.issue, '<span class="psf-dot" data-state="error"></span>', 'error')
      + item('idle', cdpT('已读', 'Read'), counts.idle, '<span class="psf-dot" data-state="idle" data-hollow="true"></span>', 'idle');
    const activeEl = root.activeElement as HTMLElement | null;
    const focusedToggle = activeEl?.dataset.projectStatusToggle ?? '';
    const focusedPreset = activeEl?.dataset.projectStatusPreset ?? '';
    let menu = root.querySelector<HTMLElement>('.project-status-menu');
    if (!menu) {
      menu = document.createElement('div');
      menu.className = 'project-status-menu';
      menu.setAttribute('role', 'menu');
      section.appendChild(menu);
      this.lastProjectStatusMenuHtml = '';
    }
    menu.dataset.project = openKey;
    menu.setAttribute('aria-label', cdpT(`${group.label} 多选状态筛选`, `${group.label} multi-select status filter`));
    if (menuHtml !== this.lastProjectStatusMenuHtml) {
      menu.innerHTML = menuHtml;
      this.lastProjectStatusMenuHtml = menuHtml;
      if (focusedToggle) menu.querySelector<HTMLElement>(`[data-project-status-toggle="${focusedToggle}"]`)?.focus();
      else if (focusedPreset) menu.querySelector<HTMLElement>(`[data-project-status-preset="${focusedPreset}"]`)?.focus();
    }
    const liveTrigger = [...root.querySelectorAll<HTMLElement>('[data-project-status-more]')].find((el) => el.dataset.projectStatusMore === openKey);
    const rect = liveTrigger?.getBoundingClientRect?.() ?? this.projectStatusMenuAnchorRect;
    if (rect) {
      this.projectStatusMenuAnchorRect = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      const menuW = 204;
      const menuH = 166;
      const vw = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) && window.innerWidth > 0 ? window.innerWidth : 1200;
      const vh = typeof window !== 'undefined' && Number.isFinite(window.innerHeight) && window.innerHeight > 0 ? window.innerHeight : 800;
      const left = Math.max(8, Math.min(rect.right - menuW, vw - menuW - 8));
      const openAbove = rect.bottom + 4 + menuH > vh - 8 && rect.top - 4 - menuH >= 8;
      const top = openAbove ? Math.max(8, rect.top - menuH - 4) : Math.max(8, Math.min(vh - menuH - 8, rect.bottom + 4));
      menu.style.left = `${Math.round(left)}px`;
      menu.style.top = `${Math.round(top)}px`;
    }
  }

  private toggleProjectStatusMenu(projectKey: string, trigger: HTMLElement): void {
    const canonical = this.canonicalProject();
    const key = canonical(projectKey);
    if (this.projectStatusMenuProjectKey === key) {
      this.closeProjectStatusMenu(false);
      return;
    }
    const rect = trigger.getBoundingClientRect?.();
    this.projectStatusMenuProjectKey = key;
    this.projectStatusMenuAnchorRect = rect ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } : null;
    this.lastTreeHtml = '';
    this.lastProjectStatusMenuHtml = '';
    this.renderSidebarTree();
  }

  private closeProjectStatusMenu(restoreFocus = false): void {
    const openKey = this.projectStatusMenuProjectKey;
    if (!openKey) return;
    this.projectStatusMenuProjectKey = null;
    this.projectStatusMenuAnchorRect = null;
    this.lastProjectStatusMenuHtml = '';
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    root?.querySelector('.project-status-menu')?.remove();
    const trigger = [...(root?.querySelectorAll<HTMLElement>('[data-project-status-more]') ?? [])]
      .find((el) => el.dataset.projectStatusMore === openKey);
    trigger?.setAttribute('aria-expanded', 'false');
    trigger?.closest<HTMLElement>('.project-status-filters')?.setAttribute('data-menu-open', 'false');
    if (restoreFocus) trigger?.focus();
  }

  private resolveProjectStyle(projectKey: string): { icon: string; rawColor: string; color: string } {
    const canonical = this.canonicalProject();
    const target = canonical(projectKey);
    const styles = this.taxonomy()?.projectStyles;
    let override = styles?.[target] ?? styles?.[projectKey];
    if (!override && styles) {
      for (const [key, val] of Object.entries(styles)) {
        if (canonical(key) === target) { override = val; break; }
      }
    }
    const icon = override?.icon?.trim() ?? '';
    const rawColor = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(override?.color ?? '') ? override!.color! : '';
    return { icon, rawColor, color: rawColor || resolveDefaultProjectColor(target || projectKey) };
  }

  private projectIconHtml(group: SidebarProjectGroup, style: { icon: string; color: string }): string {
    const key = escapeHtml(group.projectKey);
    const tip = escapeHtml(cdpT(`点击更改「${group.label}」图标或颜色`, `Click to change icon or color for ${group.label}`));
    const inner = style.icon
      ? `<span class="project-emoji-icon" aria-hidden="true">${escapeHtml(style.icon)}</span>`
      : spaceIcon('projCube', 15, 'project-cube-ico');
    return `<span class="node-icon-trigger project-icon-trigger" role="button" tabindex="-1" data-icon-picker-kind="project" data-project="${key}" aria-label="${tip}" title="${tip}"${style.icon ? '' : ` style="color:${style.color}"`}>${inner}</span>`;
  }

  private renderSidebarTree(): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot; if (!root || this.composing) return;
    this.applyTreePanelAttributes();
    for (const button of root.querySelectorAll<HTMLElement>('[data-view-mode]')) {
      const active = button.dataset.viewMode === this.sidebarViewMode;
      button.setAttribute('aria-selected', String(active));
    }
    for (const button of root.querySelectorAll<HTMLElement>('[data-layout-mode]')) {
      const active = button.dataset.layoutMode === this.treeLayoutMode;
      button.setAttribute('aria-selected', String(active));
      button.setAttribute('aria-pressed', String(active));
    }
    this.paintTreeSelection();
    const input = root.querySelector<HTMLInputElement>('[data-tree-search]');
    if (input && input.value !== this.treeQuery) input.value = this.treeQuery;
    this.paintTreeFilter();
    // 分类回执不能销毁正在输入或等待提交的内联表单；提交完成再用最新快照刷新。
    if (root.querySelector('.tree-editor')) return;
    if (this.drag || this.treePointerActive || this.treePointerReleaseTimer !== null) { this.treeRenderPending = true; return; }
    this.treeRenderPending = false;
    const body = root.querySelector<HTMLElement>('.tree-scroll')!;
    const prevScrollTop = body.scrollTop;
    const filterRestoredScroll = this.syncTreeFilterOpenState(prevScrollTop);
    const rawGroups = this.buildGroups('');
    const effectiveScope = this.resolveEffectiveProjectScope(rawGroups);
    const isSingleProject = effectiveScope !== 'all';
    const scopedRawGroups = isSingleProject
      ? rawGroups.filter((g) => g.projectKey === effectiveScope)
      : rawGroups;
    const scopeCounts = this.aggregateStatusCounts(scopedRawGroups);
    const queryFilterText = this.treeQueryFilterOnly();
    const activeStatusSet = this.effectiveTreeStatusSet();
    const hasGlobalFilter = Boolean(queryFilterText) || activeStatusSet.size > 0;
    const parsedQuery = parseQuickSwitcherQuery(this.treeQuery);
    const keywords = parsedQuery.keywords;

    // 校验当前聚焦目标是否仍然存在
    if (this.focusedFolder) {
      const focusGroup = rawGroups.find((g) => g.projectKey === this.focusedFolder!.projectKey);
      const focusExists = Boolean(
        focusGroup && (
          this.focusedFolder.folderId === null
            || focusGroup.tree.roots.some((r) => r.id === this.focusedFolder!.folderId)
        )
      );
      if (!focusExists) { this.focusedFolder = null; this.focusOrigin = null; }
    }

    const baseGroups = queryFilterText ? this.buildGroups(queryFilterText) : rawGroups;
    const scopedGroups = this.focusedFolder
      ? baseGroups.filter((g) => g.projectKey === this.focusedFolder!.projectKey)
      : (isSingleProject ? baseGroups.filter((g) => g.projectKey === effectiveScope) : baseGroups);

    const countsByProject = new Map<string, ProjectStatusCounts>();
    let matchedTotalSessions = 0;
    const groupChunks: string[] = [];
    const useFlatList = this.treeLayoutMode === 'list' && !this.focusedFolder;
    const flatSessions: RankedSwitcherSession[] = [];
    const flatSeenIds = new Set<string>();
    let flatProjEmptyFallback: { projectKey: string; summary: string } | null = null;

    for (const group of scopedGroups) {
      const rawGroup = rawGroups.find((g) => g.projectKey === group.projectKey) ?? group;
      const counts = countProjectSessionsByStatus(group.tree);
      countsByProject.set(group.projectKey, counts);
      const projSelected = this.projectStatusFilters.get(group.projectKey) ?? new Set<ProjectQuickStatusKey>();
      const effectiveProjectFilter = new Set<ProjectQuickStatusKey>([...activeStatusSet, ...projSelected]);
      const hasProjFilter = projSelected.size > 0;
      const hasAnyStatusFilter = effectiveProjectFilter.size > 0;
      let displayTree = hasAnyStatusFilter ? filterProjectTreeByStatus(group.tree, effectiveProjectFilter) : group.tree;

      if (useFlatList) {
        if (activeStatusSet.size > 0 && !hasProjFilter && displayTree.totalSessionCount === 0) continue;
        if (isSingleProject && hasProjFilter && displayTree.totalSessionCount === 0) {
          flatProjEmptyFallback = { projectKey: group.projectKey, summary: this.projectStatusFiltersSummary(projSelected) };
        }
        for (const session of this.collectTreeSessions(displayTree)) {
          if (flatSeenIds.has(session.conversationId)) continue;
          flatSeenIds.add(session.conversationId);
          flatSessions.push(session);
        }
        continue;
      }

      if (this.focusedFolder && this.focusedFolder.projectKey === group.projectKey) {
        if (this.focusedFolder.folderId === null) {
          displayTree = { ...displayTree, roots: [], totalSessionCount: displayTree.ungrouped.length };
        } else {
          const focusRoot = displayTree.roots.find((r) => r.id === this.focusedFolder!.folderId);
          displayTree = {
            ...displayTree,
            roots: focusRoot ? [focusRoot] : [],
            ungrouped: [],
            totalSessionCount: focusRoot ? focusRoot.totalSessionCount : 0
          };
        }
      }

      if (activeStatusSet.size > 0 && !hasProjFilter && displayTree.totalSessionCount === 0) continue;
      matchedTotalSessions += displayTree.totalSessionCount;
      const filteredGroup: SidebarProjectGroup = { ...group, tree: displayTree, totalSessionCount: displayTree.totalSessionCount };

      if (isSingleProject || this.focusedFolder) {
        const html = hasProjFilter && displayTree.totalSessionCount === 0
          ? `<div class="project-filter-empty"><span>${escapeHtml(cdpT(`暂无「${this.projectStatusFiltersSummary(projSelected)}」会话`, `No "${this.projectStatusFiltersSummary(projSelected)}" chats`))}</span><button type="button" data-project-status-clear="${escapeHtml(group.projectKey)}">${escapeHtml(cdpT('显示全部', 'Show all'))}</button></div>`
          : this.sidebarFolderHtml(filteredGroup, hasAnyStatusFilter || Boolean(queryFilterText), keywords, rawGroup);
        if (html) groupChunks.push(html);
        if (
          isSingleProject
          && !this.focusedFolder
          && !hasAnyStatusFilter
          && !queryFilterText
          && displayTree.roots.length === 0
          && displayTree.ungrouped.length === 0
          && (this.options.onNewSession || this.options.onCreateFolder)
        ) {
          const scopeKeyAttr = escapeHtml(group.projectKey);
          const actionButtons = [
            this.options.onNewSession
              ? `<button type="button" data-tree-action="new-session" data-project="${scopeKeyAttr}">${escapeHtml(cdpT('新建会话', 'New Chat'))}</button>`
              : '',
            this.options.onCreateFolder
              ? `<button type="button" data-tree-action="create" data-new-parent="" data-project="${scopeKeyAttr}">${escapeHtml(cdpT('新建分区', 'New Folder'))}</button>`
              : ''
          ].filter(Boolean).join('');
          groupChunks.push(
            `<div class="pt-empty pt-empty-project"><span>${escapeHtml(cdpT('当前项目暂无会话或分区', 'No chats or folders in this project yet'))}</span><div class="pt-empty-actions">${actionButtons}</div></div>`
          );
        }
      } else {
        const key = escapeHtml(group.projectKey);
        const filterAttr = PROJECT_STATUS_ORDER.filter((item) => projSelected.has(item)).join(',');
        const open = this.projectOpen.get(group.projectKey) ?? (!!this.treeFilterOpenState || hasAnyStatusFilter || group.isActive);
        const newChatAria = escapeHtml(cdpT(`在 ${group.label} 新建会话`, `New chat in ${group.label}`));
        const newFolderAria = escapeHtml(cdpT(`在 ${group.label} 下新建分区`, `New folder in ${group.label}`));
        const statusFilters = this.projectStatusFiltersHtml(group, counts, projSelected);
        const filterSummary = hasProjFilter ? this.projectStatusFiltersSummary(projSelected) : '';
        const bodyHtml = hasProjFilter && displayTree.totalSessionCount === 0
          ? `<div class="project-filter-empty"><span>${escapeHtml(cdpT(`暂无「${filterSummary}」会话`, `No "${filterSummary}" chats`))}</span><button type="button" data-project-status-clear="${key}">${escapeHtml(cdpT('显示全部', 'Show all'))}</button></div>`
          : this.sidebarFolderHtml(filteredGroup, hasAnyStatusFilter || Boolean(queryFilterText), keywords, rawGroup);
        const countTip = hasProjFilter
          ? ` title="${escapeHtml(cdpT(`已筛选（${filterSummary}）：${displayTree.totalSessionCount} / 共 ${counts.total} 条`, `Filtered (${filterSummary}): ${displayTree.totalSessionCount} / ${counts.total}`))}"`
          : displayTree.totalSessionCount > 999
            ? ` title="${escapeHtml(cdpT(`共 ${displayTree.totalSessionCount} 条会话`, `${displayTree.totalSessionCount} chats`))}"`
            : '';
        const projStyle = this.resolveProjectStyle(group.projectKey);
        groupChunks.push(
          `<details class="project-group" data-project-group="${key}" data-project-status-filter="${filterAttr}" data-rendered-open="${open}" ${open ? 'open' : ''}>`
            + `<summary tabindex="0" data-has-actions="true" data-drop-kind="project-root" data-project="${key}">${this.projectIconHtml(group, projStyle)}<span class="project-name" title="${escapeHtml(group.label)}">${escapeHtml(group.label)}</span><span class="count"${countTip}>${formatCompactCount(displayTree.totalSessionCount)}</span>${statusFilters}<span class="tree-actions"><button type="button" data-tree-action="new-session" data-project="${key}" aria-label="${newChatAria}" title="${escapeHtml(cdpT('新建会话', 'New chat'))}" ${this.options.onNewSession ? '' : 'disabled'}>${spaceIcon('chatPlus', 13)}</button><button type="button" data-tree-action="create" data-new-parent="" data-project="${key}" aria-label="${newFolderAria}" title="${escapeHtml(cdpT('新建分区', 'New folder'))}" ${this.options.onCreateFolder ? '' : 'disabled'}>${spaceIcon('plus', 13)}</button></span>${ptIcon('ptDown', 14, 'tree-chevron')}</summary>${bodyHtml}</details>`
        );
      }
    }

    if (useFlatList) {
      matchedTotalSessions = flatSessions.length;
      if (flatSessions.length > 0) {
        groupChunks.push(this.renderFlatListHtml(flatSessions, keywords));
      } else if (flatProjEmptyFallback && !hasGlobalFilter) {
        groupChunks.push(
          `<div class="project-filter-empty"><span>${escapeHtml(cdpT(`暂无「${flatProjEmptyFallback.summary}」会话`, `No "${flatProjEmptyFallback.summary}" chats`))}</span><button type="button" data-project-status-clear="${escapeHtml(flatProjEmptyFallback.projectKey)}">${escapeHtml(cdpT('显示全部', 'Show all'))}</button></div>`
        );
      }
    }

    const showResultSummary = Boolean(this.treeQuery.trim()) && groupChunks.length > 0;
    const summaryBar = showResultSummary
      ? `<div class="pt-resultline"><span>${escapeHtml(cdpT(`匹配 ${matchedTotalSessions} 条会话`, `${matchedTotalSessions} matching chats`))}</span><button type="button" data-tree-action="clear-filter">${escapeHtml(cdpT('清除筛选', 'Clear filter'))}</button></div>`
      : '';
    const emptyHtml = !this.dataLoaded && !hasGlobalFilter
      ? `<p class="empty">${escapeHtml(cdpT('正在加载分区…', 'Loading folders...'))}</p>`
      : hasGlobalFilter
        ? `<div class="pt-empty">${ptIcon(this.treeQuery.trim() ? 'ptSearch' : 'ptFilter', 24)}<span>${escapeHtml(this.treeQuery.trim() ? cdpT('没有匹配的会话', 'No matching chats') : cdpT('没有符合条件的会话', 'No matching chats'))}</span><button type="button" data-tree-action="clear-filter">${escapeHtml(cdpT('清除筛选', 'Clear filter'))}</button></div>`
        : isSingleProject && useFlatList
          ? `<div class="pt-empty">${ptIcon('ptFolder', 24)}<span>${escapeHtml(cdpT('当前项目暂无会话', 'No chats in this project yet'))}</span>${this.options.onNewSession ? `<button type="button" data-tree-action="new-session" data-project="${escapeHtml(effectiveScope)}">${escapeHtml(cdpT('新建会话', 'New Chat'))}</button>` : ''}</div>`
          : `<div class="pt-empty">${ptIcon('ptFolderPlus', 24)}<span>${escapeHtml(cdpT('没有匹配的项目或会话', 'No matching projects or chats'))}</span><button type="button" data-tree-action="add-project">${escapeHtml(cdpT('添加项目', 'Add Project'))}</button></div>`;

    const nextHtml = groupChunks.length ? `${summaryBar}${groupChunks.join('')}` : emptyHtml;
    body.dataset.activeScopeProject = isSingleProject ? effectiveScope : '';
    if (nextHtml !== this.lastTreeHtml) {
      body.innerHTML = nextHtml;
      this.lastTreeHtml = nextHtml;
      body.scrollTop = filterRestoredScroll !== null ? filterRestoredScroll : prevScrollTop;
    }
    this.hideReadout();
    this.renderTreeHeader(rawGroups, effectiveScope, scopeCounts);
    this.renderHeaderMenu(rawGroups, effectiveScope, scopeCounts);
    this.renderProjectStatusMenu(scopedGroups, countsByProject);
    this.renderFolderActionMenu();
    this.renderQuickMovePopover();
    this.renderIconPicker(false);
  }

  private aggregateStatusCounts(groups: readonly SidebarProjectGroup[]): ProjectStatusCounts {
    const total: ProjectStatusCounts = {
      total: 0, unread_done: 0, running: 0, waiting: 0, waiting_input: 0, waiting_approval: 0,
      issue: 0, error: 0, stalled: 0, idle: 0, attention: 0
    };
    for (const g of groups) {
      const c = countProjectSessionsByStatus(g.tree);
      total.total += c.total;
      total.unread_done += c.unread_done;
      total.running += c.running;
      total.waiting += c.waiting;
      total.waiting_input += c.waiting_input;
      total.waiting_approval += c.waiting_approval;
      total.issue += c.issue;
      total.error += c.error;
      total.stalled += c.stalled;
      total.idle += c.idle;
      total.attention += c.attention;
    }
    return total;
  }

  private renderTreeHeader(
    rawGroups: readonly SidebarProjectGroup[],
    effectiveScope: string,
    scopeCounts: ProjectStatusCounts
  ): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    if (!root) return;
    const isSingle = effectiveScope !== 'all';
    const currentGroup = isSingle ? rawGroups.find((g) => g.projectKey === effectiveScope) : undefined;
    const projName = isSingle
      ? (currentGroup?.label || resolveProjectDisplayName(effectiveScope, this.projectLabels()))
      : cdpT('全部项目', 'All Projects');
    const projCount = isSingle ? (currentGroup?.totalSessionCount ?? scopeCounts.total) : rawGroups.reduce((s, g) => s + g.totalSessionCount, 0);
    const projStyle = isSingle ? this.resolveProjectStyle(effectiveScope) : null;
    const projectBtn = root.querySelector<HTMLElement>('.pt-project');
    if (projectBtn) {
      if (isSingle) {
        projectBtn.dataset.dropKind = 'project-root';
        projectBtn.dataset.project = effectiveScope;
      } else {
        projectBtn.removeAttribute('data-drop-kind');
        projectBtn.removeAttribute('data-project');
      }
    }
    const brandWrap = root.querySelector<HTMLElement>('.pt-brand-wrap');
    const nameEl = root.querySelector<HTMLElement>('.pt-project-name');
    const countEl = root.querySelector('.pt-project')?.querySelector<HTMLElement>('.pt-count') ?? null;
    if (nameEl && nameEl.textContent !== projName) nameEl.textContent = projName;
    const formattedProjCount = formatCompactCount(projCount);
    if (countEl) {
      if (countEl.textContent !== formattedProjCount) countEl.textContent = formattedProjCount;
      if (projCount > 999) countEl.title = cdpT(`共 ${projCount} 条会话`, `${projCount} chats`);
      else countEl.removeAttribute('title');
    }
    const brandSig = projStyle?.icon ? `e:${projStyle.icon}` : 'brand';
    if (brandWrap && brandWrap.dataset.sig !== brandSig) {
      brandWrap.dataset.sig = brandSig;
      brandWrap.innerHTML = projStyle?.icon
        ? `<span class="pt-brand-emoji" aria-hidden="true">${escapeHtml(projStyle.icon)}</span>`
        : projectBrandSvg(19, 19);
    }

    const activeSet = this.effectiveTreeStatusSet();
    const runningOnly = activeSet.size === 1 && activeSet.has('running') && !this.treeTimeFilter;
    const runningBtn = root.querySelector<HTMLElement>('[data-tree-action="toggle-running"]');
    if (runningBtn) {
      runningBtn.setAttribute('aria-pressed', String(runningOnly));
      const numEl = runningBtn.querySelector<HTMLElement>('.n');
      const formattedRunning = formatCompactCount(scopeCounts.running);
      if (numEl && numEl.textContent !== formattedRunning) numEl.textContent = formattedRunning;
    }

    const filterActive = (activeSet.size > 0 && !runningOnly) || Boolean(this.treeTimeFilter);
    const filterBtn = root.querySelector<HTMLElement>('[data-tree-action="toggle-status-menu"]');
    if (filterBtn) {
      filterBtn.setAttribute('aria-pressed', String(filterActive));
      filterBtn.setAttribute('aria-expanded', String(this.headerMenuKind === 'status'));
    }

    const foldBtn = root.querySelector<HTMLButtonElement>('[data-pt-fold="true"]');
    if (foldBtn) this.syncFoldButtonState(root, foldBtn);

    const unreadBar = root.querySelector<HTMLElement>('.tree-unread-bar');
    const clearUnreadBtn = root.querySelector<HTMLElement>('[data-tree-action="clear-unread"]');
    if (unreadBar) {
      const showUnread = scopeCounts.unread_done > 0 && activeSet.has('unread_done');
      unreadBar.hidden = !showUnread;
      const textEl = unreadBar.querySelector<HTMLElement>('.tree-unread-text');
      if (textEl) textEl.textContent = cdpT(`当前有 ${scopeCounts.unread_done} 条未读完成对话`, `${scopeCounts.unread_done} unread completed chats`);
    }
    if (clearUnreadBtn) {
      clearUnreadBtn.hidden = scopeCounts.unread_done === 0;
      clearUnreadBtn.title = cdpT(`一键标记 ${scopeCounts.unread_done} 条未读完成对话为已读`, `Mark ${scopeCounts.unread_done} unread completed chats as read`);
    }

    const projBtn = root.querySelector<HTMLElement>('[data-tree-action="toggle-project-menu"]');
    if (projBtn) projBtn.setAttribute('aria-expanded', String(this.headerMenuKind === 'project'));
    const optBtn = root.querySelector<HTMLElement>('[data-tree-action="toggle-options-menu"]');
    if (optBtn) optBtn.setAttribute('aria-expanded', String(this.headerMenuKind === 'options'));
    this.lastHeaderSig = `${effectiveScope}|${projCount}|${scopeCounts.running}|${scopeCounts.unread_done}`;
  }

  private syncFoldButtonState(
    root: ShadowRoot | null | undefined = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot,
    foldBtn: HTMLButtonElement | null = root?.querySelector<HTMLButtonElement>('[data-pt-fold="true"]') ?? null
  ): void {
    if (!root || !foldBtn) return;
    if (this.treeLayoutMode === 'list') {
      foldBtn.hidden = true;
      return;
    }
    foldBtn.hidden = false;
    const scrollBox = root.querySelector('.tree-scroll');
    const topDetails = [...(scrollBox?.children ?? [])].filter((el): el is HTMLDetailsElement => el.tagName === 'DETAILS');
    const focused = topDetails.find((d) => d.dataset.focused === 'true');
    const toggleable = focused
      ? [...focused.querySelectorAll<HTMLDetailsElement>('details.pt-sub-node')].filter((d) => d.dataset.empty !== 'true')
      : topDetails.filter((d) => d.dataset.empty !== 'true' || !d.classList.contains('pt-sub-node'));
    const hasNodes = toggleable.length > 0;
    const allCollapsed = hasNodes && toggleable.every((d) => !d.open);
    if (!hasNodes) foldBtn.setAttribute('disabled', '');
    else foldBtn.removeAttribute('disabled');
    const nextAction = allCollapsed ? 'expand-all' : 'collapse-all';
    foldBtn.dataset.treeAction = nextAction;
    foldBtn.setAttribute('data-tree-action', nextAction);
    const foldTitle = allCollapsed ? cdpT('全部展开', 'Expand all') : cdpT('全部折叠', 'Collapse all');
    foldBtn.title = foldTitle;
    foldBtn.setAttribute('aria-label', foldTitle);
    const nextIconSig = allCollapsed ? 'expand' : 'fold';
    if (foldBtn.dataset.iconSig !== nextIconSig) {
      foldBtn.dataset.iconSig = nextIconSig;
      foldBtn.innerHTML = ptIcon(allCollapsed ? 'ptExpand' : 'ptFold', 16);
    }
  }

  private toggleHeaderMenu(kind: 'project' | 'options' | 'status', trigger: HTMLElement): void {
    if (this.headerMenuKind === kind) {
      this.closeHeaderMenu(true);
      return;
    }
    this.closeProjectStatusMenu(false);
    this.closeFolderActionMenu(false);
    this.closeQuickMove(false);
    this.closeIconPicker(false);
    this.hideReadout();
    this.headerMenuKind = kind;
    this.optionsSubmenu = null;
    this.headerMenuAnchor = trigger;
    const rawGroups = this.buildGroups('');
    const effectiveScope = this.resolveEffectiveProjectScope(rawGroups);
    const scopedRawGroups = effectiveScope === 'all' ? rawGroups : rawGroups.filter((g) => g.projectKey === effectiveScope);
    const scopeCounts = this.aggregateStatusCounts(scopedRawGroups);
    this.renderTreeHeader(rawGroups, effectiveScope, scopeCounts);
    this.renderHeaderMenu(rawGroups, effectiveScope, scopeCounts, true);
  }

  private closeHeaderMenu(restoreFocus = false): void {
    if (!this.headerMenuKind) return;
    const prevAnchor = this.headerMenuAnchor;
    this.headerMenuKind = null;
    this.optionsSubmenu = null;
    this.headerMenuAnchor = null;
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const pop = root?.querySelector<HTMLElement>('.pt-pop');
    if (pop) { pop.hidden = true; pop.innerHTML = ''; delete pop.dataset.menuKind; }
    prevAnchor?.setAttribute('aria-expanded', 'false');
    if (restoreFocus && prevAnchor?.isConnected) prevAnchor.focus();
  }

  private renderHeaderMenu(
    rawGroups: readonly SidebarProjectGroup[],
    effectiveScope: string,
    scopeCounts: ProjectStatusCounts,
    focusFirst = false
  ): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const panel = root?.querySelector<HTMLElement>('.tree-panel');
    const pop = root?.querySelector<HTMLElement>('.pt-pop');
    if (!root || !panel || !pop) return;
    const kind = this.headerMenuKind;
    if (!kind || this.sidebarViewMode !== 'tree') {
      pop.hidden = true;
      return;
    }
    const item = (op: string, label: string, checked = false, meta = '', glyphHtml = '', extraAttrs = '') =>
      `<button type="button" role="menuitem" data-pt-op="${escapeHtml(op)}"${extraAttrs}>${glyphHtml}<span class="pt-pop-label">${escapeHtml(label)}</span><span class="pt-pop-end">${meta ? `<span>${escapeHtml(meta)}</span>` : ''}${checked ? ptIcon('ptCheck', 15) : ''}</span></button>`;
    const projectRow = (op: string, label: string, checked: boolean, count: number, glyphHtml: string) => {
      const countTitle = count > 999 ? ` title="${escapeHtml(cdpT(`共 ${count} 条会话`, `${count} chats`))}"` : '';
      return `<button type="button" class="pt-pop-project-row" role="menuitemradio" aria-checked="${checked}" data-pt-op="${escapeHtml(op)}" title="${escapeHtml(label)}"><span class="pt-pop-ico" aria-hidden="true">${glyphHtml}</span><span class="pt-pop-label" title="${escapeHtml(label)}">${escapeHtml(label)}</span><span class="pt-pop-num"${countTitle}>${formatCompactCount(count)}</span><span class="pt-pop-check" aria-hidden="true">${checked ? ptIcon('ptCheck', 15) : ''}</span></button>`;
    };

    let html = '';
    if (kind === 'project') {
      const totalAll = rawGroups.reduce((s, g) => s + g.totalSessionCount, 0);
      html = `<div class="pt-caption">${escapeHtml(cdpT('项目', 'Projects'))}</div>`
        + projectRow('scope:all', cdpT('全部项目', 'All Projects'), effectiveScope === 'all', totalAll, ptIcon('ptTree', 15))
        + rawGroups.map((g) => {
            const st = this.resolveProjectStyle(g.projectKey);
            const ico = st.icon
              ? `<span style="width:15px;text-align:center;flex:none">${escapeHtml(st.icon)}</span>`
              : ptIcon('ptFolder', 15);
            return projectRow(`scope:${g.projectKey}`, g.label, effectiveScope === g.projectKey, g.totalSessionCount, ico);
          }).join('')
        + `<hr>${item('add-project', cdpT('添加项目', 'Add Project'), false, '', ptIcon('ptFolderPlus', 15))}`;
      const extraActions: string[] = [];
      if (effectiveScope !== 'all' && this.options.onCreateFolder) {
        extraActions.push(item('create-root-folder', cdpT('新建分区', 'New Folder'), false, '', spaceIcon('plus', 15)));
      }
      if (effectiveScope !== 'all' && this.options.onNewSession) {
        extraActions.push(item('new-scope-session', cdpT('新建会话', 'New Chat'), false, '', spaceIcon('chatPlus', 15)));
      }
      if (effectiveScope !== 'all') {
        extraActions.push(item('pick-scope-icon', cdpT('更改项目图标…', 'Change Project Icon…'), false, '', spaceIcon('smile', 15)));
      }
      if (extraActions.length) html += `<hr>${extraActions.join('')}`;
    } else if (kind === 'status') {
      const activeSet = this.effectiveTreeStatusSet();
      const attentionActive = this.isAttentionPresetActive(activeSet);
      const dot = (color: string, hollow = false) =>
        `<span class="pt-pop-dot${hollow ? ' hollow' : ''}" style="${hollow ? '' : `background:${color}`}" aria-hidden="true"></span>`;
      html = `<div class="pt-caption"><span>${escapeHtml(cdpT('会话状态（可多选）', 'Chat Status (Multi-select)'))}</span></div>`
        + item('status:all', cdpT('全部', 'All'), activeSet.size === 0 && !this.treeTimeFilter, formatCompactCount(scopeCounts.total))
        + item('status:attention', cdpT('仅看需关注', 'Needs Attention'), attentionActive, formatCompactCount(scopeCounts.attention))
        + '<hr>'
        + item('status:running', cdpT('运行中', 'Running'), activeSet.has('running'), formatCompactCount(scopeCounts.running), dot('var(--pt-success-dot)'))
        + item('status:waiting', cdpT('待输入 / 待批准', 'Waiting Input / Approval'), activeSet.has('waiting'), formatCompactCount(scopeCounts.waiting), dot('var(--pt-warn)'))
        + item('status:issue', cdpT('异常 / 停滞', 'Error / Stalled'), activeSet.has('issue'), formatCompactCount(scopeCounts.issue), dot('var(--pt-danger)'))
        + item('status:unread_done', cdpT('未读', 'Unread'), activeSet.has('unread_done'), formatCompactCount(scopeCounts.unread_done), dot('var(--pt-accent)'))
        + item('status:idle', cdpT('已读', 'Read'), activeSet.has('idle'), formatCompactCount(scopeCounts.idle), dot('', true))
        + '<hr>'
        + `<div class="pt-caption">${escapeHtml(cdpT('时间范围', 'Time Range'))}</div>`
        + item('time:', cdpT('不限时间', 'Any Time'), !this.treeTimeFilter)
        + item('time:recent', cdpT('近期', 'Recent'), this.treeTimeFilter === 'recent')
        + item('time:today', cdpT('今天', 'Today'), this.treeTimeFilter === 'today')
        + item('time:week', cdpT('本周', 'This Week'), this.treeTimeFilter === 'week')
        + item('time:older', cdpT('较久远', 'Earlier'), this.treeTimeFilter === 'older');
      if (scopeCounts.unread_done > 0) {
        html += `<hr>${item('clear-unread', cdpT('全部标为已读', 'Mark All Read'), false, formatCompactCount(scopeCounts.unread_done))}`;
      }
    } else if (kind === 'options') {
      if (this.optionsSubmenu === 'sort') {
        html = `<button type="button" class="pt-pop-subhead" role="menuitem" data-pt-op="close-sort-submenu">${ptIcon('ptBack', 14)}<span class="pt-pop-label">${escapeHtml(cdpT('会话排序', 'Sort Chats'))}</span></button>`
          + '<hr>'
          + item('sort:default', cdpT('默认顺序', 'Default Order'), !this.fifoStableOrder && this.treeSortMode === 'default', '', ptIcon('ptList', 15))
          + item('sort:recent', cdpT('最近更新', 'Recently Updated'), !this.fifoStableOrder && this.treeSortMode === 'recent', '', ptIcon('ptClock', 15))
          + item('sort:title', cdpT('按标题排列', 'By Title'), !this.fifoStableOrder && this.treeSortMode === 'title', '', ptIcon('ptSort', 15))
          + '<hr>'
          + `<button type="button" role="menuitem" data-tree-action="toggle-fifo" aria-pressed="${this.fifoStableOrder}">${spaceIcon('fifoPin', 15)}<span class="pt-pop-label">${escapeHtml(cdpT('固定排序防跳动', 'Lock Order (FIFO)'))}</span><span class="pt-pop-end">${this.fifoStableOrder ? ptIcon('ptCheck', 15) : ''}</span></button>`;
      } else {
        const focusTarget = this.focusedFolder ? null : this.resolveCurrentSessionFocusTarget(rawGroups, effectiveScope);
        const focusItemHtml = this.focusedFolder
          ? `<button type="button" role="menuitem" data-tree-action="toggle-focus-current">${ptIcon('ptBack', 15)}<span class="pt-pop-label">${escapeHtml(cdpT('显示所有分区', 'Show all folders'))}</span></button><hr>`
          : focusTarget
            ? `<button type="button" role="menuitem" data-tree-action="toggle-focus-current">${ptIcon('ptFocus', 15)}<span class="pt-pop-label">${escapeHtml(cdpT(`只看「${focusTarget.label}」`, `Only "${focusTarget.label}"`))}</span></button><hr>`
            : '';
        const sortSummary = this.fifoStableOrder
          ? cdpT('已固定', 'Locked')
          : this.treeSortMode === 'recent'
            ? cdpT('最近更新', 'Recent')
            : this.treeSortMode === 'title'
              ? cdpT('按标题', 'Title')
              : cdpT('默认顺序', 'Default');
        const sortRowHtml = `<button type="button" role="menuitem" aria-haspopup="menu" data-pt-op="open-sort-submenu">${ptIcon('ptSort', 15)}<span class="pt-pop-label">${escapeHtml(cdpT('会话排序', 'Sort Chats'))}</span><span class="pt-pop-end"><span>${escapeHtml(sortSummary)}</span>${ptIcon('ptRight', 13, 'pt-sub-arrow')}</span></button>`;
        const densityRowHtml = `<div class="pt-pop-seg-row" role="group" aria-label="${escapeHtml(cdpT('行间距', 'Row Density'))}">`
          + `<span class="pt-pop-seg-label">${escapeHtml(cdpT('行间距', 'Density'))}</span>`
          + `<div class="pt-seg">`
          + `<button type="button" class="pt-seg-btn" data-pt-op="density:tight" aria-pressed="${this.treeDensity === 'tight'}">${escapeHtml(cdpT('紧凑', 'Tight'))}</button>`
          + `<button type="button" class="pt-seg-btn" data-pt-op="density:" aria-pressed="${this.treeDensity === ''}">${escapeHtml(cdpT('标准', 'Normal'))}</button>`
          + `<button type="button" class="pt-seg-btn" data-pt-op="density:spacious" aria-pressed="${this.treeDensity === 'spacious'}">${escapeHtml(cdpT('宽松', 'Loose'))}</button>`
          + `</div></div>`;
        const middleItems: string[] = [];
        if (this.treeLayoutMode === 'tree') {
          middleItems.push(
            `<button type="button" role="menuitem" data-tree-action="expand-all">${ptIcon('ptExpand', 15)}<span class="pt-pop-label">${escapeHtml(cdpT('全部展开', 'Expand All'))}</span></button>`,
            `<button type="button" role="menuitem" data-tree-action="collapse-all">${ptIcon('ptFold', 15)}<span class="pt-pop-label">${escapeHtml(cdpT('全部折叠', 'Collapse All'))}</span></button>`
          );
        }
        if (effectiveScope !== 'all' && this.options.onCreateFolder) {
          middleItems.push(item('create-root-folder', cdpT('新建分区', 'New Folder'), false, '', spaceIcon('plus', 15)));
        }
        if (scopeCounts.unread_done > 0) {
          middleItems.push(item('clear-unread', cdpT('全部标为已读', 'Mark All Read'), false, formatCompactCount(scopeCounts.unread_done)));
        }
        const bottomItems: string[] = [
          item('switch-native', cdpT('切换为原生列表', 'Switch to Native List'), false, '', ptIcon('ptList', 15)),
          item('reset-view', cdpT('恢复初始视图', 'Reset View'), false, '', ptIcon('ptReset', 15))
        ];
        if (!this.hostFooterHasSettings && this.options.onOpenSettings) {
          bottomItems.push(item('open-host-settings', cdpT('打开宿主设置', 'Open Host Settings'), false, '', ptIcon('ptGear', 15)));
        }
        html = focusItemHtml
          + sortRowHtml
          + densityRowHtml
          + item('toggle:time', cdpT('显示时间', 'Show Time'), this.showTime)
          + item('toggle:merge', cdpT('合并重复日期', 'Merge Repeated Dates'), this.mergeRepeatDates)
          + item('toggle:empty', cdpT('显示空分区', 'Show Empty Folders'), this.showEmptyFolders)
          + (middleItems.length ? `<hr>${middleItems.join('')}` : '')
          + `<hr>${bottomItems.join('')}`;
      }
    }

    pop.dataset.menuKind = kind;
    pop.innerHTML = html;
    pop.hidden = false;
    const anchorEl = this.headerMenuAnchor;
    const a = anchorEl?.getBoundingClientRect?.();
    const p = panel.getBoundingClientRect?.();
    if (a && p && p.width > 0) {
      const popW = pop.offsetWidth || (kind === 'project' ? 274 : kind === 'options' ? 224 : 184);
      const popH = pop.offsetHeight || 200;
      const left = kind === 'project'
        ? 10
        : Math.max(10, a.right - p.left - popW);
      const top = Math.min(Math.max(8, p.height - popH - 8), a.bottom - p.top + 5);
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    } else {
      pop.style.left = '10px';
      pop.style.top = '52px';
    }
    if (focusFirst) pop.focus?.({ preventScroll: true });
  }

  private onHeaderMenuOp(opRaw: string): void {
    const colon = opRaw.indexOf(':');
    const op = colon >= 0 ? opRaw.slice(0, colon) : opRaw;
    const value = colon >= 0 ? opRaw.slice(colon + 1) : '';
    if (op === 'scope') {
      this.setProjectScope(value);
      return;
    }
    if (op === 'status') {
      if (value === 'all') {
        this.treeStatusFilter = '';
        this.treeStatusFilters.clear();
        this.treeTimeFilter = '';
        this.closeHeaderMenu(true);
        this.lastTreeHtml = '';
        this.renderSidebarTree();
        return;
      }
      if (value === 'attention') {
        const activeSet = this.effectiveTreeStatusSet();
        this.treeStatusFilter = '';
        if (this.isAttentionPresetActive(activeSet)) this.treeStatusFilters.clear();
        else this.treeStatusFilters = new Set(PROJECT_ATTENTION_KEYS);
      } else if (PROJECT_STATUS_ORDER.includes(value as ProjectQuickStatusKey)) {
        const next = this.effectiveTreeStatusSet();
        this.treeStatusFilter = '';
        const key = value as ProjectQuickStatusKey;
        if (next.has(key)) next.delete(key);
        else next.add(key);
        this.treeStatusFilters = next;
      }
      if (this.focusedFolder && this.effectiveTreeStatusSet().size > 0) this.focusedFolder = null;
      this.lastTreeHtml = '';
      this.renderSidebarTree();
      return;
    }
    if (op === 'time') {
      this.treeTimeFilter = value as TimeBucket | '';
      if (this.focusedFolder && this.treeTimeFilter) this.focusedFolder = null;
      this.lastTreeHtml = '';
      this.renderSidebarTree();
      return;
    }
    if (op === 'open-sort-submenu' || op === 'close-sort-submenu') {
      this.optionsSubmenu = op === 'open-sort-submenu' ? 'sort' : null;
      const rawGroups = this.buildGroups('');
      const effectiveScope = this.resolveEffectiveProjectScope(rawGroups);
      const scopedRawGroups = effectiveScope === 'all' ? rawGroups : rawGroups.filter((g) => g.projectKey === effectiveScope);
      const scopeCounts = this.aggregateStatusCounts(scopedRawGroups);
      this.renderHeaderMenu(rawGroups, effectiveScope, scopeCounts, true);
      return;
    }
    if (op === 'sort') {
      if (value === 'default' || value === 'recent' || value === 'title') {
        this.treeSortMode = value;
        this.fifoStableOrder = false;
        this.fifoRankMap.clear();
        this.saveSidebarPrefs();
      }
      this.closeHeaderMenu(true);
      this.lastTreeHtml = '';
      this.renderSidebarTree();
      return;
    }
    if (op === 'toggle') {
      if (value === 'fifo') {
        this.fifoStableOrder = !this.fifoStableOrder;
        this.fifoRankMap.clear();
        if (this.fifoStableOrder) this.sessions().forEach((s, i) => this.fifoRankMap.set(s.conversationId, i));
      } else if (value === 'time') {
        this.showTime = !this.showTime;
        this.saveSidebarPrefs();
      } else if (value === 'merge') {
        this.mergeRepeatDates = !this.mergeRepeatDates;
        this.mergeRepeatDatesExplicit = true;
        this.saveSidebarPrefs();
      } else if (value === 'empty') {
        this.showEmptyFolders = !this.showEmptyFolders;
        this.saveSidebarPrefs();
      }
      this.applyTreePanelAttributes();
      this.lastTreeHtml = '';
      this.renderSidebarTree();
      return;
    }
    if (op === 'density') {
      if (value === '' || value === 'tight' || value === 'spacious') {
        this.treeDensity = value;
        this.saveSidebarPrefs();
      }
      this.applyTreePanelAttributes();
      this.renderSidebarTree();
      return;
    }
    if (op === 'switch-native') {
      this.closeHeaderMenu(false);
      this.setSidebarViewMode('native');
      return;
    }
    if (op === 'reset-view') {
      this.resetSidebarView();
      return;
    }
    if (op === 'clear-unread') {
      this.closeHeaderMenu(true);
      this.clearUnreadInScope();
      return;
    }
    if (op === 'create-root-folder') {
      const scope = this.getProjectScope();
      this.closeHeaderMenu(false);
      if (this.treeLayoutMode !== 'tree') this.setTreeLayoutMode('tree');
      if (scope && scope !== 'all') this.showNewFolder(null, SIDEBAR_TREE_HOST_ID, scope);
      return;
    }
    if (op === 'new-scope-session') {
      const scope = this.getProjectScope();
      this.closeHeaderMenu(false);
      if (scope && scope !== 'all' && this.options.onNewSession) {
        this.run(() => this.options.onNewSession!({ projectKey: scope, folderId: null }));
      }
      return;
    }
    if (op === 'pick-scope-icon') {
      const scope = this.getProjectScope();
      const rect = this.headerMenuAnchor?.getBoundingClientRect?.() ?? null;
      this.closeHeaderMenu(false);
      if (scope && scope !== 'all') {
        this.openIconPicker({
          kind: 'project',
          projectKey: scope,
          anchorRect: rect ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } : null
        });
      }
      return;
    }
    if (op === 'add-project') {
      this.triggerAddProject();
      return;
    }
    if (op === 'open-host-settings') {
      this.closeHeaderMenu(false);
      if (this.options.onOpenSettings) {
        this.run(() => this.options.onOpenSettings!());
      } else {
        this.findHostFooterSettingsButton()?.click?.();
      }
    }
  }

  private clearUnreadInScope(): void {
    const scope = this.getProjectScope();
    const canonical = this.canonicalProject();
    const unread = (this.data.sessions ?? []).filter(
      (s) => s.state === 'unread_done' && (scope === 'all' || canonical(sessionProjectKey(s)) === scope)
    );
    const ackIds = new Set(unread.map((s) => s.conversationId));
    for (const s of unread) {
      this.options.onAcknowledgeSession?.(s.conversationId, s.updatedAtMs ?? s.lastModifiedMs);
    }
    if (ackIds.size > 0) {
      this.data = {
        ...this.data,
        sessions: (this.data.sessions ?? []).map((s) => (ackIds.has(s.conversationId) ? { ...s, state: 'idle' } : s))
      };
      this.lastTreeHtml = '';
      this.lastSmartTilesHtml = '';
      this.syncSidebarBadges();
      this.renderSidebarTree();
    }
  }

  /** 打开或切换分区 Finder 7 色菜单（原地弹出，不重建树节点）。 */
  private toggleFolderActionMenu(folderId: string, trigger: HTMLElement): void {
    if (this.folderActionMenuState?.folderId === folderId) {
      this.closeFolderActionMenu(false);
      return;
    }
    this.closeProjectStatusMenu(false);
    this.closeQuickMove(false);
    this.closeIconPicker(false);
    this.closeFolderActionMenu(false);
    const rect = trigger.getBoundingClientRect?.();
    this.folderActionMenuState = {
      folderId,
      anchorRect: rect ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } : null,
    };
    trigger.setAttribute('aria-expanded', 'true');
    this.lastFolderActionMenuHtml = '';
    this.renderFolderActionMenu();
  }

  private closeFolderActionMenu(restoreFocus = false): void {
    const openId = this.folderActionMenuState?.folderId;
    if (!openId) return;
    this.folderActionMenuState = null;
    this.lastFolderActionMenuHtml = '';
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    root?.querySelector('.folder-action-menu')?.remove();
    const trigger = [...(root?.querySelectorAll<HTMLElement>('[data-tree-action="folder-menu"]') ?? [])]
      .find((el) => el.dataset.folderId === openId);
    trigger?.setAttribute('aria-expanded', 'false');
    trigger?.closest<HTMLElement>('.project-status-filters')?.setAttribute('data-menu-open', 'false');
    if (restoreFocus) trigger?.focus();
  }

  private renderFolderActionMenu(): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const section = root?.querySelector<HTMLElement>('.sidebar-tree');
    if (!root || !section) return;
    const state = this.folderActionMenuState;
    if (!state || this.sidebarViewMode !== 'tree') {
      root.querySelector('.folder-action-menu')?.remove();
      this.folderActionMenuState = null;
      this.lastFolderActionMenuHtml = '';
      return;
    }
    const folder = this.taxonomy()?.folders.find((item) => item.id === state.folderId);
    if (!folder) { this.closeFolderActionMenu(false); return; }
    const id = escapeHtml(folder.id);
    const currentColor = (folder.color ?? '').toLowerCase();
    const siblingInfo = this.siblingFolderIdsFor(folder.id);
    const siblingIndex = siblingInfo ? siblingInfo.siblingIds.indexOf(folder.id) : -1;
    const siblingTotal = siblingInfo?.siblingIds.length ?? 0;
    const canReorder = Boolean(this.options.onReorderFolders || this.options.onDropAction) && siblingTotal > 1;
    const canMoveLevel = Boolean(this.options.onMoveFolder || this.options.onDropAction);
    const parentFolder = folder.parentId ? this.taxonomy()?.folders.find((item) => item.id === folder.parentId) : undefined;
    const hasParent = Boolean(folder.parentId && parentFolder);
    const hasGrandParent = Boolean(parentFolder?.parentId);
    const colorDots = APPLE_FOLDER_COLORS.map((item) => {
      const active = currentColor === item.hex.toLowerCase();
      const label = escapeHtml(cdpT(`设为${item.zh}标签`, `Set ${item.en} tag`));
      return `<button type="button" class="tree-color-dot" data-folder-color-pick="${item.hex}" data-folder-id="${id}" aria-pressed="${active}" aria-label="${label}" title="${label}" style="background:${item.hex};color:${item.hex}"></button>`;
    }).join('');
    const resetDot = `<button type="button" class="tree-color-dot tree-color-dot-reset" data-folder-color-pick="" data-folder-id="${id}" aria-pressed="${!currentColor}" aria-label="${escapeHtml(cdpT('恢复默认颜色', 'Reset folder color'))}" title="${escapeHtml(cdpT('恢复默认颜色', 'Reset color'))}">×</button>`;
    const levelItems = canMoveLevel && hasParent
      ? `<div class="folder-menu-sep" role="separator"></div>`
        + (hasGrandParent
          ? `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="move-folder-parent" data-folder-id="${id}"><span>${escapeHtml(cdpT('移出至上级分区', 'Move Up a Level'))}</span><span class="folder-menu-kbd">⌥←</span></button>`
          : '')
        + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="move-folder-root" data-folder-id="${id}"><span>${escapeHtml(cdpT('移至顶级分区', 'Move to Top Level'))}</span>${hasGrandParent ? '' : '<span class="folder-menu-kbd">⌥←</span>'}</button>`
      : '';
    const reorderItems = canReorder
      ? `<div class="folder-menu-sep" role="separator"></div>`
        + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="move-folder-up" data-folder-id="${id}" ${siblingIndex > 0 ? '' : 'disabled'}><span>${escapeHtml(cdpT('上移分区', 'Move Up'))}</span><span class="folder-menu-kbd">⌥↑</span></button>`
        + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="move-folder-down" data-folder-id="${id}" ${siblingIndex >= 0 && siblingIndex < siblingTotal - 1 ? '' : 'disabled'}><span>${escapeHtml(cdpT('下移分区', 'Move Down'))}</span><span class="folder-menu-kbd">⌥↓</span></button>`
      : '';
    const hasPrompt = Boolean(folder.customPrompt?.trim());
    const menuHtml = `<div class="folder-color-strip" role="group" aria-label="${escapeHtml(cdpT('选择分区标签色', 'Folder tag color'))}">${colorDots}${resetDot}</div>`
      + `<div class="folder-menu-sep" role="separator"></div>`
      + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="new-session" data-folder-id="${id}" data-project="${escapeHtml(folder.projectKey)}" data-folder-name="${escapeHtml(folder.name)}" ${this.options.onNewSession ? '' : 'disabled'}><span>${escapeHtml(cdpT('在此分区新建对话', 'New Chat Here'))}</span></button>`
      + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="create" data-folder-id="${id}" ${this.options.onCreateFolder ? '' : 'disabled'}><span>${escapeHtml(cdpT('新建子分区', 'New Subfolder'))}</span></button>`
      + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="pick-folder-icon" data-folder-id="${id}" ${this.options.onRenameFolder ? '' : 'disabled'}><span>${escapeHtml(cdpT('更改图标 / Emoji…', 'Change Icon / Emoji…'))}</span></button>`
      + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="edit-prompt" data-folder-id="${id}" ${this.options.onSetFolderPrompt ? '' : 'disabled'}><span>${escapeHtml(hasPrompt ? cdpT('编辑分区提示词…', 'Edit Folder Prompt…') : cdpT('设置分区提示词…', 'Set Folder Prompt…'))}</span>${hasPrompt ? `<span class="folder-menu-kbd">${escapeHtml(cdpT('已设', 'Set'))}</span>` : ''}</button>`
      + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="rename" data-folder-id="${id}" ${this.options.onRenameFolder ? '' : 'disabled'}><span>${escapeHtml(cdpT('重命名分区', 'Rename'))}</span><span class="folder-menu-kbd">F2</span></button>`
      + levelItems
      + reorderItems
      + `<div class="folder-menu-sep" role="separator"></div>`
      + `<button type="button" class="folder-menu-item danger" role="menuitem" data-tree-action="delete" data-folder-id="${id}" ${this.options.onDeleteFolder ? '' : 'disabled'}><span>${escapeHtml(cdpT('删除分区', 'Delete Folder'))}</span></button>`;
    let menu = root.querySelector<HTMLElement>('.folder-action-menu');
    if (!menu) {
      menu = document.createElement('div');
      menu.className = 'folder-action-menu';
      menu.setAttribute('role', 'menu');
      section.appendChild(menu);
      this.lastFolderActionMenuHtml = '';
    }
    menu.dataset.folderId = folder.id;
    menu.setAttribute('aria-label', cdpT(`${folder.name} 操作菜单`, `${folder.name} actions`));
    if (menuHtml !== this.lastFolderActionMenuHtml) {
      menu.innerHTML = menuHtml;
      this.lastFolderActionMenuHtml = menuHtml;
    }
    const liveTrigger = [...root.querySelectorAll<HTMLElement>('[data-tree-action="folder-menu"]')].find((el) => el.dataset.folderId === folder.id);
    const rect = liveTrigger?.getBoundingClientRect?.() ?? state.anchorRect;
    if (rect) {
      state.anchorRect = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      const menuW = 198;
      const levelExtraH = canMoveLevel && hasParent ? (hasGrandParent ? 68 : 38) : 0;
      const menuH = (canReorder ? 266 : 208) + levelExtraH;
      const vw = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) && window.innerWidth > 0 ? window.innerWidth : 1200;
      const vh = typeof window !== 'undefined' && Number.isFinite(window.innerHeight) && window.innerHeight > 0 ? window.innerHeight : 800;
      const left = Math.max(8, Math.min(rect.right - menuW, vw - menuW - 8));
      const openAbove = rect.bottom + 4 + menuH > vh - 8 && rect.top - 4 - menuH >= 8;
      const top = openAbove ? Math.max(8, rect.top - menuH - 4) : Math.max(8, Math.min(vh - menuH - 8, rect.bottom + 4));
      menu.style.left = `${Math.round(left)}px`;
      menu.style.top = `${Math.round(top)}px`;
    }
  }

  /** 通过 Finder 7 色条或思源风选择器即时持久化分区颜色/图标并乐观刷新界面。 */
  private applyFolderStyle(folderId: string, patch: { color?: string; icon?: string }): void {
    const folder = this.taxonomy()?.folders.find((item) => item.id === folderId);
    this.closeFolderActionMenu(false);
    this.closeIconPicker(false);
    if (!folder || !this.options.onRenameFolder) return;
    if (this.data.taxonomy) {
      this.data = {
        ...this.data,
        taxonomy: {
          ...this.data.taxonomy,
          folders: this.data.taxonomy.folders.map((item) => {
            if (item.id !== folderId) return item;
            const next = { ...item };
            if (patch.color !== undefined) next.color = patch.color || undefined;
            if (patch.icon !== undefined) next.icon = patch.icon || undefined;
            return next;
          }),
        },
      };
      this.lastTreeHtml = '';
      this.renderSidebarTree();
    }
    this.run(async () => {
      const outcome = await this.options.onRenameFolder!({
        folderId: folder.id,
        name: folder.name,
        projectKey: folder.projectKey,
        ...(patch.color !== undefined ? { color: patch.color } : {}),
        ...(patch.icon !== undefined ? { icon: patch.icon } : {}),
      });
      if (!this.disposed && outcome !== true) await this.options.onRequestRefresh?.();
    });
  }

  private applyFolderColor(folderId: string, color: string): void {
    const folder = this.taxonomy()?.folders.find((item) => item.id === folderId);
    // 若原先设置了自定义 Emoji（非 svg: 预设矢量图标），选纯色标签时同步清除 Emoji，保留已选矢量图标。
    this.applyFolderStyle(folderId, { color, ...(folder?.icon && !folder.icon.startsWith('svg:') ? { icon: '' } : {}) });
  }

  /** 即时持久化项目图标或颜色并乐观刷新界面。 */
  private applyProjectStyle(projectKey: string, patch: { color?: string; icon?: string }): void {
    const canonical = this.canonicalProject();
    const targetKey = canonical(projectKey) || projectKey.trim();
    this.closeIconPicker(false);
    if (!targetKey) return;
    const baseTax: SessionTaxonomyStore = this.data.taxonomy ?? {
      version: 1,
      updatedAtMs: Date.now(),
      folders: [],
      tags: [],
      sessions: {},
      orderMap: {},
      autoRules: [],
    };
    const nextStyles: Record<string, { icon?: string; color?: string }> = { ...(baseTax.projectStyles ?? {}) };
    const existing = nextStyles[targetKey] ?? nextStyles[projectKey] ?? {};
    const merged: { icon?: string; color?: string } = { ...existing };
    if (patch.icon !== undefined) {
      if (patch.icon) merged.icon = patch.icon;
      else delete merged.icon;
    }
    if (patch.color !== undefined) {
      if (patch.color) merged.color = patch.color;
      else delete merged.color;
    }
    if (merged.icon || merged.color) nextStyles[targetKey] = merged;
    else delete nextStyles[targetKey];
    this.data = {
      ...this.data,
      taxonomy: { ...baseTax, projectStyles: nextStyles },
    };
    this.lastTreeHtml = '';
    this.renderSidebarTree();
    if (!this.options.onUpdateProjectStyle) return;
    this.run(async () => {
      const outcome = await this.options.onUpdateProjectStyle!({
        projectKey: targetKey,
        ...(patch.color !== undefined ? { color: patch.color } : {}),
        ...(patch.icon !== undefined ? { icon: patch.icon } : {}),
      });
      if (!this.disposed && outcome !== true) await this.options.onRequestRefresh?.();
    });
  }

  /** 打开思源风格 Emoji & 颜色标签选择器（供点击节点图标或右键菜单直接调用）。 */
  openIconPicker(target: {
    kind: 'project' | 'folder';
    projectKey: string;
    folderId?: string;
    clientX?: number;
    clientY?: number;
    anchorRect?: { left: number; right: number; top: number; bottom: number } | null;
    initialTab?: 'emoji' | 'color';
  }): void {
    if (this.disposed) return;
    if (this.sidebarViewMode !== 'tree') this.setSidebarViewMode('tree');
    this.closeHeaderMenu(false);
    this.closeProjectStatusMenu(false);
    this.closeFolderActionMenu(false);
    this.closeQuickMove(false);
    this.closeIconPicker(false);
    let title = '';
    let currentIcon = '';
    let currentColor = '';
    if (target.kind === 'folder') {
      const folder = this.taxonomy()?.folders.find((item) => item.id === target.folderId);
      if (!folder) return;
      title = folder.name;
      currentIcon = folder.icon ?? '';
      currentColor = folder.color ?? '';
    } else {
      const style = this.resolveProjectStyle(target.projectKey);
      title = resolveProjectDisplayName(target.projectKey, this.projectLabels());
      currentIcon = style.icon;
      currentColor = style.rawColor;
    }
    const anchorRect = target.anchorRect
      ?? (typeof target.clientX === 'number' && typeof target.clientY === 'number'
        ? { left: target.clientX, right: target.clientX + 1, top: target.clientY, bottom: target.clientY + 1 }
        : null);
    this.iconPickerState = {
      kind: target.kind,
      projectKey: target.projectKey,
      folderId: target.folderId,
      title,
      currentIcon,
      currentColor,
      tab: target.initialTab ?? 'emoji',
      query: '',
      activeCategory: CURATED_EMOJI_GROUPS[0]?.id ?? 'common',
      anchorRect,
    };
    this.renderIconPicker(true);
  }

  private removeIconPickerEl(root: ShadowRoot | null | undefined): void {
    this.iconPickerScrollCleanup?.();
    this.iconPickerScrollCleanup = null;
    this.lastIconPickerScrollHtml = '';
    const pop = root?.querySelector<HTMLElement>('.icon-picker-pop');
    if (!pop) return;
    try {
      (pop as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
    } catch { /* 忽略顶层弹层关闭异常 */ }
    pop.remove();
  }

  private closeIconPicker(restoreFocus = false): void {
    if (!this.iconPickerState) return;
    const prev = this.iconPickerState;
    this.iconPickerState = null;
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    this.removeIconPickerEl(root);
    if (restoreFocus && root) {
      const selector = prev.kind === 'folder' && prev.folderId
        ? [...root.querySelectorAll<HTMLElement>('[data-icon-picker-kind="folder"]')].find((el) => el.dataset.folderId === prev.folderId)
        : [...root.querySelectorAll<HTMLElement>('[data-icon-picker-kind="project"]')].find((el) => el.dataset.project === prev.projectKey);
      selector?.closest<HTMLElement>('summary')?.focus();
    }
  }

  private iconPickerCategoryBarHtml(activeCategory: string, hidden = false): string {
    const btns = CURATED_EMOJI_GROUPS.map((group) => {
      const label = isCdpEnglish() ? group.en : group.zh;
      const glyph = group.icon ?? group.items[0]?.emoji ?? '✨';
      return `<button type="button" class="ip-cat-btn" data-ip-cat="${escapeHtml(group.id)}" aria-pressed="${activeCategory === group.id}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${escapeHtml(glyph)}</button>`;
    }).join('');
    return `<div class="ip-cat-bar" role="group" aria-label="${escapeHtml(cdpT('表情分类导航', 'Emoji categories'))}"${hidden ? ' hidden' : ''}>${btns}</div>`;
  }

  private iconPickerEmojiScrollHtml(query: string, currentIcon: string, kind: 'project' | 'folder' = 'folder'): string {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let vectorGroupHtml = '';
    if (kind === 'folder') {
      const matchedVectors = terms.length
        ? BUILTIN_FOLDER_SVG_ICONS.filter((item) => {
            const hay = `${item.zh} ${item.en} ${item.key} vector 矢量 预设`.toLowerCase();
            return terms.every((t) => hay.includes(t));
          })
        : [...BUILTIN_FOLDER_SVG_ICONS];
      if (matchedVectors.length) {
        vectorGroupHtml = `<div class="ip-group" data-ip-group="vector"><div class="ip-group-title"><span>${escapeHtml(cdpT('预设矢量图标', 'Preset Vector Icons'))}</span></div><div class="ip-vector-grid">${matchedVectors.map((item) => {
          const label = isCdpEnglish() ? item.en : item.zh;
          return `<button type="button" class="ip-vector-btn" data-ip-vector="${escapeHtml(item.key)}" aria-pressed="${currentIcon === item.key}" title="${escapeHtml(label)}"><span class="ip-vector-ico" style="color:${item.defaultColor}">${ptIcon(item.iconName, 14)}</span><span class="ip-vector-label">${escapeHtml(label)}</span></button>`;
        }).join('')}</div></div>`;
      }
    }
    let recentGroupHtml = '';
    if (!terms.length && this.recentEmojis.length > 0) {
      recentGroupHtml = `<div class="ip-group" data-ip-group="recent"><div class="ip-group-title"><span>${escapeHtml(cdpT('最近使用', 'Recent'))}</span><span class="ip-group-count">${this.recentEmojis.length}</span></div><div class="ip-grid">${this.recentEmojis.map((emoji) => `<button type="button" class="ip-emoji-btn" data-ip-emoji="${escapeHtml(emoji)}" aria-pressed="${currentIcon === emoji}" aria-label="${escapeHtml(emoji)}" title="${escapeHtml(emoji)}">${escapeHtml(emoji)}</button>`).join('')}</div></div>`;
    }
    const matchedEmojiSet = new Set<string>();
    const groupsHtml = CURATED_EMOJI_GROUPS.map((group) => {
      const matched = terms.length
        ? group.items.filter((item) => {
            const hay = `${item.emoji} ${item.keywords} ${group.zh} ${group.en}`.toLowerCase();
            return terms.every((t) => hay.includes(t));
          })
        : group.items;
      if (!matched.length) return '';
      for (const item of matched) matchedEmojiSet.add(item.emoji);
      const label = isCdpEnglish() ? group.en : group.zh;
      return `<div class="ip-group" data-ip-group="${escapeHtml(group.id)}"><div class="ip-group-title"><span>${escapeHtml(label)}</span><span class="ip-group-count">${matched.length}</span></div><div class="ip-grid">${matched.map((item) => `<button type="button" class="ip-emoji-btn" data-ip-emoji="${escapeHtml(item.emoji)}" aria-pressed="${currentIcon === item.emoji}" aria-label="${escapeHtml(item.emoji)}" title="${escapeHtml(item.keywords)}">${escapeHtml(item.emoji)}</button>`).join('')}</div></div>`;
    }).filter(Boolean).join('');
    let customGroupHtml = '';
    const customEmoji = terms.length ? extractCustomEmojiCandidate(query) : '';
    if (customEmoji && !matchedEmojiSet.has(customEmoji)) {
      const useText = cdpT(`直接使用「${customEmoji}」作为图标`, `Use "${customEmoji}" as icon`);
      customGroupHtml = `<div class="ip-group" data-ip-group="custom"><div class="ip-group-title"><span>${escapeHtml(cdpT('自定义表情', 'Custom Emoji'))}</span></div><button type="button" class="ip-custom-btn" data-ip-emoji="${escapeHtml(customEmoji)}" aria-label="${escapeHtml(useText)}" title="${escapeHtml(useText)}"><span class="ip-custom-glyph" aria-hidden="true">${escapeHtml(customEmoji)}</span><span class="ip-custom-label">${escapeHtml(useText)}</span></button></div>`;
    }
    return (customGroupHtml + vectorGroupHtml + recentGroupHtml + groupsHtml) || `<div class="ip-empty">${escapeHtml(cdpT('没有匹配的表情，可试试「开发 / 动物 / 咖啡 / 红点」或直接粘贴任意 Emoji', 'No matching emoji. Try "code", "cat", "coffee", or paste any emoji.'))}</div>`;
  }

  private renderIconPicker(focusSearch = false): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const section = root?.querySelector<HTMLElement>('.sidebar-tree');
    if (!root || !section) return;
    const state = this.iconPickerState;
    if (!state || this.sidebarViewMode !== 'tree') {
      this.removeIconPickerEl(root);
      this.iconPickerState = null;
      return;
    }
    let pop = root.querySelector<HTMLElement>('.icon-picker-pop');
    const isNew = !pop;
    if (!pop) {
      pop = document.createElement('div');
      pop.className = 'icon-picker-pop';
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-label', cdpT(`为「${state.title}」选择图标或颜色`, `Pick icon or color for ${state.title}`));
      section.appendChild(pop);
    }
    const existingTab = pop.dataset.ipActiveTab;
    if (isNew || existingTab !== state.tab) {
      this.iconPickerScrollCleanup?.();
      this.iconPickerScrollCleanup = null;
      pop.dataset.ipActiveTab = state.tab;
      const initialScrollHtml = state.tab === 'emoji' ? this.iconPickerEmojiScrollHtml(state.query, state.currentIcon, state.kind) : '';
      this.lastIconPickerScrollHtml = initialScrollHtml;
      const bodyHtml = state.tab === 'emoji'
        ? `<input class="ip-search" data-icon-picker-search value="${escapeHtml(state.query)}" placeholder="${escapeHtml(cdpT('搜索或粘贴任意表情，如 研发 / 猫 / 咖啡…', 'Search or paste any emoji (code, cat, coffee)...'))}" aria-label="${escapeHtml(cdpT('搜索表情图标', 'Search emoji icons'))}">${this.iconPickerCategoryBarHtml(state.activeCategory, Boolean(state.query.trim()))}<div class="ip-scroll">${initialScrollHtml}</div>`
        : `<div class="ip-color-panel"><div class="ip-color-grid">${APPLE_FOLDER_COLORS.map((c) => {
            const active = (!state.currentIcon || state.currentIcon.startsWith('svg:')) && state.currentColor.toLowerCase() === c.hex.toLowerCase();
            const cname = isCdpEnglish() ? c.en : c.zh;
            return `<button type="button" class="ip-color-chip" data-ip-color="${c.hex}" aria-pressed="${active}"><span class="ip-color-swatch" style="background:${c.hex}"></span><span>${escapeHtml(cname)}</span></button>`;
          }).join('')}</div><button type="button" class="ip-color-reset" data-ip-action="clear">${escapeHtml(cdpT('恢复默认图标与颜色', 'Reset to default icon & color'))}</button><p class="ip-hint">${escapeHtml(cdpT('选择纯色图标会自动替换当前 Emoji，随时可切回表情页重选。', 'Picking a color switches back to the tinted vector icon.'))}</p></div>`;
      pop.innerHTML = `<div class="ip-head"><div class="ip-tabs" role="tablist"><button type="button" class="ip-tab" role="tab" data-ip-tab="emoji" aria-selected="${state.tab === 'emoji'}">${spaceIcon('smile', 12)}<span>${escapeHtml(cdpT('表情', 'Emoji'))}</span></button><button type="button" class="ip-tab" role="tab" data-ip-tab="color" aria-selected="${state.tab === 'color'}">${spaceIcon('palette', 12)}<span>${escapeHtml(cdpT('颜色', 'Color'))}</span></button></div><div class="ip-tools"><button type="button" class="ip-tool-btn" data-ip-action="random" aria-label="${escapeHtml(cdpT('随机表情', 'Random emoji'))}" title="${escapeHtml(cdpT('随机挑一个表情', 'Random emoji'))}">${spaceIcon('shuffle', 12)}</button><button type="button" class="ip-tool-btn" data-ip-action="clear" aria-label="${escapeHtml(cdpT('恢复默认图标', 'Reset to default'))}" title="${escapeHtml(cdpT('清除自定义并恢复默认图标', 'Clear custom icon & color'))}">${spaceIcon('trash', 12)}</button></div></div>${bodyHtml}`;
      if (state.tab === 'emoji') {
        const scrollEl = pop.querySelector<HTMLElement>('.ip-scroll');
        if (scrollEl && typeof scrollEl.addEventListener === 'function') {
          const onIpScroll = () => {
            if (!this.iconPickerState || this.iconPickerState.query.trim()) return;
            const threshold = scrollEl.scrollTop + 18;
            let activeId = CURATED_EMOJI_GROUPS[0]?.id ?? 'common';
            for (const grp of scrollEl.querySelectorAll<HTMLElement>('[data-ip-group]')) {
              const gid = grp.dataset.ipGroup;
              if (!gid || gid === 'vector' || gid === 'recent' || gid === 'custom') continue;
              if (grp.offsetTop <= threshold) activeId = gid;
            }
            if (this.iconPickerState.activeCategory !== activeId) {
              this.iconPickerState.activeCategory = activeId;
              for (const btn of pop!.querySelectorAll<HTMLElement>('[data-ip-cat]')) {
                btn.setAttribute('aria-pressed', String(btn.dataset.ipCat === activeId));
              }
            }
          };
          scrollEl.addEventListener('scroll', onIpScroll, { passive: true });
          this.iconPickerScrollCleanup = () => scrollEl.removeEventListener('scroll', onIpScroll);
        }
      }
    } else if (state.tab === 'emoji') {
      const catBar = pop.querySelector<HTMLElement>('.ip-cat-bar');
      if (catBar) catBar.hidden = Boolean(state.query.trim());
      const scroll = pop.querySelector<HTMLElement>('.ip-scroll');
      if (scroll) {
        const nextScrollHtml = this.iconPickerEmojiScrollHtml(state.query, state.currentIcon, state.kind);
        if (nextScrollHtml !== this.lastIconPickerScrollHtml) {
          scroll.innerHTML = nextScrollHtml;
          this.lastIconPickerScrollHtml = nextScrollHtml;
        }
      }
    }
    // 使用浏览器原生 Top Layer（popover="manual"）托管浮层，彻底避免侧栏右缘分隔线/拖拽条穿透图标选择器。
    const topLayerPop = pop as HTMLElement & { showPopover?: () => void };
    if (typeof topLayerPop.showPopover === 'function') {
      if (!pop.hasAttribute('popover')) pop.setAttribute('popover', 'manual');
      let alreadyOpen = false;
      try { alreadyOpen = typeof pop.matches === 'function' && pop.matches(':popover-open'); } catch { alreadyOpen = false; }
      if (!alreadyOpen) {
        try { topLayerPop.showPopover(); } catch { pop.removeAttribute('popover'); }
      }
    }
    const rect = state.anchorRect;
    if (rect) {
      const vw = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) && window.innerWidth > 0 ? window.innerWidth : 1200;
      const vh = typeof window !== 'undefined' && Number.isFinite(window.innerHeight) && window.innerHeight > 0 ? window.innerHeight : 800;
      const popW = Math.min(304, Math.max(220, vw - 16));
      const popH = state.tab === 'emoji' ? 384 : 232;
      const left = Math.max(8, Math.min(rect.left, vw - popW - 8));
      const openAbove = rect.bottom + 6 + popH > vh - 8 && rect.top - 6 - popH >= 8;
      const top = openAbove ? Math.max(8, rect.top - popH - 6) : Math.max(8, Math.min(vh - popH - 8, rect.bottom + 6));
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    }
    if (focusSearch && state.tab === 'emoji') {
      pop.querySelector<HTMLInputElement>('[data-icon-picker-search]')?.focus();
    }
  }

  /** 打开 Spotlight 风格 Quick Move 快速归档浮窗（支持单条会话或同项目多选批量归档）。 */
  openQuickMove(conversationIds: string[]): boolean {
    if (this.disposed || !conversationIds.length) return false;
    const all = this.sessions();
    const picked = conversationIds
      .map((id) => all.find((item) => item.conversationId === id))
      .filter((item): item is RankedSwitcherSession => Boolean(item));
    if (!picked.length) return false;
    const canonical = this.canonicalProject();
    const projectKeys = new Set(picked.map((item) => canonical(item.projectKey)).filter(Boolean));
    if (projectKeys.size !== 1) {
      this.status(cdpT('快速归档仅支持同一项目内的对话', 'Quick move requires chats from the same project'));
      return false;
    }
    const [projectKey] = [...projectKeys];
    const currentFolderId = picked.length === 1 ? (picked[0].folderId ?? null) : null;
    const title = picked.length === 1
      ? cdpT(`移动「${picked[0].title}」至分区`, `Move "${picked[0].title}" to folder`)
      : cdpT(`移动 ${picked.length} 条对话至分区`, `Move ${picked.length} chats to folder`);
    this.closeHeaderMenu(false);
    this.closeProjectStatusMenu(false);
    this.closeFolderActionMenu(false);
    this.closeIconPicker(false);
    this.quickMoveState = {
      conversationIds: picked.map((item) => item.conversationId),
      projectKey,
      title,
      currentFolderId,
      query: '',
      activeIndex: 0,
    };
    this.renderQuickMovePopover(true);
    return true;
  }

  private openQuickMoveFromContext(): boolean {
    if (this.sidebarViewMode !== 'tree') return false;
    if (this.selected.size > 1) return this.openQuickMove([...this.selected]);
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const focusedSession = (root?.activeElement as HTMLElement | null)?.closest?.<HTMLElement>('[data-session]')?.dataset.session;
    const singleSelected = this.selected.size === 1 ? [...this.selected][0] : '';
    const targetId = focusedSession || singleSelected || this.resolveActiveConversationId();
    if (!targetId) {
      this.status(cdpT('请先选中或打开一条对话再快速归档', 'Select or open a chat first to quick move'));
      return false;
    }
    return this.openQuickMove([targetId]);
  }

  private quickMoveCandidates(): Array<{ id: string | null; label: string; color: string; projectKey: string; isCurrent: boolean }> {
    const state = this.quickMoveState;
    if (!state) return [];
    const canonical = this.canonicalProject();
    const folders = (this.taxonomy()?.folders ?? []).filter((f) => canonical(f.projectKey) === state.projectKey);
    const parentMap = safeFolderParents(folders).parents;
    const byParent = new Map<string, ProjectFolderNode[]>();
    for (const f of folders) {
      const parent = parentMap.get(f.id) ?? '';
      const list = byParent.get(parent);
      if (list) list.push(f);
      else byParent.set(parent, [f]);
    }
    const all: Array<{ id: string | null; label: string; color: string; projectKey: string; isCurrent: boolean }> = [];
    const visited = new Set<string>();
    const orderedWalk = (parentId: string, prefix: string, depth: number) => {
      if (depth > 32) return;
      const children = (byParent.get(parentId) ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      for (const child of children) {
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        const label = prefix ? `${prefix} / ${child.name}` : child.name;
        const color = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(child.color ?? '') ? child.color! : 'var(--ap-blue)';
        all.push({ id: child.id, label, color, projectKey: child.projectKey, isCurrent: state.currentFolderId === child.id });
        orderedWalk(child.id, label, depth + 1);
      }
    };
    orderedWalk('', '', 0);
    all.push({ id: null, label: cdpT('未分组', 'Ungrouped'), color: 'var(--ap-label-2)', projectKey: state.projectKey, isCurrent: state.currentFolderId === null });
    const q = state.query.trim().toLowerCase();
    return q ? all.filter((item) => item.label.toLowerCase().includes(q)) : all;
  }

  private renderQuickMovePopover(focusInput = false): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const panel = root?.querySelector<HTMLElement>('.tree-panel');
    if (!root || !panel) return;
    const state = this.quickMoveState;
    if (!state || this.sidebarViewMode !== 'tree') {
      root.querySelector('.quick-move-pop')?.remove();
      return;
    }
    const candidates = this.quickMoveCandidates();
    if (candidates.length) state.activeIndex = Math.max(0, Math.min(state.activeIndex, candidates.length - 1));
    else state.activeIndex = 0;
    let pop = root.querySelector<HTMLElement>('.quick-move-pop');
    if (!pop) {
      pop = document.createElement('div');
      pop.className = 'quick-move-pop';
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-label', state.title);
      pop.innerHTML = `<div class="qm-head"><span class="qm-title"></span><kbd>Esc</kbd></div><input class="qm-input" data-quick-move-input placeholder="${escapeHtml(cdpT('输入目标分区名称…', 'Filter target folders...'))}" aria-label="${escapeHtml(cdpT('搜索目标分区', 'Filter target folders'))}"><div class="qm-list" role="listbox"></div>`;
      panel.appendChild(pop);
    }
    pop.querySelector('.qm-title')!.textContent = state.title;
    const input = pop.querySelector<HTMLInputElement>('[data-quick-move-input]')!;
    if (input.value !== state.query) input.value = state.query;
    const list = pop.querySelector<HTMLElement>('.qm-list')!;
    list.innerHTML = candidates.length
      ? candidates.map((item, idx) => {
          const ico = item.id === null ? spaceIcon('tray', 14) : spaceIcon('folder', 14);
          return `<button type="button" class="qm-item" role="option" data-quick-move-folder="${escapeHtml(item.id ?? '')}" data-qm-index="${idx}" aria-selected="${idx === state.activeIndex}"><span class="qm-item-ico" style="color:${item.color}">${ico}</span><span class="qm-item-name">${escapeHtml(item.label)}</span>${item.isCurrent ? `<span class="qm-item-tag">${escapeHtml(cdpT('当前', 'Current'))}</span>` : ''}</button>`;
        }).join('')
      : `<div class="qm-empty">${escapeHtml(cdpT('没有匹配的分区', 'No matching folders'))}</div>`;
    if (focusInput) input.focus();
  }

  private closeQuickMove(restoreFocus = false): void {
    if (!this.quickMoveState) return;
    const targetSessionId = this.quickMoveState.conversationIds[0];
    this.quickMoveState = null;
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    root?.querySelector('.quick-move-pop')?.remove();
    if (restoreFocus && targetSessionId) {
      [...(root?.querySelectorAll<HTMLElement>('[data-session]') ?? [])].find((el) => el.dataset.session === targetSessionId)?.focus();
    }
  }

  private commitQuickMove(folderId: string | null): void {
    const state = this.quickMoveState;
    if (!state) return;
    const targetFolder = folderId ? this.taxonomy()?.folders.find((f) => f.id === folderId) : undefined;
    const projectKey = targetFolder?.projectKey ?? state.projectKey;
    const targetName = targetFolder?.name ?? cdpT('未分组', 'Ungrouped');
    const ids = [...state.conversationIds];
    this.closeQuickMove(false);
    if (this.selected.size > 1) {
      this.selected.clear();
      this.selectionAnchor = null;
      this.batchDeleteConfirmOpen = false;
      this.paintTreeSelection();
    }
    this.status(cdpT(`已归档至「${targetName}」`, `Moved to "${targetName}"`));
    if (this.options.onDropAction) {
      this.run(async () => {
        await this.options.onDropAction!({ type: 'move_sessions', conversationIds: ids, folderId, projectKey });
        if (!this.disposed) await this.options.onRequestRefresh?.();
      });
    }
  }

  private releaseTreePointer(afterClick = false): void {
    this.treePointerActive = false;
    if (this.treePointerReleaseTimer !== null) clearTimeout(this.treePointerReleaseTimer);
    this.treePointerReleaseTimer = null;
    if (!this.treeRenderPending || this.disposed) return;
    // pointerup 先于原生 click；等同一轮点击完成再补绘，不能在松手时销毁点击目标。
    if (afterClick) this.treePointerReleaseTimer = setTimeout(() => {
      this.treePointerReleaseTimer = null;
      if (!this.disposed) this.renderSidebarTree();
    }, 0);
    else this.renderSidebarTree();
  }

  private syncTreeFilterOpenState(scrollTop = 0): number | null {
    const active = this.hasActiveTreeFilter();
    if (active && !this.treeFilterOpenState) {
      // 筛选默认展开，手动操作只在本轮筛选中生效；退出后恢复折叠、聚焦与滚动快照。
      this.treeFilterOpenState = {
        closedFolders: new Set(this.closedFolders),
        projectOpen: new Map(this.projectOpen),
        ungroupedClosed: new Set(this.ungroupedClosed),
        focusedFolder: this.focusedFolder ? { ...this.focusedFolder } : null,
        scrollTop,
        activeId: this.resolveActiveConversationId()
      };
      this.closedFolders = new Set();
      this.projectOpen = new Map();
      this.ungroupedClosed = new Set();
      this.focusedFolder = null;
      return null;
    }
    if (!active && this.treeFilterOpenState) {
      const saved = this.treeFilterOpenState;
      this.closedFolders = saved.closedFolders;
      this.projectOpen = saved.projectOpen;
      this.ungroupedClosed = saved.ungroupedClosed;
      this.focusedFolder = saved.focusedFolder;
      this.treeFilterOpenState = null;
      const currentActiveId = this.resolveActiveConversationId();
      const activeChanged = Boolean(currentActiveId && currentActiveId !== saved.activeId);
      if (activeChanged && this.focusedFolder) {
        const activeSession = this.findSession(currentActiveId);
        const canonical = this.canonicalProject();
        const inSameProject = activeSession && canonical(activeSession.projectKey) === this.focusedFolder.projectKey;
        let inFocusedFolder = false;
        if (inSameProject && activeSession) {
          if (this.focusedFolder.folderId === null) {
            inFocusedFolder = !activeSession.folderId;
          } else {
            const byId = new Map((this.taxonomy()?.folders ?? []).map((f) => [f.id, f]));
            let cur = activeSession.folderId;
            const seen = new Set<string>();
            while (cur && !seen.has(cur)) {
              if (cur === this.focusedFolder.folderId) { inFocusedFolder = true; break; }
              seen.add(cur);
              cur = byId.get(cur)?.parentId ?? null;
            }
          }
        }
        if (!inFocusedFolder) this.focusedFolder = null;
      }
      // 退出全局筛选后，仍激活项目行状态快筛的项目继续保持展开，并先补存原折叠态以防后续清除时丢失。
      if (this.projectStatusFilters.size) {
        const canonical = this.canonicalProject();
        for (const projectKey of this.projectStatusFilters.keys()) {
          this.captureProjectOpenState(projectKey);
          this.expandProjectForStatusFilter(projectKey, canonical);
        }
      }
      return activeChanged ? null : saved.scrollTop;
    }
    return null;
  }

  private sidebarFolderHtml(
    group: SidebarProjectGroup,
    hideEmptyUngrouped = false,
    keywords: readonly string[] = [],
    rawGroup?: SidebarProjectGroup
  ): string {
    const output: string[] = [];
    const canReorder = Boolean(this.options.onMoveFolder || this.options.onReorderFolders || this.options.onDropAction);
    const draggableFolder = this.options.dragDropEnabled !== false && canReorder;
    const isFiltering = this.hasActiveTreeFilter() || Boolean(this.projectStatusFilters.get(group.projectKey)?.size);
    const focusedFolderId = this.focusedFolder && this.focusedFolder.projectKey === group.projectKey
      ? this.focusedFolder.folderId
      : undefined;
    const isFocusedProject = focusedFolderId !== undefined;
    const rawTotalById = new Map<string, number>();
    if (rawGroup) {
      const rawStack = [...rawGroup.tree.roots];
      while (rawStack.length) {
        const r = rawStack.pop()!;
        rawTotalById.set(r.id, r.totalSessionCount);
        rawStack.push(...r.children);
      }
    }
    const projectAttr = escapeHtml(group.projectKey);
    const stack: Array<{ node: ProjectFolderTreeNode; depth: number } | string> =
      [...group.tree.roots].reverse().map((node) => ({ node, depth: 0 }));
    while (stack.length) {
      const item = stack.pop()!;
      if (typeof item === 'string') { output.push(item); continue; }
      const { node: entry, depth } = item;
      const isEmptyLeaf = entry.totalSessionCount === 0 && entry.children.length === 0;
      if (isEmptyLeaf && !this.showEmptyFolders && !isFiltering && !isFocusedProject) continue;
      const id = escapeHtml(entry.id);
      const parentAttr = escapeHtml(entry.parentId ?? '');
      const hasCustomColor = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(entry.color ?? '');
      const colorStyle = hasCustomColor ? ` style="color:${entry.color!}"` : '';
      const customIcon = entry.icon?.trim() ?? '';
      const vectorIcon = customIcon ? BUILTIN_FOLDER_SVG_ICONS.find((v) => v.key === customIcon) : undefined;
      const isFocusedHere = depth === 0 && focusedFolderId === entry.id;
      const open = depth === 0
        ? (isFocusedHere ? true : !this.closedFolders.has(entry.id))
        : (isEmptyLeaf ? false : !this.closedFolders.has(entry.id));
      const menuOpen = this.folderActionMenuState?.folderId === entry.id;
      const nameHtml = keywords.length ? highlightTreeText(entry.name, keywords) : escapeHtml(entry.name);
      const iconTip = escapeHtml(cdpT(`点击更改「${entry.name}」图标或颜色`, `Click to change icon or color for ${entry.name}`));
      const triggerAttrs = `data-icon-picker-kind="folder" data-folder-id="${id}" data-project="${projectAttr}" aria-label="${iconTip}" title="${iconTip}"`;
      const newChatBtn = `<button type="button" data-tree-action="new-session" data-folder-id="${id}" data-project="${projectAttr}" data-folder-name="${escapeHtml(entry.name)}" aria-label="${escapeHtml(cdpT(`在此分区新建会话 ${entry.name}`, `New chat in ${entry.name}`))}" title="${escapeHtml(cdpT('在此分区新建对话', 'New chat here'))}" ${this.options.onNewSession ? '' : 'disabled'}>${spaceIcon('chatPlus', 13)}</button>`;
      const moreBtn = `<button type="button" data-tree-action="folder-menu" data-folder-id="${id}" aria-haspopup="menu" aria-expanded="${menuOpen}" aria-label="${escapeHtml(cdpT(`更多分区操作与标签色 ${entry.name}`, `Folder actions & tag color for ${entry.name}`))}" title="${escapeHtml(cdpT('更多操作与标签色', 'More actions & color'))}">${spaceIcon('ellipsisCircle', 14)}</button>`;
      const displayCount = isFiltering ? entry.totalSessionCount : (rawTotalById.get(entry.id) ?? entry.totalSessionCount);
      const displayCountTitle = displayCount > 999 ? ` title="${escapeHtml(cdpT(`共 ${displayCount} 条会话`, `${displayCount} chats`))}"` : '';
      const rawPrompt = entry.customPrompt?.trim() ?? '';
      const promptPreview = rawPrompt.length > 100 ? `${rawPrompt.slice(0, 100)}…` : rawPrompt;
      const promptBadgeHtml = rawPrompt
        ? `<button type="button" class="folder-prompt-badge" data-tree-action="edit-prompt" data-folder-id="${id}" aria-label="${escapeHtml(cdpT(`编辑「${entry.name}」分区提示词`, `Edit prompt for ${entry.name}`))}" title="${escapeHtml(cdpT(`分区提示词（点击编辑）：${promptPreview}`, `Folder prompt (click to edit): ${promptPreview}`))}">${spaceIcon('spark', 11)}</button>`
        : '';
      if (depth === 0) {
        const symbolInner = vectorIcon
          ? ptIcon(vectorIcon.iconName, 17)
          : customIcon
            ? `<span class="pt-symbol-emoji" aria-hidden="true">${escapeHtml(customIcon)}</span>`
            : `<span class="folder-icons"${colorStyle}>${ptIcon('ptFolder', 17, 'folder-closed')}${ptIcon('ptFolderOpen', 17, 'folder-open')}</span>`;
        const symbolColor = vectorIcon ? ` style="color:${hasCustomColor ? entry.color! : vectorIcon.defaultColor}"` : '';
        const symbolHtml = `<span class="pt-symbol node-icon-trigger folder-icon-trigger" role="button" tabindex="-1" ${triggerAttrs}${symbolColor}>${symbolInner}</span>`;
        const focusTip = isFocusedHere
          ? cdpT('显示所有分区', 'Show all folders')
          : cdpT(`只看「${entry.name}」`, `Only "${entry.name}"`);
        const focusBtn = `<button type="button" class="pt-focus-btn" data-tree-action="focus-folder" data-folder-id="${id}" data-project="${projectAttr}" aria-pressed="${isFocusedHere}" aria-label="${escapeHtml(focusTip)}" title="${escapeHtml(focusTip)}">${ptIcon('ptFocus', 15)}</button>`;
        const headingRightHtml = isFocusedHere
          ? `<button type="button" class="pt-focus-exit" data-tree-action="focus-folder" data-folder-id="${id}" data-project="${projectAttr}" aria-pressed="true" aria-label="${escapeHtml(focusTip)}" title="${escapeHtml(focusTip)}">${ptIcon('ptBack', 14)}<span>${escapeHtml(focusTip)}</span></button>`
          : `<span class="tree-actions">${newChatBtn}${moreBtn}${focusBtn}</span>${ptIcon('ptDown', 16, 'tree-chevron')}`;
        output.push(
          `<details class="folder pt-section" data-folder-node="${id}" data-parent-id="${parentAttr}" data-depth="0" data-empty="${isEmptyLeaf}"${isFocusedHere ? ' data-focused="true"' : ''} data-rendered-open="${open}" ${open ? 'open' : ''}>`
            + `<summary class="pt-heading${isFocusedHere ? ' pt-focused-heading' : ''}" tabindex="0" data-has-actions="true" data-drop-kind="folder" data-folder="${id}" data-parent-id="${parentAttr}" data-project="${projectAttr}" draggable="${draggableFolder}">`
            + `${symbolHtml}<span class="folder-name" title="${escapeHtml(entry.name)}">${nameHtml}</span>${promptBadgeHtml}<span class="count"${displayCountTitle}>${formatCompactCount(displayCount)}</span>`
            + `${headingRightHtml}</summary>`
        );
      } else {
        const subIconInner = vectorIcon
          ? ptIcon(vectorIcon.iconName, 15)
          : customIcon
            ? `<span class="folder-emoji-icon" aria-hidden="true">${escapeHtml(customIcon)}</span>`
            : `<span class="folder-icons"${colorStyle}>${ptIcon('ptFolder', 15, 'folder-closed')}${ptIcon('ptFolderOpen', 15, 'folder-open')}</span>`;
        const subIconColor = vectorIcon ? ` style="color:${hasCustomColor ? entry.color! : vectorIcon.defaultColor}"` : '';
        const subIconHtml = `<span class="pt-sub-icon node-icon-trigger folder-icon-trigger" role="button" tabindex="-1" ${triggerAttrs}${subIconColor}>${subIconInner}</span>`;
        const subTitleAttr = isEmptyLeaf
          ? cdpT(`${entry.name}（空分区）`, `${entry.name} (Empty folder)`)
          : entry.name;
        output.push(
          `<details class="folder pt-sub-node" data-folder-node="${id}" data-parent-id="${parentAttr}" data-depth="${depth}" data-empty="${isEmptyLeaf}" style="--depth:${Math.min(depth, 5)}" data-rendered-open="${open}" ${open ? 'open' : ''}>`
            + `<summary class="pt-sub" tabindex="0" data-has-actions="true" data-drop-kind="folder" data-folder="${id}" data-parent-id="${parentAttr}" data-project="${projectAttr}" draggable="${draggableFolder}" title="${escapeHtml(subTitleAttr)}">`
            + `${subIconHtml}<span class="folder-name" title="${escapeHtml(entry.name)}">${nameHtml}</span>${promptBadgeHtml}<span class="count"${displayCountTitle}>${formatCompactCount(displayCount)}</span>`
            + `<span class="tree-actions">${newChatBtn}${moreBtn}</span>${ptIcon('ptDown', 16, 'tree-chevron')}</summary>`
        );
      }
      if (isFocusedHere && !isFiltering && this.treeSortMode !== 'title' && entry.sessions.length > 0 && entry.children.length === 0) {
        output.push(this.renderByDaySessionsHtml(entry.sessions, `folder:${entry.id}`, keywords));
      } else {
        output.push(this.treeSessionsHtml(entry.sessions, `folder:${entry.id}`, keywords));
      }
      stack.push('</details>', ...[...entry.children].reverse().map((child) => ({ node: child, depth: depth + 1 })));
    }
    const isFocusedUngrouped = focusedFolderId === null;
    const showUngrouped = isFocusedUngrouped
      || group.tree.ungrouped.length > 0
      || (group.tree.roots.length === 0 && !hideEmptyUngrouped);
    if (showUngrouped) {
      const open = isFocusedUngrouped ? true : !this.ungroupedClosed.has(group.projectKey);
      const ungroupedLabel = cdpT('未分组', 'Ungrouped');
      const ungroupedNewAria = escapeHtml(cdpT(`在 ${group.label} 未分组新建会话`, `New ungrouped chat in ${group.label}`));
      const focusTip = isFocusedUngrouped
        ? cdpT('显示所有分区', 'Show all folders')
        : cdpT(`只看「${ungroupedLabel}」`, `Only "${ungroupedLabel}"`);
      const focusBtn = `<button type="button" class="pt-focus-btn" data-tree-action="focus-folder" data-folder-id="" data-project="${projectAttr}" aria-pressed="${isFocusedUngrouped}" aria-label="${escapeHtml(focusTip)}" title="${escapeHtml(focusTip)}">${ptIcon('ptFocus', 15)}</button>`;
      const ungroupedBody = isFocusedUngrouped && !isFiltering && this.treeSortMode !== 'title' && group.tree.ungrouped.length > 0
        ? this.renderByDaySessionsHtml(group.tree.ungrouped, `ungrouped:${group.projectKey}`, keywords)
        : this.treeSessionsHtml(group.tree.ungrouped, `ungrouped:${group.projectKey}`, keywords);
      const ungroupedRightHtml = isFocusedUngrouped
        ? `<button type="button" class="pt-focus-exit" data-tree-action="focus-folder" data-folder-id="" data-project="${projectAttr}" aria-pressed="true" aria-label="${escapeHtml(focusTip)}" title="${escapeHtml(focusTip)}">${ptIcon('ptBack', 14)}<span>${escapeHtml(focusTip)}</span></button>`
        : `<span class="tree-actions"><button type="button" data-tree-action="new-session" data-project="${projectAttr}" aria-label="${ungroupedNewAria}" title="${escapeHtml(cdpT('新建会话', 'New chat'))}" ${this.options.onNewSession ? '' : 'disabled'}>${spaceIcon('chatPlus', 13)}</button>${focusBtn}</span>${ptIcon('ptDown', 16, 'tree-chevron')}`;
      const ungroupedCount = group.tree.ungrouped.length;
      const ungroupedCountTitle = ungroupedCount > 999 ? ` title="${escapeHtml(cdpT(`共 ${ungroupedCount} 条会话`, `${ungroupedCount} chats`))}"` : '';
      output.push(
        `<details class="ungrouped pt-section" data-ungrouped="${projectAttr}" data-depth="0" data-empty="${ungroupedCount === 0}"${isFocusedUngrouped ? ' data-focused="true"' : ''} data-rendered-open="${open}" ${open ? 'open' : ''}>`
          + `<summary class="pt-heading${isFocusedUngrouped ? ' pt-focused-heading' : ''}" tabindex="0" data-has-actions="true" data-drop-kind="folder" data-folder="" data-project="${projectAttr}">`
          + `<span class="pt-symbol" aria-hidden="true">${ptIcon('ptTray', 17)}</span>`
          + `<span class="folder-name">${escapeHtml(ungroupedLabel)}</span><span class="count"${ungroupedCountTitle}>${formatCompactCount(ungroupedCount)}</span>`
          + `${ungroupedRightHtml}</summary>${ungroupedBody}</details>`
      );
    }
    return output.join('');
  }

  private batchDeleteConfirmOpen = false;

  private batchTargetFoldersForSelection(): { sameProject: boolean; projectKey: string; options: Array<{ id: string; label: string }> } {
    const canonical = this.canonicalProject();
    const picked = this.sessions().filter((s) => this.selected.has(s.conversationId));
    const projectKeys = new Set(picked.map((s) => canonical(s.projectKey)).filter(Boolean));
    if (projectKeys.size !== 1) return { sameProject: false, projectKey: '', options: [] };
    const [projectKey] = [...projectKeys];
    const folders = (this.taxonomy()?.folders ?? []).filter((f) => canonical(f.projectKey) === projectKey);
    const parentMap = safeFolderParents(folders).parents;
    const byParent = new Map<string, ProjectFolderNode[]>();
    for (const folder of folders) {
      const parent = parentMap.get(folder.id) ?? '';
      const list = byParent.get(parent);
      if (list) list.push(folder);
      else byParent.set(parent, [folder]);
    }
    const options: Array<{ id: string; label: string }> = [];
    const visited = new Set<string>();
    const walk = (parentId: string, prefix: string, depth: number) => {
      if (depth > 32) return;
      const children = (byParent.get(parentId) ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder || a.createdAtMs - b.createdAtMs);
      for (const child of children) {
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        const label = prefix ? `${prefix} / ${child.name}` : child.name;
        options.push({ id: child.id, label });
        walk(child.id, label, depth + 1);
      }
    };
    walk('', '', 0);
    return { sameProject: true, projectKey, options };
  }

  private paintTreeSelection(): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const section = root?.querySelector<HTMLElement>('.sidebar-tree');
    if (section) section.dataset.multiSelect = this.selected.size > 1 ? 'true' : 'false';
    const bar = root?.querySelector<HTMLElement>('.tree-selection');
    if (bar) {
      const show = this.selected.size > 1;
      bar.hidden = !show;
      if (!show) {
        this.batchDeleteConfirmOpen = false;
        bar.innerHTML = '';
        if (section && typeof section.style?.removeProperty === 'function') section.style.removeProperty('--selection-bar-h');
      } else {
        const count = this.selected.size;
        const { sameProject, projectKey, options } = this.batchTargetFoldersForSelection();
        const prevSelect = bar.querySelector<HTMLSelectElement>('[data-tree-batch-folder]')?.value ?? '';
        const folderOptionsHtml = [
          `<option value="">${escapeHtml(cdpT('未分组', 'Ungrouped'))}</option>`,
          ...options.map((opt) => `<option value="${escapeHtml(opt.id)}" ${prevSelect === opt.id ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`)
        ].join('');
        const moveRowHtml = sameProject
          ? `<div class="tree-selection-row"><select data-tree-batch-folder data-project="${escapeHtml(projectKey)}" aria-label="${escapeHtml(cdpT('选择目标分区', 'Target folder'))}">${folderOptionsHtml}</select><button type="button" class="batch-primary" data-tree-action="batch-move-folder">${escapeHtml(cdpT('移至分区', 'Move'))}</button></div>`
          : `<div class="tree-selection-row"><span style="color:var(--muted);font-size:10px">${escapeHtml(cdpT('已跨项目多选（移区仅支持同项目，支持直接永久删除）', 'Cross-project selection (move requires same project; delete supported)'))}</span></div>`;
        const confirmHtml = this.batchDeleteConfirmOpen
          ? `<div class="tree-delete-confirm"><span>${escapeHtml(cdpT(`确定永久删除这 ${count} 条对话？删除后不可恢复。`, `Permanently delete ${count} chats? This cannot be undone.`))}</span><div class="tree-delete-confirm-actions"><button type="button" data-tree-action="cancel-batch-delete">${escapeHtml(cdpT('取消', 'Cancel'))}</button><button type="button" class="batch-danger" data-tree-action="confirm-batch-delete">${escapeHtml(cdpT('确认永久删除', 'Delete Permanently'))}</button></div></div>`
          : '';
        bar.innerHTML = `<div class="tree-selection-row"><span class="tree-selection-count">${escapeHtml(cdpT(`已选 ${count} 条`, `${count} selected`))}</span><span class="tree-selection-spacer"></span>${this.options.onDeleteConversations ? `<button type="button" class="batch-danger" data-tree-action="prompt-batch-delete" title="${escapeHtml(cdpT('永久删除已选会话', 'Permanently delete selected chats'))}">${spaceIcon('trash', 11)}<span>${escapeHtml(cdpT('永久删除', 'Delete'))}</span></button>` : ''}<button type="button" data-tree-action="clear-selection">${escapeHtml(cdpT('取消', 'Cancel'))}</button></div>${moveRowHtml}${confirmHtml}`;
        if (section && typeof section.style?.setProperty === 'function') {
          const measuredH = Math.ceil(bar.getBoundingClientRect?.().height || bar.offsetHeight || (this.batchDeleteConfirmOpen ? 128 : 76));
          section.style.setProperty('--selection-bar-h', `${Math.max(60, measuredH)}px`);
        }
      }
    }
    for (const id of [SIDEBAR_TREE_HOST_ID, EDGE_DOCK_HOST_ID]) {
      for (const item of this.hosts.get(id)?.shadowRoot?.querySelectorAll<HTMLElement>('[data-session]') ?? []) {
        item.setAttribute('aria-selected', String(this.selected.has(item.dataset.session!)));
        item.setAttribute('aria-pressed', String(this.selected.has(item.dataset.session!)));
      }
    }
  }

  private getFolderVisibleLimit(scopeKey: string, pageSize = DEFAULT_FOLDER_PAGE_SIZE): number {
    const raw = this.folderVisibleLimits.get(scopeKey);
    return typeof raw === 'number' && Number.isFinite(raw) && raw >= pageSize
      ? Math.floor(raw)
      : pageSize;
  }

  private renderFolderPagerHtml(
    scopeKey: string,
    shownCount: number,
    totalCount: number,
    hiddenTopCount: number,
    totalTopCount: number,
    currentLimit: number,
    pageSize = DEFAULT_FOLDER_PAGE_SIZE
  ): string {
    if (totalTopCount <= pageSize) return '';
    const scopeAttr = escapeHtml(scopeKey);
    const hiddenSessionCount = Math.max(0, totalCount - shownCount);
    if (hiddenTopCount > 0) {
      const nextStep = Math.min(pageSize, hiddenTopCount);
      const moreLabel = cdpT(`查看剩余 ${hiddenSessionCount} 条`, `Show ${hiddenSessionCount} more`);
      const moreTitle = cdpT(`再展开 ${nextStep} 条对话（共剩余 ${hiddenSessionCount} 条）`, `Load ${nextStep} more (${hiddenSessionCount} hidden)`);
      const showAllBtn = hiddenTopCount > pageSize
        ? `<button type="button" class="pager-sub-btn" data-tree-action="folder-show-all" data-page-scope="${scopeAttr}" data-page-total="${totalTopCount}" data-page-step="${pageSize}" title="${escapeHtml(cdpT(`展开剩余全部 ${hiddenSessionCount} 条对话`, `Show all ${hiddenSessionCount} hidden chats`))}">${escapeHtml(cdpT('全部', 'All'))}</button>`
        : '';
      const collapseBtn = currentLimit > pageSize
        ? `<button type="button" class="pager-sub-btn" data-tree-action="folder-collapse-more" data-page-scope="${scopeAttr}" data-page-step="${pageSize}" title="${escapeHtml(cdpT(`收起至前 ${pageSize} 条`, `Collapse to top ${pageSize}`))}">${escapeHtml(cdpT('收起', 'Less'))}</button>`
        : '';
      return `<div class="tree-folder-pager" data-folder-pager="${scopeAttr}" data-shown="${shownCount}" data-total="${totalCount}"><button type="button" class="pager-more-btn" data-tree-action="folder-show-more" data-page-scope="${scopeAttr}" data-page-total="${totalTopCount}" data-page-step="${pageSize}" title="${escapeHtml(moreTitle)}"><span>${escapeHtml(moreLabel)}</span>${ptIcon('ptDown', 13, 'pager-chev')}</button>${showAllBtn}${collapseBtn}<span class="pager-progress">${shownCount}/${totalCount}</span></div>`;
    }
    if (currentLimit > pageSize) {
      return `<div class="tree-folder-pager" data-folder-pager="${scopeAttr}" data-shown="${totalCount}" data-total="${totalCount}"><button type="button" class="pager-sub-btn" data-tree-action="folder-collapse-more" data-page-scope="${scopeAttr}" data-page-step="${pageSize}" title="${escapeHtml(cdpT(`收起至默认前 ${pageSize} 条对话`, `Collapse to top ${pageSize} chats`))}">${escapeHtml(cdpT(`收起至前 ${pageSize} 条`, `Collapse to top ${pageSize}`))}</button><span class="pager-progress">${totalCount}/${totalCount}</span></div>`;
    }
    return '';
  }

  private collectTreeSessions(tree: ProjectFolderTreeResult): RankedSwitcherSession[] {
    const out: RankedSwitcherSession[] = [];
    const seen = new Set<string>();
    const append = (list: readonly RankedSwitcherSession[]) => {
      for (const session of list) {
        if (seen.has(session.conversationId)) continue;
        seen.add(session.conversationId);
        out.push(session);
      }
    };
    const stack = [...tree.roots].reverse();
    while (stack.length) {
      const node = stack.pop()!;
      append(node.sessions);
      for (let i = node.children.length - 1; i >= 0; i -= 1) stack.push(node.children[i]);
    }
    append(tree.ungrouped);
    return out;
  }

  private orderFlatListSessions(sessions: RankedSwitcherSession[], theme: Layer2SurfacePalette): RankedSwitcherSession[] {
    if (this.fifoStableOrder || this.treeSortMode === 'title') {
      return this.orderTreeSessions(sessions);
    }
    const livePriority = (session: RankedSwitcherSession): number => {
      const visual = resolveSessionStatusVisual(session.state, theme);
      if (visual.state === 'running') return 0;
      if (visual.kind === 'waiting' || visual.kind === 'error') return 1;
      return 2;
    };
    return [...sessions].sort((a, b) => {
      const pa = livePriority(a);
      const pb = livePriority(b);
      if (pa !== pb) return pa - pb;
      return (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
    });
  }

  private renderFlatListHtml(sessions: RankedSwitcherSession[], keywords: readonly string[] = []): string {
    const nowMs = Date.now();
    const theme = this.currentTheme();
    const orderedSessions = this.orderFlatListSessions(sessions, theme);
    const titleById = new Map<string, string>();
    for (const s of this.data.sessions ?? []) titleById.set(s.conversationId, s.title);
    for (const s of orderedSessions) titleById.set(s.conversationId, s.title);

    const scopeKey = 'flat-list';
    const limit = this.getFolderVisibleLimit(scopeKey, DEFAULT_FLAT_LIST_PAGE_SIZE);
    const visibleSessions = orderedSessions.slice(0, limit);
    const hiddenCount = Math.max(0, orderedSessions.length - visibleSessions.length);
    const groupByDay = !this.fifoStableOrder && this.treeSortMode !== 'title';

    let prevGroup = '';
    const chunks: string[] = [];
    for (const session of visibleSessions) {
      const visual = resolveSessionStatusVisual(session.state, theme);
      const isLive = visual.state === 'running' || visual.kind === 'waiting' || visual.kind === 'error';
      const display = formatSessionTimeDisplay(session.updatedAtMs, nowMs);
      if (groupByDay) {
        const groupLabel = isLive ? cdpT('今天', 'Today') : sessionDateGroupLabel(session.updatedAtMs, nowMs);
        if (groupLabel !== prevGroup) {
          chunks.push(`<div class="pt-date">${escapeHtml(groupLabel)}</div>`);
          prevGroup = groupLabel;
        }
      }
      const parentTitle = session.forkedFromConversationId ? titleById.get(session.forkedFromConversationId) : undefined;
      const hideDate = groupByDay && !isLive && isRepeatableDateDisplay(display);
      chunks.push(this.rowHtml(session, this.selected.has(session.conversationId), undefined, true, { parentTitle }, { repeatDate: hideDate, keywords }));
    }
    const pagerHtml = this.renderFolderPagerHtml(scopeKey, visibleSessions.length, orderedSessions.length, hiddenCount, orderedSessions.length, limit, DEFAULT_FLAT_LIST_PAGE_SIZE);
    return `<div class="pt-alt">${chunks.join('')}${pagerHtml}</div>`;
  }

  private orderTreeSessions(sessions: RankedSwitcherSession[]): RankedSwitcherSession[] {
    if (this.fifoStableOrder) {
      return [...sessions].sort((a, b) => {
        const ra = this.fifoRankMap.get(a.conversationId);
        const rb = this.fifoRankMap.get(b.conversationId);
        if (ra !== undefined && rb !== undefined) return ra - rb;
        if (ra !== undefined) return -1;
        if (rb !== undefined) return 1;
        return 0;
      });
    }
    if (this.treeSortMode === 'recent') {
      return [...sessions].sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
    }
    if (this.treeSortMode === 'title') {
      return [...sessions].sort((a, b) => a.title.localeCompare(b.title, isCdpEnglish() ? 'en' : 'zh-Hans-CN'));
    }
    return sessions;
  }

  private renderByDaySessionsHtml(sessions: RankedSwitcherSession[], scopeKey?: string, keywords: readonly string[] = []): string {
    const nowMs = Date.now();
    const theme = this.currentTheme();
    const orderedSessions = this.orderFlatListSessions(sessions, theme);
    const titleById = new Map<string, string>();
    for (const s of this.data.sessions ?? []) titleById.set(s.conversationId, s.title);
    for (const s of orderedSessions) titleById.set(s.conversationId, s.title);

    const limit = scopeKey ? this.getFolderVisibleLimit(scopeKey) : orderedSessions.length;
    const visibleSessions = scopeKey ? orderedSessions.slice(0, limit) : orderedSessions;
    const hiddenCount = Math.max(0, orderedSessions.length - visibleSessions.length);
    const groupByDay = !this.fifoStableOrder && this.treeSortMode !== 'title';

    let prevGroup = '';
    const chunks: string[] = [];
    for (const session of visibleSessions) {
      const visual = resolveSessionStatusVisual(session.state, theme);
      const isLive = visual.state === 'running' || visual.kind === 'waiting' || visual.kind === 'error';
      const display = formatSessionTimeDisplay(session.updatedAtMs, nowMs);
      if (groupByDay) {
        const groupLabel = isLive ? cdpT('今天', 'Today') : sessionDateGroupLabel(session.updatedAtMs, nowMs);
        if (groupLabel !== prevGroup) {
          chunks.push(`<div class="pt-date">${escapeHtml(groupLabel)}</div>`);
          prevGroup = groupLabel;
        }
      }
      const parentTitle = session.forkedFromConversationId ? titleById.get(session.forkedFromConversationId) : undefined;
      // 按日分组时，非今日（昨天/2天前/MM/DD）已由上方日期眉标交代；开启「合并重复日期」时弱隐行尾重复日期，悬停/聚焦/当前行仍显露。
      const hideDate = groupByDay && !isLive && isRepeatableDateDisplay(display);
      chunks.push(this.rowHtml(session, this.selected.has(session.conversationId), undefined, true, { parentTitle }, { repeatDate: hideDate, keywords }));
    }
    const pagerHtml = scopeKey
      ? this.renderFolderPagerHtml(scopeKey, visibleSessions.length, orderedSessions.length, hiddenCount, orderedSessions.length, limit)
      : '';
    return `<div class="pt-byday">${chunks.join('')}${pagerHtml}</div>`;
  }

  private treeSessionsHtml(sessions: RankedSwitcherSession[], scopeKey?: string, keywords: readonly string[] = []): string {
    const orderedSessions = this.orderTreeSessions(sessions);
    const nowMs = Date.now();
    const theme = this.currentTheme();
    const titleById = new Map<string, string>();
    for (const s of this.data.sessions ?? []) titleById.set(s.conversationId, s.title);
    for (const s of orderedSessions) titleById.set(s.conversationId, s.title);

    const forkTreeEnabled = this.options.sidebarForkTreeEnabled !== false;
    if (!forkTreeEnabled) {
      const limit = scopeKey ? this.getFolderVisibleLimit(scopeKey) : orderedSessions.length;
      const visibleSessions = scopeKey ? orderedSessions.slice(0, limit) : orderedSessions;
      const hiddenCount = Math.max(0, orderedSessions.length - visibleSessions.length);
      let prevDateText = '';
      const rowsHtml = visibleSessions.map((session) => {
        const visual = resolveSessionStatusVisual(session.state, theme);
        const isLive = visual.state === 'running' || visual.kind === 'waiting' || visual.kind === 'error';
        const display = formatSessionTimeDisplay(session.updatedAtMs, nowMs);
        const repeatable = !isLive && isRepeatableDateDisplay(display);
        const repeatDate = repeatable && prevDateText === display.text;
        prevDateText = repeatable ? display.text : '';
        const parentTitle = session.forkedFromConversationId ? titleById.get(session.forkedFromConversationId) : undefined;
        return this.rowHtml(session, this.selected.has(session.conversationId), undefined, true, { parentTitle }, { repeatDate, keywords });
      }).join('');
      const pagerHtml = scopeKey
        ? this.renderFolderPagerHtml(scopeKey, visibleSessions.length, orderedSessions.length, hiddenCount, orderedSessions.length, limit)
        : '';
      return rowsHtml + pagerHtml;
    }

    // 在同一容器内按父子关系构建分支谱系树（带环防护）；父会话不在当前容器时子分支独立展示并保留 ⑂ / /btw 溯源标。
    const sessionById = new Map(orderedSessions.map((s) => [s.conversationId, s]));
    const childrenByParent = new Map<string, RankedSwitcherSession[]>();
    const nestedIds = new Set<string>();
    const createsCycle = (childId: string, parentId: string): boolean => {
      let cur: string | undefined = parentId;
      const seen = new Set<string>([childId]);
      let guard = 0;
      while (cur && guard < 12) {
        if (seen.has(cur)) return true;
        seen.add(cur);
        cur = sessionById.get(cur)?.forkedFromConversationId;
        guard += 1;
      }
      return false;
    };
    for (const session of orderedSessions) {
      const pid = session.forkedFromConversationId;
      if (pid && pid !== session.conversationId && sessionById.has(pid) && !createsCycle(session.conversationId, pid)) {
        const list = childrenByParent.get(pid) ?? [];
        list.push(session);
        childrenByParent.set(pid, list);
        nestedIds.add(session.conversationId);
      }
    }

    const countBranchSize = (sessionId: string, depth = 0): number => {
      if (depth >= 6) return 1;
      const children = childrenByParent.get(sessionId) ?? [];
      let total = 1;
      for (const child of children) total += countBranchSize(child.conversationId, depth + 1);
      return total;
    };

    const topLevelSessions = orderedSessions.filter((s) => !nestedIds.has(s.conversationId));
    const limit = scopeKey ? this.getFolderVisibleLimit(scopeKey) : topLevelSessions.length;
    const visibleTop = scopeKey ? topLevelSessions.slice(0, limit) : topLevelSessions;
    const hiddenTopCount = Math.max(0, topLevelSessions.length - visibleTop.length);

    const renderBranch = (session: RankedSwitcherSession, nested: boolean, depth: number, repeatDate: boolean): string => {
      const children = depth < 6 ? (childrenByParent.get(session.conversationId) ?? []) : [];
      const collapsed = children.length > 0 && this.collapsedForkParents.has(session.conversationId);
      const parentTitle = session.forkedFromConversationId ? titleById.get(session.forkedFromConversationId) : undefined;
      const row = this.rowHtml(session, this.selected.has(session.conversationId), undefined, true, {
        childCount: children.length,
        collapsed,
        parentTitle,
        nested
      }, { repeatDate, keywords });
      if (!children.length || collapsed) return row;
      const childrenHtml = children.map((child) => renderBranch(child, true, depth + 1, false)).join('');
      return `${row}<div class="tree-fork-children" data-fork-group-of="${escapeHtml(session.conversationId)}">${childrenHtml}</div>`;
    };

    let shownSessionCount = 0;
    let prevDateText = '';
    const chunks: string[] = [];
    for (const session of visibleTop) {
      shownSessionCount += countBranchSize(session.conversationId, 0);
      const visual = resolveSessionStatusVisual(session.state, theme);
      const isLive = visual.state === 'running' || visual.kind === 'waiting' || visual.kind === 'error';
      const display = formatSessionTimeDisplay(session.updatedAtMs, nowMs);
      const repeatable = !isLive && isRepeatableDateDisplay(display);
      const repeatDate = repeatable && prevDateText === display.text;
      const hasOpenChildren = (childrenByParent.get(session.conversationId)?.length ?? 0) > 0 && !this.collapsedForkParents.has(session.conversationId);
      prevDateText = repeatable && !hasOpenChildren ? display.text : '';
      chunks.push(renderBranch(session, false, 0, repeatDate));
    }
    const pagerHtml = scopeKey
      ? this.renderFolderPagerHtml(scopeKey, shownSessionCount, orderedSessions.length, hiddenTopCount, topLevelSessions.length, limit)
      : '';
    return chunks.join('') + pagerHtml;
  }

  private onTreeContextMenu(event: MouseEvent): void {
    if (event.shiftKey) return;
    const target = event.target as Element | null;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('input,textarea')) return;
    if (target.closest('.pt-pop,.project-status-menu,.folder-action-menu,.quick-move-pop,.icon-picker-pop')) { event.preventDefault(); event.stopPropagation(); return; }
    const projHeaderBtn = target.closest<HTMLElement>('.pt-project');
    if (projHeaderBtn) {
      const scope = this.getProjectScope();
      if (scope && scope !== 'all' && this.options.onOpenProjectContextMenu) {
        const projLabel = resolveProjectDisplayName(scope, this.projectLabels());
        const projStyle = this.resolveProjectStyle(scope);
        event.preventDefault(); event.stopPropagation();
        this.run(() => this.options.onOpenProjectContextMenu?.({
          projectKey: scope,
          projectLabel: projLabel,
          ...(projStyle.rawColor ? { color: projStyle.rawColor } : {}),
          ...(projStyle.icon ? { icon: projStyle.icon } : {}),
          clientX: event.clientX,
          clientY: event.clientY
        }));
      }
      return;
    }
    const item = target.closest<HTMLElement>('[data-session]');
    if (item) {
      const session = this.findSession(item.dataset.session!);
      if (!session || !this.options.onOpenSessionContextMenu) return;
      event.preventDefault(); event.stopPropagation();
      const useBatch = this.selected.size > 1 && this.selected.has(session.conversationId);
      const selectedSessions = useBatch ? this.sessions().filter((s) => this.selected.has(s.conversationId)) : [];
      this.run(() => this.options.onOpenSessionContextMenu?.({
        conversationId: session.conversationId,
        title: session.title,
        ...(selectedSessions.length > 1
          ? {
              selectedConversationIds: selectedSessions.map((s) => s.conversationId),
              selectedTitles: selectedSessions.map((s) => s.title)
            }
          : {}),
        clientX: event.clientX,
        clientY: event.clientY
      }));
      return;
    }
    const folderDetails = target.closest<HTMLElement>('details[data-folder-node]');
    if (folderDetails) {
      const folderId = folderDetails.dataset.folderNode ?? '';
      const folderSummary = folderDetails.querySelector<HTMLElement>(':scope > summary');
      const folderObj = this.taxonomy()?.folders.find((folder) => folder.id === folderId);
      const folderName = folderObj?.name ?? folderSummary?.querySelector('.folder-name')?.textContent ?? '';
      const projectKey = folderSummary?.dataset.project ?? folderDetails.closest<HTMLElement>('details[data-project-group]')?.dataset.projectGroup ?? '';
      const siblingInfo = this.siblingFolderIdsFor(folderId);
      const moveTargets = this.options.onMoveFolder ? this.moveFolderTargetOptions(folderId) : [];
      if (folderId) {
        event.preventDefault(); event.stopPropagation();
        const safeFolderColor = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(folderObj?.color ?? '') ? folderObj!.color! : '';
        this.run(() => this.options.onOpenFolderContextMenu?.({
          folderId,
          folderName,
          projectKey,
          ...(safeFolderColor ? { color: safeFolderColor } : {}),
          ...(folderObj?.icon ? { icon: folderObj.icon } : {}),
          ...(folderObj?.customPrompt ? { customPrompt: folderObj.customPrompt } : {}),
          ...(siblingInfo && siblingInfo.siblingIds.length > 1
            ? { parentId: siblingInfo.parentId, siblingIds: siblingInfo.siblingIds, ...(siblingInfo.projectKey !== projectKey ? { reorderProjectKey: siblingInfo.projectKey } : {}) }
            : {}),
          ...(moveTargets.length ? { moveTargets } : {}),
          clientX: event.clientX,
          clientY: event.clientY
        }));
        return;
      }
    }
    const ungroupedDetails = target.closest<HTMLElement>('details[data-ungrouped]');
    if (ungroupedDetails) {
      const projectKey = ungroupedDetails.dataset.ungrouped ?? ungroupedDetails.closest<HTMLElement>('details[data-project-group]')?.dataset.projectGroup ?? '';
      const projectGroup = ungroupedDetails.closest<HTMLElement>('details[data-project-group]');
      const projectLabel = projectGroup?.querySelector(':scope > summary .project-name')?.textContent ?? resolveProjectDisplayName(projectKey, this.projectLabels());
      event.preventDefault(); event.stopPropagation();
      this.run(() => this.options.onOpenUngroupedContextMenu?.({ projectKey, projectLabel, clientX: event.clientX, clientY: event.clientY }));
      return;
    }
    const projectDetails = target.closest<HTMLElement>('details[data-project-group]');
    if (projectDetails) {
      const projectKey = projectDetails.dataset.projectGroup ?? '';
      const projectLabel = projectDetails.querySelector(':scope > summary .project-name')?.textContent ?? resolveProjectDisplayName(projectKey, this.projectLabels());
      const projStyle = this.resolveProjectStyle(projectKey);
      event.preventDefault(); event.stopPropagation();
      this.run(() => this.options.onOpenProjectContextMenu?.({
        projectKey,
        projectLabel,
        ...(projStyle.rawColor ? { color: projStyle.rawColor } : {}),
        ...(projStyle.icon ? { icon: projStyle.icon } : {}),
        clientX: event.clientX,
        clientY: event.clientY
      }));
      return;
    }
    if (target.closest('.tree-panel,.tree-scroll')) { event.preventDefault(); event.stopPropagation(); }
  }

  openCreateFolderEditor(projectKey: string, parentId: string | null = null): void {
    if (this.disposed) return;
    const canonical = this.canonicalProject();
    this.setSidebarViewMode('tree');
    if (this.treeLayoutMode !== 'tree') this.setTreeLayoutMode('tree');
    this.showNewFolder(parentId, SIDEBAR_TREE_HOST_ID, canonical(projectKey));
  }

  openRenameFolderEditor(folderId: string): void {
    if (this.disposed) return;
    if (this.treeLayoutMode !== 'tree') this.setTreeLayoutMode('tree');
    const details = [...(this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelectorAll<HTMLElement>('[data-folder-node]') ?? [])]
      .find((node) => node.dataset.folderNode === folderId);
    if (details) this.showRenameFolder(details);
  }

  openDeleteFolderConfirm(folderId: string): void {
    if (this.disposed || !this.options.onDeleteFolder) return;
    if (this.treeLayoutMode !== 'tree') this.setTreeLayoutMode('tree');
    const details = [...(this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelectorAll<HTMLElement>('[data-folder-node]') ?? [])]
      .find((node) => node.dataset.folderNode === folderId);
    const folder = this.taxonomy()?.folders.find((item) => item.id === folderId);
    if (!details || !folder) return;
    const form = this.treeEditor(details, 'delete', folder.projectKey);
    form.dataset.folderId = folder.id;
    form.innerHTML = `<p>${escapeHtml(cdpT('删除分区仅将会话移回未分组，不删除对话。', 'Deleting this folder only moves its chats back to Ungrouped; chats are not deleted.'))}</p><div class="tree-editor-actions"><button type="button" data-tree-action="cancel-editor">${escapeHtml(cdpT('取消', 'Cancel'))}</button><button type="submit">${escapeHtml(cdpT('确认删除', 'Delete'))}</button></div>`;
  }

  setAllFoldersOpen(projectKey: string, open: boolean): void {
    if (this.disposed) return;
    const canonical = this.canonicalProject();
    const key = canonical(projectKey);
    const shouldPersist = !this.isTemporaryFilterFoldContext(key);
    const collapsedUpdates: Record<string, boolean> = {};
    this.projectOpen.set(key, open);
    if (open) this.ungroupedClosed.delete(key); else this.ungroupedClosed.add(key);
    for (const folder of this.taxonomy()?.folders ?? []) {
      if (canonical(folder.projectKey) !== key) continue;
      if (open) this.closedFolders.delete(folder.id); else this.closedFolders.add(folder.id);
      if (shouldPersist) {
        this.knownFolders.add(folder.id);
        collapsedUpdates[folder.id] = !open;
      }
    }
    if (shouldPersist) {
      this.saveSidebarFoldState();
      this.schedulePersistFoldersCollapsed(collapsedUpdates, true);
    }
    this.lastTreeHtml = '';
    this.renderSidebarTree();
  }

  /** 一键展开或折叠全部分区树节点（所有项目、全部多级分区及未分组区域） */
  setAllTreeNodesOpen(open: boolean): void {
    if (this.disposed) return;
    const canonical = this.canonicalProject();
    const projectKeys = new Set<string>();
    const collapsedUpdates: Record<string, boolean> = {};
    const allowGlobalPersist = !this.treeFilterOpenState;
    for (const session of this.sessions()) {
      const key = canonical(session.projectKey);
      if (key) projectKeys.add(key);
    }
    for (const folder of this.taxonomy()?.folders ?? []) {
      const key = canonical(folder.projectKey);
      if (key) projectKeys.add(key);
      if (open) this.closedFolders.delete(folder.id);
      else this.closedFolders.add(folder.id);
      if (allowGlobalPersist && !this.projectStatusOpenStates.has(key)) {
        this.knownFolders.add(folder.id);
        collapsedUpdates[folder.id] = !open;
      }
    }
    for (const key of projectKeys) {
      this.projectOpen.set(key, open);
      if (open) this.ungroupedClosed.delete(key);
      else this.ungroupedClosed.add(key);
    }
    if (open) {
      this.collapsedForkParents.clear();
    } else {
      this.folderVisibleLimits.clear();
      for (const s of this.sessions()) {
        if (s.childForkIds?.length) this.collapsedForkParents.add(s.conversationId);
      }
    }
    if (allowGlobalPersist) {
      this.saveSidebarFoldState();
      this.schedulePersistFoldersCollapsed(collapsedUpdates, true);
    }
    this.lastTreeHtml = '';
    this.renderSidebarTree();
  }

  private onTreeAction(target: HTMLElement): void {
    const action = target.dataset.treeAction;
    if (action === 'toggle-project-menu') { this.toggleHeaderMenu('project', target); return; }
    if (action === 'toggle-options-menu') { this.toggleHeaderMenu('options', target); return; }
    if (action === 'toggle-status-menu') { this.toggleHeaderMenu('status', target); return; }
    if (action === 'toggle-running') {
      const activeSet = this.effectiveTreeStatusSet();
      const isRunningOnly = activeSet.size === 1 && activeSet.has('running') && !this.treeTimeFilter;
      this.closeHeaderMenu(false);
      this.treeStatusFilter = '';
      if (isRunningOnly) {
        this.treeStatusFilters.clear();
      } else {
        this.treeStatusFilters = new Set<ProjectQuickStatusKey>(['running']);
        this.treeTimeFilter = '';
      }
      this.lastTreeHtml = '';
      this.renderSidebarTree();
      return;
    }
    if (action === 'focus-folder') {
      const projectKey = target.dataset.project ?? '';
      const folderId = target.dataset.folderId ? target.dataset.folderId : null;
      if (projectKey) this.toggleFolderFocus(projectKey, folderId);
      return;
    }
    if (action === 'toggle-focus-current') {
      this.closeHeaderMenu(false);
      if (this.focusedFolder) {
        this.exitFolderFocus();
        return;
      }
      const rawGroups = this.buildGroups('');
      const effectiveScope = this.resolveEffectiveProjectScope(rawGroups);
      const focusTarget = this.resolveCurrentSessionFocusTarget(rawGroups, effectiveScope);
      if (focusTarget) this.toggleFolderFocus(focusTarget.projectKey, focusTarget.folderId);
      return;
    }
    if (action === 'close-search') {
      this.treeQuery = '';
      this.treeFilterOpen = false;
      this.lastTreeHtml = '';
      this.renderSidebarTree();
      this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('[data-tree-action="toggle-filter"]')?.focus();
      return;
    }
    if (action === 'folder-menu') {
      const folderId = target.dataset.folderId;
      if (folderId) this.toggleFolderActionMenu(folderId, target);
      return;
    }
    if (action === 'pick-folder-icon') {
      const folderId = target.dataset.folderId;
      const anchor = this.folderActionMenuState?.anchorRect ?? target.getBoundingClientRect?.() ?? null;
      this.closeFolderActionMenu(false);
      const folder = folderId ? this.taxonomy()?.folders.find((item) => item.id === folderId) : undefined;
      if (folder) {
        this.openIconPicker({
          kind: 'folder',
          projectKey: folder.projectKey,
          folderId: folder.id,
          anchorRect: anchor ? { left: anchor.left, right: anchor.right, top: anchor.top, bottom: anchor.bottom } : null,
        });
      }
      return;
    }
    if (action === 'edit-prompt') {
      const folderId = target.dataset.folderId;
      this.closeFolderActionMenu(false);
      if (folderId) this.openFolderPromptModal(folderId);
      return;
    }
    if (action === 'quick-move') {
      const sessionId = target.dataset.sessionId;
      if (sessionId) this.openQuickMove([sessionId]);
      return;
    }
    if (target.closest('.folder-action-menu')) this.closeFolderActionMenu(false);
    if (target.closest('.pt-pop') && action !== 'toggle-fifo') this.closeHeaderMenu(false);
    if (action === 'expand-all') { this.setAllTreeNodesOpen(true); return; }
    if (action === 'collapse-all') { this.setAllTreeNodesOpen(false); return; }
    if (action === 'folder-show-more' || action === 'folder-show-all' || action === 'folder-collapse-more') {
      const scope = target.dataset.pageScope;
      if (!scope) return;
      const parsedStep = Number.parseInt(target.dataset.pageStep || '', 10);
      const pageSize = Number.isFinite(parsedStep) && parsedStep > 0 ? parsedStep : DEFAULT_FOLDER_PAGE_SIZE;
      if (action === 'folder-collapse-more') {
        this.folderVisibleLimits.delete(scope);
      } else if (action === 'folder-show-all') {
        const total = Number.parseInt(target.dataset.pageTotal || '0', 10);
        const cur = this.getFolderVisibleLimit(scope, pageSize);
        this.folderVisibleLimits.set(scope, Math.max(cur + pageSize, Number.isFinite(total) ? total : cur + pageSize));
      } else {
        this.folderVisibleLimits.set(scope, this.getFolderVisibleLimit(scope, pageSize) + pageSize);
      }
      this.lastTreeHtml = '';
      this.renderSidebarTree();
      return;
    }
    if (action === 'toggle-fifo') {
      this.fifoStableOrder = !this.fifoStableOrder;
      if (this.fifoStableOrder) {
        this.fifoRankMap.clear();
        const curList = this.sessions();
        curList.forEach((s, i) => this.fifoRankMap.set(s.conversationId, i));
      } else {
        this.fifoRankMap.clear();
      }
      target.setAttribute('aria-pressed', String(this.fifoStableOrder));
      this.lastTreeHtml = '';
      this.renderSidebarTree();
      return;
    }
    if (action === 'clear-unread') {
      this.clearUnreadInScope();
      return;
    }
    if (action === 'add-project') { this.triggerAddProject(); return; }
    if (action === 'locate-current') { this.locateCurrentSession(); return; }
    if (action === 'toggle-filter') { this.setTreeFilterOpen(!this.treeFilterOpen); return; }
    if (action === 'clear-filter') { this.clearTreeFilter(); return; }
    if (action === 'clear-selection') { this.selected.clear(); this.selectionAnchor = null; this.batchDeleteConfirmOpen = false; this.paintTreeSelection(); return; }
    if (action === 'prompt-batch-delete') {
      if (this.selected.size < 2) return;
      this.batchDeleteConfirmOpen = true;
      this.paintTreeSelection();
      return;
    }
    if (action === 'cancel-batch-delete') {
      this.batchDeleteConfirmOpen = false;
      this.paintTreeSelection();
      return;
    }
    if (action === 'confirm-batch-delete') {
      const picked = this.sessions().filter((s) => this.selected.has(s.conversationId));
      if (!picked.length) return;
      this.batchDeleteConfirmOpen = false;
      this.selected.clear();
      this.selectionAnchor = null;
      this.paintTreeSelection();
      this.run(() => this.options.onDeleteConversations?.({
        conversationIds: picked.map((s) => s.conversationId),
        titles: picked.map((s) => s.title)
      }));
      return;
    }
    if (action === 'batch-move-folder') {
      const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
      const select = root?.querySelector<HTMLSelectElement>('[data-tree-batch-folder]');
      const folderId = select?.value ? select.value : null;
      const targetFolder = folderId ? this.taxonomy()?.folders.find((item) => item.id === folderId) : undefined;
      const projectKey = targetFolder?.projectKey ?? (select?.dataset.project || '');
      const ids = [...this.selected];
      if (!ids.length || !projectKey) return;
      this.selected.clear();
      this.selectionAnchor = null;
      this.batchDeleteConfirmOpen = false;
      this.paintTreeSelection();
      this.run(async () => {
        await this.options.onDropAction?.({
          type: 'move_sessions',
          conversationIds: ids,
          folderId,
          projectKey
        });
        if (!this.disposed) await this.options.onRequestRefresh?.();
      });
      return;
    }
    if (action === 'cancel-editor') { this.composing = false; target.closest('.tree-editor')?.remove(); this.renderSidebarTree(); return; }
    if (action === 'new-session') {
      if (this.selected.size > 0) {
        this.selected.clear();
        this.selectionAnchor = null;
        this.batchDeleteConfirmOpen = false;
        this.paintTreeSelection();
      }
      const folderId = target.dataset.folderId || null;
      const folder = folderId ? this.taxonomy()?.folders.find((item) => item.id === folderId) : undefined;
      const fallbackProject = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('[data-project-group]')?.dataset.projectGroup ?? '';
      const projectKey = folder?.projectKey ?? target.dataset.project ?? this.data.activeProject ?? fallbackProject;
      const folderName = folder?.name ?? target.dataset.folderName;
      this.run(() => this.options.onNewSession?.({ projectKey, folderId, ...(folderName ? { folderName } : {}) }));
      return;
    }
    if (action === 'create') {
      if (this.sidebarViewMode === 'native') this.setSidebarViewMode('tree');
      if (this.treeLayoutMode !== 'tree') this.setTreeLayoutMode('tree');
      this.showNewFolder(target.dataset.folderId || null, SIDEBAR_TREE_HOST_ID, target.dataset.project); return;
    }
    const folder = this.taxonomy()?.folders.find((item) => item.id === target.dataset.folderId);
    if (!folder) return;
    if (action === 'move-folder-up' || action === 'move-folder-down') {
      this.reorderSiblingFolder(folder.id, action === 'move-folder-up' ? 'up' : 'down');
      return;
    }
    if (action === 'move-folder-parent') {
      this.moveFolderUpLevel(folder.id);
      return;
    }
    if (action === 'move-folder-root') {
      this.moveFolderToParent(folder.id, null);
      return;
    }
    if (action !== 'rename' && action !== 'delete') return;
    if (action === 'rename') { this.openRenameFolderEditor(folder.id); return; }
    this.openDeleteFolderConfirm(folder.id);
  }

  /** 基于未过滤的完整分区树提取某分区的有序同级兄弟列表，确保筛选态与历史路径/UUID 共存时都不会遗漏同项目兄弟分区。 */
  private siblingFolderIdsFor(folderId: string): { projectKey: string; parentId: string | null; siblingIds: string[]; folder: ProjectFolderNode } | null {
    const taxonomy = this.taxonomy();
    const folder = taxonomy?.folders.find((item) => item.id === folderId);
    if (!folder) return null;
    const parentId = folder.parentId ?? null;
    const canonical = this.canonicalProject();
    const targetCanonical = canonical(folder.projectKey);
    const siblings = taxonomy!.folders
      .filter((item) => canonical(item.projectKey) === targetCanonical && (item.parentId ?? null) === parentId)
      .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
    const sameRawKey = siblings.every((item) => item.projectKey === folder.projectKey);
    return {
      projectKey: sameRawKey ? folder.projectKey : targetCanonical,
      parentId,
      siblingIds: siblings.map((item) => item.id),
      folder
    };
  }

  private reorderSiblingFolder(folderId: string, direction: 'up' | 'down'): boolean {
    const info = this.siblingFolderIdsFor(folderId);
    if (!info || info.siblingIds.length <= 1) return false;
    const index = info.siblingIds.indexOf(folderId);
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || targetIndex < 0 || targetIndex >= info.siblingIds.length) return false;
    const nextIds = [...info.siblingIds];
    [nextIds[index], nextIds[targetIndex]] = [nextIds[targetIndex], nextIds[index]];
    this.status(cdpT(`已将「${info.folder.name}」移至第 ${targetIndex + 1} 位`, `Moved "${info.folder.name}" to position ${targetIndex + 1}`));
    if (this.options.onReorderFolders) {
      this.run(async () => {
        await this.options.onReorderFolders!({ projectKey: info.projectKey, parentId: info.parentId, orderedFolderIds: nextIds });
        if (!this.disposed) await this.options.onRequestRefresh?.();
      });
      return true;
    }
    if (this.options.onDropAction) {
      this.dispatchDrop({ type: 'reorder_folders', conversationIds: [], projectKey: info.projectKey, parentId: info.parentId, folderId, orderedIds: nextIds });
      return true;
    }
    return false;
  }

  /** 为分区右键菜单收集同项目下所有合法的目标父分区（排除自身与子孙，以及会导致超深的节点）。 */
  private moveFolderTargetOptions(folderId: string): FolderMoveTargetOption[] {
    const folders = this.taxonomy()?.folders ?? [];
    const source = folders.find((item) => item.id === folderId);
    if (!source) return [];
    const canonical = this.canonicalProject();
    const targetCanonical = canonical(source.projectKey);
    const sameProjectFolders = folders.filter((item) => canonical(item.projectKey) === targetCanonical);
    const { descendants, sourceHeight, depthOf } = folderHierarchyMetrics(sameProjectFolders, folderId);
    const byParent = new Map<string, ProjectFolderNode[]>();
    for (const item of sameProjectFolders) {
      const parentKey = item.parentId ?? '';
      const list = byParent.get(parentKey);
      if (list) list.push(item);
      else byParent.set(parentKey, [item]);
    }
    const options: FolderMoveTargetOption[] = [
      {
        id: null,
        label: cdpT('顶级分区（项目根级）', 'Top Level (Project Root)'),
        depth: 0,
        current: (source.parentId ?? null) === null
      }
    ];
    const visited = new Set<string>();
    const walk = (parentKey: string, depth: number) => {
      const children = (byParent.get(parentKey) ?? [])
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
      for (const node of children) {
        if (visited.has(node.id)) continue;
        visited.add(node.id);
        if (node.id === folderId || descendants.has(node.id)) continue;
        if (depthOf(node.id) + 1 + sourceHeight <= MAX_SIDEBAR_FOLDER_DEPTH) {
          options.push({
            id: node.id,
            label: node.name,
            depth,
            ...(node.color ? { color: node.color } : {}),
            current: (source.parentId ?? null) === node.id
          });
        }
        walk(node.id, depth + 1);
      }
    };
    walk('', 1);
    return options;
  }

  /** 确保目标父分区（及祖先链）在拖入子分区后保持展开，并从临时弹簧列表移除防松手回折。 */
  private ensureFolderAncestorsExpanded(parentId: string | null): void {
    if (!parentId) return;
    const folders = this.taxonomy()?.folders ?? [];
    const byId = new Map(folders.map((item) => [item.id, item]));
    const collapsedUpdates: Record<string, boolean> = {};
    const ancestorIds = new Set<string>();
    let cur: string | null = parentId;
    while (cur && !ancestorIds.has(cur)) {
      ancestorIds.add(cur);
      if (this.closedFolders.delete(cur)) {
        collapsedUpdates[cur] = false;
      }
      this.knownFolders.add(cur);
      cur = byId.get(cur)?.parentId ?? null;
    }
    for (const node of [...this.springOpenedNodes]) {
      if (node.dataset.folderNode && ancestorIds.has(node.dataset.folderNode)) {
        this.springOpenedNodes.delete(node);
      }
    }
    const targetFolder = byId.get(parentId);
    if (Object.keys(collapsedUpdates).length > 0 && !this.isTemporaryFilterFoldContext(targetFolder?.projectKey)) {
      this.saveSidebarFoldState();
      this.schedulePersistFoldersCollapsed(collapsedUpdates, false);
    }
  }

  /** 乐观同步本地分类树中分区的父级与新排序，令跨层级拖拽松手即刻反馈。 */
  private applyOptimisticFolderMove(folderId: string, parentId: string | null, orderedIds?: readonly string[]): void {
    const taxonomy = this.data.taxonomy;
    if (!taxonomy?.folders?.length) return;
    const rankMap = orderedIds?.length ? new Map(orderedIds.map((id, idx) => [id, idx])) : null;
    const now = Date.now();
    const nextFolders = taxonomy.folders.map((item) => {
      const nextRank = rankMap?.get(item.id);
      if (item.id === folderId) {
        return {
          ...item,
          parentId,
          ...(nextRank !== undefined ? { sortOrder: nextRank } : {}),
          updatedAtMs: now
        };
      }
      if (nextRank !== undefined && item.sortOrder !== nextRank) {
        return { ...item, sortOrder: nextRank, updatedAtMs: now };
      }
      return item;
    });
    this.data = { ...this.data, taxonomy: { ...taxonomy, folders: nextFolders, updatedAtMs: now } };
    this.lastTreeHtml = '';
  }

  /** 将分区移入指定父分区（或 null 提升至顶级），支持菜单、快捷键与拖放共用。 */
  private moveFolderToParent(folderId: string, newParentId: string | null, orderedIds?: string[], fromDrop = false): boolean {
    const folders = this.taxonomy()?.folders ?? [];
    const source = folders.find((item) => item.id === folderId);
    if (!source) return false;
    const parentId = newParentId?.trim() || null;
    const canonical = this.canonicalProject();
    const sourceCanonical = canonical(source.projectKey);
    const { descendants, sourceHeight, depthOf } = folderHierarchyMetrics(folders, folderId);
    if (parentId) {
      const targetParent = folders.find((item) => item.id === parentId);
      if (!targetParent || canonical(targetParent.projectKey) !== sourceCanonical) return false;
      if (parentId === folderId || descendants.has(parentId)) return false;
      if (depthOf(parentId) + 1 + sourceHeight > MAX_SIDEBAR_FOLDER_DEPTH) return false;
    }
    if ((source.parentId ?? null) === parentId && !orderedIds?.length) return false;

    const computedOrder = orderedIds?.length
      ? orderedIds
      : [
          ...folders
            .filter((item) => item.id !== folderId && canonical(item.projectKey) === sourceCanonical && (item.parentId ?? null) === parentId)
            .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
            .map((item) => item.id),
          folderId
        ];
    const targetParentName = parentId ? folders.find((item) => item.id === parentId)?.name : null;
    this.status(
      targetParentName
        ? cdpT(`已将「${source.name}」移入「${targetParentName}」下`, `Moved "${source.name}" into "${targetParentName}"`)
        : cdpT(`已将「${source.name}」移至顶级分区`, `Moved "${source.name}" to top level`)
    );
    this.ensureFolderAncestorsExpanded(parentId);
    this.applyOptimisticFolderMove(folderId, parentId, computedOrder);
    if (!this.drag) {
      this.renderSidebarTree();
      this.renderEdge();
    } else {
      this.treeRenderPending = true;
    }

    const action: SidebarDropAction = {
      type: 'move_folder',
      conversationIds: [],
      projectKey: source.projectKey,
      parentId,
      folderId,
      orderedIds: computedOrder
    };
    if (!fromDrop && this.options.onMoveFolder) {
      this.run(async () => {
        await this.options.onMoveFolder!({ folderId, parentId, projectKey: source.projectKey, orderedFolderIds: computedOrder });
        if (!this.disposed) await this.options.onRequestRefresh?.();
      });
      return true;
    }
    if (this.options.onDropAction) {
      this.dispatchDrop(action);
      return true;
    }
    if (this.options.onMoveFolder) {
      this.run(async () => {
        await this.options.onMoveFolder!({ folderId, parentId, projectKey: source.projectKey, orderedFolderIds: computedOrder });
        if (!this.disposed) await this.options.onRequestRefresh?.();
      });
      return true;
    }
    return false;
  }

  /** Alt+ArrowLeft / 菜单「移出至上级分区」：将子分区提升一级，紧排在原父分区之后。 */
  private moveFolderUpLevel(folderId: string): boolean {
    const folders = this.taxonomy()?.folders ?? [];
    const source = folders.find((item) => item.id === folderId);
    if (!source || !source.parentId) return false;
    const parent = folders.find((item) => item.id === source.parentId);
    const grandParentId = parent?.parentId ?? null;
    const canonical = this.canonicalProject();
    const sourceCanonical = canonical(source.projectKey);
    const siblings = folders
      .filter((item) => item.id !== folderId && canonical(item.projectKey) === sourceCanonical && (item.parentId ?? null) === grandParentId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
      .map((item) => item.id);
    const parentIdx = parent ? siblings.indexOf(parent.id) : -1;
    if (parentIdx >= 0) siblings.splice(parentIdx + 1, 0, folderId);
    else siblings.push(folderId);
    return this.moveFolderToParent(folderId, grandParentId, siblings);
  }

  /** Alt+ArrowRight：将分区缩进为同级上一个兄弟分区的子分区。 */
  private indentFolderIntoPrevSibling(folderId: string): boolean {
    const info = this.siblingFolderIdsFor(folderId);
    if (!info) return false;
    const index = info.siblingIds.indexOf(folderId);
    if (index <= 0) return false;
    const prevSiblingId = info.siblingIds[index - 1];
    return this.moveFolderToParent(folderId, prevSiblingId);
  }

  private paintTreeFilter(): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot; if (!root) return;
    const showSearch = this.treeFilterOpen || Boolean(this.treeQuery.trim());
    const bar = root.querySelector<HTMLElement>('.pt-bar');
    if (bar) bar.dataset.searching = String(showSearch);
    const filterBox = root.querySelector<HTMLElement>('#tree-filter');
    if (filterBox) filterBox.hidden = !showSearch;
    const projectBtn = root.querySelector<HTMLElement>('.pt-project');
    if (projectBtn) projectBtn.hidden = showSearch;
    const actionsBox = root.querySelector<HTMLElement>('.pt-actions');
    if (actionsBox) actionsBox.hidden = showSearch;
    const button = root.querySelector<HTMLElement>('[data-tree-action="toggle-filter"]');
    if (button) {
      button.setAttribute('aria-expanded', String(showSearch));
      const filterLabel = showSearch ? cdpT('退出搜索', 'Exit search') : cdpT('搜索会话', 'Search chats');
      button.setAttribute('aria-label', filterLabel);
    }
  }

  private setTreeFilterOpen(open: boolean): void {
    if (open) {
      this.closeHeaderMenu(false);
      this.treeFilterOpen = true;
      this.paintTreeFilter();
      const input = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLInputElement>('[data-tree-search]');
      input?.focus();
      if (input?.value) input.select();
      return;
    }
    this.treeFilterOpen = false;
    if (this.treeQuery) {
      this.treeQuery = '';
      this.lastTreeHtml = '';
      this.renderSidebarTree();
    } else {
      this.paintTreeFilter();
    }
    this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('[data-tree-action="toggle-filter"]')?.focus();
  }

  private treeQueryFilterOnly(): string {
    return [this.treeTimeFilter ? `is:${this.treeTimeFilter}` : '', this.treeQuery].filter(Boolean).join(' ');
  }

  private treeFilterQuery(): string {
    const statuses = [...this.effectiveTreeStatusSet()];
    const statusTokens = statuses.map((s) => `is:${s}`).join(' ');
    return [statusTokens, this.treeTimeFilter ? `is:${this.treeTimeFilter}` : '', this.treeQuery].filter(Boolean).join(' ');
  }

  private clearTreeFilter(): void {
    this.treeQuery = '';
    this.treeStatusFilter = '';
    this.treeStatusFilters.clear();
    this.treeTimeFilter = '';
    this.treeFilterOpen = false;
    this.closeHeaderMenu(false);
    this.lastTreeHtml = '';
    this.renderSidebarTree();
    this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('[data-tree-action="toggle-filter"]')?.focus();
  }

  private resolveActiveConversationId(): string {
    const fromData = this.data.activeConversationId?.trim();
    if (fromData) return fromData;
    const pathMatch = (typeof window !== 'undefined' ? window.location?.pathname ?? '' : '').match(/\/c\/([a-zA-Z0-9_-]+)/);
    if (pathMatch?.[1]) return pathMatch[1];
    const activeNative = document.querySelector<HTMLElement>(`[${SIDEBAR_ACTIVE_ATTR}="1"]`);
    return (activeNative ? hostRowInfo(activeNative)?.conversationId : '') ?? '';
  }

  private notifyLocateMessage(message: string): void {
    this.status(message);
    this.options.onShowToast?.(message);
  }

  private clearLocatePulse(): void {
    if (this.locatePulseTimer !== null) { clearTimeout(this.locatePulseTimer); this.locatePulseTimer = null; }
    if (this.locatePulseRow) {
      this.locatePulseRow.removeAttribute('data-locate-pulse');
      this.locatePulseRow.removeAttribute(SIDEBAR_LOCATE_PULSE_ATTR);
      this.locatePulseRow = null;
    }
  }

  private applyLocatePulse(row: HTMLElement, isNative: boolean): void {
    this.clearLocatePulse();
    this.locatePulseRow = row;
    if (isNative) {
      const theme = this.currentTheme();
      const np = resolveNativeSidebarPalette(this.options.themeMode ?? 'host', theme.isDark, this.options.accentPreset, theme);
      if (!this.badgeStyle) {
        this.badgeStyle = document.createElement('style');
        this.badgeStyle.setAttribute('data-agy-prism-sidebar-status-style', '');
        document.body.appendChild(this.badgeStyle);
      }
      if (!this.badgeStyle.textContent?.includes(SIDEBAR_LOCATE_PULSE_ATTR)) {
        this.badgeStyle.textContent = (this.badgeStyle.textContent || '')
          + `[${SIDEBAR_LOCATE_PULSE_ATTR}="1"]{outline:2px solid ${np.accent}!important;outline-offset:-2px!important;border-radius:7px!important;animation:agy-prism-sidebar-locate-pulse 1.25s ease-out}`
          + `@keyframes agy-prism-sidebar-locate-pulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,${np.accent} 55%,transparent)}40%{box-shadow:0 0 0 4px color-mix(in srgb,${np.accent} 32%,transparent)}100%{box-shadow:0 0 0 0 transparent}}`;
      }
      row.setAttribute(SIDEBAR_LOCATE_PULSE_ATTR, '1');
    } else {
      row.dataset.locatePulse = 'true';
    }
    this.locatePulseTimer = setTimeout(() => {
      this.locatePulseTimer = null;
      this.clearLocatePulse();
    }, 1300);
  }

  private findNativeConversationRow(conversationId: string): HTMLElement | null {
    const anchor = document.querySelector<HTMLElement>('[data-testid="conversation-list-sidebar"], [data-sidebar-scroll-container="true"]');
    const scope: ParentNode = anchor ?? document;
    for (const row of scope.querySelectorAll<HTMLElement>('[data-testid="conversation-row-sidebar"], a[href*="/c/"]')) {
      const info = hostRowInfo(row);
      if (info?.conversationId === conversationId) return row.closest<HTMLElement>('[data-testid="conversation-row-sidebar"]') ?? row;
    }
    return null;
  }

  private scrollNativeVirtualListToSession(anchor: HTMLElement, conversationId: string): boolean {
    const seeds = new Set<HTMLElement>([anchor]);
    const row = anchor.querySelector<HTMLElement>('[data-testid="conversation-row-sidebar"]');
    if (row) seeds.add(row);
    for (const seed of seeds) {
      const fiberKey = Object.keys(seed).find((name) => name.startsWith('__reactFiber$'));
      let fiber = fiberKey ? (seed as unknown as Record<string, unknown>)[fiberKey] as Record<string, unknown> | null : null;
      for (let depth = 0; fiber && depth < 32; depth++, fiber = fiber.return as Record<string, unknown> | null) {
        const props = fiber.memoizedProps as Record<string, unknown> | undefined;
        const items = Array.isArray(props?.items) ? props.items : null;
        if (!items) continue;
        const idx = items.findIndex((item) => {
          if (!item || typeof item !== 'object') return false;
          const rec = item as Record<string, unknown>;
          return rec.conversationId === conversationId || rec.cascadeId === conversationId || rec.id === conversationId;
        });
        if (idx < 0) continue;
        const virtualizer = (props?.virtualizer ?? (fiber.memoizedState as Record<string, unknown> | undefined)?.memoizedState) as
          { scrollToIndex?: (index: number, options?: { align?: string; behavior?: string }) => void } | undefined;
        if (typeof virtualizer?.scrollToIndex === 'function') {
          virtualizer.scrollToIndex(idx, { align: 'center' });
          return true;
        }
        const scroller = anchor.querySelector<HTMLElement>('[data-sidebar-scroll-container="true"]') ?? anchor;
        if (scroller.scrollHeight > scroller.clientHeight && items.length > 0) {
          scroller.scrollTop = Math.max(0, Math.round(((idx + 0.5) / items.length) * scroller.scrollHeight - scroller.clientHeight / 2));
          return true;
        }
      }
    }
    return false;
  }

  /** 在当前侧栏视图（原生列表或分区树）中定位并居中高亮正在打开的会话。 */
  locateCurrentSession(allowRefresh = true): boolean {
    if (this.disposed) return false;
    const activeId = this.resolveActiveConversationId();
    if (!activeId) {
      this.notifyLocateMessage(cdpT('当前未打开具体会话', 'No active conversation open'));
      return false;
    }
    const behavior: ScrollBehavior = this.options.motionLevel === 'off' ? 'auto' : 'smooth';

    if (this.sidebarViewMode === 'native') {
      const directRow = this.findNativeConversationRow(activeId);
      if (directRow) {
        directRow.scrollIntoView?.({ block: 'center', behavior });
        this.applyLocatePulse(directRow, true);
        return true;
      }
      const anchor = document.querySelector<HTMLElement>('[data-testid="conversation-list-sidebar"], [data-sidebar-scroll-container="true"]');
      if (anchor && this.scrollNativeVirtualListToSession(anchor, activeId)) {
        if (this.locateSettleTimer !== null) clearTimeout(this.locateSettleTimer);
        const settle = () => {
          this.locateSettleTimer = null;
          if (this.disposed) return;
          const targetRow = this.findNativeConversationRow(activeId);
          if (targetRow) {
            targetRow.scrollIntoView?.({ block: 'center', behavior });
            this.applyLocatePulse(targetRow, true);
          }
        };
        this.locateSettleTimer = setTimeout(settle, 16);
        return true;
      }
      this.notifyLocateMessage(cdpT('当前会话未在原生列表展开区域中，可展开所属项目或切至分区视图定位', 'Current chat is not expanded in the native list; expand its project or switch to Folders view to locate'));
      return false;
    }

    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    if (!root) return false;
    const taxonomy = this.taxonomy();
    const groups = this.buildGroups('');
    let matchedGroupKey: string | null = null;
    let matchedFolderId: string | null = null;
    let matchedSessions: RankedSwitcherSession[] = [];
    for (const group of groups) {
      if (group.tree.ungrouped.some((s) => s.conversationId === activeId)) {
        matchedGroupKey = group.projectKey;
        matchedFolderId = null;
        matchedSessions = group.tree.ungrouped;
        break;
      }
      const stack = [...group.tree.roots];
      while (stack.length) {
        const node = stack.pop()!;
        if (node.sessions.some((s) => s.conversationId === activeId)) {
          matchedGroupKey = group.projectKey;
          matchedFolderId = node.id;
          matchedSessions = node.sessions;
          break;
        }
        stack.push(...node.children);
      }
      if (matchedGroupKey !== null) break;
    }

    if (matchedGroupKey === null) {
      if (allowRefresh && this.options.onRequestRefresh) {
        this.run(async () => {
          await this.options.onRequestRefresh!();
          if (!this.disposed) this.locateCurrentSession(false);
        });
      } else {
        this.notifyLocateMessage(cdpT('当前会话暂未同步到列表，请稍后重试', 'Current chat has not synced to the list yet; try again shortly'));
      }
      return false;
    }

    // 若当前项目范围、聚焦态或过滤条件把目标会话筛掉了，先自动复位再定位，确保定位 100% 命中。
    const findTreeRow = () => [...root.querySelectorAll<HTMLElement>('[data-session]')].find((el) => el.dataset.session === activeId) ?? null;
    this.closeHeaderMenu(false);
    const currentEffectiveScope = this.resolveEffectiveProjectScope(groups);
    if (currentEffectiveScope !== 'all' && currentEffectiveScope !== matchedGroupKey) {
      this.projectScope = matchedGroupKey;
      this.projectScopeExplicit = true;
    }
    if (this.focusedFolder) {
      let inFocused = this.focusedFolder.projectKey === matchedGroupKey;
      if (inFocused) {
        if (this.focusedFolder.folderId === null) {
          inFocused = matchedFolderId === null;
        } else {
          const folderById = new Map((taxonomy?.folders ?? []).map((item) => [item.id, item]));
          let cur: string | null = matchedFolderId;
          const seen = new Set<string>();
          inFocused = false;
          while (cur && !seen.has(cur)) {
            if (cur === this.focusedFolder.folderId) { inFocused = true; break; }
            seen.add(cur);
            cur = folderById.get(cur)?.parentId ?? null;
          }
        }
      }
      if (!inFocused) {
        this.focusedFolder = null;
        this.focusOrigin = null;
      }
    }
    if ((this.hasActiveTreeFilter() || this.treeFilterOpen || this.projectStatusFilters.has(matchedGroupKey)) && !findTreeRow()) {
      if (this.hasActiveTreeFilter() || this.treeFilterOpen) {
        this.treeQuery = ''; this.treeStatusFilter = ''; this.treeStatusFilters.clear(); this.treeTimeFilter = ''; this.treeFilterOpen = false;
        this.paintTreeFilter();
        this.syncTreeFilterOpenState();
        this.focusedFolder = null;
      }
      if (this.projectStatusFilters.has(matchedGroupKey)) {
        this.projectStatusFilters.delete(matchedGroupKey);
        this.restoreProjectOpenState(matchedGroupKey);
      }
    }
    const locateOpenedFolders: Record<string, boolean> = {};
    this.projectOpen.set(matchedGroupKey, true);
    if (matchedFolderId) {
      const folderById = new Map((taxonomy?.folders ?? []).map((item) => [item.id, item]));
      let curId: string | null = matchedFolderId;
      const seen = new Set<string>();
      while (curId && !seen.has(curId)) {
        seen.add(curId);
        if (this.closedFolders.delete(curId)) {
          locateOpenedFolders[curId] = false;
        }
        this.knownFolders.add(curId);
        curId = folderById.get(curId)?.parentId ?? null;
      }
    } else {
      this.ungroupedClosed.delete(matchedGroupKey);
    }
    if (!this.isTemporaryFilterFoldContext(matchedGroupKey)) {
      this.saveSidebarFoldState();
      if (Object.keys(locateOpenedFolders).length > 0) {
        this.schedulePersistFoldersCollapsed(locateOpenedFolders);
      }
    }
    // 若当前会话落在分页隐藏区间，定位时自动扩容页数，并展开所属父分支，确保定位 100% 命中。
    if (this.treeLayoutMode === 'list') {
      const targetScope = this.resolveEffectiveProjectScope(groups);
      const scopeGroups = targetScope === 'all' ? groups : groups.filter((g) => g.projectKey === targetScope);
      const flatAll: RankedSwitcherSession[] = [];
      const seen = new Set<string>();
      for (const g of scopeGroups) {
        for (const s of this.collectTreeSessions(g.tree)) {
          if (seen.has(s.conversationId)) continue;
          seen.add(s.conversationId);
          flatAll.push(s);
        }
      }
      const ordered = this.orderFlatListSessions(flatAll, this.currentTheme());
      const flatIdx = ordered.findIndex((s) => s.conversationId === activeId);
      if (flatIdx >= this.getFolderVisibleLimit('flat-list', DEFAULT_FLAT_LIST_PAGE_SIZE)) {
        this.folderVisibleLimits.set('flat-list', Math.ceil((flatIdx + 1) / DEFAULT_FLAT_LIST_PAGE_SIZE) * DEFAULT_FLAT_LIST_PAGE_SIZE);
      }
    } else {
      const pageScopeKey = matchedFolderId ? `folder:${matchedFolderId}` : `ungrouped:${matchedGroupKey}`;
      if (matchedSessions.length > DEFAULT_FOLDER_PAGE_SIZE) {
        const sessionById = new Map(matchedSessions.map((s) => [s.conversationId, s]));
        let targetRootId = activeId;
        const visited = new Set<string>([targetRootId]);
        for (let guard = 0; guard < 12; guard++) {
          const pid = sessionById.get(targetRootId)?.forkedFromConversationId;
          if (!pid || !sessionById.has(pid) || visited.has(pid)) break;
          this.collapsedForkParents.delete(pid);
          visited.add(pid);
          targetRootId = pid;
        }
        const orderedMatched = this.orderTreeSessions(matchedSessions);
        const rawIdx = orderedMatched.findIndex((s) => s.conversationId === targetRootId);
        if (rawIdx >= this.getFolderVisibleLimit(pageScopeKey)) {
          this.folderVisibleLimits.set(pageScopeKey, Math.ceil((rawIdx + 1) / DEFAULT_FOLDER_PAGE_SIZE) * DEFAULT_FOLDER_PAGE_SIZE);
        }
      }
    }
    if (this.treePointerReleaseTimer !== null) {
      clearTimeout(this.treePointerReleaseTimer);
      this.treePointerReleaseTimer = null;
    }
    this.treePointerActive = false;
    this.lastTreeHtml = '';
    this.renderSidebarTree();
    const row = findTreeRow();
    if (!row) return false;
    row.scrollIntoView?.({ block: 'center', behavior });
    this.applyLocatePulse(row, false);
    return true;
  }

  private editorColorPickerHtml(currentColor = ''): string {
    const cur = currentColor.toLowerCase();
    return `<div class="tree-editor-colors" role="group" aria-label="${escapeHtml(cdpT('分区标签色', 'Folder tag color'))}">${APPLE_FOLDER_COLORS.map((item) => {
      const pressed = cur === item.hex.toLowerCase();
      const label = escapeHtml(cdpT(`${item.zh}标签`, `${item.en} tag`));
      return `<button type="button" class="tree-color-dot" data-editor-color="${item.hex}" aria-pressed="${pressed}" aria-label="${label}" title="${label}" style="background:${item.hex};color:${item.hex}"></button>`;
    }).join('')}</div>`;
  }

  private showRenameFolder(details: Element): void {
    if (!this.options.onRenameFolder) return;
    const folder = this.taxonomy()?.folders.find((item) => item.id === details.getAttribute('data-folder-node'));
    if (!folder) return;
    const form = this.treeEditor(details, 'rename', folder.projectKey); form.dataset.folderId = folder.id;
    form.dataset.selectedColor = folder.color ?? '';
    form.dataset.colorChanged = 'false';
    form.innerHTML = `<input name="folder-name" aria-label="${escapeHtml(cdpT('分区新名称', 'New folder name'))}" maxlength="80" required>${this.editorColorPickerHtml(folder.color ?? '')}<div class="tree-editor-actions"><button type="button" data-tree-action="cancel-editor">${escapeHtml(cdpT('取消', 'Cancel'))}</button><button type="submit">${escapeHtml(cdpT('保存', 'Save'))}</button></div>`;
    const input = form.querySelector<HTMLInputElement>('input')!; input.value = folder.name; input.focus(); input.select();
  }

  private treeEditor(container: Element, action: string, projectKey: string): HTMLFormElement {
    this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector('.tree-editor')?.remove();
    const form = document.createElement('form'); form.className = 'tree-editor'; form.dataset.editor = action; form.dataset.project = projectKey;
    const summary = container.querySelector('summary');
    // 外部菜单也能打开折叠后代的表单：仅临时展开 DOM 节点以显示表单，绝不改写用户持久化的折叠偏好。
    for (let node: Element | null = container; node; node = node.parentElement) {
      if (node.tagName === 'DETAILS') {
        const details = node as HTMLDetailsElement;
        details.open = true;
        details.dataset.renderedOpen = 'true';
        this.lastTreeHtml = '';
      }
    }
    if (container.tagName === 'DETAILS' && summary) container.insertBefore(form, summary.nextSibling);
    else container.prepend(form);
    return form;
  }

  private ensureEdge(): void {
    if (!this.options.edgeDockEnabled || this.disposed) return;
    const tabs = [
      ['sessions', cdpT('分区对话', 'Folders')],
      ['files', cdpT('项目文件', 'Files')],
      ['radar', cdpT('优先雷达', 'Radar')]
    ];
    this.mount(EDGE_DOCK_HOST_ID, 'left:0;top:10vh;pointer-events:none;', `<div class="edge" data-open="false"><div class="card drawer" role="region" aria-label="${escapeHtml(cdpT('空间抽屉', 'Workspace drawer'))}" inert><div class="dock-tabs" role="tablist">` + tabs.map(([id, label]) => `<button data-edge-tab="${id}" role="tab">${escapeHtml(label)}</button>`).join('') + `<button data-action="close-edge" aria-label="${escapeHtml(cdpT('收起', 'Collapse'))}">‹</button></div><div class="dock-body"></div><div class="status" role="status">${escapeHtml(cdpT('⌘/Ctrl 或 Shift 多选 · 双击或 Enter 切换', '⌘/Ctrl or Shift to multi-select · Double-click or Enter to switch'))}</div></div><button class="sensor" data-action="toggle-edge" aria-label="${escapeHtml(cdpT('展开空间抽屉', 'Open workspace drawer'))}" aria-expanded="false"></button></div>`);
    this.paintEdgeOpen();
  }

  private paintEdgeOpen(): void {
    const root = this.hosts.get(EDGE_DOCK_HOST_ID)?.shadowRoot; if (!root) return;
    root.querySelector<HTMLElement>('.edge')!.dataset.open = String(this.edgeOpen);
    const drawer = root.querySelector<HTMLElement>('.drawer')!; drawer.inert = !this.edgeOpen;
    drawer.setAttribute('aria-hidden', String(!this.edgeOpen));
    root.querySelector('.sensor')!.setAttribute('aria-expanded', String(this.edgeOpen));
  }

  private folderTreeHtml(tree: ProjectFolderTreeResult): string {
    const output: string[] = [];
    const draggableFolder = this.options.dragDropEnabled !== false && Boolean(this.options.onMoveFolder || this.options.onReorderFolders || this.options.onDropAction);
    const stack: Array<ProjectFolderTreeNode | string> = [...tree.roots].reverse();
    while (stack.length) {
      const entry = stack.pop()!;
      if (typeof entry === 'string') { output.push(entry); continue; }
      const parentAttr = escapeHtml(entry.parentId ?? '');
      const isOpen = !this.closedFolders.has(entry.id);
      output.push(`<details class="folder" data-folder-node="${escapeHtml(entry.id)}" data-parent-id="${parentAttr}" data-rendered-open="${isOpen}" ${isOpen ? 'open' : ''}><summary data-drop-kind="folder" data-folder="${escapeHtml(entry.id)}" data-parent-id="${parentAttr}" data-project="${escapeHtml(entry.projectKey)}" draggable="${draggableFolder}">${folderIcons()}${escapeHtml(entry.name)} <span class="count">${formatCompactCount(entry.totalSessionCount)}</span></summary>`);
      output.push(entry.sessions.filter((session) => this.matchesTag(session)).map((session) => this.rowHtml(session, this.selected.has(session.conversationId))).join(''));
      output.push(`<button data-new-parent="${escapeHtml(entry.id)}" aria-label="${escapeHtml(cdpT(`在 ${entry.name} 内新建分区`, `New subfolder in ${entry.name}`))}" ${this.options.onCreateFolder ? '' : 'disabled'}>${escapeHtml(cdpT('＋ 子分区', '+ Subfolder'))}</button>`);
      stack.push('</details>', ...[...entry.children].reverse());
    }
    output.push(`<div data-drop-kind="folder" data-folder="" data-project="${escapeHtml(this.data.activeProject ?? '')}"><p class="muted">${escapeHtml(cdpT('未分组', 'Ungrouped'))} · ${formatCompactCount(tree.ungrouped.length)}</p>${tree.ungrouped.filter((session) => this.matchesTag(session)).map((session) => this.rowHtml(session, this.selected.has(session.conversationId))).join('')}</div>`);
    return output.join('');
  }

  private filesHtml(): string {
    if (this.data.fileTree && !this.data.fileTree.ok) return `<div class="empty">${escapeHtml(this.data.fileTree.error || cdpT('文件目录读取失败', 'Failed to read directory'))}</div>`;
    const entries = new Map(this.fileEntries);
    for (const entry of this.fileEntries.values()) {
      const parts = entry.relPath.split('/');
      for (let length = 1; length < parts.length; length++) {
        const path = parts.slice(0, length).join('/');
        if (!entries.has(path)) entries.set(path, { name: parts[length - 1], relPath: path, kind: 'dir', size: 0, mtimeMs: 0, sensitive: false, extension: '' });
      }
    }
    const children = new Map<string, WorkspaceTreeEntry[]>();
    for (const entry of entries.values()) {
      if (!safeRelativePath(entry.relPath)) continue;
      const parent = entry.relPath.includes('/') ? entry.relPath.slice(0, entry.relPath.lastIndexOf('/')) : '';
      const group = children.get(parent) ?? []; group.push(entry); children.set(parent, group);
    }
    for (const group of children.values()) group.sort((a, b) => Number(b.kind === 'dir') - Number(a.kind === 'dir') || a.name.localeCompare(b.name));
    const stack: Array<WorkspaceTreeEntry | string> = [...(children.get('') ?? [])].reverse();
    const html: string[] = [];
    while (stack.length) {
      const entry = stack.pop()!;
      if (typeof entry === 'string') { html.push(entry); continue; }
      if (entry.kind === 'dir') {
        html.push(`<details class="folder" data-file-dir="${escapeHtml(entry.relPath)}" ${this.openFiles.has(entry.relPath) ? 'open' : ''}><summary>${folderIcons()}${escapeHtml(entry.name)}</summary>`);
        stack.push('</details>', ...[...(children.get(entry.relPath) ?? [])].reverse());
      } else html.push(`<button data-file="${escapeHtml(entry.relPath)}" draggable="${this.options.dragDropEnabled !== false}" title="${escapeHtml(entry.relPath)}">${entry.sensitive ? '◇' : '▧'} ${escapeHtml(entry.name)}</button>`);
    }
    return `<div class="files">${html.join('') || `<p class="empty">${escapeHtml(cdpT('暂无文件；展开目录后显示内容。', 'No files yet; expand a folder to load contents.'))}</p>`}</div>`;
  }

  private renderEdge(): void {
    const root = this.hosts.get(EDGE_DOCK_HOST_ID)?.shadowRoot; if (!root) return;
    // 分类推送不能销毁正在输入的分区表单；提交后再渲染最新数据。
    if (this.edgeTab === 'sessions' && root.querySelector('.new-folder')) return;
    for (const button of root.querySelectorAll<HTMLElement>('[data-edge-tab]')) button.setAttribute('aria-selected', String(button.dataset.edgeTab === this.edgeTab));
    const body = root.querySelector('.dock-body')!;
    if (this.edgeTab === 'files') { body.innerHTML = this.filesHtml(); return; }
    if (this.edgeTab === 'radar') { body.innerHTML = this.sessions().filter((session) => session.state !== 'idle').map((session) => this.rowHtml(session, this.selected.has(session.conversationId))).join('') || `<p class="empty">${escapeHtml(cdpT('当前没有需要关注的会话。', 'No conversations need attention right now.'))}</p>`; return; }
    const taxonomy = this.taxonomy();
    const tree = buildProjectFolderTree(taxonomy?.folders ?? [], this.data.sessions ?? [], { projectKey: this.data.activeProject || undefined, taxonomy, projectLabels: this.projectLabels(), projectAliases: this.data.projectAliases });
    const tags = taxonomy?.tags.map((tag) => `<button class="tag" data-tag-filter="${escapeHtml(tag.id)}" data-drop-kind="tag" data-tag="${escapeHtml(tag.id)}" aria-pressed="${this.tagFilter === tag.id}">${escapeHtml(tag.name)}</button>`).join('') ?? '';
    body.innerHTML = `<div class="tag-filter">${tags}</div><div class="folder-header" data-drop-kind="project-root" data-project="${escapeHtml(this.data.activeProject ?? '')}"><button data-new-parent="" ${this.options.onCreateFolder ? '' : 'disabled'}>${escapeHtml(cdpT('＋ 新建分区', '+ New Folder'))}</button><span class="muted">${escapeHtml(cdpT(`已选 ${this.selected.size} 条`, `${this.selected.size} selected`))}</span></div>${this.folderTreeHtml(tree)}`;
  }

  /** 兼容 Antigravity v2.38–v2.40+ 侧栏插件行/内联分组包裹层，向上规避至整栏宿主容器 */
  private resolveSidebarContainer(anchor: HTMLElement | null, fallbackToParent: boolean): HTMLElement | null {
    const rawContainer = anchor?.closest<HTMLElement>(SIDEBAR_CONTAINER_SELECTOR) ?? (fallbackToParent ? anchor?.parentElement : anchor) ?? null;
    if (!rawContainer) return null;
    const testId = rawContainer.getAttribute('data-testid') || '';
    const isPluginWrapper =
      /\bgroup\/plugin-row\b/.test(rawContainer.className || '') ||
      testId === 'sidebar-plugins-item' ||
      testId === 'sidebar-plugins-section';
    if (!isPluginWrapper) return rawContainer;
    const up = rawContainer.parentElement;
    if (!fallbackToParent && (!up || up === document.body || up === document.documentElement)) return anchor;
    return up ?? rawContainer;
  }

  private scheduleSiblingTransitionRecheck(): void {
    if (this.disposed) return;
    if (this.siblingTransitionTimer !== null) clearTimeout(this.siblingTransitionTimer);
    // 覆盖 v2.40 内联 Plugins 折叠 CSS 高度过渡结束后的真实 top 坐标，坐标无变化时零 DOM 写入
    this.siblingTransitionTimer = setTimeout(() => {
      this.siblingTransitionTimer = null;
      if (!this.disposed) this.syncSidebarTreeGeometry();
    }, 220);
  }

  private configureObserver(): void {
    this.observer?.disconnect(); this.observedSidebar = null;
    if ((this.options.sidebarBadgesEnabled === false && !this.treeEnabled()) || this.disposed) { this.observer = null; return; }
    if (!this.observer) this.observer = new MutationObserver((records) => {
      if (this.disposed) return;
      let siblingAttrChanged = false;
      let relevant = false;
      for (const record of records) {
        if (record.target instanceof Element && record.target.closest(`[${SIDEBAR_BADGE_ATTR}], [data-agy-prism-sidebar-status-style], [id^="agy-prism-"]`)) continue;
        // 尚无侧栏时仅作轻量等待，聊天正文的流式子节点变化不能唤醒侧栏同步。
        if (record.target instanceof Element && record.target.closest('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"]')) continue;
        // 过滤主聊天区与虚拟列表内部高频 style/class 动画噪音；仅放行锚点之外的侧栏兄弟节点（如 v2.40 内联 Plugins 折叠）以同步浮层 top 偏移。
        if (record.type === 'attributes' && (record.attributeName === 'style' || record.attributeName === 'class')) {
          if (!(record.target instanceof Element) || !this.sidebarAnchor) continue;
          if (record.target === this.sidebarAnchor || record.target.contains(this.sidebarAnchor)) {
            relevant = true;
            continue;
          }
          if (this.sidebarAnchor.contains(record.target)) continue;
          const isSidebarSibling = Boolean(this.observedSidebar && this.observedSidebar !== document.body && this.observedSidebar.contains(record.target));
          if (isSidebarSibling) {
            siblingAttrChanged = true;
            relevant = true;
          }
          continue;
        }
        relevant = true;
        if (
          record.target instanceof Element &&
          this.sidebarAnchor &&
          record.target !== this.sidebarAnchor &&
          !this.sidebarAnchor.contains(record.target) &&
          this.observedSidebar &&
          this.observedSidebar !== document.body &&
          this.observedSidebar.contains(record.target)
        ) {
          siblingAttrChanged = true;
        }
      }
      if (siblingAttrChanged) this.scheduleSiblingTransitionRecheck();
      if (!relevant || this.syncQueued) return;
      this.syncQueued = true;
      queueMicrotask(() => { this.syncQueued = false; if (!this.disposed) { this.syncSidebarBadges(); this.syncSidebarTreeGeometry(); this.syncHostProjectsFromDom(); } });
    });
    this.observeSidebar();
  }

  // 优先独立侧栏子树，锚点缺失时才临时观察页面；重挂载或模式切换时自动换回新容器。
  private observeSidebar(anchor = document.querySelector<HTMLElement>('[data-testid="conversation-list-sidebar"], [data-sidebar-scroll-container="true"]')): void {
    if (this.disposed || !this.observer || (this.options.sidebarBadgesEnabled === false && !this.treeEnabled())) return;
    const container = this.resolveSidebarContainer(anchor, false) ?? anchor;
    const target = container && container !== document.body && container !== document.documentElement ? container : document.body;
    if (this.observedSidebar === target && target.isConnected) return;
    this.observer.disconnect(); this.observedSidebar = target;
    this.observer.observe(target, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'data-conversation-id', 'data-cascade-id', 'data-testid', 'data-sidebar-scroll-container', 'style', 'class', 'hidden'],
    });
  }

  private restoreSavedNativeTitles(): void {
    for (const [el, prev] of this.savedNativeTitles) {
      if (el.isConnected && !el.hasAttribute('title')) el.setAttribute('title', prev);
    }
    this.savedNativeTitles.clear();
  }

  private suppressNativeTitle(el: HTMLElement | null): void {
    if (!el || this.savedNativeTitles.has(el)) return;
    const prev = el.getAttribute?.('title');
    if (prev !== null && prev !== undefined && prev !== '') {
      this.savedNativeTitles.set(el, prev);
      el.removeAttribute('title');
    }
  }

  hideNativeRowTooltip(): void {
    if (this.nativeTipTimer !== null) {
      clearTimeout(this.nativeTipTimer);
      this.nativeTipTimer = null;
    }
    this.nativeTipRow = null;
    this.nativeTipTitleEl = null;
    this.nativeTipConversationId = '';
    if (this.nativeTipDescribedEl) {
      if (this.nativeTipPrevDescribedBy) this.nativeTipDescribedEl.setAttribute('aria-describedby', this.nativeTipPrevDescribedBy);
      else this.nativeTipDescribedEl.removeAttribute('aria-describedby');
      this.nativeTipDescribedEl = null;
      this.nativeTipPrevDescribedBy = null;
    }
    if (this.nativeTipSrNode) {
      this.nativeTipSrNode.remove();
      this.nativeTipSrNode = null;
    }
    this.restoreSavedNativeTitles();
    if (this.hosts.has(NATIVE_ROW_TOOLTIP_HOST_ID)) this.removeHost(NATIVE_ROW_TOOLTIP_HOST_ID);
  }

  private isNativeModeActive(): boolean {
    return !this.treeEnabled() || this.sidebarViewMode === 'native';
  }

  private resolveNativeTipTrigger(target: EventTarget | null, requireTitleZone: boolean): { row: HTMLElement; titleEl: HTMLElement | null } | null {
    if (this.disposed || this.options.sidebarBadgesEnabled === false || !this.isNativeModeActive()) return null;
    const el = target instanceof Element ? target : null;
    if (!el || typeof el.closest !== 'function') return null;
    if (el.closest('[id^="agy-prism-"], [data-agy-prism-sidebar-badge]')) return null;
    const row = el.closest<HTMLElement>('[data-testid="conversation-row-sidebar"]');
    if (!row) return null;
    // 排除行内操作按钮（如更多/菜单按钮），保留原生快捷操作优先。
    const btn = el.closest('button');
    if (btn && btn !== row && !btn.querySelector('[data-testid="conversation-title"]')) return null;
    const titleEl = findNativeTitleNode(row);
    if (requireTitleZone) {
      if (titleEl) {
        if (el !== titleEl && !titleEl.contains(el)) return null;
      } else {
        const timeEl = findNativeTimeNode(row, null);
        if (timeEl && (el === timeEl || timeEl.contains(el))) return null;
      }
    }
    return { row, titleEl };
  }

  private onNativeRowPointerOver(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    const hit = this.resolveNativeTipTrigger(event.target, true);
    if (!hit) {
      if (this.nativeTipRow || this.nativeTipTimer !== null) {
        const el = event.target instanceof Element ? event.target : null;
        const zone = this.nativeTipTitleEl ?? this.nativeTipRow;
        if (!el || !zone || !zone.contains(el)) this.hideNativeRowTooltip();
      }
      return;
    }
    if (this.nativeTipRow === hit.row && this.nativeTipTitleEl === hit.titleEl && (this.nativeTipTimer !== null || this.hosts.has(NATIVE_ROW_TOOLTIP_HOST_ID))) {
      return;
    }
    this.scheduleNativeRowTooltip(hit.row, hit.titleEl);
  }

  private onNativeRowPointerOut(event: PointerEvent): void {
    if (!this.nativeTipRow && this.nativeTipTimer === null) return;
    const zone = this.nativeTipTitleEl ?? this.nativeTipRow;
    const related = event.relatedTarget;
    if (zone && related instanceof Node && zone.contains(related)) return;
    this.hideNativeRowTooltip();
  }

  private onNativeRowFocusIn(event: FocusEvent): void {
    const hit = this.resolveNativeTipTrigger(event.target, false);
    if (!hit) {
      if (this.nativeTipRow || this.nativeTipTimer !== null) this.hideNativeRowTooltip();
      return;
    }
    const el = event.target instanceof Element ? event.target : null;
    let focusVisible = this.lastInputWasKeyboard;
    if (!focusVisible && el && typeof el.matches === 'function') {
      try { focusVisible = el.matches(':focus-visible'); } catch { /* 忽略测试 DOM 不支持 :focus-visible */ }
    }
    if (!focusVisible) return;
    this.scheduleNativeRowTooltip(hit.row, hit.titleEl);
  }

  private onNativeRowFocusOut(event: FocusEvent): void {
    if (!this.nativeTipRow && this.nativeTipTimer === null) return;
    const related = event.relatedTarget;
    if (this.nativeTipRow && related instanceof Node && this.nativeTipRow.contains(related)) return;
    this.hideNativeRowTooltip();
  }

  private scheduleNativeRowTooltip(row: HTMLElement, titleEl: HTMLElement | null): void {
    this.hideNativeRowTooltip();
    const info = hostRowInfo(row);
    if (!info) return;
    const session = this.findSession(info.conversationId);
    if (!session) return;
    this.nativeTipRow = row;
    this.nativeTipTitleEl = titleEl;
    this.nativeTipConversationId = info.conversationId;
    // 悬停期间暂存宿主原生 title，避免浏览器原生黄框与紧凑浮层双层重叠；离开/卸载时 100% 还原。
    this.suppressNativeTitle(titleEl);
    this.suppressNativeTitle(row.querySelector<HTMLElement>('a[href*="/c/"]'));
    this.suppressNativeTitle(row);
    this.nativeTipTimer = setTimeout(() => {
      this.nativeTipTimer = null;
      this.showNativeRowTooltip(row, titleEl);
    }, NATIVE_ROW_TIP_DELAY_MS);
  }

  private showNativeRowTooltip(row: HTMLElement, titleEl: HTMLElement | null): void {
    if (this.disposed || this.options.sidebarBadgesEnabled === false || !this.isNativeModeActive() || !row.isConnected) {
      this.hideNativeRowTooltip();
      return;
    }
    if (hasVisibleHostTooltipOrMenu()) {
      this.hideNativeRowTooltip();
      return;
    }
    const info = hostRowInfo(row);
    if (!info || info.conversationId !== this.nativeTipConversationId) {
      this.hideNativeRowTooltip();
      return;
    }
    const session = this.findSession(info.conversationId);
    if (!session) {
      this.hideNativeRowTooltip();
      return;
    }
    const now = Date.now();
    const theme = this.currentTheme();
    const visual = resolveSessionStatusVisual(session.state, theme);
    const hasValidTime = validSessionTime(session.updatedAtMs);
    const timeDisplay = hasValidTime ? formatSessionTimeDisplay(session.updatedAtMs, now) : null;
    const nativeTimeNode = findNativeTimeNode(row, titleEl);
    const nativeTimeText = (nativeTimeNode?.textContent ?? '').trim();
    const relTimeText = timeDisplay && timeDisplay.text !== '—' ? timeDisplay.text : nativeTimeText;
    const bucketLabel = timeDisplay ? timeDisplay.shortLabel : '';
    const folderPath = this.options.taxonomyEnabled !== false && session.folderPath
      ? session.folderPath.split('/').filter(Boolean).join(' / ')
      : '';
    const tags = this.options.taxonomyEnabled !== false && session.tags?.length
      ? session.tags.map((tag) => this.tagName(tag)).filter(Boolean)
      : [];
    const truncated = Boolean(
      titleEl
      && typeof titleEl.scrollWidth === 'number'
      && typeof titleEl.clientWidth === 'number'
      && titleEl.clientWidth > 0
      && titleEl.scrollWidth > titleEl.clientWidth + 1
    );
    const titleBlock = truncated ? `<strong>${escapeHtml(session.title)}</strong>` : '';
    const pathBlock = folderPath ? `<div class="path">${ptIcon('ptFolder', 14)}<span>${escapeHtml(folderPath)}</span></div>` : '';
    const stateCls = `state-${visual.kind}`;
    const detailParts = [
      `<span class="${stateCls}" data-tip-state="${visual.state}">${escapeHtml(visual.shortLabel)}</span>`,
      relTimeText ? `<span data-tip-time="">${escapeHtml(relTimeText)}</span>` : '',
      bucketLabel ? `<span data-tip-bucket="${timeDisplay!.bucket}">${escapeHtml(bucketLabel)}</span>` : ''
    ].filter(Boolean);
    const detailBlock = detailParts.length ? `<div class="detail">${detailParts.join('<span class="split" aria-hidden="true"></span>')}</div>` : '';
    const tagsBlock = tags.length
      ? `<div class="tags">${tags.map((tag) => `<span class="tip-tag">${escapeHtml(tag)}</span>`).join('')}</div>`
      : '';
    if (!titleBlock && !pathBlock && !detailBlock && !tagsBlock) {
      this.hideNativeRowTooltip();
      return;
    }

    const host = this.mount(
      NATIVE_ROW_TOOLTIP_HOST_ID,
      'inset:0;pointer-events:none;',
      `<div class="native-row-tip" role="tooltip" data-has-path="${Boolean(folderPath)}"></div>`
    );
    const tip = host.shadowRoot!.querySelector<HTMLElement>('.native-row-tip')!;
    tip.dataset.hasPath = String(Boolean(folderPath));
    tip.innerHTML = `${titleBlock}${pathBlock}${detailBlock}${tagsBlock}`;

    const rowRect = row.getBoundingClientRect?.();
    const titleRect = (titleEl ?? row).getBoundingClientRect?.();
    const anchorEl = this.sidebarAnchor?.isConnected
      ? this.sidebarAnchor
      : queryHostSelector<HTMLElement>(document, 'sidebarContainer', false)?.element ?? null;
    const sideRect = anchorEl?.getBoundingClientRect?.();
    const vw = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 800;
    const minLeft = sideRect && sideRect.width > 0 ? Math.max(8, sideRect.left + 8) : 8;
    const maxRight = sideRect && sideRect.width > 0 ? Math.min(vw - 8, sideRect.right - 10) : vw - 10;
    const maxBottom = sideRect && sideRect.height > 0 ? Math.min(vh - 7, sideRect.bottom - 7) : vh - 7;
    if (sideRect && sideRect.width > 0 && typeof tip.style?.setProperty === 'function') {
      tip.style.setProperty('--tip-max-w', `${Math.round(sideRect.width)}px`);
    }
    const tipW = tip.offsetWidth || 220;
    const tipH = tip.offsetHeight || (folderPath ? 64 : 40);
    const rawLeft = titleRect && titleRect.width > 0 ? titleRect.left - 3 : (rowRect ? rowRect.left + 40 : minLeft);
    const clampedLeft = Math.max(minLeft, Math.min(Math.max(minLeft, maxRight - tipW), Math.round(rawLeft)));
    const below = rowRect ? Math.round(rowRect.bottom + 4) : 12;
    const above = rowRect ? Math.round(rowRect.top - tipH - 4) : 12;
    const finalTop = below + tipH <= maxBottom ? below : Math.max(6, above);
    tip.style.left = `${clampedLeft}px`;
    tip.style.top = `${finalTop}px`;

    // 同步同文档可读的无障碍描述节点（关闭或卸载时立即清理，不残留 DOM）。
    const srText = [
      truncated ? session.title : '',
      folderPath,
      this.statusTooltip(visual, session),
      relTimeText,
      bucketLabel,
      ...tags
    ].filter(Boolean).join(' · ');
    const describedTarget = row.querySelector<HTMLElement>('a[href*="/c/"]') ?? row;
    if (!this.nativeTipSrNode) {
      this.nativeTipSrNode = document.createElement('span');
      this.nativeTipSrNode.id = NATIVE_ROW_TOOLTIP_SR_ID;
      this.nativeTipSrNode.setAttribute('role', 'tooltip');
      this.nativeTipSrNode.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;pointer-events:none;';
      document.body.appendChild(this.nativeTipSrNode);
    }
    this.nativeTipSrNode.textContent = srText;
    if (this.nativeTipDescribedEl !== describedTarget) {
      if (this.nativeTipDescribedEl) {
        if (this.nativeTipPrevDescribedBy) this.nativeTipDescribedEl.setAttribute('aria-describedby', this.nativeTipPrevDescribedBy);
        else this.nativeTipDescribedEl.removeAttribute('aria-describedby');
      }
      this.nativeTipDescribedEl = describedTarget;
      this.nativeTipPrevDescribedBy = describedTarget.getAttribute('aria-describedby');
      describedTarget.setAttribute('aria-describedby', NATIVE_ROW_TOOLTIP_SR_ID);
    }
  }

  private cleanupManagedRow(row: HTMLElement, disconnectForMutation: () => void): void {
    const staleBadge = this.badges.get(row);
    if (staleBadge) {
      disconnectForMutation();
      staleBadge.badge.remove();
      this.badges.delete(row);
    }
    const managed = this.managedRows.get(row);
    if (managed) {
      disconnectForMutation();
      row.removeAttribute(SIDEBAR_MANAGED_ATTR);
      row.removeAttribute(SIDEBAR_STATE_ATTR);
      row.removeAttribute(SIDEBAR_COMPACT_ATTR);
      managed.timeNode?.removeAttribute(NATIVE_TIME_ATTR);
      managed.timeNode?.removeAttribute(NATIVE_TIME_HIDDEN_ATTR);
      managed.unreadDot?.removeAttribute(NATIVE_UNREAD_HIDDEN_ATTR);
      this.managedRows.delete(row);
    }
    if (this.nativeTipRow === row) this.hideNativeRowTooltip();
  }

  syncSidebarBadges(): void {
    if (this.disposed) return;
    let observerDisconnected = false;
    // 仅在真正发生 DOM 修改时才断开 MutationObserver，零变更刷新跳过无意义的 disconnect/observe 周期。
    const disconnectForMutation = () => {
      if (!observerDisconnected) {
        this.observer?.disconnect();
        this.observedSidebar = null;
        observerDisconnected = true;
      }
    };
    try {
      const enabled = this.options.sidebarBadgesEnabled !== false;
      const rows = enabled ? [...document.querySelectorAll<HTMLElement>('[data-testid="conversation-row-sidebar"]')] : [];
      const liveRows = new Set(rows);
      for (const row of [...this.managedRows.keys()]) {
        if (!liveRows.has(row) || !row.isConnected) this.cleanupManagedRow(row, disconnectForMutation);
      }
      for (const [row, entry] of [...this.badges.entries()]) {
        if (!liveRows.has(row) || !row.isConnected) { disconnectForMutation(); entry.badge.remove(); this.badges.delete(row); }
      }
      for (const row of [...this.activeRows]) {
        if (!liveRows.has(row) || !row.isConnected) { disconnectForMutation(); row.removeAttribute(SIDEBAR_ACTIVE_ATTR); this.activeRows.delete(row); }
      }
      if (!enabled && (this.nativeTipRow || this.nativeTipTimer !== null)) this.hideNativeRowTooltip();
      const sessions = new Map(this.sessions().map((session) => [session.conversationId, session]));
      const theme = this.currentTheme();
      const themeMode = this.options.themeMode ?? 'host';
      const accentPreset = this.options.accentPreset;
      const np = resolveNativeSidebarPalette(themeMode, theme.isDark, accentPreset, theme);
      const themeKey = `${themeMode}|${theme.isDark ? 1 : 0}|${accentPreset ?? ''}|${theme.accent}|${np.activeBg}|${np.activeFg}|${np.marker}`;
      const reducedMotion = this.options.motionLevel === 'off' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!rows.length && !this.treeEnabled() && !enabled) {
        this.resizeObserver?.disconnect(); this.resizeObserver = null; this.sidebarAnchor = null; this.lastSidebarRect = null;
      }
      // 复用 ResizeObserver/几何同步维护的宽度档位，不在无行或已绑定锚点时重复触发同步布局测量。
      const widthTier = rows.length && !this.sidebarAnchor?.isConnected
        ? this.syncSidebarWidthTier(null, rows[0])
        : this.sidebarWidthTier;
      const nativeTier = this.nativeLayoutTier;

      let sampleRow: HTMLElement | null = null;
      let sampleTitle: HTMLElement | null = null;

      for (const row of rows) {
        const info = hostRowInfo(row);
        // 虚拟行复用时立即转移当前标记并取消旧行提示，即使快照未到达也不保留旧高亮或旧浮层。
        if (this.nativeTipRow === row && info?.conversationId !== this.nativeTipConversationId) {
          this.hideNativeRowTooltip();
        }
        const isActive = Boolean(info && info.conversationId === this.data.activeConversationId);
        if (isActive) {
          if (row.getAttribute(SIDEBAR_ACTIVE_ATTR) !== '1') { disconnectForMutation(); row.setAttribute(SIDEBAR_ACTIVE_ATTR, '1'); }
          this.activeRows.add(row);
        } else {
          if (row.hasAttribute(SIDEBAR_ACTIVE_ATTR)) { disconnectForMutation(); row.removeAttribute(SIDEBAR_ACTIVE_ATTR); }
          this.activeRows.delete(row);
        }
        if (!info) {
          this.cleanupManagedRow(row, disconnectForMutation);
          continue;
        }
        const session = sessions.get(info.conversationId);
        if (!session) {
          this.cleanupManagedRow(row, disconnectForMutation);
          continue;
        }
        const visual = resolveSessionStatusVisual(session.state, theme);
        const live = isLiveNativeState(visual.state);
        const unread = visual.state === 'unread_done';
        const titleNode = findNativeTitleNode(row);
        if (!sampleRow) { sampleRow = row; sampleTitle = titleNode; }
        const timeNode = findNativeTimeNode(row, titleNode);
        const unreadDot = findNativeUnreadDot(row, titleNode, timeNode);
        const hideTime = live && Boolean(timeNode);
        const hideUnread = Boolean(unreadDot) && (unread || live || isActive);
        const statusTip = this.statusTooltip(visual, session);
        const signature = `${info.conversationId}\0${getCdpLocale()}\0${visual.state}\0${isActive ? 1 : 0}\0${live ? visual.shortLabel : ''}\0${statusTip}\0${hideTime ? 1 : 0}\0${hideUnread ? 1 : 0}\0${themeKey}\0${reducedMotion ? 1 : 0}`;
        const managed = this.managedRows.get(row);
        const existingBadge = this.badges.get(row);
        const badgeStillValid = live
          ? Boolean(existingBadge?.badge.isConnected && (timeNode ? existingBadge.badge.nextSibling === timeNode : existingBadge.badge.parentNode === row))
          : !existingBadge;
        if (managed?.signature === signature && managed.timeNode === timeNode && managed.unreadDot === unreadDot && badgeStillValid) {
          if (row.getAttribute(SIDEBAR_COMPACT_ATTR) !== nativeTier) { disconnectForMutation(); row.setAttribute(SIDEBAR_COMPACT_ATTR, nativeTier); }
          if (existingBadge) {
            if (existingBadge.badge.dataset.widthTier !== widthTier) { disconnectForMutation(); existingBadge.badge.dataset.widthTier = widthTier; }
            if (existingBadge.badge.dataset.nativeLayout !== nativeTier) { disconnectForMutation(); existingBadge.badge.dataset.nativeLayout = nativeTier; }
          }
          continue;
        }
        disconnectForMutation();
        if (managed) {
          if (managed.timeNode && managed.timeNode !== timeNode) {
            managed.timeNode.removeAttribute(NATIVE_TIME_ATTR);
            managed.timeNode.removeAttribute(NATIVE_TIME_HIDDEN_ATTR);
          }
          if (managed.unreadDot && managed.unreadDot !== unreadDot) {
            managed.unreadDot.removeAttribute(NATIVE_UNREAD_HIDDEN_ATTR);
          }
        }
        row.setAttribute(SIDEBAR_MANAGED_ATTR, '1');
        row.setAttribute(SIDEBAR_STATE_ATTR, visual.state);
        row.setAttribute(SIDEBAR_COMPACT_ATTR, nativeTier);
        if (timeNode) {
          timeNode.setAttribute(NATIVE_TIME_ATTR, '1');
          if (hideTime) timeNode.setAttribute(NATIVE_TIME_HIDDEN_ATTR, '1');
          else timeNode.removeAttribute(NATIVE_TIME_HIDDEN_ATTR);
        }
        if (unreadDot) {
          if (hideUnread) unreadDot.setAttribute(NATIVE_UNREAD_HIDDEN_ATTR, '1');
          else unreadDot.removeAttribute(NATIVE_UNREAD_HIDDEN_ATTR);
        }
        this.badges.get(row)?.badge.remove();
        this.badges.delete(row);
        // 仅在运行中/待批准/待输入/异常/停滞 5 种实时状态临时用「图标 + 短文字」替代时间；
        // 普通已读与未读完成不插常驻胶囊，保持原生时间与清爽扫描密度。
        if (live) {
          const glyph = nativeLiveGlyph(visual.state);
          const tail = document.createElement('span');
          tail.setAttribute(SIDEBAR_BADGE_ATTR, '1');
          tail.setAttribute('data-sidebar-live', '1');
          tail.dataset.state = visual.state;
          tail.dataset.kind = visual.kind;
          tail.dataset.widthTier = widthTier;
          tail.dataset.nativeLayout = nativeTier;
          tail.setAttribute('aria-label', statusTip);
          tail.style.cssText = `display:inline-flex;align-items:center;justify-content:flex-end;gap:${nativeTier === 'xs' ? 2 : nativeTier === 'narrow' ? 4 : 5}px;flex:0 0 auto;font-size:11.5px;line-height:18px;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none;`;
          if (glyph) tail.innerHTML = ptIcon(glyph, 13, 'agy-live-ico');
          const text = document.createElement('span');
          text.setAttribute('data-sidebar-status-text', '');
          text.textContent = visual.shortLabel;
          tail.appendChild(text);
          const actionSlot = !timeNode ? findNativeActionSlot(row) : null;
          if (timeNode?.parentNode) timeNode.parentNode.insertBefore(tail, timeNode);
          else if (actionSlot?.parentNode) actionSlot.parentNode.insertBefore(tail, actionSlot);
          else row.appendChild(tail);
          this.badges.set(row, { badge: tail, signature });
        }
        this.managedRows.set(row, { conversationId: info.conversationId, timeNode, unreadDot, signature });
      }

      if (this.managedRows.size || this.badges.size || this.activeRows.size) {
        // 结合宿主实际左侧缩进只读校准标记中轴（绝不改 row.style）；无真实几何时回退定稿 16/14/12px。
        let markXWide = 16;
        let markXNarrow = 14;
        let markXXs = 12;
        if (sampleRow) {
          const rRect = sampleRow.getBoundingClientRect?.();
          const sRect = this.sidebarAnchor?.isConnected && this.lastSidebarRect
            ? this.lastSidebarRect
            : null;
          if (rRect && rRect.width > 0 && sRect && sRect.width > 0) {
            const rowInset = Math.max(0, Math.min(32, Math.round(rRect.left - sRect.left)));
            const tRect = sampleTitle?.getBoundingClientRect?.();
            const titleInRow = tRect && tRect.width > 0 ? Math.round(tRect.left - rRect.left) : 0;
            const clampMark = (axis: number) => {
              let x = Math.max(6, axis - rowInset);
              if (titleInRow > 0 && x + 6 > titleInRow) x = Math.max(5, titleInRow - 7);
              return x;
            };
            markXWide = clampMark(26);
            markXNarrow = clampMark(22);
            markXXs = clampMark(18);
          }
        }
        const r = '[data-testid="conversation-row-sidebar"]';
        const b = `[${SIDEBAR_BADGE_ATTR}="1"]`;
        const baseUnifiedCss = buildNativeSidebarRowCss({
          themeMode,
          isDark: theme.isDark,
          accentPreset,
          palette: theme,
          activeAttr: SIDEBAR_ACTIVE_ATTR,
          locatePulseAttr: SIDEBAR_LOCATE_PULSE_ATTR
        });
        const managedCss = `:where(${r}[${SIDEBAR_MANAGED_ATTR}="1"],${r}[${SIDEBAR_ACTIVE_ATTR}="1"]){position:relative}`
          + `${r}[${SIDEBAR_MANAGED_ATTR}="1"] [data-testid="conversation-title"],${r}[${SIDEBAR_MANAGED_ATTR}="1"] span.truncate,${r}[${SIDEBAR_MANAGED_ATTR}="1"] p.truncate{font-size:13px;line-height:20px;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`
          + `${r}[${SIDEBAR_STATE_ATTR}="unread_done"] [data-testid="conversation-title"],${r}[${SIDEBAR_STATE_ATTR}="unread_done"] span.truncate,${r}[${SIDEBAR_STATE_ATTR}="unread_done"] p.truncate{font-weight:600!important}`
          + `${r}[${SIDEBAR_ACTIVE_ATTR}="1"] [data-testid="conversation-title"],${r}[${SIDEBAR_ACTIVE_ATTR}="1"] span.truncate,${r}[${SIDEBAR_ACTIVE_ATTR}="1"] p.truncate{font-weight:500!important;color:${np.activeFg}!important}`
          + `${r}[${SIDEBAR_MANAGED_ATTR}="1"] [${NATIVE_TIME_ATTR}="1"]{font-size:11.5px;line-height:18px;font-weight:400;font-variant-numeric:tabular-nums;white-space:nowrap;flex-shrink:0;color:${np.muted}}`
          + `[${NATIVE_TIME_HIDDEN_ATTR}="1"],[${NATIVE_UNREAD_HIDDEN_ATTR}="1"]{display:none!important}`
          + `${r}[${SIDEBAR_STATE_ATTR}="unread_done"]:not([${SIDEBAR_ACTIVE_ATTR}="1"]):not([aria-current="page"]):not([aria-current="true"])::before{content:"";position:absolute;left:${markXWide - 3}px;top:0;bottom:0;margin-block:auto;width:6px;height:6px;border-radius:50%;background:${np.accent};pointer-events:none}`
          + `${r}[${SIDEBAR_ACTIVE_ATTR}="1"]::before,${r}[aria-current="page"]::before,${r}[aria-current="true"]::before{content:"";position:absolute;left:${markXWide - 1.5}px;top:0;bottom:0;margin-block:auto;width:3px;height:13px;border-radius:3px;background:${np.marker};pointer-events:none}`
          + `${r}[${SIDEBAR_COMPACT_ATTR}="narrow"][${SIDEBAR_STATE_ATTR}="unread_done"]:not([${SIDEBAR_ACTIVE_ATTR}="1"]):not([aria-current="page"]):not([aria-current="true"])::before{left:${markXNarrow - 3}px}`
          + `${r}[${SIDEBAR_COMPACT_ATTR}="narrow"][${SIDEBAR_ACTIVE_ATTR}="1"]::before,${r}[${SIDEBAR_COMPACT_ATTR}="narrow"][aria-current="page"]::before,${r}[${SIDEBAR_COMPACT_ATTR}="narrow"][aria-current="true"]::before{left:${markXNarrow - 1.5}px}`
          + `${r}[${SIDEBAR_COMPACT_ATTR}="xs"][${SIDEBAR_STATE_ATTR}="unread_done"]:not([${SIDEBAR_ACTIVE_ATTR}="1"]):not([aria-current="page"]):not([aria-current="true"])::before{left:${markXXs - 3}px}`
          + `${r}[${SIDEBAR_COMPACT_ATTR}="xs"][${SIDEBAR_ACTIVE_ATTR}="1"]::before,${r}[${SIDEBAR_COMPACT_ATTR}="xs"][aria-current="page"]::before,${r}[${SIDEBAR_COMPACT_ATTR}="xs"][aria-current="true"]::before{left:${markXXs - 1.5}px}`
          + `${b}[data-sidebar-live="1"]{margin-inline-start:2px;flex-shrink:0}`
          + `${b}[data-sidebar-live="1"][data-native-layout="narrow"],${b}[data-sidebar-live="1"][data-native-layout="xs"]{margin-inline-start:0}`
          + `${b}[data-state="running"]{color:${np.running}!important}`
          + `${b}[data-state="waiting_approval"],${b}[data-state="waiting_input"]{color:${np.waiting}!important}`
          + `${b}[data-state="error"],${b}[data-state="stalled"]{color:${np.issue}!important}`
          + `${b}[data-native-layout="xs"] svg,${b}[data-width-tier="xs"] svg{display:none!important}`;
        const css = `${baseUnifiedCss}\n${managedCss}`;
        if (!this.badgeStyle) {
          disconnectForMutation();
          this.badgeStyle = document.createElement('style'); this.badgeStyle.setAttribute('data-agy-prism-sidebar-status-style', '');
          document.body.appendChild(this.badgeStyle);
        }
        if (this.badgeStyle.textContent !== css) { disconnectForMutation(); this.badgeStyle.textContent = css; }
      } else if (this.badgeStyle) {
        disconnectForMutation();
        this.badgeStyle.remove();
        this.badgeStyle = null;
      }
    } finally {
      if (observerDisconnected || !this.observedSidebar?.isConnected) this.observeSidebar();
    }
  }

  private run(callback: () => void | Promise<void>): void {
    try { Promise.resolve(callback()).catch(() => this.status(cdpT('操作未完成，请重试', 'Action failed. Please try again.'))); }
    catch { this.status(cdpT('操作未完成，请重试', 'Action failed. Please try again.')); }
  }
  private status(message: string): void { if (!this.disposed) for (const host of this.hosts.values()) { const node = host.shadowRoot?.querySelector('.status'); if (node) node.textContent = message; } }

  private activateSession(id: string): void {
    if (this.selected.size > 0 && !(this.selected.size === 1 && this.selected.has(id))) {
      this.selected.clear();
      this.batchDeleteConfirmOpen = false;
      this.selectionAnchor = id;
      this.paintTreeSelection();
    }
    if (this.acknowledgeSession(id)) {
      const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
      const focusedId = (root?.activeElement as HTMLElement | null)?.dataset.session;
      this.syncSidebarBadges(); this.renderSidebarTree(); this.renderEdge(); this.renderSwitcher();
      // 乐观重绘后恢复键盘所在行，后续方向键仍从该会话继续。
      if (focusedId) [...(root?.querySelectorAll<HTMLElement>('[data-session]') ?? [])].find((row) => row.dataset.session === focusedId)?.focus();
    }
    if (!this.options.onSwitchSession) return;
    this.run(() => this.options.onSwitchSession!(id)); this.closeSwitcher();
  }

  private acknowledgeSession(id: string): boolean {
    const session = this.data.sessions?.find((item) => item.conversationId === id);
    if (session?.state !== 'unread_done') return false;
    // 仅替换本地快照与目标对象，回执使用原会话时间，不能确认尚未读到的新消息。
    this.data = { ...this.data, sessions: this.data.sessions!.map((item) => item.conversationId === id ? { ...item, state: 'idle' } : item) };
    this.run(() => this.options.onAcknowledgeSession?.(id, session.updatedAtMs));
    return true;
  }

  private summaryChip(session: SwitcherSessionItem): QuoteChipItem {
    const now = Date.now();
    const content = cdpT(
      `会话：${session.title}\n${session.summary || session.preview || session.headline || '暂无摘要'}`,
      `Chat: ${session.title}\n${session.summary || session.preview || session.headline || 'No summary'}`
    );
    return { id: `session-summary:${now}:${session.conversationId}`, kind: 'session_summary', label: session.title,
      conversationId: session.conversationId, content, estTokens: estimatePreviewTokens(content), createdAtMs: now };
  }

  private sessionAction(action: string, id: string): void {
    const session = this.findSession(id); if (!session) return;
    if (action === 'switch') this.activateSession(id);
    else if (action === 'handoff') this.run(() => this.options.onCopyHandoff?.(session));
    else if (action === 'export') this.run(() => this.options.onExportMarkdown?.([id]));
    else if (action === 'quote') this.run(() => this.options.onAddQuoteChip?.(this.summaryChip(session)));
    else if (action === 'pin') this.run(() => this.options.onSessionAction?.({ conversationId: id, pinned: !session.pinned }));
    else if (action === 'star') this.run(() => this.options.onSessionAction?.({ conversationId: id, starred: !session.starred }));
    else if (action === 'archive') this.run(() => this.options.onSessionAction?.({ conversationId: id, archived: !session.archived }));
  }

  private onClick(event: MouseEvent, hostId: string): void {
    const element = event.target as Element | null;
    if (!element || typeof element.closest !== 'function') return;
    if (hostId === FOLDER_PROMPT_HOST_ID) {
      if (element.hasAttribute('data-fp-backdrop')) {
        if (!this.composing && !this.folderPromptState?.saving) this.closeFolderPromptModal(true);
        return;
      }
      const btn = element.closest<HTMLElement>('[data-fp-action]');
      if (!btn || btn.hasAttribute('disabled') || event.button > 0) return;
      event.preventDefault(); event.stopPropagation();
      const fpAction = btn.dataset.fpAction;
      if (fpAction === 'close') {
        if (!this.folderPromptState?.saving) this.closeFolderPromptModal(true);
      } else if (fpAction === 'generate') {
        void this.triggerFolderPromptAiDraft();
      } else if (fpAction === 'restore-draft') {
        const state = this.folderPromptState;
        const modalRoot = this.hosts.get(FOLDER_PROMPT_HOST_ID)?.shadowRoot;
        const textarea = modalRoot?.querySelector<HTMLTextAreaElement>('[data-folder-prompt-input]');
        if (state && state.previousDraft !== null && textarea) {
          textarea.value = state.previousDraft;
          state.previousDraft = null;
          this.updateFolderPromptModalCounter(textarea);
          const noticeBox = modalRoot?.querySelector<HTMLElement>('[data-fp-notice]');
          if (noticeBox) noticeBox.hidden = true;
          textarea.focus();
        }
      } else if (fpAction === 'save') {
        void this.submitFolderPromptModal();
      } else if (fpAction === 'clear') {
        if (this.folderPromptState?.hadSavedPrompt) {
          void this.submitFolderPromptModal('');
        } else {
          const textarea = this.hosts.get(FOLDER_PROMPT_HOST_ID)?.shadowRoot?.querySelector<HTMLTextAreaElement>('[data-folder-prompt-input]');
          if (textarea) {
            textarea.value = '';
            this.updateFolderPromptModalCounter(textarea);
            textarea.focus();
          }
        }
      }
      return;
    }
    if (hostId === QUICK_SWITCHER_HOST_ID && element.classList.contains('switcher-backdrop')) { this.closeSwitcher(); return; }
    if (hostId === SIDEBAR_TREE_HOST_ID) {
      const iconTrigger = element.closest<HTMLElement>('[data-icon-picker-kind]');
      if (iconTrigger && event.button === 0) {
        event.preventDefault(); event.stopPropagation();
        const kind = iconTrigger.dataset.iconPickerKind === 'folder' ? 'folder' : 'project';
        const folderId = iconTrigger.dataset.folderId;
        const projectKey = iconTrigger.dataset.project ?? '';
        const isSameOpen = this.iconPickerState && this.iconPickerState.kind === kind
          && (kind === 'folder' ? this.iconPickerState.folderId === folderId : this.iconPickerState.projectKey === projectKey);
        if (isSameOpen) {
          this.closeIconPicker(false);
        } else {
          const rect = iconTrigger.getBoundingClientRect?.();
          this.openIconPicker({
            kind,
            projectKey,
            folderId,
            anchorRect: rect ? { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } : null,
          });
        }
        return;
      }
      const quickMoveTrigger = element.closest<HTMLElement>('[data-tree-action="quick-move"]');
      if (quickMoveTrigger?.dataset.sessionId) {
        event.preventDefault(); event.stopPropagation();
        this.openQuickMove([quickMoveTrigger.dataset.sessionId]);
        return;
      }
      if (event.button === 0 && !element.closest('button,input,textarea')) {
        const details = element.closest('summary')?.parentElement as HTMLDetailsElement | null;
        if (details?.matches('details[data-folder-node],details[data-project-group],details[data-ungrouped]')) {
          event.preventDefault();
          if (details.dataset.focused === 'true') return;
          if (details.dataset.empty === 'true' && details.classList.contains('pt-sub-node')) return;
          this.setDetailsOpen(details, !details.open);
          return;
        }
      }
    }
    const target = (event.target as Element).closest<HTMLElement>('button'); if (!target) return;
    if (target.hasAttribute('disabled') || event.button > 0) return;
    const data = target.dataset;
    if (hostId === SIDEBAR_TREE_HOST_ID && data.ptOp) {
      event.preventDefault(); event.stopPropagation();
      this.onHeaderMenuOp(data.ptOp);
      return;
    }
    if (data.viewMode === 'native' || data.viewMode === 'tree') {
      // 从按日平铺列表进入原生模式后，点击原生顶栏「分区」应直接看到分区树视图。
      if (data.viewMode === 'tree' && this.treeLayoutMode !== 'tree') {
        this.treeLayoutMode = 'tree';
        this.focusedFolder = null;
        this.focusOrigin = null;
        this.saveSidebarPrefs();
        this.lastTreeHtml = '';
      }
      this.setSidebarViewMode(data.viewMode);
      return;
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && (data.layoutMode === 'tree' || data.layoutMode === 'list')) {
      event.preventDefault(); event.stopPropagation();
      this.setTreeLayoutMode(data.layoutMode);
      return;
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && this.iconPickerState) {
      if (data.ipTab === 'emoji' || data.ipTab === 'color') {
        event.preventDefault(); event.stopPropagation();
        this.iconPickerState.tab = data.ipTab;
        this.renderIconPicker(data.ipTab === 'emoji');
        return;
      }
      if (data.ipCat) {
        event.preventDefault(); event.stopPropagation();
        this.iconPickerState.activeCategory = data.ipCat;
        const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
        const pop = root?.querySelector<HTMLElement>('.icon-picker-pop');
        if (pop) {
          for (const btn of pop.querySelectorAll<HTMLElement>('[data-ip-cat]')) {
            btn.setAttribute('aria-pressed', String(btn.dataset.ipCat === data.ipCat));
          }
          const scroll = pop.querySelector<HTMLElement>('.ip-scroll');
          const groupEl = scroll?.querySelector<HTMLElement>(`[data-ip-group="${data.ipCat}"]`);
          if (scroll && groupEl) {
            if (typeof groupEl.offsetTop === 'number') scroll.scrollTop = Math.max(0, groupEl.offsetTop - 2);
            else groupEl.scrollIntoView?.({ block: 'start' });
          }
        }
        return;
      }
      if (data.ipVector && this.iconPickerState.kind === 'folder' && this.iconPickerState.folderId) {
        event.preventDefault(); event.stopPropagation();
        this.applyFolderStyle(this.iconPickerState.folderId, { icon: data.ipVector });
        return;
      }
      if (data.ipEmoji) {
        event.preventDefault(); event.stopPropagation();
        this.recordRecentEmoji(data.ipEmoji);
        if (this.iconPickerState.kind === 'folder' && this.iconPickerState.folderId) {
          this.applyFolderStyle(this.iconPickerState.folderId, { icon: data.ipEmoji });
        } else {
          this.applyProjectStyle(this.iconPickerState.projectKey, { icon: data.ipEmoji });
        }
        return;
      }
      if (data.ipColor) {
        event.preventDefault(); event.stopPropagation();
        const keepVectorIcon = this.iconPickerState.currentIcon.startsWith('svg:');
        if (this.iconPickerState.kind === 'folder' && this.iconPickerState.folderId) {
          this.applyFolderStyle(this.iconPickerState.folderId, keepVectorIcon ? { color: data.ipColor } : { color: data.ipColor, icon: '' });
        } else {
          this.applyProjectStyle(this.iconPickerState.projectKey, { color: data.ipColor, icon: '' });
        }
        return;
      }
      if (data.ipAction === 'random') {
        event.preventDefault(); event.stopPropagation();
        const pool = CURATED_EMOJI_GROUPS.flatMap((g) => g.items.map((i) => i.emoji));
        const filtered = pool.filter((e) => e !== this.iconPickerState!.currentIcon);
        const picked = (filtered.length ? filtered : pool)[Math.floor(Math.random() * (filtered.length || pool.length))];
        if (picked) {
          if (this.iconPickerState.kind === 'folder' && this.iconPickerState.folderId) {
            this.applyFolderStyle(this.iconPickerState.folderId, { icon: picked });
          } else {
            this.applyProjectStyle(this.iconPickerState.projectKey, { icon: picked });
          }
        }
        return;
      }
      if (data.ipAction === 'clear') {
        event.preventDefault(); event.stopPropagation();
        if (this.iconPickerState.kind === 'folder' && this.iconPickerState.folderId) {
          this.applyFolderStyle(this.iconPickerState.folderId, { icon: '', color: '' });
        } else {
          this.applyProjectStyle(this.iconPickerState.projectKey, { icon: '', color: '' });
        }
        return;
      }
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && data.smartTile) {
      event.preventDefault(); event.stopPropagation();
      const tile = data.smartTile;
      this.treeStatusFilter = tile === 'all' ? '' : (this.treeStatusFilter === tile ? '' : tile);
      this.renderSidebarTree();
      return;
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && 'folderColorPick' in data && data.folderId) {
      event.preventDefault(); event.stopPropagation();
      this.applyFolderColor(data.folderId, data.folderColorPick ?? '');
      return;
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && 'quickMoveFolder' in data) {
      event.preventDefault(); event.stopPropagation();
      this.commitQuickMove(data.quickMoveFolder ? data.quickMoveFolder : null);
      return;
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && 'editorColor' in data) {
      event.preventDefault(); event.stopPropagation();
      const form = target.closest<HTMLFormElement>('.tree-editor');
      if (form) {
        const picked = data.editorColor ?? '';
        const nextColor = form.dataset.selectedColor === picked ? '' : picked;
        form.dataset.selectedColor = nextColor;
        form.dataset.colorChanged = 'true';
        for (const dot of form.querySelectorAll<HTMLElement>('[data-editor-color]')) {
          dot.setAttribute('aria-pressed', String(dot.dataset.editorColor === nextColor && Boolean(nextColor)));
        }
      }
      return;
    }
    if (data.treeAction) { event.preventDefault(); event.stopPropagation(); this.onTreeAction(target); return; }
    if (hostId === SIDEBAR_TREE_HOST_ID) {
      const forkToggleEl = (event.target as Element).closest<HTMLElement>('[data-fork-toggle]');
      if (forkToggleEl?.dataset.forkToggle) {
        event.preventDefault();
        event.stopPropagation();
        const pid = forkToggleEl.dataset.forkToggle;
        if (this.collapsedForkParents.has(pid)) this.collapsedForkParents.delete(pid);
        else this.collapsedForkParents.add(pid);
        this.lastTreeHtml = '';
        this.renderSidebarTree();
        return;
      }
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && data.projectStatusBtn && data.project !== undefined) {
      event.preventDefault(); event.stopPropagation();
      this.closeProjectStatusMenu(false);
      this.toggleProjectStatusFilter(data.project, data.projectStatusBtn as ProjectQuickStatusKey);
      return;
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && 'projectStatusMore' in data) {
      event.preventDefault(); event.stopPropagation();
      this.toggleProjectStatusMenu(data.projectStatusMore ?? '', target);
      return;
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && data.projectStatusToggle && data.project !== undefined) {
      event.preventDefault(); event.stopPropagation();
      // 菜单内多选勾选保持打开，便于连续勾选多个其他状态。
      this.toggleProjectStatusFilter(data.project, data.projectStatusToggle as ProjectQuickStatusKey);
      return;
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && data.projectStatusPreset === 'attention' && data.project !== undefined) {
      event.preventDefault(); event.stopPropagation();
      const current = new Set(this.getProjectStatusFilters(data.project));
      this.setProjectStatusFilter(data.project, this.isAttentionPresetActive(current) ? '' : 'attention');
      return;
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && 'projectStatusClear' in data) {
      event.preventDefault(); event.stopPropagation();
      this.closeProjectStatusMenu(false);
      this.setProjectStatusFilter(data.projectStatusClear ?? '', '');
      return;
    }
    if (hostId === SIDEBAR_TREE_HOST_ID && (data.treeStatusFilter || data.treeTimeFilter)) {
      event.preventDefault(); event.stopPropagation();
      if (data.treeStatusFilter) this.treeStatusFilter = this.treeStatusFilter === data.treeStatusFilter ? '' : data.treeStatusFilter;
      if (data.treeTimeFilter) this.treeTimeFilter = this.treeTimeFilter === data.treeTimeFilter ? '' : data.treeTimeFilter as TimeBucket;
      this.renderSidebarTree(); return;
    }
    if (data.action === 'close-switcher') { this.closeSwitcher(); return; }
    if (data.action === 'close-edge') { this.toggleEdgeDock(false); return; }
    if (data.action === 'toggle-edge') { this.toggleEdgeDock(); return; }
    if (data.action && data.id) { this.sessionAction(data.action, data.id); return; }
    if (data.filter) {
      const token = data.filter.trim();
      const parts = this.query.trim().split(/\s+/).filter(Boolean);
      const exists = parts.includes(token);
      this.query = (exists ? parts.filter((p) => p !== token) : [...parts, token]).join(' ');
      const input = this.hosts.get(hostId)?.shadowRoot?.querySelector<HTMLInputElement>('[data-search]'); if (input) { input.value = this.query; input.focus(); }
      this.activeIndex = 0; this.renderSwitcher(); return;
    }
    if (data.edgeTab) {
      this.edgeTab = data.edgeTab; this.renderEdge();
      if (data.edgeTab === 'files' && !this.fileEntries.size) this.run(() => this.options.onRequestFiles?.({ rootDir: this.data.rootDir ?? '', relDir: '' }));
      return;
    }
    if ('tagFilter' in data) { this.tagFilter = this.tagFilter === data.tagFilter ? '' : data.tagFilter!; this.renderEdge(); return; }
    if ('newParent' in data) { this.showNewFolder(data.newParent || null); return; }
    if (data.file) { this.run(() => this.options.onOpenFile?.({ rootDir: this.data.rootDir ?? '', relPath: data.file! })); return; }
    if (data.session && hostId === QUICK_SWITCHER_HOST_ID) { this.activeIndex = Number(data.index); this.renderSwitcher(); return; }
    if (data.session) {
      this.selectSession(data.session, event, hostId);
      if (hostId === SIDEBAR_TREE_HOST_ID && !event.metaKey && !event.ctrlKey && !event.shiftKey) this.activateSession(data.session);
    }
  }

  private selectSession(id: string, event: MouseEvent, hostId = EDGE_DOCK_HOST_ID): void {
    const root = this.hosts.get(hostId)?.shadowRoot;
    const visible = [...(root?.querySelectorAll<HTMLElement>('[data-session]') ?? [])].filter((element) => {
      let parent = element.parentElement;
      while (parent) { if (parent.tagName === 'DETAILS' && !(parent as HTMLDetailsElement).open) return false; parent = parent.parentElement; }
      return true;
    }).map((element) => element.dataset.session!);
    if (event.shiftKey && this.selectionAnchor && visible.includes(this.selectionAnchor) && visible.includes(id)) {
      event.preventDefault();
      const start = visible.indexOf(this.selectionAnchor); const end = visible.indexOf(id);
      const range = visible.slice(Math.min(start, end), Math.max(start, end) + 1);
      // 支持 Ctrl/Cmd + Shift 追加连续区间，纯 Shift 替换连续区间
      if (event.metaKey || event.ctrlKey) {
        const next = new Set(this.selected);
        range.forEach((cid) => next.add(cid));
        this.selected = next;
      } else {
        this.selected = new Set(range);
      }
    } else if (event.metaKey || event.ctrlKey) {
      event.preventDefault();
      if (this.selected.has(id)) this.selected.delete(id); else this.selected.add(id);
      this.selectionAnchor = id;
    } else {
      this.selected = new Set([id]); this.selectionAnchor = id;
    }
    // 不重建被点击的节点，避免双击与紧接着开始的原生拖拽丢失目标。
    for (const row of root?.querySelectorAll<HTMLElement>('[data-session]') ?? []) row.setAttribute('aria-selected', String(this.selected.has(row.dataset.session!)));
    this.paintTreeSelection();
    if (hostId !== SIDEBAR_TREE_HOST_ID) this.status(cdpT(`已选 ${this.selected.size} 条 · ⌘/Ctrl 或 Shift 多选`, `${this.selected.size} selected · ⌘/Ctrl or Shift to multi-select`));
  }

  private onDoubleClick(event: Event, hostId: string): void {
    // 侧栏分区树仅由单击控制折叠/展开，新建与重命名统一由右键菜单和图标按钮纳管，避免双击与单击混淆。
    if (hostId === SIDEBAR_TREE_HOST_ID || hostId === FOLDER_PROMPT_HOST_ID) return;
    const row = (event.target as Element).closest<HTMLElement>('[data-session]'); if (row?.dataset.session) this.activateSession(row.dataset.session);
  }

  private onInput(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (target && 'folderPromptInput' in target.dataset) {
      this.updateFolderPromptModalCounter(target as HTMLTextAreaElement);
      return;
    }
    if (this.composing || (event as InputEvent).isComposing) return;
    const input = event.target as HTMLInputElement;
    if ('iconPickerSearch' in input.dataset) {
      if (this.iconPickerState) {
        this.iconPickerState.query = input.value;
        this.renderIconPicker(false);
      }
      return;
    }
    if ('quickMoveInput' in input.dataset) {
      if (this.quickMoveState) {
        this.quickMoveState.query = input.value;
        this.quickMoveState.activeIndex = 0;
        this.renderQuickMovePopover(false);
      }
      return;
    }
    if ('treeSearch' in input.dataset) { this.treeQuery = input.value; this.renderSidebarTree(); }
    else if ('search' in input.dataset) { this.query = input.value; this.activeIndex = 0; this.ranked = []; this.renderSwitcher(); }
    else this.renderSwitcher();
  }

  private showNewFolder(parentId: string | null, hostId = EDGE_DOCK_HOST_ID, requestedProject?: string): void {
    if (!this.options.onCreateFolder) return;
    const root = this.hosts.get(hostId)?.shadowRoot;
    const body = root?.querySelector(hostId === SIDEBAR_TREE_HOST_ID ? '.tree-scroll' : '.dock-body'); if (!body) return;
    root?.querySelector('.new-folder')?.remove();
    const parent = this.taxonomy()?.folders.find((folder) => folder.id === parentId);
    const fallbackProject = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('[data-project-group]')?.dataset.projectGroup ?? '';
    const projectKey = parent?.projectKey || requestedProject || this.data.activeProject || fallbackProject;
    const canonicalGroupKey = this.canonicalProject()(projectKey);
    const container = [...(root?.querySelectorAll<HTMLElement>('[data-folder-node],[data-project-group]') ?? [])]
      .find((node) => parentId ? node.dataset.folderNode === parentId : node.dataset.projectGroup === canonicalGroupKey) ?? body;
    const form = hostId === SIDEBAR_TREE_HOST_ID ? this.treeEditor(container, 'create', projectKey) : document.createElement('form');
    form.classList.add('new-folder'); form.dataset.parent = parentId ?? ''; form.dataset.project = projectKey;
    form.dataset.selectedColor = ''; form.dataset.colorChanged = 'false';
    if (hostId === SIDEBAR_TREE_HOST_ID) {
      form.innerHTML = `<input name="folder-name" aria-label="${escapeHtml(cdpT('新分区名称', 'New folder name'))}" placeholder="${escapeHtml(cdpT('输入分区名称', 'Enter folder name'))}" maxlength="80" required>${this.editorColorPickerHtml()}<div class="tree-editor-actions"><button type="button" data-tree-action="cancel-editor">${escapeHtml(cdpT('取消', 'Cancel'))}</button><button type="submit">${escapeHtml(cdpT('创建', 'Create'))}</button></div>`;
    } else {
      form.innerHTML = `<input name="folder-name" aria-label="${escapeHtml(cdpT('新分区名称', 'New folder name'))}" placeholder="${escapeHtml(cdpT('输入分区名称', 'Enter folder name'))}" maxlength="80" required><button type="submit">${escapeHtml(cdpT('创建', 'Create'))}</button>`;
      body.prepend(form);
    }
    form.querySelector('input')?.focus();
  }

  private onCreateFolder(event: Event): void {
    event.preventDefault(); if (this.composing) return;
    const form = event.target as HTMLFormElement;
    if (form.dataset.pending === 'true') return;
    const name = form.querySelector<HTMLInputElement>('[name="folder-name"]')?.value.trim();
    if (form.dataset.editor !== 'delete' && (!name || name.length > 80)) return;
    const parentId = form.dataset.parent || null;
    const projectKey = form.dataset.project ?? this.data.activeProject ?? '';
    const colorExtra = form.dataset.colorChanged === 'true' ? { color: form.dataset.selectedColor ?? '' } : {};
    form.dataset.pending = 'true';
    this.run(async () => {
      try {
        let outcome: void | boolean;
        if (form.dataset.editor === 'rename') outcome = await this.options.onRenameFolder?.({ folderId: form.dataset.folderId!, name: name!, projectKey, ...colorExtra });
        else if (form.dataset.editor === 'delete') outcome = await this.options.onDeleteFolder?.({ folderId: form.dataset.folderId!, projectKey });
        else outcome = await this.options.onCreateFolder?.({ name: name!, parentId, projectKey, ...colorExtra });
        // 回调明确返回 false 表示后端失败，保留表单与用户输入以便修正重试
        if (outcome === false) return;
        if (!this.disposed) {
          this.composing = false;
          form.remove();
          this.renderEdge();
          this.renderSidebarTree();
          // 若回调返回 true 表示已自行完成刷新，避免双重全量拉取；仅返回 void（兼容旧调用方）时补一次刷新
          if (outcome !== true) await this.options.onRequestRefresh?.();
        }
      } finally { form.dataset.pending = 'false'; }
    });
  }

  private onToggle(event: Event): void {
    const details = event.target as HTMLDetailsElement;
    // 忽略初始解析和托管单击排队的 toggle，仅接收原生键盘等实际改变。
    if (details.dataset.renderedOpen === String(details.open)) return;
    this.setDetailsOpen(details, details.open);
  }

  private setDetailsOpen(details: HTMLDetailsElement, open: boolean): void {
    details.open = open;
    details.dataset.renderedOpen = String(open);
    // 原位改动后旧 HTML 签名已失效，否则筛选恢复到旧默认值时会错误跳过绘制。
    this.lastTreeHtml = '';
    // 单击与键盘操作立即落账，不依赖浏览器异步派发 toggle 的时机。
    this.rememberOpen(details);
    this.syncFoldButtonState();
  }

  private rememberOpen(details: HTMLDetailsElement): void {
    let shouldSaveStorage = false;
    if ('projectGroup' in details.dataset) {
      const projectKey = details.dataset.projectGroup!;
      this.projectOpen.set(projectKey, details.open);
      if (!this.isTemporaryFilterFoldContext(projectKey)) shouldSaveStorage = true;
    }
    if ('ungrouped' in details.dataset) {
      const projectKey = details.dataset.ungrouped!;
      if (details.open) this.ungroupedClosed.delete(projectKey); else this.ungroupedClosed.add(projectKey);
      if (!this.isTemporaryFilterFoldContext(projectKey)) shouldSaveStorage = true;
    }
    if (details.dataset.folderNode) {
      const folderId = details.dataset.folderNode;
      if (details.open) this.closedFolders.delete(folderId); else this.closedFolders.add(folderId);
      const folderProject = details.querySelector<HTMLElement>(':scope > summary')?.dataset.project
        ?? this.taxonomy()?.folders.find((item) => item.id === folderId)?.projectKey;
      if (!this.isTemporaryFilterFoldContext(folderProject)) {
        this.knownFolders.add(folderId);
        shouldSaveStorage = true;
        this.schedulePersistFoldersCollapsed({ [folderId]: !details.open });
      }
    }
    if (shouldSaveStorage) this.saveSidebarFoldState();
    if (details.dataset.fileDir) {
      const path = details.dataset.fileDir;
      const wasOpen = this.openFiles.has(path);
      if (details.open) this.openFiles.add(path); else this.openFiles.delete(path);
      if (details.open && !wasOpen) this.run(() => this.options.onRequestFiles?.({ rootDir: this.data.rootDir ?? '', relDir: path }));
    }
  }

  private onKey(ev: KeyboardEvent): void {
    if (ev.defaultPrevented || ev.isComposing || ev.keyCode === 229 || ev.key === 'Process' || this.composing) return;
    this.lastInputWasKeyboard = true;
    const isMac = this.options.isMac ?? /Mac|iPhone|iPad/.test(navigator.platform);
    if (this.hosts.has(FOLDER_PROMPT_HOST_ID)) {
      if (ev.key === 'Escape') {
        ev.preventDefault(); ev.stopPropagation();
        if (!this.folderPromptState?.saving) this.closeFolderPromptModal(true);
        return;
      }
      if ((isMac ? ev.metaKey && !ev.ctrlKey : ev.ctrlKey && !ev.metaKey) && ev.key === 'Enter') {
        ev.preventDefault(); ev.stopPropagation();
        void this.submitFolderPromptModal();
        return;
      }
      return;
    }
    if (this.pendingAddProject && ev.key === 'Enter') {
      const targetEl = ev.target as Element | null;
      if (!targetEl || typeof targetEl.closest !== 'function' || !targetEl.closest('[id^="agy-prism-"]')) {
        this.schedulePendingAddProjectResync(250);
      }
    }
    if (matchQuickSwitcherShortcut(ev, this.options.quickSwitcherShortcut ?? 'mod+shift+k', isMac)) {
      if (this.options.quickSwitcherEnabled !== false) { ev.preventDefault(); ev.stopPropagation(); this.toggleSwitcher(); } return;
    }
    const tree = this.hosts.get(SIDEBAR_TREE_HOST_ID);
    const isQuickMoveKey = (isMac ? ev.metaKey && !ev.ctrlKey : ev.ctrlKey && !ev.metaKey)
      && ev.shiftKey && !ev.altKey && ev.key.toLowerCase() === 'm';
    if (this.sidebarViewMode === 'tree' && tree && isQuickMoveKey) {
      ev.preventDefault(); ev.stopPropagation();
      if (this.quickMoveState) this.closeQuickMove(true);
      else this.openQuickMoveFromContext();
      return;
    }
    if (ev.composedPath().some((node) => node instanceof HTMLElement && node.id === QUICK_PREVIEW_HOST_ID)) return;
    if (this.quickMoveState && tree) {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); this.closeQuickMove(true); return; }
      const candidates = this.quickMoveCandidates();
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault(); ev.stopPropagation();
        if (candidates.length) {
          this.quickMoveState.activeIndex = (this.quickMoveState.activeIndex + (ev.key === 'ArrowDown' ? 1 : -1) + candidates.length) % candidates.length;
          this.renderQuickMovePopover(false);
        }
        return;
      }
      if (ev.key === 'Enter') {
        ev.preventDefault(); ev.stopPropagation();
        const picked = candidates[this.quickMoveState.activeIndex];
        if (picked) this.commitQuickMove(picked.id);
        return;
      }
    }
    const isTreeSearchKey = (isMac ? ev.metaKey && !ev.ctrlKey : ev.ctrlKey && !ev.metaKey)
      && !ev.shiftKey && !ev.altKey && ev.key.toLowerCase() === 'k';
    if (this.sidebarViewMode === 'tree' && tree && isTreeSearchKey && ev.composedPath().includes(tree)) {
      ev.preventDefault(); ev.stopPropagation();
      this.setTreeFilterOpen(true);
      return;
    }
    if (ev.key === 'Enter' && this.sidebarViewMode === 'tree' && tree && ev.composedPath().includes(tree)) {
      const originIconSearch = ev.composedPath().find((node) => node instanceof HTMLElement && node.tagName === 'INPUT' && 'iconPickerSearch' in node.dataset);
      if (originIconSearch && this.iconPickerState) {
        const pop = tree.shadowRoot?.querySelector<HTMLElement>('.icon-picker-pop');
        const firstChoice = pop?.querySelector<HTMLElement>('.ip-custom-btn')
          ?? pop?.querySelector<HTMLElement>('[data-ip-vector],[data-ip-emoji]');
        if (firstChoice) {
          ev.preventDefault(); ev.stopPropagation();
          if (firstChoice.dataset.ipEmoji) {
            this.recordRecentEmoji(firstChoice.dataset.ipEmoji);
            if (this.iconPickerState.kind === 'folder' && this.iconPickerState.folderId) {
              this.applyFolderStyle(this.iconPickerState.folderId, { icon: firstChoice.dataset.ipEmoji });
            } else {
              this.applyProjectStyle(this.iconPickerState.projectKey, { icon: firstChoice.dataset.ipEmoji });
            }
          } else if (firstChoice.dataset.ipVector && this.iconPickerState.kind === 'folder' && this.iconPickerState.folderId) {
            this.applyFolderStyle(this.iconPickerState.folderId, { icon: firstChoice.dataset.ipVector });
          }
        }
        return;
      }
      const originInput = ev.composedPath().find((node) => node instanceof HTMLElement && node.tagName === 'INPUT' && 'treeSearch' in node.dataset);
      if (originInput) {
        const firstRow = tree.shadowRoot?.querySelector('.tree-scroll')?.querySelector<HTMLElement>('.tree-session');
        if (firstRow) { ev.preventDefault(); ev.stopPropagation(); firstRow.focus(); }
        return;
      }
    }
    if (ev.key === 'Escape') {
      const treeEditor = tree && ev.composedPath().includes(tree) && tree.shadowRoot?.querySelector('.tree-editor');
      this.hideReadout();
      this.hideNativeRowTooltip();
      if (this.drag) { ev.preventDefault(); this.finishDrag(); }
      else if (this.hosts.has(QUICK_SWITCHER_HOST_ID)) { ev.preventDefault(); ev.stopPropagation(); this.closeSwitcher(); }
      else if (this.quickMoveState) { ev.preventDefault(); ev.stopPropagation(); this.closeQuickMove(true); }
      else if (this.iconPickerState) { ev.preventDefault(); ev.stopPropagation(); this.closeIconPicker(true); }
      else if (this.folderActionMenuState) { ev.preventDefault(); ev.stopPropagation(); this.closeFolderActionMenu(true); }
      else if (this.headerMenuKind) {
        ev.preventDefault(); ev.stopPropagation();
        if (this.headerMenuKind === 'options' && this.optionsSubmenu === 'sort') this.onHeaderMenuOp('close-sort-submenu');
        else this.closeHeaderMenu(true);
      }
      else if (treeEditor) { ev.preventDefault(); ev.stopPropagation(); treeEditor.remove(); this.renderSidebarTree(); }
      else if (this.projectStatusMenuProjectKey) { ev.preventDefault(); ev.stopPropagation(); this.closeProjectStatusMenu(true); }
      else if ((this.treeFilterOpen || this.hasActiveTreeFilter()) && tree && ev.composedPath().includes(tree)) {
        ev.preventDefault(); ev.stopPropagation();
        if (this.treeFilterOpen || this.treeQuery.trim()) this.setTreeFilterOpen(false);
        else this.clearTreeFilter();
      }
      else if (this.focusedFolder && tree && ev.composedPath().includes(tree)) {
        ev.preventDefault(); ev.stopPropagation();
        this.exitFolderFocus();
      }
      else if (this.selected.size > 1 && tree && ev.composedPath().includes(tree)) {
        ev.preventDefault(); ev.stopPropagation();
        this.selected.clear(); this.selectionAnchor = null; this.batchDeleteConfirmOpen = false;
        this.paintTreeSelection();
      }
      else if (this.edgeOpen) { ev.preventDefault(); this.toggleEdgeDock(false); }
      return;
    }
    if (tree && ev.composedPath().includes(tree)) { this.onTreeKey(ev, tree.shadowRoot!); return; }
    const switcher = this.hosts.get(QUICK_SWITCHER_HOST_ID);
    if (switcher && ev.composedPath().includes(switcher)) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (this.ranked.length) this.activeIndex = (this.activeIndex + (ev.key === 'ArrowDown' ? 1 : -1) + this.ranked.length) % this.ranked.length;
        this.renderSwitcher(); switcher.shadowRoot?.querySelector(`[data-index="${this.activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
      } else if (ev.key === 'Enter' && !ev.composedPath().some((node) => node instanceof HTMLElement && node.tagName === 'BUTTON')) {
        ev.preventDefault(); const session = this.ranked[this.activeIndex]; if (!session) return;
        if (ev.metaKey || ev.ctrlKey) this.sessionAction('handoff', session.conversationId); else this.activateSession(session.conversationId);
      }
    } else if (ev.key === 'Enter') {
      const row = ev.composedPath().find((node) => node instanceof HTMLElement && node.hasAttribute('data-session')) as HTMLElement | undefined;
      if (row) { ev.preventDefault(); this.activateSession(row.dataset.session!); }
    }
  }

  private visibleTreeRows(root: ShadowRoot): HTMLElement[] {
    return [...(root.querySelector('.tree-scroll')?.querySelectorAll<HTMLElement>('summary,[data-session]') ?? [])].filter((item) => {
      let parent = item.parentElement;
      while (parent) {
        if (parent.hidden) return false;
        if (parent.tagName === 'DETAILS' && !(parent as HTMLDetailsElement).open
          && !(item.tagName === 'SUMMARY' && parent === item.parentElement)) return false;
        parent = parent.parentElement;
      }
      return true;
    });
  }

  private onTreeKey(event: KeyboardEvent, root: ShadowRoot): void {
    if (this.sidebarViewMode !== 'tree' || event.metaKey || event.ctrlKey) return;
    const focused = root.activeElement as HTMLElement | null;
    const origin = event.composedPath().find((node) => node instanceof HTMLElement && root.contains(node)) as HTMLElement | undefined;
    const target = origin ?? focused;
    if (target?.closest('input,textarea,select,form,[contenteditable="true"]')) return;
    if (this.headerMenuKind) {
      const menu = root.querySelector<HTMLElement>('.pt-pop');
      const items = [...(menu?.querySelectorAll<HTMLElement>('button') ?? [])].filter((el) => !el.hasAttribute('disabled'));
      if (event.key === 'Tab') { this.closeHeaderMenu(false); return; }
      if (this.headerMenuKind === 'options' && this.optionsSubmenu === 'sort' && event.key === 'ArrowLeft') {
        event.preventDefault(); event.stopPropagation();
        this.onHeaderMenuOp('close-sort-submenu');
        return;
      }
      if (this.headerMenuKind === 'options' && !this.optionsSubmenu && event.key === 'ArrowRight' && focused?.dataset.ptOp === 'open-sort-submenu') {
        event.preventDefault(); event.stopPropagation();
        this.onHeaderMenuOp('open-sort-submenu');
        return;
      }
      if (items.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End')) {
        event.preventDefault(); event.stopPropagation();
        const curIndex = focused ? items.indexOf(focused) : -1;
        const nextIndex = event.key === 'Home' ? 0
          : event.key === 'End' ? items.length - 1
          : event.key === 'ArrowDown' ? (curIndex < 0 ? 0 : (curIndex + 1) % items.length)
          : (curIndex <= 0 ? items.length - 1 : curIndex - 1);
        items[nextIndex]?.focus();
        return;
      }
    }
    if (this.folderActionMenuState) {
      const menu = root.querySelector<HTMLElement>('.folder-action-menu');
      const items = [...(menu?.querySelectorAll<HTMLElement>('.folder-menu-item') ?? [])].filter((el) => !el.hasAttribute('disabled'));
      if (event.key === 'Tab') { this.closeFolderActionMenu(false); return; }
      if (items.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End')) {
        event.preventDefault(); event.stopPropagation();
        const curIndex = focused ? items.indexOf(focused) : -1;
        const nextIndex = event.key === 'Home' ? 0
          : event.key === 'End' ? items.length - 1
          : event.key === 'ArrowDown' ? (curIndex < 0 ? 0 : (curIndex + 1) % items.length)
          : (curIndex <= 0 ? items.length - 1 : curIndex - 1);
        items[nextIndex]?.focus();
        return;
      }
    }
    if (this.projectStatusMenuProjectKey) {
      const menu = root.querySelector<HTMLElement>('.project-status-menu');
      const items = [...(menu?.querySelectorAll<HTMLElement>('.psf-menu-item') ?? [])];
      if (event.key === 'Tab') { this.closeProjectStatusMenu(false); return; }
      if (items.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End')) {
        event.preventDefault(); event.stopPropagation();
        const curIndex = focused ? items.indexOf(focused) : -1;
        const nextIndex = event.key === 'Home' ? 0
          : event.key === 'End' ? items.length - 1
          : event.key === 'ArrowDown' ? (curIndex < 0 ? 0 : (curIndex + 1) % items.length)
          : (curIndex <= 0 ? items.length - 1 : curIndex - 1);
        items[nextIndex]?.focus();
        return;
      }
      if ((event.key === 'Enter' || event.key === ' ') && focused?.classList.contains('psf-menu-item')) {
        event.preventDefault(); event.stopPropagation();
        const project = focused.dataset.project ?? '';
        if (focused.dataset.projectStatusToggle) {
          this.toggleProjectStatusFilter(project, focused.dataset.projectStatusToggle as ProjectQuickStatusKey);
        } else if (focused.dataset.projectStatusPreset === 'attention') {
          const current = new Set(this.getProjectStatusFilters(project));
          this.setProjectStatusFilter(project, this.isAttentionPresetActive(current) ? '' : 'attention');
        }
        return;
      }
    }
    if (event.altKey) {
      const folderDetails = target?.closest<HTMLElement>('summary')?.parentElement as HTMLDetailsElement | null;
      const folderId = folderDetails?.dataset.folderNode;
      if (folderId && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        if (this.reorderSiblingFolder(folderId, event.key === 'ArrowUp' ? 'up' : 'down')) {
          event.preventDefault(); event.stopPropagation();
        }
      } else if (folderId && event.key === 'ArrowLeft') {
        if (this.moveFolderUpLevel(folderId)) {
          event.preventDefault(); event.stopPropagation();
        }
      } else if (folderId && event.key === 'ArrowRight') {
        if (this.indentFolderIntoPrevSibling(folderId)) {
          event.preventDefault(); event.stopPropagation();
        }
      }
      return;
    }
    if (event.key === '/') { event.preventDefault(); event.stopPropagation(); this.setTreeFilterOpen(true); return; }
    const rows = this.visibleTreeRows(root);
    const current = target?.closest<HTMLElement>('summary,[data-session]') ?? focused;
    const index = current ? rows.indexOf(current) : -1;
    const details = current?.tagName === 'SUMMARY' ? current.parentElement as HTMLDetailsElement : null;
    let next: HTMLElement | undefined;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const offset = event.key === 'ArrowDown' ? 1 : -1;
      next = rows[index < 0 ? (offset > 0 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, index + offset))];
    } else if (event.key === 'ArrowRight' && details) {
      if (!details.open) this.setDetailsOpen(details, true);
      else if (rows[index + 1] && details.contains(rows[index + 1])) next = rows[index + 1];
    } else if (event.key === 'ArrowLeft' && current) {
      if (details?.open) this.setDetailsOpen(details, false);
      else next = (details ? details.parentElement : current.parentElement)?.closest('details')?.querySelector<HTMLElement>('summary') ?? undefined;
    } else if (event.key === 'Enter' && current?.dataset.session) this.activateSession(current.dataset.session);
    else if (event.key === 'F2' && details?.dataset.folderNode && this.options.onRenameFolder) this.showRenameFolder(details);
    else return;
    event.preventDefault(); event.stopPropagation();
    if (next) { next.focus(); next.scrollIntoView({ block: 'nearest' }); }
  }

  private onOutside(event: Event): void {
    this.lastInputWasKeyboard = false;
    this.hideNativeRowTooltip();
    const path = event.composedPath();
    const switcher = this.hosts.get(QUICK_SWITCHER_HOST_ID);
    if (switcher && !path.includes(switcher)) this.closeSwitcher();
    if (this.headerMenuKind) {
      const insideHeaderMenu = path.some((node) => node instanceof HTMLElement
        && (node.classList.contains('pt-pop') || node === this.headerMenuAnchor));
      if (!insideHeaderMenu) this.closeHeaderMenu(false);
    }
    if (this.projectStatusMenuProjectKey) {
      const insideMenuOrTrigger = path.some((node) => node instanceof HTMLElement
        && (node.classList.contains('project-status-menu') || node.hasAttribute('data-project-status-more')));
      if (!insideMenuOrTrigger) this.closeProjectStatusMenu(false);
    }
    if (this.folderActionMenuState) {
      const insideFolderMenu = path.some((node) => node instanceof HTMLElement
        && (node.classList.contains('folder-action-menu') || node.dataset.treeAction === 'folder-menu'));
      if (!insideFolderMenu) this.closeFolderActionMenu(false);
    }
    if (this.quickMoveState) {
      const insideQuickMove = path.some((node) => node instanceof HTMLElement
        && (node.classList.contains('quick-move-pop') || node.dataset.treeAction === 'quick-move'));
      if (!insideQuickMove) this.closeQuickMove(false);
    }
    if (this.iconPickerState) {
      const insidePicker = path.some((node) => node instanceof HTMLElement
        && (node.classList.contains('icon-picker-pop') || node.hasAttribute('data-icon-picker-kind')));
      if (!insidePicker) this.closeIconPicker(false);
    }
  }

  /**
   * 监听用户在宿主原生「自定义侧边栏 / 分组排序」菜单中的选择：
   * 绝不拦截宿主事件；若当前处于分区树遮罩态，等宿主应用新分组/排序后自动切至原生列表视图并重测顶栏避让。
   */
  private onHostNativeCustomizeClick(event: MouseEvent): void {
    if (this.disposed || event.button !== 0 || !this.treeEnabled()) return;
    if (this.pendingAddProject) {
      const targetEl = event.target as Element | null;
      if (!targetEl || typeof targetEl.closest !== 'function' || !targetEl.closest('[id^="agy-prism-"]')) {
        this.schedulePendingAddProjectResync(250);
      }
    }
    if (!isNativeSidebarCustomizeSelection(event.target)) return;
    const wasTreeMode = this.sidebarViewMode === 'tree';
    if (this.nativeCustomizeSyncTimer !== null) clearTimeout(this.nativeCustomizeSyncTimer);
    if (this.nativeCustomizeResyncTimer !== null) clearTimeout(this.nativeCustomizeResyncTimer);
    this.nativeCustomizeSyncTimer = setTimeout(() => {
      this.nativeCustomizeSyncTimer = null;
      if (this.disposed) return;
      if (wasTreeMode && this.sidebarViewMode === 'tree') {
        this.setSidebarViewMode('native');
        this.options.onShowToast?.(
          cdpT('已切至原生列表以展示分组/排序，可随时点「分区」切回', 'Switched to native list for grouping/sorting; click Folders anytime to return')
        );
      } else {
        this.syncSidebarTreeGeometry();
      }
      // 宿主切换分组/归档后 section-header 标题与按钮宽度会异步更新，延迟一拍补测确保零碰撞。
      this.nativeCustomizeResyncTimer = setTimeout(() => {
        this.nativeCustomizeResyncTimer = null;
        if (!this.disposed) this.syncSidebarTreeGeometry();
      }, 120);
    }, 0);
  }

  private onDragStart(event: DragEvent, hostId: string): void {
    if (![EDGE_DOCK_HOST_ID, SIDEBAR_TREE_HOST_ID].includes(hostId) || this.options.dragDropEnabled === false || !event.dataTransfer) return;
    const originEl = event.target as Element;
    const target = originEl.closest<HTMLElement>('[data-session],[data-file],summary[data-drop-kind="folder"][data-folder]'); if (!target) return;
    if (target.tagName === 'SUMMARY') {
      if (originEl.closest('button,input,textarea') || !target.dataset.folder) return;
      const folder = this.taxonomy()?.folders.find((item) => item.id === target.dataset.folder);
      if (!folder || (!this.options.onMoveFolder && !this.options.onReorderFolders && !this.options.onDropAction)) return;
      this.finishDrag(true);
      const canonical = this.canonicalProject();
      this.drag = { kind: 'folder', folderId: folder.id, parentId: folder.parentId ?? null, projectKey: canonical(folder.projectKey) };
      target.closest<HTMLElement>('details.folder')?.setAttribute('data-dragging', 'true');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('application/x-agy-prism-sidebar', JSON.stringify(this.drag));
      event.dataTransfer.setData('text/plain', folder.name);
      return;
    }
    this.finishDrag(true);
    if (target.dataset.file) this.drag = { kind: 'file', rootDir: this.data.rootDir, relPath: target.dataset.file };
    else {
      const id = target.dataset.session!;
      if (!this.selected.has(id)) this.selected = new Set([id]);
      const sessions = this.sessions().filter((session) => this.selected.has(session.conversationId));
      if (sessions.length === 0) return;
      const folders = [...new Set(sessions.map((session) => session.folderId))];
      const canonical = this.canonicalProject();
      const projects = [...new Set(sessions.map((session) => canonical(session.projectKey)))];
      this.drag = { kind: 'sessions', conversationIds: sessions.map((session) => session.conversationId),
        sourceFolderId: folders.length === 1 ? folders[0] : undefined, sourceFolderIds: folders, projectKey: projects.length === 1 ? projects[0] : undefined, projectKeys: projects,
        allPinned: sessions.every((session) => session.pinned) };
    }
    this.paintTreeSelection();
    event.dataTransfer.effectAllowed = this.drag.kind === 'file' ? 'copy' : 'copyMove';
    event.dataTransfer.setData('application/x-agy-prism-sidebar', JSON.stringify(this.drag));
    event.dataTransfer.setData('text/plain', this.drag.kind === 'file' ? `@${this.drag.relPath}` : cdpT(`${this.drag.conversationIds!.length} 条对话`, `${this.drag.conversationIds!.length} chats`));
    this.showDropzone();
    const ghost = this.hosts.get(DROPZONE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('.ghost');
    if (ghost) event.dataTransfer.setDragImage?.(ghost, 16, 12);
  }

  private showDropzone(): void {
    if (!this.drag || this.drag.kind === 'folder') return;
    const file = this.drag.kind === 'file';
    const targets = [
      { action: 'quote_summary', label: cdpT('引用摘要', 'Quote Summary'), hint: cdpT('写入引用托盘', 'Add to quote tray'), icon: 'quote' },
      { action: 'pin_or_archive', label: this.drag.allPinned ? cdpT('归档所选对话', 'Archive Selected') : cdpT('置顶所选对话', 'Pin Selected'), hint: cdpT('按住 ⌥ 归档', 'Hold ⌥ to archive'), icon: 'archive' },
      { action: 'export_md', label: cdpT('导出 Markdown', 'Export Markdown'), hint: cdpT('导出纯文本 MD', 'Export plain MD'), icon: 'export' },
    ] as const;
    this.mount(DROPZONE_HOST_ID, 'bottom:24px;left:50%;transform:translateX(-50%);', `<span class="ghost">${escapeHtml(file ? cdpT('引用文件路径', 'Quote file path') : cdpT(`移动 ${this.drag.conversationIds!.length} 条对话`, `Move ${this.drag.conversationIds!.length} chats`))}</span><div class="card dropzone" role="region" aria-label="${escapeHtml(cdpT('拖拽投放坞', 'Drag drop dock'))}">${file ? `<span class="muted">${escapeHtml(cdpT('拖到输入框，插入轻量 @文件路径', 'Drop into composer to insert @file path'))}</span>` : targets.map(({ action, label, hint, icon }) => `<button data-drop-kind="dock" data-dock-action="${action}">${spaceIcon(icon, 16)}<span>${escapeHtml(label)}<small>${escapeHtml(hint)}</small></span></button>`).join('')}</div>`);
  }

  private targetFromEvent(event: DragEvent): { target: SidebarDropTarget; element: HTMLElement } | null {
    if (!this.drag) return null;
    if (this.drag.kind === 'folder') {
      const path = event.composedPath();
      const summary = path.find((node) => node instanceof HTMLElement && node.matches('summary[data-drop-kind="folder"][data-folder]')) as HTMLElement | undefined;
      if (summary && summary.dataset.folder) {
        const rect = summary.getBoundingClientRect();
        return {
          element: summary,
          target: {
            kind: 'folder',
            folderId: summary.dataset.folder,
            parentId: summary.dataset.parentId || null,
            projectKey: summary.dataset.project,
            position: resolveFolderDropPosition(event.clientY, rect)
          }
        };
      }
      const rootTarget = path.find((node) => node instanceof HTMLElement && node.matches('[data-drop-kind="project-root"][data-project]')) as HTMLElement | undefined;
      if (rootTarget && rootTarget.dataset.project) {
        return {
          element: rootTarget,
          target: {
            kind: 'project_root',
            parentId: null,
            projectKey: rootTarget.dataset.project,
            position: 'inside'
          }
        };
      }
      return null;
    }
    const folder = event.composedPath().find((node) => node instanceof HTMLElement && node.matches('details.folder')) as HTMLDetailsElement | undefined;
    const own = event.composedPath().find((node) => node instanceof HTMLElement && node.hasAttribute('data-drop-kind')) as HTMLElement | undefined
      ?? folder?.querySelector<HTMLElement>('summary[data-drop-kind]');
    if (own) {
      const kind = own.dataset.dropKind as SidebarDropTarget['kind'];
      const rect = own.getBoundingClientRect();
      return { element: own, target: { kind, folderId: own.dataset.folder || null, parentId: own.dataset.parentId || null, projectKey: own.dataset.project,
        tagId: own.dataset.tag, conversationId: own.dataset.session,
        position: event.clientY > rect.top + rect.height / 2 ? 'after' : 'before',
        action: own.dataset.dockAction as SidebarDropTarget['action'], archive: event.altKey || this.drag.allPinned } };
    }
    const input = (event.target as Element | null)?.closest?.<HTMLElement>('textarea,[contenteditable="true"],[data-lexical-editor="true"],.surface-composer-card,[data-testid="agent-input-box"]');
    if (input && !input.closest('[id^="agy-prism-"]') && this.drag.kind === 'file') return { element: input, target: { kind: 'input' } };
    return null;
  }

  private resolveDrop(target: SidebarDropTarget): SidebarDropAction | null {
    if (!this.drag) return null;
    const labels = this.projectLabels();
    const aliases = this.data.projectAliases;
    const canonical = projectKeyResolver(this.data.sessions ?? [], labels, aliases);
    if (this.drag.kind === 'folder') {
      const folders = this.taxonomy()?.folders ?? [];
      const sourceInfo = this.drag.folderId ? this.siblingFolderIdsFor(this.drag.folderId) : null;
      if (!sourceInfo) return null;
      const targetFolder = target.kind === 'folder' && target.folderId
        ? folders.find((folder) => folder.id === target.folderId)
        : undefined;
      if (target.kind === 'folder' && !targetFolder) return null;
      const normalizedTarget: SidebarDropTarget = target.kind === 'project_root'
        ? { ...target, parentId: null, projectKey: target.projectKey === undefined ? undefined : canonical(target.projectKey) }
        : { ...target, parentId: targetFolder!.parentId ?? null, projectKey: canonical(targetFolder!.projectKey) };
      const action = resolveDragDropAction(
        this.drag,
        normalizedTarget,
        { folders, currentOrderedIds: sourceInfo.siblingIds, projectLabels: labels, projectAliases: aliases }
      );
      if (!action) return null;
      if (action.type === 'reorder_folders') {
        return { ...action, projectKey: sourceInfo.projectKey, parentId: sourceInfo.parentId };
      }
      if (action.type === 'move_folder') {
        return {
          ...action,
          projectKey: targetFolder?.projectKey ?? sourceInfo.projectKey
        };
      }
      return null;
    }
    const sessions = this.sessions();
    const selected = sessions.filter((session) => this.drag!.conversationIds?.includes(session.conversationId));
    if (target.kind === 'reorder' && selected.some((session) => session.folderId !== (target.folderId ?? null))) return null;
    if (target.kind === 'folder' && target.projectKey !== undefined && selected.some((session) => canonical(session.projectKey) !== canonical(target.projectKey!))) return null;
    const destination = target.kind === 'folder' && target.folderId ? this.taxonomy()?.folders.find((folder) => folder.id === target.folderId) : undefined;
    if (target.kind === 'folder' && target.folderId && (!destination || selected.some((session) => canonical(session.projectKey) !== canonical(destination.projectKey)))) return null;
    // 仅同级重排需要目标目录现有顺序；拖到目录、标签、快捷区或输入框跳过整树重建。
    let currentOrderedIds: string[] | undefined;
    if (target.kind === 'reorder') {
      const tree = buildProjectFolderTree(this.taxonomy()?.folders ?? [], this.data.sessions ?? [], { taxonomy: this.taxonomy(), projectKey: target.projectKey, projectLabels: labels, projectAliases: aliases });
      const stack = [...tree.roots];
      let ordered = tree.ungrouped;
      while (stack.length) { const node = stack.pop()!; if (node.id === target.folderId) { ordered = node.sessions; break; } stack.push(...node.children); }
      currentOrderedIds = ordered.map((session) => session.conversationId);
    }
    const action = resolveDragDropAction(this.drag, { ...target, projectKey: target.projectKey === undefined ? undefined : canonical(target.projectKey) }, { currentOrderedIds, projectLabels: labels, projectAliases: aliases });
    // 展示与校验用统一项目键，持久化必须携带目录原键以兼容后端的精确归属校验。
    return action?.type === 'move_sessions' && destination ? { ...action, projectKey: destination.projectKey } : action;
  }

  private clearDropHighlight(): void {
    if (!this.dropHighlight) return;
    this.dropHighlight.removeAttribute('data-drop-active');
    this.dropHighlight.removeAttribute('data-drop-position');
    this.dropHighlight.removeAttribute('data-drop-hint');
    this.dropHighlight = null;
  }

  private onDragOver(event: DragEvent): void {
    if (!this.drag) return;
    const drop = this.targetFromEvent(event);
    const resolved = drop ? this.resolveDrop(drop.target) : null;
    if (!drop || !resolved) { this.clearDropHighlight(); this.clearSpringOpen(); return; }
    if (this.drag.kind === 'folder') {
      const isNesting = resolved.type === 'move_folder' && (drop.target.kind === 'project_root' || drop.target.position === 'inside');
      if (isNesting) {
        // 拖入目标分区成为子分区时，悬停 450ms 自动弹簧展开折叠目录方便深层嵌套；拖至项目头则无需展开。
        const folderEl = drop.target.kind === 'folder' ? drop.element.closest<HTMLDetailsElement>('details.folder') : null;
        this.scheduleSpringOpen(folderEl && !folderEl.open ? folderEl : null);
      } else {
        // 仅插到目标分区上方/下方（排序或同级落点）时禁止弹簧展开折叠目录，防止误拖嵌套。
        this.clearSpringOpen();
      }
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      const pos: FolderDropPosition = isNesting ? 'inside' : (drop.target.position === 'after' ? 'after' : 'before');
      if (this.dropHighlight !== drop.element) {
        this.clearDropHighlight();
        this.dropHighlight = drop.element;
      }
      if (pos === 'inside') {
        const hint = drop.target.kind === 'project_root'
          ? cdpT('移至顶级', 'Top level')
          : cdpT('设为子分区', 'As subfolder');
        if (drop.element.dataset.dropActive !== 'true') drop.element.dataset.dropActive = 'true';
        if (drop.element.dataset.dropHint !== hint) drop.element.dataset.dropHint = hint;
      } else {
        drop.element.removeAttribute('data-drop-active');
        drop.element.removeAttribute('data-drop-hint');
      }
      if (drop.element.dataset.dropPosition !== pos) drop.element.dataset.dropPosition = pos;
      return;
    }
    const folder = drop.element.closest<HTMLDetailsElement>('details.folder');
    this.scheduleSpringOpen(folder && !folder.open ? folder : null);
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = this.drag.kind === 'file' || ['tag', 'dock'].includes(drop.target.kind) ? 'copy' : 'move';
    // 宿主输入框只接受投放，不追加任何临时样式或属性。
    if (drop.target.kind !== 'input') {
      if (this.dropHighlight !== drop.element) {
        this.clearDropHighlight();
        this.dropHighlight = drop.element;
      } else {
        drop.element.removeAttribute('data-drop-position');
      }
      if (drop.element.dataset.dropActive !== 'true') drop.element.dataset.dropActive = 'true';
    } else {
      this.clearDropHighlight();
    }
  }

  private clearSpringOpen(): void {
    if (this.springOpenTimer !== null) clearTimeout(this.springOpenTimer);
    this.springOpenTimer = null; this.springTarget = null;
  }

  private scheduleSpringOpen(folder: HTMLDetailsElement | null): void {
    if (folder === this.springTarget) return;
    this.clearSpringOpen();
    if (!folder) return;
    this.springTarget = folder;
    // 拖拽悬停仅作临时弹簧预览，绝不改写 closedFolders；拖拽结束后自动还原用户原折叠状态。
    this.springOpenTimer = setTimeout(() => {
      this.springOpenTimer = null; this.springTarget = null;
      if (this.disposed || !this.drag || !folder.isConnected) return;
      folder.open = true;
      folder.dataset.renderedOpen = 'true';
      this.springOpenedNodes.add(folder);
      this.lastTreeHtml = '';
    }, 450);
  }

  private onDragLeave(event: DragEvent): void {
    const folder = this.springTarget;
    if (!folder) return;
    // 子图标之间移动不重置等待；离开目录、离开窗口或重定向至宿主时立即撤销。
    if (event.relatedTarget instanceof Node && folder.contains(event.relatedTarget)) return;
    this.clearSpringOpen();
  }

  private onDrop(event: DragEvent): void {
    if (!this.drag) return;
    const drop = this.targetFromEvent(event);
    const action = drop ? this.resolveDrop(drop.target) : null;
    if (action) {
      event.preventDefault();
      event.stopPropagation();
      if (action.type === 'move_folder' && action.folderId) {
        const folders = this.taxonomy()?.folders ?? [];
        const sourceName = folders.find((item) => item.id === action.folderId)?.name ?? '';
        const targetParentName = action.parentId ? folders.find((item) => item.id === action.parentId)?.name : null;
        if (sourceName) {
          this.status(
            targetParentName
              ? cdpT(`已将「${sourceName}」移入「${targetParentName}」下`, `Moved "${sourceName}" into "${targetParentName}"`)
              : cdpT(`已将「${sourceName}」移至顶级分区`, `Moved "${sourceName}" to top level`)
          );
        }
        this.ensureFolderAncestorsExpanded(action.parentId ?? null);
        this.applyOptimisticFolderMove(action.folderId, action.parentId ?? null, action.orderedIds);
        this.treeRenderPending = true;
      }
      this.dispatchDrop(action);
    }
    this.finishDrag();
  }

  private dispatchDrop(action: SidebarDropAction): void {
    // 结构化回调优先，避免同一投放被通用和专用回调重复执行。
    if (this.options.onDropAction) { this.run(async () => { await this.options.onDropAction!(action); if (!this.disposed) await this.options.onRequestRefresh?.(); }); return; }
    if (action.type === 'move_folder' && action.folderId && this.options.onMoveFolder) {
      this.run(async () => {
        await this.options.onMoveFolder!({
          folderId: action.folderId!,
          parentId: action.parentId ?? null,
          projectKey: action.projectKey ?? '',
          ...(action.orderedIds?.length ? { orderedFolderIds: action.orderedIds } : {})
        });
        if (!this.disposed) await this.options.onRequestRefresh?.();
      });
      return;
    }
    if (action.type === 'reorder_folders' && action.projectKey && action.orderedIds?.length && this.options.onReorderFolders) {
      this.run(async () => {
        await this.options.onReorderFolders!({ projectKey: action.projectKey!, parentId: action.parentId ?? null, orderedFolderIds: action.orderedIds! });
        if (!this.disposed) await this.options.onRequestRefresh?.();
      });
      return;
    }
    if (action.type === 'add_quote_chip' && action.chip) this.run(() => this.options.onAddQuoteChip?.(action.chip!));
    else if (action.type === 'export_md') this.run(() => this.options.onExportMarkdown?.(action.conversationIds));
    else for (const id of action.conversationIds) {
      if (action.type === 'quote_summary') this.sessionAction('quote', id);
      if (action.type === 'pin_or_archive') this.run(() => this.options.onSessionAction?.({ conversationId: id, ...(action.archive ? { archived: true } : { pinned: true }) }));
    }
  }

  private finishDrag(immediate = false): void {
    this.clearSpringOpen();
    if (this.springOpenedNodes.size > 0) {
      let restored = false;
      for (const node of this.springOpenedNodes) {
        const fid = node.dataset.folderNode;
        if (node.isConnected && fid && this.closedFolders.has(fid)) {
          node.open = false;
          node.dataset.renderedOpen = 'false';
          restored = true;
        }
      }
      this.springOpenedNodes.clear();
      if (restored) {
        this.lastTreeHtml = '';
        this.syncFoldButtonState();
      }
    }
    // HTML5 拖放期间原生会取消指针流并可能漏发 pointerup，结束拖放时同步复位 treePointerActive 防止分区树冻结
    this.releaseTreePointer(false);
    if (!immediate && !this.drag && this.hideDropTimer !== null) return;
    this.drag = null;
    this.dropHighlight?.removeAttribute('data-drop-active');
    this.dropHighlight?.removeAttribute('data-drop-position');
    this.dropHighlight?.removeAttribute('data-drop-hint');
    this.dropHighlight = null;
    for (const id of [SIDEBAR_TREE_HOST_ID, EDGE_DOCK_HOST_ID]) {
      for (const node of this.hosts.get(id)?.shadowRoot?.querySelectorAll<HTMLElement>('details.folder[data-dragging="true"]') ?? []) {
        node.removeAttribute('data-dragging');
      }
    }
    // 拖动时保留源节点；放下后补绘期间收到的快照，并防止销毁后的微任务重建界面。
    if (this.treeRenderPending) queueMicrotask(() => { if (!this.disposed && !this.drag) this.renderSidebarTree(); });
    if (this.hideDropTimer !== null) { clearTimeout(this.hideDropTimer); this.hideDropTimer = null; }
    const zone = this.hosts.get(DROPZONE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('.dropzone');
    if (!zone) return;
    if (immediate || this.options.motionLevel === 'off' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { this.removeHost(DROPZONE_HOST_ID); return; }
    zone.dataset.closing = 'true';
    this.hideDropTimer = setTimeout(() => { this.hideDropTimer = null; this.removeHost(DROPZONE_HOST_ID); }, 120);
  }

  dispose(): void {
    if (this.disposed) return;
    this.flushPendingCollapsedSync();
    this.disposed = true;
    this.springOpenedNodes.clear();
    this.pendingCollapsedSync.clear();
    if (this.locateSettleTimer !== null) { clearTimeout(this.locateSettleTimer); this.locateSettleTimer = null; }
    if (this.nativeCustomizeSyncTimer !== null) { clearTimeout(this.nativeCustomizeSyncTimer); this.nativeCustomizeSyncTimer = null; }
    if (this.nativeCustomizeResyncTimer !== null) { clearTimeout(this.nativeCustomizeResyncTimer); this.nativeCustomizeResyncTimer = null; }
    if (this.addProjectInlineCheckTimer !== null) { clearTimeout(this.addProjectInlineCheckTimer); this.addProjectInlineCheckTimer = null; }
    if (this.addProjectFocusResyncTimer !== null) { clearTimeout(this.addProjectFocusResyncTimer); this.addProjectFocusResyncTimer = null; }
    this.pendingAddProject = null;
    this.lastHostProjectsSig = '';
    if (this.resizeThrottleTimer !== null) { clearTimeout(this.resizeThrottleTimer); this.resizeThrottleTimer = null; }
    if (this.siblingTransitionTimer !== null) { clearTimeout(this.siblingTransitionTimer); this.siblingTransitionTimer = null; }
    this.resizeThrottlePending = false;
    this.clearLocatePulse(); this.hideNativeRowTooltip(); this.observer?.disconnect(); this.observer = null; this.observedSidebar = null; this.finishDrag(true);
    this.resizeObserver?.disconnect(); this.resizeObserver = null; this.sidebarAnchor = null; this.lastSidebarRect = null;
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    this.closeSwitcher();
    this.closeFolderPromptModal(false);
    for (const id of [...this.hosts.keys()]) this.removeHost(id);
    for (const entry of this.badges.values()) entry.badge.remove();
    for (const [row, managed] of this.managedRows) {
      row.removeAttribute(SIDEBAR_MANAGED_ATTR);
      row.removeAttribute(SIDEBAR_STATE_ATTR);
      row.removeAttribute(SIDEBAR_COMPACT_ATTR);
      managed.timeNode?.removeAttribute(NATIVE_TIME_ATTR);
      managed.timeNode?.removeAttribute(NATIVE_TIME_HIDDEN_ATTR);
      managed.unreadDot?.removeAttribute(NATIVE_UNREAD_HIDDEN_ATTR);
    }
    this.managedRows.clear();
    for (const row of this.activeRows) row.removeAttribute(SIDEBAR_ACTIVE_ATTR);
    this.activeRows.clear();
    this.badgeStyle?.remove(); this.badgeStyle = null;
    this.badges.clear(); this.fileEntries.clear(); this.selected.clear(); this.closedFolders.clear(); this.knownFolders.clear(); this.openFiles.clear();
    this.projectOpen.clear(); this.ungroupedClosed.clear(); this.treeQuery = ''; this.treeFilterOpen = false; this.treeStatusFilter = ''; this.treeStatusFilters.clear(); this.treeTimeFilter = '';
    this.treeLayoutMode = 'tree';
    this.projectScope = null; this.projectScopeExplicit = false; this.focusedFolder = null; this.focusOrigin = null;
    this.headerMenuKind = null; this.optionsSubmenu = null; this.headerMenuAnchor = null; this.hostFooterHasSettings = false; this.lastHeaderSig = '';
    this.projectStatusFilters.clear(); this.projectStatusOpenStates.clear();
    this.projectStatusMenuProjectKey = null; this.projectStatusMenuAnchorRect = null; this.lastProjectStatusMenuHtml = '';
    this.folderActionMenuState = null; this.lastFolderActionMenuHtml = ''; this.quickMoveState = null;
    this.iconPickerScrollCleanup?.(); this.iconPickerScrollCleanup = null;
    this.iconPickerState = null; this.lastSmartTilesHtml = '';
    this.treeFilterOpenState = null; this.lastTreeHtml = ''; this.treePointerActive = false;
    this.query = ''; this.tagFilter = ''; this.selectionAnchor = null; this.treeRenderPending = false; this.edgeOpen = false;
    this.ranked = []; this.data = { sessions: [] };
  }
  destroy(): void { this.dispose(); }
}
