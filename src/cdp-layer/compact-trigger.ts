// 原生 /compact 斜杠命令安全触发器
// 根因说明：Antigravity 宿主仅在编辑器内存在原生 ContextScopeItemMention 节点（data-uri="slashCommand:compact"）时，
// 才会将提交识别为原生 /compact 命令；纯文本 "/compact" 会被当作普通消息发给模型。
// 且宿主 Typeahead 菜单项的点击回调（selectAndClose）绑定在 role="option" 的内层子元素上，直接对外层 click() 不会冒泡向下触发。

import { cdpT } from '../i18n/cdp-i18n.js';
import { buildHostSelector } from './host-selectors.js';
import { findLexicalCommand as lookupLexicalCommand, type LexicalEditorElement } from './composer-utils.js';

export interface CompactTriggerResult {
  ok: boolean;
  message: string;
  typeaheadFound?: boolean;
  pillCreated?: boolean;
  sendBtnReady?: boolean;
  restoredEmpty?: boolean;
  activationMethod?: string;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function cleanEditorText(editor: HTMLElement): string {
  return (editor.textContent || '').replace(/\u200b/g, '').trim();
}

const EXCLUDED_COMPOSER_ANCESTOR_SELECTOR = `[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"], ${buildHostSelector('floatingComposer')}, [role="dialog"], dialog[open]`;

function isSidePanelElement(el: HTMLElement | null): boolean {
  return Boolean(el?.closest(EXCLUDED_COMPOSER_ANCESTOR_SELECTOR));
}

function isElementVisible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/** 定位主对话 Lexical 编辑器及外层 Composer 容器（严格排除侧边追问面板 / 子代理面板） */
export function findMainComposerAndEditor(scopeEl: HTMLElement | null): {
  composer: HTMLElement | null;
  editor: HTMLElement | null;
} {
  const scopeBox =
    scopeEl?.closest<HTMLElement>('[data-testid="agent-input-box"]') ||
    scopeEl?.closest<HTMLElement>('.surface-composer-card, .surface-composer') ||
    null;

  const boxCandidates = Array.from(
    document.querySelectorAll<HTMLElement>('[data-testid="agent-input-box"], .surface-composer-card')
  ).filter((el) => !isSidePanelElement(el));

  const visibleBox = boxCandidates.find((el) => isElementVisible(el)) || boxCandidates[0] || null;
  const rawComposer = (scopeBox && !isSidePanelElement(scopeBox) ? scopeBox : null) || visibleBox;
  const composer =
    rawComposer?.closest<HTMLElement>('[data-testid="agent-input-box"]') || rawComposer || null;

  const editorSelectors = [
    '[data-lexical-editor="true"][contenteditable="true"]',
    '[data-lexical-editor="true"]',
    '[contenteditable="true"][role="combobox"]',
    '[contenteditable="true"][role="textbox"]',
    '[contenteditable="true"]'
  ].join(', ');

  const editor =
    composer?.querySelector<HTMLElement>(editorSelectors) ||
    Array.from(document.querySelectorAll<HTMLElement>(editorSelectors)).find(
      (el) => !isSidePanelElement(el) && isElementVisible(el)
    ) ||
    Array.from(document.querySelectorAll<HTMLElement>(editorSelectors)).find(
      (el) => !isSidePanelElement(el)
    ) ||
    null;

  return { composer, editor };
}

/** 检测编辑器内是否已生成原生的 /compact SlashCommand Mention 实体节点 */
export function hasCompactSlashPill(editor: HTMLElement): boolean {
  if (editor.querySelector('[data-uri="slashCommand:compact"]')) {
    return true;
  }

  // 兜底检查 Lexical EditorState JSON，防止未来版本调整 data-uri 属性名
  const lex = (editor as LexicalEditorElement).__lexicalEditor;
  const json = lex?.getEditorState?.()?.toJSON?.();
  if (!json || typeof json !== 'object') return false;

  const stack: unknown[] = [json];
  let visited = 0;
  while (stack.length > 0 && visited < 200) {
    visited++;
    const node = stack.pop();
    if (!node || typeof node !== 'object') continue;
    const rec = node as Record<string, unknown>;
    if (rec.type === 'contextScopeItemMention') {
      const data = rec.data as Record<string, unknown> | undefined;
      const mentionText = String(data?.mentionText || '').trim().toLowerCase();
      const rawData = String(data?.data || '');
      if (
        mentionText === 'compact' ||
        (rawData.includes('slashCommand') && rawData.toLowerCase().includes('"compact"'))
      ) {
        return true;
      }
    }
    if (Array.isArray(rec.children)) {
      for (const child of rec.children) stack.push(child);
    }
    if (rec.root && typeof rec.root === 'object') {
      stack.push(rec.root);
    }
  }
  return false;
}

function dispatchLexicalCommand(editor: HTMLElement, commandType: string, payload: unknown): boolean {
  const lex = (editor as LexicalEditorElement).__lexicalEditor;
  if (!lex || typeof lex.dispatchCommand !== 'function') return false;
  const cmd = lookupLexicalCommand(lex, commandType);
  if (cmd === undefined) return false;
  try {
    lex.dispatchCommand(cmd, payload);
    return true;
  } catch {
    return false;
  }
}

/** 安全清空 Lexical 编辑器（优先走 Lexical 原生 CLEAR_EDITOR_COMMAND，避免 execCommand 删不干净） */
export async function clearLexicalEditor(editor: HTMLElement): Promise<boolean> {
  if (dispatchLexicalCommand(editor, 'CLEAR_EDITOR_COMMAND', undefined)) {
    await waitMs(80);
    if (!hasCompactSlashPill(editor) && cleanEditorText(editor) === '') {
      return true;
    }
  }

  const lex = (editor as LexicalEditorElement).__lexicalEditor;
  if (lex?.update && lex.getEditorState) {
    try {
      lex.update(() => {
        const root = lex.getEditorState?.()?._nodeMap?.get('root');
        if (root && typeof root.clear === 'function') {
          root.clear();
        }
      });
      await waitMs(80);
      if (!hasCompactSlashPill(editor) && cleanEditorText(editor) === '') {
        return true;
      }
    } catch {
      // 继续兜底回退
    }
  }

  try {
    editor.focus();
    await waitMs(25);
    document.execCommand?.('selectAll', false);
    document.execCommand?.('delete', false);
    await waitMs(70);
  } catch {
    // 忽略兜底异常
  }

  return !hasCompactSlashPill(editor) && cleanEditorText(editor) === '';
}

function placeCaretAtEnd(editor: HTMLElement): void {
  try {
    const sel = window.getSelection?.();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  } catch {
    // 忽略选区初始化异常
  }
}

/** 稳健向 Antigravity Lexical 编辑器异步写入文本（先等聚焦落位再单次写入，绝不重复叠写） */
export async function insertTextIntoLexicalEditor(
  editor: HTMLElement,
  text: string,
  mode: 'append' | 'replace_if_empty' = 'append'
): Promise<{ ok: boolean; skippedForDraft?: boolean }> {
  const existing = cleanEditorText(editor);
  const needle = text.trim();
  if (mode === 'replace_if_empty' && existing.length > 0 && existing !== needle) {
    return { ok: false, skippedForDraft: true };
  }
  if (mode === 'replace_if_empty' && existing === needle) {
    return { ok: true };
  }

  editor.focus();
  await waitMs(35);
  placeCaretAtEnd(editor);

  const beforeLen = existing.length;
  const verifyWritten = () => {
    const nowText = cleanEditorText(editor);
    return (
      nowText.includes(needle) &&
      (mode === 'replace_if_empty' || nowText.length >= beforeLen + needle.length)
    );
  };

  // 路径 1：document.execCommand('insertText')（Lexical 同步接管且稳定触发斜杠 Typeahead）
  try {
    document.execCommand('insertText', false, text);
    await waitMs(70);
    if (verifyWritten()) return { ok: true };
  } catch {
    // 继续下一回退
  }

  // 路径 2：模拟 DataTransfer 粘贴事件
  try {
    if (typeof ClipboardEvent === 'function' && typeof DataTransfer === 'function') {
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      editor.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
      );
      await waitMs(70);
      if (verifyWritten()) return { ok: true };
    }
  } catch {
    // 继续下一回退
  }

