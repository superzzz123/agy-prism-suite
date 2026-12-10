import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function importTs(relPath) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-hardening-'));
  const outFile = join(dir, 'mod.mjs');
  await build({
    entryPoints: [join(rootDir, relPath)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: outFile
  });
  const mod = await import(pathToFileURL(outFile).href);
  return { mod, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

test('QuotaService v2.39 加固：周窗 >12h 回退、7 天匀速节奏刻度、Ultra 5x/20x 与 BYOK 识别', async () => {
  const { mod, cleanup } = await importTs('src/core/quota-service.ts');
  try {
    const now = Date.UTC(2026, 11, 10, 12, 0, 0);
    const resetIn3h = now + 3 * 3_600_000;
    const resetIn3d5 = now + 3.5 * 24 * 3_600_000;

    assert.equal(mod.resolveQuotaWindowKind('unknown', resetIn3h, now), '5h');
    assert.equal(mod.resolveQuotaWindowKind('', resetIn3d5, now), 'weekly');
    assert.equal(mod.resolveQuotaWindowKind('7d', resetIn3h, now), 'weekly');

    const pace = mod.computeWeeklyPaceBenchmark('weekly', 62, resetIn3d5, now);
    assert.equal(pace.weeklyPaceExpectedPercent, 50);
    assert.equal(pace.weeklyPaceDeltaPercent, 12);

    const nonWeekly = mod.computeWeeklyPaceBenchmark('5h', 80, resetIn3h, now);
    assert.equal(nonWeekly.weeklyPaceExpectedPercent, null);

    assert.equal(mod.detectUltraTierMultiplier('Google AI Ultra 20x', '', ''), '20x');
    assert.equal(mod.detectUltraTierMultiplier('', 'AI Ultra 5x Plan', ''), '5x');
    assert.equal(mod.detectUltraTierMultiplier('Google AI Pro', 'Pro', ''), null);

    assert.equal(mod.detectByokActive({ byokEnabled: true }), true);
    assert.equal(mod.detectByokActive({ apiKeyMode: 'personal_key' }), true);
    assert.equal(mod.detectByokActive({ name: 'Alice' }), false);
  } finally {
    cleanup();
  }
});

test('ls-client daemon/*.json 安全发现：优先 hub_*.json、拒绝软链、校验端口与存活 PID', async () => {
  const { mod, cleanup } = await importTs('src/core/ls-client.ts');
  const tmpApp = mkdtempSync(join(tmpdir(), 'agy-ls-daemon-'));
  const prevAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const prevCsrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  delete process.env.ANTIGRAVITY_LS_ADDRESS;
  delete process.env.ANTIGRAVITY_CSRF_TOKEN;
  try {
    const daemonDir = join(tmpApp, 'daemon');
    mkdirSync(daemonDir, { recursive: true });

    // 正常非 hub 命名的 daemon json（兼容新版本）
    writeFileSync(join(daemonDir, 'server_alt.json'), JSON.stringify({
      pid: process.pid,
      httpPort: 54012,
      csrfToken: 'tok-alt',
      lsVersion: '2.39.0'
    }));
    // 正常 hub json（应优先于普通 json）
    writeFileSync(join(daemonDir, 'hub_100.json'), JSON.stringify({
      pid: process.pid,
      httpPort: 54011,
      csrfToken: 'tok-hub',
      lsVersion: '2.39.0'
    }));
    // 非法端口应忽略
    writeFileSync(join(daemonDir, 'bad_port.json'), JSON.stringify({
      pid: process.pid,
      httpPort: 99999,
      csrfToken: 'tok-bad'
    }));
    // 软链文件应被拒绝
    const externalFile = join(tmpApp, 'evil.json');
    writeFileSync(externalFile, JSON.stringify({ pid: process.pid, httpPort: 54099, csrfToken: 'tok-evil' }));
    symlinkSync(externalFile, join(daemonDir, 'hub_999.json'));

    const endpoints = mod.discoverLsEndpoints(tmpApp);
    assert.equal(endpoints.length, 2);
    assert.equal(endpoints[0].endpointHost, '127.0.0.1:54011', 'hub_*.json 应排在第一位');
    assert.equal(endpoints[1].endpointHost, '127.0.0.1:54012', '应泛化兼容 daemon/*.json');
    assert.ok(endpoints.every((e) => e.endpointHost !== '127.0.0.1:54099'), '绝不能信任软链 daemon 文件');
  } finally {
    if (prevAddr !== undefined) process.env.ANTIGRAVITY_LS_ADDRESS = prevAddr;
    if (prevCsrf !== undefined) process.env.ANTIGRAVITY_CSRF_TOKEN = prevCsrf;
    rmSync(tmpApp, { recursive: true, force: true });
    cleanup();
  }
});

test('Stop Hook 跳过 Commit Message 临时会话（trajectoryType === 23）且支持导入无副作用与自定义数据目录', async () => {
  const { mod, cleanup } = await importTs('src/hooks/auto-title.ts');
  const prevAppDir = process.env.ANTIGRAVITY_APP_DATA_DIR;
  try {
    assert.equal(mod.isEphemeralCommitMessageSession({ trajectoryType: 23 }), true);
    assert.equal(mod.isEphemeralCommitMessageSession({ trajectoryType: ' 23 ' }), true);
    assert.equal(mod.isEphemeralCommitMessageSession({ trajectoryType: 'COMMIT_MESSAGE' }), true);
    assert.equal(mod.isEphemeralCommitMessageSession({ trajectoryType: 1 }), false);
    assert.equal(mod.isEphemeralCommitMessageSession({}), false);

    process.env.ANTIGRAVITY_APP_DATA_DIR = '/custom/antigravity-data';
    assert.equal(mod.isDesktopPath({ transcriptPath: '/custom/antigravity-data/brain/abc/transcript.jsonl' }), true);
    assert.equal(mod.isDesktopPath({ transcriptPath: '/Users/dev/.gemini/ANTIGRAVITY-CLI/brain/abc/t.jsonl' }), false);
    assert.equal(mod.isDesktopPath({ transcriptPath: '/Users/dev/.gemini/antigravity/work/antigravity-cli/a.json' }), true);
  } finally {
    if (prevAppDir === undefined) delete process.env.ANTIGRAVITY_APP_DATA_DIR;
    else process.env.ANTIGRAVITY_APP_DATA_DIR = prevAppDir;
    cleanup();
  }
});

test('self-update.ts：GitHub API 403/429 限流回退 releases.atom（含 SHA256SUMS.txt 校验地址）与 PAX UTF-8/单零块 TAR 安全拦截', async () => {
  const { mod, cleanup } = await importTs('src/core/self-update.ts');
  const tmpPluginDir = mkdtempSync(join(tmpdir(), 'agy-selfupd-atom-'));
  try {
    writeFileSync(join(tmpPluginDir, 'plugin.json'), JSON.stringify({ name: 'agy-prism-suite', version: '0.4.1' }));
    writeFileSync(join(tmpPluginDir, 'package.json'), JSON.stringify({ name: 'agy-prism-suite', version: '0.4.1' }));

    const repoInfo = mod.parseGitHubRepoUrl('https://github.com/superzzz123/agy-prism-suite');
    const atomXml = `<?xml version="1.0" encoding="UTF-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <id>tag:github.com,2008:Repository/123/v0.5.0</id>
          <updated>2026-12-10T01:00:00Z</updated>
          <link rel="alternate" type="text/html" href="https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.5.0"/>
          <title>v0.5.0 Smoked Obsidian &amp; v2.39 Compat</title>
          <content type="html">&lt;ul&gt;&lt;li&gt;新增 OKLCH 光学色阶&lt;/li&gt;&lt;li&gt;兼容 Antigravity v2.39&lt;/li&gt;&lt;/ul&gt;</content>
        </entry>
        <entry>
          <id>tag:github.com,2008:Repository/123/v0.6.0-beta.1</id>
          <updated>2026-12-10T02:00:00Z</updated>
          <link rel="alternate" type="text/html" href="https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.6.0-beta.1"/>
          <title>v0.6.0-beta.1</title>
          <content type="html">Beta prerelease</content>
        </entry>
        <entry>
          <id>tag:github.com,2008:Repository/123/v0.7.0-canary.2</id>
          <updated>2026-12-10T03:00:00Z</updated>
          <link rel="alternate" type="text/html" href="https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.7.0-canary.2"/>
          <title>v0.7.0-canary.2</title>
          <content type="html">Canary prerelease</content>
        </entry>
      </feed>`;

    const entries = mod.parseGitHubReleasesAtom(atomXml, repoInfo);
    assert.equal(entries.length, 1, '应过滤 beta 与 canary 等全部预发布版本');
    assert.equal(entries[0].version, '0.5.0');
    assert.equal(entries[0].tag, 'v0.5.0');
    assert.match(entries[0].body, /OKLCH 光学色阶/);

    const fakeFetch = async (url) => {
      if (String(url).includes('api.github.com')) {
        return new Response('rate limit exceeded', { status: 403 });
      }
      if (String(url).endsWith('/releases.atom')) {
        return new Response(atomXml, { status: 200 });
      }
      return new Response('not found', { status: 404 });
    };

    const result = await mod.checkPluginUpdate(tmpPluginDir, {
      channel: 'release',
      repoUrl: repoInfo.webUrl,
      deps: { fetchImpl: fakeFetch }
    });
    assert.equal(result.ok, true);
    assert.equal(result.latestVersion, '0.5.0');
    assert.equal(result.hasUpdate, true);
    assert.match(result.fallbackNotice || '', /releases\.atom/);
    assert.match(result.assetUrl || '', /agy-prism-suite-v0\.5\.0-runtime\.tar\.gz$/);
    assert.match(result.checksumUrl || '', /\/releases\/download\/v0\.5\.0\/SHA256SUMS\.txt$/);

    // PAX UTF-8 多字节前置字段 + 路径穿越必须被字节精确解析拦截
    const makePaxRec = (kv) => {
      const body = `${kv}\n`;
      let len = Buffer.byteLength(body, 'utf8') + 2;
      while (true) {
        const line = `${len} ${body}`;
        const realLen = Buffer.byteLength(line, 'utf8');
        if (realLen === len) return Buffer.from(line, 'utf8');
        len = realLen;
      }
    };
    const makeHeader = (name, size, typeFlag, opts = {}) => {
      const h = Buffer.alloc(512, 0);
      h.write(name, 0, 'utf8');
      h.write('0000644\0', 100, 'ascii');
      h.write(size.toString(8).padStart(11, '0'), 124, 'ascii');
      h.write(typeFlag, 156, 'ascii');
      h.write(opts.magic ?? 'ustar\0', 257, 'ascii');
      h.write('00', 263, 'ascii');
      if (opts.prefix) h.write(opts.prefix, 345, 'utf8');
      h.fill(0x20, 148, 156);
      let sum = 0;
      for (let i = 0; i < 512; i++) sum += h[i];
      h.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'ascii');
      return h;
    };
    const pad512 = (buf) => {
      const rem = buf.length % 512;
      return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(512 - rem, 0)]);
    };
    const paxPayload = Buffer.concat([
      makePaxRec('comment=中文多字节测试填充字段避免字符字节混淆'),
      makePaxRec('path=../../evil.txt')
    ]);
    const evilTar = Buffer.concat([
      makeHeader('pax', paxPayload.length, 'x'),
      pad512(paxPayload),
      makeHeader('safe.txt', 2, '0'),
      pad512(Buffer.from('ok')),
      Buffer.alloc(1024, 0)
    ]);
    assert.throws(() => mod.inspectTarGzBufferBeforeExtract(gzipSync(evilTar)), /路径穿越/);

    // 单零块后夹藏隐藏条目必须被拦截
    const hiddenTar = Buffer.concat([
      makeHeader('ok.txt', 2, '0'),
      pad512(Buffer.from('hi')),
      Buffer.alloc(512, 0),
      makeHeader('../hidden.txt', 2, '0'),
      pad512(Buffer.from('no')),
      Buffer.alloc(1024, 0)
    ]);
    assert.throws(() => mod.inspectTarGzBufferBeforeExtract(gzipSync(hiddenTar)), /零块后存在隐藏非零数据/);

    // TAR 4 类解析器差异拦截：目录非零 size、PAX GNU.sparse.name、全局 'g' path、oldgnu prefix 掩盖绝对路径
    const dirWithDataTar = Buffer.concat([
      makeHeader('dir/', 512, '5'),
      makeHeader('../../evil.txt', 2, '0'),
      Buffer.alloc(1024, 0)
    ]);
    assert.throws(() => mod.inspectTarGzBufferBeforeExtract(gzipSync(dirWithDataTar)), /目录条目不允许携带非零数据体/);

    const sparsePax = makePaxRec('GNU.sparse.name=../../evil.txt');
    const sparseTar = Buffer.concat([
      makeHeader('pax', sparsePax.length, 'x'),
      pad512(sparsePax),
      makeHeader('safe.txt', 2, '0'),
      pad512(Buffer.from('ok')),
      Buffer.alloc(1024, 0)
    ]);
    assert.throws(() => mod.inspectTarGzBufferBeforeExtract(gzipSync(sparseTar)), /禁止的键 'GNU\.sparse\.name'/);

    const globalPathPax = makePaxRec('path=safe.txt');
    const globalPathTar = Buffer.concat([
      makeHeader('pax', globalPathPax.length, 'g'),
      pad512(globalPathPax),
      makeHeader('../../evil.txt', 2, '0'),
      pad512(Buffer.from('ok')),
      Buffer.alloc(1024, 0)
    ]);
    assert.throws(() => mod.inspectTarGzBufferBeforeExtract(gzipSync(globalPathTar)), /全局 PAX 头 'g' 禁止覆写路径/);

    const oldGnuAbsTar = Buffer.concat([
      makeHeader('/etc/evil.txt', 2, '0', { magic: 'ustar  \0', prefix: 'safe' }),
      pad512(Buffer.from('ok')),
      Buffer.alloc(1024, 0)
    ]);
    assert.throws(() => mod.inspectTarGzBufferBeforeExtract(gzipSync(oldGnuAbsTar)), /绝对路径/);
  } finally {
    rmSync(tmpPluginDir, { recursive: true, force: true });
    cleanup();
  }
});

