import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST_SERVER = join(ROOT, 'dist', 'mcp-server.mjs');

function startMcp(dataDir) {
  const proc = spawn(process.execPath, [DIST_SERVER, `--data-dir=${dataDir}`], {
    cwd: ROOT,
    stdio: ['pipe', 'pipe', 'pipe']
  });
  let buf = '';
  const pending = new Map();
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    buf += chunk;
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id && pending.has(msg.id)) {
        const { resolve } = pending.get(msg.id);
        pending.delete(msg.id);
        resolve(msg);
      }
    }
  });
  let seq = 1;
  const rpc = (method, params) =>
    new Promise((resolve, reject) => {
      const id = seq++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`RPC timeout: ${method}`));
      }, 8000);
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          resolve(msg);
        }
      });
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  const close = () => {
    proc.kill('SIGTERM');
  };
  return { rpc, close };
}

import { build as esbuild } from 'esbuild';

async function importTsModule(relPath) {
  const res = await esbuild({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  const b64 = Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

test('内置简/繁/英三语精确词典、动态模板与插件 UI 翻译全链路校验', async () => {
  const {
    BUILTIN_LOCALE_PACKS,
    RESERVED_FUTURE_LOCALES,
    getLocalePack,
    translateHostText,
    tPlugin
  } = await importTsModule('src/i18n/registry.ts');

  assert.deepEqual(
    BUILTIN_LOCALE_PACKS.map((p) => p.code),
    ['zh-CN', 'zh-TW', 'en']
  );
  assert.ok(RESERVED_FUTURE_LOCALES.some((s) => s.code === 'ja'));
  assert.ok(RESERVED_FUTURE_LOCALES.some((s) => s.code === 'ko'));

  const zhCN = getLocalePack('zh-CN');
  const zhTW = getLocalePack('zh-TW');
  const en = getLocalePack('en');

  // 1. 精确词条（含首尾空白保留）
  assert.equal(translateHostText('Automations', zhCN), '自动化');
  assert.equal(translateHostText('  Plugins  ', zhCN), '  插件  ');
  assert.equal(translateHostText('Automations', zhTW), '自動化');
  assert.equal(translateHostText('Settings', zhTW), '設定');
  assert.equal(translateHostText('Automations', en), 'Automations');

  // 2. 动态结构化模板
  assert.equal(translateHostText('15 files changed', zhCN), '已修改 15 个文件');
  assert.equal(translateHostText('15 files changed', zhTW), '已變更 15 個檔案');
  assert.equal(translateHostText('Worked for 12m', zhCN), '已耗时 12m');
  assert.equal(translateHostText('Worked for 12m', zhTW), '已耗時 12m');
  assert.equal(translateHostText('Turn 2 of 33', zhCN), '第 2 / 33 轮');
  assert.equal(translateHostText('Turn 2 of 33', zhTW), '第 2 / 33 輪');
  assert.equal(translateHostText('See all (21)', zhCN), '查看全部 (21)');
  assert.equal(translateHostText('10m ago', zhTW), '10 分鐘前');
  assert.equal(
    translateHostText('Select model, current: Gemini 4 Argon (High)', zhCN),
    '选择模型，当前：Gemini 4 Argon (High)'
  );
  assert.equal(
    translateHostText('3/6 steps. Show plan', zhCN),
    '3/6 步 · 查看计划'
  );
  assert.equal(
    translateHostText('3/6 steps. Show plan', zhTW),
    '3/6 步 · 檢視計畫'
  );

  // 3. 安全不误伤（小写目录名、代码变量、长正文）
  assert.equal(translateHostText('src', zhCN), 'src');
  assert.equal(translateHostText('tests', zhCN), 'tests');
  assert.equal(translateHostText('const settings = loadSettings();', zhCN), 'const settings = loadSettings();');

  // 4. 插件自身三语 UI 翻译与插值
  assert.equal(tPlugin('zh-CN', 'tab.settings'), '设置总开关');
  assert.equal(tPlugin('zh-TW', 'tab.settings'), '設定總開關');
  assert.equal(tPlugin('en', 'tab.settings'), 'Settings & Toggles');
  assert.equal(tPlugin('en', 'topbar.theme', { theme: 'crystal' }), 'Theme: crystal');
});

test('MCP 设置持久化、外挂 JSON 自定义语言包扫描与模板导出', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-i18n-test-'));
  const mcp = startMcp(dir);
  try {
    const initRes = await mcp.rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0' }
    });
    assert.ok(initRes.result);

    // 1. 导出自定义语言包模板
    const expRes = await mcp.rpc('tools/call', {
      name: 'app_locale_control',
      arguments: { action: 'export_template' }
    });
    const expData = expRes.result?.structuredContent;
    assert.equal(expData?.ok, true);
    assert.ok(existsSync(expData.filePath));
    // .example.json 不应被自动加载为活跃语言
    assert.equal(expData.localizationInfo.available.length, 3);
    assert.ok(expData.localizationInfo.reservedFuture.some((s) => s.code === 'ja'));

    // 2. 放入真实外挂 ja.json，再重新扫描验证自动发现且 ja 退出 reservedFuture
    const tpl = JSON.parse(readFileSync(expData.filePath, 'utf8'));
    writeFileSync(join(expData.localesDir, 'ja.json'), JSON.stringify(tpl, null, 2), 'utf8');

    const listRes = await mcp.rpc('tools/call', {
      name: 'app_locale_control',
      arguments: { action: 'list' }
    });
    const listData = listRes.result?.structuredContent;
    assert.equal(listData.localizationInfo.available.length, 4);
    assert.ok(listData.localizationInfo.available.some((l) => l.code === 'ja' && l.source === 'custom'));
    assert.ok(!listData.localizationInfo.reservedFuture.some((s) => s.code === 'ja'));

    // 3. 切换语言到 zh-TW / en / ja 与关闭总开关并验证持久化
    const upd1 = await mcp.rpc('tools/call', {
      name: 'app_settings',
      arguments: { action: 'update', patch: { localization: { locale: 'ja', enabled: true } } }
    });
    const d1 = upd1.result?.structuredContent;
    assert.equal(d1.settings.localization.locale, 'ja');
    assert.equal(d1.activeCustomLocalePack?.code, 'ja');

    const upd2 = await mcp.rpc('tools/call', {
      name: 'app_settings',
      arguments: { action: 'update', patch: { localization: { locale: 'zh-TW', enabled: false } } }
    });
    const d2 = upd2.result?.structuredContent;
    assert.equal(d2.settings.localization.locale, 'zh-TW');
    assert.equal(d2.settings.localization.enabled, false);
    assert.equal(d2.activeCustomLocalePack, null);
  } finally {
    mcp.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