  // 路径 3：标准 beforeinput(insertText)
  try {
    editor.dispatchEvent(
      new InputEvent('beforeinput', {
        bubbles: true,
        cancelable: true,
        data: text,
        inputType: 'insertText'
      })
    );
    await waitMs(70);
    if (verifyWritten()) return { ok: true };
  } catch {
    // 忽略
  }

  return { ok: verifyWritten() };
}

function scoreCompactOption(el: HTMLElement): number {
  if (
    el.getAttribute('aria-disabled') === 'true' ||
    el.matches?.('[data-testid="menu-category-row"]')
  ) {
    return 0;
  }
  if (!isElementVisible(el)) return 0;

  // 系统内置 /compact 专属图标（最高优先级，先于英文文案判断以兼容 Antigravity 原生中文菜单）
  if (el.querySelector('svg[data-symbol-name="collapse_all"]')) {
    return 100;
  }

  const rawText = (el.textContent || '').replace(/\u200b/g, '').trim();
  const lower = rawText.toLowerCase();
  const hasCompactKeyword =
    lower.includes('compact') || /(?:压缩|壓縮)(?:对话|会话|上下文|對話|會話)?/.test(rawText);
  if (!hasCompactKeyword) return 0;

  const labelEl = el.querySelector<HTMLElement>('[data-testid="menu-option-label"]');
  const labelText = (labelEl?.textContent || '').trim().toLowerCase();
  if (labelText === 'compact' || labelText === '/compact' || /^(?:压缩|壓縮)(?:对话|会话|上下文|對話|會話)?$/.test(labelText)) {
    return 95;
  }

  // 精确匹配直接或内层标题文本节点（避免与后续描述文本紧贴无空格拼接时失效）
  for (const child of Array.from(el.querySelectorAll<HTMLElement>('span, div, p'))) {
    if (child.children.length > 0) continue;
    const t = (child.textContent || '').trim().toLowerCase();
    if (t === 'compact' || t === '/compact' || /^(?:压缩|壓縮)(?:对话|会话|上下文|對話|會話)?$/.test(t)) {
      return 90;
    }
  }

  // 兼容名称与描述紧邻无空格拼接（如 "compactCompact the conversation now..." 或 "压缩对话压缩当前上下文"）
  if (
    /^\/?compact(?:[\s·\-:(\u4e00-\u9fa5]|compact\b|$)/i.test(rawText) ||
    /^(?:\/?压缩|\/?壓縮)(?:对话|会话|上下文|對話|會話)?/.test(rawText)
  ) {
    return 80;
  }

  return 0;
}

/** 在原生斜杠 Typeahead 菜单中精准定位系统 compact 选项 */
export function findCompactTypeaheadOption(): HTMLElement | null {
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-mention-menu] [role="option"], [id^="typeahead-item-"][role="option"], [role="option"], [role="menuitem"]'
    )
  );
  let bestEl: HTMLElement | null = null;
  let bestScore = 0;
  for (const el of candidates) {
    const score = scoreCompactOption(el);
    if (score > bestScore) {
      bestScore = score;
      bestEl = el;
    }
  }
  return bestEl;
}

