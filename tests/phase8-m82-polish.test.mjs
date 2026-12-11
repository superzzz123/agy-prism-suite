import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let importId = 0;
async function importTs(path, plugins = []) {
  const result = await build({ entryPoints: [join(ROOT, path)], bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22', plugins });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}#${++importId}`);
}
const summary = await importTs('src/core/thought-summary.ts');
const ux = await importTs('src/cdp-layer/ux-polish.ts');
const { resolveSafeWorkspaceFile } = await importTs('src/core/workspace-tree.ts');
const { loadSettings, saveSettings } = await importTs('src/shared/settings.ts');
const { renderSettingsDesktopSection } = await importTs('src/app-ui/settings-view.ts');
const source = '根因是异步刷新覆盖中文输入。方案是组合期间保留最后一次任务。注意清理所有监听器和定时器。结论：组合结束后统一刷新。';
const modelOutput = { headline: '保护中文组合输入', bullets: ['组合期间延迟刷新', '结束时合并执行一次'], conclusion: '保留最新任务并清理监听器' };
const tokens = ['abcdefghijklmnopqrstuvwx', 'sk-abcdefghijklmnopqrstuvwx', 'eyJabcdefghijklmno.abcdefghijklmnop.abcdefghijklmnop', 'superSecret1234'];
const secretText = `根因：Bearer ${tokens[0]} 暴露。修复 sk 凭据 ${tokens[1]}。注意 JWT ${tokens[2]}。结论：password=${tokens[3]} 必须脱敏。`;
const cleanCheck = (value) => { for (const token of tokens) assert.ok(!JSON.stringify(value).includes(token), token); };
const esc = (text) => String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'prism-m82-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('M8.2 离线摘要：有效长度、系统噪声、排序去重及中英文内容边界', () => {
  const short = summary.extractOfflineThoughtSummary('<SYSTEM_MESSAGE>long ignored system text</SYSTEM_MESSAGE> 太短');
  assert.equal(short.ok, false);
  assert.equal(short.sourceChars, 2);
  assert.equal(short.error, '思考文本过短，至少需要 12 个字符');
  for (const raw of [source + source, 'Root cause: repeated redraw interrupts composition. Plan: retain the latest task only. Next: flush after composition ends and remove listeners.']) {
    const result = summary.extractOfflineThoughtSummary(raw);
    assert.equal(result.ok, true);
    assert.equal(result.mode, 'offline');
    assert.ok(result.headline.length > 0 && result.headline.length <= 42);
    assert.ok(result.bullets.length >= 2 && result.bullets.length <= 5);
    assert.equal(new Set(result.bullets).size, result.bullets.length);
    assert.ok(result.bullets.every((b) => b.length <= 90));
    assert.ok(result.conclusion.length > 0 && result.conclusion.length <= 70);
  }
  assert.ok(summary.extractOfflineThoughtSummary('一个足够简短但有效的思考段落').bullets.length >= 1);
});

test('M8.2 脱敏：缓存前、模型输入及模型输出均不能携带凭据', async () => {
  const local = summary.extractOfflineThoughtSummary(secretText);
  cleanCheck(local);
  assert.equal(local.redacted, true);
  const result = await summary.summarizeThoughtText(secretText, { mode: 'flash', runner: async (prompt) => {
    cleanCheck(prompt);
    return { ok: true, raw: JSON.stringify({ headline: `Bearer ${tokens[0]}`, bullets: tokens.slice(1, 3), conclusion: `password=${tokens[3]}` }) };
  } });
  cleanCheck(result);
  assert.equal(result.redacted, true);
  assert.equal(result.mode, 'flash');
  const long = await summary.summarizeThoughtText('说明内容'.repeat(4100) + secretText, { mode: 'flash', runner: async (prompt) => {
    const body = JSON.parse(prompt.split('待摘要文本：\n')[1]);
    assert.ok(body.length <= 16_000);
    cleanCheck(prompt);
    return { ok: true, raw: JSON.stringify(modelOutput) };
  } });
  assert.equal(long.redacted, true);
  assert.ok(long.sourceChars > 16_000);
});

