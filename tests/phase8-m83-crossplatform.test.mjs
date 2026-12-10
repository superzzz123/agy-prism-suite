import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { runDoctor } from '../scripts/doctor.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let importId = 0;
async function importTs(path) {
  const result = await build({ entryPoints: [join(ROOT, path)], bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}#${++importId}`);
}
const platform = await importTs('src/core/platform-env.ts');
const { normalizeLocalFilePath } = await importTs('src/core/file-actions.ts');
const { runConflictDoctor } = await importTs('src/core/conflict-doctor.ts');
const { renderSettingsDiagnosticsSection } = await importTs('src/app-ui/settings-view.ts');
const { DEFAULT_SETTINGS } = await importTs('src/shared/settings.ts');
const { formatManualLaunchCommand } = await importTs('src/cdp-layer/host-relauncher.ts');
const esc = (text) => String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function probe(overrides = {}, files = {}, users = []) {
  return {
    platform: 'linux', arch: 'x64', env: {}, homeDir: '/home/tester', procVersion: 'Linux',
    resolvConf: '', wslConfig: '', nodeVersion: '22.13.0', sqliteAvailable: true,
    existsSync: (path) => Object.hasOwn(files, path),
    readFileSync: (path) => files[path] ?? '', readdirSync: () => users,
    ...overrides
  };
}

const runtimeFixtures = [
  ['macos', { platform: 'darwin', homeDir: '/Users/tester' }, '/Users/tester/Library/Application Support/Antigravity/DevToolsActivePort'],
  ['windows', { platform: 'win32', homeDir: 'C:\\Users\\tester', env: { APPDATA: 'C:\\Users\\tester\\AppData\\Roaming' } }, 'C:\\Users\\tester\\AppData\\Roaming\\Antigravity\\DevToolsActivePort'],
  ['linux-desktop', { env: { DISPLAY: ':0', XDG_CONFIG_HOME: '/config' } }, '/config/Antigravity/DevToolsActivePort'],
  ['wsl2-mirrored', { env: { WSL_DISTRO_NAME: 'Ubuntu' }, wslConfig: '[wsl2]\nNeTwOrKiNgMoDe = Mirrored ; enabled' }, '/home/tester/.config/Antigravity/DevToolsActivePort'],
  ['wsl2-nat', { env: { WSL_DISTRO_NAME: 'Ubuntu', USER: 'tester' }, resolvConf: '# resolver\nnameserver 172.24.0.1' }, '/home/tester/.config/Antigravity/DevToolsActivePort'],
  ['remote-ssh', { env: { SSH_CONNECTION: '203.0.113.21 50800 198.51.100.8 22', USER: 'tester' } }, '/home/tester/.config/Antigravity/DevToolsActivePort']
];

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'prism-m83-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('M8.3 安全门禁：私网白名单、畸形地址、公网阻断与 WebSocket 重写', () => {
  const allowed = ['127.0.0.1', 'localhost', '::1', '[::1]', '10.0.0.1', '172.16.0.1', '172.31.255.254', '192.168.1.1', '169.254.1.1'];
  const denied = ['', ' ', '8.8.8.8', '1.1.1.1', '169.254.169.254', '172.15.0.1', '172.32.0.1', '192.169.0.1', '0.0.0.0', 'example.com',
    '127.0.0.1:9222', 'http://127.0.0.1', 'user@127.0.0.1', '127.1', '127.0.0.2', '2130706433', '0x7f000001',
    '0172.16.0.1', '10.00.0.1', '10.256.0.1', '10.1.2', '10.1.2.3.4', '+10.1.2.3', '10.1.2.3/path', '10.1.2.3\\evil',
    ' 127.0.0.1', 'localhost ', 'localhost.', 'localhost\n', '::ffff:127.0.0.1', '[::1]:9222', 'fe80::1', '127.0.0.1\0'];
  for (const host of allowed) assert.equal(platform.isSafeCdpHost(host), true, host);
  for (const host of denied) assert.equal(platform.isSafeCdpHost(host), false, host);
  const ws = 'ws://127.0.0.1:9222/devtools/page/abc';
  assert.equal(platform.rewriteCdpWebSocketUrl(ws, '172.24.0.1'), 'ws://172.24.0.1:9222/devtools/page/abc');
  assert.equal(platform.rewriteCdpWebSocketUrl(ws, '172.24.0.1', 9222), 'ws://172.24.0.1:9222/devtools/page/abc');
  assert.equal(platform.rewriteCdpWebSocketUrl(ws, '172.24.0.1', 9333), null, '端口不匹配时应拒绝');
  assert.equal(platform.rewriteCdpWebSocketUrl('ws://127.0.0.1:9222/not-devtools/a', '127.0.0.1', 9222), null, '指定端口时必须要求 /devtools/ 路径');
  assert.equal(platform.rewriteCdpWebSocketUrl(`${ws}?x=1&y=%2F`, '[::1]'), 'ws://[::1]:9222/devtools/page/abc?x=1&y=%2F');
  assert.equal(platform.rewriteCdpWebSocketUrl('wss://[::1]:9333/a?b=2', 'localhost'), 'wss://localhost:9333/a?b=2');
  for (const host of denied) assert.equal(platform.rewriteCdpWebSocketUrl(ws, host), null, host);
  for (const value of ['http://127.0.0.1:9222/a', 'ws://8.8.8.8:9222/a', 'ws://169.254.169.254:80/devtools/page/a', 'ws://example.com/a',
    'ws://user:pass@127.0.0.1/a', 'ws://127.1/a', 'ws://2130706433/a', 'ws://127.0.0.1:65536/a',
    'ws://127.0.0.1:0/a', 'ws://127.0.0.1/a#fragment', ' ws://127.0.0.1/a', 'ws://127.0.0.1\\@8.8.8.8/a']) {
    assert.equal(platform.rewriteCdpWebSocketUrl(value, '127.0.0.1'), null, value);
  }
  assert.equal(platform.extractWslHostGatewayIp('# nameserver 10.0.0.1\n; nameserver 10.0.0.2\n nameserver 172.24.0.1 # WSL'), '172.24.0.1');
  for (const host of ['8.8.8.8', '127.0.0.1', 'localhost', '::1', '172.32.0.1']) {
    assert.equal(platform.extractWslHostGatewayIp(`nameserver ${host}\nnameserver 10.0.0.1`), null);
  }
});