test('host-relauncher.ts：macOS 便携 ps -axww 防截断、Windows 防 taskkill /T 脱离及防注入与熔断优先', async () => {
  const { mod, cleanup } = await importTs('src/cdp-layer/host-relauncher.ts');
  try {
    const macScript = mod.buildMacRelaunchShellScript();
    assert.match(macScript, /\/bin\/ps -axww -o pid=,command=/, 'macOS 重启脚本必须使用 -axww 避免 15.2 arm64 截断长命令行');
    assert.match(macScript, /\/bin\/ps -axww -o command=/);
    assert.match(macScript, /ENVIRON\["TARGET_APP"\]/, 'awk 必须经 ENVIRON 读取路径防反斜杠转义');
    assert.match(macScript, /--remote-debugging-port\(=|\[/);

    const winTrigger = mod.buildWindowsDetachedTriggerScript();
    assert.match(winTrigger, /Win32_Process/, 'Windows 脱离触发器应包含 WMI 二次脱离兜底防 taskkill /T');
    assert.match(winTrigger, /-EncodedCommand/, 'Windows 触发参数必须经 -EncodedCommand 传递杜绝路径引号注入');
    assert.doesNotMatch(winTrigger, /-File "' \+ \$worker/, '禁止将未转义 $worker 路径直接拼接进 -File 引号参数');

    // 触发 blocked_loop 熔断后，即使仍在 60s 同 PID 冷却期内也必须返回 loop_breaker 而非误报 cooldown
    const now = Date.now();
    const blockedDecision = mod.evaluateRelaunchGuard(
      { lastAttemptAtMs: now - 5_000, lastBarePid: 12345, attemptsInWindow: 3, windowStartMs: now - 30_000, lastResult: 'blocked_loop' },
      12345,
      now
    );
    assert.equal(blockedDecision.allow, false);
    assert.equal(blockedDecision.reason, 'loop_breaker');
  } finally {
    cleanup();
  }
});

test('安全收口回归：fast-tools 只读 git 白名单、file-actions 软链/+x 拦截与 MCP protocol 抗 null 崩溃', async () => {
  const { mod: fastMod, cleanup: cleanFast } = await importTs('src/mcp/fast-tools.ts');
  const { mod: fileMod, cleanup: cleanFile } = await importTs('src/core/file-actions.ts');
  const tmpDir = mkdtempSync(join(tmpdir(), 'agy-sec-close-'));
  try {
    // 1. fast-tools 只读 git 白名单
    assert.equal(fastMod.validateReadonlyGitArgs('branch -a').ok, true);
    assert.equal(fastMod.validateReadonlyGitArgs('log -n 5 --oneline').ok, true);
    assert.equal(fastMod.validateReadonlyGitArgs('diff --stat').ok, true);
    assert.equal(fastMod.validateReadonlyGitArgs('grep -n foo -- src/index.ts').ok, true);
    for (const dangerous of [
      'grep -Oecho foo -- package.json',
      'grep --open=echo foo -- package.json',
      'grep --open-files-in-pager=sh foo',
      'grep --textc foo',
      'grep -f /etc/hosts foo',
      'blame --contents=/etc/hosts -L 1,3 -- package.json',
      'grep -l foo -- :(top)package.json',
      'branch -u origin/main',
      'branch -D main',
      'log --output=/tmp/out'
    ]) {
      assert.equal(fastMod.validateReadonlyGitArgs(dangerous).ok, false, `必须拦截危险 git 参数：${dangerous}`);
    }

    // 2. file-actions 默认打开拦截工作区内软链伪装与 POSIX +x 可执行文件
    if (process.platform !== 'win32') {
      const evilScript = join(tmpDir, 'evil.command');
      const disguisedLink = join(tmpDir, 'readme.txt');
      const execBin = join(tmpDir, 'run_tool');
      writeFileSync(evilScript, '#!/bin/sh\necho boom\n', 'utf8');
      symlinkSync(evilScript, disguisedLink);
      writeFileSync(execBin, '#!/bin/sh\necho bin\n', 'utf8');
      chmodSync(execBin, 0o755);

      const linkRes = await fileMod.executeLocalFileAction({ filePath: disguisedLink, action: 'default' });
      assert.equal(linkRes.ok, false);
      assert.match(linkRes.message, /安全拦截|Security block/);

      const execRes = await fileMod.executeLocalFileAction({ filePath: execBin, action: 'default' });
      assert.equal(execRes.ok, false);
      assert.match(execRes.message, /安全拦截|Security block/);
    }

    // 3. MCP protocol 收到 null 帧绝不崩溃且后续 ping 正常响应
    const child = spawn(process.execPath, [join(rootDir, 'dist', 'mcp-server.mjs')], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, PLUGIN_DATA: join(tmpDir, 'mcp-data'), AGY_PRISM_SIDECAR_NO_AUTOSTART: '1' }
    });
    const replyPromise = new Promise((resolvePromise, rejectPromise) => {
      let buf = '';
      const timer = setTimeout(() => rejectPromise(new Error('MCP server timed out after null frame')), 6000);
      child.stdout.on('data', (chunk) => {
        buf += chunk.toString('utf8');
        if (buf.includes('"id":99')) {
          clearTimeout(timer);
          resolvePromise(buf);
        }
      });
      child.once('exit', (code) => {
        if (!buf.includes('"id":99')) {
          clearTimeout(timer);
          rejectPromise(new Error(`MCP server exited prematurely with code ${code}`));
        }
      });
    });
    child.stdin.write('null\n');
    child.stdin.write('{"jsonrpc":"2.0","id":99,"method":"ping"}\n');
    const out = await replyPromise;
    assert.match(out, /"id":99/);
    child.kill('SIGTERM');
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
    cleanFast();
    cleanFile();
  }
});