test('M8.2 缓存：LRU 上限、磁盘重载、权限、损坏文件及离线/Flash 隔离', async (t) => {
  const dataDir = tempDir(t);
  const input = source + '缓存隔离';
  const local = await summary.summarizeThoughtText(input, { dataDir, mode: 'offline' });
  assert.equal(local.cached, false);
  assert.equal((await summary.summarizeThoughtText(input, { dataDir, mode: 'offline' })).cached, true);
  const path = join(dataDir, 'thought-summary-cache.json');
  if (process.platform !== 'win32') assert.equal(statSync(path).mode & 0o777, 0o600);
  assert.deepEqual(readdirSync(dataDir), ['thought-summary-cache.json']);
  const reloaded = await importTs('src/core/thought-summary.ts');
  assert.equal((await reloaded.summarizeThoughtText(input, { dataDir, mode: 'offline' })).cached, true);
  let calls = 0;
  const runner = async () => { calls++; return { ok: true, raw: JSON.stringify(modelOutput) }; };
  assert.equal((await reloaded.summarizeThoughtText(input, { dataDir, runner })).mode, 'flash');
  assert.equal((await reloaded.summarizeThoughtText(input, { dataDir, runner })).cached, true);
  assert.equal(calls, 1);
  for (let i = 0; i < 66; i++) await reloaded.summarizeThoughtText(source + `LRU-${i}`, { dataDir, mode: 'offline' });
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).length, 64);
  assert.equal((await reloaded.summarizeThoughtText(input, { mode: 'offline' })).cached, false, '内存 LRU 淘汰最旧条目');
  writeFileSync(path, 'invalid json');
  assert.equal((await reloaded.summarizeThoughtText(source + '损坏缓存', { dataDir, mode: 'offline' })).ok, true);
  assert.ok(!readFileSync(path, 'utf8').includes(source), '不持久化完整原文');
});

test('M8.2 Flash：直出及三种官方包装、严格类型、异常/非法 JSON 降级', async () => {
  for (const [i, raw] of [modelOutput, { response: JSON.stringify(modelOutput) }, { result: modelOutput }, { structured_output: modelOutput }].entries()) {
    const result = await summary.summarizeThoughtText(source + `包装${i}`, { mode: 'flash', runner: async () => ({ ok: true, raw: JSON.stringify(raw) }) });
    assert.equal(result.ok, true);
    assert.deepEqual(result.bullets, modelOutput.bullets);
  }
  const runners = [
    async () => ({ ok: false, error: 'CLI unavailable' }),
    async () => ({ ok: true, raw: 'invalid json' }),
    async () => ({ ok: true, raw: JSON.stringify({ ...modelOutput, bullets: [5] }) }),
    async () => ({ ok: true, raw: JSON.stringify({ status: 'ERROR', structured_output: modelOutput }) }),
    async () => { throw new Error(`password=${tokens[3]}`); }
  ];
  for (const [i, runner] of runners.entries()) {
    const raw = source + `失败${i}`;
    const auto = await summary.summarizeThoughtText(raw, { mode: 'auto', runner });
    assert.equal(auto.ok, true);
    assert.equal(auto.mode, 'offline');
    const flash = await summary.summarizeThoughtText(raw, { mode: 'flash', runner });
    assert.equal(flash.ok, false, '离线降级不能污染 Flash 缓存');
    assert.equal(flash.mode, 'flash');
    cleanCheck(flash);
  }
});

test('M8.2 单飞：同文本只调用一次，各调用方独立决定失败后是否降级', async () => {
  let calls = 0;
  let finish;
  const runner = () => { calls++; return new Promise((resolve) => { finish = resolve; }); };
  const requests = Array.from({ length: 8 }, () => summary.summarizeThoughtText(source + '并发成功', { mode: 'flash', runner }));
  finish({ ok: true, raw: JSON.stringify(modelOutput) });
  assert.ok((await Promise.all(requests)).every((r) => r.ok && r.mode === 'flash'));
  assert.equal(calls, 1);
  const a = summary.summarizeThoughtText(source + '并发失败', { mode: 'auto', runner });
  const b = summary.summarizeThoughtText(source + '并发失败', { mode: 'flash', runner });
  finish({ ok: false, error: 'not available' });
  assert.equal((await a).mode, 'offline');
  assert.equal((await b).ok, false);
  assert.equal(calls, 2);
});