function hasReactClickOrMouseDownHandler(el: Element): boolean {
  const rec = el as unknown as Record<string, unknown>;
  const propKey = Object.keys(rec).find((k) => k.startsWith('__reactProps$'));
  if (!propKey) return false;
  const props = rec[propKey] as Record<string, unknown> | null;
  if (!props || typeof props !== 'object') return false;
  return typeof props.onClick === 'function' || typeof props.onMouseDown === 'function';
}

/** 定位菜单项内真正绑定 selectAndClose 点击回调的子元素（GJb 位于 role="option" 内层） */
export function findInteractiveOptionTarget(optionEl: HTMLElement): HTMLElement {
  const descendants = Array.from(optionEl.querySelectorAll<HTMLElement>('*'));
  const reactTarget = descendants.find((el) => hasReactClickOrMouseDownHandler(el));
  if (reactTarget) return reactTarget;

  if (hasReactClickOrMouseDownHandler(optionEl)) return optionEl;

  const styledChild = optionEl.querySelector<HTMLElement>('.cursor-pointer, button, [tabindex]');
  if (styledChild) return styledChild;

  const firstChild = optionEl.firstElementChild;
  if (firstChild instanceof HTMLElement) return firstChild;

  return optionEl;
}

function dispatchKey(target: HTMLElement, key: 'Enter' | 'Tab', keyCode: number): KeyboardEvent {
  const init: KeyboardEventInit = {
    key,
    code: key,
    keyCode,
    which: keyCode,
    bubbles: true,
    cancelable: true
  };
  const down = new KeyboardEvent('keydown', init);
  target.dispatchEvent(down);
  target.dispatchEvent(new KeyboardEvent('keypress', init));
  target.dispatchEvent(new KeyboardEvent('keyup', init));
  return down;
}

