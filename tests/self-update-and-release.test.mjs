import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';
import {
  archiveUnreleasedSection,
  extractVersionNotes,
  parseChangelogSections,
  validateChangelog
} from '../scripts/changelog.mjs';
import {
  bumpSemver,
  packRuntimeRelease,
  syncVersionFiles
} from '../scripts/release.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const DIST_SERVER = join(ROOT, 'dist', 'mcp-server.mjs');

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

function makeTempDir(prefix) {
  return mkdtempSync(join(tmpdir(), prefix));
}

function seedMinimalPluginDir(dir, version = '0.3.0', commit = '1111111aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa') {
  mkdirSync(join(dir, 'dist'), { recursive: true });
  mkdirSync(join(dir, 'assets'), { recursive: true });
  mkdirSync(join(dir, 'rules'), { recursive: true });
  mkdirSync(join(dir, 'sidecars'), { recursive: true });
  mkdirSync(join(dir, 'vendor'), { recursive: true });
  writeFileSync(join(dir, 'plugin.json'), JSON.stringify({ name: 'agy-prism-suite', version }, null, 2), 'utf8');
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'agy-prism-suite', version }, null, 2), 'utf8');
  writeFileSync(join(dir, 'mcp_config.json'), JSON.stringify({ mcpServers: {} }, null, 2), 'utf8');
  writeFileSync(join(dir, 'hooks.json'), JSON.stringify({}, null, 2), 'utf8');
  writeFileSync(join(dir, 'LICENSE'), 'MIT License\n', 'utf8');
  writeFileSync(join(dir, 'dist', 'mcp-server.mjs'), '// mock mcp server\n', 'utf8');
  writeFileSync(join(dir, 'dist', 'app.html'), '<!doctype html><html></html>\n', 'utf8');
  writeFileSync(join(dir, 'dist', 'build-meta.json'), JSON.stringify({ version, commit }, null, 2), 'utf8');
  writeFileSync(
    join(dir, 'CHANGELOG.md'),
    `# 更新日志\n\n## [Unreleased]\n\n### 新增\n- 某项待发布特性\n\n## [${version}] - 2026-11-30\n\n### 新增\n- 初始功能\n`,
    'utf8'
  );
}

function startStaticFileServer(filesMap) {
  return new Promise((resolvePromise) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      if (!Object.prototype.hasOwnProperty.call(filesMap, reqPath)) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const payload = filesMap[reqPath];
      res.writeHead(200, { 'Content-Type': typeof payload === 'string' ? 'text/plain; charset=utf-8' : 'application/octet-stream' });
      res.end(payload);
    });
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
    new Promise((resFn, rejFn) => {
      const id = seq++;
      const timer = setTimeout(() => {
        pending.delete(id);
        rejFn(new Error(`RPC timeout: ${method}`));
      }, 8000);
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          resFn(msg);
        }
      });
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  return { rpc, close: () => proc.kill('SIGTERM') };
}

