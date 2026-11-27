import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

async function importTs(relPath) {
  const res = await esbuild({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  return import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64')}`);
}

test('桌面宿主进程识别：准确区分 bare / cdp / none 并排除 Helper 与 CLI', async () => {
  const { parsePsSnapshot, detectMacDesktopHost, isProcessDescendantOf } = await importTs(
    'src/cdp-layer/host-relauncher.ts'
  );

  const barePs = [
    '  100     1 /Applications/Antigravity.app/Contents/MacOS/Antigravity',
    '  101   100 /Applications/Antigravity.app/Contents/Frameworks/Antigravity Helper.app/Contents/MacOS/Antigravity Helper --type=gpu-process',
    '  102   100 /Applications/Antigravity.app/Contents/Resources/bin/language_server --standalone --subclient_type hub',
    '  103   102 /Applications/Antigravity.app/Contents/Frameworks/Antigravity Helper.app/Contents/MacOS/Antigravity Helper --import=file:///tmp/sidecar_sdk/register_loader.js ../../dist/cdp-sidecar.mjs',
    '  200     1 /opt/homebrew/bin/node /usr/local/bin/agy chat'
  ].join('\n');

  const bareEntries = parsePsSnapshot(barePs);
  const bareHost = detectMacDesktopHost(bareEntries);
  assert.equal(bareHost.state, 'bare');
  assert.equal(bareHost.pid, 100);
  assert.equal(bareHost.appBundlePath, '/Applications/Antigravity.app');

  // 父进程链校验：sidecar(103) -> language_server(102) -> Antigravity(100)
  assert.equal(isProcessDescendantOf(bareEntries, 103, 100), true);
  assert.equal(isProcessDescendantOf(bareEntries, 200, 100), false);

  // 已带 --remote-debugging-port=0 时识别为 cdp 且绝不触发重启
  const cdpPs = [
    '  300     1 /Applications/Antigravity.app/Contents/MacOS/Antigravity --remote-debugging-port=0',
    '  301   300 /Applications/Antigravity.app/Contents/Frameworks/Antigravity Helper (Renderer).app/Contents/MacOS/Antigravity Helper (Renderer) --type=renderer --remote-debugging-port=0'
  ].join('\n');
  const cdpHost = detectMacDesktopHost(parsePsSnapshot(cdpPs));
  assert.equal(cdpHost.state, 'cdp');
  assert.equal(cdpHost.pid, 300);

  // 重启过渡期若同时存在 bare 与 cdp 主进程，优先识别为 cdp 防止重复重启
  const overlapPs = [
    '  100     1 /Applications/Antigravity.app/Contents/MacOS/Antigravity',
    '  400     1 /Users/tester/My Apps/Antigravity.app/Contents/MacOS/Antigravity --remote-debugging-port 9222'
  ].join('\n');
  const overlapHost = detectMacDesktopHost(parsePsSnapshot(overlapPs));
  assert.equal(overlapHost.state, 'cdp');
  assert.equal(overlapHost.pid, 400);
  assert.equal(overlapHost.appBundlePath, '/Users/tester/My Apps/Antigravity.app');

  // 仅存在 CLI 或 Helper 时识别为 none
  const cliOnlyPs = [
    '  500     1 /Applications/Antigravity.app/Contents/Resources/bin/language_server --standalone',
    '  501   500 /opt/homebrew/bin/node ../../dist/cdp-sidecar.mjs'
  ].join('\n');
  assert.equal(detectMacDesktopHost(parsePsSnapshot(cliOnlyPs)).state, 'none');
});

test('防死循环熔断器：同 PID 冷却、最小间隔、3 分钟滑窗熔断与连上后重置', async () => {
  const {
    evaluateRelaunchGuard,
    loadRelaunchGuard,
    resetRelaunchGuard,
    RELAUNCH_MIN_GAP_MS,
    RELAUNCH_SAME_PID_COOLDOWN_MS,
    RELAUNCH_WINDOW_MS
  } = await importTs('src/cdp-layer/host-relauncher.ts');

  const t0 = 1_700_000_000_000;
  const d1 = evaluateRelaunchGuard(null, 1001, t0);
  assert.equal(d1.allow, true);
  assert.equal(d1.nextAttemptsInWindow, 1);

  const g1 = {
    lastAttemptAtMs: t0,
    lastBarePid: 1001,
    windowStartMs: t0,
    attemptsInWindow: 1,
    lastTargetApp: '/Applications/Antigravity.app',
    lastResult: 'triggered',
    lastMessage: 'first'
  };

  // 同 PID 在冷却期内拦截
  const samePid = evaluateRelaunchGuard(g1, 1001, t0 + RELAUNCH_SAME_PID_COOLDOWN_MS - 1000);
  assert.equal(samePid.allow, false);
  assert.equal(samePid.reason, 'same_pid_cooldown');

  // 不同 PID 但在最小间隔内拦截
  const tooFast = evaluateRelaunchGuard(g1, 1002, t0 + RELAUNCH_MIN_GAP_MS - 1000);
  assert.equal(tooFast.allow, false);
  assert.equal(tooFast.reason, 'min_gap_cooldown');

  // 超过最小间隔后第 2 次允许
  const d2 = evaluateRelaunchGuard(g1, 1002, t0 + RELAUNCH_MIN_GAP_MS + 1000);
  assert.equal(d2.allow, true);
  assert.equal(d2.nextAttemptsInWindow, 2);

  // 滑窗内已满 2 次后第 3 次触发熔断
  const g2 = {
    ...g1,
    lastAttemptAtMs: t0 + RELAUNCH_MIN_GAP_MS + 1000,
    lastBarePid: 1002,
    attemptsInWindow: 2
  };
  const d3 = evaluateRelaunchGuard(g2, 1003, t0 + RELAUNCH_MIN_GAP_MS + 20_000);
  assert.equal(d3.allow, false);
  assert.equal(d3.reason, 'loop_breaker');

  // 超过 3 分钟滑窗后恢复允许
  const afterWindow = evaluateRelaunchGuard(g2, 1004, t0 + RELAUNCH_WINDOW_MS + 1000);
  assert.equal(afterWindow.allow, true);
  assert.equal(afterWindow.nextAttemptsInWindow, 1);

  // 连接成功后落盘重置计数
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-guard-'));
  try {
    writeFileSync(join(dir, 'cdp-relaunch-guard.json'), JSON.stringify(g2), 'utf8');
    resetRelaunchGuard(dir);
    const reloaded = loadRelaunchGuard(dir);
    assert.equal(reloaded?.lastResult, 'connected');
    assert.equal(reloaded?.attemptsInWindow, 0);
    assert.equal(evaluateRelaunchGuard(reloaded, 1005, t0 + 100).allow, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('macOS 脱离进程重启脚本 POSIX 语法合法且包含关键安全防护', async () => {
  const { buildMacRelaunchShellScript } = await importTs('src/cdp-layer/host-relauncher.ts');
  const script = buildMacRelaunchShellScript();

  assert.match(script, /unset ELECTRON_RUN_AS_NODE/);
  assert.match(script, /--remote-debugging-port=0/);
  assert.match(script, /sidecar_sdk/);
  assert.match(script, /cdp-sidecar/);
  assert.match(script, /SINGLETON_LOCK/);
  assert.ok(!script.includes('Antigravity Prism.app'), '绝不生成或依赖独立 Antigravity Prism.app');

  if (process.platform === 'darwin' || process.platform === 'linux') {
    execFileSync('/bin/sh', ['-n'], { input: script, encoding: 'utf8' });
  }
});

test('autoRelaunchCdp 偏好设置默认开启并支持关闭与向后兼容旧配置文件', async () => {
  const { DEFAULT_SETTINGS, loadSettings, saveSettings } = await importTs('src/shared/settings.ts');
  assert.equal(DEFAULT_SETTINGS.layer2Cdp.autoRelaunchCdp, true);

  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-autorelaunch-cfg-'));
  try {
    // 模拟旧 settings.json（无 autoRelaunchCdp 字段）应平滑默认开启
    writeFileSync(join(dir, 'settings.json'), JSON.stringify({ layer2Cdp: { enabled: true } }), 'utf8');
    const legacyLoaded = loadSettings(dir);
    assert.equal(legacyLoaded.layer2Cdp.enabled, true);
    assert.equal(legacyLoaded.layer2Cdp.autoRelaunchCdp, true);

    // 用户手动关闭后应持久化
    const disabled = saveSettings(dir, { layer2Cdp: { autoRelaunchCdp: false } });
    assert.equal(disabled.layer2Cdp.autoRelaunchCdp, false);
    assert.equal(loadSettings(dir).layer2Cdp.autoRelaunchCdp, false);

    // 重新开启
    const enabled = saveSettings(dir, { layer2Cdp: { autoRelaunchCdp: true } });
    assert.equal(enabled.layer2Cdp.autoRelaunchCdp, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  // 确认偏好设置页包含独立开关项
  const settingsView = readFileSync(join(ROOT, 'src/app-ui/settings-view.ts'), 'utf8');
  assert.match(settingsView, /layer2Cdp\.autoRelaunchCdp/);
});

test('Windows 桌面宿主进程识别、跨平台启动命令与 PowerShell 重启脚本契约', async () => {
  const {
    parseWindowsProcessSnapshot,
    detectWindowsDesktopHost,
    isProcessDescendantOf,
    formatManualLaunchCommand,
    buildWindowsRelaunchPowerShellScript
  } = await importTs('src/cdp-layer/host-relauncher.ts');

  const bareJson = JSON.stringify([
    {
      ProcessId: 30252,
      ParentProcessId: 11280,
      ExecutablePath: 'C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe',
      CommandLine: '"C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe" '
    },
    {
      ProcessId: 25604,
      ParentProcessId: 30252,
      ExecutablePath: 'C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe',
      CommandLine: '"C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe" --type=gpu-process'
    },
    {
      ProcessId: 2336,
      ParentProcessId: 30252,
      ExecutablePath: 'C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\resources\\bin\\language_server.exe',
      CommandLine: 'language_server.exe --standalone --subclient_type hub'
    },
    {
      ProcessId: 33904,
      ParentProcessId: 2336,
      ExecutablePath: 'C:\\Windows\\system32\\cmd.exe',
      CommandLine: 'cmd.exe /c ""agy-node.cmd" ../../dist/cdp-sidecar.mjs"'
    },
    {
      ProcessId: 34728,
      ParentProcessId: 33904,
      ExecutablePath: 'C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe',
      CommandLine:
        '"C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe" --import=file:///C:/sidecar_sdk/register_loader.js ../../dist/cdp-sidecar.mjs'
    }
  ]);

  const bareEntries = parseWindowsProcessSnapshot(bareJson);
  const bareHost = detectWindowsDesktopHost(bareEntries);
  assert.equal(bareHost.state, 'bare');
  assert.equal(bareHost.pid, 30252);
  assert.equal(bareHost.appBundlePath, 'C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe');
  assert.equal(isProcessDescendantOf(bareEntries, 34728, 30252), true);

  // 单对象 ConvertTo-Json 输出也应兼容，且带 --remote-debugging-port 时优先识别为 cdp
  const cdpSingle = JSON.stringify({
    ProcessId: 40100,
    ParentProcessId: 11280,
    ExecutablePath: 'C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe',
    CommandLine: '"C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe" --remote-debugging-port=0'
  });
  const cdpHost = detectWindowsDesktopHost(parseWindowsProcessSnapshot(cdpSingle));
  assert.equal(cdpHost.state, 'cdp');
  assert.equal(cdpHost.pid, 40100);

  // 仅有 sidecar_sdk 进程时绝不误判为桌面主进程
  const sidecarOnly = JSON.stringify([
    {
      ProcessId: 34728,
      ParentProcessId: 33904,
      ExecutablePath: 'C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe',
      CommandLine: '"C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe" --import=file:///C:/sidecar_sdk/register_loader.js ../../dist/cdp-sidecar.mjs'
    }
  ]);
  assert.equal(detectWindowsDesktopHost(parseWindowsProcessSnapshot(sidecarOnly)).state, 'none');

  // 跨平台手动启动命令校验
  assert.equal(formatManualLaunchCommand('darwin'), 'open -n -a "Antigravity" --args --remote-debugging-port=0');
  assert.equal(
    formatManualLaunchCommand('win32', 'C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe'),
    '& "C:\\Users\\tester\\AppData\\Local\\Programs\\antigravity\\Antigravity.exe" --remote-debugging-port=0'
  );

  // Windows PowerShell 重启脚本安全特征校验
  const psScript = buildWindowsRelaunchPowerShellScript("C:\\Users\\O'Neil\\cfg.json");
  assert.match(psScript, /O''Neil/);
  assert.match(psScript, /ELECTRON_RUN_AS_NODE/);
  assert.match(psScript, /--remote-debugging-port=0/);
  assert.match(psScript, /sidecar_sdk/);
  assert.match(psScript, /ConvertFrom-Json/);
});
