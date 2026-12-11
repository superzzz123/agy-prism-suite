import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const readSrc = (relPath) => readFileSync(join(repoRoot, relPath), 'utf8');

test('静态回归门禁：侧栏拖放与输入法复位、Fork 遮罩嵌套 finally、重注入提前挂接清理与 LEGACY_IDS 完备', () => {
  const sidebarSrc = readSrc('src/cdp-layer/sidebar-switcher.ts');
  assert.match(
    sidebarSrc,
    /private finishDrag\([\s\S]*?this\.releaseTreePointer\(false\)/,
    'finishDrag 必须同步复位 treePointerActive 防止丢 pointerup 导致分区树冻结'
  );
  assert.match(
    sidebarSrc,
    /if \(action === 'cancel-editor'\) \{\s*this\.composing = false;/,
    '取消内联编辑器必须同步重置 this.composing 防止 Esc 与快捷键失效'
  );
  assert.match(
    sidebarSrc,
    /anchorHidden \|\| outOfViewport/,
    'syncSidebarTreeGeometry 必须校验隐藏与滑出视口状态防止幽灵侧栏遮罩'
  );

  const forkSrc = readSrc('src/cdp-layer/native-fork-menu.ts');
  assert.match(
    forkSrc,
    /finally\s*\{\s*try\s*\{\s*await dismissOpenedNativeMenus[\s\S]*?\}\s*finally\s*\{\s*releaseCloak\(\);\s*hooks\?\.onProbeEnd\?\.\(\);/,
    'probeNativeForkOptions 必须通过嵌套 try/finally 确保 releaseCloak 与 onProbeEnd 绝不因异常跳过'
  );

  const clientSrc = readSrc('src/cdp-layer/injected-client.ts');
  const cleanupIdx = clientSrc.indexOf('window.__agyPrismLayer2Cleanup =');
  const syncAnchorsIdx = clientSrc.indexOf('syncComposerAnchors();');
  assert.ok(cleanupIdx > 0 && syncAnchorsIdx > 0 && cleanupIdx < syncAnchorsIdx,
    '__agyPrismLayer2Cleanup 必须在初始化早期挂接，早于控制器注册与 syncComposerAnchors');
  for (const id of [
    'agy-prism-l2-surface-polish',
    'agy-prism-l2-motion-springs',
    'agy-prism-l2-ambient-wallpaper',
    'agy-prism-l2-stream-highlight-style',
    'agy-prism-l2-fx-canvas',
    'agy-prism-l2-mascot-chat',
    'agy-prism-l2-branch-pill'
  ]) {
    assert.ok(clientSrc.includes(`'${id}'`), `LEGACY_IDS 必须包含全局节点 ${id}`);
  }
  assert.ok(clientSrc.includes("removeAttribute?.('data-agy-prism-fork-probing')"), 'purgeAllLegacyNodes 必须兜底清理 fork probing 属性');

  const i18nSrc = readSrc('src/cdp-layer/dom-i18n.ts');
  assert.ok(i18nSrc.includes('[data-testid="user-message"]'), 'dom-i18n 必须保护用户消息容器不被原地覆写清空选区');
  assert.ok(i18nSrc.includes('inEditableOrProse'), 'dom-i18n 点击补扫必须跳过对话正文与编辑区非按钮点击');

  const mascotSrc = readSrc('src/cdp-layer/prism-mascot.ts');
  assert.match(mascotSrc, /private initActors\(\): void \{\s*if \(this\.draggingActor\) \{\s*this\.finishDrag\(true\);/,
    'initActors 重建热区前必须先结束进行中的拖拽防状态泄漏');
  assert.match(mascotSrc, /window\.addEventListener\('blur', this\.onWindowDragCancel\)/,
    '桌宠拖拽必须绑定 window.blur 兜底释放');
});
