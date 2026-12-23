import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function loadSelfUpdate() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-self-update-redirect-'));
  await esbuild.build({
    entryPoints: [join(repoRoot, 'src/core/self-update.ts')],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    mod: await import(pathToFileURL(join(outDir, 'self-update.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

test('GitHub 非 API 降级：releases/latest 302 Location 解析与白名单安全校验', async () => {
  const { mod, cleanup } = await loadSelfUpdate();
  try {
    const repo = mod.parseGitHubRepoUrl('https://github.com/superzzz123/agy-prism-suite');
    const base = `${repo.releasesUrl}/latest`;

    const abs = mod.parseReleaseTagFromRedirectLocation(
      'https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.7.0',
      base,
      repo
    );
    assert.deepEqual(abs, {
      tag: 'v0.7.0',
      version: '0.7.0',
      releaseUrl: 'https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.7.0'
    });

    // 支持相对 Location 跳转
    const rel = mod.parseReleaseTagFromRedirectLocation(
      '/superzzz123/agy-prism-suite/releases/tag/v0.7.1',
      base,
      repo
    );
    assert.equal(rel?.version, '0.7.1');

    // 拒绝预发布版、跨仓跳转与非白名单恶意域名
    assert.equal(
      mod.parseReleaseTagFromRedirectLocation('https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.8.0-beta.1', base, repo),
      null
    );
    assert.equal(
      mod.parseReleaseTagFromRedirectLocation('https://github.com/evil/other-repo/releases/tag/v9.9.9', base, repo),
      null
    );
    assert.equal(
      mod.parseReleaseTagFromRedirectLocation('https://evil.example.com/superzzz123/agy-prism-suite/releases/tag/v9.9.9', base, repo),
      null
    );
  } finally {
    cleanup();
  }
});

test('GitHub API 403 限流且 releases.atom 故障时，无缝降级至 releases/latest 302 + raw CHANGELOG.md', async () => {
  const { mod, cleanup } = await loadSelfUpdate();
  const pluginDir = mkdtempSync(join(tmpdir(), 'agy-plugin-redirect-test-'));
  try {
    writeFileSync(join(pluginDir, 'plugin.json'), JSON.stringify({ name: 'agy-prism-suite', version: '0.6.0' }));
    writeFileSync(join(pluginDir, 'package.json'), JSON.stringify({ name: 'agy-prism-suite', version: '0.6.0' }));

    const calls = [];
    const fakeFetch = async (url, init = {}) => {
      const u = String(url);
      calls.push(`${init.method || 'GET'} ${u}`);
      if (u.startsWith('https://api.github.com/')) {
        return new Response(JSON.stringify({ message: 'API rate limit exceeded' }), { status: 403 });
      }
      if (u.endsWith('/releases.atom')) {
        return new Response('service unavailable', { status: 503 });
      }
      if (u.endsWith('/releases/latest')) {
        // 模拟 HEAD 返回 405 时自动退回 GET 并拿到 302 Location
        if (init.method === 'HEAD') return new Response(null, { status: 405 });
        return new Response(null, {
          status: 302,
          headers: { location: 'https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.7.0' }
        });
      }
      if (u.includes('raw.githubusercontent.com') && u.endsWith('/v0.7.0/CHANGELOG.md')) {
        return new Response('## [0.7.0] - 2026-12-23\n- 新增原生 /theme 导出\n- 合并新旧 Gemini 模型名\n', { status: 200 });
      }
      return new Response('not found', { status: 404 });
    };

    const res = await mod.checkPluginUpdate(pluginDir, {
      channel: 'release',
      repoUrl: 'https://github.com/superzzz123/agy-prism-suite',
      deps: {
        fetchImpl: fakeFetch,
        execGit: async () => { throw new Error('git unavailable'); }
      }
    });

    assert.equal(res.ok, true);
    assert.equal(res.latestVersion, '0.7.0');
    assert.equal(res.latestTag, 'v0.7.0');
    assert.equal(res.hasUpdate, true);
    assert.equal(res.notesSource, 'changelog');
    assert.equal(res.entries.length, 1);
    assert.match(res.fallbackNotice || '', /releases\/latest/);
    assert.ok(res.assetUrl?.includes('/v0.7.0/agy-prism-suite-v0.7.0-runtime.tar.gz'));
    assert.ok(calls.some((c) => c.startsWith('HEAD ') && c.endsWith('/releases/latest')));
    assert.ok(calls.some((c) => c.startsWith('GET ') && c.endsWith('/releases/latest')));
  } finally {
    rmSync(pluginDir, { recursive: true, force: true });
    cleanup();
  }
});
