import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let importId = 0;
async function importTs(path) {
  const result = await build({ entryPoints: [join(ROOT, path)], bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}#${++importId}`);
}
const names = ['dom-turbo', 'draft-queue', 'prompt-snippets', 'quote-tray'];
const [dom, draft, snippets, quote] = await Promise.all(names.map((name) => importTs(`src/cdp-layer/${name}.ts`)));

// 注入独立时钟，不替换全局计时器，也不依赖真实等待或机器速度。
function harness(t, options = {}) {
  let now = 1000;
  let serial = 0;
  const timers = new Map();
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  const store = new draft.DraftQueueStore({
    storage, conversationId: 'a', now: () => now,
    setTimeout: (fn, delay) => { const id = ++serial; timers.set(id, { at: now + delay, fn }); return id; },
    clearTimeout: (id) => timers.delete(id), ...options,
  });
  t.after(() => store.dispose());
  const tick = (ms) => {
    const end = now + ms;
    for (;;) {
      const next = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
      if (!next) break;
      now = next[1].at;
      timers.delete(next[0]);
      next[1].fn();
    }
    now = end;
  };
  return { store, storage, values, timers, tick, now: () => now };
}
const metrics = (scrollTop, isUserIntent = true, scrollHeight = 2000) => ({ scrollTop, scrollHeight, clientHeight: 500, isUserIntent });

test('ScrollAnchorGuard: upward lock, streaming restoration, user adjustment and bottom unlock', () => {
  const guard = new dom.ScrollAnchorGuard();
  assert.equal(guard.onScroll(metrics(1500)).action, 'none');
  assert.equal(guard.onScroll(metrics(1339)).action, 'locked');
  assert.deepEqual(guard.getState(), { enabled: true, locked: true, anchorScrollTop: 1339, anchorScrollHeight: 2000, suppressedJumpCount: 0 });
  assert.deepEqual(guard.onScroll(metrics(1500, false)), { action: 'restore', restoreScrollTop: 1339 });
  assert.deepEqual(guard.onContentMutated(metrics(2000, false, 2500)), { shouldRestore: true, restoreScrollTop: 1339 });
  assert.equal(guard.getState().suppressedJumpCount, 2);
  assert.equal(guard.onScroll(metrics(1320)).action, 'none');
  assert.equal(guard.getState().anchorScrollTop, 1320);
  assert.equal(guard.onScroll(metrics(1340)).action, 'none');
  assert.equal(guard.getState().anchorScrollTop, 1340);
  assert.deepEqual(guard.onContentMutated(metrics(1364)), { shouldRestore: false });
  assert.equal(guard.onScroll(metrics(1461)).action, 'unlocked');
  assert.equal(guard.getState().anchorScrollTop, null);
});

test('ScrollAnchorGuard: strict thresholds, explicit unlock, disabled state and shortened content', () => {
  const guard = new dom.ScrollAnchorGuard();
  guard.onScroll(metrics(1500));
  assert.equal(guard.onScroll(metrics(1340)).action, 'none');
  guard.onScroll(metrics(1300));
  assert.equal(guard.onScroll(metrics(1460)).action, 'none');
  assert.equal(guard.getState().locked, true);
  // 模拟布局收缩与浏览器夹紧滚动值之间的一次过渡采样。
  assert.deepEqual(guard.onContentMutated(metrics(1460, false, 1000)), { shouldRestore: true, restoreScrollTop: 500 });
  assert.deepEqual(guard.onContentMutated(metrics(500, false, 1000)), { shouldRestore: false });
  guard.jumpToBottom();
  assert.equal(guard.getState().locked, false);
  guard.onScroll(metrics(800));
  guard.setEnabled(false);
  assert.equal(guard.getState().locked, false);
  assert.equal(guard.getState().anchorScrollTop, null);
  assert.equal(guard.onScroll(metrics(300)).action, 'none');
  assert.deepEqual(guard.onContentMutated(metrics(1500)), { shouldRestore: false });
  guard.setEnabled(true);
  assert.equal(guard.onScroll(metrics(200)).action, 'locked');
  guard.reset();
  assert.equal(guard.getState().suppressedJumpCount, 0);
});

// 只实现被测控制器需要的 DOM 能力，属性和父子关系均真实保存，避免空操作假阳性。
class MockElement extends EventTarget {
  constructor(tagName) {
    super(); this.tagName = tagName.toUpperCase(); this.attrs = new Map(); this.children = [];
    this.parentElement = null; this.open = false; this.textContent = ''; this.scrollHeight = 0;
  }
  get isConnected() { return true; }
  getAttribute(name) { return this.attrs.get(name) ?? null; }
  setAttribute(name, value) { this.attrs.set(name, String(value)); }
  removeAttribute(name) { this.attrs.delete(name); }
  appendChild(child) { child.parentElement = this; this.children.push(child); return child; }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((child) => child !== this); this.parentElement = null; }
  contains(other) { return this === other || this.children.some((child) => child.contains(other)); }
  closest() { return null; }
  querySelector() { return null; }
  querySelectorAll(selector) {
    assert.match(selector, /^details, pre,/);
    return this.children.flatMap((child) => [child, ...child.querySelectorAll(selector)]).filter((child) => ['DETAILS', 'PRE'].includes(child.tagName));
  }
}
function domFixture(t, options = {}) {
  const doc = new EventTarget();
  doc.documentElement = new MockElement('html');
  doc.head = doc.documentElement.appendChild(new MockElement('head'));
  doc.body = doc.documentElement.appendChild(new MockElement('body'));
  doc.createElement = (tag) => new MockElement(tag);
  const turns = Array.from({ length: 8 }, () => doc.body.appendChild(new MockElement('article')));
  const cards = turns.map((turn) => turn.appendChild(new MockElement('details')));
  cards[0].open = true; cards[2].open = true;
  const controller = new dom.DomTurboController({ document: doc, findTurnElements: () => turns, antiScrollJumpEnabled: false, ...options });
  t.after(() => controller.dispose());
  return { doc, turns, cards, controller };
}
function assertClean({ doc, turns, cards }) {
  for (const node of [...turns, ...cards, doc.documentElement]) assert.equal(node.attrs.size, 0);
  assert.equal(doc.head.children.length, 0);
  assert.equal(doc.body.children.length, 8);
  assert.deepEqual(cards.map((card) => card.open), [true, false, true, false, false, false, false, false]);
}
function assertHostCssSafe(css) {
  // 按规则体检查，避免把插件自己的浮层布局误判成宿主布局修改。
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = match[1].trim().split(',');
    if (selectors.some((selector) => /^(?:html|body|main|aside)(?=$|[\s.#[:>+~])/i.test(selector.trim()))) {
      assert.doesNotMatch(match[2], /(?:^|;)\s*(?:position|transform|z-index|overflow(?:-[xy])?)\s*:/i, match[1]);
    }
  }
}

test('DOM turbo CSS: containment and low-spec effects never alter host layout', () => {
  const css = dom.buildDomTurboCss({ domTurboEnabled: true, lowSpecNoBlurMode: false });
  for (const rule of ['content-visibility: auto', 'contain-intrinsic-size: auto 240px', 'contain: layout style']) assert.ok(css.includes(rule));
  assertHostCssSafe(css);
  const low = dom.buildDomTurboCss({ domTurboEnabled: false, lowSpecNoBlurMode: true });
  assert.match(low, /backdrop-filter: none !important/);
  assert.doesNotMatch(low, /(?:position|transform|z-index|overflow|display|width|height|margin|padding)\s*:/);
  assertHostCssSafe(low);
  assert.equal(dom.buildDomTurboCss({ domTurboEnabled: false, lowSpecNoBlurMode: false }), '');
});

test('DomTurboController: only history is marked, collapse is reversible, disabling cleans DOM', (t) => {
  const f = domFixture(t);
  assert.deepEqual(f.turns.map((turn) => turn.getAttribute(dom.DOM_TURBO_TURN_ATTR)), ['1', '1', null, null, null, null, null, null]);
  assert.equal(f.doc.head.children[0].id, dom.DOM_TURBO_STYLE_ID);
  assert.equal(f.controller.collapseAllHistoryCards(), 2);
  assert.deepEqual(f.cards.map((card) => card.open), [false, false, true, false, false, false, false, false]);
  assert.deepEqual(f.cards.map((card) => card.getAttribute(dom.DOM_TURBO_FOLD_ATTR)), ['1', '1', null, null, null, null, null, null]);
  assert.equal(f.controller.collapseAllHistoryCards(), 0);
  assert.equal(f.controller.expandAllHistoryCards(), 2);
  assert.deepEqual(f.cards.map((card) => card.open), [true, false, true, false, false, false, false, false]);
  assert.ok(f.cards.every((card) => card.getAttribute(dom.DOM_TURBO_FOLD_ATTR) === null));
  f.controller.collapseAllHistoryCards();
  f.controller.updateOptions({ domTurboEnabled: false });
  assertClean(f);
});

test('DomTurboController: low-spec lifecycle and dispose remove owned attributes and style', (t) => {
  const f = domFixture(t, { lowSpecNoBlurMode: true });
  assert.equal(f.doc.documentElement.getAttribute(dom.LOW_SPEC_ATTR), '1');
  f.controller.collapseAllHistoryCards();
  f.controller.updateOptions({ domTurboEnabled: false, lowSpecNoBlurMode: false });
  assertClean(f);
  f.controller.updateOptions({ domTurboEnabled: true, lowSpecNoBlurMode: true });
  f.controller.collapseAllHistoryCards();
  f.controller.dispose();
  f.controller.dispose();
  assertClean(f);
  f.controller.sync();
  assertClean(f);
});

test('DomTurboController: pre-existing fold attributes are restored exactly', (t) => {
  const f = domFixture(t);
  f.cards[0].setAttribute(dom.DOM_TURBO_FOLD_ATTR, 'original');
  f.controller.collapseAllHistoryCards();
  f.controller.expandAllHistoryCards();
  assert.equal(f.cards[0].getAttribute(dom.DOM_TURBO_FOLD_ATTR), 'original');
  assert.equal(f.cards[0].open, true);
});

test('DraftQueueStore: 500ms trailing debounce and synchronous flush persist latest text', (t) => {
  const { store, storage, tick, timers } = harness(t);
  store.recordInput('a', 'first'); tick(499);
  assert.equal(storage.getItem(draft.DRAFT_STORAGE_KEY), null);
  store.recordInput('a', 'latest'); tick(499);
  assert.equal(storage.getItem(draft.DRAFT_STORAGE_KEY), null);
  tick(1);
  assert.equal(JSON.parse(storage.getItem(draft.DRAFT_STORAGE_KEY)).drafts[0].text, 'latest');
  store.recordInput('a', 'flushed'); store.flushDraftSave();
  assert.equal(JSON.parse(storage.getItem(draft.DRAFT_STORAGE_KEY)).drafts[0].text, 'flushed');
  assert.equal(timers.size, 0);
});

test('DraftQueueStore: strictly retains latest 20 sessions and refreshes LRU position', (t) => {
  const { store, tick, storage } = harness(t);
  for (let i = 0; i < 25; i++) { store.recordInput(`session-${i}`, `draft ${i}`); tick(1); }
  const expected = Array.from({ length: 20 }, (_, i) => `session-${24 - i}`);
  assert.deepEqual(store.listSavedDrafts().map((entry) => entry.conversationId), expected);
  for (let i = 0; i < 5; i++) assert.equal(store.getSavedDraft(`session-${i}`), null);
  store.recordInput('session-5', 'updated'); tick(1);
  store.recordInput('new', 'new draft'); store.flushDraftSave();
  assert.equal(store.getSavedDraft('session-6'), null);
  assert.equal(store.getSavedDraft('session-5').text, 'updated');
  assert.equal(JSON.parse(storage.getItem(draft.DRAFT_STORAGE_KEY)).drafts.length, 20);
});

const secrets = [
  ['-----BEGIN RSA PRIVATE KEY-----\nprivate-material\n-----END RSA PRIVATE KEY-----', 'private-material'],
  ['-----BEGIN PRIVATE KEY-----\npartial-material', 'partial-material'],
  ['Bearer bearer-secret-123', 'bearer-secret-123'], ['Basic dXNlcjpwYXNz', 'dXNlcjpwYXNz'],
  ...['sk-secret123456', 'ghp_secret123456', 'AKIA1234567890ABCDEF', 'AIzaSecret123456789', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature'].map((value) => [value, value]),
  ['https://alice:url-secret@example.test/path', 'url-secret'],
  ['password="password-secret"', 'password-secret'], ['api_key=api-secret', 'api-secret'],
];
for (const [input, secret] of secrets) {
  test(`Draft secret redaction: ${input.split(/[\s=:]/)[0]} (${secret})`, (t) => {
    const safe = draft.redactDraftSecrets(input);
    assert.equal(safe.redacted, true); assert.ok(safe.text.includes('[REDACTED]')); assert.ok(!safe.text.includes(secret));
    const { store, values } = harness(t);
    store.recordInput('a', input); store.flushDraftSave();
    store.enqueue(input, { quoteChips: [{ id: 'chip', kind: 'selection', label: input, content: input, sourcePath: input, createdAtMs: 1, estTokens: 1 }] });
    assert.ok(values.has(draft.DRAFT_STORAGE_KEY)); assert.ok(values.has(draft.QUEUE_STORAGE_KEY));
    for (const serialized of values.values()) assert.ok(!serialized.includes(secret), '持久化边界不得泄露明文');
  });
}

test('DraftQueueStore: IME skips saving and recovery without damaging previous backup', (t) => {
  const { store, tick, timers } = harness(t);
  assert.equal(store.recordInput('a', '拼字', { isComposing: true }), false);
  assert.equal(timers.size, 0); assert.equal(store.getSavedDraft('a'), null);
  store.recordInput('a', '完成'); tick(500);
  store.recordInput('a', '未完成', { isComposing: true });
  assert.equal(store.observeComposerValue('a', '', { reason: 'hydrate', isComposing: true }), null);
  assert.equal(store.getPendingRecovery(), null); assert.equal(store.getSavedDraft('a').text, '完成');
});

for (const reason of ['hydrate', 'switch']) {
  test(`DraftQueueStore: ${reason} recovers immediately, restore/dismiss and intentional send stay distinct`, (t) => {
    const { store, storage, now } = harness(t);
    store.recordInput('a', 'recover me'); store.flushDraftSave();
    assert.deepEqual(store.observeComposerValue('a', '', { reason }), {
      ...store.getSavedDraft('a'), reason, detectedAtMs: now(),
    });
    assert.equal(store.restoreDraft(), 'recover me'); assert.equal(store.getPendingRecovery(), null);
    store.observeComposerValue('a', '', { reason }); store.dismissDraft();
    assert.equal(store.restoreDraft(), null); assert.equal(store.getPendingRecovery(), null);
    assert.deepEqual(JSON.parse(storage.getItem(draft.DRAFT_STORAGE_KEY)).drafts, []);
    store.recordInput('a', 'send me'); store.markIntentionalSend();
    assert.equal(store.observeComposerValue('a', '', { reason }), null);
    assert.equal(store.getSavedDraft('a'), null);
    const reloaded = new draft.DraftQueueStore({ storage, conversationId: 'a' });
    t.after(() => reloaded.dispose());
    assert.equal(reloaded.observeComposerValue('a', '', { reason }), null);
  });
}

test('DraftQueueStore: FIFO editing, movement, deletion and session isolation', (t) => {
  const { store, storage } = harness(t);
  const a = store.enqueue('first'); const other = store.enqueue('other', { conversationId: 'b' }); const b = store.enqueue('second');
  const ids = () => store.getQueue().map((item) => item.id);
  assert.deepEqual(ids(), [a.id, b.id]); assert.equal(store.moveItem(a.id, 'up'), false);
  assert.equal(store.moveItem(b.id, 'up'), true); assert.deepEqual(ids(), [b.id, a.id]);
  assert.equal(store.moveItem(b.id, 'down'), true); assert.deepEqual(ids(), [a.id, b.id]);
  assert.equal(store.moveItem(b.id, 'down'), false);
  assert.equal(store.editItem(a.id, 'edited'), true); assert.equal(store.getQueue()[0].text, 'edited');
  assert.equal(store.editItem(a.id, ''), false); assert.equal(store.removeItem('missing'), false);
  assert.equal(store.removeItem(a.id), true); assert.deepEqual(ids(), [b.id]);
  store.setConversation('b'); assert.deepEqual(ids(), [other.id]);
  assert.equal(store.getQueue('a')[0].text, 'second');
  const reloaded = new draft.DraftQueueStore({ storage, conversationId: 'a' }); t.after(() => reloaded.dispose());
  assert.deepEqual(reloaded.getQueue(), store.getQueue('a'));
});

test('DraftQueueStore: idle must remain stable for 250ms; staged item blocks the next', (t) => {
  const { store, tick } = harness(t); const staged = []; const sent = [];
  const first = store.enqueue('first'); const second = store.enqueue('second');
  const callbacks = { onStage: (item) => staged.push(item), onAutoSend: (item) => sent.push(item) };
  store.onRunStateChanged(false, callbacks); tick(1000); assert.equal(staged.length, 0);
  store.onRunStateChanged(true); tick(249); assert.equal(staged.length, 0);
  store.onRunStateChanged(false); tick(1); assert.equal(staged.length, 0);
  store.onRunStateChanged(true); tick(249); assert.equal(staged.length, 0); tick(1);
  assert.deepEqual(staged.map((item) => [item.id, item.status]), [[first.id, 'staged']]);
  assert.equal(sent.length, 0); assert.equal(store.getQueue().length, 2);
  store.onRunStateChanged(false); store.onRunStateChanged(true); tick(1000);
  assert.equal(staged.length, 1);
  store.confirmStagedSent(first.id); assert.deepEqual(store.getQueue().map((item) => item.id), [second.id]);
  store.onRunStateChanged(false); store.onRunStateChanged(true); tick(250);
  assert.deepEqual(staged.map((item) => item.id), [first.id, second.id]);
});

test('DraftQueueStore: auto-send removes exactly one item per idle dispatch and guards reentry', (t) => {
  const { store, tick } = harness(t, { promptQueueAutoSend: true }); const sent = [];
  const first = store.enqueue('first'); const second = store.enqueue('second');
  store.onRunStateChanged(true, { onStage: () => assert.fail('自动模式不能暂存'), onAutoSend: (item) => { sent.push(item); store.onRunStateChanged(true); } });
  tick(249); assert.equal(sent.length, 0); tick(1);
  assert.deepEqual(sent.map((item) => [item.id, item.status]), [[first.id, 'sent']]);
  tick(10000); assert.equal(sent.length, 1); assert.equal(store.getQueue()[0].id, second.id);
  store.onRunStateChanged(false); store.onRunStateChanged(true); tick(250);
  assert.deepEqual(sent.map((item) => item.id), [first.id, second.id]); assert.deepEqual(store.getQueue(), []);
});

test('DraftQueueStore: rejected handoff retains FIFO and session switch cancels old dispatch', (t) => {
  const { store, tick } = harness(t, { promptQueueAutoSend: true }); const calls = [];
  const first = store.enqueue('first'); store.enqueue('second');
  store.onRunStateChanged(true, { onAutoSend: (item) => { calls.push(item.id); return false; } }); tick(250);
  assert.equal(store.getQueue()[0].id, first.id); assert.equal(store.getQueue()[0].status, 'queued');
  store.onRunStateChanged(true); tick(249); store.setConversation('b'); tick(1000);
  assert.deepEqual(calls, [first.id]);
});

test('DraftQueueStore: dispose clears every pending timer and flushes draft once', (t) => {
  const { store, tick, timers, storage } = harness(t);
  store.recordInput('a', 'pending'); store.enqueue('queued');
  store.onRunStateChanged(true, { onStage: () => assert.fail('销毁后不可派发') });
  assert.equal(timers.size, 2); store.dispose(); assert.equal(timers.size, 0);
  assert.equal(JSON.parse(storage.getItem(draft.DRAFT_STORAGE_KEY)).drafts[0].text, 'pending');
  tick(10000); assert.equal(store.recordInput('a', 'late'), false); assert.equal(store.enqueue('late'), null);
});

test('Prompt snippets: built-ins have valid unique fields', () => {
  const defaults = snippets.DEFAULT_PROMPT_SNIPPETS;
  assert.ok(defaults.length >= 7); assert.equal(new Set(defaults.map((item) => item.id)).size, defaults.length);
  for (const item of defaults) {
    for (const key of ['id', 'trigger', 'title', 'content']) assert.ok(typeof item[key] === 'string' && item[key].trim());
    assert.ok(['global', 'project'].includes(item.scope));
    assert.ok(Array.isArray(item.tags) && item.tags.every((tag) => typeof tag === 'string' && tag.trim()));
    assert.ok(Number.isFinite(item.updatedAtMs) && item.updatedAtMs >= 0);
    if (item.scope === 'project') assert.ok(item.projectKey);
  }
});

test('Snippet placeholders: literal dollar replacement, aliases, extra values and local date', () => {
  assert.equal(snippets.expandSnippetPlaceholders('{{branch}}|{{git_status}}|{{date}}|{{n}}|{{flag}}|{{unknown}}', {
    branch: 'feature/$&/$1', gitStatus: 'M $& $1', date: '2026-01-02', extra: { n: 42, flag: false },
  }), 'feature/$&/$1|M $& $1|2026-01-02|42|false|{{unknown}}');
  assert.equal(snippets.expandSnippetPlaceholders('{{git_status}}', { git_status: 'clean' }), 'clean');
  assert.equal(snippets.expandSnippetPlaceholders('{{branch}} {{toString}}'), '{{branch}} {{toString}}');
  const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const before = localDate(); const expanded = snippets.expandSnippetPlaceholders('{{date}}'); const after = localDate();
  assert.match(expanded, /^\d{4}-\d{2}-\d{2}$/); assert.ok([before, after].includes(expanded));
});

test('Snippet filtering: prefix > substring > title > tags > content, scoped tie break', () => {
  const item = (id, fields) => ({ id, trigger: 'none', title: 'none', content: 'none', tags: [], scope: 'global', updatedAtMs: 0, ...fields });
  const items = [
    item('content', { content: 'needle' }), item('tags', { tags: ['needle'] }), item('title', { title: 'needle' }),
    item('substring', { trigger: 'xneedle' }), item('global', { trigger: 'needle-a' }),
    item('project', { trigger: 'needle-b', scope: 'project', projectKey: 'p' }),
    item('other', { trigger: 'needle', scope: 'project', projectKey: 'q' }), item('unmatched', {}),
  ];
  for (const query of ['needle', ';;needle', '  ;;NEEDLE  ']) {
    assert.deepEqual(snippets.filterSnippets(items, query, 'p').map((entry) => entry.id), ['project', 'global', 'substring', 'title', 'tags', 'content']);
  }
  assert.equal(snippets.filterSnippets(items, 'absent', 'p').length, 0);
  assert.equal(snippets.filterSnippets(items, '', 'p').length, 7);
});

for (const prefix of ['', ' ', '\n', 'hello ', '(', '[', '{', '（']) {
  test(`Snippet trigger: accepted boundary ${JSON.stringify(prefix)}`, () => {
    assert.deepEqual(snippets.detectSnippetTrigger(`${prefix};;review`), { triggerStart: prefix.length, query: 'review', replaceLength: 8 });
  });
}
test('Snippet trigger: code blocks, inline code and mid-word triggers never open popup', () => {
  for (const value of ['```ts\n;;review', '` ;;review', 'foo;;bar', ';;review ', ';;a;b']) assert.equal(snippets.detectSnippetTrigger(value), null, value);
  assert.deepEqual(snippets.detectSnippetTrigger(';;'), { triggerStart: 0, query: '', replaceLength: 2 });
  assert.equal(snippets.detectSnippetTrigger('```ts\nx\n```\n;;review').query, 'review');
  assert.equal(snippets.detectSnippetTrigger('`code` ;;review').query, 'review');
});

test('Quote tokens: empty, English, Chinese and mixed text grow reasonably', () => {
  assert.equal(quote.estimateTokenCount(''), 0);
  for (const text of ['hello world', '中文上下文', 'hello 中文 world']) {
    const count = quote.estimateTokenCount(text);
    // 中文可能超过每字一个 token；这里验证估算量级，而非假设字符数是上限。
    assert.ok(Number.isInteger(count) && count > 0 && count <= text.length * 2);
    assert.ok(quote.estimateTokenCount(text.repeat(10)) > count);
  }
  assert.ok(quote.estimateTokenCount('中文上下文') > quote.estimateTokenCount('abcde'));
});

test('QuoteTrayStore: add/remove, left/right, reorder and defensive snapshots', () => {
  const store = new quote.QuoteTrayStore();
  assert.equal(store.getSummary().status, 'empty');
  const chips = ['a', 'b', 'c'].map((content) => store.addChip({ content }));
  const order = () => store.getChips().map((chip) => chip.content);
  assert.equal(store.moveChip(chips[0].id, 'left'), false);
  assert.equal(store.moveChip(chips[1].id, 'left'), true); assert.deepEqual(order(), ['b', 'a', 'c']);
  assert.equal(store.moveChip(chips[1].id, 'right'), true); assert.deepEqual(order(), ['a', 'b', 'c']);
  assert.equal(store.reorderChip(2, 0), true); assert.deepEqual(order(), ['c', 'a', 'b']);
  for (const pair of [[-1, 0], [0, 3], [0.5, 1], [1, 1]]) assert.equal(store.reorderChip(...pair), false);
  store.getChips()[0].content = 'external mutation'; assert.deepEqual(order(), ['c', 'a', 'b']);
  assert.equal(store.removeChip(chips[0].id), true); assert.equal(store.removeChip('missing'), false);
  assert.equal(store.getSummary().count, 2); assert.equal(store.getSummary().status, 'ok');
});

test('Quote budget and compaction: >8000 warns; preserve head/tail and close fences', () => {
  const text = `HEAD\n\`\`\`ts\n${'const 中间 = 123;\n'.repeat(3000)}TAIL`;
  const compact = quote.compactQuoteContent(text, 600);
  assert.ok(compact.startsWith('HEAD')); assert.ok(compact.includes('TAIL')); assert.match(compact, /已省略/);
  assert.ok(quote.estimateTokenCount(compact) < quote.estimateTokenCount(text) / 10);
  assert.equal((compact.match(/^```/gm) ?? []).length % 2, 0); assert.ok(compact.endsWith('```'));
  assert.equal(quote.compactQuoteContent('```js\nhello'), '```js\nhello\n```');
  const store = new quote.QuoteTrayStore(); store.addChip({ content: text }); store.addChip({ content: text });
  assert.ok(store.getSummary().totalTokens > 8000); assert.equal(store.getSummary().isOverBudget, true); assert.equal(store.getSummary().status, 'warn');
  const result = store.compactAll(600);
  assert.equal(result.compactedCount, 2); assert.equal(result.savedTokens, result.beforeTokens - result.afterTokens);
  assert.ok(result.afterTokens < result.beforeTokens / 10);
  assert.equal(store.getSummary().totalTokens, result.afterTokens); assert.equal(store.getSummary().isOverBudget, false);
  assert.equal(store.getSummary().status, 'ok');
  for (const chip of store.getChips()) { assert.ok(chip.content.startsWith('HEAD')); assert.ok(chip.content.includes('TAIL')); }
});

test('Quote Markdown: five source kinds and clean flush preserve existing composer', () => {
  const store = new quote.QuoteTrayStore();
  const inputs = [
    { kind: 'file_lines', label: 'lines', content: 'const x = 1;', sourcePath: 'src/app.ts', startLine: 10, endLine: 25 },
    { kind: 'file_path', label: 'path', content: 'src/app.ts', sourcePath: 'src/app.ts' },
    { kind: 'session_summary', label: 'summary', content: 'session body', conversationId: 'session-a' },
    { kind: 'stack_trace', label: 'stack', content: 'Error: broken\n  at src/app.ts:42' },
    { kind: 'selection', label: 'selected', content: 'selected body' },
  ];
  const chips = inputs.map((input) => store.addChip(input));
  const blocks = chips.map((chip) => quote.formatQuoteChipsMarkdown([chip]));
  assert.match(blocks[0], /src\/app\.ts:10-25/); assert.match(blocks[0], /> ```\n> const x = 1;\n> ```/);
  assert.equal((blocks[1].match(/src\/app\.ts/g) ?? []).length, 1); assert.doesNotMatch(blocks[1], /```/);
  assert.match(blocks[2], /会话：` session-a `/); assert.match(blocks[2], /> session body/);
  assert.match(blocks[3], /> ```\n> Error: broken/); assert.match(blocks[4], /> selected body/);
  assert.equal(new Set(blocks.map((block) => block.split(' · ')[0])).size, 5);
  const markdown = quote.formatQuoteChipsMarkdown(chips); const tokens = store.getSummary().totalTokens;
  assert.deepEqual(store.flushToText('  /review existing  \n'), { text: `  /review existing\n\n${markdown}`, flushedCount: 5, flushedTokens: tokens });
  assert.deepEqual(store.getChips(), []); assert.equal(store.getSummary().status, 'empty');
  assert.equal(store.flushToText('unchanged  ').text, 'unchanged  ');
  store.addChip({ content: 'only quote' }); const only = store.formatMarkdown(); assert.equal(store.flushToText(' \n').text, only);
});

test('Path matching: line/column/range offsets are exact and non-path lookalikes excluded', () => {
  const text = 'at src/app.ts:42 then src/app.ts:42:8 and src/app.ts#L10-L25';
  const matches = quote.extractPathLineMatches(text);
  assert.deepEqual(matches.map(({ path, line, column, endLine }) => ({ path, line, column, endLine })), [
    { path: 'src/app.ts', line: 42, column: undefined, endLine: undefined },
    { path: 'src/app.ts', line: 42, column: 8, endLine: undefined },
    { path: 'src/app.ts', line: 10, column: undefined, endLine: 25 },
  ]);
  for (const match of matches) assert.equal(text.slice(match.index, match.endIndex), match.raw);
  for (const value of ['https://example.test/src/app.ts:42', 'http://host:42', '12:30:45', '123:42', '42', 'src/app.ts:0', 'src/app.ts#L25-L10']) {
    assert.deepEqual(quote.extractPathLineMatches(value), [], value);
  }
  // 中文全角标点不应被吞进路径词元，句尾中文标点也不应阻断匹配。
  const zhText = '唯一变更：src/InternalChargeControllerImpl.java#L96 与（src/App.java#L322-L344）。';
  const zhMatches = quote.extractPathLineMatches(zhText);
  assert.deepEqual(zhMatches.map(({ path, line, endLine, raw }) => ({ path, line, endLine, raw })), [
    { path: 'src/InternalChargeControllerImpl.java', line: 96, endLine: undefined, raw: 'src/InternalChargeControllerImpl.java#L96' },
    { path: 'src/App.java', line: 322, endLine: 344, raw: 'src/App.java#L322-L344' },
  ]);
  for (const match of zhMatches) assert.equal(zhText.slice(match.index, match.endIndex), match.raw);

  // 文件胶囊的 file:// / data-uri 解析应返回真实绝对路径、精准行号范围及干净短标题。
  assert.deepEqual(
    quote.extractFileUriPathLineMatch('file:///Users/dev/lanes/acx/InternalChargeControllerImpl.java#L96', 'InternalChargeControllerImpl.java#L96'),
    { path: '/Users/dev/lanes/acx/InternalChargeControllerImpl.java', line: 96, raw: 'InternalChargeControllerImpl.java#L96', index: 0, endIndex: 37 },
  );
  assert.deepEqual(
    quote.extractFileUriPathLineMatch('file:///Users/dev/lanes/acx/InternalChargeControllerImpl.java#L322-L344', 'L322-L344'),
    { path: '/Users/dev/lanes/acx/InternalChargeControllerImpl.java', line: 322, endLine: 344, raw: 'InternalChargeControllerImpl.java#L322-L344', index: 0, endIndex: 43 },
  );
  assert.deepEqual(
    quote.extractFileUriPathLineMatch('file:///C:/work/src/a.ts#L10C2', 'a.ts'),
    { path: 'C:/work/src/a.ts', line: 10, column: 2, raw: 'a.ts#L10', index: 0, endIndex: 8 },
  );
  assert.deepEqual(
    quote.extractFileUriPathLineMatch('file:///Users/dev/src/a.ts', 'a.ts#L18'),
    { path: '/Users/dev/src/a.ts', line: 18, raw: 'a.ts#L18', index: 0, endIndex: 8 },
  );
  assert.equal(quote.extractFileUriPathLineMatch('file:///Users/dev/src/a.ts', 'a.ts'), null);
  assert.equal(quote.extractFileUriPathLineMatch('file://remote-host/share/a.ts#L10', 'a.ts#L10'), null);
  assert.equal(quote.extractFileUriPathLineMatch('https://example.test/a.ts#L10', 'a.ts#L10'), null);
});

for (const [index, name] of names.entries()) {
  test(`Browser architecture: ${name} exports disposal, reduced motion and safe host styles`, () => {
    const source = readFileSync(join(ROOT, `src/cdp-layer/${name}.ts`), 'utf8');
    assert.doesNotMatch(source, /(?:from\s*|import\s*(?:\(\s*)?|require\s*\(\s*)['"]node:/);
    assert.match(source, /prefers-reduced-motion\s*:\s*reduce/);
    assert.match(source, /\bdispose\s*\(\s*\)\s*:\s*void\s*\{/);
    const module = [dom, draft, snippets, quote][index];
    const controllers = Object.entries(module).filter(([key]) => key.endsWith('Controller'));
    assert.ok(controllers.length > 0);
    for (const [, Controller] of controllers) assert.equal(typeof Controller.prototype.dispose, 'function');
    assertHostCssSafe(source);
    assert.doesNotMatch(source, /(?:documentElement|\.body|querySelector\(\s*['"](?:html|body|main|aside)['"]\s*\))\s*\.style\s*(?:\.|\[|=)/);
    if (name === 'quote-tray') assert.doesNotMatch(source, /SendUserCascadeMessage|sendUserCascadeMessage|checkpointConfig\s*(?:\?\.)?\s*\.\s*maxTokenLimit|checkpointConfig\.maxTokenLimit/);
  });
}

for (const [name, module] of [['quote-tray', quote], ['draft-queue', draft]]) {
  test(`${name}: Chromium comparison normalizes whitespace but rejects missing or changed content`, () => {
    assert.equal(module.normalizeComparableComposerText(' \r\nfirst\u00a0line \t\r\n\r\n\nsecond\u200b\rthird  '), 'first line\n\nsecond\nthird');
    assert.equal(module.isComposerTextMatched('first\u00a0line \t\n\n\nsecond', 'first line\n\nsecond'), true);
    for (const empty of ['', '\n', '\n\n', '\u00a0', '\u200b \n']) {
      assert.equal(module.isComposerTextMatched(empty, ''), true);
      assert.equal(module.isComposerTextMatched(empty, '\u200b\u00a0'), true);
      assert.equal(module.isComposerTextMatched(empty, 'required'), false);
    }
    for (const actual of ['first line', 'first line\n\nchanged', 'first line\nsecond']) {
      assert.equal(module.isComposerTextMatched(actual, 'first line\n\nsecond'), false);
    }
    assert.equal(module.isComposerTextMatched('unexpected', ''), false);
  });
}

// 保留真实控制器的选择、写入及校验路径，仅模拟 Chromium 编辑事务读回结果。
function chromiumComposer(initial = '') {
  const doc = new EventTarget();
  doc.body = null;
  const editor = new MockElement('div');
  editor.ownerDocument = doc;
  editor.innerText = initial;
  editor.isContentEditable = true;
  editor.matches = (selector) => selector.includes('contenteditable');
  editor.focus = () => {};
  editor.getBoundingClientRect = () => ({ top: 600, bottom: 700, left: 0, right: 600, width: 600, height: 100 });
  doc.querySelectorAll = () => [];
  const selection = { rangeCount: 0, removeAllRanges() {}, addRange() {} };
  doc.getSelection = () => selection;
  doc.createRange = () => ({ selectNodeContents(node) { assert.equal(node, editor); } });
  const behavior = { accepted: true, write: true, calls: [] };
  doc.execCommand = (command, _ui, value) => {
    behavior.calls.push(command);
    if (behavior.write) editor.innerText = command === 'delete' ? '\n' : value.replace(/\n\n/g, '\n\n\n').replace(/ /g, '\u00a0');
    return behavior.accepted;
  };
  return { doc, editor, behavior };
}

test('QuoteTrayController: Chromium flush preserves existing body and two chips then clears tray', (t) => {
  const { doc, editor, behavior } = chromiumComposer('existing body');
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
  t.after(() => { if (original) Object.defineProperty(globalThis, 'document', original); else delete globalThis.document; });
  const controller = new quote.QuoteTrayController({ getComposer: () => editor });
  t.after(() => controller.dispose());
  controller.addChip({ content: 'first quote' });
  controller.addChip({ content: 'second quote' });
  const result = controller.flushToComposer();
  assert.equal(result.ok, true);
  assert.equal(result.flushedCount, 2);
  assert.ok(result.text.startsWith('existing body\n\n'));
  assert.ok(result.text.includes('first quote') && result.text.includes('second quote'));
  assert.ok(editor.innerText.includes('\n\n\n') && editor.innerText.includes('\u00a0'));
  assert.equal(quote.isComposerTextMatched(editor.innerText, result.text), true);
  assert.deepEqual(controller.getChips(), []);
  controller.addChip({ content: 'retained quote' });
  behavior.write = false;
  behavior.accepted = false;
  assert.equal(controller.flushToComposer().ok, false);
  assert.equal(controller.getChips().length, 1);
  editor.innerText = '';
  assert.equal(controller.flushToComposer().ok, false);
  assert.equal(controller.getChips().length, 1);
});

for (const accepted of [true, false]) {
  test(`DraftQueueController: Chromium placeholder clear retains queued item and idle refill succeeds (accepted=${accepted})`, (t) => {
    const text = 'first instruction\n\nsecond instruction';
    const { doc, editor, behavior } = chromiumComposer(text);
    behavior.accepted = accepted;
    const clock = harness(t);
    const staged = [];
    const controller = new draft.DraftQueueController({ document: doc, storage: clock.storage, conversationId: 'a',
      setTimeout: (fn, delay) => { const id = Symbol(); clock.timers.set(id, { at: clock.now() + delay, fn }); return id; },
      clearTimeout: (id) => clock.timers.delete(id), now: clock.now });
    t.after(() => controller.dispose());
    controller.attach({ getComposerEl: () => editor, getConversationId: () => 'a', onStage: (item) => staged.push(item) });
    const key = new Event('keydown', { cancelable: true });
    Object.assign(key, { key: 'Enter', metaKey: true, shiftKey: true });
    editor.dispatchEvent(key);
    assert.equal(key.defaultPrevented, true);
    assert.equal(editor.innerText, '\n');
    assert.equal(controller.getQueue().length, 1);
    assert.equal(controller.getQueue()[0].text, text);
    assert.deepEqual(behavior.calls, ['delete']);
    controller.onRunStateChanged(true);
    clock.tick(250);
    assert.equal(staged.length, 1);
    assert.equal(controller.getQueue()[0].status, 'staged');
    assert.equal(draft.isComposerTextMatched(editor.innerText, text), true);
    assert.ok(editor.innerText.includes('\n\n\n'));
    controller.dispose();
    assert.equal(clock.timers.size, 0);
  });
}

test('DraftQueueController: true rejection preserves original composer and rolls back queue', (t) => {
  const { doc, editor, behavior } = chromiumComposer('keep this');
  behavior.write = false; behavior.accepted = false;
  const controller = new draft.DraftQueueController({ document: doc, storage: null });
  t.after(() => controller.dispose());
  controller.attach({ getComposerEl: () => editor });
  const key = new Event('keydown', { cancelable: true });
  Object.assign(key, { key: 'Enter', metaKey: true, shiftKey: true });
  editor.dispatchEvent(key);
  assert.equal(editor.innerText, 'keep this');
  assert.deepEqual(controller.getQueue(), []);
});

const jumpRect = (top, height, right = 1000, width = 600) => ({ top, bottom: top + height, right, width, height });
test('Jump position: base, composer, expanded dock, invisible obstacles and small viewport clamp', () => {
  const base = { viewportWidth: 1200, viewportHeight: 800, scrollerRect: jumpRect(0, 780, 1100), obstacleRects: [] };
  assert.deepEqual(dom.computeJumpButtonPosition(base), { right: 112, bottom: 32 });
  assert.deepEqual(dom.computeJumpButtonPosition({ ...base, scrollerRect: null }), { right: 12, bottom: 12 });
  const card = jumpRect(680, 100); const dock = jumpRect(584, 96);
  for (const obstacles of [[card], [card, dock]]) {
    const result = dom.computeJumpButtonPosition({ ...base, obstacleRects: obstacles });
    for (const rect of obstacles) assert.ok(rect.top - (800 - result.bottom) >= 12);
    assert.ok(result.bottom <= 752);
  }
  assert.equal(dom.computeJumpButtonPosition({ ...base, obstacleRects: [jumpRect(10, 0), jumpRect(10, 20, 1000, 0), jumpRect(-50, 20), jumpRect(900, 20)] }).bottom, 32);
  // 上沿已超出可用空间时，两项约束不能同时成立，按约定优先夹紧顶部。
  assert.equal(dom.computeJumpButtonPosition({ ...base, viewportHeight: 80, obstacleRects: [jumpRect(0, 70)] }).bottom, 32);
  const small = dom.computeJumpButtonPosition({ ...base, viewportHeight: 100, obstacleRects: [jumpRect(70, 30)] });
  assert.equal(small.bottom, 42);
  assert.ok(70 - (100 - small.bottom) >= 12);
});

test('DomTurboController: dock avoidance follows resize and mutation, excludes overlays and fully cleans up', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const mutations = []; const resizes = [];
  class Observer {
    constructor(callback, list) { this.callback = callback; this.targets = new Set(); list.push(this); }
    observe(target) { this.targets.add(target); }
    disconnect() { this.targets.clear(); }
  }
  const win = new EventTarget();
  Object.assign(win, { innerWidth: 1200, innerHeight: 800,
    getComputedStyle: (element) => ({ display: element.hidden ? 'none' : 'block', visibility: 'visible' }),
    MutationObserver: class extends Observer { constructor(callback) { super(callback, mutations); } },
    ResizeObserver: class extends Observer { constructor(callback) { super(callback, resizes); } },
  });
  const doc = new EventTarget(); doc.defaultView = win;
  const element = (tag) => {
    const node = new MockElement(tag);
    node.nodeType = 1; node.style = {}; node.hidden = false;
    node.rect = jumpRect(680, 100);
    node.getBoundingClientRect = () => node.rect;
    node.matches = (selector) => selector.split(/,\s*/).includes(`#${node.id}`);
    node.closest = (selector) => selector.includes(`#${node.id}`) || (node.id?.startsWith('agy-prism-') && selector.includes('[id^="agy-prism-"'))
      ? node : node.parentElement?.closest(selector) ?? null;
    node.attachShadow = () => { node.shadowRoot = new EventTarget(); return node.shadowRoot; };
    return node;
  };
  doc.createElement = element;
  doc.documentElement = element('html'); doc.head = element('head'); doc.body = element('body');
  let dock = element('div'); dock.id = 'agy-prism-l2-composer-dock'; dock.rect = jumpRect(584, 96);
  const child = dock.appendChild(element('div'));
  doc.body.appendChild(dock);
  const card = doc.body.appendChild(element('div')); card.className = 'surface-composer-card';
  const overlayCard = element('div'); overlayCard.rect = jumpRect(50, 100); overlayCard.closest = () => overlayCard;
  doc.getElementById = (id) => doc.body.children.find((node) => node.id === id) ?? null;
  doc.querySelectorAll = () => [card, overlayCard];
  const scroller = element('main'); Object.assign(scroller, { scrollTop: 1500, scrollHeight: 2000, clientHeight: 500 });
  scroller.rect = jumpRect(0, 780, 1100);
  const controller = new dom.DomTurboController({ document: doc, findTurnElements: () => [], findScrollContainer: () => scroller });
  t.after(() => controller.dispose());
  scroller.dispatchEvent(Object.assign(new Event('wheel'), { deltaY: -120 })); scroller.scrollTop = 1000; scroller.dispatchEvent(new Event('scroll'));
  const host = doc.getElementById(dom.DOM_TURBO_JUMP_HOST_ID);
  assert.ok(host); assert.equal(controller.getScrollLockState().locked, true);
  const bottom = () => Number.parseFloat(host.style.bottom);
  assert.ok(bottom() > win.innerHeight - dock.rect.top + 12);
  assert.equal(bottom(), 229);
  assert.ok(resizes[0].targets.has(dock));
  dock.rect = jumpRect(500, 180); resizes[0].callback([]);
  assert.equal(bottom(), 313);
  const mutate = (target, type = 'attributes', addedNodes = [], removedNodes = []) => {
    for (const observer of mutations) if (type === 'childList' ? observer === mutations[0] : observer.targets.has(target)) observer.callback([{ target, type, addedNodes, removedNodes }]);
  };
  dock.hidden = true; mutate(dock); t.mock.timers.tick(0);
  assert.equal(bottom(), 133);
  dock.hidden = false; child.hidden = true; mutate(child); t.mock.timers.tick(0);
  assert.equal(bottom(), 133);
  child.hidden = false; mutate(child); t.mock.timers.tick(0); assert.equal(bottom(), 313);
  // 按钮自身样式写入不会再次排队定位。
  dock.rect = jumpRect(400, 280); mutate(host); t.mock.timers.tick(100);
  assert.equal(bottom(), 313);
  const previousDock = dock; previousDock.remove();
  dock = element('div'); dock.id = previousDock.id; dock.rect = jumpRect(550, 96); dock.appendChild(element('div')); doc.body.appendChild(dock);
  mutate(doc.body, 'childList', [dock], [previousDock]); t.mock.timers.tick(0);
  assert.equal(resizes[0].targets.size, 0); assert.ok(resizes[1].targets.has(dock));
  assert.equal(bottom(), 263);
  // 真机三层布局：按钮必须同时高于输入卡片、停靠条和宠物。
  const mascot = element('div'); mascot.id = 'agy-prism-l2-mascot-host';
  mascot.rect = jumpRect(833, 68, 1900, 100); doc.body.appendChild(mascot);
  Object.assign(win, { innerWidth: 1920, innerHeight: 998 });
  scroller.rect = jumpRect(0, 998, 1920); card.rect = jumpRect(893, 100, 1920);
  dock.rect = jumpRect(746, 79, 1920);
  mutate(doc.body, 'childList', [mascot]); t.mock.timers.tick(0);
  for (const obstacle of [mascot, dock, card]) assert.ok(998 - bottom() < obstacle.rect.top);
  assert.equal(bottom(), 265);
  // 宠物移动时单次刷新；隐藏或水平不相交时不顶高按钮。
  mascot.rect = jumpRect(700, 68, 1900, 100); mutate(mascot); t.mock.timers.tick(0);
  assert.equal(bottom(), 311);
  mascot.setAttribute('data-hidden', '1'); mutate(mascot); t.mock.timers.tick(0); assert.equal(bottom(), 265);
  mascot.removeAttribute('data-hidden'); mascot.rect = jumpRect(700, 68, 500, 100);
  mutate(mascot); t.mock.timers.tick(0); assert.equal(bottom(), 265);
  mascot.remove();
  controller.jumpToBottom();
  assert.equal(doc.getElementById(dom.DOM_TURBO_JUMP_HOST_ID), null);
  assert.ok(resizes.every((observer) => observer.targets.size === 0));
  // 等待按钮跳转产生的滚动抑制释放，再用真实滚动事件重新锁定。
  await Promise.resolve();
  scroller.dispatchEvent(new Event('scroll'));
  scroller.dispatchEvent(Object.assign(new Event('wheel'), { deltaY: -120 })); scroller.scrollTop = 900; scroller.dispatchEvent(new Event('scroll')); 
  assert.ok(doc.getElementById(dom.DOM_TURBO_JUMP_HOST_ID));
  mutate(dock);
  controller.dispose(); t.mock.timers.tick(1000);
  assert.ok([...resizes, ...mutations].every((observer) => observer.targets.size === 0));
  assert.equal(controller.observedDock, null); assert.equal(controller.dockResizeObserver, null);
  assert.equal(controller.jumpPositionTimer, null);
  assert.equal(doc.getElementById(dom.DOM_TURBO_JUMP_HOST_ID), null);
  assert.equal(doc.head.children.length, 0);
  assert.deepEqual(doc.body.children, [card, dock]);
});


// 模拟宿主拒绝旧编辑命令，仅允许真实事务入口改变正文。
function lexicalComposer(t, initial = '', channel = 'paste') {
  const f = chromiumComposer(initial);
  const { editor, doc, behavior } = f;
  behavior.write = false; behavior.accepted = false; behavior.clears = 0; behavior.channels = [];
  editor.setAttribute('data-lexical-editor', 'true');
  editor.setAttribute('contenteditable', 'true'); editor.setAttribute('role', 'combobox');
  let collapsed = false;
  doc.createRange = () => ({ selectNodeContents(node) { assert.equal(node, editor); collapsed = false; },
    collapse(end) { assert.equal(end, false); collapsed = true; } });
  const install = (name, value) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => { if (original) Object.defineProperty(globalThis, name, original); else delete globalThis[name]; });
  };
  install('DataTransfer', class { setData(type, text) { this[type] = text; } getData(type) { return this[type]; } });
  install('ClipboardEvent', class extends Event { constructor(type, opts) { super(type, opts); this.clipboardData = opts.clipboardData; } });
  install('InputEvent', class extends Event { constructor(type, opts) { super(type, opts); this.data = opts.data; this.inputType = opts.inputType; } });
  const write = (kind, text) => {
    behavior.channels.push(kind); assert.equal(collapsed, true);
    if (behavior.reject || kind !== channel) return;
    editor.innerText += text;
  };
  editor.addEventListener('paste', (event) => write('paste', event.clipboardData.getData('text/plain')));
  editor.addEventListener('beforeinput', (event) => write(event.inputType, event.data));
  const clear = () => { behavior.clears++; if (!behavior.rejectClear) editor.innerText = ''; };
  const commands = new Map(['CLEAR_EDITOR_COMMAND', 'PASTE_COMMAND', 'CONTROLLED_TEXT_INSERTION_COMMAND'].map((type) => [{ type }, []]));
  editor.__lexicalEditor = {
    _commands: commands,
    update(fn) { fn(); },
    getEditorState: () => ({ _nodeMap: new Map([['root', { clear }]]),
      _selection: { insertRawText: (text) => write('selection', text) } }),
    dispatchCommand(command, payload) {
      if (command.type === 'CLEAR_EDITOR_COMMAND') clear();
      else write(command.type, typeof payload === 'string' ? payload : payload.clipboardData.getData('text/plain'));
      return false;
    },
  };
  return { ...f, install };
}

for (const [name, module] of [['quote', quote], ['draft', draft]]) {
  for (const channel of ['paste', 'PASTE_COMMAND', 'insertFromPaste', 'insertText', 'CONTROLLED_TEXT_INSERTION_COMMAND', 'selection']) {
    test(`${name}: Lexical ${channel} writes multiline text despite rejected legacy commands`, (t) => {
      const f = lexicalComposer(t, 'old body', channel);
      assert.equal(module.isLexicalEditorElement(f.editor), true);
      assert.equal(f.doc.execCommand('delete'), false); assert.equal(f.editor.innerText, 'old body');
      assert.equal(f.doc.execCommand('insertText', false, 'wrong'), false); assert.equal(f.editor.innerText, 'old body');
      assert.equal(module.writeLexicalEditorText(f.editor, 'first\nline\n\nsecond paragraph'), true);
      assert.equal(f.editor.innerText, 'first\nline\n\nsecond paragraph');
      assert.equal(f.behavior.clears, 1);
      assert.ok(f.behavior.channels.includes(channel));
      f.editor.removeAttribute('data-lexical-editor');
      assert.equal(module.isLexicalEditorElement(f.editor), true);
      assert.equal(module.clearLexicalEditorSync(f.editor), true);
    });
  }
  test(`${name}: Lexical clear command fallback flushes pending state and fails closed`, (t) => {
    const f = lexicalComposer(t, 'old');
    const lex = f.editor.__lexicalEditor;
    lex.getEditorState = () => ({});
    let pending = false;
    lex._commands = new Map([['CLEAR_EDITOR_COMMAND', []]]);
    lex.dispatchCommand = () => { pending = true; };
    lex.update = (fn) => { fn(); if (pending) f.editor.innerText = ''; };
    assert.equal(module.clearLexicalEditorSync(f.editor), true);
    f.editor.innerText = 'keep'; lex.dispatchCommand = () => {}; pending = false;
    assert.equal(module.writeLexicalEditorText(f.editor, 'new'), false);
    assert.equal(f.editor.innerText, 'keep');
  });
}

test('DraftQueueController: Lexical shortcut clears without rollback and idle stages multiline paste', (t) => {
  const text = 'first instruction\nline\n\nsecond instruction';
  const { doc, editor, behavior } = lexicalComposer(t, text);
  const clock = harness(t); const staged = [];
  const controller = new draft.DraftQueueController({ document: doc, storage: clock.storage, conversationId: 'a',
    setTimeout: (fn, delay) => { const id = Symbol(); clock.timers.set(id, { at: clock.now() + delay, fn }); return id; },
    clearTimeout: (id) => clock.timers.delete(id), now: clock.now });
  t.after(() => controller.dispose());
  controller.attach({ getComposerEl: () => editor, getConversationId: () => 'a', onStage: (item) => staged.push(item) });
  const key = new Event('keydown', { cancelable: true }); Object.assign(key, { key: 'Enter', metaKey: true, shiftKey: true });
  editor.dispatchEvent(key);
  assert.equal(editor.innerText, ''); assert.equal(behavior.clears, 1);
  assert.equal(controller.getQueue()[0].text, text); assert.equal(controller.getQueue().length, 1);
  controller.onRunStateChanged(true); clock.tick(250);
  assert.equal(editor.innerText, text); assert.equal(staged.length, 1);
  assert.equal(controller.getQueue()[0].status, 'staged'); assert.deepEqual(behavior.calls, []);
  controller.dispose(); assert.equal(clock.timers.size, 0);
});

test('DraftQueueController: Chinese send shortcut label records intentional send without recovery', (t) => {
  const { doc, editor } = lexicalComposer(t, 'send this');
  const controller = new draft.DraftQueueController({ document: doc, storage: null });
  t.after(() => controller.dispose()); controller.attach({ getComposerEl: () => editor });
  const button = new MockElement('button'); button.setAttribute('aria-label', '发送消息快捷键');
  button.matches = () => false; button.closest = () => button;
  controller.anchor = { contains: (node) => node === button };
  controller.captureSendClick({ target: button });
  assert.equal(controller.sendIntent.text, 'send this');
  editor.innerText = ''; editor.dispatchEvent(new Event('input'));
  assert.equal(controller.store.getPendingRecovery(), null);
  assert.equal(controller.store.getSavedDraft(), null);
  controller.anchor = null;
});

test('QuoteTrayController: Lexical flush preserves body and two chips, rejection retains chips', (t) => {
  const { doc, editor, behavior, install } = lexicalComposer(t, 'existing body'); install('document', doc);
  const controller = new quote.QuoteTrayController({ getComposer: () => editor }); t.after(() => controller.dispose());
  controller.addChip({ content: 'first quote' }); controller.addChip({ content: 'second quote' });
  const result = controller.flushToComposer();
  assert.equal(result.ok, true); assert.equal(result.flushedCount, 2);
  assert.ok(result.text.startsWith('existing body\n\n'));
  assert.ok(result.text.includes('first quote') && result.text.includes('second quote'));
  assert.equal(editor.innerText, result.text); assert.equal(behavior.clears, 1);
  assert.equal(controller.getChips().length, 0); assert.deepEqual(behavior.calls, []);
  controller.addChip({ content: 'retained' }); behavior.reject = true;
  assert.equal(controller.flushToComposer().ok, false); assert.equal(controller.getChips().length, 1);
});

const realDockInput = { viewportLeft: 0, viewportTop: 0, viewportWidth: 1920, viewportHeight: 998, innerHeight: 998,
  anchorRect: { left: 600, top: 893, width: 900 }, dockHeight: 79,
  mascotRects: [{ left: 1100, right: 1200, top: 833, bottom: 901, width: 100, height: 68 }] };
for (const [name, module] of [['quote', quote], ['draft', draft]]) {
  test(`${name}: real host dock geometry clears mascot with eight pixels and clamps viewport`, () => {
    const position = module.computeComposerDockPosition(realDockInput);
    assert.equal(998 - position.bottom, 825);
    assert.deepEqual(module.computeComposerDockPosition({ ...realDockInput, mascotRects: [] }), { left: 600, bottom: 111, width: 900 });
    for (const rect of [{ ...realDockInput.mascotRects[0], left: 1600, right: 1700 },
      { left: -9999, right: -9899, top: -9999, bottom: -9931, width: 100, height: 68 }]) {
      assert.equal(module.computeComposerDockPosition({ ...realDockInput, mascotRects: [rect] }).bottom, 111);
    }
    assert.equal(module.computeComposerDockPosition({ ...realDockInput, anchorRect: { left: -50, top: -200, width: 2000 } }).bottom, 950);
  });
  test(`${name}: controller positioning excludes hidden mascot states`, (t) => {
    const controller = name === 'quote' ? new quote.QuoteTrayController() : new draft.DraftQueueController({ storage: null });
    t.after(() => controller.dispose());
    const style = { display: 'block', visibility: 'visible', opacity: '1', transform: 'translate3d(1100px,833px,0)' };
    const mascot = { hidden: false, getAttribute: () => null, getBoundingClientRect: () => realDockInput.mascotRects[0] };
    const win = { innerWidth: 1920, innerHeight: 998, getComputedStyle: () => style };
    const doc = { defaultView: win, getElementById: () => mascot };
    const dockStyle = { removeProperty(key) { delete this[key]; }, getPropertyValue(key) { return this[key] ?? ''; }, setProperty(key, value) { this[key] = value; } };
    const dock = { style: dockStyle, getBoundingClientRect: () => ({ height: 79 }) };
    const anchor = { isConnected: true, closest: () => null, getBoundingClientRect: () => ({ ...realDockInput.anchorRect, bottom: 990, height: 97 }) };
    controller.doc = doc; controller.dock = dock;
    if (name === 'quote') {
      controller.win = win; controller.tray = { host: { hidden: false } }; controller.findComposer = () => anchor;
      controller.getSummary = () => ({ count: 1 });
    } else { controller.host = { hidden: false, style: dockStyle, getBoundingClientRect: () => ({ height: 79 }) }; controller.anchor = anchor; controller.content = { childElementCount: 1 }; }
    controller.positionDock(); assert.equal(dockStyle.bottom, '173px');
    for (const [key, value] of [['opacity', '0'], ['transform', 'translate3d(-9999px,-9999px,0)'], ['display', 'none'], ['visibility', 'hidden']]) {
      const old = style[key]; style[key] = value; controller.positionDock(); assert.equal(dockStyle.bottom, '111px'); style[key] = old;
    }
    mascot.getAttribute = () => '1'; controller.positionDock(); assert.equal(dockStyle.bottom, '111px');
    mascot.getAttribute = () => null; mascot.hidden = true; controller.positionDock(); assert.equal(dockStyle.bottom, '111px');
    controller.dock = null; controller.host = null; controller.tray = null; controller.anchor = null;
  });
}

test('DomTurboController: exact real message selectors exclude navigation dots and card containers', (t) => {
  const f = domFixture(t);
  const dot = new MockElement('button'); dot.setAttribute('data-testid', 'conversation-navigator-turn');
  const container = new MockElement('div'); container.setAttribute('data-testid', 'turn-cards-container');
  f.turns[0].setAttribute('data-testid', 'agent-response'); f.turns[1].setAttribute('data-testid', 'user-message');
  f.doc.querySelectorAll = (selector) => {
    assert.equal(selector, '[data-testid="agent-response"], [data-testid="user-message"], main article');
    return [...f.turns, dot, container].filter((node) => ['agent-response', 'user-message'].includes(node.getAttribute('data-testid')) || node.tagName === 'ARTICLE');
  };
  f.controller.updateOptions({ findTurnElements: undefined });
  assert.deepEqual(f.turns.map((el) => el.getAttribute(dom.DOM_TURBO_TURN_ATTR)), ['1', '1', null, null, null, null, null, null]);
  assert.equal(dot.getAttribute(dom.DOM_TURBO_TURN_ATTR), null); assert.equal(container.getAttribute(dom.DOM_TURBO_TURN_ATTR), null);
  f.controller.updateOptions({ findTurnElements: () => [dot, ...f.turns] });
  assert.equal(dot.getAttribute(dom.DOM_TURBO_TURN_ATTR), null);
});

for (const name of ['quote', 'draft']) {
  test(`${name}: mascot mutation only positions visible dock, no idle frames, dispose disconnects`, (t) => {
    const { doc, editor, install } = lexicalComposer(t);
    const observers = []; const frames = new Map();
    class Observer {
      constructor(callback) { this.callback = callback; this.targets = new Set(); observers.push(this); }
      observe(target) { this.targets.add(target); }
      disconnect() { this.targets.clear(); }
    }
    const win = new EventTarget();
    Object.assign(win, { MutationObserver: Observer,
      requestAnimationFrame(fn) { frames.set(1, fn); return 1; }, cancelAnimationFrame(id) { frames.delete(id); } });
    doc.defaultView = win; doc.documentElement = new MockElement('html');
    install('MutationObserver', Observer); install('document', doc);
    const controller = name === 'quote' ? new quote.QuoteTrayController({ getComposer: () => editor })
      : new draft.DraftQueueController({ document: doc, storage: null });
    t.after(() => controller.dispose());
    if (name === 'draft') controller.attach({ getComposerEl: () => editor });
    const host = { hidden: false, remove() {} };
    if (name === 'quote') controller.tray = { host }; else controller.host = host;
    let positions = 0; controller.positionDock = () => { positions++; };
    const mascot = new MockElement('div'); mascot.nodeType = 1; mascot.id = 'agy-prism-l2-mascot-host'; mascot.closest = () => mascot;
    const mutate = (target) => observers[0].callback([{ target, type: 'attributes', addedNodes: [], removedNodes: [] }]);
    const drain = () => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach((fn) => fn()); };
    mutate(mascot); drain(); assert.equal(positions, 1); assert.equal(frames.size, 0);
    host.hidden = true; mutate(mascot); drain(); assert.equal(positions, 1);
    host.hidden = false;
    const dock = new MockElement('div'); dock.nodeType = 1; dock.id = 'agy-prism-l2-composer-dock'; dock.closest = () => dock;
    mutate(dock); drain(); assert.equal(positions, 1); assert.equal(frames.size, 0);
    mutate(mascot); controller.dispose();
    assert.equal(frames.size, 0); assert.ok(observers.every((observer) => observer.targets.size === 0));
  });
}

test('DomTurboController: worked-for-collapsible history card folds and restores', (t) => {
  const f = domFixture(t);
  const card = new MockElement('div'); card.setAttribute('data-testid', 'worked-for-collapsible'); card.scrollHeight = 300;
  f.turns[0].querySelectorAll = (selector) => { assert.ok(selector.includes('[data-testid="worked-for-collapsible"]')); return [card]; };
  assert.equal(f.controller.collapseAllHistoryCards(), 2);
  assert.equal(card.getAttribute(dom.DOM_TURBO_FOLD_ATTR), '1');
  f.controller.expandAllHistoryCards(); assert.equal(card.getAttribute(dom.DOM_TURBO_FOLD_ATTR), null);
});

// 轻量影子树夹具：保存真实节点结构、样式、焦点和监听，独立于宿主编辑器事务。
function surfaceFixture() {
  const doc = new EventTarget();
  const style = () => ({ setProperty(key, value) { this[key] = value; }, getPropertyValue(key) { return this[key] ?? ''; }, removeProperty(key) { delete this[key]; } });
  class SurfaceNode extends MockElement {
    constructor(tag) {
      super(tag); this.nodeType = 1; this.style = style(); this.dataset = {}; this.className = ''; this.ownerDocument = doc;
      this.hidden = false; this.value = ''; this.selectionStart = this.selectionEnd = 0;
    }
    append(...nodes) { for (const node of nodes) { if (node.tagName === 'FRAGMENT') this.append(...node.children); else this.appendChild(node); } }
    replaceChildren(...nodes) { for (const child of this.children) child.parentElement = null; this.children = []; this.append(...nodes); }
    hasChildNodes() { return this.children.length > 0; }
    get childElementCount() { return this.children.length; }
    matches(selector) {
      return selector.split(',').some((part) => {
        const term = part.trim();
        const tag = term.match(/^[\w-]+/);
        if (tag && this.tagName !== tag[0].toUpperCase()) return false;
        for (const [, cls] of term.matchAll(/\.([\w-]+)/g)) if (!this.className.split(' ').includes(cls)) return false;
        for (const [, id] of term.matchAll(/#([\w-]+)/g)) if (this.id !== id) return false;
        for (const [, key, op, value] of term.matchAll(/\[([\w-]+)(\^?=)?["']?([^\]"']*)["']?\]/g)) {
          const actual = key.startsWith('data-') ? (this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] ?? this.getAttribute(key)) : this.getAttribute(key) ?? (key === 'id' ? this.id : undefined);
          if (actual == null || (op === '=' && actual !== value) || (op === '^=' && !actual.startsWith(value))) return false;
        }
        return true;
      });
    }
    closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest(selector) ?? null; }
    querySelectorAll(selector) { return this.children.flatMap((child) => [child, ...child.querySelectorAll(selector)]).filter((child) => child.matches(selector)); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    attachShadow() { this.shadowRoot = new SurfaceNode('shadow'); this.shadowRoot.host = this; return this.shadowRoot; }
    getBoundingClientRect() { return { left: 100, right: 500, top: 600, bottom: 640, width: 400, height: 40 }; }
    focus() { let root = this; while (root.parentElement) root = root.parentElement; root.activeElement = this; }
    setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
  }
  doc.nodeType = 9;
  doc.createElement = (tag) => new SurfaceNode(tag);
  doc.createElementNS = (_, tag) => new SurfaceNode(tag);
  doc.createTextNode = (text) => Object.assign(new SurfaceNode('text'), { textContent: text });
  doc.createDocumentFragment = () => new SurfaceNode('fragment');
  doc.documentElement = new SurfaceNode('html');
  doc.head = doc.documentElement.appendChild(new SurfaceNode('head'));
  doc.body = doc.documentElement.appendChild(new SurfaceNode('body'));
  doc.getElementById = (id) => doc.documentElement.querySelector(`#${id}`);
  doc.querySelectorAll = (selector) => doc.documentElement.querySelectorAll(selector);
  doc.getSelection = () => null;
  doc.defaultView = Object.assign(new EventTarget(), { innerWidth: 1200, innerHeight: 900,
    getComputedStyle: () => ({ display: 'block', visibility: 'visible', opacity: '1' }),
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
  });
  return doc;
}

function surfaceControllers(t) {
  const doc = surfaceFixture();
  const composer = doc.body.appendChild(doc.createElement('textarea'));
  const q = new quote.QuoteTrayController({ getComposer: () => composer });
  q.doc = doc; q.win = doc.defaultView;
  q.addChip({ kind: 'selection', label: 'selection', content: 'quoted text' });
  const d = new draft.DraftQueueController({ document: doc, storage: null, conversationId: 'surface-test' });
  d.attach({ getComposerEl: () => composer, getComposerValue: () => '', getConversationId: () => 'surface-test' });
  d.enqueue('queued text'); d.expanded = true; d.render();
  const s = new snippets.PromptSnippetController(); s.attach(doc); s.openAt(composer.getBoundingClientRect(), '');
  const scroller = doc.createElement('main'); Object.assign(scroller, { scrollTop: 1500, scrollHeight: 2000, clientHeight: 500 });
  const j = new dom.DomTurboController({ document: doc, findTurnElements: () => [], findScrollContainer: () => scroller });
  scroller.dispatchEvent(Object.assign(new Event('wheel'), { deltaY: -120 })); scroller.scrollTop = 1000; scroller.dispatchEvent(new Event('scroll'));
  t.after(() => { q.dispose(); d.dispose(); s.dispose(); j.dispose(); });
  return { doc, q, d, s, j };
}

const layerPalette = await importTs('src/cdp-layer/prism-fx.ts');
for (const name of names) {
  test(`Layer 2 palette: ${name} imports shared resolver and removes obsolete surfaces`, () => {
    const source = readFileSync(join(ROOT, `src/cdp-layer/${name}.ts`), 'utf8');
    assert.match(source, /import\s*\{\s*resolveLayer2SurfacePalette\s*\}\s*from '\.\/prism-fx\.js'/);
    assert.doesNotMatch(source, /#252a36|#dfe6f0|#13161e/i);
  });
}

test('Layer 2 palette: all four live surfaces immediately follow theme, boolean darkness and accent updates', (t) => {
  const { q, d, s, j } = surfaceControllers(t);
  for (const options of [
    { themeMode: 'aurora', isDark: true }, { themeMode: 'crystal', isDark: false },
    { themeMode: 'obsidian', isDark: true, accentPreset: 'iris' },
  ]) {
    const pal = layerPalette.resolveLayer2SurfacePalette(options.themeMode, options.isDark, options.accentPreset);
    if (options.themeMode === 'aurora') {
      assert.equal(pal.panelBg, '#111930'); assert.equal(pal.surfaceRaised, '#182342');
      assert.equal(pal.border, 'rgba(125, 211, 252, 0.16)'); assert.equal(pal.accent, '#38bdf8');
    }
    const textarea = d.shadow.querySelector('textarea');
    for (const controller of [q, d, s, j]) controller.updateOptions(options);
    for (const css of [q.tray.style.textContent, d.style.textContent]) {
      for (const value of [pal.panelBg, pal.surfaceRaised, pal.surfaceSelected, pal.surfaceWell, pal.border, pal.borderStrong, pal.shadow, pal.text, pal.accent, pal.accentFg, pal.accentSoft, pal.ok, pal.warn, pal.danger]) assert.ok(css.includes(value), value);
    }
    assert.equal(s.host.style['--bg'], pal.panelBg); assert.equal(s.host.style['--raised'], pal.surfaceRaised);
    assert.equal(s.host.style['--border'], pal.border); assert.equal(s.host.style['--shadow'], pal.shadow);
    assert.equal(s.host.style['--accent'], pal.accent); assert.equal(s.host.style['--accent-fg'], pal.accentFg);
    for (const value of [pal.panelBg, pal.borderStrong, pal.shadow, pal.accent, pal.text]) assert.ok(j.jumpHost.shadowRoot.innerHTML.includes(value), value);
    assert.equal(d.shadow.querySelector('textarea'), textarea);
  }
  // 回调形式仍受支持；显式浅色主题不能被宿主深色标记覆盖。
  for (const controller of [q, d, s, j]) controller.updateOptions({ getThemeMode: () => 'crystal', isDark: () => true, getAccentPreset: () => 'iris' });
  const pal = layerPalette.resolveLayer2SurfacePalette('crystal', true, 'iris');
  assert.ok(q.tray.style.textContent.includes(pal.accent)); assert.ok(d.style.textContent.includes(pal.accent));
  assert.equal(s.host.style['--accent'], pal.accent); assert.ok(j.jumpHost.shadowRoot.innerHTML.includes(pal.accent));
});

test('Layer 2 palette: opaque overrides accept hex/RGB and reject alpha, injection and out-of-range channels', (t) => {
  const { q, d, s, j } = surfaceControllers(t);
  const fallback = layerPalette.resolveLayer2SurfacePalette('aurora', true).panelBg;
  for (const [value, expected] of [[' #abc ', '#abc'], ['rgb(12, 34, 56)', 'rgb(12, 34, 56)'], ['#123456', '#123456'], ['rgba(0,0,0,.5)', fallback], ['#1234', fallback], ['rgb(256,0,0)', fallback], ['red;display:none', fallback]]) {
    for (const controller of [q, d, s, j]) controller.updateOptions({ themeMode: 'aurora', isDark: true, resolveBg: () => value });
    assert.ok(q.tray.style.textContent.includes(`--bg:${expected};`));
    assert.ok(d.style.textContent.includes(`--bg:${expected};`));
    assert.equal(s.host.style['--bg'], expected);
    assert.ok(j.jumpHost.shadowRoot.innerHTML.includes(`background:${expected};`));
  }
});

test('Quote surfaces: selection pill removed, semantic dots, compact token badges and primary action preserved', (t) => {
  const { doc, q } = surfaceControllers(t);
  const css = q.tray.style.textContent;
  assert.doesNotMatch(css, /\.pill\{/);
  assert.match(css, /animation:qt-enter 110ms cubic-bezier\(0\.2, 0, 0, 1\)/);
  assert.match(css, /svg\{width:13px;height:13px.*?stroke-width:1\.5/);
  assert.equal(doc.getElementById(quote.SELECTION_PILL_HOST_ID), null);
  doc.dispatchEvent(new Event('selectionchange'));
  assert.equal(doc.getElementById(quote.SELECTION_PILL_HOST_ID), null);
  for (const kind of ['file_lines', 'file_path', 'session_summary', 'stack_trace']) q.addChip({ kind, label: kind, content: kind });
  assert.deepEqual(q.tray.panel.querySelectorAll('.kind-dot').map((dot) => dot.dataset.kind), ['selection', 'file_lines', 'file_path', 'session_summary', 'stack_trace']);
  assert.match(css, /\.tokens\{border-radius:999px;background:var\(--well\);border:1px solid var\(--border\);padding:1px 6px/);
  assert.match(css, /\.toolbar \.accent\{background:var\(--accent\);color:var\(--accent-fg\)/);
  assert.equal(q.tray.panel.querySelector('[data-action="expand"]').className, 'accent');
});

function shadowEvent(shadow, target, type, fields = {}) {
  const event = new Event(type, { cancelable: true });
  Object.defineProperty(event, 'target', { value: target });
  Object.assign(event, fields); shadow.dispatchEvent(event); return event;
}

test('Draft queue: double click focuses inline editor, modifier Enter saves, Escape cancels, IME blocks and dispose removes listeners', (t) => {
  const { d } = surfaceControllers(t);
  const shadow = d.shadow;
  assert.equal(shadow.querySelector('kbd').textContent, '⌘⇧↵');
  assert.equal(shadow.querySelector('.seq-pill').textContent, '01');
  assert.match(d.style.textContent, /\.primary,\.primary:hover\{background:var\(--accent\);color:var\(--accent-fg\)/);
  assert.equal(d.renderRecovery({ text: 'recover', redacted: false }).querySelector('.primary').textContent, '恢复草稿');
  for (const modifier of ['metaKey', 'ctrlKey']) {
    const text = shadow.querySelector('.item-text');
    assert.equal(text.dataset.itemId, d.getQueue()[0].id);
    shadowEvent(shadow, text, 'dblclick');
    const input = shadow.querySelector('textarea'); assert.ok(input); assert.equal(shadow.activeElement, input);
    input.value = `saved ${modifier}`;
    const options = { key: 'Enter', [modifier]: true };
    assert.equal(shadowEvent(shadow, input, 'keydown', { ...options, isComposing: true }).defaultPrevented, false);
    assert.equal(shadowEvent(shadow, input, 'keydown', { ...options, keyCode: 229 }).defaultPrevented, false);
    shadow.dispatchEvent(new Event('compositionstart'));
    assert.equal(shadowEvent(shadow, input, 'keydown', options).defaultPrevented, false);
    d.updateOptions({ themeMode: 'aurora', isDark: true });
    assert.ok(d.style.textContent.includes('--bg:#111930;')); assert.equal(shadow.querySelector('textarea'), input);
    shadow.dispatchEvent(new Event('compositionend'));
    const current = shadow.querySelector('textarea'); current.value = `saved ${modifier}`;
    assert.equal(shadowEvent(shadow, current, 'keydown', options).defaultPrevented, true);
    assert.equal(d.getQueue()[0].text, `saved ${modifier}`); assert.equal(shadow.querySelector('textarea'), null);
  }
  shadowEvent(shadow, shadow.querySelector('.item-text'), 'dblclick');
  const input = shadow.querySelector('textarea'); input.value = 'discard this';
  shadowEvent(shadow, input, 'keydown', { key: 'Escape' });
  assert.equal(d.getQueue()[0].text, 'saved ctrlKey'); assert.equal(shadow.querySelector('textarea'), null);
  const detached = shadow.querySelector('.item-text');
  d.dispose(); shadowEvent(shadow, detached, 'dblclick');
  assert.equal(d.editingId, null); assert.equal(d.cleanups.length, 0);
});

test('Snippet and scroll surfaces: soft trigger, selected rail, keyboard caps, optical pill and motion guards', (t) => {
  const { q, d, s, j } = surfaceControllers(t);
  const css = s.shadow.querySelector('style').textContent;
  assert.match(css, /\.trigger\s*\{[^}]*background: var\(--accent-soft\)/);
  assert.match(css, /\.item\[aria-selected="true"\]::before\s*\{[^}]*width: 2px; background: var\(--accent\)/);
  assert.match(s.shadow.querySelector('footer').innerHTML, /<kbd>↑<\/kbd><kbd>↓<\/kbd>/);
  assert.equal(s.shadow.querySelectorAll('[aria-selected="true"]').length, 1);
  assert.match(j.jumpHost.shadowRoot.innerHTML, /padding:0 13px;border-radius:999px/);
  assert.doesNotMatch(j.jumpHost.shadowRoot.innerHTML, /class="dot"|\.dot\{/);
  for (const controller of [q, d, s, j]) controller.updateOptions({ motionLevel: 'off' });
  assert.match(q.tray.style.textContent, /transition:none!important;animation:none!important/);
  assert.match(d.style.textContent, /transition:none!important;animation:none!important/);
  assert.equal(s.host.dataset.motion, 'off');
  assert.match(j.jumpHost.shadowRoot.innerHTML, /button\{animation:none;transition:none\}/);
  for (const text of [css, q.tray.style.textContent, d.style.textContent, j.jumpHost.shadowRoot.innerHTML]) assert.match(text, /prefers-reduced-motion/);
});

// 使用可追踪时钟和局部观察器验证生命周期，不依赖真实等待。
function turboFixture(t, count = 8, options = {}) {
  let now = 1000; let serial = 0;
  const timers = new Map(); const observers = []; const listeners = new Map();
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'setTimeout', (fn, delay) => { const id = ++serial; timers.set(id, { fn, at: now + delay }); return id; });
  t.mock.method(globalThis, 'clearTimeout', (id) => timers.delete(id));
  const track = (target) => {
    const active = new Set(); listeners.set(target, active);
    const add = target.addEventListener.bind(target); const remove = target.removeEventListener.bind(target);
    target.addEventListener = (type, fn, opts) => { active.add(fn); add(type, fn, opts); };
    target.removeEventListener = (type, fn, opts) => { active.delete(fn); remove(type, fn, opts); };
    return target;
  };
  class Observer {
    constructor(callback) { this.callback = callback; this.targets = new Map(); observers.push(this); }
    observe(target, opts) { this.targets.set(target, opts); }
    disconnect() { this.targets.clear(); }
  }
  const doc = surfaceFixture(); track(doc); track(doc.defaultView);
  doc.defaultView.MutationObserver = Observer; doc.defaultView.ResizeObserver = Observer;
  const scroller = track(doc.body.appendChild(doc.createElement('main')));
  Object.assign(scroller, { scrollTop: 1500, scrollHeight: 2000, clientHeight: 500 });
  scroller.getBoundingClientRect = () => jumpRect(0, 800, 1100);
  const turns = Array.from({ length: count }, (_, i) => {
    const el = scroller.appendChild(doc.createElement('article'));
    el.offsetHeight = i === 0 ? 321.6 : 480;
    // CSSStyleDeclaration 的驼峰属性与 CSS 属性名称共用同一存储。
    Object.defineProperty(el.style, 'containIntrinsicBlockSize', {
      get() { return this['contain-intrinsic-block-size'] ?? ''; },
      set(value) { this['contain-intrinsic-block-size'] = value; },
    });
    if (i === 0) el.style.containIntrinsicBlockSize = 'auto 175px';
    return el;
  });
  const controller = new dom.DomTurboController({ document: doc, findTurnElements: () => turns, findScrollContainer: () => scroller, ...options });
  t.after(() => controller.dispose());
  const tick = async (ms) => {
    const end = now + ms;
    for (;;) {
      const next = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      now = next[1].at; timers.delete(next[0]); next[1].fn(); await Promise.resolve();
    }
    now = end;
  };
  const intent = (type, fields = {}, target = scroller) => shadowEvent(scroller, target, type, fields);
  const scroll = (top) => { scroller.scrollTop = top; scroller.dispatchEvent(new Event('scroll')); };
  const marks = () => turns.map((el) => el.getAttribute(dom.DOM_TURBO_TURN_ATTR));
  return { doc, scroller, turns, controller, tick, intent, scroll, marks, timers, observers, listeners };
}

test('ScrollAnchorGuard: first samples, jitter, downward and non-user movement never lock', () => {
  const guard = new dom.ScrollAnchorGuard();
  for (const reset of [() => {}, () => guard.reset(), () => guard.jumpToBottom()]) {
    reset();
    for (const top of [1000, 992, 990, 1100]) assert.equal(guard.onScroll(metrics(top)).action, 'none');
    assert.equal(guard.onScroll(metrics(900, false)).action, 'none');
    assert.equal(guard.onScroll(metrics(891)).action, 'locked');
  }
});

for (const [type, fields, expected] of [
  ['pointerdown', { clientX: 600, clientY: 400 }, false],
  ['pointerdown', { clientX: 1081, clientY: 400 }, false],
  ['pointerdown', { clientX: 1101, clientY: 400 }, false],
  ['pointerdown', { clientX: 1090, clientY: 801 }, false],
  ['pointerdown', { clientX: 1082, clientY: 0 }, true],
  ['pointerdown', { clientX: 1100, clientY: 800 }, true],
  ['wheel', { deltaY: 60 }, false], ['wheel', { deltaY: 0 }, false], ['wheel', {}, false],
  ['wheel', { deltaY: -60 }, true], ['touchstart', {}, false], ['touchmove', {}, true],
  ...['PageUp', 'ArrowUp', 'Home'].map((key) => ['keydown', { key }, true]),
  ...['PageDown', 'ArrowDown', 'End', ' '].map((key) => ['keydown', { key }, false]),
  ['keydown', { key: 'PageUp', isComposing: true }, false], ['keydown', { key: 'PageUp', keyCode: 229 }, false],
]) {
  test(`DomTurboController: intent ${type} ${JSON.stringify(fields)} locks=${expected}`, (t) => {
    const f = turboFixture(t);
    f.intent(type, fields); f.scroll(1000);
    assert.equal(f.controller.getScrollLockState().locked, expected);
  });
}

for (const tag of ['input', 'textarea', 'contenteditable', 'data-lexical-editor']) {
  test(`DomTurboController: editor ${tag} and active IME ignore navigation`, (t) => {
    const f = turboFixture(t); const editor = f.doc.createElement(['input', 'textarea'].includes(tag) ? tag : 'div');
    if (editor.tagName === 'DIV') editor.setAttribute(tag, 'true');
    f.intent('keydown', { key: 'PageUp' }, editor); f.scroll(1000);
    assert.equal(f.controller.getScrollLockState().locked, false);
    f.doc.dispatchEvent(new Event('compositionstart'));
    f.intent('wheel', { deltaY: -60 }); f.scroll(800);
    assert.equal(f.controller.getScrollLockState().locked, false);
  });
}

for (const [type, fields] of [['wheel', { deltaY: 60 }], ...['PageDown', 'ArrowDown', 'End', ' '].map((key) => ['keydown', { key }])]) {
  test(`DomTurboController: locked downward ${type} ${JSON.stringify(fields)} unlocks`, async (t) => {
    const f = turboFixture(t); f.intent('wheel', { deltaY: -60 }); f.scroll(1000);
    await f.tick(400); f.intent(type, fields); f.scroll(1500);
    assert.equal(f.controller.getScrollLockState().locked, false);
    assert.equal(f.controller.jumpHost, null);
  });
}

test('DomTurboController: six recent turns, measured cache and exact style restoration', (t) => {
  assert.equal(dom.DOM_TURBO_PRESERVE_RECENT_TURNS, 6);
  const f = turboFixture(t, 6);
  assert.ok(f.marks().every((value) => value === null));
  f.turns.push(f.scroller.appendChild(f.doc.createElement('article')), f.scroller.appendChild(f.doc.createElement('article')));
  f.controller.sync();
  assert.deepEqual(f.marks(), ['1', '1', null, null, null, null, null, null]);
  assert.equal(f.turns[0].style.containIntrinsicBlockSize, 'auto 322px');
  assert.equal(f.turns[1].style.containIntrinsicBlockSize, 'auto 480px');
  f.turns[0].offsetHeight = 240; f.controller.sync();
  assert.equal(f.turns[0].style.containIntrinsicBlockSize, 'auto 322px');
  f.controller.updateOptions({ domTurboEnabled: false });
  assert.equal(f.turns[0].style.containIntrinsicBlockSize, 'auto 175px');
  assert.equal(f.turns[1].style.getPropertyValue('contain-intrinsic-block-size'), '');
  f.turns[0].offsetHeight = 79; f.turns[1].offsetHeight = NaN;
  f.controller.updateOptions({ domTurboEnabled: true });
  assert.equal(f.turns[0].style.containIntrinsicBlockSize, 'auto 175px');
  assert.equal(f.turns[1].style.containIntrinsicBlockSize, '');
  f.controller.updateOptions({ domTurboEnabled: false });
  f.turns[0].offsetHeight = 80; f.turns[1].offsetHeight = 400;
  f.controller.updateOptions({ domTurboEnabled: true });
  assert.equal(f.turns[0].style.containIntrinsicBlockSize, 'auto 80px');
  f.controller.dispose();
  assert.ok(f.marks().every((value) => value === null));
  assert.equal(f.turns[0].style.containIntrinsicBlockSize, 'auto 175px');
  assert.equal(f.turns[1].style.getPropertyValue('contain-intrinsic-block-size'), '');
});

test('DomTurboController: conversation reset clears locks, cards and cache; finite escort and cooldown restore', async (t) => {
  const f = turboFixture(t); const card = f.turns[0].appendChild(f.doc.createElement('details')); card.open = true;
  f.controller.collapseAllHistoryCards();
  f.intent('wheel', { deltaY: -60 }); f.scroll(1000);
  assert.ok(f.controller.jumpHost); assert.equal(card.open, false);
  f.controller.onConversationChanged();
  assert.equal(dom.DOM_TURBO_COOLDOWN_MS, 1200);
  assert.equal(f.controller.getScrollLockState().locked, false); assert.equal(f.controller.jumpHost, null);
  assert.equal(card.open, true); assert.equal(f.turns[0].style.containIntrinsicBlockSize, 'auto 175px');
  f.controller.sync(); assert.ok(f.marks().every((value) => value === null));
  await f.tick(79); assert.equal(f.scroller.scrollTop, 1000);
  await f.tick(1); assert.equal(f.scroller.scrollTop, 1500);
  f.scroller.scrollHeight += 200;
  await f.tick(199); assert.equal(f.scroller.scrollTop, 1500);
  await f.tick(1); assert.equal(f.scroller.scrollTop, 1700);
  f.scroller.scrollHeight += 300;
  await f.tick(319); assert.equal(f.scroller.scrollTop, 1700);
  await f.tick(1); assert.equal(f.scroller.scrollTop, 2000);
  await f.tick(599); assert.ok(f.marks().every((value) => value === null));
  await f.tick(1); assert.deepEqual(f.marks(), ['1', '1', null, null, null, null, null, null]);
  assert.equal(f.timers.size, 0);
});

for (const [type, fields] of [['wheel', { deltaY: -60 }], ['touchmove', {}], ['keydown', { key: 'PageUp' }], ['pointerdown', { clientX: 1095, clientY: 400 }]]) {
  test(`DomTurboController: cooldown ${type} cancels all remaining escorts`, async (t) => {
    const f = turboFixture(t); f.controller.onConversationChanged();
    await f.tick(80); f.intent(type, fields); f.scroll(1000);
    assert.equal(f.controller.cooldownAnchorTimers.size, 0);
    assert.equal(f.controller.userScrolledDuringCooldown, true);
    await f.tick(1120); assert.equal(f.scroller.scrollTop, 1000);
    assert.equal(f.timers.size, 0);
  });
}

test('DomTurboController: ordinary clicks do not cancel escort; restart replaces timers; disabled escort never scrolls', async (t) => {
  const f = turboFixture(t); f.scroll(1000); f.controller.onConversationChanged();
  f.intent('pointerdown', { clientX: 600, clientY: 400 }); f.intent('wheel', { deltaY: 60 });
  assert.equal(f.controller.userScrolledDuringCooldown, false);
  await f.tick(80); assert.equal(f.scroller.scrollTop, 1500);
  f.controller.onConversationChanged(); assert.equal(f.timers.size, 4);
  f.controller.updateOptions({ antiScrollJumpEnabled: false }); f.scroller.scrollTop = 1000;
  await f.tick(1200); assert.equal(f.scroller.scrollTop, 1000); assert.equal(f.timers.size, 0);
});

test('DomTurboController: detached old conversation automatically resets once', async (t) => {
  const f = turboFixture(t); const old = [...f.turns];
  f.intent('wheel', { deltaY: -60 }); f.scroll(1000);
  for (const el of old) { el.remove(); Object.defineProperty(el, 'isConnected', { value: false }); }
  f.turns.splice(0, f.turns.length, ...Array.from({ length: 8 }, () => f.scroller.appendChild(f.doc.createElement('article'))));
  f.controller.sync();
  assert.equal(f.controller.getScrollLockState().locked, false);
  assert.ok(old.every((el) => el.getAttribute(dom.DOM_TURBO_TURN_ATTR) === null));
  assert.equal(old[0].style.containIntrinsicBlockSize, 'auto 175px');
  assert.equal(f.timers.size, 4); f.controller.sync(); assert.equal(f.timers.size, 4);
  await f.tick(1200); assert.equal(f.marks().filter(Boolean).length, 2); assert.equal(f.timers.size, 0);
});

test('DomTurboController: child-only observer, 120ms coalescing, local attributes and complete disposal', async (t) => {
  const f = turboFixture(t);
  assert.deepEqual(f.observers[0].targets.get(f.doc.body), { childList: true, subtree: true });
  assert.equal(dom.DOM_TURBO_SYNC_DEBOUNCE_MS, 120);
  const sync = t.mock.method(f.controller, 'sync');
  const record = { type: 'childList', target: f.turns[0], addedNodes: [f.doc.createElement('span')], removedNodes: [] };
  for (let i = 0; i < 100; i++) f.observers[0].callback([record]);
  assert.equal(f.timers.size, 1); await f.tick(119); assert.equal(sync.mock.callCount(), 0);
  await f.tick(1); assert.equal(sync.mock.callCount(), 1); assert.equal(f.timers.size, 0);
  const dock = f.doc.body.appendChild(f.doc.createElement('div')); dock.id = 'agy-prism-l2-composer-dock';
  const child = dock.appendChild(f.doc.createElement('div')); const grandchild = child.appendChild(f.doc.createElement('div'));
  const mascot = f.doc.body.appendChild(f.doc.createElement('div')); mascot.id = 'agy-prism-l2-mascot-host';
  f.intent('wheel', { deltaY: -60 }); f.scroll(1000);
  const local = f.controller.dockAttrObserver;
  assert.deepEqual(local.targets.get(dock), { attributes: true, attributeFilter: ['hidden', 'style'] });
  assert.deepEqual(local.targets.get(child), { attributes: true, attributeFilter: ['hidden', 'style'] });
  assert.deepEqual(local.targets.get(mascot), { attributes: true, attributeFilter: ['hidden', 'style', 'data-hidden'] });
  assert.equal(local.targets.has(grandchild), false); assert.equal(local.targets.size, 3);
  f.controller.onConversationChanged(); assert.equal(local.targets.size, 0);
  f.observers[0].callback([record]);
  f.intent('wheel', { deltaY: -60 }); f.scroll(900); f.scroll(800);
  f.controller.dockAttrObserver?.callback([]);
  f.controller.dispose();
  assert.equal(f.timers.size, 0); assert.ok(f.observers.every((observer) => observer.targets.size === 0));
  assert.ok([...f.listeners.values()].every((active) => active.size === 0));
  assert.equal(f.doc.head.children.length, 0); assert.equal(f.controller.jumpHost, null);
  assert.equal(f.turns[0].style.containIntrinsicBlockSize, 'auto 175px');
  assert.equal(f.turns[1].style.getPropertyValue('contain-intrinsic-block-size'), '');
  await f.tick(10000); f.controller.onConversationChanged(); assert.equal(f.timers.size, 0);
});


test('DomTurboController: empty hydration preserves switch detection and pending cooldown disposal leaves no work', async (t) => {
  const f = turboFixture(t); const old = [...f.turns];
  for (const el of old) { el.remove(); Object.defineProperty(el, 'isConnected', { value: false }); }
  f.turns.length = 0; f.controller.sync();
  assert.equal(f.timers.size, 0);
  f.turns.push(...Array.from({ length: 8 }, () => f.scroller.appendChild(f.doc.createElement('article'))));
  f.controller.sync(); assert.equal(f.timers.size, 4);
  f.observers[0].callback([{ type: 'childList', target: f.turns[0], addedNodes: [f.doc.createElement('span')], removedNodes: [] }]);
  assert.equal(f.timers.size, 5);
  f.controller.dispose(); assert.equal(f.timers.size, 0);
  assert.equal(f.controller.cooldownAnchorTimers.size, 0); assert.equal(f.controller.cooldownTimer, null);
  assert.equal(f.controller.timer, null);
  const top = f.scroller.scrollTop; await f.tick(10000); assert.equal(f.scroller.scrollTop, top);
  assert.ok(f.observers.every((observer) => observer.targets.size === 0));
  assert.ok([...f.listeners.values()].every((active) => active.size === 0));
});

test('DomTurboController: turns becoming recent restore custom and empty intrinsic styles', (t) => {
  const f = turboFixture(t);
  f.turns.splice(6); f.controller.sync();
  assert.ok(f.marks().every((value) => value === null));
  assert.equal(f.turns[0].style.containIntrinsicBlockSize, 'auto 175px');
  assert.equal(f.turns[1].style.getPropertyValue('contain-intrinsic-block-size'), '');
});

test('DraftQueueController: typing "1. " into ordered list does not falsely trigger recovery banner', (t) => {
  const { doc, editor } = lexicalComposer(t, '');
  const controller = new draft.DraftQueueController({ document: doc, storage: null, conversationId: 'conv-md-list' });
  t.after(() => controller.dispose());
  controller.attach({ getComposerEl: () => editor, getConversationId: () => 'conv-md-list' });
  // 1. 输入 "1." 并记录草稿
  editor.innerText = '1.';
  const e1 = new Event('input'); Object.assign(e1, { inputType: 'insertText', data: '.' });
  editor.dispatchEvent(e1);
  assert.equal(controller.store.getSavedDraft('conv-md-list')?.text, '1.');
  // 2. 输入空格触发 Lexical Markdown Shortcut，DOM 变为 <ol><li></li></ol> 且 innerText 为空
  editor.innerText = '';
  const ol = editor.appendChild(new MockElement('ol'));
  ol.appendChild(new MockElement('li'));
  const e2 = new Event('input'); Object.assign(e2, { inputType: 'insertText', data: ' ' });
  editor.dispatchEvent(e2);
  assert.equal(draft.hasStructuredComposerContent(editor), true);
  assert.equal(controller.store.getPendingRecovery(), null, '有序列表转换期间不应误弹草稿框');
  // 3. 随后的 MutationObserver 同步同样不应误弹草稿框
  controller.syncComposer('mutation');
  assert.equal(controller.store.getPendingRecovery(), null);
  // 4. 用户按 Backspace 删掉空列表回到空段落后，应主动清理草稿且不弹恢复框
  ol.remove();
  const e3 = new Event('input'); Object.assign(e3, { inputType: 'deleteContentBackward' });
  editor.dispatchEvent(e3);
  assert.equal(draft.hasStructuredComposerContent(editor), false);
  assert.equal(controller.store.getPendingRecovery(), null);
  assert.equal(controller.store.getSavedDraft('conv-md-list'), null);
});

test('DraftQueueController: Escape dismisses visible recovery banner from document and respects IME/modifiers/editing', (t) => {
  const { d } = surfaceControllers(t);
  const doc = d.doc;
  d.store.recordInput('surface-test', '待恢复草稿内容');
  d.store.observeComposerValue('surface-test', '', { reason: 'hydrate' });
  d.render();
  assert.ok(d.store.getPendingRecovery());
  assert.equal(d.host.hidden, false);
  const key = (extra = {}) => {
    const ev = new Event('keydown', { cancelable: true });
    Object.assign(ev, { key: 'Escape', ...extra });
    doc.dispatchEvent(ev);
    return ev;
  };
  // 修饰键与拼字态不误取消草稿框
  assert.equal(key({ ctrlKey: true }).defaultPrevented, false);
  assert.equal(key({ isComposing: true }).defaultPrevented, false);
  assert.ok(d.store.getPendingRecovery());
  // 正在编辑队列项时不误取消草稿框
  d.editingId = d.getQueue()[0].id;
  assert.equal(key().defaultPrevented, false);
  assert.ok(d.store.getPendingRecovery());
  d.editingId = null;
  // 正常按下 Escape 立即关闭并放弃草稿框
  assert.equal(key().defaultPrevented, true);
  assert.equal(d.store.getPendingRecovery(), null);
  assert.equal(d.store.getSavedDraft('surface-test'), null);
});

test('QuoteTrayController: file URI capsules resolve absolute paths on hover without swallowing Chinese prefixes', () => {
  const doc = surfaceFixture();
  const root = doc.body.appendChild(doc.createElement('article'));
  const li = root.appendChild(doc.createElement('li'));
  const capsule1 = li.appendChild(doc.createElement('span'));
  capsule1.setAttribute('data-uri', 'file:///Users/dev/lanes/acx-charge/InternalChargeControllerImpl.java#L96');
  capsule1.textContent = 'InternalChargeControllerImpl.java#L96';
  capsule1.getBoundingClientRect = () => ({ left: 100, top: 20, right: 320, bottom: 40, width: 220, height: 20 });
  const capsule2 = li.appendChild(doc.createElement('a'));
  capsule2.setAttribute('href', 'file:///Users/dev/lanes/acx-charge/InternalChargeControllerImpl.java#L322-L344');
  capsule2.textContent = 'L322-L344';
  capsule2.getBoundingClientRect = () => ({ left: 340, top: 20, right: 430, bottom: 40, width: 90, height: 20 });
  const noLineCapsule = li.appendChild(doc.createElement('a'));
  noLineCapsule.setAttribute('href', 'file:///Users/dev/lanes/acx-charge/InternalChargeControllerImpl.java');
  noLineCapsule.textContent = 'InternalChargeControllerImpl.java';
  noLineCapsule.getBoundingClientRect = () => ({ left: 450, top: 20, right: 620, bottom: 40, width: 170, height: 20 });

  const controller = new quote.QuoteTrayController({
    getMessageRoot: () => root,
    onPathLineQuickLook: () => ({ ok: true, content: 'line 96' }),
  });
  controller.doc = doc;
  controller.win = doc.defaultView;
  try {
    const t1 = controller.pathAtPoint(capsule1, root, 150, 30);
    assert.ok(t1);
    assert.equal(t1.match.path, '/Users/dev/lanes/acx-charge/InternalChargeControllerImpl.java');
    assert.equal(t1.match.line, 96);
    assert.equal(t1.match.raw, 'InternalChargeControllerImpl.java#L96');

    const t2 = controller.pathAtPoint(capsule2, root, 360, 30);
    assert.ok(t2);
    assert.equal(t2.match.path, '/Users/dev/lanes/acx-charge/InternalChargeControllerImpl.java');
    assert.equal(t2.match.line, 322);
    assert.equal(t2.match.endLine, 344);
    assert.equal(t2.match.raw, 'InternalChargeControllerImpl.java#L322-L344');

    assert.equal(controller.pathAtPoint(noLineCapsule, root, 500, 30), null);
  } finally {
    controller.dispose();
  }
});
