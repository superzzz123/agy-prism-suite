import type { PrismAccentPreset, PrismMotionLevel, PrismThemeMode, ProjectFolderNode, QuickSwitcherShortcut, QuoteChipItem, RadarSessionState, SessionTaxonomyStore, WorkspaceTreeEntry, WorkspaceTreeResult } from '../shared/types.js';
import { UUID_PROJECT_KEY_RE, isPathLikeProjectKey, normalizeUuidProjectKey, normalizeWorkspacePathKey } from '../shared/path-key.js';
import { cdpT, getCdpLocale, isCdpEnglish } from '../i18n/cdp-i18n.js';
import { queryHostSelector } from './host-selectors.js';
import { resolveLayer2SurfacePalette, type Layer2SurfacePalette } from './prism-fx.js';
import { escapeHtml, estimatePreviewTokens, resolveSpaceTheme, QUICK_PREVIEW_HOST_ID } from './quick-preview.js';
import type { QuickLookOpenRequest, QuickLookThemeOverride } from './quick-preview.js';

export const QUICK_SWITCHER_HOST_ID = 'agy-prism-l2-quick-switcher';
export const EDGE_DOCK_HOST_ID = 'agy-prism-l2-edge-dock';
export const DROPZONE_HOST_ID = 'agy-prism-l2-drag-dropzone';
export const SIDEBAR_BADGE_ATTR = 'data-agy-prism-sidebar-badge';
export const SIDEBAR_ACTIVE_ATTR = 'data-agy-prism-sidebar-active';
export const SIDEBAR_LOCATE_PULSE_ATTR = 'data-agy-prism-locate-pulse';
export const SIDEBAR_TREE_HOST_ID = 'agy-prism-l2-sidebar-tree';
export const SIDEBAR_TREE_BASE_Z_INDEX = 25;
export const SIDEBAR_TREE_MAX_Z_INDEX = 45;
export const SIDEBAR_TREE_STICKY_HEADER_MAX_Z_INDEX = 95;
export const SIDEBAR_VIEW_MODE_STORAGE_KEY = 'agy_prism_l2_sidebar_view_mode_v1';
export const DEFAULT_FOLDER_PAGE_SIZE = 10;
const SIDEBAR_CONTAINER_SELECTOR = 'aside, [data-testid="sidebar"], [role="navigation"]';
const SIDEBAR_SECTION_HEADER_SELECTOR = '[data-testid="section-header"], [data-section-id="main-section-header"]';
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
  compactTier: 'full' | 'icon' | 'tight';
}

/**
 * 动态探测侧栏顶部宿主 section-header 的左右占用区间，确保插件「列表/分区」切换胶囊
 * 永不遮挡宿主左侧分组标题与右侧原生操作按钮（含新建项目与自定义侧边栏分组/排序按钮）。
 * @author wangrong
 */
