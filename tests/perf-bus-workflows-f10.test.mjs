import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { auditTopLevelHasSelectors, flattenTopLevelIsSelectors } from '../scripts/css-flatten.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function importTs(relPath) {
  const result = await esbuild.build({
    entryPoints: [join(repoRoot, relPath)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

test('F10: 构建期 CSS :is() 扁平化与顶层 :has() 静态性能门禁', () => {
  const sample = `
/* :is(.comment-ignored) */
:is(.btn, .link) > span { color: var(--text); }
.card :is(h2, h3) { font-weight: 600; }
@media (max-width: 600px) { .x { display: none; } }
`;
  const { css, flattenedRules } = flattenTopLevelIsSelectors(sample);
  assert.equal(flattenedRules, 2);
  assert.match(css, /\.btn > span,\s*\.link > span\s*\{/);
  assert.match(css, /\.card h2,\s*\.card h3\s*\{/);
  assert.match(css, /\/\* :is\(\.comment-ignored\) \*\//, '注释内文本不应被改写');

  const badCss = 'html:has(.foo) { color: red; }\n.local:has(.bar) { color: blue; }\nbody:has(.baz) { margin: 0; }';
  const violations = auditTopLevelHasSelectors(badCss);
  assert.equal(violations.length, 2);
  assert.equal(violations[0].line, 1);
  assert.equal(violations[1].line, 3);

  // 真实仓库主样式表必须零顶层 :has() 违规
  const realStyles = readFileSync(join(repoRoot, 'src/app-ui/styles.css'), 'utf8');
  assert.deepEqual(auditTopLevelHasSelectors(realStyles), []);
});

test('F10: PrismDomBus 帧级 Read-then-Write 顺序批处理与 CanvasVramReclaimer 0x0 显存回收', async () => {
  const mod = await importTs('src/cdp-layer/dom-bus.ts');
  const bus = new mod.PrismDomBus(null);
  const order = [];
  bus.scheduleWrite(() => order.push('w1'));
  bus.scheduleRead(() => order.push('r1'));
  bus.scheduleWrite(() => order.push('w2'));
  bus.scheduleRead(() => order.push('r2'));
  bus.flushNow();
  assert.deepEqual(order, ['r1', 'r2', 'w1', 'w2'], '所有读取必须先于写入批量执行');
  bus.dispose();

  const fakeCanvas = { width: 1280, height: 720 };
  let reclaimedCount = 0;
  const reclaimer = new mod.CanvasVramReclaimer(() => [fakeCanvas], {
    idleMs: 60,
    onReclaim: () => {
      reclaimedCount += 1;
    }
  });
  reclaimer.scheduleReclaim();
  await new Promise((r) => setTimeout(r, 110));
  assert.equal(fakeCanvas.width, 0);
  assert.equal(fakeCanvas.height, 0);
  assert.equal(reclaimedCount, 1);
  assert.equal(reclaimer.isReclaimed(), true);

  // markActive 取消已排队回收
  fakeCanvas.width = 800;
  fakeCanvas.height = 600;
  reclaimer.markActive();
  reclaimer.scheduleReclaim();
  reclaimer.markActive();
  await new Promise((r) => setTimeout(r, 90));
  assert.equal(fakeCanvas.width, 800);
  reclaimer.dispose();
});

test('F10: ContextAutoCompactGuard 临界自动压缩守卫（默认关闭、空闲门控、防草稿覆盖与冷却窗）', async () => {
  const mod = await importTs('src/cdp-layer/context-guard.ts');
  const guard = new mod.ContextAutoCompactGuard({ enabled: false, thresholdPercent: 85, cooldownMs: 60_000 });
  assert.equal(
    guard.evaluate({ conversationId: 'c1', usagePercent: 92, isRunning: false, compactingInProgress: false, nowMs: 1000 }),
    'disabled'
  );

  guard.updateOptions({ enabled: true, thresholdPercent: 85 });
  assert.equal(
    guard.evaluate({ conversationId: 'c1', usagePercent: 84.9, isRunning: false, compactingInProgress: false, nowMs: 1000 }),
    'below_threshold'
  );
  assert.equal(
    guard.evaluate({ conversationId: 'c1', usagePercent: 90, isRunning: true, compactingInProgress: false, nowMs: 1000 }),
    'busy'
  );
  assert.equal(
    guard.evaluate({ conversationId: 'c1', usagePercent: 90, isRunning: false, compactingInProgress: false, hasUnsentDraft: true, nowMs: 1000 }),
    'has_draft'
  );
  assert.equal(
    guard.evaluate({ conversationId: 'c1', usagePercent: 88, isRunning: false, compactingInProgress: false, hasUnsentDraft: false, nowMs: 1000 }),
    'trigger'
  );
  assert.equal(
    guard.evaluate({ conversationId: 'c1', usagePercent: 91, isRunning: false, compactingInProgress: false, hasUnsentDraft: false, nowMs: 30_000 }),
    'cooldown'
  );
  assert.equal(
    guard.evaluate({ conversationId: 'c1', usagePercent: 91, isRunning: false, compactingInProgress: false, hasUnsentDraft: false, nowMs: 62_000 }),
    'trigger'
  );
});

test('F10: ComposerDraftStore 跨重启草稿脱敏暂存、按会话隔离与空文本清理', async () => {
  const mod = await importTs('src/cdp-layer/composer-enhancements.ts');
  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v)
  };
  const store = new mod.ComposerDraftStore(storage);
  const saved = store.saveDraft('conv-1', '继续排查 API 问题，token=sk-liveSecret9988776655443322 勿泄露', 1000);
  assert.ok(saved && !saved.includes('sk-liveSecret9988776655443322'), '暂存草稿必须自动脱敏密钥');
  assert.equal(store.getDraft('conv-1')?.text, saved);
  assert.equal(store.getDraft('conv-other'), null);

  // 超过 12 条按更新时间保留最新 12 条
  for (let i = 2; i <= 15; i += 1) {
    store.saveDraft(`conv-${i}`, `草稿内容 #${i}`, 1000 + i);
  }
  assert.equal(store.getDraft('conv-1'), null, '超上限时应淘汰最早草稿');
  assert.equal(store.getDraft('conv-15')?.text, '草稿内容 #15');

  // 发送后清空自动删档
  store.saveDraft('conv-15', '   ');
  assert.equal(store.getDraft('conv-15'), null);

  // 草稿恢复判定：同页面未离开不原地误弹窗；已发送内容自动去重清档；新对话严禁串台；跨重启或切回才提示
  store.saveDraft('conv-live', '帮我分析这个问题 token=sk-liveSecret9988776655443322', 2000, 'page-A');
  const liveRec = store.getDraft('conv-live');
  assert.equal(liveRec?.originSessionId, 'page-A');

  // 1) 同页面当前会话未离开过，即便输入框暂时为空也不原地误报草稿
  assert.deepEqual(
    mod.resolveDraftRestorePreview({
      conversationId: 'conv-live',
      isNewChat: false,
      currentEditorText: '',
      stored: liveRec,
      currentPageSessionId: 'page-A',
      hasLeftConversation: false
    }),
    { preview: null, shouldClearStored: false }
  );

  // 2) 若对话流最新一条用户消息与草稿一致（含脱敏匹配），视为正常已发送并要求清理缓存
  assert.deepEqual(
    mod.resolveDraftRestorePreview({
      conversationId: 'conv-live',
      isNewChat: false,
      currentEditorText: '',
      stored: liveRec,
      currentPageSessionId: 'page-B',
      hasLeftConversation: true,
      latestSentUserMessageText: '帮我分析这个问题 token=sk-liveSecret9988776655443322'
    }),
    { preview: null, shouldClearStored: true }
  );

  // 3) 若刚通过提交动作发出了同段文本，要求清理缓存且不弹窗
  assert.deepEqual(
    mod.resolveDraftRestorePreview({
      conversationId: 'conv-live',
      isNewChat: false,
      currentEditorText: '',
      stored: liveRec,
      currentPageSessionId: 'page-B',
      hasLeftConversation: true,
      recentlySubmittedText: '帮我分析这个问题 token=sk-liveSecret9988776655443322'
    }),
    { preview: null, shouldClearStored: true }
  );

  // 4) 新建对话绝不提示旧草稿
  assert.deepEqual(
    mod.resolveDraftRestorePreview({
      conversationId: 'conv-live',
      isNewChat: true,
      currentEditorText: '',
      stored: liveRec,
      currentPageSessionId: 'page-B',
      hasLeftConversation: true
    }),
    { preview: null, shouldClearStored: false }
  );

  // 5) 跨重启（page-B）且确实未发送时才弹出恢复条
  assert.deepEqual(
    mod.resolveDraftRestorePreview({
      conversationId: 'conv-live',
      isNewChat: false,
      currentEditorText: '',
      stored: liveRec,
      currentPageSessionId: 'page-B',
      hasLeftConversation: false,
      latestSentUserMessageText: '上一条已经聊完的旧消息'
    }),
    { preview: liveRec.text, shouldClearStored: false }
  );

  // 6) 同页面切离会话后再切回，且未发送时弹出恢复条
  assert.deepEqual(
    mod.resolveDraftRestorePreview({
      conversationId: 'conv-live',
      isNewChat: false,
      currentEditorText: '',
      stored: liveRec,
      currentPageSessionId: 'page-A',
      hasLeftConversation: true,
      latestSentUserMessageText: '上一条已经聊完的旧消息'
    }),
    { preview: liveRec.text, shouldClearStored: false }
  );
});

test('F10: 侧栏 /btw 旁白分支、FIFO 防跳动与清已读按钮 + routedModel 灰路由微标静态接线契约', () => {
  const switcherSrc = readFileSync(join(repoRoot, 'src/cdp-layer/sidebar-switcher.ts'), 'utf8');
  const sidecarSrc = readFileSync(join(repoRoot, 'src/cdp-layer/sidecar.ts'), 'utf8');
  const popSrc = readFileSync(join(repoRoot, 'src/cdp-layer/popover-views.ts'), 'utf8');
  const clientSrc = readFileSync(join(repoRoot, 'src/cdp-layer/injected-client.ts'), 'utf8');

  assert.match(sidecarSrc, /readBtwParentsMap/);
  assert.match(switcherSrc, /data-tree-action="toggle-fifo"/);
  assert.match(switcherSrc, /data-tree-action="clear-unread"/);
  assert.match(switcherSrc, /btw-glyph/);
  assert.match(popSrc, /s\?\.routedModel/);
  assert.match(clientSrc, /routed-bolt/);
  assert.match(clientSrc, /ContextAutoCompactGuard/);
  assert.match(clientSrc, /ComposerDraftStore/);
  assert.match(clientSrc, /resolveDraftRestorePreview/);
  assert.match(clientSrc, /markDraftSubmitted/);
});
