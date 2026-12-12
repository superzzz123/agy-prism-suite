import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({ entryPoints: ['src/app-ui/settings-controls.ts'], bundle: true, write: false, format: 'esm' });
const { nextTabIndex, renderWorkbenchHeader } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

test('页签在任意起点双向可逆，首尾有界，非导航键不触发切换', () => {
  for (let n = 1; n <= 128; n++) {
    for (let i = 0; i < n; i++) {
      for (const [key, undo] of [['ArrowRight', 'ArrowLeft'], ['ArrowLeft', 'ArrowRight']]) {
        const next = nextTabIndex(i, n, key);
        assert.ok(next >= 0 && next < n);
        assert.equal(nextTabIndex(next, n, undo), i);
      }
      assert.equal(nextTabIndex(i, n, 'Home'), 0);
      assert.equal(nextTabIndex(i, n, 'End'), n - 1);
      assert.equal(nextTabIndex(i, n, 'Process'), null);
    }
  }
  assert.equal(nextTabIndex(0, 0, 'Home'), null);
});

test('每种活动页和加载状态恰有一个键盘入口，选中项与可聚焦项一致', () => {
  const tabs = ['overview', 'quota', 'settings'].map(id => ({ id, label: id }));
  for (const tab of tabs) for (const loadingOverview of [true, false]) {
    const html = renderWorkbenchHeader({ tabs, activeTab: tab.id, syncedAt: '13:00', themeLabelText: '浅色', refreshLabelText: '刷新', loadingOverview, esc: String });
    const entries = html.match(/<button [^>]*role="tab"[^>]*>/g);
    assert.equal(entries.length, tabs.length);
    assert.equal(entries.filter(x => x.includes('tabindex="0"')).length, 1);
    assert.deepEqual(entries.filter(x => x.includes('aria-selected="true"')), entries.filter(x => x.includes('tabindex="0"')));
    assert.ok(entries.find(x => x.includes('tabindex="0"')).includes('data-tab="' + tab.id + '"'));
  }
});