export function resolveSidebarHeaderClearance(
  anchor: HTMLElement | null | undefined,
  anchorRect?: { left: number; right: number; top: number; width: number; height: number } | null
): SidebarHeaderClearance {
  const rect = anchorRect ?? anchor?.getBoundingClientRect?.();
  if (!rect || !Number.isFinite(rect.width) || rect.width <= 0) {
    return { toolbarHeight: 29, padLeft: 64, padRight: 60, compactTier: 'full' };
  }
  let toolbarHeight = 29;
  let desiredLeft = 64;
  let padRight = 60;

  // 定位当前位于侧栏顶部的宿主 section-header（兼容 Projects / Conversations / Pinned / 自定义分组 / Status）
  const headers = typeof anchor?.querySelectorAll === 'function'
    ? [...anchor.querySelectorAll<HTMLElement>(SIDEBAR_SECTION_HEADER_SELECTOR)]
    : [];
  let topHeader: HTMLElement | null = null;
  let bestDelta = Number.POSITIVE_INFINITY;
  for (const header of headers) {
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
      toolbarHeight = Math.max(29, Math.min(40, Math.ceil(hr.height) + 2));
    }
    const titleEl = typeof topHeader.querySelector === 'function'
      ? (topHeader.querySelector<HTMLElement>('h2')?.querySelector<HTMLElement>('button')
        ?? topHeader.querySelector<HTMLElement>('h2, [data-testid="section-header-title"]')
        ?? null)
      : null;
    const tr = titleEl?.getBoundingClientRect?.();
    if (tr && tr.width > 0 && tr.right > rect.left) {
      desiredLeft = Math.max(64, Math.ceil(tr.right - rect.left) + 6);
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
      padRight = Math.max(60, Math.ceil(rect.right - minActionLeft) + 6);
    }
  }

  // 根据剩余中段安全通道自适应压缩切换器，永远优先保全右侧原生分组/排序按钮不被挤压覆盖。
  const fullGroupWidth = 136;
  const iconGroupWidth = 82;
  const tightGroupWidth = 68;
  const availableMid = rect.width - desiredLeft - padRight;
  if (availableMid >= fullGroupWidth) {
    return { toolbarHeight, padLeft: desiredLeft, padRight, compactTier: 'full' };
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

/** 拖拽目标的语义，不读取或修改宿主 DOM。@author wangrong */
export interface SidebarDropTarget {
  kind: 'folder' | 'tag' | 'reorder' | 'dock' | 'input'; folderId?: string | null; parentId?: string | null; projectKey?: string; tagId?: string;
  conversationId?: string; position?: 'before' | 'after'; action?: 'quote_summary' | 'pin_or_archive' | 'export_md'; archive?: boolean;
}

/** 交给接线层持久化或插入输入框的动作。@author wangrong */
export interface SidebarDropAction {
  type: 'move_sessions' | 'add_tag' | 'reorder_sessions' | 'reorder_folders' | 'quote_summary' | 'pin_or_archive' | 'export_md' | 'add_quote_chip';
  conversationIds: string[]; folderId?: string | null; parentId?: string | null; projectKey?: string; tagId?: string; orderedIds?: string[]; chip?: QuoteChipItem; archive?: boolean;
}

/** 侧栏浮层使用与快览一致的实色覆盖项。@author wangrong */
export interface SidebarSwitcherThemeOverride extends QuickLookThemeOverride {}

/** 接线层推送的会话、分类和已加载文件目录。@author wangrong */
export interface SidebarSwitcherDataPayload {
  sessions?: readonly SwitcherSessionItem[]; taxonomy?: SessionTaxonomyStore | null; activeProject?: string; rootDir?: string;
  files?: readonly WorkspaceTreeEntry[]; fileTree?: WorkspaceTreeResult; projectLabels?: Record<string, string>;
  projectAliases?: Record<string, string>; activeConversationId?: string;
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
  onUpdateProjectStyle?: (payload: { projectKey: string; icon?: string; color?: string }) => void | boolean | Promise<void | boolean>;
  onDeleteFolder?: (payload: { folderId: string; projectKey: string }) => void | boolean | Promise<void | boolean>;
  onReorderFolders?: (payload: { projectKey: string; parentId: string | null; orderedFolderIds: string[] }) => void | boolean | Promise<void | boolean>;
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
  onOpenFolderContextMenu?: (payload: { folderId: string; folderName: string; projectKey: string; color?: string; icon?: string; parentId?: string | null; siblingIds?: string[]; reorderProjectKey?: string; clientX: number; clientY: number }) => void;
  onOpenUngroupedContextMenu?: (payload: { projectKey: string; projectLabel: string; clientX: number; clientY: number }) => void;
  onOpenProjectContextMenu?: (payload: { projectKey: string; projectLabel: string; color?: string; icon?: string; clientX: number; clientY: number }) => void;
  onRequestRefresh?: () => void | Promise<void>;
  onOpenFile?: (request: QuickLookOpenRequest) => void | Promise<void>;
  onRequestFiles?: (request: { rootDir: string; relDir: string }) => void | Promise<void>;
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
  taxonomy?: SessionTaxonomyStore | null; activeProject?: string; projectLabels?: Record<string, string>; projectAliases?: Record<string, string>; filterQuery?: string;
} = {}): SidebarProjectGroup[] {
  const labels = inferProjectLabels(sessions, options.projectLabels);
  const canonical = projectKeyResolver(sessions, labels, options.projectAliases);
  const projectFolders = new Map<string, ProjectFolderNode[]>();
  const projectSessions = new Map<string, SwitcherSessionItem[]>();
  for (const folder of folders) { const key = canonical(folder.projectKey); const items = projectFolders.get(key) ?? []; items.push(folder); projectFolders.set(key, items); }
  for (const session of sessions) { const key = canonical(sessionProjectKey(session)); const items = projectSessions.get(key) ?? []; items.push(session); projectSessions.set(key, items); }
  const keys = new Set([...projectFolders.keys(), ...projectSessions.keys()]);
  if (options.activeProject) keys.add(canonical(options.activeProject));
  const query = options.filterQuery?.trim() ?? '';
  const normalizedFolders = folders.map((folder) => ({ ...folder, projectKey: canonical(folder.projectKey) }));
  const store = options.taxonomy ? { ...options.taxonomy, folders: normalizedFolders } : { version: 1, updatedAtMs: 0, folders: normalizedFolders, tags: [], sessions: {}, orderMap: {}, autoRules: [] };
  const matching = new Set(filterAndRankSessions(sessions, store, query, options.activeProject, labels, Date.now(), options.projectAliases).map((session) => session.conversationId));
  const parsed = parseQuickSwitcherQuery(query);
  // 目录名命中也保留空目录；标签、状态和时间筛选不能凭空生成会话。
  const folderMatches = new Set(parsed.tags.length || parsed.states.length || parsed.times.length ? [] : filterAndRankSessions(
    normalizedFolders.map((folder) => ({ conversationId: folder.id, title: folder.name, projectKey: folder.projectKey, folderId: folder.id })),
    { ...store, sessions: {} }, parsed, canonical(options.activeProject ?? ''), labels, Date.now(), options.projectAliases).map((session) => session.conversationId));
  const groups: SidebarProjectGroup[] = [];
  for (const projectKey of keys) {
    // 每个项目仅遍历自己的条目，输入过滤不会随着项目数量重复扫描全部会话。
    const tree = buildProjectFolderTree(projectFolders.get(projectKey) ?? [], projectSessions.get(projectKey) ?? [], { projectKey, taxonomy: options.taxonomy, projectLabels: labels, projectAliases: options.projectAliases });
    if (query) {
      const stack = [...tree.roots];
      const traversal: ProjectFolderTreeNode[] = [];
      while (stack.length) { const node = stack.pop()!; traversal.push(node); stack.push(...node.children); }
      const keep = (node: ProjectFolderTreeNode) => node.totalSessionCount > 0 || node.children.length > 0 || folderMatches.has(node.id);
      for (const node of traversal.reverse()) {
        node.sessions = node.sessions.filter((session) => matching.has(session.conversationId));
        node.children = node.children.filter(keep);
        node.totalSessionCount = node.sessions.length + node.children.reduce((count, child) => count + child.totalSessionCount, 0);
      }
      tree.roots = tree.roots.filter(keep); tree.ungrouped = tree.ungrouped.filter((session) => matching.has(session.conversationId));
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

export function resolveDragDropAction(
  drag: SidebarDragPayload,
  target: SidebarDropTarget,
  options: { currentOrderedIds?: readonly string[]; nowMs?: number; projectLabels?: Record<string, string>; projectAliases?: Record<string, string> } = {}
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
    const targetId = target.folderId?.trim() ?? '';
    if (!sourceId || target.kind !== 'folder' || !targetId || sourceId === targetId) return null;
    if ((drag.parentId ?? null) !== (target.parentId ?? null)) return null;
    const sameProject = (key: string) => canonicalProjectKey(key, options.projectLabels, options.projectAliases) === canonicalProjectKey(target.projectKey ?? '', options.projectLabels, options.projectAliases);
    if (target.projectKey !== undefined && drag.projectKey !== undefined && !sameProject(drag.projectKey)) return null;
    const current = unique(options.currentOrderedIds ?? []);
    if (!current.includes(sourceId) || !current.includes(targetId)) return null;
    const ordered = current.filter((id) => id !== sourceId);
    const at = ordered.indexOf(targetId) + (target.position === 'after' ? 1 : 0);
    ordered.splice(at, 0, sourceId);
    if (ordered.every((id, index) => id === current[index])) return null;
    return { type: 'reorder_folders', conversationIds: [], projectKey: target.projectKey ?? drag.projectKey, parentId: drag.parentId ?? null, folderId: sourceId, orderedIds: ordered };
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
  items: ReadonlyArray<CuratedEmojiOption>;
}

/** 高频研发、办公与知识管理精选 Emoji 图标库（支持中英文关键词实时搜索）。@author wangrong */
export const CURATED_EMOJI_GROUPS: ReadonlyArray<CuratedEmojiGroup> = [
  {
    id: 'common',
    zh: '高频工作',
    en: 'Frequent',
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
    ],
  },
  {
    id: 'biz',
    zh: '业务协作',
    en: 'Business',
    items: [
      { emoji: '💳', keywords: 'pay billing charge 计费 支付 扣费' },
      { emoji: '💰', keywords: 'money fund settle 资金 结算 账单' },
      { emoji: '📈', keywords: 'trend growth kpi 增长 趋势 监控' },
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
    ],
  },
  {
    id: 'mood',
    zh: '标记灵感',
    en: 'Markers',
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
};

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

function sidebarCss(theme: Layer2SurfacePalette, motion: PrismMotionLevel, hostId?: string): string {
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
    summary[data-drop-position=before]::before,summary[data-drop-position=after]::after{content:'';position:absolute;left:4px;right:6px;height:2px;border-radius:999px;background:var(--accent);pointer-events:none;z-index:2}summary[data-drop-position=before]::before{top:-1px}summary[data-drop-position=after]::after{bottom:-1px}.folder[data-dragging=true]>summary{opacity:.48}`;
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
  // 顶栏共用左锚点和边框厚度，原生模式只隐藏底色与附属控件，避免切换时改变胶囊几何。
  const treeCss = `:host{
      --sidebar-bg:var(--sidebar, ${theme.sidebarBg});
      --text:var(--foreground, ${theme.text});
      --muted:var(--secondary-foreground, ${theme.muted});
      --accent:var(--primary, ${theme.accent});
      --accent-fg:var(--primary-foreground, ${theme.accentFg});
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
      --ap-tile-shadow:${theme.isDark ? '0 1px 3px rgba(0,0,0,0.24),inset 0 1px 0 rgba(255,255,255,0.08)' : '0 1px 2px rgba(0,0,0,0.045),inset 0 1px 0 rgba(255,255,255,0.92)'};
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
      color-scheme:inherit;
    }
    .sidebar-tree{position:relative;height:100%;display:flex;flex-direction:column;background:transparent;overflow:hidden;pointer-events:none;container:sidebar-tree / inline-size;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Helvetica Neue",system-ui,sans-serif;-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
    .tree-toolbar{position:relative;height:var(--toolbar-height,29px);min-height:var(--toolbar-height,29px);padding:1px var(--toolbar-pad-right,60px) 6px var(--toolbar-pad-left,64px);display:flex;align-items:center;justify-content:flex-start;gap:4px;background:transparent;pointer-events:none}
    .tree-mode-group{display:inline-flex;align-items:center;gap:4px;flex:none;pointer-events:auto}
    .tree-toolbar button{padding:0 6px;line-height:1;font-size:11px;border:0;background:transparent}
    .tree-toolbar [role=tablist]{display:inline-grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:center;gap:2px;flex:none;height:22px;background:var(--ap-seg-track);border:0;padding:2px;border-radius:999px;pointer-events:auto}
    .tree-toolbar [role=tab]{display:inline-flex;align-items:center;justify-content:center;gap:3px;height:18px;min-width:46px;padding:0 8px;border:0;border-radius:999px;font-size:11px;font-weight:500;line-height:1;color:var(--ap-label-2);white-space:nowrap;transition:background 140ms var(--ap-spring),color 140ms ease,box-shadow 140ms ease}
    .tree-toolbar [role=tab] .view-tab-ico{opacity:.78;transition:opacity 120ms ease}
    .tree-toolbar [role=tab]:hover{color:var(--text)}
    .tree-toolbar [role=tab]:hover .view-tab-ico{opacity:1}
    .tree-toolbar [aria-selected=true]{background:var(--ap-seg-thumb);color:var(--text);font-weight:600;box-shadow:var(--ap-seg-shadow)}
    .tree-toolbar [aria-selected=true] .view-tab-ico{opacity:1}
    .tree-toolbar .tree-locate-btn{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border:0;border-radius:999px;background:transparent;color:var(--ap-label-2);pointer-events:auto;transition:background 120ms ease,color 120ms ease,transform 120ms var(--ap-spring)}
    .tree-toolbar .tree-locate-btn:hover{color:var(--ap-blue);background:var(--ap-hover)}
    .tree-toolbar .tree-locate-btn:active{transform:scale(0.92)}
    .sidebar-tree[data-toolbar-compact=icon] .tree-toolbar [role=tab] span,.sidebar-tree[data-toolbar-compact=tight] .tree-toolbar [role=tab] span{display:none}
    .sidebar-tree[data-toolbar-compact=icon] .tree-toolbar [role=tab]{min-width:24px;padding:0 5px}
    .sidebar-tree[data-toolbar-compact=tight] .tree-toolbar [role=tab]{min-width:20px;padding:0 3px}
    .sidebar-tree[data-toolbar-compact=tight] .tree-mode-group{gap:2px}
    .sidebar-tree[data-toolbar-compact=tight] .tree-toolbar .tree-locate-btn{width:20px;height:20px}
    .sidebar-tree[data-mode=native]{background:transparent}.sidebar-tree[data-mode=native] .tree-toolbar{background:transparent;pointer-events:none}.sidebar-tree[data-mode=native] .tree-panel{display:none}
    .tree-panel{position:relative;display:flex;flex:1;flex-direction:column;min-height:0;background:var(--sidebar-bg);pointer-events:auto}
    /* 瘦身 2 号（顶部总高 60px）：单行全合一工具条（左彩点状态药丸槽 + 右展开/折叠/防跳动/搜索 4 枚图标） */
    .tree-slim-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;height:30px;min-height:30px;padding:0 10px 4px;flex:none;border-bottom:1px solid color-mix(in srgb,var(--border) 62%,transparent)}
    .tree-smart-tiles{display:inline-flex;align-items:center;gap:2px;height:24px;padding:2px;border-radius:999px;background:var(--ap-seg-track);min-width:0;flex:0 1 auto;overflow:hidden}
    .smart-tile{position:relative;height:20px;padding:0 7px;border-radius:999px;background:transparent;border:0;box-shadow:none;display:inline-flex;align-items:center;gap:4px;text-align:center;min-width:0;flex:none;color:var(--ap-label-2);transition:background 140ms var(--ap-spring),color 120ms ease,box-shadow 140ms ease,transform 120ms var(--ap-spring)}
    .smart-tile:hover{background:var(--ap-hover);color:var(--text)}
    .smart-tile:active{transform:scale(0.95)}
    .smart-tile-dot{width:6.5px;height:6.5px;border-radius:50%;flex:none;transition:background 120ms ease}
    .smart-tile[data-smart-tile=running] .smart-tile-dot{background:var(--ap-green)}
    .smart-tile[data-smart-tile=pending] .smart-tile-dot{background:var(--ap-orange)}
    .smart-tile[data-smart-tile=unread_done] .smart-tile-dot{background:var(--ap-blue)}
    .smart-tile-label{font-size:11px;font-weight:560;line-height:1;white-space:nowrap;color:inherit}
    .smart-tile:not([data-smart-tile=all]) .smart-tile-label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
    .smart-tile-num{flex:none;font-family:ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,system-ui,sans-serif;font-size:11px;font-weight:650;line-height:1;color:var(--text);font-variant-numeric:tabular-nums;transition:color 120ms ease}
    .smart-tile[data-smart-tile=all][aria-pressed=true]{background:var(--ap-seg-thumb);color:var(--text);box-shadow:var(--ap-seg-shadow)}
    .smart-tile[data-smart-tile=all][aria-pressed=true] .smart-tile-label,.smart-tile[data-smart-tile=all][aria-pressed=true] .smart-tile-num{color:var(--text);font-weight:660}
    .smart-tile[data-smart-tile=running][aria-pressed=true]{background:var(--ap-green);color:#ffffff;box-shadow:0 2px 8px rgba(52,199,89,0.28)}
    .smart-tile[data-smart-tile=pending][aria-pressed=true]{background:var(--ap-orange);color:#ffffff;box-shadow:0 2px 8px rgba(255,149,0,0.28)}
    .smart-tile[data-smart-tile=unread_done][aria-pressed=true]{background:var(--ap-blue);color:#ffffff;box-shadow:0 2px 8px rgba(0,122,255,0.28)}
    .smart-tile:not([data-smart-tile=all])[aria-pressed=true] .smart-tile-dot{background:#ffffff}
    .smart-tile:not([data-smart-tile=all])[aria-pressed=true] .smart-tile-num{color:#ffffff}
    .slim-tools{display:inline-flex;align-items:center;gap:2px;flex:none}
    .slim-tools button{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;min-width:22px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--ap-label-2);transition:background 120ms ease,color 120ms ease}
    .slim-tools button:hover{background:var(--ap-hover);color:var(--text)}
    .slim-tools button[aria-pressed=true],.slim-tools button[aria-expanded=true]{background:color-mix(in srgb,var(--ap-blue) 15%,transparent);color:var(--ap-blue)}
    /* 按需未读清理提示条（仅在筛未读或展开搜索且存在未读时露出，平时 0 高度占位） */
    .tree-unread-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;height:24px;margin:5px 10px 2px;padding:0 6px 0 9px;border-radius:7px;background:color-mix(in srgb,var(--ap-blue) ${theme.isDark ? '14%' : '8%'},transparent);color:var(--ap-label-2);font-size:11px;flex:none}
    .tree-unread-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .tree-clear-unread-btn{height:18px;padding:0 7px;border:0;border-radius:999px;font-size:10px;font-weight:600;color:#ffffff;background:var(--ap-blue);white-space:nowrap;flex:none;transition:filter 120ms ease}
    .tree-clear-unread-btn:hover{filter:brightness(1.08);color:#ffffff}
    /* 按需展开 Spotlight 搜索抽屉与高级快筛（默认 hidden，点 🔍 或按 / 滑出） */
    .tree-filter{display:flex;align-items:center;gap:4px;height:28px;min-height:28px;margin:6px 10px 4px;padding:0 6px 0 9px;border-radius:8.5px;background:var(--ap-search-bg);border:1px solid transparent;color:var(--ap-label-2);flex:none;transition:background 150ms ease,box-shadow 150ms ease,border-color 150ms ease}
    .tree-filter:focus-within{background:var(--ap-glass);border-color:color-mix(in srgb,var(--ap-blue) 45%,transparent);box-shadow:0 0 0 2.5px color-mix(in srgb,var(--ap-blue) 22%,transparent);color:var(--ap-blue)}
    .tree-filter input{flex:1;width:0;min-width:0;padding:2px 3px;font-size:12px;background:transparent;border:0;color:var(--text);outline:none}
    .tree-filter input::placeholder{color:var(--ap-label-2)}
    .tree-filter input:focus-visible{outline:none}
    .tree-filter button{display:inline-flex;align-items:center;justify-content:center;height:20px;min-width:20px;padding:0;background:transparent;border:0;border-radius:6px;color:var(--ap-label-2);flex:none;transition:background 120ms ease,color 120ms ease}
    .tree-filter button:hover{background:var(--ap-hover);color:var(--text)}
    .tree-quick-filters{display:flex;flex-direction:column;gap:4px;padding:0 10px 6px;flex:none}.tree-quick-filters>div{display:flex;gap:4px;min-width:0;flex-wrap:wrap}.tree-quick-filters button{min-width:0;padding:1px 8px;font-size:10.5px;line-height:17px;border-radius:999px;white-space:nowrap;border:1px solid var(--ap-tile-bd);background:var(--ap-tile-bg);color:var(--ap-label-2);transition:background 120ms ease,color 120ms ease,border-color 120ms ease}.tree-quick-filters button:hover{color:var(--text);background:var(--ap-hover)}.tree-quick-filters button[aria-pressed=true]{background:color-mix(in srgb,var(--ap-blue) 15%,transparent);border-color:color-mix(in srgb,var(--ap-blue) 45%,transparent);color:var(--ap-blue);font-weight:600}
    /* 多选按需底部操作岛（平时底部零悬浮栏，列表一拉到底） */
    .tree-selection{position:absolute;left:10px;right:10px;bottom:10px;z-index:16;display:flex;flex-direction:column;gap:6px;margin:0;padding:8px 10px;border-radius:13px;background:var(--ap-glass);border:1px solid color-mix(in srgb,var(--ap-blue) 42%,var(--ap-glass-bd));box-shadow:0 12px 32px ${theme.isDark ? 'rgba(0,0,0,0.44)' : 'rgba(0,0,0,0.18)'},var(--ap-glass-spec);color:var(--text);font-size:11px;animation:arrive 140ms var(--ap-spring)}
    .tree-selection-row{display:flex;align-items:center;gap:5px;min-width:0;flex-wrap:wrap}
    .tree-selection-count{font-weight:650;color:var(--ap-blue);white-space:nowrap;font-size:11.5px}
    .tree-selection-spacer{flex:1;min-width:4px}
    .tree-selection select{flex:1;min-width:96px;max-width:100%;height:24px;padding:0 6px;font-size:11px;border-radius:7px;background:var(--ap-search-bg);border:1px solid var(--ap-tile-bd);color:var(--text)}
    .tree-selection button{display:inline-flex;align-items:center;gap:3px;height:24px;padding:0 8px;font-size:10.5px;border-radius:7px;white-space:nowrap;border:1px solid var(--ap-tile-bd);background:var(--ap-tile-bg);color:var(--text)}
    .tree-selection button:hover{background:var(--ap-hover)}
    .tree-selection button.batch-primary{background:var(--ap-blue);color:#ffffff;border-color:transparent;font-weight:600}
    .tree-selection button.batch-primary:hover{filter:brightness(1.06);color:#ffffff}
    .tree-selection button.batch-danger{color:var(--ap-red);border-color:color-mix(in srgb,var(--ap-red) 34%,transparent);background:color-mix(in srgb,var(--ap-red) 10%,transparent)}
    .tree-selection button.batch-danger:hover{background:var(--ap-red);color:#ffffff;border-color:transparent}
    .tree-delete-confirm{display:flex;flex-direction:column;gap:5px;padding-top:6px;border-top:1px solid color-mix(in srgb,var(--ap-red) 28%,var(--border));font-size:10.5px;color:var(--text)}
    .tree-delete-confirm-actions{display:flex;justify-content:flex-end;gap:4px}
    /* 方案 A：思源纯净文档树流（无底栏、无时间分隔线、无竖线、可点换图标项目头 + 16px 阶梯缩进） */
    .tree-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 8px 14px}
    .sidebar-tree[data-multi-select=true] .tree-scroll{padding-bottom:112px}
    .tree-scroll summary{display:flex;align-items:center;gap:5px;position:relative;padding:0 34px 0 6px;min-height:28px;border:1px solid transparent;border-radius:8px;font-size:12.5px;user-select:none;-webkit-user-select:none;transition:background 120ms var(--ap-spring),color 120ms ease}
    .tree-scroll summary:hover,.tree-scroll summary:focus-visible,.tree-scroll summary:focus-within{background:var(--ap-hover);color:var(--text)}
    .tree-scroll summary:hover>.tree-chevron,.tree-scroll summary:focus-within>.tree-chevron{color:var(--text)}
    .tree-scroll .folder-name,.tree-scroll .project-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .tree-scroll .folder-name{font-weight:540}
    .tree-scroll .ungrouped-icon{color:var(--ap-label-2);opacity:.86}
    .node-icon-trigger{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:5px;flex:none;cursor:pointer;transition:background 120ms ease,transform 120ms var(--ap-spring)}
    .node-icon-trigger:hover{background:var(--ap-hover);transform:scale(1.08)}
    .project-emoji-icon,.folder-emoji-icon{font-size:14.5px;line-height:1;display:inline-flex;align-items:center;justify-content:center}
    details[open]>summary>.node-icon-trigger>.folder-icons .folder-closed{display:none}
    details[open]>summary>.node-icon-trigger>.folder-icons .folder-open{display:block}
    .project-group{margin:2px 0 4px}
    .project-group + .project-group{margin-top:8px;padding-top:8px;border-top:1px solid color-mix(in srgb,var(--border) 72%,transparent)}
    .project-name{font-size:12.6px;font-weight:660;letter-spacing:-0.01em;color:var(--text)}
    /* 项目行预留右侧操作区 52px，状态筛选默认静默降噪、悬停或激活时显露。 */
    .tree-scroll .project-group>summary{min-height:28px;padding-top:2px;padding-bottom:2px;padding-left:5px;padding-right:52px;gap:5px;border-radius:8px}
    .tree-scroll .project-group>summary>.project-name{min-width:32px}
    .tree-scroll .project-group[data-project-status-filter]:not([data-project-status-filter=""])>summary>.count{color:var(--ap-blue);opacity:1;font-weight:600}
    .project-status-filters{display:inline-flex;align-items:center;gap:3px;flex:none;margin-left:auto;transition:opacity 140ms ease,max-width 160ms var(--ap-spring)}
    .project-status-filters[data-has-active=false]{max-width:0;overflow:hidden;opacity:0;pointer-events:none}
    .tree-scroll .project-group>summary:hover .project-status-filters,.tree-scroll .project-group>summary:focus-within .project-status-filters,.project-status-filters[data-has-active=true]{max-width:220px;overflow:visible;opacity:1;pointer-events:auto}
    .psf-chip{display:inline-flex;align-items:center;gap:3px;height:18px;padding:0 5px;border-radius:6px;border:1px solid color-mix(in srgb,var(--border) ${theme.isDark ? '80%' : '88%'},transparent);background:transparent;font-size:10px;line-height:1;font-weight:500;color:var(--muted);white-space:nowrap;transition:background 120ms cubic-bezier(0.2, 0, 0, 1),border-color 120ms cubic-bezier(0.2, 0, 0, 1),color 120ms cubic-bezier(0.2, 0, 0, 1),opacity 120ms cubic-bezier(0.2, 0, 0, 1),box-shadow 120ms cubic-bezier(0.2, 0, 0, 1)}
    .psf-chip[data-has-count=false][aria-pressed=false]{opacity:.62;border-color:color-mix(in srgb,var(--border) 58%,transparent)}
    .psf-chip[data-has-count=true][aria-pressed=false]{opacity:1;color:color-mix(in srgb,var(--text) 84%,var(--muted))}
    .psf-chip[aria-pressed=false]:hover{opacity:1;color:var(--text);border-color:var(--border-strong);background:var(--ap-hover)}
    .psf-chip[aria-pressed=true]{opacity:1;font-weight:600;color:var(--pill-text,var(--accent));background:color-mix(in srgb,var(--status-color,var(--accent)) ${theme.isDark ? '19%' : '11%'},var(--panel));border-color:color-mix(in srgb,var(--status-color,var(--accent)) ${theme.isDark ? '58%' : '50%'},transparent);box-shadow:${theme.isDark ? '0 1px 2px rgba(0,0,0,.28)' : '0 1px 2px rgba(15,23,42,.06)'}}
    .psf-chip[data-state=idle][aria-pressed=true]{color:var(--text);background:color-mix(in srgb,var(--muted) ${theme.isDark ? '22%' : '13%'},var(--panel));border-color:color-mix(in srgb,var(--muted) ${theme.isDark ? '62%' : '54%'},transparent)}
    .psf-chip[aria-pressed=true]:hover{background:color-mix(in srgb,var(--status-color,var(--accent)) ${theme.isDark ? '25%' : '16%'},var(--panel));border-color:color-mix(in srgb,var(--status-color,var(--accent)) ${theme.isDark ? '72%' : '62%'},transparent)}
    .psf-chip[data-state=idle][aria-pressed=true]:hover{background:color-mix(in srgb,var(--muted) ${theme.isDark ? '28%' : '18%'},var(--panel))}
    .psf-check-badge{display:inline-flex;align-items:center;justify-content:center;width:11px;height:11px;border-radius:3px;flex:none;background:var(--status-color,var(--accent));color:${theme.isDark ? '#0f172a' : '#ffffff'}}
    .psf-chip[data-state=unread_done] .psf-check-badge,.psf-chip[data-other-multi=true] .psf-check-badge{background:var(--ap-blue);color:#ffffff}
    .psf-chip[data-state=error] .psf-check-badge{background:var(--ap-red);color:#ffffff}
    .psf-chip[data-state=idle] .psf-check-badge{background:${theme.isDark ? '#94a3b8' : '#64748b'};color:${theme.isDark ? '#0f172a' : '#ffffff'}}
    .psf-clear-btn{width:18px;padding:0;justify-content:center;border-color:transparent;color:var(--muted)}
    .psf-clear-btn:hover{color:var(--ap-red);border-color:color-mix(in srgb,var(--ap-red) 30%,transparent);background:color-mix(in srgb,var(--ap-red) 10%,transparent)}
    .psf-dot{width:5.5px;height:5.5px;border-radius:50%;flex:none;background:var(--status-color,var(--muted))}
    .psf-dot[data-hollow=true]{background:transparent!important;border:1.4px solid var(--status-color,var(--muted));box-shadow:none}
    .psf-dot[data-pulse=true]{box-shadow:0 0 0 1.5px var(--status-halo);animation:status-pulse 2s ease-in-out infinite}
    .psf-dot-attention{background:linear-gradient(135deg,var(--ap-blue),var(--ap-green))}
    .psf-num{font-size:10px;line-height:1;opacity:.88}
    .psf-chip[aria-pressed=true] .psf-num{opacity:1}
    .psf-more-btn{min-width:19px;padding:0 3px;justify-content:center;gap:2px}
    .psf-more-btn[data-other-active=true],.psf-more-btn[data-alert-kind=waiting],.psf-more-btn[data-alert-kind=error]{padding:0 4px 0 5px}
    .psf-more-btn[data-alert-kind=waiting][aria-pressed=false]{opacity:1;color:${theme.isDark ? 'var(--ap-orange)' : '#b45309'}}
    .psf-more-btn[data-alert-kind=error][aria-pressed=false]{opacity:1;color:${theme.isDark ? 'var(--ap-red)' : '#be123c'}}
    .psf-more-btn .psf-caret{opacity:.76;transition:transform 120ms cubic-bezier(0.2, 0, 0, 1)}
    .psf-more-btn[aria-expanded=true] .psf-caret{transform:rotate(180deg);opacity:1}
    .project-filter-empty{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:2px 6px 4px 16px;padding:5px 9px;border-radius:8px;background:var(--ap-tile-bg);border:1px solid var(--ap-tile-bd);color:var(--ap-label-2);font-size:11px}
    .project-filter-empty button{flex:none;padding:2px 8px;font-size:10.5px;border-radius:999px;background:var(--ap-glass);border:1px solid var(--ap-glass-bd);color:var(--ap-blue);font-weight:560}
    .project-filter-empty button:hover{background:color-mix(in srgb,var(--ap-blue) 12%,transparent)}
    .project-status-menu{position:fixed;z-index:30;min-width:196px;max-width:240px;padding:5px;background:var(--ap-glass);border:1px solid var(--ap-glass-bd);border-radius:12px;box-shadow:var(--ap-pop-shadow),var(--ap-glass-spec);display:flex;flex-direction:column;gap:1px;animation:arrive 140ms var(--ap-spring)}
    .psf-menu-header{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 6px 4px 8px;font-size:10px;color:var(--ap-label-2);user-select:none}
    .psf-menu-clear-link{padding:1px 5px;border:0;border-radius:4px;background:transparent;color:var(--ap-blue);font-size:10px;line-height:1.2}
    .psf-menu-clear-link:hover{background:color-mix(in srgb,var(--ap-blue) 12%,transparent);color:var(--ap-blue)}
    .psf-menu-item{display:flex;align-items:center;gap:6px;width:100%;height:26px;padding:0 8px;border:0;border-radius:7px;background:transparent;color:var(--text);font-size:11.5px;text-align:left;transition:background 120ms ease,color 120ms ease}
    .psf-menu-item:hover,.psf-menu-item:focus-visible{background:var(--ap-hover);color:var(--text)}
    .psf-menu-item[aria-checked=true]{background:color-mix(in srgb,var(--ap-blue) ${theme.isDark ? '18%' : '10%'},transparent);color:var(--text);font-weight:600}
    .psf-menu-item[data-empty=true]:not([aria-checked=true]){color:var(--ap-label-2);opacity:.72}
    .psf-menu-box{width:13px;height:13px;border-radius:3.5px;border:1.3px solid color-mix(in srgb,var(--border-strong) 92%,transparent);display:inline-flex;align-items:center;justify-content:center;flex:none;background:transparent;color:transparent;transition:background 120ms ease,border-color 120ms ease}
    .psf-menu-item[aria-checked=true] .psf-menu-box{border-color:var(--status-color,var(--ap-blue));background:var(--status-color,var(--ap-blue));color:#ffffff}
    .psf-menu-item[data-state=error][aria-checked=true] .psf-menu-box{color:#ffffff}
    .psf-menu-item[data-project-status-preset][aria-checked=true] .psf-menu-box{border-color:var(--ap-blue);background:var(--ap-blue);color:#ffffff}
    .psf-menu-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .psf-menu-count{flex:none;font-size:10.5px;color:var(--ap-label-2);min-width:14px;text-align:right}
    .psf-menu-item[aria-checked=true] .psf-menu-count{color:var(--ap-blue)}
    .psf-menu-sep{height:1px;margin:3px 6px;background:var(--border)}
    /* 无左侧铁丝竖线，一级分区左对齐，子分区阶梯 16px 缩进 */
    .tree-scroll .folder,.tree-scroll .ungrouped{margin:1px 0;padding-left:0;border-left:0}
    .tree-scroll .folder .folder{margin:1px 0;padding-left:16px;border-left:0}
    .tree-actions{position:absolute;right:4px;top:50%;transform:translateY(-50%);display:flex;align-items:center;gap:2px;background:transparent;padding-left:8px;border-radius:0 8px 8px 0;opacity:0;pointer-events:none;transition:opacity 120ms ease}summary:hover>.tree-actions,summary:focus-within>.tree-actions{opacity:1;pointer-events:auto}summary[data-has-actions=true]:hover>.count,summary[data-has-actions=true]:focus-within>.count{opacity:0}.tree-actions button{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;min-width:22px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--ap-label-2);transition:background 120ms ease,color 120ms ease}.tree-actions button:hover{background:color-mix(in srgb,var(--ap-blue) 15%,transparent);color:var(--ap-blue)}.tree-actions button[data-tree-action=delete]:hover{color:var(--ap-red);background:color-mix(in srgb,var(--ap-red) 15%,transparent)}
    /* Apple Mail 零噪音会话行 + Apple System Blue 当前打开实心胶囊 */
    .tree-session{position:relative;min-height:29px;padding:0 8px;margin:1px 0;border-radius:8px;background:transparent;border-color:transparent;box-shadow:none;font-size:12.5px;transition:background 120ms var(--ap-spring),color 120ms ease,box-shadow 140ms ease}.tree-session:hover{background:var(--ap-hover);border-color:transparent;color:var(--text)}
    .tree-session[aria-selected=true]{background:color-mix(in srgb,var(--ap-blue) ${theme.isDark ? '22%' : '13%'},transparent);border-color:transparent;color:var(--text)}.tree-session[aria-selected=true]:hover{background:color-mix(in srgb,var(--ap-blue) ${theme.isDark ? '28%' : '18%'},transparent);border-color:transparent;color:var(--text)}
    .sidebar-tree[data-multi-select=true] .tree-session[aria-selected=true]{background:color-mix(in srgb,var(--ap-blue) ${theme.isDark ? '24%' : '15%'},transparent);border-color:color-mix(in srgb,var(--ap-blue) 40%,transparent)}
    .sidebar-tree[data-multi-select=true] .tree-session[aria-selected=true]:hover{background:color-mix(in srgb,var(--ap-blue) ${theme.isDark ? '30%' : '20%'},transparent);color:var(--text)}
    .tree-session[data-current=true]{background:var(--ap-blue);border-color:transparent;box-shadow:0 2px 9px color-mix(in srgb,var(--ap-blue) 30%,transparent),inset 0 1px 0 rgba(255,255,255,0.24);color:#ffffff}
    .tree-session[data-current=true] .title{font-weight:600;color:#ffffff}
    .tree-session[data-current=true]:hover{background:color-mix(in srgb,var(--ap-blue) 92%,#ffffff);border-color:transparent;color:#ffffff}
    .tree-session[data-current=true] .session-time{color:rgba(255,255,255,0.82)!important}
    .tree-session[data-current=true] .status-dot{background:#ffffff!important;border-color:#ffffff!important;box-shadow:0 0 0 2px rgba(255,255,255,0.28)}
    .tree-session[data-current=true] .status-pill{background:rgba(255,255,255,0.22);border-color:transparent;color:#ffffff}
    .tree-session[data-current=true] .fork-glyph,.tree-session[data-current=true] .btw-glyph,.tree-session[data-current=true] .fork-wt-chip,.tree-session[data-current=true] .fork-toggle-btn,.tree-session[data-current=true] .tag,.tree-session[data-current=true] .session-mark{color:#ffffff;background:rgba(255,255,255,0.20);border-color:transparent}
    .tree-session[data-locate-pulse=true]{animation:locate-pulse 1.25s ease-out}
    .tree-session:focus{outline:none}.tree-session:focus-visible{outline:1.5px solid color-mix(in srgb,var(--ap-blue) 75%,transparent);outline-offset:-1px}
    .tree-session .row-title{gap:4px;min-width:0;overflow:hidden}
    .tree-session .status-dot{margin-right:2px}
    .tree-session[data-status-kind=read] .status-dot{opacity:0;visibility:hidden}
    .tree-session[data-status-kind=read] .status-pill,.tree-session[data-status-kind=unread] .status-pill{display:none}
    .tree-session[data-status-kind=unread] .status-dot{background:var(--ap-blue);box-shadow:none}
    .tree-session:not([data-status-kind=read]):not([data-status-kind=unread]) .status-pill{border-color:transparent;padding:1px 6px;font-weight:600;border-radius:999px}
    .tree-session:not([data-status-kind=read]):not([data-status-kind=unread]) .session-time{display:none}
    .tree-session .session-quick-move{display:none;align-items:center;justify-content:center;width:20px;height:20px;border-radius:5px;color:inherit;opacity:.78;flex:none;cursor:pointer;transition:background 120ms ease,opacity 120ms ease}
    .tree-session .session-quick-move:hover{opacity:1;background:${theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)'}}
    .tree-session[data-current=true] .session-quick-move:hover{background:rgba(255,255,255,0.22)}
    .tree-session:hover .session-quick-move{display:inline-flex}
    .tree-session:hover .session-time{display:none}
    .tree-session .tag{font-size:10px;line-height:13px;padding:0 4px;max-width:48px;min-width:0;overflow:hidden;text-overflow:ellipsis;border-color:transparent;background:var(--ap-search-bg)}
    .tree-session .session-mark{color:var(--ap-label-3);font-size:10px;flex:none}
    .session-time{flex:none;font-size:11px;color:var(--ap-label-3);margin-left:2px;white-space:nowrap}
    .fork-glyph{flex:none;font-size:10px;line-height:1;color:var(--ap-blue);opacity:.85;margin-right:1px}
    .btw-glyph{flex:none;font-size:9px;line-height:13px;padding:0 4px;border-radius:4px;background:color-mix(in srgb,var(--ap-blue) 14%,transparent);color:var(--ap-blue);font-weight:600;margin-right:2px}
    .fork-wt-chip{flex:none;font-size:9.5px;line-height:14px;padding:0 5px;max-width:68px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:5px;background:var(--ap-search-bg);color:var(--ap-label-2);border:0}
    .fork-toggle-btn{flex:none;display:inline-flex;align-items:center;gap:2px;font-size:9.5px;line-height:14px;padding:0 5px;border-radius:5px;border:0;background:var(--ap-search-bg);color:var(--ap-label-2);cursor:pointer}
    .fork-toggle-btn:hover{background:color-mix(in srgb,var(--ap-blue) 14%,transparent);color:var(--ap-blue)}
    .tree-fork-children{position:relative;margin-left:16px;padding-left:8px;border-left:1.5px solid var(--border)}
    .tree-fork-children>.tree-session{position:relative;width:100%;margin-left:0;padding:0 8px}
    /* 分区树按容器宽度的渐进展示：窄宽自动收缩次要元信息，保护标题空间。 */
    .sidebar-tree[data-width-tier=xs] .tree-session .status-pill,.sidebar-tree[data-width-tier=xs] .tree-session .session-time,.sidebar-tree[data-width-tier=xs] .tree-session .session-mark,.sidebar-tree[data-width-tier=xs] .tree-session .tag,.sidebar-tree[data-width-tier=xs] .tree-session .fork-wt-chip{display:none}
    .sidebar-tree[data-width-tier=xs] .psf-chip .psf-label,.sidebar-tree[data-width-tier=xs] .smart-tile[data-smart-tile=all] .smart-tile-label{display:none}
    .sidebar-tree[data-width-tier=xs] .psf-chip{padding:0 4px}
    .sidebar-tree[data-width-tier=sm] .tree-session .session-time,.sidebar-tree[data-width-tier=sm] .tree-session .session-mark,.sidebar-tree[data-width-tier=sm] .tree-session .tag,.sidebar-tree[data-width-tier=sm] .tree-session .fork-wt-chip{display:none}
    .sidebar-tree[data-width-tier=md] .tree-session .session-mark,.sidebar-tree[data-width-tier=md] .tree-session .tag{display:none}
    @container sidebar-tree (max-width: 255px){.tree-slim-bar{padding:0 8px 4px;gap:4px}.smart-tile{padding:0 5px;gap:3px}.slim-tools button{width:20px;height:20px;min-width:20px}.tree-scroll .folder .folder{padding-left:11px}.tree-scroll .folder>.tree-session,.tree-scroll .ungrouped>.tree-session,.tree-folder-pager{margin-left:11px;width:calc(100% - 11px)}}
    @container sidebar-tree (max-width: 219px){.tree-session .status-pill,.tree-session .session-time,.tree-session .session-mark,.tree-session .tag,.tree-session .fork-wt-chip,.psf-chip .psf-label,.smart-tile[data-smart-tile=all] .smart-tile-label{display:none}.psf-chip{padding:0 4px}}
    @container sidebar-tree (min-width: 220px) and (max-width: 299px){.tree-session .session-time,.tree-session .session-mark,.tree-session .tag,.tree-session .fork-wt-chip{display:none}}
    @container sidebar-tree (max-width: 245px){.psf-chip[data-project-status-btn][aria-pressed=false] .psf-label{display:none}.psf-chip[data-project-status-btn][aria-pressed=false]{padding:0 4px}}
    @container sidebar-tree (min-width: 300px) and (max-width: 379px){.tree-session .session-mark,.tree-session .tag{display:none}}
    .tree-scroll .folder>.tree-session,.tree-scroll .ungrouped>.tree-session{position:relative;margin-left:16px;width:calc(100% - 16px);padding:0 8px}
    /* 原地新建/重命名微卡片（带 Finder 7 色圆点） */
    .tree-editor{padding:8px;display:flex;flex-direction:column;gap:7px;background:var(--ap-glass);border:1px solid var(--ap-glass-bd);border-radius:11px;box-shadow:0 6px 20px ${theme.isDark ? 'rgba(0,0,0,0.34)' : 'rgba(0,0,0,0.10)'},var(--ap-glass-spec);max-width:100%;min-width:0;animation:arrive 130ms var(--ap-spring)}
    .tree-editor input{padding:5px 8px;width:100%;min-width:60px;font-size:12px;border-radius:7px;background:var(--ap-search-bg);border:1px solid transparent;color:var(--text)}
    .tree-editor input:focus{background:var(--panel);border-color:color-mix(in srgb,var(--ap-blue) 55%,transparent);outline:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--ap-blue) 22%,transparent)}
    .tree-editor p{width:100%;font-size:11px;line-height:1.45;margin:0;color:var(--ap-label-2)}
    .tree-editor-colors{display:flex;align-items:center;gap:7px;padding:1px 2px}
    .tree-color-dot{width:15px;height:15px;min-width:15px;padding:0;border-radius:50%;border:0;cursor:pointer;transition:transform 120ms var(--ap-spring),box-shadow 120ms ease}
    .tree-color-dot:hover{transform:scale(1.18)}
    .tree-color-dot[aria-pressed=true]{box-shadow:0 0 0 2px var(--ap-glass),0 0 0 3.6px currentColor}
    .tree-color-dot-reset{background:transparent;border:1.5px dashed var(--ap-label-3);color:var(--ap-label-2);display:inline-flex;align-items:center;justify-content:center;font-size:9px;line-height:1}
    .tree-editor-actions{display:flex;align-items:center;justify-content:flex-end;gap:5px}
    .tree-editor-actions button{height:24px;padding:0 10px;border-radius:7px;font-size:11px;font-weight:560;border:1px solid var(--ap-tile-bd);background:var(--ap-tile-bg);color:var(--text)}
    .tree-editor-actions button[type=submit]{background:var(--ap-blue);border-color:transparent;color:#ffffff}
    .tree-editor[data-editor=delete] .tree-editor-actions button[type=submit]{background:var(--ap-red);color:#ffffff}
    .tree-panel>.status{min-height:0;padding:0 10px;font-size:10px;position:absolute;left:0;right:0;bottom:12px;pointer-events:none;text-align:center}.tree-panel>.status:empty{display:none}
    .tree-scroll .project-group>.tree-editor,.tree-scroll .folder>.tree-editor{margin:4px 0 6px 12px;width:calc(100% - 12px)}
    /* 极轻无框淡灰纯文字分页链（与会话标题对齐，去掉方框与刺眼蓝框） */
    .tree-folder-pager{position:relative;display:flex;align-items:center;justify-content:space-between;gap:6px;margin:1px 0 3px 16px;width:calc(100% - 16px);padding:0 6px 0 8px;height:24px}
    .tree-folder-pager .pager-more-btn{flex:1;min-width:0;display:inline-flex;align-items:center;justify-content:flex-start;gap:4px;height:22px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--ap-label-3);font-size:11px;font-weight:500;line-height:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:color 120ms ease}
    .tree-folder-pager .pager-more-btn:hover,.tree-folder-pager .pager-more-btn:focus-visible{background:transparent;color:var(--ap-blue)}
    .tree-folder-pager .pager-chev{opacity:.78;flex:none}
    .tree-folder-pager .pager-sub-btn{flex:none;display:inline-flex;align-items:center;justify-content:center;height:20px;padding:0 4px;border:0;border-radius:5px;background:transparent;color:var(--ap-label-3);font-size:10.5px;font-weight:500;line-height:1;white-space:nowrap;transition:background 120ms ease,color 120ms ease}
    .tree-folder-pager .pager-sub-btn:hover,.tree-folder-pager .pager-sub-btn:focus-visible{background:var(--ap-hover);color:var(--ap-blue)}
    .tree-folder-pager .pager-progress{flex:none;font-size:10px;color:var(--ap-label-3);opacity:.58;white-space:nowrap;font-variant-numeric:tabular-nums}
    /* Finder 7 色高质感实底菜单 */
    .folder-action-menu{position:fixed;z-index:35;width:204px;padding:6px;border-radius:12px;background:var(--ap-glass);border:1px solid var(--ap-glass-bd);box-shadow:var(--ap-pop-shadow),var(--ap-glass-spec);display:flex;flex-direction:column;gap:1px;animation:apPopIn 140ms var(--ap-spring);pointer-events:auto}
    .folder-color-strip{display:flex;align-items:center;justify-content:space-between;padding:4px 5px 6px}
    .folder-menu-sep{height:1px;margin:3px 6px;background:var(--border)}
    .folder-menu-item{width:100%;height:26px;padding:0 8px;border:0;border-radius:7px;background:transparent;color:var(--text);font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;transition:background 100ms ease,color 100ms ease}
    .folder-menu-item:hover:not(:disabled),.folder-menu-item:focus-visible:not(:disabled){background:var(--ap-blue);color:#ffffff;outline:none}
    .folder-menu-item:hover:not(:disabled) .folder-menu-kbd,.folder-menu-item:focus-visible:not(:disabled) .folder-menu-kbd{color:rgba(255,255,255,0.82)}
    .folder-menu-item.danger{color:var(--ap-red)}
    .folder-menu-item.danger:hover:not(:disabled),.folder-menu-item.danger:focus-visible:not(:disabled){background:var(--ap-red);color:#ffffff}
    .folder-menu-kbd{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-size:10px;color:var(--ap-label-3)}
    /* 思源风格 Emoji 与纯色标签选择器（纯实底高亮面板） */
    .icon-picker-pop{position:fixed;z-index:40;width:248px;padding:8px;border-radius:13px;background:var(--ap-glass);border:1px solid var(--ap-glass-bd);box-shadow:var(--ap-pop-shadow),var(--ap-glass-spec);display:flex;flex-direction:column;gap:7px;animation:apPopIn 140ms var(--ap-spring);pointer-events:auto}
    .ip-head{display:flex;align-items:center;justify-content:space-between;gap:6px}
    .ip-tabs{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:var(--ap-seg-track)}
    .ip-tab{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--ap-label-2);font-size:11px;font-weight:560;transition:background 120ms ease,color 120ms ease,box-shadow 120ms ease}
    .ip-tab:hover{color:var(--text)}
    .ip-tab[aria-selected=true]{background:var(--ap-seg-thumb);color:var(--text);font-weight:640;box-shadow:var(--ap-seg-shadow)}
    .ip-tools{display:inline-flex;align-items:center;gap:2px}
    .ip-tool-btn{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:0;border-radius:6px;background:transparent;color:var(--ap-label-2);transition:background 120ms ease,color 120ms ease}
    .ip-tool-btn:hover{background:var(--ap-hover);color:var(--text)}
    .ip-tool-btn[data-ip-action=clear]:hover{color:var(--ap-red);background:color-mix(in srgb,var(--ap-red) 12%,transparent)}
    .ip-search{width:100%;height:28px;padding:0 9px;border-radius:8px;border:1px solid transparent;background:var(--ap-search-bg);color:var(--text);font-size:11.5px}
    .ip-search:focus{background:var(--panel);border-color:color-mix(in srgb,var(--ap-blue) 50%,transparent);outline:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--ap-blue) 22%,transparent)}
    .ip-scroll{max-height:206px;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:7px;padding-right:2px}
    .ip-group{display:flex;flex-direction:column;gap:4px}
    .ip-group-title{font-size:10px;font-weight:600;color:var(--ap-label-2);padding:0 2px}
    .ip-grid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:2px}
    .ip-emoji-btn{height:27px;width:100%;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;font-size:15px;line-height:1;display:inline-flex;align-items:center;justify-content:center;transition:background 100ms ease,transform 110ms var(--ap-spring),border-color 100ms ease}
    .ip-emoji-btn:hover{background:var(--ap-hover);transform:scale(1.14)}
    .ip-emoji-btn[aria-pressed=true]{background:color-mix(in srgb,var(--ap-blue) 16%,transparent);border-color:color-mix(in srgb,var(--ap-blue) 48%,transparent)}
    .ip-empty{padding:16px 8px;text-align:center;font-size:11.5px;color:var(--ap-label-2)}
    .ip-color-panel{display:flex;flex-direction:column;gap:8px;padding:2px 2px 4px}
    .ip-color-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
    .ip-color-chip{display:flex;align-items:center;gap:5px;height:28px;padding:0 7px;border-radius:8px;border:1px solid var(--ap-tile-bd);background:var(--ap-tile-bg);color:var(--text);font-size:11px;font-weight:540;transition:background 120ms ease,border-color 120ms ease,transform 110ms var(--ap-spring)}
    .ip-color-chip:hover{background:var(--ap-hover);transform:translateY(-1px)}
    .ip-color-chip[aria-pressed=true]{border-color:var(--ap-blue);background:color-mix(in srgb,var(--ap-blue) 12%,transparent);font-weight:640}
    .ip-color-swatch{width:11px;height:11px;border-radius:50%;flex:none}
    .ip-color-reset{width:100%;height:26px;border-radius:7px;border:1px solid var(--ap-tile-bd);background:transparent;color:var(--ap-label-2);font-size:11px;font-weight:540}
    .ip-color-reset:hover{background:var(--ap-hover);color:var(--text)}
    .ip-hint{font-size:10px;line-height:1.4;color:var(--ap-label-3);margin:0;padding:0 2px}
    /* Spotlight 风格 Quick Move 快速归档浮窗 */
    .quick-move-pop{position:absolute;left:10px;right:10px;top:40px;z-index:38;padding:8px;border-radius:13px;background:var(--ap-glass);border:1px solid var(--ap-glass-bd);box-shadow:var(--ap-pop-shadow),var(--ap-glass-spec);display:flex;flex-direction:column;gap:5px;animation:apPopIn 140ms var(--ap-spring);pointer-events:auto}
    .qm-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 2px;font-size:11px;font-weight:600;color:var(--ap-label-2)}
    .qm-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .qm-input{width:100%;height:29px;padding:0 9px;border-radius:8px;border:1px solid transparent;background:var(--ap-search-bg);color:var(--text);font-size:12px}
    .qm-input:focus{background:var(--panel);border-color:color-mix(in srgb,var(--ap-blue) 50%,transparent);outline:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--ap-blue) 22%,transparent)}
    .qm-list{max-height:200px;overflow-y:auto;display:flex;flex-direction:column;gap:1px}
    .qm-item{width:100%;height:28px;padding:0 8px;border:0;border-radius:7px;background:transparent;color:var(--text);font-size:12px;display:flex;align-items:center;gap:7px;text-align:left;transition:background 100ms ease,color 100ms ease}
    .qm-item:hover,.qm-item[aria-selected=true]{background:var(--ap-blue);color:#ffffff}
    .qm-item:hover .qm-item-ico,.qm-item[aria-selected=true] .qm-item-ico,.qm-item:hover .qm-item-tag,.qm-item[aria-selected=true] .qm-item-tag{color:#ffffff!important}
    .qm-item-ico{display:inline-flex;align-items:center;flex:none}
    .qm-item-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .qm-item-tag{font-size:10px;color:var(--ap-label-3);flex:none}
    .qm-empty{padding:10px 8px;font-size:11.5px;color:var(--ap-label-2);text-align:center}
    @keyframes apPopIn{from{opacity:0;transform:scale(0.96) translateY(-4px)}to{opacity:1;transform:none}}
    @keyframes locate-pulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--ap-blue) 55%,transparent)}40%{box-shadow:0 0 0 4px color-mix(in srgb,var(--ap-blue) 32%,transparent)}100%{box-shadow:0 0 0 0 transparent}}`;
  const motionCss = `@keyframes arrive{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
    ${motion === 'off' ? '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}' : ''}
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}`;
  const parts = [baseCss];
  if (!hostId || hostId === QUICK_SWITCHER_HOST_ID) parts.push(statusCss, switcherCss);
  if (!hostId || hostId === EDGE_DOCK_HOST_ID) parts.push(hostId ? statusCss : '', folderSharedCss, edgeCss);
  if (!hostId || hostId === DROPZONE_HOST_ID) parts.push(dropzoneCss);
  if (!hostId || hostId === SIDEBAR_TREE_HOST_ID) parts.push(hostId ? statusCss : '', hostId ? folderSharedCss : '', treeCss);
  parts.push(motionCss);
  return parts.filter(Boolean).join('\n');
}

function hostRowInfo(row: HTMLElement): { conversationId: string; title: string } | null {
  // 对齐宿主右键菜单的链接、标题定位，同时支持没有链接的虚拟行。
  const link = row.querySelector<HTMLAnchorElement>('a[href*="/c/"]') || row.closest<HTMLAnchorElement>('a[href*="/c/"]');
  const match = (link?.getAttribute('href') ?? '').match(/\/c\/([a-zA-Z0-9_-]+)/);
  const conversationId = match?.[1] ?? row.getAttribute('data-cascade-id') ?? row.getAttribute('data-conversation-id');
  if (!conversationId) return null;
  const titleNode = row.querySelector<HTMLElement>('[data-testid="conversation-title"], span.truncate, p.truncate') || link;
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
  private readonly activeRows = new Set<HTMLElement>();
  private badgeStyle: HTMLStyleElement | null = null;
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
  private locatePulseRow: HTMLElement | null = null;
  private treeFilterOpenState: { closedFolders: Set<string>; projectOpen: Map<string, boolean>; ungroupedClosed: Set<string> } | null = null;
  private projectStatusFilters = new Map<string, Set<ProjectQuickStatusKey>>();
  private projectStatusOpenStates = new Map<string, { projectOpen: boolean | undefined; closedFolders: Set<string>; ungroupedClosed: boolean }>();
  private projectStatusMenuProjectKey: string | null = null;
  private projectStatusMenuAnchorRect: { left: number; right: number; top: number; bottom: number } | null = null;
  private lastProjectStatusMenuHtml = '';
  private lastSmartTilesHtml = '';
  private folderActionMenuState: { folderId: string; anchorRect: { left: number; right: number; top: number; bottom: number } | null } | null = null;
  private lastFolderActionMenuHtml = '';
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
    anchorRect: { left: number; right: number; top: number; bottom: number } | null;
  } | null = null;

  constructor(options: SidebarSwitcherOptions = {}) {
    this.options = options;
    // 用户偏好优先；存储不可用时仍保留本次会话的显式选择。
    let stored: string | null = null;
    try { stored = window.localStorage.getItem(SIDEBAR_VIEW_MODE_STORAGE_KEY); } catch { /* 宿主可能禁用存储。 */ }
    if (stored === 'native' || stored === 'tree') { this.sidebarViewMode = stored; this.viewModeExplicit = true; }
    else if (options.defaultSidebarViewMode) { this.sidebarViewMode = options.defaultSidebarViewMode; this.viewModeExplicit = true; }
    this.listen(document, 'keydown', (event) => this.onKey(event as KeyboardEvent), true);
    this.listen(document, 'pointerdown', (event) => this.onOutside(event), true);
    this.listen(document, 'click', (event) => this.onHostNativeCustomizeClick(event as MouseEvent), { capture: true, passive: true });
    this.listen(document, 'dragover', (event) => this.onDragOver(event as DragEvent));
    this.listen(document, 'dragleave', (event) => this.onDragLeave(event as DragEvent));
    this.listen(document, 'drop', (event) => this.onDrop(event as DragEvent));
    this.listen(document, 'dragend', () => this.finishDrag());
    this.listen(document, 'pointerup', () => this.releaseTreePointer(true), true);
    this.listen(document, 'pointercancel', () => this.releaseTreePointer(), true);
    this.listen(window, 'blur', () => { this.composing = false; this.releaseTreePointer(); this.finishDrag(); });
    // Leading+Trailing 50ms 节流：首次 resize 立即同步更新几何，连续拖拽窗口合并尾帧避免高频强回流。
    this.listen(window, 'resize', () => {
      if (this.resizeThrottleTimer === null) {
        this.closeProjectStatusMenu(false);
        this.closeFolderActionMenu(false);
        this.closeIconPicker(false);
        this.syncSidebarTreeGeometry();
        this.resizeThrottleTimer = setTimeout(() => {
          this.resizeThrottleTimer = null;
          if (!this.disposed && this.resizeThrottlePending) {
            this.resizeThrottlePending = false;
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
      if (!this.treeEnabled() || !this.hosts.has(SIDEBAR_TREE_HOST_ID)) return;
      const target = event.target;
      // 右侧对话滚动无需重新找锚点或测量；只有页面和包含侧栏的祖先会改变浮层位置。
      if (target === document || target === document.documentElement || target === document.body
        || (target instanceof Node && this.sidebarAnchor && target.contains(this.sidebarAnchor))) this.syncSidebarTreeGeometry();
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
    const layer = id === QUICK_SWITCHER_HOST_ID ? 2147483630 : id === DROPZONE_HOST_ID ? 2147483640 : id === SIDEBAR_TREE_HOST_ID ? SIDEBAR_TREE_BASE_Z_INDEX : 2147483605;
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
      if (scrollBox) this.listen(scrollBox, 'scroll', () => {
        if (this.projectStatusMenuProjectKey) this.closeProjectStatusMenu(false);
        if (this.folderActionMenuState) this.closeFolderActionMenu(false);
        if (this.iconPickerState) this.closeIconPicker(false);
      }, { passive: true }, id);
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
      this.quickMoveState = null; this.iconPickerState = null;
    }
    for (const cleanup of this.hostCleanups.get(id) ?? []) cleanup();
    this.hostCleanups.delete(id); this.hosts.get(id)?.remove(); this.hosts.delete(id);
  }

  private applyStyle(host: HTMLElement): void {
    const style = host.shadowRoot?.querySelector('style'); if (!style) return;
    style.textContent = sidebarCss(this.currentTheme(), this.options.motionLevel ?? 'full', host.id);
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
    const nextActiveId = (this.data.activeConversationId ?? '').trim();
    const activeChanged = Object.hasOwn(payload, 'activeConversationId') && nextActiveId !== prevActiveId;
    if (Array.isArray(payload.sessions)) this.dataLoaded = true;
    if (payload.projectLabels || payload.projectAliases || payload.sessions) {
      const canonical = this.canonicalProject();
      // 官方项目标识补齐时迁移旧名称；筛选前的偏好也必须迁移，避免清空筛选后丢失折叠态。
      const migrateOpen = (state: Map<string, boolean>) => new Map([...state].map(([key, open]) => [canonical(key), state.get(canonical(key)) ?? open]));
      this.projectOpen = migrateOpen(this.projectOpen);
      this.ungroupedClosed = new Set([...this.ungroupedClosed].map(canonical));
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
      if (this.treeFilterOpenState) {
        this.treeFilterOpenState.projectOpen = migrateOpen(this.treeFilterOpenState.projectOpen);
        this.treeFilterOpenState.ungroupedClosed = new Set([...this.treeFilterOpenState.ungroupedClosed].map(canonical));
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
    for (const folder of this.data.taxonomy?.folders ?? []) {
      if (!this.knownFolders.has(folder.id)) {
        this.knownFolders.add(folder.id);
        if (folder.collapsed) (this.treeFilterOpenState?.closedFolders ?? this.closedFolders).add(folder.id);
      }
    }
    this.syncSidebarBadges();
    if (!this.composing) this.renderSwitcher();
    this.ensureEdge(); this.renderEdge(); this.syncSidebarTreeGeometry(); this.renderSidebarTree();
  }

  updateOptions(opts: Partial<SidebarSwitcherOptions>): void {
    if (this.disposed) return;
    this.options = { ...this.options, ...opts };
    if (this.options.quickSwitcherEnabled === false) this.closeSwitcher();
    if (!this.options.edgeDockEnabled) { this.edgeOpen = false; this.removeHost(EDGE_DOCK_HOST_ID); }
    if (this.options.dragDropEnabled === false) this.finishDrag(true);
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
    forkMeta?: { childCount?: number; collapsed?: boolean; parentTitle?: string; nested?: boolean }
  ): string {
    const visual = resolveSessionStatusVisual(session.state, this.currentTheme());
    const tip = escapeHtml(this.statusTooltip(visual, session));
    const time = formatSessionTimeDisplay(session.updatedAtMs);
    // 颜色放入主题样式表，热更新时保留正在聚焦或拖动的行节点。
    const status = `data-state="${visual.state}" data-status-kind="${visual.kind}"`;
    const dot = `<span class="dot status-dot" data-hollow="${visual.hollow}" data-pulse="${visual.pulse}" title="${tip}"></span>`;
    const pill = `<span class="status-pill" title="${tip}">${escapeHtml(visual.shortLabel)}</span>`;
    const timestamp = `<time class="session-time" data-time-bucket="${time.bucket}" title="${escapeHtml(time.groupLabel)}">${escapeHtml(time.text)}</time>`;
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
    if (compact) return `<button class="session-row tree-session" ${status}${forkAttrs} data-session="${escapeHtml(session.conversationId)}" data-folder="${escapeHtml(session.folderId ?? '')}" data-project="${escapeHtml(session.projectKey)}" data-drop-kind="reorder" draggable="${draggable}" aria-pressed="${selected}" aria-selected="${selected}" data-current="${session.conversationId === this.data.activeConversationId}" ${session.conversationId === this.data.activeConversationId ? 'aria-current="true"' : ''}><span class="row-title">${dot}${forkGlyph}<span class="title">${escapeHtml(session.title)}</span>${forkToggle}${wtChip}${pill}<span class="session-mark">${session.pinned ? '⌃' : ''}${session.starred ? '☆' : ''}</span>${this.tagHtml(session.tags.slice(0, 2), draggable)}${timestamp}${quickMoveBtn}</span></button>`;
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

  setSidebarViewMode(mode: SidebarViewMode): void {
    if (this.disposed || (mode !== 'native' && mode !== 'tree')) return;
    const prevMode = this.sidebarViewMode;
    this.sidebarViewMode = mode; this.viewModeExplicit = true;
    this.closeProjectStatusMenu(false);
    this.closeFolderActionMenu(false);
    this.closeQuickMove(false);
    this.closeIconPicker(false);
    try { window.localStorage.setItem(SIDEBAR_VIEW_MODE_STORAGE_KEY, mode); } catch { /* 存储失败不影响当前视图。 */ }
    this.finishDrag(true); this.syncSidebarTreeGeometry(); this.renderSidebarTree();
    if (prevMode !== 'tree' && mode === 'tree' && this.options.onRequestRefresh) this.run(() => this.options.onRequestRefresh!());
  }

  private treeEnabled(): boolean { return this.options.taxonomyEnabled !== false && this.options.sidebarTreeEnabled !== false; }

  private ensureSidebarTree(): HTMLElement | undefined {
    if (this.disposed || !this.treeEnabled()) {
      if (this.options.sidebarBadgesEnabled === false) {
        this.resizeObserver?.disconnect(); this.resizeObserver = null; this.sidebarAnchor = null;
      }
      if (this.hosts.has(SIDEBAR_TREE_HOST_ID)) { this.finishDrag(true); this.composing = false; this.removeHost(SIDEBAR_TREE_HOST_ID); }
      return undefined;
    }
    if (!this.viewModeExplicit && !this.treeAutoGuided && this.taxonomy()?.folders.length) { this.sidebarViewMode = 'tree'; this.treeAutoGuided = true; }
    // 顶栏双模式保持透明避让，透出宿主原生标题与右侧操作按钮；下方采用 30px 单行全合一工具条（总高 60px）与按需搜索抽屉，底部零悬浮栏让树体一拉到底。
    const statusChips = [
      ['running', cdpT('运行中', 'Running')],
      ['waiting', cdpT('待输入', 'Input')],
      ['unread_done', cdpT('未读', 'Unread')],
      ['idle', cdpT('已读', 'Read')]
    ];
    const timeChips = [
      ['recent', cdpT('近期', 'Recent')],
      ['today', cdpT('今天', 'Today')],
      ['week', cdpT('本周', 'This Week')],
      ['older', cdpT('较久远', 'Earlier')]
    ];
    return this.mount(SIDEBAR_TREE_HOST_ID, 'display:none;pointer-events:none;', `<section class="sidebar-tree" aria-label="${escapeHtml(cdpT('对话分区', 'Chat folders'))}"><div class="tree-toolbar"><div class="tree-mode-group"><div role="tablist" aria-label="${escapeHtml(cdpT('对话列表视图', 'Chat list view'))}"><button role="tab" data-view-mode="native" title="${escapeHtml(cdpT('切换为原生对话列表', 'Switch to native chat list'))}">${spaceIcon('list', 11, 'view-tab-ico')}<span>${escapeHtml(cdpT('列表', 'List'))}</span></button><button role="tab" data-view-mode="tree" title="${escapeHtml(cdpT('切换为多级分区树视图', 'Switch to folder tree view'))}">${spaceIcon('folderTree', 11, 'view-tab-ico')}<span>${escapeHtml(cdpT('分区', 'Folders'))}</span></button></div><button class="tree-locate-btn" data-tree-action="locate-current" aria-label="${escapeHtml(cdpT('定位到当前会话', 'Locate current chat'))}" title="${escapeHtml(cdpT('定位到当前会话', 'Locate current chat'))}">${spaceIcon('locate', 13)}</button></div></div><div class="tree-panel"><div class="tree-slim-bar" role="toolbar" aria-label="${escapeHtml(cdpT('状态筛选与树操作', 'Status filters & tree controls'))}"><div class="tree-smart-tiles" role="group" aria-label="${escapeHtml(cdpT('会话状态统计与快筛', 'Session status overview & quick filter'))}"></div><div class="slim-tools"><button type="button" data-tree-action="expand-all" aria-label="${escapeHtml(cdpT('全部展开', 'Expand all'))}" title="${escapeHtml(cdpT('展开所有项目与分区', 'Expand all projects & folders'))}">${spaceIcon('expandAll', 13)}</button><button type="button" data-tree-action="collapse-all" aria-label="${escapeHtml(cdpT('全部折叠', 'Collapse all'))}" title="${escapeHtml(cdpT('折叠所有项目与分区', 'Collapse all projects & folders'))}">${spaceIcon('collapseAll', 13)}</button><button type="button" data-tree-action="toggle-fifo" aria-pressed="false" aria-label="${escapeHtml(cdpT('固定排序防跳动', 'Stable FIFO order'))}" title="${escapeHtml(cdpT('锁定会话顺序，防止并发对话高频回复时列表跳动', 'Lock session order (FIFO) to prevent list jumping during concurrent replies'))}">${spaceIcon('fifoPin', 13)}</button><button type="button" data-tree-action="toggle-filter" aria-label="${escapeHtml(cdpT('搜索与筛选', 'Search & filter'))}" title="${escapeHtml(cdpT('搜索与筛选 (/)', 'Search & filter (/)'))}" aria-expanded="false" aria-controls="tree-filter">${spaceIcon('search', 13)}</button></div></div><div class="tree-unread-bar" hidden><span class="tree-unread-text"></span><button type="button" class="tree-clear-unread-btn" data-tree-action="clear-unread" aria-label="${escapeHtml(cdpT('全部标为已读', 'Mark all as read'))}" title="${escapeHtml(cdpT('一键标记所有未读完成对话为已读', 'Mark all unread completed chats as read'))}" hidden><span>${escapeHtml(cdpT('全标已读', 'Read all'))}</span></button></div><div id="tree-filter" class="tree-filter" hidden>${spaceIcon('search', 13)}<input data-tree-search aria-label="${escapeHtml(cdpT('过滤项目、分区和会话', 'Filter projects, folders, and chats'))}" placeholder="${escapeHtml(cdpT('搜索分区与对话', 'Search folders & chats'))}"><button type="button" data-tree-action="clear-filter" aria-label="${escapeHtml(cdpT('清空过滤', 'Clear filter'))}" title="${escapeHtml(cdpT('清空过滤', 'Clear filter'))}" hidden>${spaceIcon('close', 12)}</button></div><div id="tree-quick-filters" class="tree-quick-filters" hidden><div aria-label="${escapeHtml(cdpT('状态快筛', 'Status filter'))}">${statusChips.map(([value, label]) => `<button type="button" data-tree-status-filter="${value}" aria-pressed="false">${escapeHtml(label)}</button>`).join('')}</div><div aria-label="${escapeHtml(cdpT('时间快筛', 'Time filter'))}">${timeChips.map(([value, label]) => `<button type="button" data-tree-time-filter="${value}" aria-pressed="false">${escapeHtml(label)}</button>`).join('')}</div></div><div class="tree-scroll" tabindex="-1"></div><div class="tree-selection" hidden></div><div class="status" role="status"></div></div></section>`);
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
    this.sidebarWidthTier = tier;
    const treeSection = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('.sidebar-tree');
    if (treeSection && treeSection.dataset.widthTier !== tier) treeSection.dataset.widthTier = tier;
    for (const entry of this.badges.values()) {
      if (entry.badge.dataset.widthTier !== tier) entry.badge.dataset.widthTier = tier;
    }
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
    if (!container || !rect || rect.width < 120 || rect.height < 80 || anchorHidden || outOfViewport) { host.style.display = 'none'; return; }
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
        ? `${checkBadge}<span class="psf-label">${escapeHtml(this.projectStatusFilterLabel(singleOther))}</span>${activeOtherCount > 0 ? `<span class="psf-num">${activeOtherCount}</span>` : ''}${spaceIcon('arrowDown', 10, 'psf-caret')}`
        : `${checkBadge}<span class="psf-label">+${selectedOthers.length}</span>${spaceIcon('arrowDown', 10, 'psf-caret')}`
      : alertKind
        ? `<span class="psf-dot" data-state="${alertKind === 'error' ? 'error' : 'waiting_input'}"></span><span class="psf-num">${otherUrgentCount}</span>${spaceIcon('arrowDown', 10, 'psf-caret')}`
        : spaceIcon('arrowDown', 10, 'psf-caret');
    const selectedOtherNames = selectedOthers.map((item) => this.projectStatusFilterLabel(item)).join('、');
    const moreTip = isOtherActive
      ? cdpT(`已多选其他状态：${selectedOtherNames} · 点击继续勾选或取消`, `Selected other states: ${selectedOtherNames} · Click to adjust`)
      : otherUrgentCount > 0
        ? cdpT(`更多状态多选（待处理 ${counts.waiting} · 异常/停滞 ${counts.issue} · 已读 ${counts.idle}）`, `More states (multi-select · Waiting ${counts.waiting} · Issue ${counts.issue} · Read ${counts.idle})`)
        : cdpT(`更多状态多选（需关注 ${counts.attention} · 已读 ${counts.idle}）`, `More status filters (multi-select · Attention ${counts.attention} · Read ${counts.idle})`);
    const showQuickClear = selected.size >= 2 || isOtherActive;
    const clearTip = escapeHtml(cdpT(`清空已选状态（${this.projectStatusFiltersSummary(selected)}）`, `Clear selected filters (${this.projectStatusFiltersSummary(selected)})`));
    return `<span class="project-status-filters" role="group" data-has-active="${selected.size > 0}" data-selected-count="${selected.size}" aria-label="${escapeHtml(cdpT(`${group.label} 多选状态快筛`, `${group.label} multi-select status filters`))}">`
      + `<button type="button" class="psf-chip" data-project-status-btn="unread_done" data-project="${key}" data-state="unread_done" data-has-count="${counts.unread_done > 0}" aria-pressed="${unreadActive}" aria-label="${escapeHtml(unreadTip)}" title="${escapeHtml(unreadTip)}">${unreadActive ? checkBadge : '<span class="psf-dot" data-state="unread_done"></span>'}<span class="psf-label">${escapeHtml(unreadLabel)}</span>${counts.unread_done > 0 ? `<span class="psf-num">${counts.unread_done}</span>` : ''}</button>`
      + `<button type="button" class="psf-chip" data-project-status-btn="running" data-project="${key}" data-state="running" data-has-count="${counts.running > 0}" aria-pressed="${runningActive}" aria-label="${escapeHtml(runningTip)}" title="${escapeHtml(runningTip)}">${runningActive ? checkBadge : `<span class="psf-dot" data-state="running" data-pulse="${counts.running > 0}"></span>`}<span class="psf-label">${escapeHtml(runningLabel)}</span>${counts.running > 0 ? `<span class="psf-num">${counts.running}</span>` : ''}</button>`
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
      return `<button type="button" class="psf-menu-item" role="menuitemcheckbox" aria-checked="${checked}" data-project-status-toggle="${value}" data-project="${key}" data-state="${stateAttr}" data-empty="${count === 0}"><span class="psf-menu-box" aria-hidden="true">${checked ? checkSvg : ''}</span>${dotHtml}<span class="psf-menu-label">${escapeHtml(label)}</span><span class="psf-menu-count">${count}</span></button>`;
    };
    const headerRight = selected.size > 0
      ? `<button type="button" class="psf-menu-clear-link" data-project-status-clear="${key}">${escapeHtml(cdpT('清空筛选', 'Clear all'))}</button>`
      : `<span>${escapeHtml(cdpT(`全部 ${counts.total}`, `All ${counts.total}`))}</span>`;
    const menuHtml = `<div class="psf-menu-header" role="presentation"><span>${escapeHtml(cdpT('多选状态（可叠加）', 'Multi-select states'))}</span>${headerRight}</div>`
      + `<button type="button" class="psf-menu-item" role="menuitemcheckbox" aria-checked="${attentionActive}" data-project-status-preset="attention" data-project="${key}" data-empty="${counts.attention === 0}"><span class="psf-menu-box" aria-hidden="true">${attentionActive ? checkSvg : ''}</span><span class="psf-dot psf-dot-attention"></span><span class="psf-menu-label">${escapeHtml(cdpT('仅看需关注（非已读）', 'Needs Attention (All Active)'))}</span><span class="psf-menu-count">${counts.attention}</span></button>`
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
      const top = openAbove ? Math.max(8, rect.top - menuH - 4) : Math.min(vh - menuH - 8, rect.bottom + 4);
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
    for (const button of root.querySelectorAll<HTMLElement>('[data-view-mode]')) {
      const active = button.dataset.viewMode === this.sidebarViewMode;
      button.setAttribute('aria-selected', String(active));
    }
    this.paintTreeSelection();
    const input = root.querySelector<HTMLInputElement>('[data-tree-search]')!;
    if (input.value !== this.treeQuery) input.value = this.treeQuery;
    this.paintTreeFilter();
    this.renderSmartTiles();
    // 分类回执不能销毁正在输入或等待提交的内联表单；提交完成再用最新快照刷新。
    if (root.querySelector('.tree-editor')) return;
    if (this.drag || this.treePointerActive || this.treePointerReleaseTimer !== null) { this.treeRenderPending = true; return; }
    this.treeRenderPending = false;
    this.syncTreeFilterOpenState();
    const body = root.querySelector<HTMLElement>('.tree-scroll')!;
    const scrollTop = body.scrollTop;
    const groups = buildSidebarProjectGroups(this.taxonomy()?.folders ?? [], this.data.sessions ?? [], {
      taxonomy: this.taxonomy(), activeProject: this.data.activeProject, projectLabels: this.projectLabels(), projectAliases: this.data.projectAliases, filterQuery: this.treeFilterQuery(),
    });
    const countsByProject = new Map<string, ProjectStatusCounts>();
    const nextHtml = groups.map((group) => {
      const key = escapeHtml(group.projectKey);
      const counts = countProjectSessionsByStatus(group.tree);
      countsByProject.set(group.projectKey, counts);
      const selected = this.projectStatusFilters.get(group.projectKey) ?? new Set<ProjectQuickStatusKey>();
      const hasActiveFilter = selected.size > 0;
      const filterAttr = PROJECT_STATUS_ORDER.filter((item) => selected.has(item)).join(',');
      const filteredTree = filterProjectTreeByStatus(group.tree, selected);
      const filteredGroup: SidebarProjectGroup = hasActiveFilter ? { ...group, tree: filteredTree, totalSessionCount: filteredTree.totalSessionCount } : group;
      const open = this.projectOpen.get(group.projectKey) ?? (!!this.treeFilterOpenState || hasActiveFilter || group.isActive);
      const newChatAria = escapeHtml(cdpT(`在 ${group.label} 新建会话`, `New chat in ${group.label}`));
      const newFolderAria = escapeHtml(cdpT(`在 ${group.label} 下新建分区`, `New folder in ${group.label}`));
      const statusFilters = this.projectStatusFiltersHtml(group, counts, selected);
      const filterSummary = hasActiveFilter ? this.projectStatusFiltersSummary(selected) : '';
      const bodyHtml = hasActiveFilter && filteredTree.totalSessionCount === 0
        ? `<div class="project-filter-empty"><span>${escapeHtml(cdpT(`暂无「${filterSummary}」会话`, `No "${filterSummary}" chats`))}</span><button type="button" data-project-status-clear="${key}">${escapeHtml(cdpT('显示全部', 'Show all'))}</button></div>`
        : this.sidebarFolderHtml(filteredGroup, hasActiveFilter);
      const countTip = hasActiveFilter
        ? ` title="${escapeHtml(cdpT(`已筛选（${filterSummary}）：${filteredTree.totalSessionCount} / 共 ${counts.total} 条`, `Filtered (${filterSummary}): ${filteredTree.totalSessionCount} / ${counts.total}`))}"`
        : '';
      const projStyle = this.resolveProjectStyle(group.projectKey);
      return `<details class="project-group" data-project-group="${key}" data-project-status-filter="${filterAttr}" data-rendered-open="${open}" ${open ? 'open' : ''}><summary tabindex="0" data-has-actions="true">${spaceIcon('chevron', 11, 'tree-chevron')}${this.projectIconHtml(group, projStyle)}<span class="project-name" title="${escapeHtml(group.label)}">${escapeHtml(group.label)}</span>${statusFilters}<span class="count"${countTip}>${filteredTree.totalSessionCount}</span><span class="tree-actions"><button data-tree-action="new-session" data-project="${key}" aria-label="${newChatAria}" title="${escapeHtml(cdpT('新建会话', 'New chat'))}" ${this.options.onNewSession ? '' : 'disabled'}>${spaceIcon('chatPlus', 13)}</button><button data-tree-action="create" data-new-parent="" data-project="${key}" aria-label="${newFolderAria}" title="${escapeHtml(cdpT('新建分区', 'New folder'))}" ${this.options.onCreateFolder ? '' : 'disabled'}>${spaceIcon('plus', 13)}</button></span></summary>${bodyHtml}</details>`;
    }).join('') || (this.dataLoaded || this.treeFilterQuery() ? `<p class="empty">${escapeHtml(cdpT('没有匹配的项目或会话', 'No matching projects or chats'))}</p>` : `<p class="empty">${escapeHtml(cdpT('正在加载分区…', 'Loading folders...'))}</p>`);
    if (nextHtml !== this.lastTreeHtml) {
      body.innerHTML = nextHtml;
      this.lastTreeHtml = nextHtml;
      body.scrollTop = scrollTop;
    }
    this.renderProjectStatusMenu(groups, countsByProject);
    this.renderFolderActionMenu();
    this.renderQuickMovePopover();
    this.renderIconPicker(false);
  }

  /** 渲染瘦身 2 号单行状态药丸槽：全部 N + 绿/橙/蓝彩点数字，并按需显隐未读清理提示条。 */
  private renderSmartTiles(): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const container = root?.querySelector<HTMLElement>('.tree-smart-tiles');
    if (!root || !container) return;
    const allSessions = this.sessions();
    let running = 0;
    let pending = 0;
    let unread = 0;
    for (const s of allSessions) {
      if (s.state === 'running') running += 1;
      else if (s.state === 'waiting_input' || s.state === 'waiting_approval' || s.state === 'error' || s.state === 'stalled') pending += 1;
      else if (s.state === 'unread_done') unread += 1;
    }
    const unreadBar = root.querySelector<HTMLElement>('.tree-unread-bar');
    const clearUnreadBtn = root.querySelector<HTMLElement>('[data-tree-action="clear-unread"]');
    if (unreadBar) {
      const showUnreadBar = unread > 0 && (this.treeStatusFilter === 'unread_done' || this.treeFilterOpen);
      unreadBar.hidden = !showUnreadBar;
      const textEl = unreadBar.querySelector<HTMLElement>('.tree-unread-text');
      if (textEl) textEl.textContent = cdpT(`当前有 ${unread} 条未读完成对话`, `${unread} unread completed chats`);
    }
    if (clearUnreadBtn) {
      clearUnreadBtn.hidden = unread === 0;
      clearUnreadBtn.title = cdpT(`一键标记 ${unread} 条未读完成对话为已读`, `Mark ${unread} unread completed chats as read`);
    }
    const active = this.treeStatusFilter;
    const tiles: Array<{ key: 'all' | 'running' | 'pending' | 'unread_done'; label: string; count: number; pressed: boolean; tip: string }> = [
      { key: 'all', label: cdpT('全部', 'All'), count: allSessions.length, pressed: !active, tip: cdpT(`全部对话（${allSessions.length}）· 点击重置状态筛选`, `All chats (${allSessions.length}) · Click to show all`) },
      { key: 'running', label: cdpT('运行中', 'Running'), count: running, pressed: active === 'running', tip: cdpT(`运行中（${running}）· 点击筛选正在生成的对话`, `Running (${running}) · Filter active chats`) },
      { key: 'pending', label: cdpT('待处理', 'Pending'), count: pending, pressed: active === 'pending', tip: cdpT(`待处理（${pending}）· 含待输入、待批准与异常对话`, `Pending (${pending}) · Waiting input, approval, or error`) },
      { key: 'unread_done', label: cdpT('未读', 'Unread'), count: unread, pressed: active === 'unread_done', tip: cdpT(`未读完成（${unread}）· 点击筛选刚完成未查看对话`, `Unread (${unread}) · Filter unread completed chats`) },
    ];
    const html = tiles.map((tile) => {
      const dot = tile.key === 'all' ? '' : '<span class="smart-tile-dot" aria-hidden="true"></span>';
      return `<button type="button" class="smart-tile" data-smart-tile="${tile.key}" aria-pressed="${tile.pressed}" aria-label="${escapeHtml(tile.tip)}" title="${escapeHtml(tile.tip)}">${dot}<span class="smart-tile-label">${escapeHtml(tile.label)}</span><span class="smart-tile-num">${tile.count}</span></button>`;
    }).join('');
    if (html !== this.lastSmartTilesHtml) {
      container.innerHTML = html;
      this.lastSmartTilesHtml = html;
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
    const colorDots = APPLE_FOLDER_COLORS.map((item) => {
      const active = currentColor === item.hex.toLowerCase();
      const label = escapeHtml(cdpT(`设为${item.zh}标签`, `Set ${item.en} tag`));
      return `<button type="button" class="tree-color-dot" data-folder-color-pick="${item.hex}" data-folder-id="${id}" aria-pressed="${active}" aria-label="${label}" title="${label}" style="background:${item.hex};color:${item.hex}"></button>`;
    }).join('');
    const resetDot = `<button type="button" class="tree-color-dot tree-color-dot-reset" data-folder-color-pick="" data-folder-id="${id}" aria-pressed="${!currentColor}" aria-label="${escapeHtml(cdpT('恢复默认颜色', 'Reset folder color'))}" title="${escapeHtml(cdpT('恢复默认颜色', 'Reset color'))}">×</button>`;
    const reorderItems = canReorder
      ? `<div class="folder-menu-sep" role="separator"></div>`
        + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="move-folder-up" data-folder-id="${id}" ${siblingIndex > 0 ? '' : 'disabled'}><span>${escapeHtml(cdpT('上移分区', 'Move Up'))}</span><span class="folder-menu-kbd">⌥↑</span></button>`
        + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="move-folder-down" data-folder-id="${id}" ${siblingIndex >= 0 && siblingIndex < siblingTotal - 1 ? '' : 'disabled'}><span>${escapeHtml(cdpT('下移分区', 'Move Down'))}</span><span class="folder-menu-kbd">⌥↓</span></button>`
      : '';
    const menuHtml = `<div class="folder-color-strip" role="group" aria-label="${escapeHtml(cdpT('选择分区标签色', 'Folder tag color'))}">${colorDots}${resetDot}</div>`
      + `<div class="folder-menu-sep" role="separator"></div>`
      + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="new-session" data-folder-id="${id}" data-project="${escapeHtml(folder.projectKey)}" data-folder-name="${escapeHtml(folder.name)}" ${this.options.onNewSession ? '' : 'disabled'}><span>${escapeHtml(cdpT('在此分区新建对话', 'New Chat Here'))}</span></button>`
      + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="create" data-folder-id="${id}" ${this.options.onCreateFolder ? '' : 'disabled'}><span>${escapeHtml(cdpT('新建子分区', 'New Subfolder'))}</span></button>`
      + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="pick-folder-icon" data-folder-id="${id}" ${this.options.onRenameFolder ? '' : 'disabled'}><span>${escapeHtml(cdpT('更改图标 / Emoji…', 'Change Icon / Emoji…'))}</span></button>`
      + `<button type="button" class="folder-menu-item" role="menuitem" data-tree-action="rename" data-folder-id="${id}" ${this.options.onRenameFolder ? '' : 'disabled'}><span>${escapeHtml(cdpT('重命名分区', 'Rename'))}</span><span class="folder-menu-kbd">F2</span></button>`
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
      const menuH = canReorder ? 236 : 178;
      const vw = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) && window.innerWidth > 0 ? window.innerWidth : 1200;
      const vh = typeof window !== 'undefined' && Number.isFinite(window.innerHeight) && window.innerHeight > 0 ? window.innerHeight : 800;
      const left = Math.max(8, Math.min(rect.right - menuW, vw - menuW - 8));
      const openAbove = rect.bottom + 4 + menuH > vh - 8 && rect.top - 4 - menuH >= 8;
      const top = openAbove ? Math.max(8, rect.top - menuH - 4) : Math.min(vh - menuH - 8, rect.bottom + 4);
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
    // 若原先设置了自定义 Emoji，选纯色标签时同步清除 Emoji，让新颜色立体文件夹立刻可见。
    this.applyFolderStyle(folderId, { color, ...(folder?.icon ? { icon: '' } : {}) });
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
    this.closeProjectStatusMenu(false);
    this.closeFolderActionMenu(false);
    this.closeQuickMove(false);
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
      anchorRect,
    };
    this.renderIconPicker(true);
  }

  private closeIconPicker(restoreFocus = false): void {
    if (!this.iconPickerState) return;
    const prev = this.iconPickerState;
    this.iconPickerState = null;
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    root?.querySelector('.icon-picker-pop')?.remove();
    if (restoreFocus && root) {
      const selector = prev.kind === 'folder' && prev.folderId
        ? [...root.querySelectorAll<HTMLElement>('[data-icon-picker-kind="folder"]')].find((el) => el.dataset.folderId === prev.folderId)
        : [...root.querySelectorAll<HTMLElement>('[data-icon-picker-kind="project"]')].find((el) => el.dataset.project === prev.projectKey);
      selector?.closest<HTMLElement>('summary')?.focus();
    }
  }

  private iconPickerEmojiScrollHtml(query: string, currentIcon: string): string {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const groupsHtml = CURATED_EMOJI_GROUPS.map((group) => {
      const matched = terms.length
        ? group.items.filter((item) => {
            const hay = `${item.emoji} ${item.keywords} ${group.zh} ${group.en}`.toLowerCase();
            return terms.every((t) => hay.includes(t));
          })
        : group.items;
      if (!matched.length) return '';
      const label = isCdpEnglish() ? group.en : group.zh;
      return `<div class="ip-group"><div class="ip-group-title">${escapeHtml(label)}</div><div class="ip-grid">${matched.map((item) => `<button type="button" class="ip-emoji-btn" data-ip-emoji="${escapeHtml(item.emoji)}" aria-pressed="${currentIcon === item.emoji}" aria-label="${escapeHtml(item.emoji)}" title="${escapeHtml(item.keywords)}">${escapeHtml(item.emoji)}</button>`).join('')}</div></div>`;
    }).filter(Boolean).join('');
    return groupsHtml || `<div class="ip-empty">${escapeHtml(cdpT('没有匹配的表情，试试「开发 / 线上 / bug / 账单」', 'No matching emoji. Try "code", "bug", or "work".'))}</div>`;
  }

  private renderIconPicker(focusSearch = false): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    const section = root?.querySelector<HTMLElement>('.sidebar-tree');
    if (!root || !section) return;
    const state = this.iconPickerState;
    if (!state || this.sidebarViewMode !== 'tree') {
      root.querySelector('.icon-picker-pop')?.remove();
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
      pop.dataset.ipActiveTab = state.tab;
      const bodyHtml = state.tab === 'emoji'
        ? `<input class="ip-search" data-icon-picker-search value="${escapeHtml(state.query)}" placeholder="${escapeHtml(cdpT('搜索表情，如 研发 / 线上 / bug…', 'Search emoji (code, bug, work)...'))}" aria-label="${escapeHtml(cdpT('搜索表情图标', 'Search emoji icons'))}"><div class="ip-scroll">${this.iconPickerEmojiScrollHtml(state.query, state.currentIcon)}</div>`
        : `<div class="ip-color-panel"><div class="ip-color-grid">${APPLE_FOLDER_COLORS.map((c) => {
            const active = !state.currentIcon && state.currentColor.toLowerCase() === c.hex.toLowerCase();
            const cname = isCdpEnglish() ? c.en : c.zh;
            return `<button type="button" class="ip-color-chip" data-ip-color="${c.hex}" aria-pressed="${active}"><span class="ip-color-swatch" style="background:${c.hex}"></span><span>${escapeHtml(cname)}</span></button>`;
          }).join('')}</div><button type="button" class="ip-color-reset" data-ip-action="clear">${escapeHtml(cdpT('恢复默认图标与颜色', 'Reset to default icon & color'))}</button><p class="ip-hint">${escapeHtml(cdpT('选择纯色图标会自动替换当前 Emoji，随时可切回表情页重选。', 'Picking a color switches back to the tinted vector icon.'))}</p></div>`;
      pop.innerHTML = `<div class="ip-head"><div class="ip-tabs" role="tablist"><button type="button" class="ip-tab" role="tab" data-ip-tab="emoji" aria-selected="${state.tab === 'emoji'}">${spaceIcon('smile', 12)}<span>${escapeHtml(cdpT('表情', 'Emoji'))}</span></button><button type="button" class="ip-tab" role="tab" data-ip-tab="color" aria-selected="${state.tab === 'color'}">${spaceIcon('palette', 12)}<span>${escapeHtml(cdpT('颜色', 'Color'))}</span></button></div><div class="ip-tools"><button type="button" class="ip-tool-btn" data-ip-action="random" aria-label="${escapeHtml(cdpT('随机表情', 'Random emoji'))}" title="${escapeHtml(cdpT('随机挑一个表情', 'Random emoji'))}">${spaceIcon('shuffle', 12)}</button><button type="button" class="ip-tool-btn" data-ip-action="clear" aria-label="${escapeHtml(cdpT('恢复默认图标', 'Reset to default'))}" title="${escapeHtml(cdpT('清除自定义并恢复默认图标', 'Clear custom icon & color'))}">${spaceIcon('trash', 12)}</button></div></div>${bodyHtml}`;
    } else if (state.tab === 'emoji') {
      const scroll = pop.querySelector<HTMLElement>('.ip-scroll');
      if (scroll) scroll.innerHTML = this.iconPickerEmojiScrollHtml(state.query, state.currentIcon);
    }
    const rect = state.anchorRect;
    if (rect) {
      const popW = 248;
      const popH = state.tab === 'emoji' ? 292 : 178;
      const vw = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) && window.innerWidth > 0 ? window.innerWidth : 1200;
      const vh = typeof window !== 'undefined' && Number.isFinite(window.innerHeight) && window.innerHeight > 0 ? window.innerHeight : 800;
      const left = Math.max(8, Math.min(rect.left, vw - popW - 8));
      const openAbove = rect.bottom + 6 + popH > vh - 8 && rect.top - 6 - popH >= 8;
      const top = openAbove ? Math.max(8, rect.top - popH - 6) : Math.min(vh - popH - 8, rect.bottom + 6);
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
    const byParent = new Map<string, ProjectFolderNode[]>();
    for (const f of folders) {
      const parent = f.parentId && folders.some((item) => item.id === f.parentId) ? f.parentId : '';
      const list = byParent.get(parent);
      if (list) list.push(f);
      else byParent.set(parent, [f]);
    }
    const all: Array<{ id: string | null; label: string; color: string; projectKey: string; isCurrent: boolean }> = [];
    const walk = (parentId: string, prefix: string) => {
      const children = (byParent.get(parentId) ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      for (const child of children) {
        const label = prefix ? `${prefix} / ${child.name}` : child.name;
        const color = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(child.color ?? '') ? child.color! : 'var(--ap-blue)';
        all.push({ id: child.id, label, color, projectKey: child.projectKey, isCurrent: state.currentFolderId === child.id });
        walk(child.id, label);
      }
    };
    walk('', '');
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

  private syncTreeFilterOpenState(): void {
    if (this.treeFilterQuery().trim() && !this.treeFilterOpenState) {
      // 筛选默认展开，手动操作只在本轮筛选中生效；退出后恢复原始偏好。
      this.treeFilterOpenState = { closedFolders: this.closedFolders, projectOpen: this.projectOpen, ungroupedClosed: this.ungroupedClosed };
      this.closedFolders = new Set(); this.projectOpen = new Map(); this.ungroupedClosed = new Set();
    } else if (!this.treeFilterQuery().trim() && this.treeFilterOpenState) {
      this.closedFolders = this.treeFilterOpenState.closedFolders;
      this.projectOpen = this.treeFilterOpenState.projectOpen;
      this.ungroupedClosed = this.treeFilterOpenState.ungroupedClosed;
      this.treeFilterOpenState = null;
      // 退出全局筛选后，仍激活项目行状态快筛的项目继续保持展开，并先补存原折叠态以防后续清除时丢失。
      if (this.projectStatusFilters.size) {
        const canonical = this.canonicalProject();
        for (const projectKey of this.projectStatusFilters.keys()) {
          this.captureProjectOpenState(projectKey);
          this.expandProjectForStatusFilter(projectKey, canonical);
        }
      }
    }
  }

  private sidebarFolderHtml(group: SidebarProjectGroup, hideEmptyUngrouped = false): string {
    const output: string[] = [];
    const canReorder = Boolean(this.options.onReorderFolders || this.options.onDropAction);
    const draggableFolder = this.options.dragDropEnabled !== false && canReorder;
    const stack: Array<ProjectFolderTreeNode | string> = [...group.tree.roots].reverse();
    while (stack.length) {
      const entry = stack.pop()!;
      if (typeof entry === 'string') { output.push(entry); continue; }
      const id = escapeHtml(entry.id);
      const parentAttr = escapeHtml(entry.parentId ?? '');
      const color = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(entry.color ?? '') ? entry.color : 'var(--accent)';
      const customIcon = entry.icon?.trim() ?? '';
      const open = !this.closedFolders.has(entry.id);
      const menuOpen = this.folderActionMenuState?.folderId === entry.id;
      const iconTip = escapeHtml(cdpT(`点击更改「${entry.name}」图标或颜色`, `Click to change icon or color for ${entry.name}`));
      const triggerAttrs = `data-icon-picker-kind="folder" data-folder-id="${id}" data-project="${escapeHtml(group.projectKey)}" aria-label="${iconTip}" title="${iconTip}"`;
      const newChatBtn = `<button type="button" data-tree-action="new-session" data-folder-id="${id}" data-project="${escapeHtml(group.projectKey)}" data-folder-name="${escapeHtml(entry.name)}" aria-label="${escapeHtml(cdpT(`在此分区新建会话 ${entry.name}`, `New chat in ${entry.name}`))}" title="${escapeHtml(cdpT('在此分区新建对话', 'New chat here'))}" ${this.options.onNewSession ? '' : 'disabled'}>${spaceIcon('chatPlus', 13)}</button>`;
      const moreBtn = `<button type="button" data-tree-action="folder-menu" data-folder-id="${id}" aria-haspopup="menu" aria-expanded="${menuOpen}" aria-label="${escapeHtml(cdpT(`更多分区操作与标签色 ${entry.name}`, `Folder actions & tag color for ${entry.name}`))}" title="${escapeHtml(cdpT('更多操作与标签色', 'More actions & color'))}">${spaceIcon('ellipsisCircle', 14)}</button>`;
      output.push(`<details class="folder" data-folder-node="${id}" data-parent-id="${parentAttr}" data-rendered-open="${open}" ${open ? 'open' : ''}><summary tabindex="0" data-has-actions="true" data-drop-kind="folder" data-folder="${id}" data-parent-id="${parentAttr}" data-project="${escapeHtml(group.projectKey)}" draggable="${draggableFolder}">${folderIcons(color, false, customIcon, triggerAttrs)}<span class="folder-name" title="${escapeHtml(entry.name)}">${escapeHtml(entry.name)}</span><span class="count">${entry.totalSessionCount}</span><span class="tree-actions">${newChatBtn}${moreBtn}</span></summary>`);
      output.push(this.treeSessionsHtml(entry.sessions, `folder:${entry.id}`));
      stack.push('</details>', ...[...entry.children].reverse());
    }
    const key = escapeHtml(group.projectKey);
    if (!hideEmptyUngrouped || group.tree.ungrouped.length > 0 || group.tree.roots.length === 0) {
      const open = !this.ungroupedClosed.has(group.projectKey);
      const ungroupedNewAria = escapeHtml(cdpT(`在 ${group.label} 未分组新建会话`, `New ungrouped chat in ${group.label}`));
      output.push(`<details class="ungrouped" data-ungrouped="${key}" data-rendered-open="${open}" ${open ? 'open' : ''}><summary tabindex="0" data-has-actions="true" data-drop-kind="folder" data-folder="" data-project="${key}">${folderIcons(undefined, true)}<span class="folder-name">${escapeHtml(cdpT('未分组', 'Ungrouped'))}</span><span class="count">${group.tree.ungrouped.length}</span><span class="tree-actions"><button type="button" data-tree-action="new-session" data-project="${key}" aria-label="${ungroupedNewAria}" title="${escapeHtml(cdpT('新建会话', 'New chat'))}" ${this.options.onNewSession ? '' : 'disabled'}>${spaceIcon('chatPlus', 13)}</button></span></summary>${this.treeSessionsHtml(group.tree.ungrouped, `ungrouped:${group.projectKey}`)}</details>`);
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
    const byParent = new Map<string, ProjectFolderNode[]>();
    for (const folder of folders) {
      const parent = folder.parentId && folders.some((f) => f.id === folder.parentId) ? folder.parentId : '';
      const list = byParent.get(parent);
      if (list) list.push(folder);
      else byParent.set(parent, [folder]);
    }
    const options: Array<{ id: string; label: string }> = [];
    const walk = (parentId: string, prefix: string) => {
      const children = (byParent.get(parentId) ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder || a.createdAtMs - b.createdAtMs);
      for (const child of children) {
        const label = prefix ? `${prefix} / ${child.name}` : child.name;
        options.push({ id: child.id, label });
        walk(child.id, label);
      }
    };
    walk('', '');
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
      }
    }
    for (const id of [SIDEBAR_TREE_HOST_ID, EDGE_DOCK_HOST_ID]) {
      for (const item of this.hosts.get(id)?.shadowRoot?.querySelectorAll<HTMLElement>('[data-session]') ?? []) {
        item.setAttribute('aria-selected', String(this.selected.has(item.dataset.session!)));
        item.setAttribute('aria-pressed', String(this.selected.has(item.dataset.session!)));
      }
    }
  }

  private getFolderVisibleLimit(scopeKey: string): number {
    const raw = this.folderVisibleLimits.get(scopeKey);
    return typeof raw === 'number' && Number.isFinite(raw) && raw >= DEFAULT_FOLDER_PAGE_SIZE
      ? Math.floor(raw)
      : DEFAULT_FOLDER_PAGE_SIZE;
  }

  private renderFolderPagerHtml(
    scopeKey: string,
    shownCount: number,
    totalCount: number,
    hiddenTopCount: number,
    totalTopCount: number,
    currentLimit: number
  ): string {
    if (totalTopCount <= DEFAULT_FOLDER_PAGE_SIZE) return '';
    const scopeAttr = escapeHtml(scopeKey);
    const hiddenSessionCount = Math.max(0, totalCount - shownCount);
    if (hiddenTopCount > 0) {
      const nextStep = Math.min(DEFAULT_FOLDER_PAGE_SIZE, hiddenTopCount);
      const moreLabel = cdpT(`展开其余 ${hiddenSessionCount} 条`, `Show ${hiddenSessionCount} more`);
      const moreTitle = cdpT(`再展开 ${nextStep} 条对话（共剩余 ${hiddenSessionCount} 条）`, `Load ${nextStep} more (${hiddenSessionCount} hidden)`);
      const showAllBtn = hiddenTopCount > DEFAULT_FOLDER_PAGE_SIZE
        ? `<button type="button" class="pager-sub-btn" data-tree-action="folder-show-all" data-page-scope="${scopeAttr}" data-page-total="${totalTopCount}" title="${escapeHtml(cdpT(`展开剩余全部 ${hiddenSessionCount} 条对话`, `Show all ${hiddenSessionCount} hidden chats`))}">${escapeHtml(cdpT('全部', 'All'))}</button>`
        : '';
      const collapseBtn = currentLimit > DEFAULT_FOLDER_PAGE_SIZE
        ? `<button type="button" class="pager-sub-btn" data-tree-action="folder-collapse-more" data-page-scope="${scopeAttr}" title="${escapeHtml(cdpT(`收起至前 ${DEFAULT_FOLDER_PAGE_SIZE} 条`, `Collapse to top ${DEFAULT_FOLDER_PAGE_SIZE}`))}">${escapeHtml(cdpT('收起', 'Less'))}</button>`
        : '';
      return `<div class="tree-folder-pager" data-folder-pager="${scopeAttr}" data-shown="${shownCount}" data-total="${totalCount}"><button type="button" class="pager-more-btn" data-tree-action="folder-show-more" data-page-scope="${scopeAttr}" data-page-total="${totalTopCount}" title="${escapeHtml(moreTitle)}">${spaceIcon('arrowDown', 11, 'pager-chev')}<span>${escapeHtml(moreLabel)}</span></button>${showAllBtn}${collapseBtn}<span class="pager-progress">${shownCount}/${totalCount}</span></div>`;
    }
    if (currentLimit > DEFAULT_FOLDER_PAGE_SIZE) {
      return `<div class="tree-folder-pager" data-folder-pager="${scopeAttr}" data-shown="${totalCount}" data-total="${totalCount}"><button type="button" class="pager-sub-btn" data-tree-action="folder-collapse-more" data-page-scope="${scopeAttr}" title="${escapeHtml(cdpT(`收起至默认前 ${DEFAULT_FOLDER_PAGE_SIZE} 条对话`, `Collapse to top ${DEFAULT_FOLDER_PAGE_SIZE} chats`))}">${escapeHtml(cdpT(`收起至前 ${DEFAULT_FOLDER_PAGE_SIZE} 条`, `Collapse to top ${DEFAULT_FOLDER_PAGE_SIZE}`))}</button><span class="pager-progress">${totalCount}/${totalCount}</span></div>`;
    }
    return '';
  }

  private treeSessionsHtml(sessions: RankedSwitcherSession[], scopeKey?: string): string {
    // FIFO 稳定排序防跳动：开启时按首次记录的槽位序号稳定展示，防止并发回复时列表上下跳动
    const orderedSessions = this.fifoStableOrder
      ? [...sessions].sort((a, b) => {
          const ra = this.fifoRankMap.get(a.conversationId);
          const rb = this.fifoRankMap.get(b.conversationId);
          if (ra !== undefined && rb !== undefined) return ra - rb;
          if (ra !== undefined) return -1;
          if (rb !== undefined) return 1;
          return 0;
        })
      : sessions;
    const titleById = new Map<string, string>();
    for (const s of this.data.sessions ?? []) titleById.set(s.conversationId, s.title);
    for (const s of orderedSessions) titleById.set(s.conversationId, s.title);

    const forkTreeEnabled = this.options.sidebarForkTreeEnabled !== false;
    if (!forkTreeEnabled) {
      const limit = scopeKey ? this.getFolderVisibleLimit(scopeKey) : orderedSessions.length;
      const visibleSessions = scopeKey ? orderedSessions.slice(0, limit) : orderedSessions;
      const hiddenCount = Math.max(0, orderedSessions.length - visibleSessions.length);
      const rowsHtml = visibleSessions.map((session) => {
        const parentTitle = session.forkedFromConversationId ? titleById.get(session.forkedFromConversationId) : undefined;
        return this.rowHtml(session, this.selected.has(session.conversationId), undefined, true, { parentTitle });
      }).join('');
      const pagerHtml = scopeKey
        ? this.renderFolderPagerHtml(scopeKey, visibleSessions.length, orderedSessions.length, hiddenCount, orderedSessions.length, limit)
        : '';
      return rowsHtml + pagerHtml;
    }

    // 在同一容器内按父子关系构建分支谱系树（带环防护）；父会话不在当前容器时子分支独立展示并保留 ⑂ / /btw 溯源标。
    const inContainer = new Set(orderedSessions.map((s) => s.conversationId));
    const childrenByParent = new Map<string, RankedSwitcherSession[]>();
    const nestedIds = new Set<string>();
    const createsCycle = (childId: string, parentId: string): boolean => {
      let cur: string | undefined = parentId;
      const seen = new Set<string>([childId]);
      let guard = 0;
      while (cur && guard < 12) {
        if (seen.has(cur)) return true;
        seen.add(cur);
        const found = orderedSessions.find((s) => s.conversationId === cur);
        cur = found?.forkedFromConversationId;
        guard += 1;
      }
      return false;
    };
    for (const session of orderedSessions) {
      const pid = session.forkedFromConversationId;
      if (pid && pid !== session.conversationId && inContainer.has(pid) && !createsCycle(session.conversationId, pid)) {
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

    const renderBranch = (session: RankedSwitcherSession, nested: boolean, depth: number): string => {
      const children = depth < 6 ? (childrenByParent.get(session.conversationId) ?? []) : [];
      const collapsed = children.length > 0 && this.collapsedForkParents.has(session.conversationId);
      const parentTitle = session.forkedFromConversationId ? titleById.get(session.forkedFromConversationId) : undefined;
      const row = this.rowHtml(session, this.selected.has(session.conversationId), undefined, true, {
        childCount: children.length,
        collapsed,
        parentTitle,
        nested
      });
      if (!children.length || collapsed) return row;
      const childrenHtml = children.map((child) => renderBranch(child, true, depth + 1)).join('');
      return `${row}<div class="tree-fork-children" data-fork-group-of="${escapeHtml(session.conversationId)}">${childrenHtml}</div>`;
    };

    let shownSessionCount = 0;
    const chunks: string[] = [];
    for (const session of visibleTop) {
      shownSessionCount += countBranchSize(session.conversationId, 0);
      chunks.push(renderBranch(session, false, 0));
    }
    const pagerHtml = scopeKey
      ? this.renderFolderPagerHtml(scopeKey, shownSessionCount, orderedSessions.length, hiddenTopCount, topLevelSessions.length, limit)
      : '';
    return chunks.join('') + pagerHtml;
  }

  private onTreeContextMenu(event: MouseEvent): void {
    if (event.shiftKey) return;
    const target = event.target as Element;
    if (target.closest('input,textarea')) return;
    if (target.closest('.project-status-menu,.folder-action-menu,.quick-move-pop,.icon-picker-pop')) { event.preventDefault(); event.stopPropagation(); return; }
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
      if (folderId) {
        event.preventDefault(); event.stopPropagation();
        const safeFolderColor = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(folderObj?.color ?? '') ? folderObj!.color! : '';
        this.run(() => this.options.onOpenFolderContextMenu?.({
          folderId,
          folderName,
          projectKey,
          ...(safeFolderColor ? { color: safeFolderColor } : {}),
          ...(folderObj?.icon ? { icon: folderObj.icon } : {}),
          ...(siblingInfo && siblingInfo.siblingIds.length > 1
            ? { parentId: siblingInfo.parentId, siblingIds: siblingInfo.siblingIds, ...(siblingInfo.projectKey !== projectKey ? { reorderProjectKey: siblingInfo.projectKey } : {}) }
            : {}),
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
    this.showNewFolder(parentId, SIDEBAR_TREE_HOST_ID, canonical(projectKey));
  }

  openRenameFolderEditor(folderId: string): void {
    if (this.disposed) return;
    const details = [...(this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelectorAll<HTMLElement>('[data-folder-node]') ?? [])]
      .find((node) => node.dataset.folderNode === folderId);
    if (details) this.showRenameFolder(details);
  }

  openDeleteFolderConfirm(folderId: string): void {
    if (this.disposed || !this.options.onDeleteFolder) return;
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
    this.projectOpen.set(key, open);
    if (open) this.ungroupedClosed.delete(key); else this.ungroupedClosed.add(key);
    for (const folder of this.taxonomy()?.folders ?? []) {
      if (canonical(folder.projectKey) !== key) continue;
      if (open) this.closedFolders.delete(folder.id); else this.closedFolders.add(folder.id);
    }
    this.renderSidebarTree();
  }

  /** 一键展开或折叠全部分区树节点（所有项目、全部多级分区及未分组区域） */
  setAllTreeNodesOpen(open: boolean): void {
    if (this.disposed) return;
    const canonical = this.canonicalProject();
    const projectKeys = new Set<string>();
    for (const session of this.sessions()) {
      const key = canonical(session.projectKey);
      if (key) projectKeys.add(key);
    }
    for (const folder of this.taxonomy()?.folders ?? []) {
      const key = canonical(folder.projectKey);
      if (key) projectKeys.add(key);
      if (open) this.closedFolders.delete(folder.id);
      else this.closedFolders.add(folder.id);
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
    this.lastTreeHtml = '';
    this.renderSidebarTree();
  }

  private onTreeAction(target: HTMLElement): void {
    const action = target.dataset.treeAction;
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
    if (action === 'quick-move') {
      const sessionId = target.dataset.sessionId;
      if (sessionId) this.openQuickMove([sessionId]);
      return;
    }
    if (target.closest('.folder-action-menu')) this.closeFolderActionMenu(false);
    if (action === 'expand-all') { this.setAllTreeNodesOpen(true); return; }
    if (action === 'collapse-all') { this.setAllTreeNodesOpen(false); return; }
    if (action === 'folder-show-more' || action === 'folder-show-all' || action === 'folder-collapse-more') {
      const scope = target.dataset.pageScope;
      if (!scope) return;
      if (action === 'folder-collapse-more') {
        this.folderVisibleLimits.delete(scope);
      } else if (action === 'folder-show-all') {
        const total = Number.parseInt(target.dataset.pageTotal || '0', 10);
        const cur = this.getFolderVisibleLimit(scope);
        this.folderVisibleLimits.set(scope, Math.max(cur + DEFAULT_FOLDER_PAGE_SIZE, Number.isFinite(total) ? total : cur + DEFAULT_FOLDER_PAGE_SIZE));
      } else {
        this.folderVisibleLimits.set(scope, this.getFolderVisibleLimit(scope) + DEFAULT_FOLDER_PAGE_SIZE);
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
      const unread = (this.data.sessions ?? []).filter((s) => s.state === 'unread_done');
      for (const s of unread) {
        this.options.onAcknowledgeSession?.(s.conversationId, s.updatedAtMs ?? s.lastModifiedMs);
      }
      if (unread.length > 0) {
        this.data = {
          ...this.data,
          sessions: (this.data.sessions ?? []).map((s) =>
            s.state === 'unread_done' ? { ...s, state: 'idle' } : s
          )
        };
        this.lastTreeHtml = '';
        this.lastSmartTilesHtml = '';
        this.syncSidebarBadges();
        this.renderSidebarTree();
      }
      return;
    }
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
      const projectKey = select?.dataset.project || '';
      const ids = [...this.selected];
      if (!ids.length || !projectKey) return;
      this.selected.clear();
      this.selectionAnchor = null;
      this.batchDeleteConfirmOpen = false;
      this.paintTreeSelection();
      this.run(() => this.options.onDropAction?.({
        type: 'move_sessions',
        conversationIds: ids,
        folderId,
        projectKey
      }));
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
      this.showNewFolder(target.dataset.folderId || null, SIDEBAR_TREE_HOST_ID, target.dataset.project); return;
    }
    const folder = this.taxonomy()?.folders.find((item) => item.id === target.dataset.folderId);
    if (!folder) return;
    if (action === 'move-folder-up' || action === 'move-folder-down') {
      this.reorderSiblingFolder(folder.id, action === 'move-folder-up' ? 'up' : 'down');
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

  private paintTreeFilter(): void {
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot; if (!root) return;
    const showFilter = this.treeFilterOpen || Boolean(this.treeQuery.trim()) || Boolean(this.treeTimeFilter);
    const filterBox = root.querySelector<HTMLElement>('#tree-filter');
    if (filterBox) filterBox.hidden = !showFilter;
    root.querySelector<HTMLElement>('.tree-quick-filters')!.hidden = !showFilter;
    root.querySelector<HTMLElement>('[data-tree-action="clear-filter"]')!.hidden = !this.treeFilterQuery();
    for (const chip of root.querySelectorAll<HTMLElement>('[data-tree-status-filter]')) chip.setAttribute('aria-pressed', String(chip.dataset.treeStatusFilter === this.treeStatusFilter));
    for (const chip of root.querySelectorAll<HTMLElement>('[data-tree-time-filter]')) chip.setAttribute('aria-pressed', String(chip.dataset.treeTimeFilter === this.treeTimeFilter));
    const button = root.querySelector('[data-tree-action="toggle-filter"]')!;
    button.setAttribute('aria-expanded', String(showFilter));
    const filterLabel = showFilter ? cdpT('收起搜索与筛选', 'Hide search & filters') : cdpT('搜索与筛选', 'Search & filter');
    button.setAttribute('aria-label', filterLabel);
    button.setAttribute('title', filterLabel);
  }

  private setTreeFilterOpen(open: boolean): void {
    const lockedByQuery = Boolean(this.treeQuery.trim()) || Boolean(this.treeTimeFilter) || (this.treeFilterOpen && Boolean(this.treeFilterQuery()));
    this.treeFilterOpen = open || lockedByQuery;
    this.paintTreeFilter();
    this.renderSmartTiles();
    const root = this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot;
    if (this.treeFilterOpen) root?.querySelector<HTMLInputElement>('[data-tree-search]')?.focus();
    else root?.querySelector<HTMLElement>('[data-tree-action="toggle-filter"]')?.focus();
  }

  private treeFilterQuery(): string {
    // 快筛放在关键词之前，避免尚未闭合的引号吞掉结构化筛选条件。
    return [this.treeStatusFilter ? `is:${this.treeStatusFilter}` : '', this.treeTimeFilter ? `is:${this.treeTimeFilter}` : '', this.treeQuery].filter(Boolean).join(' ');
  }

  private clearTreeFilter(): void {
    const keepOpen = this.treeFilterOpen;
    this.treeQuery = ''; this.treeStatusFilter = ''; this.treeTimeFilter = '';
    this.renderSidebarTree();
    if (keepOpen) this.setTreeFilterOpen(true);
    else this.hosts.get(SIDEBAR_TREE_HOST_ID)?.shadowRoot?.querySelector<HTMLElement>('[data-tree-action="toggle-filter"]')?.focus();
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
      if (!this.badgeStyle) {
        this.badgeStyle = document.createElement('style');
        this.badgeStyle.setAttribute('data-agy-prism-sidebar-status-style', '');
        document.body.appendChild(this.badgeStyle);
      }
      if (!this.badgeStyle.textContent?.includes(SIDEBAR_LOCATE_PULSE_ATTR)) {
        this.badgeStyle.textContent = (this.badgeStyle.textContent || '')
          + `[${SIDEBAR_LOCATE_PULSE_ATTR}="1"]{outline:2px solid ${theme.accent}!important;outline-offset:-1px!important;border-radius:6px!important;animation:agy-prism-sidebar-locate-pulse 1.25s ease-out}`
          + `@keyframes agy-prism-sidebar-locate-pulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,${theme.accent} 55%,transparent)}40%{box-shadow:0 0 0 4px color-mix(in srgb,${theme.accent} 32%,transparent)}100%{box-shadow:0 0 0 0 transparent}}`;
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
    const groups = buildSidebarProjectGroups(taxonomy?.folders ?? [], this.data.sessions ?? [], {
      taxonomy, activeProject: this.data.activeProject, projectLabels: this.projectLabels(), projectAliases: this.data.projectAliases, filterQuery: ''
    });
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

    // 若当前过滤条件（含项目行状态快筛）把目标会话筛掉了，先自动清空过滤并还原快照，避免定位失效。
    const findTreeRow = () => [...root.querySelectorAll<HTMLElement>('[data-session]')].find((el) => el.dataset.session === activeId) ?? null;
    if ((this.treeFilterQuery() || this.projectStatusFilters.has(matchedGroupKey)) && !findTreeRow()) {
      if (this.treeFilterQuery()) {
        this.treeQuery = ''; this.treeStatusFilter = ''; this.treeTimeFilter = '';
        this.paintTreeFilter();
        this.syncTreeFilterOpenState();
      }
      if (this.projectStatusFilters.has(matchedGroupKey)) {
        this.projectStatusFilters.delete(matchedGroupKey);
        this.restoreProjectOpenState(matchedGroupKey);
      }
    }
    this.projectOpen.set(matchedGroupKey, true);
    if (matchedFolderId) {
      const folderById = new Map((taxonomy?.folders ?? []).map((item) => [item.id, item]));
      let curId: string | null = matchedFolderId;
      const seen = new Set<string>();
      while (curId && !seen.has(curId)) {
        seen.add(curId);
        this.closedFolders.delete(curId);
        curId = folderById.get(curId)?.parentId ?? null;
      }
    } else {
      this.ungroupedClosed.delete(matchedGroupKey);
    }
    // 若当前会话落在分页隐藏区间（>10 条），定位时自动扩容该分区页数，并展开所属父分支，确保定位 100% 命中。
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
      const rawIdx = matchedSessions.findIndex((s) => s.conversationId === targetRootId);
      if (rawIdx >= this.getFolderVisibleLimit(pageScopeKey)) {
        this.folderVisibleLimits.set(pageScopeKey, Math.ceil((rawIdx + 1) / DEFAULT_FOLDER_PAGE_SIZE) * DEFAULT_FOLDER_PAGE_SIZE);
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
    // 外部菜单也能打开折叠后代的表单，逐级展开并记住偏好，避免表单获得隐藏焦点。
    for (let node: Element | null = container; node; node = node.parentElement) {
      if (node.tagName === 'DETAILS') this.setDetailsOpen(node as HTMLDetailsElement, true);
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
    const draggableFolder = this.options.dragDropEnabled !== false && Boolean(this.options.onReorderFolders || this.options.onDropAction);
    const stack: Array<ProjectFolderTreeNode | string> = [...tree.roots].reverse();
    while (stack.length) {
      const entry = stack.pop()!;
      if (typeof entry === 'string') { output.push(entry); continue; }
      const parentAttr = escapeHtml(entry.parentId ?? '');
      output.push(`<details class="folder" data-folder-node="${escapeHtml(entry.id)}" data-parent-id="${parentAttr}" ${this.closedFolders.has(entry.id) ? '' : 'open'}><summary data-drop-kind="folder" data-folder="${escapeHtml(entry.id)}" data-parent-id="${parentAttr}" data-project="${escapeHtml(entry.projectKey)}" draggable="${draggableFolder}">${folderIcons()}${escapeHtml(entry.name)} <span class="count">${entry.totalSessionCount}</span></summary>`);
      output.push(entry.sessions.filter((session) => this.matchesTag(session)).map((session) => this.rowHtml(session, this.selected.has(session.conversationId))).join(''));
      output.push(`<button data-new-parent="${escapeHtml(entry.id)}" aria-label="${escapeHtml(cdpT(`在 ${entry.name} 内新建分区`, `New subfolder in ${entry.name}`))}" ${this.options.onCreateFolder ? '' : 'disabled'}>${escapeHtml(cdpT('＋ 子分区', '+ Subfolder'))}</button>`);
      stack.push('</details>', ...[...entry.children].reverse());
    }
    output.push(`<div data-drop-kind="folder" data-folder="" data-project="${escapeHtml(this.data.activeProject ?? '')}"><p class="muted">${escapeHtml(cdpT('未分组', 'Ungrouped'))} · ${tree.ungrouped.length}</p>${tree.ungrouped.filter((session) => this.matchesTag(session)).map((session) => this.rowHtml(session, this.selected.has(session.conversationId))).join('')}</div>`);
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
    body.innerHTML = `<div class="tag-filter">${tags}</div><div class="folder-header"><button data-new-parent="" ${this.options.onCreateFolder ? '' : 'disabled'}>${escapeHtml(cdpT('＋ 新建分区', '+ New Folder'))}</button><span class="muted">${escapeHtml(cdpT(`已选 ${this.selected.size} 条`, `${this.selected.size} selected`))}</span></div>${this.folderTreeHtml(tree)}`;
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
      const relevant = records.some((record) => {
        if (record.target instanceof Element && record.target.closest(`[${SIDEBAR_BADGE_ATTR}], [data-agy-prism-sidebar-status-style], [id^="agy-prism-"]`)) return false;
        // 尚无侧栏时仅作轻量等待，聊天正文的流式子节点变化不能唤醒侧栏同步。
        if (record.target instanceof Element && record.target.closest('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"]')) return false;
        // 过滤主聊天区与虚拟列表内部高频 style/class 动画噪音；仅放行锚点之外的侧栏兄弟节点（如 v2.40 内联 Plugins 折叠）以同步浮层 top 偏移。
        if (record.type === 'attributes' && (record.attributeName === 'style' || record.attributeName === 'class')) {
          if (!(record.target instanceof Element) || !this.sidebarAnchor) return false;
          if (record.target === this.sidebarAnchor || record.target.contains(this.sidebarAnchor)) return true;
          if (this.sidebarAnchor.contains(record.target)) return false;
          const isSidebarSibling = Boolean(this.observedSidebar && this.observedSidebar !== document.body && this.observedSidebar.contains(record.target));
          if (isSidebarSibling) siblingAttrChanged = true;
          return isSidebarSibling;
        }
        return true;
      });
      if (siblingAttrChanged) this.scheduleSiblingTransitionRecheck();
      if (!relevant || this.syncQueued) return;
      this.syncQueued = true;
      queueMicrotask(() => { this.syncQueued = false; if (!this.disposed) { this.syncSidebarBadges(); this.syncSidebarTreeGeometry(); } });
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
      const rows = this.options.sidebarBadgesEnabled === false ? [] : [...document.querySelectorAll<HTMLElement>('[data-testid="conversation-row-sidebar"]')];
    const live = new Set(rows);
    for (const [row, entry] of this.badges) if (!live.has(row) || !row.isConnected) { disconnectForMutation(); entry.badge.remove(); this.badges.delete(row); }
    for (const row of this.activeRows) if (!live.has(row) || !row.isConnected) { disconnectForMutation(); row.removeAttribute(SIDEBAR_ACTIVE_ATTR); this.activeRows.delete(row); }
    const sessions = new Map(this.sessions().map((session) => [session.conversationId, session]));
    const theme = this.currentTheme();
    const themeKey = `${theme.isDark ? 1 : 0}|${theme.accent}|${theme.text}|${theme.muted}|${theme.border}`;
    const now = Date.now();
    const reducedMotion = this.options.motionLevel === 'off' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!rows.length && !this.treeEnabled() && this.options.sidebarBadgesEnabled === false) {
      this.resizeObserver?.disconnect(); this.resizeObserver = null; this.sidebarAnchor = null;
    }
    // 复用 ResizeObserver/几何同步维护的宽度档位，不在无行或已绑定锚点时重复触发同步布局测量。
    const widthTier = rows.length && !this.sidebarAnchor?.isConnected
      ? this.syncSidebarWidthTier(null, rows[0])
      : this.sidebarWidthTier;
    for (const row of rows) {
      const info = hostRowInfo(row);
      // 虚拟行复用时立即转移当前标记，即使会话快照暂未到达也不保留旧行高亮。
      if (info && info.conversationId === this.data.activeConversationId) {
        if (row.getAttribute(SIDEBAR_ACTIVE_ATTR) !== '1') { disconnectForMutation(); row.setAttribute(SIDEBAR_ACTIVE_ATTR, '1'); }
        this.activeRows.add(row);
      } else {
        if (row.hasAttribute(SIDEBAR_ACTIVE_ATTR)) { disconnectForMutation(); row.removeAttribute(SIDEBAR_ACTIVE_ATTR); }
        this.activeRows.delete(row);
      }
      if (!info) {
        const stale = this.badges.get(row);
        if (stale) { disconnectForMutation(); stale.badge.remove(); this.badges.delete(row); }
        continue;
      }
      const session = sessions.get(info.conversationId);
      if (!session) {
        const stale = this.badges.get(row);
        if (stale) { disconnectForMutation(); stale.badge.remove(); this.badges.delete(row); }
        continue;
      }
      const visual = resolveSessionStatusVisual(session.state, theme);
      const statusTip = this.statusTooltip(visual, session);
      const display = formatSessionTimeDisplay(session.updatedAtMs, now);
      const timeColor = resolveSessionTimeColor(display.bucket, theme);
      const tags = session.tags.slice(0, 2).map((tag) => this.tagName(tag));
      const folderPath = this.options.taxonomyEnabled !== false ? session.folderPath : '';
      const time = row.querySelector('time, [data-testid*="time"]');
      const signature = `${info.conversationId}\0${getCdpLocale()}\0${visual.state}\0${statusTip}\0${visual.dotColor}\0${display.bucket}\0${display.shortLabel}\0${timeColor}\0${folderPath}\0${tags.join(',')}\0${themeKey}\0${reducedMotion ? 1 : 0}`;
      const existing = this.badges.get(row);
      if (existing?.signature === signature && existing.badge.isConnected
        && (time ? existing.badge.nextSibling === time : existing.badge.parentNode === row && !existing.badge.nextSibling)) {
        if (existing.badge.dataset.widthTier !== widthTier) { disconnectForMutation(); existing.badge.dataset.widthTier = widthTier; }
        continue;
      }
      disconnectForMutation();
      this.badges.get(row)?.badge.remove();
      const capsule = document.createElement('span'); capsule.setAttribute(SIDEBAR_BADGE_ATTR, '1');
      capsule.dataset.widthTier = widthTier;
      capsule.style.cssText = `display:inline-flex;align-items:center;gap:4px;flex:0 0 auto;${time ? 'margin-inline-end' : 'margin-inline-start'}:6px;vertical-align:middle;pointer-events:none;`;
      capsule.setAttribute('aria-label', [statusTip, display.groupLabel, folderPath, ...tags].filter(Boolean).join(' · '));
      const state = document.createElement('span'); state.setAttribute('data-sidebar-status', ''); state.dataset.state = visual.state; state.dataset.kind = visual.kind;
      state.title = statusTip;
      state.style.cssText = `${statusVariables(visual)}display:inline-flex;align-items:center;gap:3px;flex:none;font-size:10px;line-height:14px;padding:0 5px;border-radius:999px;border:1px solid ${visual.pillBorder};background:${visual.pillBg};color:${visual.pillText};${visual.kind === 'read' ? 'opacity:.82;' : ''}white-space:nowrap;`;
      const dot = document.createElement('span'); dot.className = 'dot status-dot'; dot.dataset.state = visual.state; dot.dataset.hollow = String(visual.hollow); dot.dataset.pulse = String(visual.pulse);
      dot.style.cssText = `box-sizing:border-box;display:inline-block;width:7px;height:7px;border-radius:50%;flex:none;background:${visual.hollow ? 'transparent' : visual.dotColor};border:${visual.hollow ? `1.5px solid ${visual.dotColor}` : '0'};box-shadow:${visual.hollow ? 'none' : `0 0 0 2px ${visual.haloColor}`};animation:${visual.pulse && !reducedMotion ? 'agy-prism-sidebar-status-pulse 2s ease-in-out infinite' : 'none'};`;
      const stateText = document.createElement('span'); stateText.setAttribute('data-sidebar-status-text', ''); stateText.textContent = visual.shortLabel;
      state.appendChild(dot); state.appendChild(stateText); capsule.appendChild(state);
      const timeBadge = document.createElement('span'); timeBadge.dataset.sidebarTimeBucket = display.bucket; timeBadge.textContent = display.shortLabel;
      timeBadge.style.cssText = `display:inline-block;flex:none;font-size:10px;line-height:14px;padding:0 4px;border-radius:999px;color:${timeColor};border:1px solid color-mix(in srgb, ${timeColor} 20%, transparent);background:color-mix(in srgb, ${timeColor} 7%, transparent);white-space:nowrap;`;
      capsule.appendChild(timeBadge);
      if (folderPath) {
        const label = document.createElement('span'); label.setAttribute('data-sidebar-folder', ''); label.textContent = folderPath.split('/').at(-1)!; label.title = folderPath;
        label.style.cssText = `display:inline-block;background:color-mix(in srgb,${theme.accent} 12%,transparent);border:1px solid color-mix(in srgb,${theme.accent} 24%,transparent);padding:1px 5px;max-width:54px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;line-height:13px;border-radius:6px;`;
        capsule.appendChild(label);
      }
      for (const tag of tags) {
        const label = document.createElement('span'); label.setAttribute('data-sidebar-tag', ''); label.textContent = tag;
        label.style.cssText = 'display:inline-block;font-size:10px;line-height:13px;max-width:64px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;border:1px solid currentColor;border-radius:6px;padding:0 3px;';
        capsule.appendChild(label);
      }
      // 微标贴近原生时间节点，仅插入自有节点，不修改宿主布局样式。
      if (time?.parentNode) time.parentNode.insertBefore(capsule, time); else row.appendChild(capsule);
      this.badges.set(row, { badge: capsule, signature });
    }
    // 当前态与微标共用严格限域的自有样式，按宽度档位渐进隐藏次要信息保护标题，全部停用后立即卸载。
    if (this.badges.size || this.activeRows.size) {
      const b = `[${SIDEBAR_BADGE_ATTR}]`;
      const tierCss = `${b}[data-width-tier="xs"] [data-sidebar-status]{padding:0!important;border-color:transparent!important;background:transparent!important}`
        + `${b}[data-width-tier="xs"] [data-sidebar-status-text],${b}[data-width-tier="xs"] [data-sidebar-time-bucket],${b}[data-width-tier="xs"] [data-sidebar-folder],${b}[data-width-tier="xs"] [data-sidebar-tag],`
        + `${b}[data-width-tier="sm"] [data-sidebar-time-bucket],${b}[data-width-tier="sm"] [data-sidebar-folder],${b}[data-width-tier="sm"] [data-sidebar-tag],`
        + `${b}[data-width-tier="md"] [data-sidebar-folder],${b}[data-width-tier="md"] [data-sidebar-tag],`
        + `${b}[data-width-tier="lg"] [data-sidebar-tag]{display:none!important}`;
      const css = `[data-testid="conversation-row-sidebar"]{border-radius:8px!important;transition:background-color 120ms cubic-bezier(0.22,1,0.36,1),box-shadow 120ms ease!important}[data-testid="conversation-row-sidebar"]:hover,[data-testid="conversation-row-sidebar"]:focus-within{background:color-mix(in srgb,${theme.accent} ${theme.isDark ? 19 : 12}%,${theme.isDark ? '#141a26' : '#f8fbff'})!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,${theme.accent} ${theme.isDark ? 42 : 32}%,transparent)!important}[${SIDEBAR_ACTIVE_ATTR}="1"]{background:linear-gradient(90deg,color-mix(in srgb,${theme.accent} ${theme.isDark ? 28 : 19}%,${theme.isDark ? '#131a28' : '#f5faff'}) 0%,color-mix(in srgb,${theme.accent} ${theme.isDark ? 15 : 9}%,transparent) 100%)!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,${theme.accent} ${theme.isDark ? 56 : 42}%,transparent)!important;border-radius:8px!important}[${SIDEBAR_ACTIVE_ATTR}="1"]:hover{background:linear-gradient(90deg,color-mix(in srgb,${theme.accent} ${theme.isDark ? 34 : 23}%,${theme.isDark ? '#162033' : '#eff6ff'}) 0%,color-mix(in srgb,${theme.accent} ${theme.isDark ? 20 : 13}%,transparent) 100%)!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,${theme.accent} ${theme.isDark ? 68 : 52}%,transparent)!important}[${SIDEBAR_LOCATE_PULSE_ATTR}="1"]{outline:2px solid ${theme.accent}!important;outline-offset:-1px!important;border-radius:8px!important;animation:agy-prism-sidebar-locate-pulse 1.25s ease-out}${tierCss}@keyframes agy-prism-sidebar-status-pulse{0%,100%{box-shadow:0 0 0 0 var(--status-halo)}50%{box-shadow:0 0 0 3px var(--status-halo)}}@keyframes agy-prism-sidebar-locate-pulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,${theme.accent} 55%,transparent)}40%{box-shadow:0 0 0 4px color-mix(in srgb,${theme.accent} 32%,transparent)}100%{box-shadow:0 0 0 0 transparent}}@media(prefers-reduced-motion:reduce){[${SIDEBAR_BADGE_ATTR}] .status-dot,[${SIDEBAR_LOCATE_PULSE_ATTR}="1"]{animation:none!important}[data-testid="conversation-row-sidebar"]{transition:none!important}}`;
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
    const element = event.target as Element;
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
          event.preventDefault(); this.setDetailsOpen(details, !details.open); return;
        }
      }
    }
    const target = (event.target as Element).closest<HTMLElement>('button'); if (!target) return;
    if (target.hasAttribute('disabled') || event.button > 0) return;
    const data = target.dataset;
    if (data.viewMode === 'native' || data.viewMode === 'tree') { this.setSidebarViewMode(data.viewMode); return; }
    if (hostId === SIDEBAR_TREE_HOST_ID && this.iconPickerState) {
      if (data.ipTab === 'emoji' || data.ipTab === 'color') {
        event.preventDefault(); event.stopPropagation();
        this.iconPickerState.tab = data.ipTab;
        this.renderIconPicker(data.ipTab === 'emoji');
        return;
      }
      if (data.ipEmoji) {
        event.preventDefault(); event.stopPropagation();
        if (this.iconPickerState.kind === 'folder' && this.iconPickerState.folderId) {
          this.applyFolderStyle(this.iconPickerState.folderId, { icon: data.ipEmoji });
        } else {
          this.applyProjectStyle(this.iconPickerState.projectKey, { icon: data.ipEmoji });
        }
        return;
      }
      if (data.ipColor) {
        event.preventDefault(); event.stopPropagation();
        if (this.iconPickerState.kind === 'folder' && this.iconPickerState.folderId) {
          this.applyFolderStyle(this.iconPickerState.folderId, { color: data.ipColor, icon: '' });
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
    if (hostId === SIDEBAR_TREE_HOST_ID) return;
    const row = (event.target as Element).closest<HTMLElement>('[data-session]'); if (row?.dataset.session) this.activateSession(row.dataset.session);
  }

  private onInput(event: Event): void {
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
  }

  private rememberOpen(details: HTMLDetailsElement): void {
    if ('projectGroup' in details.dataset) this.projectOpen.set(details.dataset.projectGroup!, details.open);
    if ('ungrouped' in details.dataset) {
      if (details.open) this.ungroupedClosed.delete(details.dataset.ungrouped!); else this.ungroupedClosed.add(details.dataset.ungrouped!);
    }
    if (details.dataset.folderNode) {
      if (details.open) this.closedFolders.delete(details.dataset.folderNode); else this.closedFolders.add(details.dataset.folderNode);
    }
    if (details.dataset.fileDir) {
      const path = details.dataset.fileDir;
      const wasOpen = this.openFiles.has(path);
      if (details.open) this.openFiles.add(path); else this.openFiles.delete(path);
      if (details.open && !wasOpen) this.run(() => this.options.onRequestFiles?.({ rootDir: this.data.rootDir ?? '', relDir: path }));
    }
  }

  private onKey(ev: KeyboardEvent): void {
    if (ev.defaultPrevented || ev.isComposing || ev.keyCode === 229 || ev.key === 'Process' || this.composing) return;
    const isMac = this.options.isMac ?? /Mac|iPhone|iPad/.test(navigator.platform);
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
    if (ev.key === 'Escape') {
      const treeEditor = tree && ev.composedPath().includes(tree) && tree.shadowRoot?.querySelector('.tree-editor');
      if (this.drag) { ev.preventDefault(); this.finishDrag(); }
      else if (this.hosts.has(QUICK_SWITCHER_HOST_ID)) { ev.preventDefault(); ev.stopPropagation(); this.closeSwitcher(); }
      else if (this.quickMoveState) { ev.preventDefault(); ev.stopPropagation(); this.closeQuickMove(true); }
      else if (this.iconPickerState) { ev.preventDefault(); ev.stopPropagation(); this.closeIconPicker(true); }
      else if (this.folderActionMenuState) { ev.preventDefault(); ev.stopPropagation(); this.closeFolderActionMenu(true); }
      else if (treeEditor) { ev.preventDefault(); ev.stopPropagation(); treeEditor.remove(); this.renderSidebarTree(); }
      else if (this.projectStatusMenuProjectKey) { ev.preventDefault(); ev.stopPropagation(); this.closeProjectStatusMenu(true); }
      else if ((this.treeFilterOpen || this.treeFilterQuery()) && tree && ev.composedPath().includes(tree)) {
        ev.preventDefault(); ev.stopPropagation();
        if (this.treeFilterQuery()) this.clearTreeFilter();
        else this.setTreeFilterOpen(false);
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
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        const folderDetails = target?.closest<HTMLElement>('summary')?.parentElement as HTMLDetailsElement | null;
        const folderId = folderDetails?.dataset.folderNode;
        if (folderId && this.reorderSiblingFolder(folderId, event.key === 'ArrowUp' ? 'up' : 'down')) {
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
    const path = event.composedPath();
    const switcher = this.hosts.get(QUICK_SWITCHER_HOST_ID);
    if (switcher && !path.includes(switcher)) this.closeSwitcher();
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
      if (!folder || (!this.options.onReorderFolders && !this.options.onDropAction)) return;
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
      const summary = event.composedPath().find((node) => node instanceof HTMLElement && node.matches('summary[data-drop-kind="folder"][data-folder]')) as HTMLElement | undefined;
      if (!summary || !summary.dataset.folder) return null;
      const rect = summary.getBoundingClientRect();
      return {
        element: summary,
        target: {
          kind: 'folder',
          folderId: summary.dataset.folder,
          parentId: summary.dataset.parentId || null,
          projectKey: summary.dataset.project,
          position: event.clientY > rect.top + rect.height / 2 ? 'after' : 'before'
        }
      };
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
      const sourceInfo = this.drag.folderId ? this.siblingFolderIdsFor(this.drag.folderId) : null;
      const targetFolder = target.folderId ? this.taxonomy()?.folders.find((folder) => folder.id === target.folderId) : undefined;
      if (!sourceInfo || !targetFolder) return null;
      if (canonical(sourceInfo.projectKey) !== canonical(targetFolder.projectKey) || sourceInfo.parentId !== (targetFolder.parentId ?? null)) return null;
      const action = resolveDragDropAction(
        this.drag,
        { ...target, parentId: targetFolder.parentId ?? null, projectKey: canonical(targetFolder.projectKey) },
        { currentOrderedIds: sourceInfo.siblingIds, projectLabels: labels, projectAliases: aliases }
      );
      return action?.type === 'reorder_folders' ? { ...action, projectKey: sourceInfo.projectKey, parentId: sourceInfo.parentId } : null;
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
    this.dropHighlight = null;
  }

  private onDragOver(event: DragEvent): void {
    if (!this.drag) return;
    const drop = this.targetFromEvent(event);
    const resolved = drop ? this.resolveDrop(drop.target) : null;
    if (!drop || !resolved) { this.clearDropHighlight(); this.clearSpringOpen(); return; }
    if (this.drag.kind === 'folder') {
      // 同级分区排序禁止弹簧展开折叠目录，防止误拖嵌套。
      this.clearSpringOpen();
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      const pos = drop.target.position === 'after' ? 'after' : 'before';
      if (this.dropHighlight !== drop.element) {
        this.clearDropHighlight();
        this.dropHighlight = drop.element;
      } else {
        drop.element.removeAttribute('data-drop-active');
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
    // 只在持续悬停同一折叠目录时展开；反复 dragover 不延后截止时间。
    this.springOpenTimer = setTimeout(() => {
      this.springOpenTimer = null; this.springTarget = null;
      if (this.disposed || !this.drag || !folder.isConnected) return;
      folder.open = true;
      if (folder.dataset.folderNode) this.closedFolders.delete(folder.dataset.folderNode);
      folder.dataset.renderedOpen = 'true';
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
    if (action) { event.preventDefault(); event.stopPropagation(); this.dispatchDrop(action); }
    this.finishDrag();
  }

  private dispatchDrop(action: SidebarDropAction): void {
    // 结构化回调优先，避免同一投放被通用和专用回调重复执行。
    if (this.options.onDropAction) { this.run(async () => { await this.options.onDropAction!(action); if (!this.disposed) await this.options.onRequestRefresh?.(); }); return; }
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
    // HTML5 拖放期间原生会取消指针流并可能漏发 pointerup，结束拖放时同步复位 treePointerActive 防止分区树冻结
    this.releaseTreePointer(false);
    if (!immediate && !this.drag && this.hideDropTimer !== null) return;
    this.drag = null;
    this.dropHighlight?.removeAttribute('data-drop-active');
    this.dropHighlight?.removeAttribute('data-drop-position');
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
    this.disposed = true;
    if (this.locateSettleTimer !== null) { clearTimeout(this.locateSettleTimer); this.locateSettleTimer = null; }
    if (this.nativeCustomizeSyncTimer !== null) { clearTimeout(this.nativeCustomizeSyncTimer); this.nativeCustomizeSyncTimer = null; }
    if (this.nativeCustomizeResyncTimer !== null) { clearTimeout(this.nativeCustomizeResyncTimer); this.nativeCustomizeResyncTimer = null; }
    if (this.resizeThrottleTimer !== null) { clearTimeout(this.resizeThrottleTimer); this.resizeThrottleTimer = null; }
    if (this.siblingTransitionTimer !== null) { clearTimeout(this.siblingTransitionTimer); this.siblingTransitionTimer = null; }
    this.resizeThrottlePending = false;
    this.clearLocatePulse(); this.observer?.disconnect(); this.observer = null; this.observedSidebar = null; this.finishDrag(true);
    this.resizeObserver?.disconnect(); this.resizeObserver = null; this.sidebarAnchor = null;
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    this.closeSwitcher();
    for (const id of [...this.hosts.keys()]) this.removeHost(id);
    for (const entry of this.badges.values()) entry.badge.remove();
    for (const row of this.activeRows) row.removeAttribute(SIDEBAR_ACTIVE_ATTR);
    this.activeRows.clear();
    this.badgeStyle?.remove(); this.badgeStyle = null;
    this.badges.clear(); this.fileEntries.clear(); this.selected.clear(); this.closedFolders.clear(); this.knownFolders.clear(); this.openFiles.clear();
    this.projectOpen.clear(); this.ungroupedClosed.clear(); this.treeQuery = ''; this.treeFilterOpen = false; this.treeStatusFilter = ''; this.treeTimeFilter = '';
    this.projectStatusFilters.clear(); this.projectStatusOpenStates.clear();
    this.projectStatusMenuProjectKey = null; this.projectStatusMenuAnchorRect = null; this.lastProjectStatusMenuHtml = '';
    this.folderActionMenuState = null; this.lastFolderActionMenuHtml = ''; this.quickMoveState = null;
    this.iconPickerState = null; this.lastSmartTilesHtml = '';
    this.treeFilterOpenState = null; this.lastTreeHtml = ''; this.treePointerActive = false;
    this.query = ''; this.tagFilter = ''; this.selectionAnchor = null; this.treeRenderPending = false; this.edgeOpen = false;
    this.ranked = []; this.data = { sessions: [] };
  }
  destroy(): void { this.dispose(); }
}
