// Antigravity 宿主 DOM 集中式三层弹性选择器真源（primary -> fallback -> structural）
// 统一管理 v2.34–v2.40+ 宿主前端锚点，避免选择器散落各模块并在宿主发版时快速回归诊断。
// 严格遵循合规红线：仅做只读 DOM 探测，不修改客户端本体，不触碰宿主全局容器定位属性。

import { UUID_PROJECT_KEY_RE, isPathLikeProjectKey, normalizeUuidProjectKey } from '../shared/path-key.js';

export type HostSelectorTier = 'primary' | 'fallback' | 'structural';

export interface HostSelectorSpec {
  readonly id: string;
  readonly sinceVersion: string;
  readonly notes: string;
  readonly primary: readonly string[];
  readonly fallback: readonly string[];
  readonly structural: readonly string[];
}

export interface HostSelectorMatch<T extends Element = HTMLElement> {
  element: T;
  tier: HostSelectorTier;
  selector: string;
}

export interface HostCompatProbeEntry {
  id: string;
  matched: boolean;
  tier: HostSelectorTier | 'none';
  count: number;
}

export interface HostCompatSnapshot {
  probedAtMs: number;
  entries: HostCompatProbeEntry[];
  matchedCount: number;
  totalCount: number;
  hasForkedBanner: boolean;
  hasCustomWindowControls: boolean;
  hasNativeContextIndicator: boolean;
  hasNativeModelIcon: boolean;
  hasPluginRowGroup: boolean;
  hasNativeScrollTop: boolean;
}