test('M8.3 六平台矩阵：运行形态、候选优先级、WSL 发现与诊断隐私', async (t) => {
  for (const [kind, overrides, portFile] of runtimeFixtures) {
    await t.test(kind, () => {
      const fixture = probe(overrides, { [portFile]: '9222\n/devtools/browser/id\n' });
      const runtime = platform.detectPlatformRuntime(fixture);
      assert.equal(runtime.runtimeKind, kind);
      assert.equal(runtime.isWsl2, kind.startsWith('wsl2-'));
      assert.equal(runtime.isRemoteSsh, kind === 'remote-ssh');
      assert.equal(platform.resolveDevToolsPortFileCandidates(fixture)[0], portFile);
      assert.deepEqual(platform.discoverDevToolsPort(fixture), { port: 9222, portFile, candidates: platform.resolveDevToolsPortFileCandidates(fixture) });
      const hosts = platform.resolveCdpHostCandidates(fixture);
      assert.deepEqual(hosts, kind === 'wsl2-nat' ? ['127.0.0.1', '172.24.0.1'] : ['127.0.0.1']);
      const diagnostics = platform.diagnosePlatformRuntime(fixture);
      assert.equal(diagnostics.runtimeKind, kind);
      assert.deepEqual(diagnostics.checks.map((check) => check.id), ['runtime', 'node-sqlite', 'data-dir', 'cdp-bridge']);
      assert.equal(diagnostics.cdpProbe.supportedAutoRelaunch, ['macos', 'windows'].includes(kind));
      assert.doesNotMatch(JSON.stringify(diagnostics), /203\.0\.113\.21|198\.51\.100\.8|tester|SSH_CONNECTION/);
    });
  }
  const base = probe({ env: { WSL_DISTRO_NAME: 'Ubuntu', AGY_WIN_USER: 'Alice', AGY_CDP_HOST: '10.0.0.8', AGY_BROWSER_ACTIVE_PORT_FILE: '/custom/port' }, resolvConf: 'nameserver 172.24.0.1' },
    { '/mnt/c/Users': '', '/custom/port': '9222junk\n', '/mnt/c/Users/Bob/AppData/Roaming/Antigravity/DevToolsActivePort': '9333\n/id' },
    ['Public', 'Default', 'Default User', 'All Users', 'Alice', 'Bob', '../escape', { name: 'file.txt', isDirectory: () => false }]);
  const files = platform.resolveDevToolsPortFileCandidates(base);
  assert.deepEqual(files, ['/custom/port', '/home/tester/.config/Antigravity/DevToolsActivePort',
    '/mnt/c/Users/Alice/AppData/Roaming/Antigravity/DevToolsActivePort', '/mnt/c/Users/Bob/AppData/Roaming/Antigravity/DevToolsActivePort']);
  assert.equal(platform.discoverDevToolsPort(base).port, 9333);
  assert.deepEqual(platform.resolveCdpHostCandidates(base), ['10.0.0.8', '127.0.0.1', '172.24.0.1']);
  assert.deepEqual(platform.resolveCdpHostCandidates({ ...base, env: { ...base.env, AGY_CDP_HOST: '8.8.8.8' } }), ['127.0.0.1', '172.24.0.1']);
  assert.deepEqual(platform.resolveCdpHostCandidates({ ...base, env: { ...base.env, AGY_CDP_HOST: '127.0.0.1' }, resolvConf: 'nameserver 127.0.0.1' }), ['127.0.0.1']);
  assert.equal(platform.discoverDevToolsPort({ ...base, env: { ...base.env, AGY_CDP_PORT: '65535' } }).portFile, 'env:AGY_CDP_PORT');
  for (const value of ['0', '65536', '-1', '1.5', '9222junk', '1e3', 'NaN', '']) {
    assert.equal(platform.discoverDevToolsPort({ ...base, env: { ...base.env, AGY_CDP_PORT: value } }).port, 9333, value);
    assert.equal(platform.discoverDevToolsPort(probe({}, { '/home/tester/.config/Antigravity/DevToolsActivePort': value })).port, null, value);
  }
  assert.equal(platform.discoverDevToolsPort(probe({ env: { AGY_CDP_PORT: '1' } })).port, 1);
  assert.equal(platform.discoverDevToolsPort(probe({ env: { AGY_BROWSER_ACTIVE_PORT_FILE: '/bad\0' } })).port, null);
  const capped = platform.resolveDevToolsPortFileCandidates(probe({ env: { WSL_INTEROP: '/run/WSL/1' } }, { '/mnt/c/Users': '' }, Array.from({ length: 30 }, (_, i) => `user${i}`)));
  assert.equal(capped.length, 17);
  assert.equal(platform.detectPlatformRuntime(probe({ procVersion: 'Microsoft WSL2' })).runtimeKind, 'wsl2-nat');
  assert.equal(platform.detectPlatformRuntime(probe({ env: { WSL_DISTRO_NAME: 'Ubuntu' }, wslConfig: '# networkingMode=mirrored\n; networkingMode=mirrored' })).runtimeKind, 'wsl2-nat');
  assert.equal(platform.detectPlatformRuntime(probe({ env: { WSL_DISTRO_NAME: 'Ubuntu', AGY_WSL_NETWORK_MODE: 'nat' }, wslConfig: 'networkingMode=mirrored' })).runtimeKind, 'wsl2-nat');
  assert.equal(platform.detectPlatformRuntime(probe({ env: { WSL_INTEROP: '1', AGY_WSL_NETWORK_MODE: 'mirrored' } })).runtimeKind, 'wsl2-mirrored');
  for (const configPath of ['/home/tester/.wslconfig', '/mnt/c/Users/Alice/.wslconfig']) {
    assert.equal(platform.detectPlatformRuntime(probe({ env: { WSL_DISTRO_NAME: 'Ubuntu', AGY_WIN_USER: 'Alice' }, wslConfig: undefined }, { [configPath]: 'networkingMode=mirrored' })).runtimeKind, 'wsl2-mirrored');
  }
  for (const ssh of [{ SSH_CLIENT: '203.0.113.1 1000 22' }, { SSH_TTY: '/dev/pts/2' }, { ANTIGRAVITY_REMOTE_SSH: '1', DISPLAY: ':0' }]) {
    assert.equal(platform.detectPlatformRuntime(probe({ env: ssh })).runtimeKind, 'remote-ssh');
  }
  for (const desktop of [{ DISPLAY: ':0' }, { WAYLAND_DISPLAY: 'wayland-0' }]) {
    assert.equal(platform.detectPlatformRuntime(probe({ env: { SSH_CONNECTION: '203.0.113.1 1 10.0.0.1 22', ...desktop } })).runtimeKind, 'linux-desktop');
  }
  assert.equal(platform.diagnosePlatformRuntime(probe({ sqliteAvailable: false })).checks[1].status, 'warn');
  assert.equal(platform.diagnosePlatformRuntime(probe({ platform: 'darwin', env: { AGY_PRISM_NO_AUTO_RELAUNCH: '1' } })).cdpProbe.supportedAutoRelaunch, false);
  for (const appDataDir of ['C:/Users/Alice/.gemini/antigravity', 'C:\\Users/Alice/.gemini/antigravity', 'D:\\Users\\Alice/.gemini/antigravity']) {
    const pe = platform.diagnosePlatformRuntime(probe({ platform: 'win32', homeDir: 'C:\\Users\\Alice', appDataDir }));
    assert.doesNotMatch(JSON.stringify(pe), /Alice/);
    assert.ok(pe.appDataDir.endsWith('/.gemini/antigravity'));
  }
});

