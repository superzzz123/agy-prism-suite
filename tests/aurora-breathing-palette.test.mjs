import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

async function importTs(relPath) {
  const result = await build({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node22'
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const [presetsMod, settingsMod, fxMod, settingsViewMod, registryMod] = await Promise.all([
  importTs('src/shared/aurora-presets.ts'),
  importTs('src/shared/settings.ts'),
  importTs('src/cdp-layer/prism-fx.ts'),
  importTs('src/app-ui/settings-view.ts'),
  importTs('src/i18n/app-registry.ts')
]);

const {
  AURORA_COLOR_PRESETS,
  DEFAULT_AURORA_CUSTOM_COLORS,
  MAX_AURORA_CUSTOM_COLORS,
  MIN_AURORA_CUSTOM_COLORS,
  buildAuroraPreviewGradient,
  normalizeAuroraColorPreset,
  normalizeAuroraCustomColors,
  normalizeHexColor,
  resolveAuroraHexColors
} = presetsMod;
const { DEFAULT_SETTINGS, mergeSettings, saveSettings } = settingsMod;
const {
  AURORA_BREATH_CYCLE_SEC_FULL,
  AURORA_BREATH_CYCLE_SEC_SUBTLE,
  PrismInteractiveFx,
  evalAuroraBreathing,
  resolveAuroraRgbStops
} = fxMod;
const { renderSettingsView, searchSettingsItems } = settingsViewMod;

test('流光配色预设与规范化：包含跟随、至少 8 套默认配色与自定义，严格拦截非法色值', () => {
  const ids = AURORA_COLOR_PRESETS.map((item) => item.id);
  assert.equal(ids[0], 'follow');
  assert.equal(ids.at(-1), 'custom');
  const builtinDefaults = AURORA_COLOR_PRESETS.filter((item) => item.id !== 'follow' && item.id !== 'custom');
  assert.ok(builtinDefaults.length >= 8, `应至少包含 8 套内置默认配色，实际 ${builtinDefaults.length}`);
  for (const spec of builtinDefaults) {
    assert.ok(spec.colors.length >= 2 && spec.colors.length <= 5, spec.id);
    for (const c of spec.colors) {
      assert.equal(normalizeHexColor(c), c.toLowerCase(), `${spec.id}: ${c}`);
    }
  }

  assert.equal(normalizeHexColor('#ABC'), '#aabbcc');
  assert.equal(normalizeHexColor('  ff8800 '), '#ff8800');
  assert.equal(normalizeHexColor('#123456; background: red'), null);
  assert.equal(normalizeHexColor('rgb(1,2,3)'), null);
  assert.equal(normalizeHexColor('not-a-color'), null);

  assert.equal(normalizeAuroraColorPreset('sunset'), 'sunset');
  assert.equal(normalizeAuroraColorPreset('custom'), 'custom');
  assert.equal(normalizeAuroraColorPreset('unknown-preset'), 'follow');

  assert.deepEqual(normalizeAuroraCustomColors(['#f00', '#00ff00', 'invalid', '#00f']), ['#ff0000', '#00ff00', '#0000ff']);
  assert.deepEqual(normalizeAuroraCustomColors(['#112233', '#223344', '#334455', '#445566', '#556677', '#667788']), [
    '#112233', '#223344', '#334455', '#445566', '#556677'
  ]);
  const singleFilled = normalizeAuroraCustomColors(['#ff5500']);
  assert.equal(singleFilled.length, 2);
  assert.equal(singleFilled[0], '#ff5500');
  assert.deepEqual(normalizeAuroraCustomColors([]), [...DEFAULT_AURORA_CUSTOM_COLORS]);

  assert.deepEqual(
    resolveAuroraHexColors({ accentPreset: 'amber', colorPreset: 'follow' }),
    resolveAuroraHexColors({ accentPreset: 'amber' })
  );
  assert.deepEqual(
    resolveAuroraHexColors({ accentPreset: 'amber', colorPreset: 'custom', customColors: ['#111111', '#eeeeee'] }),
    ['#111111', '#eeeeee']
  );
  assert.match(buildAuroraPreviewGradient(['#f00', '#00f']), /^linear-gradient\(90deg, #ff0000, #0000ff\)$/);
});

test('设置默认值与持久化：向后兼容旧配置并完整保存呼吸开关与自定义配色', () => {
  const mergedDefault = mergeSettings({});
  assert.equal(mergedDefault.layer2Cdp.auroraBreathing, true);
  assert.equal(mergedDefault.layer2Cdp.auroraColorPreset, 'follow');
  assert.deepEqual(mergedDefault.layer2Cdp.auroraCustomColors, [...DEFAULT_AURORA_CUSTOM_COLORS]);

  const tempDir = mkdtempSync(join(tmpdir(), 'agy-aurora-settings-'));
  try {
    const saved = saveSettings(tempDir, {
      layer2Cdp: {
        auroraBreathing: false,
        auroraColorPreset: 'custom',
        auroraCustomColors: ['#F43F5E', '#38BDF8', '#A855F7', '#FBBF24']
      }
    });
    assert.equal(saved.layer2Cdp.auroraBreathing, false);
    assert.equal(saved.layer2Cdp.auroraColorPreset, 'custom');
    assert.deepEqual(saved.layer2Cdp.auroraCustomColors, ['#f43f5e', '#38bdf8', '#a855f7', '#fbbf24']);

    // 仅更新其他字段时不覆盖已保存的流光配色与呼吸设置
    const next = saveSettings(tempDir, { layer2Cdp: { auroraPlacement: 'both' } });
    assert.equal(next.layer2Cdp.auroraPlacement, 'both');
    assert.equal(next.layer2Cdp.auroraBreathing, false);
    assert.equal(next.layer2Cdp.auroraColorPreset, 'custom');
    assert.deepEqual(next.layer2Cdp.auroraCustomColors, ['#f43f5e', '#38bdf8', '#a855f7', '#fbbf24']);
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test('流光呼吸曲线：舒缓周期起伏、关闭时返回中性倍率、轻量模式更克制', () => {
  assert.deepEqual(evalAuroraBreathing(1.2, false, false), {
    level: 0.5,
    opacityScale: 1,
    spreadScale: 1,
    blurScale: 1
  });

  // 周期远大于 0.33s（即远低于 WCAG 3Hz 闪光阈值）
  assert.ok(AURORA_BREATH_CYCLE_SEC_FULL >= 3);
  assert.ok(AURORA_BREATH_CYCLE_SEC_SUBTLE > AURORA_BREATH_CYCLE_SEC_FULL);

  const valley = evalAuroraBreathing(0, false, true);
  const peak = evalAuroraBreathing(AURORA_BREATH_CYCLE_SEC_FULL / 2, false, true);
  const nextCycleValley = evalAuroraBreathing(AURORA_BREATH_CYCLE_SEC_FULL, false, true);

  assert.ok(peak.level > 0.99 && valley.level < 0.01);
  assert.ok(Math.abs(nextCycleValley.level - valley.level) < 1e-6);
  assert.ok(peak.opacityScale > valley.opacityScale);
  assert.ok(peak.spreadScale > valley.spreadScale);
  assert.ok(peak.blurScale > valley.blurScale);

  const subtleValley = evalAuroraBreathing(0, true, true);
  const subtlePeak = evalAuroraBreathing(AURORA_BREATH_CYCLE_SEC_SUBTLE / 2, true, true);
  assert.ok((subtlePeak.spreadScale - subtleValley.spreadScale) < (peak.spreadScale - valley.spreadScale));
});

test('流光双层引擎热更新：支持切换默认配色、自定义配色与呼吸开关，且不重建画布不覆写语义色', (t) => {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const created = [];
  class MockEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.id = '';
      this.dataset = {};
      this.attrs = {};
      this.classList = {
        set: new Set(),
        contains(k) { return this.set.has(k); },
        add(k) { this.set.add(k); },
        remove(k) { this.set.delete(k); }
      };
      this.style = { cssText: '', setProperty(k, v) { this[k] = v; } };
      this.children = [];
    }
    setAttribute(k, v) { this.attrs[k] = v; }
    appendChild(c) { this.children.push(c); return c; }
    remove() {}
    getContext() { return null; }
  }
  const body = new MockEl('body');
  const win = {
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    removeEventListener() {},
    clearTimeout() {},
    cancelAnimationFrame() {}
  };
  const doc = {
    body,
    hidden: false,
    getElementById: () => null,
    createElement: (tag) => {
      const el = new MockEl(tag);
      created.push(el);
      return el;
    },
    addEventListener() {},
    removeEventListener() {}
  };
  globalThis.window = win;
  globalThis.document = doc;
  t.after(() => {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
  });

  const fx = new PrismInteractiveFx({
    themeMode: 'obsidian',
    accentPreset: 'prism',
    motionLevel: 'full',
    enabled: false,
    auroraEnabled: true,
    auroraPlacement: 'both',
    auroraBreathing: true,
    auroraColorPreset: 'sunset'
  });
  t.after(() => fx.destroy());

  const canvasesBefore = created.filter((el) => el.tagName === 'CANVAS');
  assert.equal(fx.composerAurora.canvas.dataset.breathing, 'on');
  assert.equal(fx.conversationAurora.canvas.dataset.breathing, 'on');
  const sunsetStops = resolveAuroraRgbStops({ colorPreset: 'sunset' });
  assert.deepEqual(fx.composerAurora.workingStops, sunsetStops);
  assert.deepEqual(fx.conversationAurora.workingStops, sunsetStops);

  // 独立流光配色状态下切换全局强调色，不覆盖流光配色
  fx.updateTheme({ accentPreset: 'cobalt' });
  assert.deepEqual(fx.composerAurora.workingStops, sunsetStops);

  // 热切换为自定义 2 色 + 关闭呼吸，画布复用不重建
  fx.updateTheme({
    auroraBreathing: false,
    auroraColorPreset: 'custom',
    auroraCustomColors: ['#102030', '#a0b0c0']
  });
  assert.equal(fx.composerAurora.canvas.dataset.breathing, 'off');
  assert.equal(fx.conversationAurora.canvas.dataset.breathing, 'off');
  assert.deepEqual(fx.composerAurora.workingStops, [[16, 32, 48], [160, 176, 192]]);
  assert.deepEqual(fx.conversationAurora.workingStops, [[16, 32, 48], [160, 176, 192]]);
  assert.deepEqual(created.filter((el) => el.tagName === 'CANVAS'), canvasesBefore);

  // 任务完成语义态期间更新配色只更新 workingStops，保留 activeStops 语义退场
  const semanticStops = [[16, 185, 129]];
  fx.composerAurora.activeStops = semanticStops;
  fx.updateTheme({ auroraColorPreset: 'cyber' });
  assert.equal(fx.composerAurora.activeStops, semanticStops);
  assert.deepEqual(fx.composerAurora.workingStops, resolveAuroraRgbStops({ colorPreset: 'cyber' }));

  // 切回 follow 后重新随 accentPreset('cobalt') 联动
  fx.composerAurora.activeStops = fx.composerAurora.workingStops;
  fx.updateTheme({ auroraColorPreset: 'follow' });
  assert.deepEqual(fx.composerAurora.workingStops, resolveAuroraRgbStops({ accentPreset: 'cobalt', colorPreset: 'follow' }));
});

test('Sidecar 零闪屏热更新：修改流光呼吸与配色只派发 aurora_updated，不重注页面', async (t) => {
  const suiteDir = mkdtempSync(join(tmpdir(), 'agy-aurora-sidecar-'));
  const bundleDir = join(suiteDir, 'dist');
  const prevData = process.env.PLUGIN_DATA;
  const prevNoAuto = process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART;
  const prevWs = globalThis.WebSocket;
  process.env.PLUGIN_DATA = join(suiteDir, 'data');
  process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
  mkdirSync(process.env.PLUGIN_DATA, { recursive: true });
  mkdirSync(bundleDir, { recursive: true });
  writeFileSync(join(bundleDir, 'cdp-client.js'), 'window.auroraFixture = true;');

  const sockets = [];
  class MockSocket extends EventTarget {
    static OPEN = 1;
    readyState = 1;
    messages = [];
    closed = false;
    constructor() { super(); sockets.push(this); }
    send(json) { this.messages.push(JSON.parse(json)); }
    close() { this.closed = true; this.readyState = 3; }
    ack(msg, identifier) {
      this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ id: msg.id, result: { identifier } }) }));
    }
  }
  globalThis.WebSocket = MockSocket;

  const sidecarOut = join(bundleDir, 'sidecar-test.mjs');
  await build({
    stdin: {
      contents: `${read('src/cdp-layer/sidecar.ts')}\nexport { activeSessions, attachTarget, syncSettings };`,
      resolveDir: join(ROOT, 'src/cdp-layer'),
      loader: 'ts'
    },
    bundle: true,
    outfile: sidecarOut,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    external: ['node:sqlite']
  });
  const sidecar = await import(pathToFileURL(sidecarOut).href);

  t.after(() => {
    sidecar.activeSessions.clear();
    globalThis.WebSocket = prevWs;
    if (prevData === undefined) delete process.env.PLUGIN_DATA; else process.env.PLUGIN_DATA = prevData;
    if (prevNoAuto === undefined) delete process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART; else process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = prevNoAuto;
    rmSync(suiteDir, { recursive: true, force: true });
  });

  const base = saveSettings(process.env.PLUGIN_DATA, {
    layer2Cdp: { enabled: true, mascot: false, mascotPrewarm: false, composerAurora: true }
  });
  sidecar.syncSettings();
  sidecar.attachTarget({ id: 'win-1', webSocketDebuggerUrl: 'ws://127.0.0.1:1/devtools/page/win-1' }, base);
  sockets[0].dispatchEvent(new Event('open'));
  const firstAdd = sockets[0].messages.find((entry) => entry.method === 'Page.addScriptToEvaluateOnNewDocument');
  assert.ok(firstAdd);
  sockets[0].ack(firstAdd, 'init-script-id');
  const session = sidecar.activeSessions.get('win-1');
  session.mainContextId = 7;

  const beforeCount = sockets[0].messages.length;
  saveSettings(process.env.PLUGIN_DATA, {
    layer2Cdp: {
      auroraBreathing: false,
      auroraColorPreset: 'custom',
      auroraCustomColors: ['#ff3366', '#33ccff']
    }
  });
  const res = sidecar.syncSettings();
  assert.equal(res.structuralChanged, false);
  assert.equal(sockets[0].closed, false);

  const delta = sockets[0].messages.slice(beforeCount);
  assert.equal(delta.length, 1);
  assert.equal(delta[0].method, 'Runtime.evaluate');
  const payload = JSON.parse(delta[0].params.expression.match(/\?\.\((.*)\)$/)[1]);
  assert.deepEqual(payload, {
    type: 'aurora_updated',
    docGen: session.docGen,
    auroraBreathing: false,
    auroraColorPreset: 'custom',
    auroraCustomColors: ['#ff3366', '#33ccff']
  });

  await Promise.resolve();
  const nextDocAdd = sockets[0].messages.at(-1);
  assert.equal(nextDocAdd.method, 'Page.addScriptToEvaluateOnNewDocument');
  assert.match(nextDocAdd.params.source, /"auroraColorPreset":"custom"/);
  assert.match(nextDocAdd.params.source, /"auroraBreathing":false/);
});

test('设置页渲染、搜索与交互：呼吸开关、默认配色、自定义色标增删改与禁用联动', async () => {
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const uiText = (key, params, fallback) => registryMod.tPlugin('zh-CN', key, params, fallback);
  const makeOverview = (l2Patch = {}, appearancePatch = {}) => ({
    mode: 'dashboard',
    pluginVersion: '0.3.0',
    dataDir: '/data',
    activeSession: null,
    settings: mergeSettings({ layer2Cdp: l2Patch, appearance: appearancePatch }),
    quota: { fetchedAtMs: 1, source: 'unknown', state: 'unknown', groups: [], models: [], account: null, nextResetAtMs: null },
    recentWorkspaces: [],
    hookAudits: [],
    complianceChecks: []
  });

  // 1. 静态渲染与搜索索引
  const enabledOverview = makeOverview({ enabled: true, composerAurora: true, auroraBreathing: true, auroraColorPreset: 'sunset' });
  const htmlSunset = renderSettingsView({ data: enabledOverview, sectionFilter: 'desktop', titlePromptDraft: null, esc, fmtTime: String, uiText });
  assert.match(htmlSunset, /data-aurora-breathing-toggle="1"/);
  assert.match(htmlSunset, /ps-aurora-preview-bar is-breathing/);
  assert.match(htmlSunset, /data-aurora-preset="sunset"[^>]*aria-pressed="true"/);
  assert.doesNotMatch(htmlSunset, /id="aurora-custom-editor"/);

  const searchBreath = searchSettingsItems(enabledOverview, '呼吸');
  assert.ok(searchBreath.some((item) => item.id === 'layer2Cdp.auroraBreathing' && item.drawerId === 'settings-desktop-window-drawer'));
  const searchColor = searchSettingsItems(enabledOverview, '流光配色');
  assert.ok(searchColor.some((item) => item.id === 'layer2Cdp.auroraColorPreset' && item.drawerId === 'settings-desktop-window-drawer'));

  // 禁用流光时预览不呼吸、控件全禁用
  const disabledOverview = makeOverview({ enabled: true, composerAurora: false, auroraBreathing: true, auroraColorPreset: 'custom' });
  const htmlDisabled = renderSettingsView({ data: disabledOverview, sectionFilter: 'desktop', titlePromptDraft: null, esc, fmtTime: String, uiText });
  assert.doesNotMatch(htmlDisabled, /ps-aurora-preview-bar is-breathing/);
  assert.match(htmlDisabled, /class="ps-aurora-palette-block is-disabled"/);

  // 2. 真实 app.ts 交互绑定测试（呼吸开关、默认配色、自定义色标增删改）
  class Element extends EventTarget {
    constructor(id = '', attrs = {}) {
      super();
      this.id = id;
      this.attrs = { ...attrs };
      this.value = attrs.value ?? '';
      this.checked = Boolean(attrs.checked);
      this.disabled = Boolean(attrs.disabled);
      this.nodes = [];
      this.textContent = '';
      this.style = {};
      this.dataset = Object.fromEntries(
        Object.entries(attrs)
          .filter(([k]) => k.startsWith('data-'))
          .map(([k, v]) => [k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase()), v])
      );
      const classes = new Set((attrs.class ?? '').split(/\s+/).filter(Boolean));
      this.classList = {
        add: (...v) => v.forEach((x) => classes.add(x)),
        remove: (...v) => v.forEach((x) => classes.delete(x)),
        contains: (v) => classes.has(v),
        toggle: (v, force) => {
          const next = force ?? !classes.has(v);
          if (next) classes.add(v); else classes.delete(v);
          return next;
        }
      };
    }
    getAttribute(k) { return k === 'id' ? this.id : this.attrs[k] ?? null; }
    setAttribute(k, v) { this.attrs[k] = v; }
    hasAttribute(k) { return this.getAttribute(k) !== null; }
    matches(selector) {
      if (selector === '*') return true;
      const bare = selector.replace(/\[[^\]]+\]/g, '');
      const id = bare.match(/#([\w-]+)/)?.[1]; if (id && id !== this.id) return false;
      const tag = bare.match(/^[a-z]+/)?.[0]; if (tag && tag !== (this.tagName || 'button')) return false;
      if ([...bare.matchAll(/\.([\w-]+)/g)].some((m) => !this.classList.contains(m[1]))) return false;
      return [...selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(
        (m) => this.hasAttribute(m[1]) && (m[2] === undefined || this.getAttribute(m[1]) === m[2])
      );
    }
    querySelectorAll(sel) { return this.nodes.flatMap((el) => [el, ...el.querySelectorAll('*')]).filter((el) => sel.split(',').some((p) => el.matches(p.trim()))); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
    contains(el) { return el === this || this.querySelectorAll('*').includes(el); }
    closest(sel) { return sel.split(',').some((p) => this.matches(p.trim())) ? this : null; }
    set innerHTML(html) { this.html = html; this.nodes = []; this.parseHtml?.(html); }
    get innerHTML() { return this.html ?? ''; }
  }
  class Input extends Element { tagName = 'input'; type = 'text'; }
  class Textarea extends Input { tagName = 'textarea'; }
  class Select extends Input { tagName = 'select'; }

  function attachParser(root, doc) {
    root.ownerDocument = doc;
    root.parseHtml = (html) => {
      const decode = (v) => v.replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[k]);
      const stack = [root];
      for (const m of html.matchAll(/<(\/?)([a-z][\w-]*)\b([^>]*)>/gi)) {
        const [, closing, tag, raw] = m;
        if (closing) { if (stack.at(-1).tagName === tag) stack.pop(); continue; }
        const attrs = Object.fromEntries([...raw.matchAll(/([^\s=/>]+)(?:="([^"]*)")?/g)].map((a) => [a[1], a[2] === undefined ? true : decode(a[2])]));
        const Type = tag === 'input' ? Input : tag === 'textarea' ? Textarea : tag === 'select' ? Select : Element;
        const node = new Type(attrs.id ?? '', attrs);
        node.tagName = tag;
        if (node instanceof Input) node.type = attrs.type ?? 'text';
        attachParser(node, doc);
        stack.at(-1).nodes.push(node);
        if (!/^(input|br|hr|img|meta|link|area|wbr)$/.test(tag) && !raw.endsWith('/')) stack.push(node);
      }
    };
  }

  const appBundle = await build({
    stdin: {
      contents: `${read('src/app-ui/app.ts')}\nexport const testApi = { render, seed: (v: any) => { if ('overview' in v) overview = v.overview; if ('activeTab' in v) activeTab = v.activeTab; if ('settingsSection' in v) settingsSection = v.settingsSection; } };`,
      resolveDir: join(ROOT, 'src/app-ui'),
      loader: 'ts'
    },
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'cjs',
    target: 'es2023',
    plugins: [{
      name: 'mock-host',
      setup(b) {
        b.onResolve({ filter: /^@modelcontextprotocol\/ext-apps\/app-with-deps$/ }, () => ({ path: 'host', namespace: 'mock' }));
        b.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({
          contents: 'export class App { async connect() {} getHostContext() { return {}; } callServerTool(req) { return globalThis.__call(req); } } export function applyDocumentTheme() {} export function applyHostStyleVariables() {}'
        }));
      }
    }]
  });

  const root = new Element('app');
  const calls = [];
  const doc = Object.assign(new EventTarget(), {
    activeElement: null,
    hidden: false,
    documentElement: new Element('html'),
    body: new Element('body'),
    getElementById: (id) => (id === 'app' ? root : root.querySelector(`#${id}`)),
    querySelector: (s) => root.querySelector(s),
    querySelectorAll: (s) => root.querySelectorAll(s),
    createElement: () => new Element()
  });
  attachParser(root, doc);

  const ctx = {
    module: { exports: {} },
    document: doc,
    Event,
    HTMLElement: Element,
    HTMLInputElement: Input,
    HTMLTextAreaElement: Textarea,
    HTMLSelectElement: Select,
    window: {
      setTimeout: () => 1,
      setInterval: () => 1,
      clearTimeout() {},
      clearInterval() {},
      matchMedia: () => ({ matches: false, addEventListener() {} })
    },
    console,
    __call: async ({ name, arguments: args }) => {
      calls.push({ name, args: JSON.parse(JSON.stringify(args)) });
      return { structuredContent: { ok: true } };
    }
  };
  runInNewContext(appBundle.outputFiles[0].text, ctx);
  const api = ctx.module.exports.testApi;

  const fire = (el, type = 'click') => el.dispatchEvent(new Event(type, { cancelable: true }));
  const tick = () => new Promise((r) => setImmediate(r));

  api.seed({
    overview: makeOverview({
      enabled: true,
      composerAurora: true,
      auroraBreathing: true,
      auroraColorPreset: 'custom',
      auroraCustomColors: ['#34d399', '#38bdf8', '#c084fc']
    }),
    activeTab: 'settings',
    settingsSection: 'desktop'
  });
  api.render();

  // 关闭呼吸动效开关
  const breathToggle = doc.querySelector('input[data-aurora-breathing-toggle]');
  assert.ok(breathToggle);
  breathToggle.checked = false;
  fire(breathToggle, 'change');
  await tick();
  assert.deepEqual(calls.at(-1).args, { action: 'update', patch: { layer2Cdp: { auroraBreathing: false } } });

  // 切换默认预设配色
  const cyberBtn = doc.querySelectorAll('.aurora-preset-btn').find((el) => el.dataset.auroraPreset === 'cyber');
  assert.ok(cyberBtn);
  fire(cyberBtn, 'click');
  await tick();
  assert.deepEqual(calls.at(-1).args, { action: 'update', patch: { layer2Cdp: { auroraColorPreset: 'cyber' } } });

  // 修改第 2 个色标拾色器
  const colorInputs = doc.querySelectorAll('.aurora-custom-color-input');
  assert.equal(colorInputs.length, 3);
  colorInputs[1].value = '#ff6699';
  fire(colorInputs[1], 'change');
  await tick();
  assert.deepEqual(calls.at(-1).args, {
    action: 'update',
    patch: { layer2Cdp: { auroraColorPreset: 'custom', auroraCustomColors: ['#34d399', '#ff6699', '#c084fc'] } }
  });

  // 通过 Hex 文本框输入 3 位简写自动规范化
  const hexInputs = doc.querySelectorAll('.aurora-custom-hex-input');
  hexInputs[0].value = '#0f8';
  fire(hexInputs[0], 'change');
  await tick();
  assert.deepEqual(calls.at(-1).args, {
    action: 'update',
    patch: { layer2Cdp: { auroraColorPreset: 'custom', auroraCustomColors: ['#00ff88', '#ff6699', '#c084fc'] } }
  });

  // 点击添加色标（3 -> 4 色）
  const addBtn = doc.getElementById('aurora-custom-add-btn');
  assert.ok(addBtn);
  fire(addBtn, 'click');
  await tick();
  assert.equal(calls.at(-1).args.patch.layer2Cdp.auroraCustomColors.length, 4);

  // 点击移除色标（4 -> 3 色）
  const removeBtns = doc.querySelectorAll('.aurora-custom-remove-btn');
  fire(removeBtns[0], 'click');
  await tick();
  assert.equal(calls.at(-1).args.patch.layer2Cdp.auroraCustomColors.length, 3);

  // 点击恢复默认三色
  const resetBtn = doc.getElementById('aurora-custom-reset-btn');
  assert.ok(resetBtn);
  fire(resetBtn, 'click');
  await tick();
  assert.deepEqual(calls.at(-1).args, {
    action: 'update',
    patch: { layer2Cdp: { auroraColorPreset: 'custom', auroraCustomColors: [...DEFAULT_AURORA_CUSTOM_COLORS] } }
  });

  // 验证边界常量
  assert.equal(MIN_AURORA_CUSTOM_COLORS, 2);
  assert.equal(MAX_AURORA_CUSTOM_COLORS, 5);
});