export const HOST_SELECTORS = {
  composerCard: {
    id: 'composerCard',
    sinceVersion: '2.34',
    notes: '主对话输入框外框容器',
    primary: ['.surface-composer-card', '[data-testid="agent-input-box"]'],
    fallback: ['.surface-composer'],
    structural: ['form:has([data-lexical-editor])']
  },
  composerFooter: {
    id: 'composerFooter',
    sinceVersion: '2.37',
    notes: 'v2.37 移除旧 composer-footer，迁至 .agy-composer-footer 与 input-box-bottom-toolbar',
    primary: ['.agy-composer-footer', '[data-testid="input-box-bottom-toolbar"]'],
    fallback: ['[data-testid="composer-footer"]', '[data-testid="agent-input-footer"]'],
    structural: []
  },
  floatingComposer: {
    id: 'floatingComposer',
    sinceVersion: '2.36',
    notes: 'v2.36 最大化侧栏底部悬浮输入框',
    primary: ['[data-testid="floating-composer"]', '[data-floating-composer="true"]'],
    fallback: ['.floating-composer', '.agy-floating-composer'],
    structural: []
  },
  modelSelectorTrigger: {
    id: 'modelSelectorTrigger',
    sinceVersion: '2.34',
    notes: '底部模型选择器按钮',
    primary: ['[data-testid="model-selector-trigger"]', 'button[data-agy-prism-model-trigger="1"]'],
    fallback: [
      'button[aria-label^="Select model"]',
      'button[aria-label^="选择模型"]',
      'button[aria-label^="選擇模型"]',
      'button[aria-label*="切换模型"]',
      'button[aria-label*="切換模型"]'
    ],
    structural: []
  },
  modelSelectorIcon: {
    id: 'modelSelectorIcon',
    sinceVersion: '2.38',
    notes: 'v2.38 官方原生彩色模型图标',
    primary: ['[data-testid="model-selector-icon"]'],
    fallback: [],
    structural: []
  },
  sideQuestionButton: {
    id: 'sideQuestionButton',
    sinceVersion: '2.37',
    notes: 'v2.37+ /btw 侧边追问按钮更名为 side-question-toolbar-button',
    primary: ['[data-testid="side-question-toolbar-button"]'],
    fallback: ['[data-testid="side-question-button"]', '[data-testid="selection-btw-button"]'],
    structural: []
  },
  sideQuestionPanel: {
    id: 'sideQuestionPanel',
    sinceVersion: '2.34',
    notes: '/btw 侧栏面板与子代理标签页作用域（用于排除主输入框挂载；注意 aux-pane-split 是包裹主对话区与右侧辅助栏的外层分栏容器，绝不可加入）',
    primary: [
      '[data-testid="side-question-panel"]',
      '[data-side-panel-focus-scope="true"]',
      '[data-testid="subagent-tab-conversation"]'
    ],
    fallback: [],
    structural: []
  },
  sidePanelContainer: {
    id: 'sidePanelContainer',
    sinceVersion: '2.41',
    notes: 'v2.41 新对话页右上角可直接展开的右侧辅助栏（Overview / Files / Browser / Side Question 等），用于空白页工作台扣减右侧宽度防遮挡',
    primary: [
      '[data-side-panel-focus-scope="true"]',
      '[data-testid="side-question-panel"]',
      '[data-testid="overview-panel"]'
    ],
    fallback: [
      '[data-testid="aux-pane"]',
      '[data-testid="side-panel"]',
      '[data-testid="right-side-panel"]'
    ],
    structural: []
  },
  sidebarContainer: {
    id: 'sidebarContainer',
    sinceVersion: '2.34',
    notes: '左侧会话列表滚动锚点，兼容 v2.38/v2.39 状态分组与 Pinned/Plugins 改版',
    primary: ['[data-testid="conversation-list-sidebar"]', '[data-sidebar-scroll-container="true"]'],
    fallback: ['aside[data-testid="sidebar"]', '[data-testid="sidebar"]'],
    structural: ['aside[role="navigation"]', 'aside']
  },
  sidebarRow: {
    id: 'sidebarRow',
    sinceVersion: '2.34',
    notes: '左侧单条对话项',
    primary: ['[data-testid="conversation-row-sidebar"]'],
    fallback: ['[data-testid="sidebar"] [role="listitem"]'],
    structural: []
  },
  sidebarPluginRow: {
    id: 'sidebarPluginRow',
    sinceVersion: '2.38',
    notes: 'v2.38–v2.40+ 左侧栏可折叠/内联 Plugins 区域与 group/plugin-row 横向包裹层',
    primary: [
      '[class*="group/plugin-row"]',
      '[data-testid="sidebar-plugins-section"]',
      '[data-testid="sidebar-plugins-item"]'
    ],
    fallback: [
      '[data-testid="plugin-row"]',
      '[data-testid="plugins-section"]',
      '[data-testid*="plugins-inline"]',
      '[data-testid*="plugin-collapse"]'
    ],
    structural: []
  },
  sidebarPinnedSection: {
    id: 'sidebarPinnedSection',
    sinceVersion: '2.39',
    notes: 'v2.39 新增侧栏 Pinned 置顶对话分区',
    primary: ['[data-testid="sidebar-pinned-section"]', '[data-testid="pinned-conversations"]'],
    fallback: ['[data-pinned-section="true"]'],
    structural: []
  },
  sidebarSectionHeader: {
    id: 'sidebarSectionHeader',
    sinceVersion: '2.39',
    notes: 'v2.39 侧栏粘性分区顶栏（承载项目/对话/置顶/自定义分组标题与右侧原生操作按钮）',
    primary: ['[data-testid="section-header"]'],
    fallback: ['[data-section-id="main-section-header"]'],
    structural: []
  },
  sidebarCustomizeButton: {
    id: 'sidebarCustomizeButton',
    sinceVersion: '2.39',
    notes: 'v2.39 侧栏顶部原生自定义按钮（打开分组方式 Group By / 排序方式 Sort By / 归档 / 高级菜单）',
    primary: ['[data-testid="customize-sidebar-button"]'],
    fallback: [
      'button[aria-label="Customize Sidebar"]',
      'button[aria-label="自定义侧边栏"]',
      'button[aria-label="自訂側邊欄"]'
    ],
    structural: []
  },
  sidebarCustomizeMenu: {
    id: 'sidebarCustomizeMenu',
    sinceVersion: '2.39',
    notes: 'v2.39 侧栏原生自定义弹出菜单（对话分组、排序、仅看已归档、收件箱模式与高级选项）',
    primary: ['[data-testid="customize-sidebar-menu"]'],
    fallback: [],
    structural: []
  },
  sidebarAddProjectButton: {
    id: 'sidebarAddProjectButton',
    sinceVersion: '2.38',
    notes: '侧栏顶部新建项目触发按钮（位于 customize-sidebar-button 左侧）',
    primary: ['[data-testid="sidebar-add-project-button"]'],
    fallback: [
      'button[aria-label="New Project"]',
      'button[aria-label="Add Project"]',
      'button[aria-label="Add project"]',
      'button[aria-label="Create New Project"]',
      'button[aria-label="新建项目"]',
      'button[aria-label="添加项目"]',
      'button[aria-label="新增项目"]',
      'button[aria-label="新建專案"]',
      'button[aria-label="添加專案"]',
      'button[aria-label="新增專案"]',
      'button[title="New Project"]',
      'button[title="Add Project"]',
      'button[title="Add project"]',
      'button[title="Create New Project"]',
      'button[title="新建项目"]',
      'button[title="添加项目"]',
      'button[title="新增项目"]',
      'button[title="新建專案"]',
      'button[title="添加專案"]',
      'button[title="新增專案"]'
    ],
    structural: []
  },
  customWindowControls: {
    id: 'customWindowControls',
    sinceVersion: '2.37',
    notes: 'v2.37+ Windows/Linux 自绘窗口控制按钮栏',
    primary: ['[data-testid="custom-window-controls"]'],
    fallback: ['.custom-window-controls', '[data-ag-custom-win-controls="1"]'],
    structural: []
  },
  forkedFromBanner: {
    id: 'forkedFromBanner',
    sinceVersion: '2.39',
    notes: 'v2.39 本地会话分支顶部 29px Forked from 返回提示条',
    primary: ['[data-testid="forked-from-banner"]', '[data-testid="conversation-fork-banner"]'],
    fallback: ['.agy-forked-banner', '[data-forked-from]'],
    structural: []
  },
  nativeContextIndicator: {
    id: 'nativeContextIndicator',
    sinceVersion: '2.38',
    notes: 'v2.38 个人计划与 v2.41 企业版 Appearance 可选开启的官方原生上下文/额度指示器',
    primary: [
      '[data-testid="context-usage-indicator"]',
      '[data-testid="context-window-indicator"]',
      '[data-testid="composer-context-indicator"]',
      '[data-testid="composer-context-window"]',
      '[data-testid="quota-usage-indicator"]'
    ],
    fallback: [
      '[data-testid="context-meter"]',
      '[data-testid="context-window-usage"]',
      '[data-testid="composer-quota-pill"]',
      '[aria-label*="Context window" i]',
      '[aria-label*="上下文" i]',
      '[aria-label*="配额" i]',
      '[aria-label*="額度" i]'
    ],
    structural: []
  },
  nativeVoiceButton: {
    id: 'nativeVoiceButton',
    sinceVersion: '2.38',
    notes: 'v2.38 输入框语音输入触发按钮',
    primary: ['[data-testid="voice-input-button"]', '[data-testid="composer-voice-button"]'],
    fallback: [
      '[data-testid="voice-mode-button"]',
      'button[aria-label*="Voice" i]',
      'button[aria-label*="语音"]',
      'button[aria-label*="語音"]'
    ],
    structural: []
  },
  stepPlan: {
    id: 'stepPlan',
    sinceVersion: '2.37',
    notes: 'v2.37 步骤计划胶囊与折叠工具组',
    primary: [
      '[data-testid="step-plan-chip"]',
      '[data-testid="tool-group-collapsible"]',
      '[data-testid="worked-for-collapsible"]'
    ],
    fallback: [],
    structural: []
  },
  scrollBottomButton: {
    id: 'scrollBottomButton',
    sinceVersion: '2.34',
    notes: '对话区底部回底悬浮按钮',
    primary: ['.agy-scroll-bottom', '[data-testid="scroll-to-bottom"]'],
    fallback: [
      'button[aria-label*="Scroll to bottom" i]',
      'button[aria-label*="Back to bottom" i]',
      'button[aria-label*="回到底部"]',
      'button[aria-label*="滚动到底部"]',
      'button[aria-label*="捲動至底部"]'
    ],
    structural: []
  },
  scrollTopButton: {
    id: 'scrollTopButton',
    sinceVersion: '2.40',
    notes: 'v2.40 新增对话区悬浮回到顶部按钮',
    primary: ['.agy-scroll-top', '[data-testid="scroll-to-top"]'],
    fallback: [
      'button[aria-label*="Scroll to top" i]',
      'button[aria-label*="Back to top" i]',
      'button[aria-label*="回到顶部"]',
      'button[aria-label*="回到頂部"]',
      'button[aria-label*="滚动到顶部"]',
      'button[aria-label*="返回顶部"]',
      'button[aria-label*="捲動至頂部"]'
    ],
    structural: []
  },
  headerBar: {
    id: 'headerBar',
    sinceVersion: '2.34',
    notes: '主窗口顶部标题栏与操作区',
    primary: ['header', '[role="banner"]'],
    fallback: ['[data-testid*="header"]', '[data-testid*="topbar"]', '[data-testid*="titlebar"]'],
    structural: []
  },
  responseActions: {
    id: 'responseActions',
    sinceVersion: '2.34',
    notes: '助手最终回复底部原生操作栏（复制 / 分叉 / 点赞 / 点踩 / 相对时间）',
    primary: [
      '[aria-label="Response actions"]',
      '[aria-label="回复操作"]',
      '[aria-label="回覆操作"]',
      '[aria-label="响应操作"]',
      '[aria-label="回應操作"]',
      '[data-testid="response-actions"]',
      '[data-testid="message-actions"]'
    ],
    fallback: [
      'button[aria-label="Good response"]',
      'button[aria-label="赞一个"]',
      'button[aria-label="好评"]',
      'button[aria-label="有帮助"]',
      'button[aria-label="優質回覆"]',
      'button[aria-label="有幫助"]',
      'button[aria-label="Bad response"]',
      'button[aria-label="踩一下"]',
      'button[aria-label="差评"]',
      'button[aria-label="无帮助"]',
      'button[aria-label="不佳回覆"]',
      'button[aria-label="無幫助"]'
    ],
    structural: [
      '[data-testid="agent-response"] [role="toolbar"]',
      '[data-testid="assistant-message"] [role="toolbar"]'
    ]
  }
} as const satisfies Record<string, HostSelectorSpec>;