function dispatchMouseClickSequence(target: HTMLElement): void {
  const init: MouseEventInit = { bubbles: true, cancelable: true, button: 0, buttons: 1 };
  if (typeof PointerEvent === 'function') {
    target.dispatchEvent(new PointerEvent('pointerdown', init));
  }
  target.dispatchEvent(new MouseEvent('mousedown', init));
  if (typeof PointerEvent === 'function') {
    target.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }));
  }
  target.dispatchEvent(new MouseEvent('mouseup', { ...init, buttons: 0 }));
  target.click();
}

/** 渐进激活斜杠菜单中的 compact 项，并逐级核验编辑器内是否真正生成原生 slashCommand:compact Pill */
async function activateCompactOption(
  editor: HTMLElement,
  optionEl: HTMLElement
): Promise<{ pillCreated: boolean; method?: string }> {
  const target = findInteractiveOptionTarget(optionEl);

  // 路径 1：点击内层真正绑定回调的交互子元素
  dispatchMouseClickSequence(target);
  await waitMs(110);
  if (hasCompactSlashPill(editor)) {
    return { pillCreated: true, method: 'inner_click' };
  }

  // 若内层子元素与外层不同且菜单仍在，再补点外层兼容潜在 DOM 结构变更
  if (target !== optionEl && optionEl.isConnected) {
    dispatchMouseClickSequence(optionEl);
    await waitMs(100);
    if (hasCompactSlashPill(editor)) {
      return { pillCreated: true, method: 'option_click' };
    }
  }

  // 路径 2：确保菜单仍在且 compact 项处于高亮选中态（aria-selected="true"）后，通过 Enter / Tab 确认选中
  const liveOpt = findCompactTypeaheadOption();
  if (!liveOpt) {
    return { pillCreated: hasCompactSlashPill(editor) };
  }

  if (liveOpt.getAttribute('aria-selected') !== 'true') {
    const hoverTarget = findInteractiveOptionTarget(liveOpt);
    if (typeof PointerEvent === 'function') {
      hoverTarget.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
      hoverTarget.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }));
    }
    hoverTarget.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    hoverTarget.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    hoverTarget.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }));
    await waitMs(70);
  }

  if (liveOpt.isConnected && liveOpt.getAttribute('aria-selected') === 'true') {
    editor.focus();
    const enterEv = dispatchKey(editor, 'Enter', 13);
    await waitMs(110);
    if (hasCompactSlashPill(editor)) {
      return { pillCreated: true, method: 'dom_enter' };
    }

    // 路径 3：若合成 KeyboardEvent 未进入 Lexical Typeahead 优先级队列，直接通过 Lexical KEY_ENTER_COMMAND 选中菜单项
    if (findCompactTypeaheadOption()?.getAttribute('aria-selected') === 'true') {
      dispatchLexicalCommand(editor, 'KEY_ENTER_COMMAND', enterEv);
      await waitMs(110);
      if (hasCompactSlashPill(editor)) {
        return { pillCreated: true, method: 'lexical_enter' };
      }
    }

    // 路径 4：Tab 键兜底选中 Typeahead
    if (findCompactTypeaheadOption()?.getAttribute('aria-selected') === 'true') {
      const tabEv = dispatchKey(editor, 'Tab', 9);
      await waitMs(100);
      if (hasCompactSlashPill(editor)) {
        return { pillCreated: true, method: 'dom_tab' };
      }
      if (findCompactTypeaheadOption()?.getAttribute('aria-selected') === 'true') {
        dispatchLexicalCommand(editor, 'KEY_TAB_COMMAND', tabEv);
        await waitMs(100);
        if (hasCompactSlashPill(editor)) {
          return { pillCreated: true, method: 'lexical_tab' };
        }
      }
    }
  }

  return { pillCreated: hasCompactSlashPill(editor) };
}

function findEnabledSendBtn(composer: HTMLElement | null): HTMLButtonElement | null {
  const btnSelectors = [
    'button[data-testid="send-button"]',
    'button[data-testid="input-send-button"]',
    '[data-testid="agent-input-box"] button[type="submit"]',
    'button[aria-label*="Send"]',
    'button[aria-label*="发送"]',
    'button[aria-label*="傳送"]',
    'button[aria-label*="提交"]'
  ].join(', ');
  const btns = Array.from((composer || document).querySelectorAll<HTMLButtonElement>(btnSelectors));
  return (
    btns.find((b) => {
      if (b.disabled || b.getAttribute('aria-disabled') === 'true') return false;
      return isElementVisible(b);
    }) || null
  );
}