test('M8.2 CLI 隔离：六变量剥离、标准参数、沙盒 cwd、硬超时和递归保护', async (t) => {
  const keys = ['ANTIGRAVITY_CONVERSATION_ID', 'ANTIGRAVITY_TRAJECTORY_ID', 'ANTIGRAVITY_PROJECT_ID', 'ANTIGRAVITY_APP_DATA_DIR', 'ANTIGRAVITY_LS_ADDRESS', 'ANTIGRAVITY_CSRF_TOKEN', 'PRISM_SUMMARY_WORKER'];
  const old = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  for (const key of keys.slice(0, 6)) process.env[key] = 'host-fixture';
  delete process.env.PRISM_SUMMARY_WORKER;
  t.after(() => { for (const key of keys) old[key] === undefined ? delete process.env[key] : process.env[key] = old[key]; delete globalThis.__m82Process; });
  const plugin = { name: 'mock-cli', setup(b) {
    b.onResolve({ filter: /^node:child_process$/ }, () => ({ path: 'mock', namespace: 'mock' }));
    b.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({ contents: 'export const execFileSync=(...a)=>globalThis.__m82Process.probe(...a); export const spawn=(...a)=>globalThis.__m82Process.spawn(...a);' }));
  } };
  const engine = await importTs('src/core/thought-summary.ts', [plugin]);
  const spawned = [];
  const checkEnv = (env) => {
    assert.equal(env.PRISM_SUMMARY_WORKER, '1');
    for (const key of keys.slice(0, 6)) assert.equal(env[key], undefined);
  };
  globalThis.__m82Process = {
    probe: (_bin, args, opts) => { assert.deepEqual(args, ['--version']); checkEnv(opts.env); },
    spawn: (bin, args, opts) => {
      checkEnv(opts.env);
      const validBins = process.platform === 'win32'
        ? [process.execPath, 'agy.exe', 'agy.cmd', 'agy', 'where.exe']
        : ['/opt/homebrew/bin/agy', '/usr/local/bin/agy', 'agy'];
      assert.ok(validBins.includes(bin), `意外的 CLI 可执行文件: ${bin}`);
      const child = new EventEmitter();
      child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.stdin = new PassThrough();
      child.kill = (signal) => { child.signal = signal; };
      // 适配全异步 resolveAgyCliInvocationAsync：探测 --version 走异步 spawn
      if (bin === 'where.exe') {
        queueMicrotask(() => child.emit('close', 1));
        return child;
      }
      if (args.length === 1 && args[0] === '--version') {
        queueMicrotask(() => {
          child.stdout.write('agy 2.0.0\n');
          child.emit('close', 0);
        });
        return child;
      }
      assert.deepEqual(args.slice(0, 4), ['--input-format', 'text', '--output-format', 'json']);
      assert.equal(args[args.indexOf('--model') + 1], 'gemini-4-hydrogen-low');
      assert.ok(args.includes('--sandbox') && args.includes('--disable-slash-commands'));
      assert.equal(args[args.indexOf('--effort') + 1], 'low');
      assert.deepEqual(JSON.parse(args[5]).required, ['headline', 'bullets', 'conclusion']);
      assert.deepEqual(readdirSync(opts.cwd), []);
      spawned.push({ child, args, cwd: opts.cwd });
      return child;
    }
  };
  const flushMicrotasks = async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  };
  const promise = engine.summarizeThoughtText(source + '真实CLI范式', { mode: 'flash' });
  await flushMicrotasks();
  spawned[0].child.stdout.write(JSON.stringify(modelOutput));
  spawned[0].child.emit('close', 0);
  assert.equal((await promise).ok, true);
  assert.equal(existsSync(spawned[0].cwd), false);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const timed = engine.summarizeThoughtText(source + '硬超时', { mode: 'auto', timeoutSec: 1 });
  await flushMicrotasks();
  t.mock.timers.tick(8_000);
  assert.equal((await timed).mode, 'offline');
  assert.equal(spawned[1].child.signal, 'SIGTERM');
  assert.equal(existsSync(spawned[1].cwd), false);
  process.env.PRISM_SUMMARY_WORKER = '1';
  assert.equal((await engine.summarizeThoughtText(source + '递归保护', { mode: 'flash' })).ok, false);
  assert.equal(spawned.length, 2);
});