test('changelog.mjs：解析、强校验、提取与归档闭环正确', () => {
  const sample = [
    '# 更新日志',
    '',
    '## [Unreleased]',
    '',
    '### 新增',
    '- 新增一键检查更新与展示更新内容',
    '- 设置页新增 GitHub 链接',
    '',
    '## [0.3.0] - 2026-11-30',
    '',
    '### 优化',
    '- 优化工作台性能',
    ''
  ].join('\n');

  const sections = parseChangelogSections(sample);
  assert.equal(sections.length, 2);
  assert.equal(sections[0].isUnreleased, true);
  assert.equal(sections[0].bullets.length, 2);

  const checkOk = validateChangelog(sample, { requireUnreleased: true });
  assert.equal(checkOk.ok, true);
  assert.equal(checkOk.unreleasedCount, 2);
  assert.equal(checkOk.versionCount, 1);

  const archived = archiveUnreleasedSection(sample, '0.4.0', '2026-12-01');
  assert.match(archived.markdown, /## \[Unreleased\]/);
  assert.match(archived.markdown, /## \[0\.4\.0\] - 2026-12-01/);
  assert.match(archived.releaseNotes, /新增一键检查更新/);

  // 归档后的 Unreleased 为空，requireUnreleased 应拦截
  const checkEmpty = validateChangelog(archived.markdown, { requireUnreleased: true });
  assert.equal(checkEmpty.ok, false);
  assert.match(checkEmpty.errors[0], /暂无任何更新条目/);

  // 提取指定版本更新说明
  assert.match(extractVersionNotes(archived.markdown, '0.4.0'), /设置页新增 GitHub 链接/);
  assert.match(extractVersionNotes(archived.markdown, 'v0.3.0'), /优化工作台性能/);

  // 禁止重复归档同一版本
  assert.throws(() => archiveUnreleasedSection(archived.markdown, '0.4.0'), /暂无任何更新条目|已存在版本/);
});

test('release.mjs：版本递增、多文件版本同步与纯运行时包打包校验', () => {
  assert.equal(bumpSemver('0.3.0', 'patch'), '0.3.1');
  assert.equal(bumpSemver('0.3.0', 'minor'), '0.4.0');
  assert.equal(bumpSemver('0.3.0', 'major'), '1.0.0');
  assert.equal(bumpSemver('0.3.0', 'v1.2.3'), '1.2.3');

  const tmp = makeTempDir('agy-prism-release-test-');
  const fakeRepo = join(tmp, 'repo');
  const outDir = join(tmp, 'release-out');
  try {
    seedMinimalPluginDir(fakeRepo, '0.3.0');
    mkdirSync(join(fakeRepo, 'src', 'app-ui'), { recursive: true });
    mkdirSync(join(fakeRepo, 'node_modules', 'dummy'), { recursive: true });
    mkdirSync(join(fakeRepo, 'tests'), { recursive: true });
    writeFileSync(join(fakeRepo, 'node_modules', 'dummy', 'x.js'), 'noop', 'utf8');
    writeFileSync(join(fakeRepo, 'tests', 'dummy.test.mjs'), 'noop', 'utf8');
    writeFileSync(
      join(fakeRepo, 'src', 'app-ui', 'app.ts'),
      "const app = new App({ name: 'Agy Prism Suite', version: '0.3.0' }, {});\n",
      'utf8'
    );

    syncVersionFiles(fakeRepo, '0.4.0');
    assert.equal(JSON.parse(readFileSync(join(fakeRepo, 'package.json'), 'utf8')).version, '0.4.0');
    assert.equal(JSON.parse(readFileSync(join(fakeRepo, 'plugin.json'), 'utf8')).version, '0.4.0');
    assert.match(readFileSync(join(fakeRepo, 'src', 'app-ui', 'app.ts'), 'utf8'), /version: '0\.4\.0'/);

    const packed = packRuntimeRelease({ rootDir: fakeRepo, outDir, version: '0.4.0' });
    assert.ok(existsSync(packed.tarPath));
    assert.ok(existsSync(packed.checksumPath));
    assert.ok(existsSync(packed.notesPath));

    // 校验 SHA-256 摘要
    const sums = readFileSync(packed.checksumPath, 'utf8');
    const actualSha = createHash('sha256').update(readFileSync(packed.tarPath)).digest('hex');
    assert.ok(sums.includes(`${actualSha}  agy-prism-suite-v0.4.0-runtime.tar.gz`));

    // 校验归档仅含运行时文件，不含 node_modules / tests
    const tarEntries = execFileSync('tar', ['-tzf', packed.tarPath], { encoding: 'utf8' });
    assert.match(tarEntries, /plugin\.json/);
    assert.match(tarEntries, /dist\/mcp-server\.mjs/);
    assert.match(tarEntries, /CHANGELOG\.md/);
    assert.doesNotMatch(tarEntries, /node_modules/);
    assert.doesNotMatch(tarEntries, /tests\//);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('self-update.ts：双通道检查更新、跨版本聚合更新内容与工作树脏态保护', async () => {
  const { checkPluginUpdate, readPluginUpdateState } = await importTsModule('src/core/self-update.ts');
  const tmp = makeTempDir('agy-prism-check-test-');
  try {
    seedMinimalPluginDir(tmp, '0.3.0', 'aaaaaaa111111111111111111111111111111111');
    const localState = readPluginUpdateState(tmp);
    assert.equal(localState.currentVersion, '0.3.0');
    assert.equal(localState.installMode, 'release-copy');
    assert.equal(localState.repoUrl, 'https://github.com/superzzz123/agy-prism-suite');

    // 1. 正式版通道：跨 0.4.0 与 0.5.0 两版汇总展示更新内容
    const mockFetchRelease = async (url) => {
      if (String(url).includes('/releases?per_page=10')) {
        return new Response(
          JSON.stringify([
            {
              tag_name: 'v0.5.0',
              name: 'v0.5.0 光学增强版',
              published_at: '2026-12-10T08:00:00Z',
              html_url: 'https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.5.0',
              body: '### 新增\n- 全新热力图筛选器\n### 修复\n- 修复暗色主题边框锯齿',
              assets: [
                {
                  name: 'agy-prism-suite-v0.5.0-runtime.tar.gz',
                  browser_download_url: 'https://github.com/superzzz123/agy-prism-suite/releases/download/v0.5.0/agy-prism-suite-v0.5.0-runtime.tar.gz'
                },
                {
                  name: 'SHA256SUMS.txt',
                  browser_download_url: 'https://github.com/superzzz123/agy-prism-suite/releases/download/v0.5.0/SHA256SUMS.txt'
                }
              ]
            },
            {
              tag_name: 'v0.4.0',
              name: 'v0.4.0 自更新版',
              published_at: '2026-12-01T08:00:00Z',
              html_url: 'https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.4.0',
              body: '### 新增\n- 一键检查更新与 GitHub 链接'
            },
            {
              tag_name: 'v0.3.0',
              name: 'v0.3.0',
              published_at: '2026-11-30T08:00:00Z',
              body: '### 新增\n- 旧版本内容'
            }
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('not found', { status: 404 });
    };

    const resRel = await checkPluginUpdate(tmp, {
      channel: 'release',
      deps: { fetchImpl: mockFetchRelease }
    });
    assert.equal(resRel.ok, true);
    assert.equal(resRel.hasUpdate, true);
    assert.equal(resRel.latestVersion, '0.5.0');
    assert.equal(resRel.aheadCount, 2);
    assert.equal(resRel.entries.length, 2);
    assert.ok(resRel.entries[0].highlights.some((h) => h.includes('全新热力图筛选器')));
    assert.ok(resRel.entries[1].highlights.some((h) => h.includes('一键检查更新')));
    assert.ok(resRel.assetUrl?.includes('v0.5.0-runtime.tar.gz'));

    // 2. 开发版 main 通道：汇总远端 CHANGELOG [Unreleased] + Compare commits
    const mockFetchMain = async (url) => {
      const s = String(url);
      if (s.endsWith('/commits/main')) {
        return new Response(
          JSON.stringify({
            sha: 'bbbbbbb222222222222222222222222222222222',
            commit: { message: '新增一键更新面板', committer: { date: '2026-12-02T10:00:00Z' } }
          }),
          { status: 200 }
        );
      }
      if (s.endsWith('/main/CHANGELOG.md')) {
        return new Response(
          '# Changelog\n\n## [Unreleased]\n\n### 新增\n- 远端待发布新特性 A\n',
          { status: 200 }
        );
      }
      if (s.endsWith('/main/plugin.json')) {
        return new Response(JSON.stringify({ version: '0.3.0' }), { status: 200 });
      }
      if (s.includes('/compare/')) {
        return new Response(
          JSON.stringify({
            ahead_by: 2,
            commits: [
              { sha: 'ccccccc', commit: { message: '优化检查更新提示' } },
              { sha: 'bbbbbbb', commit: { message: '新增一键更新面板' } }
            ]
          }),
          { status: 200 }
        );
      }
      return new Response('not found', { status: 404 });
    };

    const resMain = await checkPluginUpdate(tmp, {
      channel: 'main',
      deps: { fetchImpl: mockFetchMain }
    });
    assert.equal(resMain.ok, true);
    assert.equal(resMain.hasUpdate, true);
    assert.equal(resMain.aheadCount, 2);
    assert.ok(resMain.entries.some((e) => e.source === 'changelog' && e.highlights.some((h) => h.includes('远端待发布新特性 A'))));
    assert.ok(resMain.entries.some((e) => e.source === 'git-commits' && e.highlights.some((h) => h.includes('新增一键更新面板'))));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('self-update.ts：Release 运行时包 SHA-256 校验通过后原子替换，篡改校验和时拒绝覆盖', async () => {
  const { applyPluginUpdate } = await importTsModule('src/core/self-update.ts');
  const tmp = makeTempDir('agy-prism-apply-archive-');
  const installedDir = join(tmp, 'installed', 'agy-prism-suite');
  const newSourceDir = join(tmp, 'new-src');
  const packOutDir = join(tmp, 'pack-out');
  try {
    seedMinimalPluginDir(installedDir, '0.3.0', 'aaaa111');
    seedMinimalPluginDir(newSourceDir, '0.4.0', 'bbbb222');
    const packed = packRuntimeRelease({ rootDir: newSourceDir, outDir: packOutDir, version: '0.4.0' });
    const tarBuf = readFileSync(packed.tarPath);
    const validSum = readFileSync(packed.checksumPath, 'utf8');
    const badSum = `${'0'.repeat(64)}  agy-prism-suite-v0.4.0-runtime.tar.gz\n`;

    const srv = await startStaticFileServer({
      '/agy-prism-suite-v0.4.0-runtime.tar.gz': tarBuf,
      '/SHA256SUMS.txt': validSum,
      '/BAD_SHA256SUMS.txt': badSum
    });

    try {
      const baseSnapshot = {
        ok: true,
        checkedAtMs: Date.now(),
        channel: 'release',
        repoUrl: 'https://github.com/superzzz123/agy-prism-suite',
        currentVersion: '0.3.0',
        currentCommit: 'aaaa111',
        latestVersion: '0.4.0',
        latestTag: 'v0.4.0',
        latestCommit: 'bbbb222',
        hasUpdate: true,
        aheadCount: 1,
        installMode: 'release-copy',
        gitDirty: false,
        canOneClickUpdate: true,
        notesSource: 'github-release',
        entries: [],
        summaryMarkdown: '',
        releaseUrl: 'https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.4.0',
        assetUrl: `${srv.baseUrl}/agy-prism-suite-v0.4.0-runtime.tar.gz`,
        checksumUrl: `${srv.baseUrl}/BAD_SHA256SUMS.txt`
      };

      // 1. SHA-256 不匹配必须拦截，且旧版文件纹丝不动
      const badRes = await applyPluginUpdate(installedDir, {
        channel: 'release',
        checkSnapshot: baseSnapshot,
        deps: { allowLocalTestUrls: true, refreshLs: async () => [] }
      });
      assert.equal(badRes.ok, false);
      assert.match(badRes.error || '', /SHA-256/);
      assert.equal(JSON.parse(readFileSync(join(installedDir, 'plugin.json'), 'utf8')).version, '0.3.0');

      // 2. SHA-256 正确则原子替换升级至 0.4.0 并触发热刷新
      const okRes = await applyPluginUpdate(installedDir, {
        channel: 'release',
        checkSnapshot: { ...baseSnapshot, checksumUrl: `${srv.baseUrl}/SHA256SUMS.txt` },
        deps: { allowLocalTestUrls: true, refreshLs: async () => ['agy-prism-suite_prism'] }
      });
      assert.equal(okRes.ok, true);
      assert.equal(okRes.strategy, 'release-archive');
      assert.equal(okRes.previousVersion, '0.3.0');
      assert.equal(okRes.newVersion, '0.4.0');
      assert.equal(okRes.needsRestart, true);
      assert.deepEqual(okRes.refreshedServers, ['agy-prism-suite_prism']);
      assert.equal(JSON.parse(readFileSync(join(installedDir, 'plugin.json'), 'utf8')).version, '0.4.0');
    } finally {
      await srv.close();
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('self-update.ts：Git 软链安装脏工作树安全拦截，干净工作树可一键快进升级', async () => {
  const { applyPluginUpdate } = await importTsModule('src/core/self-update.ts');
  const tmp = makeTempDir('agy-prism-apply-git-');
  const bareDir = join(tmp, 'remote.git');
  const devDir = join(tmp, 'dev-clone');
  const userDir = join(tmp, 'user-clone');
  const gitEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com'
  };
  try {
    execFileSync('git', ['init', '--bare', bareDir], { env: gitEnv });
    execFileSync('git', ['clone', bareDir, devDir], { env: gitEnv });
    execFileSync('git', ['checkout', '-b', 'main'], { cwd: devDir, env: gitEnv });
    seedMinimalPluginDir(devDir, '0.3.0', 'aaa');
    execFileSync('git', ['add', '.'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['commit', '-m', 'init v0.3.0'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['tag', '-a', 'v0.3.0', '-m', 'v0.3.0'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['push', '-u', 'origin', 'main', '--tags'], { cwd: devDir, env: gitEnv });

    // 用户克隆到 v0.3.0
    execFileSync('git', ['clone', '-b', 'main', bareDir, userDir], { env: gitEnv });

    // 远端推进到 v0.4.0
    seedMinimalPluginDir(devDir, '0.4.0', 'bbb');
    execFileSync('git', ['add', '.'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['commit', '-m', 'release v0.4.0'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['tag', '-a', 'v0.4.0', '-m', 'v0.4.0'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['push', 'origin', 'main', '--tags'], { cwd: devDir, env: gitEnv });

    const checkSnap = {
      ok: true,
      checkedAtMs: Date.now(),
      channel: 'release',
      repoUrl: 'https://github.com/superzzz123/agy-prism-suite',
      currentVersion: '0.3.0',
      currentCommit: '',
      latestVersion: '0.4.0',
      latestTag: 'v0.4.0',
      latestCommit: '',
      hasUpdate: true,
      aheadCount: 1,
      installMode: 'git-link',
      gitDirty: false,
      canOneClickUpdate: true,
      notesSource: 'github-release',
      entries: [],
      summaryMarkdown: '',
      releaseUrl: ''
    };

    // 1. 制造脏工作树，一键更新应安全拦截
    writeFileSync(join(userDir, 'local-wip.txt'), 'unsaved work', 'utf8');
    const dirtyRes = await applyPluginUpdate(userDir, {
      channel: 'release',
      checkSnapshot: checkSnap,
      deps: { refreshLs: async () => [] }
    });
    assert.equal(dirtyRes.ok, false);
    assert.match(dirtyRes.error || '', /未提交改动/);

    // 2. 清理脏文件后一键快进至 v0.4.0
    rmSync(join(userDir, 'local-wip.txt'));
    const okRes = await applyPluginUpdate(userDir, {
      channel: 'release',
      checkSnapshot: checkSnap,
      deps: { refreshLs: async () => ['agy-prism-suite_prism'] }
    });
    assert.equal(okRes.ok, true);
    assert.equal(okRes.strategy, 'git-pull');
    assert.equal(okRes.newVersion, '0.4.0');
    assert.equal(JSON.parse(readFileSync(join(userDir, 'plugin.json'), 'utf8')).version, '0.4.0');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('self-update.ts：强制更新（force=true）在本地有未提交修改、未跟踪文件与分叉提交时自动 stash 备份并成功更新，绝不误删忽略目录', async () => {
  const { applyPluginUpdate } = await importTsModule('src/core/self-update.ts');
  const tmp = makeTempDir('agy-prism-force-git-');
  const bareDir = join(tmp, 'remote.git');
  const devDir = join(tmp, 'dev-clone');
  const userDir = join(tmp, 'user-clone');
  const gitEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com'
  };
  try {
    execFileSync('git', ['init', '--bare', bareDir], { env: gitEnv });
    execFileSync('git', ['clone', bareDir, devDir], { env: gitEnv });
    execFileSync('git', ['checkout', '-b', 'main'], { cwd: devDir, env: gitEnv });
    seedMinimalPluginDir(devDir, '0.3.0', 'aaa');
    writeFileSync(join(devDir, '.gitignore'), 'node_modules/\n', 'utf8');
    execFileSync('git', ['add', '.'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['commit', '-m', 'init v0.3.0'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['tag', '-a', 'v0.3.0', '-m', 'v0.3.0'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['push', '-u', 'origin', 'main', '--tags'], { cwd: devDir, env: gitEnv });

    // 用户克隆到 v0.3.0，制造本地未推送分叉提交 + 已跟踪修改 + 未跟踪文件 + .gitignore 忽略目录
    execFileSync('git', ['clone', '-b', 'main', bareDir, userDir], { env: gitEnv });
    writeFileSync(join(userDir, 'local-diverged.txt'), 'local commit only\n', 'utf8');
    execFileSync('git', ['add', 'local-diverged.txt'], { cwd: userDir, env: gitEnv });
    execFileSync('git', ['commit', '-m', 'local diverged commit'], { cwd: userDir, env: gitEnv });
    writeFileSync(join(userDir, 'README.md'), '# locally hacked readme\n', 'utf8');
    writeFileSync(join(userDir, 'local-untracked.txt'), 'unsaved wip notes\n', 'utf8');
    mkdirSync(join(userDir, 'node_modules', 'demo'), { recursive: true });
    writeFileSync(join(userDir, 'node_modules', 'demo', 'keep.txt'), 'must keep ignored files\n', 'utf8');

    // 远端推进到 v0.4.0 并新增主分支提交
    seedMinimalPluginDir(devDir, '0.4.0', 'bbb');
    writeFileSync(join(devDir, 'README.md'), '# official v0.4.0 readme\n', 'utf8');
    execFileSync('git', ['add', '.'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['commit', '-m', 'release v0.4.0'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['tag', '-a', 'v0.4.0', '-m', 'v0.4.0'], { cwd: devDir, env: gitEnv });
    execFileSync('git', ['push', 'origin', 'main', '--tags'], { cwd: devDir, env: gitEnv });

    const releaseSnap = {
      ok: true,
      checkedAtMs: Date.now(),
      channel: 'release',
      repoUrl: 'https://github.com/superzzz123/agy-prism-suite',
      currentVersion: '0.3.0',
      currentCommit: '',
      latestVersion: '0.4.0',
      latestTag: 'v0.4.0',
      latestCommit: '',
      hasUpdate: true,
      aheadCount: 1,
      installMode: 'git-link',
      gitDirty: true,
      gitDirtyCount: 2,
      canOneClickUpdate: false,
      canForceUpdate: true,
      notesSource: 'github-release',
      entries: [],
      summaryMarkdown: '',
      releaseUrl: ''
    };

    // 1. 普通更新仍被脏工作树安全拦截
    const blocked = await applyPluginUpdate(userDir, {
      channel: 'release',
      checkSnapshot: releaseSnap,
      deps: { refreshLs: async () => [] }
    });
    assert.equal(blocked.ok, false);
    assert.match(blocked.error || '', /未提交改动/);

    // 2. 强制更新自动 stash 备份未提交修改并强制对齐至 v0.4.0（同时保留被忽略的 node_modules）
    const forcedRes = await applyPluginUpdate(userDir, {
      channel: 'release',
      force: true,
      checkSnapshot: releaseSnap,
      deps: { refreshLs: async () => ['agy-prism-suite_prism'] }
    });
    assert.equal(forcedRes.ok, true, forcedRes.error || forcedRes.message);
    assert.equal(forcedRes.strategy, 'git-force-reset');
    assert.equal(forcedRes.forced, true);
    assert.equal(forcedRes.newVersion, '0.4.0');
    assert.match(forcedRes.backupRef || '', /^stash@\{0\}/);
    assert.equal(JSON.parse(readFileSync(join(userDir, 'plugin.json'), 'utf8')).version, '0.4.0');
    assert.match(readFileSync(join(userDir, 'README.md'), 'utf8'), /official v0\.4\.0 readme/);
    assert.equal(readFileSync(join(userDir, 'node_modules', 'demo', 'keep.txt'), 'utf8'), 'must keep ignored files\n');

    const stashList = execFileSync('git', ['stash', 'list'], { cwd: userDir, encoding: 'utf8' });
    assert.match(stashList, /agy-prism-suite force-update backup/);
    const statusAfter = execFileSync('git', ['status', '--porcelain'], { cwd: userDir, encoding: 'utf8' });
    assert.equal(statusAfter.trim(), '', '强制更新后工作树应完全干净');

    // 3. 即使 hasUpdate=false（版本一致但本地有修改），main 通道强制更新也不应 noop，而应备份并重置对齐远端
    writeFileSync(join(userDir, 'README.md'), '# dirty on same version\n', 'utf8');
    const sameVerMainSnap = {
      ...releaseSnap,
      channel: 'main',
      currentVersion: '0.4.0',
      latestVersion: 'main@latest',
      latestTag: 'main',
      hasUpdate: false,
      aheadCount: 0
    };
    const forcedMainRes = await applyPluginUpdate(userDir, {
      channel: 'main',
      force: true,
      checkSnapshot: sameVerMainSnap,
      deps: { refreshLs: async () => [] }
    });
    assert.equal(forcedMainRes.ok, true, forcedMainRes.error || forcedMainRes.message);
    assert.equal(forcedMainRes.strategy, 'git-force-reset');
    assert.equal(forcedMainRes.forced, true);
    assert.match(readFileSync(join(userDir, 'README.md'), 'utf8'), /official v0\.4\.0 readme/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('self-update.ts：Release 运行时包在版本一致（hasUpdate=false）时支持强制覆盖重装且仍严守 SHA-256 校验', async () => {
  const { applyPluginUpdate } = await importTsModule('src/core/self-update.ts');
  const tmp = makeTempDir('agy-prism-force-archive-');
  const installedDir = join(tmp, 'installed', 'agy-prism-suite');
  const cleanSourceDir = join(tmp, 'clean-src');
  const packOutDir = join(tmp, 'pack-out');
  try {
    seedMinimalPluginDir(installedDir, '0.4.0', 'bbb');
    // 模拟用户手动修改了已安装目录内的文件
    writeFileSync(join(installedDir, 'README.md'), '# corrupted local file\n', 'utf8');
    seedMinimalPluginDir(cleanSourceDir, '0.4.0', 'bbb');
    writeFileSync(join(cleanSourceDir, 'README.md'), '# pristine v0.4.0 readme\n', 'utf8');
    const packed = packRuntimeRelease({ rootDir: cleanSourceDir, outDir: packOutDir, version: '0.4.0' });
    const srv = await startStaticFileServer({
      '/agy-prism-suite-v0.4.0-runtime.tar.gz': readFileSync(packed.tarPath),
      '/SHA256SUMS.txt': readFileSync(packed.checksumPath, 'utf8')
    });
    try {
      const sameVersionSnap = {
        ok: true,
        checkedAtMs: Date.now(),
        channel: 'release',
        repoUrl: 'https://github.com/superzzz123/agy-prism-suite',
        currentVersion: '0.4.0',
        currentCommit: 'bbb',
        latestVersion: '0.4.0',
        latestTag: 'v0.4.0',
        latestCommit: 'bbb',
        hasUpdate: false,
        aheadCount: 0,
        installMode: 'release-copy',
        gitDirty: false,
        canOneClickUpdate: true,
        canForceUpdate: true,
        notesSource: 'github-release',
        entries: [],
        summaryMarkdown: '',
        releaseUrl: '',
        assetUrl: `${srv.baseUrl}/agy-prism-suite-v0.4.0-runtime.tar.gz`,
        checksumUrl: `${srv.baseUrl}/SHA256SUMS.txt`
      };

      const noopRes = await applyPluginUpdate(installedDir, {
        channel: 'release',
        checkSnapshot: sameVersionSnap,
        deps: { allowLocalTestUrls: true, refreshLs: async () => [] }
      });
      assert.equal(noopRes.ok, true);
      assert.equal(noopRes.strategy, 'noop');

      const forceRes = await applyPluginUpdate(installedDir, {
        channel: 'release',
        force: true,
        checkSnapshot: sameVersionSnap,
        deps: { allowLocalTestUrls: true, refreshLs: async () => ['agy-prism-suite_prism'] }
      });
      assert.equal(forceRes.ok, true, forceRes.error || forceRes.message);
      assert.equal(forceRes.strategy, 'release-archive');
      assert.equal(forceRes.forced, true);
      assert.match(readFileSync(join(installedDir, 'README.md'), 'utf8'), /pristine v0\.4\.0 readme/);
    } finally {
      await srv.close();
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('file-actions.ts：外部链接白名单校验仅放行本项目官方 GitHub 路径', async () => {
  const { isAllowedRepoExternalUrl } = await importTsModule('src/core/file-actions.ts');
  assert.equal(isAllowedRepoExternalUrl('https://github.com/superzzz123/agy-prism-suite'), true);
  assert.equal(isAllowedRepoExternalUrl('https://github.com/superzzz123/agy-prism-suite/releases'), true);
  assert.equal(isAllowedRepoExternalUrl('https://github.com/superzzz123/agy-prism-suite/issues'), true);
  assert.equal(isAllowedRepoExternalUrl('https://github.com/other/repo'), false);
  assert.equal(isAllowedRepoExternalUrl('http://github.com/superzzz123/agy-prism-suite'), false);
  assert.equal(isAllowedRepoExternalUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedRepoExternalUrl('https://user:pass@github.com/superzzz123/agy-prism-suite'), false);
});

test('settings-view.ts：设置侧栏渲染关于导航与 GitHub 链接，关于页签集中展示介绍、GitHub 地址与一键升级交互', async () => {
  const { renderSettingsView, buildSettingsSearchIndex } = await importTsModule('src/app-ui/settings-view.ts');
  const { DEFAULT_SETTINGS } = await importTsModule('src/shared/settings.ts');
  const { tPlugin } = await importTsModule('src/i18n/app-registry.ts');

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const uiText = (key, params, fallback) => tPlugin('zh-CN', key, params) || fallback || key;

  const data = {
    mode: 'dashboard',
    pluginVersion: '0.3.0',
    dataDir: '/tmp/test',
    settings: structuredClone(DEFAULT_SETTINGS),
    quota: { status: 'healthy', fetchedAtMs: Date.now(), groups: [], models: [] },
    activeSession: null,
    complianceChecks: [],
    pluginUpdateState: {
      currentVersion: '0.3.0',
      currentCommit: 'abcdef1234567',
      repoUrl: 'https://github.com/superzzz123/agy-prism-suite',
      releasesUrl: 'https://github.com/superzzz123/agy-prism-suite/releases',
      issuesUrl: 'https://github.com/superzzz123/agy-prism-suite/issues',
      channel: 'release',
      installMode: 'git-link',
      pluginRoot: '/tmp/repo',
      sourceRoot: '/tmp/repo',
      gitDirty: false,
      gitBranch: 'main',
      canOneClickUpdate: true,
      localChangelogPreview: []
    }
  };

  const html = renderSettingsView({
    data,
    sectionFilter: 'about',
    titlePromptDraft: null,
    pluginUpdateCheck: {
      ok: true,
      checkedAtMs: Date.now(),
      channel: 'release',
      repoUrl: 'https://github.com/superzzz123/agy-prism-suite',
      currentVersion: '0.3.0',
      currentCommit: 'abcdef1',
      latestVersion: '0.4.0',
      latestTag: 'v0.4.0',
      latestCommit: '1234567',
      hasUpdate: true,
      aheadCount: 1,
      installMode: 'git-link',
      gitDirty: false,
      canOneClickUpdate: true,
      notesSource: 'github-release',
      entries: [
        {
          version: '0.4.0',
          tag: 'v0.4.0',
          title: 'v0.4.0',
          publishedAt: '2026-12-01T00:00:00Z',
          body: '### 新增\n- 展示本次更新内容',
          highlights: ['[新增] 展示本次更新内容'],
          url: 'https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.4.0',
          source: 'github-release'
        }
      ],
      summaryMarkdown: '',
      releaseUrl: 'https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.4.0'
    },
    esc,
    fmtTime: () => '12:00',
    uiText
  });

  assert.match(html, /data-settings-sec="about"/);
  assert.match(html, /id="settings-about-intro-section"/);
  assert.match(html, /id="settings-github-section"/);
  assert.match(html, /id="settings-update-section"/);
  assert.match(html, /ps-sidebar-github-btn/);
  assert.match(html, /https:\/\/github\.com\/superzzz123\/agy-prism-suite/);
  assert.match(html, /id="plugin-check-update-btn"/);
  assert.match(html, /id="plugin-apply-update-btn"/);
  assert.match(html, /展示本次更新内容/);
  assert.match(html, /版本历史/);
  assert.match(html, /问题反馈/);

  // 升级模块已收口到「关于」页签，概览页与运行诊断页不再重复渲染升级卡片
  const homeHtml = renderSettingsView({ data, sectionFilter: 'home', titlePromptDraft: null, esc, fmtTime: () => '12:00', uiText });
  const diagHtml = renderSettingsView({ data, sectionFilter: 'diagnostics', titlePromptDraft: null, esc, fmtTime: () => '12:00', uiText });
  assert.doesNotMatch(homeHtml, /id="settings-update-section"/);
  assert.doesNotMatch(diagHtml, /id="settings-update-section"/);

  const searchItems = buildSettingsSearchIndex(data, { uiText });
  assert.ok(searchItems.some((item) => item.id === 'about.intro' && item.section === 'about' && item.keywords.includes('关于')));
  assert.ok(searchItems.some((item) => item.id === 'updates.check' && item.section === 'about' && item.keywords.includes('检查更新') && item.keywords.includes('强制更新')));
  assert.ok(searchItems.some((item) => item.id === 'updates.github' && item.section === 'about' && item.keywords.includes('github')));

  // 脏工作树拦截态：直接提供「强制更新」入口与原地二次确认条（展示改动数与 git stash 备份提示）
  const dirtyHtml = renderSettingsView({
    data,
    sectionFilter: 'about',
    titlePromptDraft: null,
    pluginUpdateForceConfirmOpen: true,
    pluginUpdateCheck: {
      ok: true,
      checkedAtMs: Date.now(),
      channel: 'release',
      repoUrl: 'https://github.com/superzzz123/agy-prism-suite',
      currentVersion: '0.3.0',
      currentCommit: 'abcdef1',
      latestVersion: '0.4.0',
      latestTag: 'v0.4.0',
      latestCommit: '1234567',
      hasUpdate: true,
      aheadCount: 1,
      installMode: 'git-link',
      gitDirty: true,
      gitDirtyCount: 3,
      canOneClickUpdate: false,
      canForceUpdate: true,
      blockReason: '当前本地仓库存在 3 项未提交改动，已暂停普通一键更新。',
      notesSource: 'github-release',
      entries: [],
      summaryMarkdown: '',
      releaseUrl: 'https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.4.0'
    },
    esc,
    fmtTime: () => '12:00',
    uiText
  });
  assert.match(dirtyHtml, /id="plugin-force-update-btn"/);
  assert.match(dirtyHtml, /id="plugin-force-update-confirm"/);
  assert.match(dirtyHtml, /id="plugin-confirm-force-update-btn"/);
  assert.match(dirtyHtml, /id="plugin-cancel-force-update-btn"/);
  assert.match(dirtyHtml, /3 项本地未提交修改/);
  assert.match(dirtyHtml, /git stash/);

  // 普通更新失败后：错误卡片内就近展示「改用强制更新」按钮；强制更新成功带 backupRef 时展示备份凭证
  const failedApplyHtml = renderSettingsView({
    data,
    sectionFilter: 'about',
    titlePromptDraft: null,
    pluginUpdateApply: {
      ok: false,
      appliedAtMs: Date.now(),
      strategy: 'git-pull',
      previousVersion: '0.3.0',
      newVersion: '0.3.0',
      previousCommit: 'abcdef1',
      newCommit: 'abcdef1',
      installMode: 'git-link',
      needsRestart: false,
      refreshedServers: [],
      message: '本地分支无法快进合并',
      steps: [],
      error: '本地分支无法快进合并'
    },
    esc,
    fmtTime: () => '12:00',
    uiText
  });
  assert.match(failedApplyHtml, /id="plugin-force-update-btn"/);
  assert.match(failedApplyHtml, /改用强制更新/);

  const forcedOkHtml = renderSettingsView({
    data,
    sectionFilter: 'about',
    titlePromptDraft: null,
    pluginUpdateApply: {
      ok: true,
      appliedAtMs: Date.now(),
      strategy: 'git-force-reset',
      forced: true,
      backupRef: 'stash@{0} (9876543)',
      previousVersion: '0.3.0',
      newVersion: '0.4.0',
      previousCommit: 'abcdef1',
      newCommit: '1234567',
      installMode: 'git-link',
      needsRestart: true,
      refreshedServers: ['agy-prism-suite_prism'],
      message: '强制更新完成：v0.3.0 → v0.4.0',
      steps: ['已将本地 2 项未提交改动自动备份至 git stash：stash@{0} (9876543)']
    },
    esc,
    fmtTime: () => '12:00',
    uiText
  });
  assert.match(forcedOkHtml, /ps-update-backup-hint/);
  assert.match(forcedOkHtml, /stash@\{0\} \(9876543\)/);
});

test('MCP 端到端：app_plugin_update 权限可见性、渠道持久化与非法外链安全拦截', async () => {
  const dir = makeTempDir('agy-prism-mcp-update-');
  const mcp = startMcp(dir);
  try {
    const init = await mcp.rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0' }
    });
    assert.ok(init.result);

    const tools = await mcp.rpc('tools/list', {});
    const updateTool = (tools.result?.tools || []).find((t) => t.name === 'app_plugin_update');
    assert.ok(updateTool, '应注册 app_plugin_update 内部视图工具');
    assert.deepEqual(updateTool._meta?.ui?.visibility, ['app']);
    assert.equal(updateTool.inputSchema?.properties?.force?.type, 'boolean', 'app_plugin_update 应支持 force 布尔参数');

    // 只读查询状态（零网络请求）
    const statusRes = await mcp.rpc('tools/call', {
      name: 'app_plugin_update',
      arguments: { action: 'status' }
    });
    assert.equal(statusRes.result?.structuredContent?.ok, true);
    assert.equal(statusRes.result?.structuredContent?.state?.repoUrl, 'https://github.com/superzzz123/agy-prism-suite');

    // 切换并持久化更新渠道
    const chRes = await mcp.rpc('tools/call', {
      name: 'app_plugin_update',
      arguments: { action: 'set_channel', channel: 'main' }
    });
    assert.equal(chRes.result?.structuredContent?.ok, true);
    assert.equal(chRes.result?.structuredContent?.channel, 'main');
    assert.equal(chRes.result?.structuredContent?.settings?.updates?.channel, 'main');

    // 非法外部链接必须拦截
    const badLink = await mcp.rpc('tools/call', {
      name: 'app_plugin_update',
      arguments: { action: 'open_url', url: 'https://evil.example.com/phish' }
    });
    assert.equal(badLink.result?.isError, true);
    assert.match(badLink.result?.structuredContent?.message || '', /安全拦截/);
  } finally {
    mcp.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
