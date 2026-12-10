import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST_SERVER = join(ROOT, 'dist', 'mcp-server.mjs');

async function importTsModule(relPath) {
  const res = await esbuild({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    external: ['node:sqlite']
  });
  const b64 = Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

function startLocalServer(handler) {
  return new Promise((resolvePromise) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolvePromise({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(() => r()))
      });
    });
  });
}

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
        const { resolve: resFn } = pending.get(msg.id);
        pending.delete(msg.id);
        resFn(msg);
      }
    }
  });
  let seq = 1;
  const rpc = (method, params) =>
    new Promise((resolvePromise, rejectPromise) => {
      const id = seq++;
      const timer = setTimeout(() => {
        pending.delete(id);
        rejectPromise(new Error(`RPC timeout: ${method}`));
      }, 8000);
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          resolvePromise(msg);
        }
      });
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  return { rpc, close: () => proc.kill('SIGTERM') };
}

test('agy-cli 安装方案规划：跨平台路径、musl 识别、手动命令与不支持架构降级', async () => {
  const { getAgyCliInstallPlan, attachAgyCliInstallMeta } = await importTsModule('src/core/agy-cli.ts');

  const macArm = getAgyCliInstallPlan({ platform: 'darwin', arch: 'arm64', homeDir: '/Users/dev' });
  assert.equal(macArm.canAutoInstall, true);
  assert.equal(macArm.manifestPlatform, 'darwin_arm64');
  assert.equal(macArm.defaultInstallPath, '/Users/dev/.local/bin/agy');
  assert.match(macArm.manualInstallCommand, /https:\/\/antigravity\.google\/cli\/install\.sh/);

  const linuxGlibc = getAgyCliInstallPlan({
    platform: 'linux',
    arch: 'x64',
    homeDir: '/home/dev',
    existsSyncImpl: () => false
  });
  assert.equal(linuxGlibc.manifestPlatform, 'linux_amd64');

  const linuxMusl = getAgyCliInstallPlan({
    platform: 'linux',
    arch: 'x64',
    homeDir: '/home/dev',
    existsSyncImpl: (p) => p === '/lib/libc.musl-x86_64.so.1'
  });
  assert.equal(linuxMusl.manifestPlatform, 'linux_amd64_musl');

  const winX64 = getAgyCliInstallPlan({
    platform: 'win32',
    arch: 'x64',
    homeDir: 'C:\\Users\\dev',
    env: { LOCALAPPDATA: 'C:\\Users\\dev\\AppData\\Local' }
  });
  assert.equal(winX64.canAutoInstall, true);
  assert.equal(winX64.manifestPlatform, 'windows_amd64');
  assert.equal(winX64.defaultInstallPath, 'C:\\Users\\dev\\AppData\\Local\\agy\\bin\\agy.exe');
  assert.match(winX64.manualInstallCommand, /install\.ps1/);

  const unsupportedArch = getAgyCliInstallPlan({ platform: 'linux', arch: 'ia32', homeDir: '/home/dev', locale: 'zh-CN' });
  assert.equal(unsupportedArch.canAutoInstall, false);
  assert.match(unsupportedArch.unsupportedReason || '', /ia32/);

  const attached = attachAgyCliInstallMeta(
    { available: false, checkedAtMs: 123 },
    { platform: 'darwin', arch: 'arm64', homeDir: '/Users/dev' }
  );
  assert.equal(attached.available, false);
  assert.equal(attached.canAutoInstall, true);
  assert.equal(attached.defaultInstallPath, '/Users/dev/.local/bin/agy');
});

test('agy-cli-installer 安全白名单：仅放行官方 HTTPS 清单与载荷路径', async () => {
  const { isSafeAgyInstallUrl } = await importTsModule('src/core/agy-cli-installer.ts');

  assert.equal(
    isSafeAgyInstallUrl('https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/darwin_arm64.json'),
    true
  );
  assert.equal(
    isSafeAgyInstallUrl('https://storage.googleapis.com/antigravity-public/antigravity-cli/1.5.28/darwin-arm/cli_mac_arm64.tar.gz'),
    true
  );
  assert.equal(isSafeAgyInstallUrl('https://antigravity.google/cli/install.sh'), true);

  // 非白名单/明文协议/越权路径/凭据/端口全部拦截
  assert.equal(isSafeAgyInstallUrl('http://storage.googleapis.com/antigravity-public/a.tar.gz'), false);
  assert.equal(isSafeAgyInstallUrl('https://storage.googleapis.com/other-bucket/a.tar.gz'), false);
  assert.equal(isSafeAgyInstallUrl('https://evil.example.com/manifests/darwin_arm64.json'), false);
  assert.equal(isSafeAgyInstallUrl('https://user:pass@storage.googleapis.com/antigravity-public/a.tar.gz'), false);
  assert.equal(isSafeAgyInstallUrl('https://storage.googleapis.com:8443/antigravity-public/a.tar.gz'), false);
  assert.equal(isSafeAgyInstallUrl('http://127.0.0.1:8080/manifests/darwin_arm64.json', false), false);
  assert.equal(isSafeAgyInstallUrl('http://127.0.0.1:8080/manifests/darwin_arm64.json', true), true);
});