test('M8.2 密度与紧凑 CSS：边界宽度、保留宿主输入区域尺寸', () => {
  for (const [width, expected] of [[600, 'full'], [560, 'full'], [480, 'compact'], [440, 'compact'], [380, 'icons'], [340, 'icons'], [300, 'minimal'], [0, 'minimal'], [-1, 'minimal'], [NaN, 'minimal'], [Infinity, 'minimal']]) assert.equal(ux.resolveBarDensity(width), expected);
  assert.equal(ux.buildCompactLayoutCss(false), '');
  const css = ux.buildCompactLayoutCss(true);
  for (const text of ['agent-response', 'margin-block', 'agy-prism-code-folded', 'agy-prism-tool-folded']) assert.ok(css.includes(text));
  assert.ok(!/textarea|sidebar|composer|header/.test(css));
});

test('M8.2 IME：组合期合并、结束/blur 补刷、reset 与精确解绑', () => {
  const target = new EventTarget();
  const guard = new ux.ImeCompositionGuard();
  const detach = guard.attach(target);
  const calls = [];
  target.dispatchEvent(new Event('compositionstart'));
  for (let i = 0; i < 5; i++) guard.scheduleOrRun(() => calls.push(i));
  assert.deepEqual(calls, []);
  target.dispatchEvent(new Event('compositionend'));
  assert.deepEqual(calls, [4]);
  target.dispatchEvent(new Event('compositionstart'));
  guard.scheduleOrRun(() => calls.push('blur'));
  target.dispatchEvent(new Event('blur'));
  assert.equal(guard.isComposing(), false);
  assert.deepEqual(calls, [4, 'blur']);
  guard.beginComposition(); guard.scheduleOrRun(() => calls.push('discarded')); guard.reset(); guard.endComposition();
  detach(); target.dispatchEvent(new Event('compositionstart'));
  guard.scheduleOrRun(() => calls.push('immediate'));
  assert.deepEqual(calls, [4, 'blur', 'immediate']);
});

function clock() {
  let now = 0;
  let seq = 0;
  const timers = new Map();
  return {
    setTimeout: (fn, ms) => { const id = ++seq; timers.set(id, { fn, at: now + ms }); return id; },
    clearTimeout: (id) => timers.delete(id),
    tick: (ms) => {
      const end = now + ms;
      for (;;) {
        const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) break;
        now = next[1].at; timers.delete(next[0]); next[1].fn();
      }
      now = end;
    },
    count: () => timers.size
  };
}
test('M8.2 Hover Intent：快划零触发、延迟开启/关闭、再进入取消关闭及销毁', () => {
  const timer = clock();
  const hover = new ux.HoverIntentController(timer);
  const calls = [];
  hover.enter('a', () => calls.push('a')); timer.tick(249); hover.leave(() => calls.push('close')); timer.tick(500);
  assert.deepEqual(calls, []); assert.equal(timer.count(), 0);
  hover.enter('a', () => calls.push('a')); timer.tick(250);
  assert.deepEqual(calls, ['a']);
  hover.leave(() => calls.push('close')); timer.tick(179);
  hover.enter('a', () => calls.push('duplicate')); timer.tick(250);
  assert.deepEqual(calls, ['a']);
  hover.leave(() => calls.push('close')); timer.tick(180);
  assert.deepEqual(calls, ['a', 'close']);
  hover.enter('b', () => calls.push('b')); hover.enter('c', () => calls.push('c')); timer.tick(250);
  assert.equal(calls.at(-1), 'c');
  hover.leave(() => calls.push('late')); hover.destroy(); timer.tick(1000);
  assert.equal(hover.hasPendingTimer(), false); assert.equal(timer.count(), 0); assert.equal(calls.at(-1), 'c');
});