export type HostSelectorKey = keyof typeof HOST_SELECTORS;

function safeQueryOne<T extends Element>(root: ParentNode, selector: string): T | null {
  try {
    return root.querySelector<T>(selector);
  } catch {
    return null;
  }
}

function safeQueryAll<T extends Element>(root: ParentNode, selector: string): T[] {
  try {
    return [...root.querySelectorAll<T>(selector)];
  } catch {
    return [];
  }
}

/** 拼接指定锚点的合并 CSS 选择器（默认不包含易碎 structural 层以保持选择器简洁与兼容） */
export function buildHostSelector(key: HostSelectorKey, includeStructural = false): string {
  const spec = HOST_SELECTORS[key];
  const list: string[] = [...spec.primary, ...spec.fallback];
  if (includeStructural) list.push(...spec.structural);
  return list.join(', ');
}

/** 按 primary -> fallback -> structural 三层弹性优先级匹配单个宿主元素 */
export function queryHostSelector<T extends Element = HTMLElement>(
  root: ParentNode | null | undefined,
  key: HostSelectorKey,
  includeStructural = true
): HostSelectorMatch<T> | null {
  if (!root) return null;
  const spec = HOST_SELECTORS[key];
  const tiers: readonly [HostSelectorTier, readonly string[]][] = includeStructural
    ? [
        ['primary', spec.primary],
        ['fallback', spec.fallback],
        ['structural', spec.structural]
      ]
    : [
        ['primary', spec.primary],
        ['fallback', spec.fallback]
      ];
  for (const [tier, selectors] of tiers) {
    for (const selector of selectors) {
      const element = safeQueryOne<T>(root, selector);
      if (element) return { element, tier, selector };
    }
  }
  return null;
}

