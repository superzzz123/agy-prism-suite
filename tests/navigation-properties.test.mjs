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

test('所有三位十六进制颜色展开后保持色值，混杂列表重复归一化不再变化', async () => {
  const result = await build({ entryPoints: ['src/shared/aurora-preset-core.ts'], bundle: true, write: false, format: 'esm' });
  const { normalizeAuroraCustomColors } = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));
  for (let n = 0; n < 4096; n++) {
    const digits = n.toString(16).padStart(3, '0');
    const short = n % 2 ? ' #' + digits.toUpperCase() + ' ' : digits;
    const colors = [short, '#123456', '987', '#fff', '123abc', '#432'];
    const actual = normalizeAuroraCustomColors([null, 'oops!', {}, ...colors.slice(0, n % 6 + 1)]);
    assert.equal(actual[0], '#' + [...digits].map(c => c + c).join(''));
    assert.ok(actual.length >= 2 && actual.length <= 5);
    assert.ok(actual.every(c => /^#[0-9a-f]{6}$/.test(c)));
    assert.deepEqual(normalizeAuroraCustomColors(actual), actual);
  }
});

test('插件语言的大小写和首尾空格不改变语言映射，归一化结果可再次作为输入', async () => {
  const result = await build({ entryPoints: ['src/i18n/locale-utils.ts'], bundle: true, write: false, format: 'esm' });
  const { normalizePluginLocale } = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));
  for (const [target, aliases] of Object.entries({
    'zh-CN': ['', 'zh', 'zh-CN', 'zh-Hans', 'zh-SG'],
    'zh-TW': ['zh-Hant', 'zh-Hant-TW', 'zh-MO', 'zh-HK', 'zh-TW'],
    en: ['en', 'en-GB', 'fr', 'es', 'ja-JP'],
  })) {
    for (const tag of aliases) for (const input of [tag, tag.toUpperCase(), ' ' + tag.toLowerCase() + '\t']) {
      assert.equal(normalizePluginLocale(input), target);
      assert.equal(normalizePluginLocale(normalizePluginLocale(input)), target);
    }
  }
});