test('M8.2 安全打开：敏感文件、路径穿越、普通目录和所有链接均拦截', (t) => {
  const dir = tempDir(t);
  mkdirSync(join(dir, '.git'));
  for (const name of ['source.ts', '.env', '.git/HEAD']) writeFileSync(join(dir, name), 'fixture');
  symlinkSync(join(dir, 'source.ts'), join(dir, 'link.ts'));
  symlinkSync(dir, join(dir, 'link-dir'), 'dir');
  for (const path of ['.env', '.git/HEAD', '..', '../source.ts', 'link.ts', 'link-dir/source.ts', '.', 'x\0']) {
    const result = resolveSafeWorkspaceFile(dir, path);
    assert.equal(result.ok, false, path); assert.equal(result.blocked, true, path);
  }
  assert.equal(resolveSafeWorkspaceFile(dir, 'missing.ts').blocked, false);
  assert.deepEqual(resolveSafeWorkspaceFile(dir, 'source.ts'), { ok: true, rootDir: realpathSync(dir), relPath: 'source.ts', filePath: join(realpathSync(dir), 'source.ts') });
});

test('M8.2 配置：旧字段默认值、增量 patch 与 16 项 ADG 开关动态计数', (t) => {
  const dir = tempDir(t);
  writeFileSync(join(dir, 'settings.json'), JSON.stringify({ layer2Cdp: { codeFold: true } }));
  assert.equal(loadSettings(dir).layer2Cdp.compactLayout, false);
  assert.equal(loadSettings(dir).layer2Cdp.thoughtSummary, true);
  assert.equal(loadSettings(dir).layer2Cdp.turnStats, true);
  saveSettings(dir, { layer2Cdp: { compactLayout: true, thoughtSummary: false } });
  const settings = loadSettings(dir);
  assert.equal(settings.layer2Cdp.compactLayout, true); assert.equal(settings.layer2Cdp.thoughtSummary, false); assert.equal(settings.layer2Cdp.codeFold, true);
  settings.layer2Cdp.enabled = true;
  const html = renderSettingsDesktopSection({ settings, layer2Status: { state: 'connected' } }, esc);
  assert.ok(html.includes('layer2Cdp.compactLayout') && html.includes('layer2Cdp.thoughtSummary') && html.includes('layer2Cdp.turnStats'));
  const enhancementGrid = html.split('桌面宠物伴侣')[0];
  assert.equal((enhancementGrid.match(/class="ps-grid-cell(?: |")/g) ?? []).length, 16);
  assert.ok(html.includes('15/16 项') && html.includes('16/17 项启用'));
});

test('M8.2 思考定位与右键菜单：输入/插件过滤、选区和空白区摘要、pre 原位折叠', async (t) => {
  const { PrismContextMenuController } = await importTs('src/cdp-layer/context-menus.ts');
  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  t.after(() => {
    previousWindow === undefined ? delete globalThis.window : globalThis.window = previousWindow;
    previousDocument === undefined ? delete globalThis.document : globalThis.document = previousDocument;
  });
  let selection = '';
  globalThis.window = { getSelection: () => ({ toString: () => selection }), getComputedStyle: () => ({}) };
  globalThis.document = { body: {}, scrollingElement: null };
  const text = source.repeat(2);
  const thought = { innerText: text, closest: () => null };
  const plain = { innerText: text, closest: () => null, parentElement: null };
  const parentClasses = new Set();
  const preClasses = new Set();
  const pre = { innerText: text, querySelector: () => null, parentElement: { classList: { contains: (v) => parentClasses.has(v) } },
    classList: { contains: (v) => preClasses.has(v), toggle: (v) => { if (preClasses.has(v)) preClasses.delete(v); else preClasses.add(v); } } };
  let type = 'thought';
  const target = { closest: (selector) => {
    if (selector.startsWith('input,')) return type === 'input' || type === 'plugin' ? target : null;
    if (selector.startsWith('[data-testid*="thought"]')) return type === 'thought' ? thought : null;
    if (selector === 'pre') return type === 'pre' ? pre : null;
    return plain;
  } };
  assert.equal(ux.extractThoughtTarget(target).text, text);
  for (const invalid of ['input', 'plugin']) { type = invalid; assert.equal(ux.extractThoughtTarget(target), null); }
  assert.equal(ux.extractThoughtTarget(null), null);
  const calls = [];
  const menu = Object.create(PrismContextMenuController.prototype);
  menu.cb = { onSummarizeThought: (value) => calls.push(value) };
  type = 'thought';
  assert.equal(menu.buildContentMenu(target)[0].label, '提炼思考要点');
  menu.buildContentMenu(target)[0].run(); assert.deepEqual(calls, [text]);
  selection = '划词内容'.repeat(6);
  assert.equal(menu.buildContentMenu(target)[0].label, '提炼选中要点');
  selection = '短'; assert.equal(menu.buildContentMenu(target)[0].label, '复制');
  selection = ''; type = 'plain';
  assert.equal(menu.buildContentMenu(target)[0].label, '提炼本条要点');
  menu.cb.thoughtSummaryEnabled = () => false;
  assert.ok(!menu.buildContentMenu(target).some((item) => item.label?.startsWith('提炼')));
  type = 'pre';
  menu.buildContentMenu(target).find((item) => item.label === '折叠代码块').run();
  assert.equal(preClasses.has('agy-prism-code-folded'), true); assert.equal(parentClasses.size, 0);

  // 右键菜单接线：消息区右键提供「导出截至此处 Markdown」并传递正整数 upToTurn
  type = 'plain';
  const mdUpToCalls = [];
  menu.cb.onExportMarkdownUpTo = (payload) => mdUpToCalls.push(payload);
  const upToItem = menu.buildContentMenu(target).find((item) => item.label === '导出截至此处 Markdown');
  assert.ok(upToItem, '右键菜单应提供「导出截至此处 Markdown」入口');
  upToItem.run();
  assert.equal(mdUpToCalls.length, 1);
  assert.ok(Number.isInteger(mdUpToCalls[0]?.upToTurn) && mdUpToCalls[0].upToTurn >= 1);
});