/** 按三层顺序去重收集匹配的宿主元素集合 */
export function queryAllHostSelector<T extends Element = HTMLElement>(
  root: ParentNode | null | undefined,
  key: HostSelectorKey,
  includeStructural = false
): T[] {
  if (!root) return [];
  const spec = HOST_SELECTORS[key];
  const selectors = includeStructural
    ? [...spec.primary, ...spec.fallback, ...spec.structural]
    : [...spec.primary, ...spec.fallback];
  const out: T[] = [];
  const seen = new Set<Element>();
  for (const selector of selectors) {
    for (const el of safeQueryAll<T>(root, selector)) {
      if (seen.has(el)) continue;
      seen.add(el);
      out.push(el);
    }
  }
  return out;
}

/** 判断元素是否属于 v2.36 最大化侧栏的悬浮输入框（Floating Composer） */
export function isFloatingComposerElement(el: Element | null | undefined): boolean {
  if (!el) return false;
  const sel = buildHostSelector('floatingComposer');
  if (!sel) return false;
  try {
    return Boolean(el.matches(sel) || el.closest(sel));
  } catch {
    return false;
  }
}

/** 获取输入框区域可见的官方原生上下文/额度指示器矩形（排除插件自身注入节点，无或不可见返回 null） */
export function findNativeComposerIndicatorRect(
  composerEl: ParentNode | null | undefined
): { left: number; top: number; right: number; bottom: number; width: number; height: number } | null {
  if (!composerEl) return null;
  const candidates = queryAllHostSelector<HTMLElement>(composerEl, 'nativeContextIndicator', false);
  for (const el of candidates) {
    if (el.closest?.('[data-agy-prism-inline-monitor], [id^="agy-prism-"]')) continue;
    const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
    if (!rect) return { left: 0, top: 0, right: 1, bottom: 1, width: 1, height: 1 };
    if (rect.width > 0 && rect.height > 0) {
      return {
        left: rect.left,
        top: rect.top,
        right: typeof rect.right === 'number' ? rect.right : rect.left + rect.width,
        bottom: typeof rect.bottom === 'number' ? rect.bottom : rect.top + rect.height,
        width: rect.width,
        height: rect.height
      };
    }
  }
  return null;
}