test('M8.3 路径矩阵：WSL、UNC、SSH URI、锚点与既有 file URI 兼容', async () => {
  const wsl = probe({ env: { WSL_DISTRO_NAME: 'Ubuntu' } });
  const win = probe({ platform: 'win32' });
  const mac = probe({ platform: 'darwin' });
  const ssh = probe({ env: { ANTIGRAVITY_REMOTE_SSH: '1' } });
  const cases = [
    [wsl, 'C:\\Users\\Alice\\repo\\a.ts', '/mnt/c/Users/Alice/repo/a.ts'],
    [wsl, 'D:/work/app.ts', '/mnt/d/work/app.ts'],
    [wsl, '\\\\wsl.localhost\\Ubuntu\\home\\alice\\a.ts', '/home/alice/a.ts'],
    [wsl, '\\\\wsl$\\Ubuntu\\home\\alice\\a.ts', '/home/alice/a.ts'],
    [wsl, 'vscode-remote://wsl+Ubuntu/home/alice/a.ts#L12', '/home/alice/a.ts', 12],
    [win, '/mnt/d/work/app.ts', 'D:\\work\\app.ts'],
    [win, 'vscode-remote://wsl+Ubuntu/home/alice/a.ts', '\\\\wsl.localhost\\Ubuntu\\home\\alice\\a.ts'],
    [ssh, 'vscode-remote://ssh-remote+prod-box/srv/app/main.ts#L88C4', '/srv/app/main.ts', 88, 4],
    [mac, 'vscode-remote://ssh-remote+user%40prod/srv/my%20app/main.ts#L88:4', '/srv/my app/main.ts', 88, 4],
    [mac, 'file:///Users/demo/project/src/app.ts#L120-L145', '/Users/demo/project/src/app.ts', 120],
    [mac, 'file:///C:/Users/Alice/work/main.ts#L42', 'C:\\Users\\Alice\\work\\main.ts', 42],
    [win, 'file:///C:/Users/Alice/work/main.ts#L42', 'C:\\Users\\Alice\\work\\main.ts', 42],
    [wsl, 'file:///C:/Users/Alice/work/main.ts#L42', '/mnt/c/Users/Alice/work/main.ts', 42],
    [win, '\\\\wsl$\\Ubuntu\\home\\alice', '\\\\wsl$\\Ubuntu\\home\\alice'],
    [mac, '/srv/app/./src/../main.ts#123', '/srv/app/main.ts', 123]
  ];
  for (const [fixture, input, path, line, col] of cases) assert.deepEqual(normalizeLocalFilePath(input, fixture), { path, line, col }, input);
  assert.equal(platform.mapCrossPlatformPath('C:\\..\\..\\etc', wsl), '/mnt/c/etc');
  assert.equal(platform.mapCrossPlatformPath('/mnt/c/../../etc', win), 'C:\\etc');
  assert.equal(platform.mapCrossPlatformPath('vscode-remote://wsl+Ubuntu/home/a', probe({ procVersion: 'Microsoft' })), '/home/a');
  for (const input of ['vscode-remote://wsl+Debian/home/a', '\\\\wsl.localhost\\Debian\\home\\a', 'bad\0path', 'vscode-remote://wsl+Ubuntu/home/%00a', 'vscode-remote://wsl+../home/a', 'vscode-remote://wsl+..%20/home/a', 'vscode-remote://wsl+Ubuntu/home/%ZZ']) {
    assert.equal(platform.mapCrossPlatformPath(input, wsl), input);
  }
  assert.equal(platform.mapCrossPlatformPath('C:\\Users\\Alice\\a.ts', mac), 'C:\\Users\\Alice\\a.ts');
  const noIo = { ...wsl, existsSync: () => assert.fail('不应探测文件'), readFileSync: () => assert.fail('不应读取文件'), readdirSync: () => assert.fail('不应遍历目录') };
  assert.equal(platform.mapCrossPlatformPath('C:\\repo\\a', noIo), '/mnt/c/repo/a');
  assert.equal(formatManualLaunchCommand('darwin'), 'open -n -a "Antigravity" --args --remote-debugging-port=0');
  assert.equal(formatManualLaunchCommand('win32', 'C:\\Apps\\Antigravity.exe'), '& "C:\\Apps\\Antigravity.exe" --remote-debugging-port=0');
  assert.equal(formatManualLaunchCommand('linux', undefined, { WSL_DISTRO_NAME: 'Ubuntu' }), '"antigravity" --remote-debugging-port=0');
  const source = readFileSync(join(ROOT, 'src/cdp-layer/host-relauncher.ts'), 'utf8');
  const commandFunction = source.slice(source.indexOf('export function formatManualLaunchCommand('), source.indexOf('function normalizeWinPath('));
  for (const env of [{ WSL_DISTRO_NAME: 'Ubuntu' }, { ANTIGRAVITY_REMOTE_SSH: '1' }, {}]) {
    // 只替换宿主平台输入，不改全局 process；实际函数走省略平台的默认分支。
    const compiled = await build({ stdin: { contents: `
      import * as engine from './src/core/platform-env.ts';
      import { pickLocaleText } from './src/i18n/locale-utils.ts';
      const process = { platform: 'linux', env: ${JSON.stringify(env)} };
      const detectPlatformRuntime = ({ env }) => engine.detectPlatformRuntime({ platform: 'linux', env, procVersion: 'Linux', wslConfig: '' });
      const resolveDefaultWindowsAntigravityExe = () => 'unused';
      ${commandFunction}
    `, loader: 'ts', resolveDir: ROOT }, bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22' });
    const mod = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
    assert.match(mod.formatManualLaunchCommand(), env.WSL_DISTRO_NAME ? /Windows.*--remote-debugging-port=0/ : env.ANTIGRAVITY_REMOTE_SSH ? /SSH.*AGY_CDP_HOST/ : /^"antigravity" --remote-debugging-port=0$/);
    assert.equal(mod.formatManualLaunchCommand('linux'), '"antigravity" --remote-debugging-port=0');
  }
});

test('M8.3 冲突诊断与 ADG 卡片：数据目录、三形态渲染、状态和严格转义', (t) => {
  const dir = tempDir(t);
  const appDataDir = join(dir, 'app');
  const cliDir = join(dir, 'cli');
  for (const path of [appDataDir, join(appDataDir, 'brain'), join(appDataDir, 'daemon'), cliDir]) mkdirSync(path, { recursive: true });
  const report = runConflictDoctor(ROOT, { pluginsDir: join(dir, 'plugins'), globalSkillsDir: join(dir, 'skills'), appDataDir, cliDir });
  assert.deepEqual(report.platformEnv.dataDirChecks, { appDataExists: true, brainExists: true, daemonExists: true, cliDirExists: true });
  assert.equal(report.installedPluginsCount, 0);
  assert.ok(report.skillFootprint);
  assert.ok(Array.isArray(report.platformEnv.cdpProbe.hostCandidates));
  const render = (pe) => renderSettingsDiagnosticsSection({
    data: { settings: DEFAULT_SETTINGS, pluginVersion: '0.3.0', complianceChecks: [], hookAudits: [], conflictDoctor: { ...report, platformEnv: pe } },
    sectionFilter: 'diagnostics', titlePromptDraft: null, esc, fmtTime: String, uiText: (key) => key
  });
  for (const kind of ['macos', 'wsl2-nat', 'remote-ssh']) {
    const pe = platform.diagnosePlatformRuntime(probe(runtimeFixtures.find(([name]) => name === kind)[1]));
    const html = render(pe);
    assert.match(html, /跨平台运行环境诊断/);
    assert.match(html, /ps-diag-kpis/);
    assert.match(html, /ps-check-list/);
    assert.ok(html.includes(esc(pe.runtimeLabel)));
    assert.match(html, /安全与合规自检[\s\S]*桌面增强连接[\s\S]*跨平台运行环境诊断[\s\S]*插件冲突检测 &amp; Skills 基线占用[\s\S]*自动化执行日志/);
    if (kind === 'remote-ssh') assert.match(html, /本地宿主侧/);
    assert.doesNotMatch(html, /203\.0\.113\.21|198\.51\.100\.8|tester/);
  }
  assert.doesNotMatch(render(undefined), /跨平台运行环境诊断/);
  const attack = '<img src=x onerror="alert(1)"> & \'attack\'';
  const hostile = platform.diagnosePlatformRuntime(probe({ env: { WSL_DISTRO_NAME: 'Ubuntu' } }));
  Object.assign(hostile, { runtimeLabel: attack, platform: attack, arch: attack, nodeVersion: attack, wslDistro: attack });
  hostile.checks = [{ id: 'runtime', label: attack, detail: attack, status: 'ok' }];
  hostile.cdpProbe.guidance = attack;
  hostile.cdpProbe.detectedPort = attack;
  const html = render(hostile);
  assert.doesNotMatch(html, /<img|<script/);
  assert.ok(html.includes(esc(attack)));
  const platformCard = (markup) => markup.slice(markup.indexOf('跨平台运行环境诊断'), markup.indexOf('插件冲突检测 &amp; Skills 基线占用'));
  assert.match(platformCard(html), /ps-badge is-ok/);
  hostile.checks[0].status = 'warn';
  assert.match(platformCard(render(hostile)), /ps-badge is-warning/);
  hostile.checks[0].status = 'info';
  assert.match(platformCard(render(hostile)), /ps-badge is-muted/);
});

test('M8.3 Doctor 纯 ESM：六平台一致性、CLI 顺序、原有字段与离线数据健康度', async (t) => {
  const dir = tempDir(t);
  mkdirSync(join(dir, 'dist'));
  for (const file of ['mcp-server.mjs', 'app.html']) writeFileSync(join(dir, 'dist', file), 'fixture');
  const oldFields = ['nodeVersion', 'sqliteOk', 'agyCliOk', 'distOk', 'installKind', 'lsConnected', 'pluginDiscovered', 'pluginDisabled', 'prismReady', 'fastReady', 'hasGlobalEntrypoint', 'potentialConflicts'];
  for (const [kind, overrides, portFile] of runtimeFixtures) {
    const paths = kind === 'windows' ? win32 : posix;
    const appDataDir = kind === 'windows' ? 'C:\\session-data' : '/app';
    const cliDir = kind === 'windows' ? 'C:\\cli-data' : '/cli';
    const fixture = probe({ ...overrides, appDataDir, cliDir }, {
      [portFile]: '9333\n/browser/id', [appDataDir]: '', [paths.join(appDataDir, 'brain')]: '', [paths.join(appDataDir, 'daemon')]: '', [cliDir]: ''
    });
    const calls = [];
    const report = await runDoctor({ ...fixture, quiet: true, rootDir: dir, pluginsDir: join(dir, 'plugins'), lsEndpoints: [], execFileSync: (bin, args) => {
      calls.push([bin, args]);
      if (kind === 'windows') {
        if (bin === 'agy.exe') return '1.0.0';
        throw new Error('fixture absent');
      }
      if (bin !== 'agy') throw new Error('fixture absent');
      return '1.0.0';
    } });
    assert.deepEqual(Object.keys(report).filter((key) => key !== 'platformEnv'), oldFields);
    assert.equal(report.nodeVersion, process.version);
    assert.equal(report.agyCliOk, true);
    assert.equal(report.distOk, true);
    assert.equal(report.installKind, 'missing');
    assert.equal(report.lsConnected, false);
    assert.deepEqual(report.platformEnv, platform.diagnosePlatformRuntime(fixture), kind);
    assert.deepEqual(report.platformEnv.dataDirChecks, { appDataExists: true, brainExists: true, daemonExists: true, cliDirExists: true });
    assert.deepEqual(calls.map(([bin]) => bin), kind === 'macos' ? ['/opt/homebrew/bin/agy', '/usr/local/bin/agy', 'agy'] : kind === 'windows' ? ['where.exe', 'agy.exe'] : ['/usr/local/bin/agy', 'agy']);
    if (kind === 'windows') assert.deepEqual(calls[0][1], ['$PATH:agy']);
    assert.doesNotMatch(JSON.stringify(report), /203\.0\.113\.21|198\.51\.100\.8|tester/);
  }
  const output = [];
  t.mock.method(console, 'log', (text) => output.push(text));
  const unavailable = probe({ env: { SSH_CONNECTION: '203.0.113.21 50800 198.51.100.8 22', USER: 'tester' }, sqliteAvailable: false });
  const report = await runDoctor({ ...unavailable, rootDir: dir, pluginsDir: join(dir, 'plugins'), lsEndpoints: [], execFileSync: () => { throw new Error('absent'); } });
  assert.equal(report.sqliteOk, false);
  assert.equal(report.agyCliOk, false);
  assert.equal(report.platformEnv.checks.find((check) => check.id === 'data-dir').status, 'warn');
  assert.match(output.join('\n'), /跨平台运行环境诊断[\s\S]*Remote SSH/);
  assert.doesNotMatch(output.join('\n'), /203\.0\.113\.21|198\.51\.100\.8|tester/);
  const mixedPaths = probe({ platform: 'win32', homeDir: 'C:\\Users\\Alice', appDataDir: 'C:\\Users/Alice/.gemini/antigravity' });
  const mixedReport = await runDoctor({ ...mixedPaths, quiet: true, rootDir: dir, pluginsDir: join(dir, 'plugins'), lsEndpoints: [], execFileSync: () => 'fixture' });
  assert.deepEqual(mixedReport.platformEnv, platform.diagnosePlatformRuntime(mixedPaths));
  assert.doesNotMatch(JSON.stringify(mixedReport), /Alice/);
  const wslWindowsFile = '/mnt/c/Users/Alice/AppData/Roaming/Antigravity/DevToolsActivePort';
  const windowsMount = probe({ env: { AGY_WIN_USER: 'Alice', AGY_CDP_HOST: '10.0.0.8' }, procVersion: 'Microsoft WSL2', wslConfig: undefined, resolvConf: 'nameserver 172.24.0.1' },
    { '/mnt/c/Users': '', '/mnt/c/Users/Alice/.wslconfig': 'networkingMode=mirrored', [wslWindowsFile]: '9444\n/browser' }, ['Public', 'Default', 'Alice']);
  for (const env of [windowsMount.env, { ...windowsMount.env, AGY_WSL_NETWORK_MODE: 'nat', AGY_CDP_PORT: '9333' }]) {
    const fixture = { ...windowsMount, env };
    const mountedReport = await runDoctor({ ...fixture, quiet: true, rootDir: dir, pluginsDir: join(dir, 'plugins'), lsEndpoints: [], execFileSync: () => 'fixture' });
    assert.deepEqual(mountedReport.platformEnv, platform.diagnosePlatformRuntime(fixture));
    assert.equal(mountedReport.platformEnv.cdpProbe.detectedPort, env.AGY_CDP_PORT ? 9333 : 9444);
    assert.doesNotMatch(JSON.stringify(mountedReport), /Alice|Public|Default/);
  }
  const source = readFileSync(join(ROOT, 'scripts/doctor.mjs'), 'utf8');
  assert.doesNotMatch(source, /(?:from\s*|import\s*\()["'][^"']*\.ts["']/);
});

test('M8.3 Sidecar 接线：安全逐主机探测、禁止重定向、远端禁自动重启', async (t) => {
  const source = readFileSync(join(ROOT, 'src/cdp-layer/sidecar.ts'), 'utf8');
  for (const name of ['discoverDevToolsPort', 'resolveCdpHostCandidates', 'rewriteCdpWebSocketUrl', 'detectPlatformRuntime']) assert.ok(source.includes(name));
  assert.match(source, /AbortSignal\.timeout\(2500\)/);
  const slice = (start, end) => source.slice(source.indexOf(start), source.indexOf(end));
  // 直接编译生产函数，隔离顶层守护进程、定时器和桌面副作用；fetch 全部替换为离线应答。
  const result = await build({ stdin: { contents: `
    import * as engine from './src/core/platform-env.ts';
    import { pickLocaleText, resolvePluginUiLocale } from './src/i18n/locale-utils.ts';
    let current = {};
    export function setProbe(value) { current = { procVersion: 'Linux', wslConfig: '', resolvConf: '', homeDir: '/home/tester', env: {}, existsSync: () => false, readFileSync: () => '', ...value }; }
    const discoverDevToolsPort = () => engine.discoverDevToolsPort(current);
    const resolveCdpHostCandidates = () => engine.resolveCdpHostCandidates(current);
    const detectPlatformRuntime = (opts) => engine.detectPlatformRuntime({ ...current, ...(opts || {}) });
    const formatCdpGuidance = engine.formatCdpGuidance;
    const rewriteCdpWebSocketUrl = engine.rewriteCdpWebSocketUrl;
    const activeSessions = new Map();
    export const events = [];
    function writeStatus(...args) { events.push(['status', ...args]); }
    async function triggerHostRelaunchForCdp() { events.push(['relaunch']); return { outcome: 'triggered', message: 'fixture' }; }
    function scheduleQuickRetry() {}
    const dataDir = '/fixture';
    ${slice('function readDebugPort()', 'function attachTarget(')}
    ${slice('async function handleMissingCdpTargets(', 'async function pollLoop()')}
    export { readDebugPort, listHubTargets, handleMissingCdpTargets };
  `, resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22' });
  const sidecar = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
  sidecar.setProbe({ platform: 'linux', env: { WSL_DISTRO_NAME: 'Ubuntu', AGY_CDP_HOST: '10.0.0.8', AGY_CDP_PORT: '9222' }, resolvConf: 'nameserver 172.24.0.1' });
  assert.equal(sidecar.readDebugPort(), 9222);
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    calls.push(url);
    assert.equal(opts.redirect, 'error');
    assert.ok(opts.signal instanceof AbortSignal);
    assert.equal(platform.isSafeCdpHost(new URL(url).hostname), true);
    if (url.includes('10.0.0.8')) throw new Error('offline timeout');
    const host = url.includes('172.24.0.1') ? '127.0.0.1' : '8.8.8.8';
    return { ok: true, json: async () => [null, { type: 'page', id: 'bad', url: 'devtools://inspector', webSocketDebuggerUrl: 'ws://127.0.0.1/a' },
      { type: 'page', id: 'good', url: 'file:///C:/Program%20Files/Antigravity/resources/app/index.html', webSocketDebuggerUrl: `ws://${host}:9222/devtools/page/good` }] };
  });
  const targets = await sidecar.listHubTargets(9222);
  assert.equal(targets.length, 1);
  assert.equal(targets[0].webSocketDebuggerUrl, 'ws://172.24.0.1:9222/devtools/page/good');
  assert.deepEqual(calls, ['http://10.0.0.8:9222/json/list', 'http://127.0.0.1:9222/json/list', 'http://172.24.0.1:9222/json/list']);
  const count = calls.length;
  assert.deepEqual(await sidecar.listHubTargets(0), []);
  assert.equal(calls.length, count);
  sidecar.setProbe({ platform: 'linux', env: { AGY_CDP_HOST: '8.8.8.8' } });
  assert.deepEqual(await sidecar.listHubTargets(9222), []);
  assert.equal(calls.at(-1), 'http://127.0.0.1:9222/json/list');
  sidecar.setProbe({ platform: 'linux', env: { AGY_CDP_HOST: '::1' } });
  await sidecar.listHubTargets(9222);
  assert.ok(calls.includes('http://[::1]:9222/json/list'));
  for (const env of [{ SSH_CONNECTION: '203.0.113.21 1000 198.51.100.8 22' }, { WSL_DISTRO_NAME: 'Ubuntu' }, { WSL_DISTRO_NAME: 'Ubuntu', AGY_WSL_NETWORK_MODE: 'mirrored' }]) {
    sidecar.setProbe({ platform: 'linux', env });
    await sidecar.handleMissingCdpTargets({ layer2Cdp: { autoRelaunchCdp: true } }, null);
    assert.equal(sidecar.events.at(-1)[1], 'waiting_cdp_port');
    assert.match(sidecar.events.at(-1)[2], env.SSH_CONNECTION ? /Remote SSH.*Layer 1.*SSH 端口转发/ : /Windows.*--remote-debugging-port=0/);
  }
  assert.equal(sidecar.events.some(([event]) => event === 'relaunch'), false);
  assert.doesNotMatch(JSON.stringify(sidecar.events), /203\.0\.113\.21|198\.51\.100\.8/);
});

test('M8.3 Review 防回归：WSL2 Mirrored 不把虚拟 DNS 代理当宿主网关、脱敏日志不吞后文', async (t) => {
  // 1. WSL2 Mirrored 模式下即使 /etc/resolv.conf 含 10.255.255.254（微软虚拟 DNS 代理），也不应加入 CDP 探测列表。
  const mirroredWithDnsProxy = probe({
    env: { WSL_DISTRO_NAME: 'Ubuntu' },
    wslConfig: '[wsl2]\nnetworkingMode=mirrored',
    resolvConf: 'nameserver 10.255.255.254'
  });
  assert.deepEqual(platform.resolveCdpHostCandidates(mirroredWithDnsProxy), ['127.0.0.1']);
  const dir = tempDir(t);
  const docReport = await runDoctor({ ...mirroredWithDnsProxy, quiet: true, rootDir: dir, pluginsDir: join(dir, 'plugins'), lsEndpoints: [], execFileSync: () => 'fixture' });
  assert.deepEqual(docReport.platformEnv.cdpProbe.hostCandidates, ['127.0.0.1']);

  // 2. 无尾斜杠路径后紧跟空格/括号说明文字与含空格用户名路径时，用户名脱敏均须精准且不误吞后续内容。
  const logs = [];
  t.mock.method(console, 'log', (text) => logs.push(text));
  await runDoctor({
    platform: 'darwin',
    homeDir: '/Users/other',
    appDataDir: '/Users/alice',
    rootDir: dir,
    pluginsDir: join(dir, 'plugins'),
    lsEndpoints: [],
    execFileSync: () => '1.0.0'
  });
  const joinedLogs = logs.join('\n');
  assert.doesNotMatch(joinedLogs, /\/Users\/alice\b/i, 'Doctor 输出日志必须脱敏用户路径');
  assert.match(joinedLogs, /Data directory:\s*\/Users\/<user>/);

  const pe = platform.diagnosePlatformRuntime(probe({ platform: 'darwin', homeDir: '/Users/other', appDataDir: '/Users/alice (custom)' }));
  assert.equal(pe.appDataDir, '/Users/<user> (custom)');
  const spacedMac = platform.diagnosePlatformRuntime(probe({ platform: 'darwin', homeDir: '/Users/other', appDataDir: '/Users/John Doe/.gemini/antigravity' }));
  assert.equal(spacedMac.appDataDir, '/Users/<user>/.gemini/antigravity');
  const spacedWin = platform.diagnosePlatformRuntime(probe({ platform: 'win32', homeDir: 'C:\\Users\\other', appDataDir: 'C:\\Users\\John Doe\\.gemini\\antigravity' }));
  assert.doesNotMatch(spacedWin.appDataDir, /John Doe/);
  assert.match(spacedWin.appDataDir, /[\\/]\.gemini[\\/]antigravity$/);
});
