import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function loadModule(entry) {
  const result = await build({ entryPoints: [entry], bundle: true, write: false, platform: 'node', format: 'esm' });
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));
}

const { nextTabIndex, renderWorkbenchHeader } = await loadModule('src/app-ui/settings-controls.ts');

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
  const { normalizeAuroraCustomColors } = await loadModule('src/shared/aurora-preset-core.ts');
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
  const { normalizePluginLocale } = await loadModule('src/i18n/locale-utils.ts');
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

test('77262c4、553fbb1：任意组合输入序列在失焦时只执行最后一次刷新，解绑后事件无效', async () => {
  const { ImeCompositionGuard } = await loadModule('src/cdp-layer/ux-polish.ts');
  // 枚举五步事件序列，覆盖刷新覆盖、文档与窗口失焦、重复解绑。
  const actions = ['compositionstart', 'compositionend', 'blur', 'window', 'schedule', 'detach'];
  for (let sequence = 0; sequence < actions.length ** 5; sequence++) {
    const target = Object.assign(new EventTarget(), { defaultView: new EventTarget() });
    const guard = new ImeCompositionGuard();
    const detach = guard.attach(target);
    const received = [];
    const expected = [];
    let attached = true;
    let queue = null;
    for (let i = 0; i < 5; i++) {
      const action = actions[Math.floor(sequence / actions.length ** i) % actions.length];
      if (action === 'schedule') {
        guard.scheduleOrRun(() => received.push(i));
        if (queue) queue.push(i);
        else expected.push(i);
      } else if (action === 'detach') {
        detach();
        attached = false;
        queue = null;
      } else {
        if (action === 'window') target.defaultView.dispatchEvent(new Event('blur'));
        else target.dispatchEvent(new Event(action));
        if (attached && action === 'compositionstart') queue ??= [];
        else if (attached) {
          if (queue?.length) expected.push(queue.at(-1));
          queue = null;
        }
      }
      assert.equal(guard.isComposing(), queue !== null);
      assert.deepEqual(received, expected);
    }
    detach();
  }
});

test('3b8447d：长按丢失抬起事件后，超时或新的正文点击都能解除旧锁', async () => {
  const { ModelHoldGuard } = await loadModule('src/cdp-layer/model-hold-guard.ts');
  for (const start of [0, 1000, 1000000]) for (const delay of [420, 800, 1024]) {
    for (const recovery of ['timeout', 'same-pointer', 'other-pointer']) {
      const guard = new ModelHoldGuard({ visualDelayMs: 90, triggerMs: delay });
      const press = { now:start, pointerId:5, button:0, isPrimary:true, hasModifier:false, isModelTrigger:true,
        isNativeMenuOpen:false, isModelLabOpen:false, isInModelLab:false, isBypassed:false, isEnabled:true,
        isImeComposing:false, clientX:150, clientY:115, triggerRect:{left:100, top:100, right:220, bottom:132} };
      assert.equal(guard.onPointerDown(press).action, 'start_hold');
      const tick = start + delay + 100;
      assert.equal(guard.onTick(tick).triggered, true);
      const now = tick + (recovery === 'timeout' ? 16000 : 300);
      const outside = { ...press, now, pointerId:recovery === 'other-pointer' ? 7 : 5,
        isModelTrigger:false, clientX:400, clientY:200, triggerRect:null };
      if (recovery !== 'timeout') guard.onPointerDown(outside);
      assert.equal(guard.onClick({ ...outside, now:now+100 }).swallow, false);
      assert.equal(guard.isTriggeredHeld(now+100), false);
    }
  }
});