/** 探测输入框内是否启用了 Antigravity v2.38+ / v2.41 企业版官方原生上下文/额度指示器 */
export function hasNativeComposerIndicator(composerEl: ParentNode | null | undefined): boolean {
  return findNativeComposerIndicatorRect(composerEl) !== null;
}

const HOST_QUOTA_REFRESH_TESTID_RE = /(?:refresh[-_]?(?:quota|plan|usage|credits|models)|(?:quota|plan|usage|credits)[-_]?refresh)/i;
const HOST_QUOTA_REFRESH_LABEL_RE =
  /(?:refresh\s+(?:plan(?:\s+and\s+quota)?|quota|usage|credits|models|billing|subscription|status)|刷新(?:套餐|计划|方案|配额|额度|用量|模型|积分)|重新整理(?:方案|配額|額度|用量|模型|點數))/i;
const HOST_PLAIN_REFRESH_LABEL_RE = /^(?:refresh|刷新|重新整理)$/i;
const HOST_QUOTA_STRICT_CONTEXT_SELECTOR =
  '[data-testid*="quota"], [data-testid*="plan"], [data-testid*="account"], [data-testid*="usage"], [data-testid*="billing"], [data-testid*="model-selector"]';
const HOST_QUOTA_GENERIC_CONTEXT_SELECTOR =
  '[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"], [role="alert"], [role="status"], [data-testid*="notification"], [data-testid*="banner"], [role="tabpanel"], [data-testid*="settings"], section, main';
const HOST_QUOTA_GENERIC_TEXT_RE =
  /(?:quota|plan|usage|credits|account|billing|subscription|配额|套餐|用量|方案|額度|點數|账户|帳戶)/i;

/**
 * 识别 Antigravity v2.41.1 新增的宿主手动刷新套餐/配额控件（零布局读取、严格排除插件自身按钮），
 * 用于在用户点击原生刷新后主动绕过 15s 缓存同步 Prism Suite 配额监控。
 */