let compactInFlight = false;

/**
 * 彻底修复的安全 /compact 触发器：
 * 1. 绝不覆盖用户未发送草稿，带防重入锁避免连点叠写；
 * 2. 通过真实 Lexical 输入唤起原生斜杠菜单，精准激活内层可点击项（或菜单高亮确认）生成原生 slashCommand:compact 实体节点；
 * 3. 严格门禁：必须验证原生 slashCommand:compact 实体节点已生成后才允许提交，绝不再把纯文本 "/compact" 误发给模型！
 */
export async function triggerSafeCompact(
  scopeEl: HTMLElement | null,
  options?: { dryRun?: boolean; onStatus?: (msg: string) => void }
): Promise<CompactTriggerResult> {
  if (compactInFlight) {
    return { ok: false, message: cdpT('正在执行上下文压缩，请稍候…', 'Compacting context, please wait...') };
  }
  compactInFlight = true;
  try {
    return await runSafeCompactInternal(scopeEl, options);
  } finally {
    compactInFlight = false;
  }
}

async function runSafeCompactInternal(
  scopeEl: HTMLElement | null,
  options?: { dryRun?: boolean; onStatus?: (msg: string) => void }
): Promise<CompactTriggerResult> {
  const { composer, editor } = findMainComposerAndEditor(scopeEl);

  if (!editor) {
    navigator.clipboard?.writeText('/compact').catch(() => {});
    return { ok: false, message: cdpT('未定位到主对话输入框，已复制 /compact 到剪贴板', 'Main chat input not found; copied /compact to clipboard') };
  }

  let pillCreated = hasCompactSlashPill(editor);
  let typeaheadFound = false;
  let activationMethod: string | undefined;

  if (!pillCreated) {
    const existing = cleanEditorText(editor);
    if (existing.length > 0 && existing !== '/compact') {
      navigator.clipboard?.writeText('/compact').catch(() => {});
      return { ok: false, message: cdpT('输入框已有草稿未覆盖，已复制 /compact', 'Composer already has a draft; copied /compact to clipboard') };
    }

    if (existing !== '/compact') {
      const wrote = await insertTextIntoLexicalEditor(editor, '/compact', 'replace_if_empty');
      if (!wrote.ok) {
        navigator.clipboard?.writeText('/compact').catch(() => {});
        return { ok: false, message: cdpT('编辑器未接受自动写入，已复制 /compact，请粘贴发送', 'Editor rejected auto-insert; copied /compact — paste to send') };
      }
    } else {
      // 输入框已有纯文本 /compact 但菜单可能未开启：先聚焦光标置尾；若未弹菜单则清空重写一次以激活 Typeahead
      editor.focus();
      await waitMs(35);
      placeCaretAtEnd(editor);
      await waitMs(120);
      if (!findCompactTypeaheadOption()) {
        await clearLexicalEditor(editor);
        const rewrote = await insertTextIntoLexicalEditor(editor, '/compact', 'replace_if_empty');
        if (!rewrote.ok) {
          navigator.clipboard?.writeText('/compact').catch(() => {});
          return { ok: false, message: cdpT('无法激活斜杠菜单，已复制 /compact，请手动键入 / 选择', 'Unable to open slash menu; copied /compact — type / to select') };
        }
      }
    }

    // 等待原生斜杠 Typeahead 菜单出现并精准匹配 compact 项（最长 ~700ms）
    let compactOption: HTMLElement | null = findCompactTypeaheadOption();
    for (let i = 0; i < 10 && !compactOption; i++) {
      await waitMs(70);
      compactOption = findCompactTypeaheadOption();
    }

    if (compactOption) {
      typeaheadFound = true;
      const activated = await activateCompactOption(editor, compactOption);
      pillCreated = activated.pillCreated;
      activationMethod = activated.method;
    }
  } else {
    typeaheadFound = true;
    activationMethod = 'existing_pill';
  }

  // dryRun 仅用于自测：验证原生 slashCommand:compact 节点生成与发送按钮就绪，然后彻底清空复原绝不提交
  if (options?.dryRun) {
    let sendBtnReady = false;
    if (pillCreated) {
      for (let i = 0; i < 6; i++) {
        if (findEnabledSendBtn(composer)) {
          sendBtnReady = true;
          break;
        }
        await waitMs(60);
      }
    }
    const restoredEmpty = await clearLexicalEditor(editor);
    editor.blur();
    return {
      ok: pillCreated && restoredEmpty,
      message:
        pillCreated && restoredEmpty
          ? cdpT(`dryRun 成功生成原生 /compact 指令（${activationMethod || 'unknown'}）且已清空复原`, `dryRun created native /compact command (${activationMethod || 'unknown'}) and restored empty`)
          : !pillCreated
            ? cdpT(`dryRun 未能生成原生 /compact 实体节点（typeaheadFound=${typeaheadFound}）`, `dryRun failed to create native /compact mention (typeaheadFound=${typeaheadFound})`)
            : cdpT('dryRun 生成成功但编辑器未清空复原', 'dryRun succeeded but editor was not cleared'),
      typeaheadFound,
      pillCreated,
      sendBtnReady,
      restoredEmpty,
      activationMethod
    };
  }

  // 严格安全门禁：未生成原生 slashCommand:compact Pill 时绝不点击发送，彻底杜绝纯文本 /compact 误发给模型！
  if (!pillCreated || !hasCompactSlashPill(editor)) {
    const message = typeaheadFound
      ? cdpT('已展开斜杠菜单但未能自动选中原生 compact，请直接在菜单中点选 compact 执行压缩', 'Slash menu opened but could not auto-select compact; click compact in the menu to run')
      : cdpT('已填入 /compact 但未检测到原生斜杠菜单，请键入 / 并点选 compact 执行压缩', 'Inserted /compact but native slash menu was not detected; type / and pick compact');
    options?.onStatus?.(message);
    return {
      ok: false,
      message,
      typeaheadFound,
      pillCreated: false,
      sendBtnReady: false
    };
  }

  // 等待原生斜杠菜单收起（防止菜单截获后续提交动作）
  for (let i = 0; i < 5; i++) {
    if (!findCompactTypeaheadOption()) break;
    await waitMs(50);
  }

  // 等待原生发送按钮解锁并提交（仅在确认原生 Pill 仍存在时提交）
  for (let i = 0; i < 14; i++) {
    if (!hasCompactSlashPill(editor) && cleanEditorText(editor) === '') {
      const msg = cdpT('已触发原生 /compact 上下文压缩', 'Triggered native /compact context compaction');
      options?.onStatus?.(msg);
      return {
        ok: true,
        message: msg,
        typeaheadFound,
        pillCreated: true,
        sendBtnReady: true,
        activationMethod
      };
    }

    const sendBtn = findEnabledSendBtn(composer);
    if (sendBtn && hasCompactSlashPill(editor)) {
      sendBtn.click();
      await waitMs(180);

      // 若点击按钮后 Pill 仍在（且菜单已关闭），补发一次 Enter 提交
      if (hasCompactSlashPill(editor) && !findCompactTypeaheadOption()) {
        editor.focus();
        const enterEv = dispatchKey(editor, 'Enter', 13);
        await waitMs(140);
        if (hasCompactSlashPill(editor) && !findCompactTypeaheadOption()) {
          dispatchLexicalCommand(editor, 'KEY_ENTER_COMMAND', enterEv);
          await waitMs(140);
        }
      }

      if (!hasCompactSlashPill(editor)) {
        const msg = cdpT('已触发原生 /compact 上下文压缩', 'Triggered native /compact context compaction');
        options?.onStatus?.(msg);
        return {
          ok: true,
          message: msg,
          typeaheadFound,
          pillCreated: true,
          sendBtnReady: true,
          activationMethod
        };
      }
      break;
    }

    await waitMs(80);
  }

  // 原生 Pill 已就位但当前不可发送（例如会话正忙/加载中），保留已生成的原生指令提示用户
  const pendingMsg = cdpT('已插入原生 /compact 指令，请待当前会话就绪后点击发送', 'Inserted native /compact command; click Send once the chat is ready');
  options?.onStatus?.(pendingMsg);
  return {
    ok: false,
    message: pendingMsg,
    typeaheadFound,
    pillCreated: true,
    sendBtnReady: false,
    activationMethod
  };
}