test('agy-cli-installer 端到端安装：.tar.gz SHA-512 校验、原子落盘、setup 交接、幂等跳过与防篡改拦截', async () => {
  const { installOfficialAgyCli } = await importTsModule('src/core/agy-cli-installer.ts');
  const { clearAgyCliCache } = await importTsModule('src/core/agy-cli.ts');

  const workDir = mkdtempSync(join(tmpdir(), 'agy-cli-installer-test-'));
  const fakeHome = join(workDir, 'home');
  const pkgSrcDir = join(workDir, 'pkg-src');
  mkdirSync(fakeHome, { recursive: true });
  mkdirSync(pkgSrcDir, { recursive: true });

  // 构造可实际执行的模拟 antigravity 二进制脚本，并打包为标准 .tar.gz
  const scriptBody = '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "1.5.28-test"; exit 0; fi\nif [ "$1" = "install" ]; then echo "configured"; exit 0; fi\nexit 0\n';
  const binSrc = join(pkgSrcDir, 'antigravity');
  writeFileSync(binSrc, scriptBody, 'utf8');
  chmodSync(binSrc, 0o755);

  const archivePath = join(workDir, 'cli_test.tar.gz');
  execFileSync('tar', ['-czf', archivePath, '-C', pkgSrcDir, 'antigravity']);
  const archiveBytes = await import('node:fs').then((fs) => fs.readFileSync(archivePath));
  const goodSha512 = createHash('sha512').update(archiveBytes).digest('hex');

  let manifestMode = 'good';
  let downloadHits = 0;

  const srv = await startLocalServer((req, res) => {
    if (req.url?.startsWith('/manifests/')) {
      const sha512 = manifestMode === 'bad-sha' ? '0'.repeat(128) : goodSha512;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          version: '1.5.28-test',
          url: `${srv.baseUrl}/pkg/cli_test.tar.gz`,
          sha512
        })
      );
      return;
    }
    if (req.url === '/pkg/cli_test.tar.gz') {
      downloadHits++;
      res.writeHead(200, { 'Content-Type': 'application/gzip' });
      res.end(archiveBytes);
      return;
    }
    res.writeHead(404);
    res.end('not found');
  });

  try {
    const isolatedEnv = { PATH: '/usr/bin:/bin', HOME: fakeHome };
    const commonOpts = {
      platform: process.platform === 'win32' ? 'linux' : process.platform,
      arch: process.arch === 'arm64' ? 'arm64' : 'x64',
      homeDir: fakeHome,
      env: isolatedEnv,
      execPath: join(workDir, 'fake-node-dir', 'node'),
      manifestBaseUrl: srv.baseUrl,
      allowLocalTestUrls: true,
      locale: 'zh-CN',
      // 隔离真实系统 /opt/homebrew/bin/agy，仅允许探测 fakeHome 内的目标路径
      probeOptions: {
        useCache: false,
        existsSyncImpl: (p) => p.startsWith(fakeHome) && existsSync(p)
      }
    };

    // 1. SHA-512 不匹配必须中止安装且不写目标、不留 staging
    manifestMode = 'bad-sha';
    clearAgyCliCache();
    const badRes = await installOfficialAgyCli(commonOpts);
    assert.equal(badRes.ok, false);
    assert.match(badRes.error || '', /SHA-512/);
    assert.equal(existsSync(join(fakeHome, '.local', 'bin', 'agy')), false);
    const cacheParent = join(fakeHome, '.cache', 'antigravity');
    if (existsSync(cacheParent)) {
      assert.deepEqual(readdirSync(cacheParent), [], '校验失败后 staging 目录必须清理干净');
    }

    // 2. 正常安装流程：下载 -> SHA-512 校验 -> tar 安全校验解包 -> 原子写入 ~/.local/bin/agy -> agy install -> --version 验证
    manifestMode = 'good';
    clearAgyCliCache();
    const okRes = await installOfficialAgyCli(commonOpts);
    assert.equal(okRes.ok, true, `预期安装成功，实际错误：${okRes.error}`);
    assert.equal(okRes.alreadyInstalled, false);
    assert.equal(okRes.version, '1.5.28-test');
    assert.equal(okRes.needsRestartForHooks, true);
    assert.equal(okRes.agyCliStatus.available, true);
    const installedPath = join(fakeHome, '.local', 'bin', 'agy');
    assert.equal(okRes.installedPath, installedPath);
    assert.equal(existsSync(installedPath), true);
    assert.ok((statSync(installedPath).mode & 0o111) !== 0, '安装后的二进制应具备可执行权限');
    assert.ok(okRes.steps.length >= 5, '应记录完整分步安装日志');
    assert.deepEqual(readdirSync(cacheParent), [], '安装完成后 staging 目录必须彻底清理');

    // 3. 再次调用应检测到已安装并幂等跳过，不再重复下载
    const hitsBeforeSecond = downloadHits;
    const secondRes = await installOfficialAgyCli(commonOpts);
    assert.equal(secondRes.ok, true);
    assert.equal(secondRes.alreadyInstalled, true);
    assert.equal(downloadHits, hitsBeforeSecond, '已安装时不应重复下载');
  } finally {
    await srv.close();
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('设置模型与 MCP app_agy_cli_control 端到端：可见性隔离、推迟/恢复持久化与 recheck 元信息', async () => {
  const { DEFAULT_SETTINGS, loadSettings, saveSettings } = await importTsModule('src/shared/settings.ts');
  assert.equal(DEFAULT_SETTINGS.agyCli.installPromptDeferred, false);
  assert.equal(DEFAULT_SETTINGS.agyCli.deferredAtMs, 0);

  const dataDir = mkdtempSync(join(tmpdir(), 'agy-cli-mcp-test-'));
  const mcp = startMcp(dataDir);
  try {
    // 本地 settings 读写与旧配置兼容
    const saved = saveSettings(dataDir, { agyCli: { installPromptDeferred: true, deferredAtMs: 1700000000000 } });
    assert.equal(saved.agyCli.installPromptDeferred, true);
    assert.equal(saved.agyCli.deferredAtMs, 1700000000000);
    assert.equal(loadSettings(dataDir).agyCli.installPromptDeferred, true);

    const init = await mcp.rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'agy-cli-test', version: '1.0' }
    });
    assert.ok(init.result);

    // 验证 app_agy_cli_control 已注册且严格限定 app 可见
    const listResp = await mcp.rpc('tools/list', {});
    const cliTool = (listResp.result?.tools || []).find((t) => t.name === 'app_agy_cli_control');
    assert.ok(cliTool, '应注册 app_agy_cli_control 内部工具');
    assert.deepEqual(cliTool._meta?.ui?.visibility, ['app']);

    // reset_prompt -> false
    const resetRes = await mcp.rpc('tools/call', {
      name: 'app_agy_cli_control',
      arguments: { action: 'reset_prompt' }
    });
    assert.equal(resetRes.result?.structuredContent?.ok, true);
    assert.equal(resetRes.result?.structuredContent?.settings?.agyCli?.installPromptDeferred, false);

    // defer_prompt -> true 且写入时间戳
    const deferRes = await mcp.rpc('tools/call', {
      name: 'app_agy_cli_control',
      arguments: { action: 'defer_prompt' }
    });
    const deferData = deferRes.result?.structuredContent;
    assert.equal(deferData?.ok, true);
    assert.equal(deferData?.settings?.agyCli?.installPromptDeferred, true);
    assert.ok(deferData?.settings?.agyCli?.deferredAtMs > 0);

    // status 返回跨平台安装元信息
    const statusRes = await mcp.rpc('tools/call', {
      name: 'app_agy_cli_control',
      arguments: { action: 'status' }
    });
    const statusData = statusRes.result?.structuredContent;
    assert.equal(statusData?.ok, true);
    assert.equal(typeof statusData?.agyCliStatus?.available, 'boolean');
    assert.ok(statusData?.agyCliStatus?.manualInstallCommand?.includes('antigravity.google/cli/'));
    assert.ok(statusData?.agyCliStatus?.defaultInstallPath);
  } finally {
    mcp.close();
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('缺失 agy 引导弹窗与设置页安装入口：功能影响清单、推迟态标记、搜索直达与英文零中文残留', async () => {
  const {
    renderAgyCliMissingDialog,
    renderSettingsView,
    searchSettingsItems
  } = await importTsModule('src/app-ui/settings-view.ts');
  const { mergeSettings } = await importTsModule('src/shared/settings.ts');
  const { tPlugin } = await importTsModule('src/i18n/app-registry.ts');

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const uiTextFor = (locale) => (key, params = {}, fallback = '') => tPlugin(locale, key, params) || fallback || key;

  const missingOverview = {
    mode: 'dashboard',
    pluginVersion: '0.5.2',
    dataDir: '/data',
    activeSession: null,
    settings: mergeSettings({
      layer2Cdp: { enabled: true, mascot: true, thoughtSummary: true },
      agyCli: { installPromptDeferred: false, deferredAtMs: 0 }
    }),
    quota: { fetchedAtMs: 1, source: 'unknown', state: 'unknown', groups: [], models: [], account: null, nextResetAtMs: null },
    agyCliStatus: {
      available: false,
      checkedAtMs: 1,
      platform: 'darwin',
      defaultInstallPath: '/Users/dev/.local/bin/agy',
      manualInstallCommand: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
      canAutoInstall: true
    },
    hookAudits: [],
    complianceChecks: []
  };

  // 1. 缺失引导弹窗：完整展示 3 项受影响功能、不受影响说明、立即安装主按钮与推迟按钮
  const dialogZh = renderAgyCliMissingDialog({
    data: missingOverview,
    esc,
    uiText: uiTextFor('zh-CN')
  });
  assert.match(dialogZh, /role="dialog"/);
  assert.match(dialogZh, /未检测到本机 agy CLI，是否立即安装/);
  assert.match(dialogZh, /后台自动命名与标题预览/);
  assert.match(dialogZh, /不可用/);
  assert.match(dialogZh, /桌宠 AI 快捷问答与预热/);
  assert.match(dialogZh, /降级为本地模板/);
  assert.match(dialogZh, /思考过程 AI 中文要点摘要/);
  assert.match(dialogZh, /降级为规则抽取/);
  assert.match(dialogZh, /不影响：/);
  assert.match(dialogZh, /id="agy-cli-dialog-install-btn"/);
  assert.match(dialogZh, /id="agy-cli-dialog-defer-btn"[^>]*>稍后在设置中安装/);

  // 安装进行中禁用关闭与推迟，展示官方下载进度说明
  const dialogInstalling = renderAgyCliMissingDialog({
    data: missingOverview,
    installing: true,
    esc,
    uiText: uiTextFor('zh-CN')
  });
  assert.match(dialogInstalling, /id="agy-cli-dialog-defer-btn"[^>]*disabled/);
  assert.match(dialogInstalling, /id="agy-cli-dialog-close-btn"[^>]*disabled/);
  assert.match(dialogInstalling, /SHA-512/);

  // 安装完成后切换为「完成」按钮并展示成功步骤
  const dialogDone = renderAgyCliMissingDialog({
    data: {
      ...missingOverview,
      agyCliStatus: { ...missingOverview.agyCliStatus, available: true, version: '1.5.28', path: '/Users/dev/.local/bin/agy' }
    },
    installResult: {
      ok: true,
      installedAtMs: 2,
      version: '1.5.28',
      installedPath: '/Users/dev/.local/bin/agy',
      needsRestartForHooks: true,
      message: '已成功安装 Antigravity CLI（1.5.28）',
      steps: ['已安装二进制'],
      manualCommand: missingOverview.agyCliStatus.manualInstallCommand,
      agyCliStatus: { available: true, version: '1.5.28', path: '/Users/dev/.local/bin/agy', checkedAtMs: 2 }
    },
    esc,
    uiText: uiTextFor('zh-CN')
  });
  assert.match(dialogDone, /id="agy-cli-dialog-done-btn"/);
  assert.match(dialogDone, /已成功安装 Antigravity CLI/);

  // 2. 推迟后在设置首页与诊断页均可一键安装，且首页带「已推迟」状态标记
  const deferredOverview = {
    ...missingOverview,
    settings: mergeSettings({
      ...missingOverview.settings,
      agyCli: { installPromptDeferred: true, deferredAtMs: 1700000000000 }
    })
  };
  const homeMissingHtml = renderSettingsView({
    data: deferredOverview,
    sectionFilter: 'home',
    titlePromptDraft: null,
    esc,
    fmtTime: String,
    uiText: uiTextFor('zh-CN')
  });
  assert.match(homeMissingHtml, /id="settings-agy-cli-section"/);
  assert.match(homeMissingHtml, /已推迟/);
  assert.match(homeMissingHtml, /id="settings-agy-cli-install-btn"/);

  // 已安装时：设置首页不冗余展示安装卡片，诊断页常驻展示就绪版本与路径
  const readyOverview = {
    ...missingOverview,
    agyCliStatus: { ...missingOverview.agyCliStatus, available: true, version: '1.5.28', path: '/opt/homebrew/bin/agy' }
  };
  const homeReadyHtml = renderSettingsView({
    data: readyOverview,
    sectionFilter: 'home',
    titlePromptDraft: null,
    esc,
    fmtTime: String,
    uiText: uiTextFor('zh-CN')
  });
  assert.doesNotMatch(homeReadyHtml, /id="settings-agy-cli-section"/);

  const diagReadyHtml = renderSettingsView({
    data: readyOverview,
    sectionFilter: 'diagnostics',
    titlePromptDraft: null,
    esc,
    fmtTime: String,
    uiText: uiTextFor('zh-CN')
  });
  assert.match(diagReadyHtml, /id="settings-agy-cli-section"/);
  assert.match(diagReadyHtml, /1\.5\.28/);
  assert.match(diagReadyHtml, /\/opt\/homebrew\/bin\/agy/);

  // 3. 自动命名页与桌面增强页均附带就近一键安装与重新检测按钮
  const atMissingHtml = renderSettingsView({
    data: missingOverview,
    sectionFilter: 'autotitle',
    titlePromptDraft: null,
    esc,
    fmtTime: String,
    uiText: uiTextFor('zh-CN')
  });
  assert.match(atMissingHtml, /agy-cli-install-btn/);
  assert.match(atMissingHtml, /agy-cli-recheck-btn/);

  const deskMissingHtml = renderSettingsView({
    data: missingOverview,
    sectionFilter: 'desktop',
    titlePromptDraft: null,
    esc,
    fmtTime: String,
    uiText: uiTextFor('zh-CN')
  });
  assert.match(deskMissingHtml, /桌宠快捷问答当前仅使用离线静态模板/);
  assert.match(deskMissingHtml, /思考要点摘要当前仅使用本地规则抽取/);

  // 4. 设置搜索支持中文与英文快速定位到 agy CLI 安装区
  const searchZh = searchSettingsItems(missingOverview, 'agy 安装', { uiText: uiTextFor('zh-CN') });
  assert.ok(searchZh.some((item) => item.id === 'agyCli.install' && item.drawerId === 'settings-agy-cli-section'));

  // 5. 英文模式严格零中文残留校验（弹窗 + 缺失态首页/诊断/自动命名/桌面页）
  const enOverview = {
    ...missingOverview,
    settings: mergeSettings({
      ...missingOverview.settings,
      localization: { enabled: true, locale: 'en', translateHostUi: true, translatePluginUi: true }
    })
  };
  const dialogEn = renderAgyCliMissingDialog({
    data: enOverview,
    esc,
    uiText: uiTextFor('en')
  });
  assert.deepEqual(dialogEn.match(/[\u4e00-\u9fff]+/g) || [], [], '英文弹窗不应残留任何中文字符');
  assert.match(dialogEn, /Install agy CLI/);
  assert.match(dialogEn, /Install later in Settings/);

  for (const page of ['home', 'diagnostics', 'autotitle', 'desktop']) {
    const html = renderSettingsView({
      data: enOverview,
      sectionFilter: page,
      titlePromptDraft: null,
      esc,
      fmtTime: String,
      uiText: uiTextFor('en')
    });
    const stripped = html.replace(/简体中文|繁體中文|日本語|한국어/g, '');
    const leaked = stripped.match(/[\u4e00-\u9fff]+/g) || [];
    assert.deepEqual(leaked, [], `缺失 agy CLI 时的英文设置页 [${page}] 不应残留中文: ${leaked.join(', ')}`);
  }
});