export function isHostQuotaRefreshControl(target: Element | null | undefined): boolean {
  if (!target || typeof target.closest !== 'function') return false;
  if (target.closest('[id^="agy-prism-"], [data-agy-prism-inline-monitor], [data-agy-prism-model-menu-effort]')) return false;
  const btn = target.closest<HTMLElement>('button, [role="button"]');
  if (!btn) return false;
  if (btn.closest('[id^="agy-prism-"], [data-agy-prism-inline-monitor], [data-agy-prism-model-menu-effort]')) return false;
  const testId = (btn.getAttribute('data-testid') || '').trim();
  if (testId && HOST_QUOTA_REFRESH_TESTID_RE.test(testId)) return true;
  const aria = (btn.getAttribute('aria-label') || '').trim();
  const title = (btn.getAttribute('title') || '').trim();
  const rawText = (btn.textContent || '').replace(/\s+/g, ' ').trim();
  const shortText = rawText.length <= 48 ? rawText : '';
  const combined = `${aria} ${title} ${shortText}`.trim();
  if (!combined) return false;
  if (HOST_QUOTA_REFRESH_LABEL_RE.test(combined)) return true;
  if (
    HOST_PLAIN_REFRESH_LABEL_RE.test(aria) ||
    HOST_PLAIN_REFRESH_LABEL_RE.test(title) ||
    HOST_PLAIN_REFRESH_LABEL_RE.test(shortText)
  ) {
    if (btn.closest(HOST_QUOTA_STRICT_CONTEXT_SELECTOR)) return true;
    const genericHost = btn.closest<HTMLElement>(HOST_QUOTA_GENERIC_CONTEXT_SELECTOR);
    if (genericHost) {
      const hostText = (genericHost.textContent || '').slice(0, 600).trim();
      // 仅当泛化弹窗/菜单/通知包含配额或套餐语义时放行，避免普通 MCP/文件/通知刷新按钮误触发
      if (hostText && HOST_QUOTA_GENERIC_TEXT_RE.test(hostText)) return true;
    }
  }
  return false;
}

/** 探测 v2.39 Forked from 顶栏占用的额外顶部安全底边（无横幅返回 null） */
export function detectForkedBannerBottom(doc: ParentNode | null | undefined): number | null {
  if (!doc) return null;
  const direct = queryHostSelector<HTMLElement>(doc, 'forkedFromBanner', false);
  if (direct) {
    const r = typeof direct.element.getBoundingClientRect === 'function' ? direct.element.getBoundingClientRect() : null;
    if (!r) return 76;
    if (r.width === 0 || r.height === 0) return null;
    if (r.height >= 18 && r.height <= 56 && r.bottom > 24 && r.bottom <= 128) {
      return r.bottom;
    }
    return null;
  }

  // 结构化文本兜底：识别顶部 128px 内高度 18–48px、文本以 "Forked from" 或中文本地化措辞开头的轻量横幅
  const candidates = safeQueryAll<HTMLElement>(
    doc,
    'main [role="status"], main > div > div, [data-testid="conversation-view"] > div, [data-testid="conversation-view"] > div > div'
  );
  let best: number | null = null;
  for (const el of candidates) {
    const text = (el.textContent || '').trim();
    if (!text || text.length > 140) continue;
    if (!/^(?:Forked from\b|分支自|派生自|分叉自|复刻自|復刻自)/i.test(text)) continue;
    const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
    if (!r || r.height < 18 || r.height > 48 || r.top < 16 || r.bottom > 128) continue;
    if (best === null || r.bottom > best) best = r.bottom;
  }
  return best;
}

const RESTRICTED_MODE_BANNER_SELECTOR = [
  '[data-testid*="restricted-mode"]',
  '[data-testid*="workspace-trust"]',
  '[data-testid*="untrusted-workspace"]',
  '[data-testid*="trust-banner"]'
].join(', ');
const RESTRICTED_MODE_TEXT_RE =
  /(?:restricted\s+mode|untrusted\s+workspace|trust\s+(?:this\s+)?(?:folder|workspace)|受限模式|未受信任的工作[区區]|信任(?:此|当前|當前)?(?:文件[夹夾]|工作[区區]))/i;

