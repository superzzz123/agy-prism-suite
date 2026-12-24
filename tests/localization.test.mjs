import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function importTsModule(relPath) {
  const res = await build({
    entryPoints: [resolve(rootDir, relPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    external: ['node:sqlite']
  });
  const b64 = Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

test('宿主原生语言自动跟随：normalizePluginLocale / detectNativeHostLocale / setRuntimeHostLocale / 三语插件词典', async () => {
  const utils = await importTsModule('src/i18n/locale-utils.ts');
  const appReg = await importTsModule('src/i18n/app-registry.ts');
  const cdpI18n = await importTsModule('src/i18n/cdp-i18n.ts');

  // 1. BCP-47 归一化
  assert.equal(utils.normalizePluginLocale('zh-CN'), 'zh-CN');
  assert.equal(utils.normalizePluginLocale('zh_CN.UTF-8'), 'zh-CN');
  assert.equal(utils.normalizePluginLocale('zh-TW'), 'zh-TW');
  assert.equal(utils.normalizePluginLocale('zh-HK'), 'zh-TW');
  assert.equal(utils.normalizePluginLocale('zh-Hant'), 'zh-TW');
  assert.equal(utils.normalizePluginLocale('en-US'), 'en');
  assert.equal(utils.normalizePluginLocale('ja-JP'), 'en');
  assert.equal(utils.normalizePluginLocale(''), 'zh-CN');

  // 2. Node 环境下不被 Node 全局 navigator.language 误劫持，默认回退 zh-CN
  const prevEnv = process.env.ANTIGRAVITY_LOCALE;
  try {
    delete process.env.ANTIGRAVITY_LOCALE;
    utils.setRuntimeHostLocale(null);
    assert.equal(utils.detectNativeHostLocale(), 'zh-CN');

    // 显式宿主同步语言（来自 MCP App hostContext.locale 或 Layer 2 html[lang]）即时生效
    assert.equal(utils.setRuntimeHostLocale('en-US'), 'en');
    assert.equal(utils.resolvePluginUiLocale(), 'en');
    assert.equal(utils.setRuntimeHostLocale('zh-TW'), 'zh-TW');
    assert.equal(utils.resolvePluginUiLocale(), 'zh-TW');

    // DOM html[lang] 优先级高于运行期缓存
    const prevDoc = globalThis.document;
    try {
      globalThis.document = {
        documentElement: { lang: 'en-GB', getAttribute: (k) => (k === 'lang' ? 'en-GB' : null) },
        body: { lang: '', getAttribute: () => null }
      };
      assert.equal(utils.detectNativeHostLocale(), 'en');
    } finally {
      globalThis.document = prevDoc;
    }
  } finally {
    utils.setRuntimeHostLocale(null);
    if (prevEnv !== undefined) process.env.ANTIGRAVITY_LOCALE = prevEnv;
    else delete process.env.ANTIGRAVITY_LOCALE;
  }

  // 3. 插件自身三语词典与 CDP 运行时文案切换
  assert.equal(appReg.BUILTIN_APP_LOCALE_PACKS.length, 3);
  assert.equal(appReg.tPlugin('zh-CN', 'tab.overview'), '全局总览');
  assert.equal(appReg.tPlugin('zh-TW', 'tab.overview'), '全域總覽');
  assert.equal(appReg.tPlugin('en', 'tab.overview'), 'Global Overview');

  cdpI18n.setCdpLocale('en-US');
  assert.equal(cdpI18n.getCdpLocale(), 'en');
  assert.equal(cdpI18n.cdpT('新建分区', 'New folder'), 'New folder');
  cdpI18n.setCdpLocale('zh-TW');
  assert.equal(cdpI18n.cdpT('设置', 'Settings'), '設定');
  cdpI18n.setCdpLocale('zh-CN');
  assert.equal(cdpI18n.cdpT('设置', 'Settings'), '设置');
});

test('彻底移除宿主汉化引擎、外挂语言包与设置页多语言开关（保留隐藏语音按钮与旧配置向后兼容）', async () => {
  for (const deleted of [
    'src/cdp-layer/dom-i18n.ts',
    'src/i18n/host-registry.ts',
    'src/i18n/registry.ts',
    'src/core/locale-loader.ts',
    'src/i18n/locales/host-zh-CN.ts',
    'src/i18n/locales/host-zh-TW.ts',
    'src/i18n/locales/host-settings-zh.ts'
  ]) {
    assert.equal(existsSync(resolve(rootDir, deleted)), false, `已下线文件必须删除: ${deleted}`);
  }

  const settingsMod = await importTsModule('src/shared/settings.ts');
  const settingsViewMod = await importTsModule('src/app-ui/settings-view.ts');

  // 旧 settings.json 中残留的 localization 字段被静默忽略，不抛错且不再出现在配置结构中
  const merged = settingsMod.mergeSettings({
    localization: { enabled: true, locale: 'en', translateHostUi: true, translatePluginUi: true },
    layer2Cdp: { enabled: true, hideVoiceButton: true }
  });
  assert.equal('localization' in merged, false);
  assert.equal(merged.layer2Cdp.hideVoiceButton, true);

  // 设置页外观区块与快捷控制不再渲染任何多语言开关或外挂语言包按钮，但保留隐藏语音按钮
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const mockData = {
    pluginVersion: '0.7.0',
    dataDir: '/tmp/prism',
    settings: merged,
    quota: { state: 'ok', groups: [], models: [], account: {} },
    complianceChecks: []
  };
  const appearanceHtml = settingsViewMod.renderSettingsAppearanceSection(mockData, esc);
  assert.ok(!appearanceHtml.includes('i18n-locale-btn'));
  assert.ok(!appearanceHtml.includes('i18n-export-template-btn'));
  assert.ok(!appearanceHtml.includes('localization.translateHostUi'));
  assert.ok(appearanceHtml.includes('layer2Cdp.hideVoiceButton'));

  const quickHtml = settingsViewMod.renderSettingsQuickControls(mockData, esc);
  assert.ok(!quickHtml.includes('i18n-locale-btn'));
});