test('M8.2 浮卡：Shadow 隔离、文本转义、ESC/外侧关闭与迟到结果不重建', (t) => {
  const previous = { document: globalThis.document, window: globalThis.window };
  t.after(() => { for (const [key, value] of Object.entries(previous)) value === undefined ? delete globalThis[key] : globalThis[key] = value; });
  const doc = new EventTarget();
  const listeners = new Set();
  const originalAdd = doc.addEventListener.bind(doc);
  const originalRemove = doc.removeEventListener.bind(doc);
  doc.addEventListener = (type, fn, opts) => { listeners.add(fn); originalAdd(type, fn, opts); };
  doc.removeEventListener = (type, fn, opts) => { listeners.delete(fn); originalRemove(type, fn, opts); };
  let host;
  doc.activeElement = null;
  doc.body = { appendChild: (element) => { host = element; element.isConnected = true; } };
  doc.createElement = () => ({ style: {}, dataset: {}, isConnected: false,
    attachShadow() {
      const button = new EventTarget(); button.focus = () => { doc.activeElement = this; };
      this.shadowRoot = { innerHTML: '', querySelector: () => button };
      return this.shadowRoot;
    }, remove() { this.isConnected = false; } });
  globalThis.document = doc; globalThis.window = { innerWidth: 390, innerHeight: 780 };
  const overlay = new ux.ThoughtSummaryOverlay(() => true);
  overlay.showLoading();
  assert.equal(host.id, ux.THOUGHT_SUMMARY_HOST_ID); assert.equal(listeners.size, 2);
  overlay.showResult({ ...summary.extractOfflineThoughtSummary(source), redacted: true, headline: '<img src=x>', bullets: ['<script>bad</script>'], conclusion: '<svg onload=bad>' });
  assert.ok(host.shadowRoot.innerHTML.includes('&lt;script&gt;'));
  assert.ok(!host.shadowRoot.innerHTML.includes('<img'));
  assert.ok(host.shadowRoot.innerHTML.includes('本地提炼') && host.shadowRoot.innerHTML.includes('已脱敏'));
  const key = new Event('keydown'); key.key = 'Escape'; doc.dispatchEvent(key);
  assert.equal(host.isConnected, false); assert.equal(listeners.size, 0);
  overlay.showResult(summary.extractOfflineThoughtSummary(source)); assert.equal(host.isConnected, false);
  overlay.showLoading(); doc.dispatchEvent(new Event('pointerdown'));
  assert.equal(host.isConnected, false); assert.equal(listeners.size, 0);
  overlay.showLoading(); overlay.destroy(); assert.equal(listeners.size, 0);
});