/** 探测 Antigravity v2.42+ 工作区受限模式（Restricted Mode）顶部告警条底边，避免工作台或 Toast 遮挡 Trust 按钮。 */
export function detectRestrictedModeBannerBottom(doc: ParentNode | null | undefined): number | null {
  if (!doc) return null;
  let best: number | null = null;
  const checkNode = (el: HTMLElement, requireTextMatch: boolean): void => {
    if (el.closest?.('[id^="agy-prism-"]')) return;
    if (requireTextMatch) {
      const text = (el.textContent || '').trim();
      if (!text || text.length > 260 || !RESTRICTED_MODE_TEXT_RE.test(text)) return;
    }
    const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
    if (!r) {
      if (best === null || 84 > best) best = 84;
      return;
    }
    if (r.width <= 0 || r.height < 18 || r.height > 96 || r.top < 12 || r.bottom > 180) return;
    if (best === null || r.bottom > best) best = r.bottom;
  };
  for (const el of safeQueryAll<HTMLElement>(doc, RESTRICTED_MODE_BANNER_SELECTOR)) {
    checkNode(el, false);
  }
  for (const el of safeQueryAll<HTMLElement>(doc, 'main [role="alert"], main [role="status"], [data-testid="conversation-view"] [role="alert"], [data-testid="conversation-view"] [role="status"]')) {
    checkNode(el, true);
  }
  return best;
}

/** 生成只读宿主兼容性快照，供诊断与自动化契约回归使用 */
export function probeHostCompatSnapshot(doc: ParentNode | null | undefined): HostCompatSnapshot {
  const keys = Object.keys(HOST_SELECTORS) as HostSelectorKey[];
  const entries: HostCompatProbeEntry[] = keys.map((key) => {
    const hit = queryHostSelector(doc, key, false);
    const all = hit ? queryAllHostSelector(doc, key, false) : [];
    return {
      id: key,
      matched: Boolean(hit),
      tier: hit ? hit.tier : 'none',
      count: all.length
    };
  });
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  return {
    probedAtMs: Date.now(),
    entries,
    matchedCount: entries.filter((e) => e.matched).length,
    totalCount: entries.length,
    hasForkedBanner: Boolean(detectForkedBannerBottom(doc) !== null),
    hasCustomWindowControls: Boolean(byId.get('customWindowControls')?.matched),
    hasNativeContextIndicator: (() => {
      const hit = queryHostSelector<HTMLElement>(doc, 'nativeContextIndicator', false);
      if (!hit) return false;
      const r = typeof hit.element.getBoundingClientRect === 'function' ? hit.element.getBoundingClientRect() : null;
      return !r || (r.width > 0 && r.height > 0);
    })(),
    hasNativeModelIcon: Boolean(byId.get('modelSelectorIcon')?.matched),
    hasPluginRowGroup: Boolean(byId.get('sidebarPluginRow')?.matched),
    hasNativeScrollTop: Boolean(byId.get('scrollTopButton')?.matched)
  };
}

const NON_PROJECT_HEADER_ID_RE =
  /^(?:(?:__unassigned__|unassigned|no[-_]?project|ungrouped|pinned|starred|archived|working|inbox|recent|today|yesterday|older|this[-_]?week|last[-_]?7[-_]?days|running|waiting|idle|error|stalled|remote|remotes|computer|computers|device|devices|paired|paired[-_]?computers?|paired[-_]?devices?|machine|machines|remote[-_]?control|remote[-_]?hosts?)$|(?:status|date|time|group|remote|computer|device|machine|paired)[-_:])/i;
const REMOTE_ITEM_TYPE_RE = /(?:remote|computer|device|machine|paired)/i;
const FORBIDDEN_HOST_PROJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** 从宿主原生侧栏虚拟列表只读提取的项目标题与活跃项目键集合。 */
export interface ExtractedHostSidebarProjects {
  labels: Record<string, string>;
  projectKeys: string[];
}

/**
 * 只读提取宿主原生侧栏虚拟列表中的项目标题与活跃项目键（不依赖当前视口是否渲染分组头），
 * 支持透出新建且尚无会话的 0 会话项目，同时排除时间/状态/置顶/未归属等非项目分组头。
 */
export function extractHostSidebarProjects(
  doc: ParentNode | null | undefined = typeof document !== 'undefined' ? document : null
): ExtractedHostSidebarProjects {
  const labels: Record<string, string> = Object.create(null);
  const projectKeys: string[] = [];
  const seenKeys = new Set<string>();
  if (!doc || typeof doc.querySelectorAll !== 'function') return { labels, projectKeys };

  const seeds = new Set<HTMLElement>();
  for (const container of doc.querySelectorAll<HTMLElement>('[data-testid="conversation-list-sidebar"], [data-sidebar-scroll-container="true"]')) {
    seeds.add(container);
    const row = container.querySelector<HTMLElement>('[data-testid="conversation-row-sidebar"]');
    if (row) seeds.add(row);
    // 所有项目折叠或仅有 0 会话空项目时无对话行 DOM，补采一个非插件子元素以触达虚拟列表 Fiber。
    if (!row && typeof container.querySelectorAll === 'function') {
      for (const candidate of container.querySelectorAll<HTMLElement>('[data-index], [role="listitem"], [data-testid*="project"], button')) {
        if (!candidate.closest?.('[id^="agy-prism-"]')) {
          seeds.add(candidate);
          break;
        }
      }
    }
  }
  if (seeds.size === 0 && typeof doc.querySelector === 'function') {
    const fallbackRow = doc.querySelector<HTMLElement>('[data-testid="conversation-row-sidebar"]');
    if (fallbackRow) seeds.add(fallbackRow);
  }

  for (const element of seeds) {
    const fiberKey = Object.keys(element).find((name) => name.startsWith('__reactFiber$') || name.startsWith('__reactInternalInstance$'));
    let fiber = fiberKey ? (element as unknown as Record<string, unknown>)[fiberKey] as Record<string, unknown> | null : null;
    for (let depth = 0; fiber && depth < 30; depth++) {
      const items = (fiber.memoizedProps as { items?: unknown } | undefined)?.items;
      if (Array.isArray(items)) {
        for (const item of items) {
          if (!item || typeof item !== 'object') continue;
          const rec = item as Record<string, unknown>;
          const itemType = typeof rec.type === 'string' ? rec.type.toLowerCase() : '';
          if (
            itemType === 'conversation' ||
            itemType === 'session' ||
            itemType === 'item' ||
            itemType === 'row' ||
            REMOTE_ITEM_TYPE_RE.test(itemType)
          ) {
            continue;
          }
          if (
            rec.isRemote === true ||
            Boolean(rec.remoteHost || rec.deviceId || rec.machineId || rec.computerId || rec.remoteControl)
          ) {
            continue;
          }
          const rawId = typeof rec.id === 'string' ? rec.id.trim() : '';
          const isExplicitProjectType =
            itemType === 'project'
            || itemType === 'project-header'
            || itemType === 'project_header'
            || itemType === 'workspace';
          const hasConversationMarker = Boolean(rec.conversationId || rec.cascadeId);
          // 排除带普通 id（非 header- 前缀）的行项，避免把会话标题误写入项目名映射；
          // 仅在显式声明为项目类型且不含会话标识时放行裸项目 ID。
          if (rawId && !rawId.startsWith('header-') && (!isExplicitProjectType || hasConversationMarker)) continue;
          const explicitProjectId = typeof rec.projectId === 'string' ? rec.projectId.trim() : '';
          const rawKey =
            explicitProjectId
            || (rawId.startsWith('header-') ? rawId.slice(7).trim() : (isExplicitProjectType ? rawId : ''));
          if (!rawKey || FORBIDDEN_HOST_PROJECT_KEYS.has(rawKey)) continue;
          const id = normalizeUuidProjectKey(rawKey);
          if (!id || FORBIDDEN_HOST_PROJECT_KEYS.has(id)) continue;
          const label = (
            typeof rec.label === 'string'
              ? rec.label
              : typeof rec.name === 'string'
                ? rec.name
                : typeof rec.title === 'string'
                  ? rec.title
                  : ''
          ).trim();
          if (label) {
            labels[rawKey] = label;
            if (id !== rawKey) labels[id] = label;
          }
          const isRealProject =
            !NON_PROJECT_HEADER_ID_RE.test(id)
            && (UUID_PROJECT_KEY_RE.test(id) || Boolean(explicitProjectId) || isExplicitProjectType || isPathLikeProjectKey(id));
          if (isRealProject && !seenKeys.has(id)) {
            seenKeys.add(id);
            projectKeys.push(id);
          }
        }
      }
      fiber = fiber.return as Record<string, unknown> | null;
    }
  }
  return { labels, projectKeys };
}