test('M8.2 长内容折叠：代码/工具独立切换、右键改类同步、关闭 details 与卸载恢复', (t) => {
  const previous = { document: globalThis.document, MutationObserver: globalThis.MutationObserver };
  t.after(() => { for (const [key, value] of Object.entries(previous)) value === undefined ? delete globalThis[key] : globalThis[key] = value; });
  let observer;
  globalThis.MutationObserver = class {
    nodes = new Set();
    constructor(callback) { this.callback = callback; observer = this; }
    observe(node) { this.nodes.add(node); }
    disconnect() { this.nodes.clear(); }
  };
  const element = (tagName, lines, plugin = false) => {
    const node = new EventTarget();
    const classes = new Set(); const attributes = new Map();
    node.tagName = tagName; node.textContent = 'line\n'.repeat(lines - 1) + 'line';
    node.isConnected = true; node.dataset = {}; node.parentElement = { insertBefore: () => {} };
    node.closest = () => plugin ? {} : null;
    node.setAttribute = (key, val) => attributes.set(key, val);
    node.hasAttribute = (key) => attributes.has(key);
    node.removeAttribute = (key) => attributes.delete(key);
    node.remove = () => { node.isConnected = false; };
    node.classList = { contains: (key) => classes.has(key), remove: (...keys) => keys.forEach((key) => classes.delete(key)), toggle: (key) => {
      if (classes.has(key)) { classes.delete(key); return false; } classes.add(key); return true;
    } };
    return node;
  };
  const pre = element('PRE', 36); const details = element('DETAILS', 45); details.setAttribute('open', '');
  const short = element('PRE', 35); const own = element('PRE', 50, true);
  globalThis.document = { querySelectorAll: () => [pre, details, short, own], createElement: () => element('BUTTON', 1) };
  const folds = new ux.LongContentFoldController(); folds.sync();
  assert.equal(folds.entries.size, 2);
  const preButton = folds.entries.get(pre).button;
  preButton.dispatchEvent(new Event('click'));
  assert.equal(pre.classList.contains('agy-prism-code-folded'), true); assert.equal(preButton.textContent, '展开 (36行)');
  pre.classList.toggle('agy-prism-code-folded'); observer.callback([{ target: pre }]);
  assert.equal(preButton.textContent, '折叠 (36行)');
  const toolButton = folds.entries.get(details).button;
  toolButton.dispatchEvent(new Event('click')); assert.equal(details.classList.contains('agy-prism-tool-folded'), true);
  details.removeAttribute('open'); observer.callback([{ target: details }]); assert.equal(toolButton.hidden, true);
  folds.destroy(); assert.equal(observer.nodes.size, 0); assert.equal(toolButton.isConnected, false);
  assert.equal(details.classList.contains('agy-prism-tool-folded'), false); assert.equal(pre.dataset.agyFoldBound, undefined);
});

test('M8.2 Review 防回归：Hover activate 同步关闭、二级菜单即时激活、IME 守卫及 0 宽度底栏回退', async () => {
  // 1. HoverIntentController.activate 立即激活后，移出必须在 180ms 后触发关闭。
  const timer = clock();
  const hover = new ux.HoverIntentController(timer);
  const events = [];
  hover.activate('open-with');
  hover.leave(() => events.push('closed'));
  timer.tick(179);
  assert.deepEqual(events, []);
  timer.tick(1);
  assert.deepEqual(events, ['closed']);

  // 3. 源码契约：右键点击二级菜单项立即调用 activate + openSubmenu，重命名弹窗守卫中文 IME，且 applyBarDensity 拒绝 0 宽度误塌缩。
  const ctxSrc = readFileSync(join(ROOT, 'src/cdp-layer/context-menus.ts'), 'utf8');
  assert.match(ctxSrc, /intent\.activate\(String\(idx\)\);\s*openSubmenu\(btn,\s*entry\.submenu\)/);
  assert.match(ctxSrc, /isComposing\s*\|\|\s*e\.keyCode\s*===\s*229/);
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.match(clientSrc, /typeof knownWidth === 'number' && knownWidth > 0/);
});
