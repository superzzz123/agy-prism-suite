import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
process.env.AGY_PRISM_NO_AUTO_RELAUNCH = '1';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function loadSidecar() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-git-capsule-'));
  await esbuild.build({
    entryPoints: [join(repoRoot, 'src/cdp-layer/sidecar.ts')],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    sidecar: await import(pathToFileURL(join(outDir, 'sidecar.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

test('输入框底栏 Git 分支与 Worktree 胶囊：识别主仓分支、linked worktree 及非 Git 目录', async () => {
  const { sidecar, cleanup } = await loadSidecar();
  const baseDir = mkdtempSync(join(tmpdir(), 'agy-git-wt-test-'));
  const mainRepo = join(baseDir, 'demo-repo');
  const wtDir = join(baseDir, 'demo-wt-feat');
  const plainDir = join(baseDir, 'not-a-repo');
  try {
    mkdirSync(mainRepo, { recursive: true });
    mkdirSync(plainDir, { recursive: true });
    const gitEnv = {
      ...process.env,
      GIT_AUTHOR_NAME: 'test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'test',
      GIT_COMMITTER_EMAIL: 'test@example.com'
    };
    execFileSync('git', ['init', '-b', 'main'], { cwd: mainRepo, env: gitEnv, stdio: 'ignore' });
    writeFileSync(join(mainRepo, 'README.md'), 'hello\n');
    execFileSync('git', ['add', 'README.md'], { cwd: mainRepo, env: gitEnv, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: mainRepo, env: gitEnv, stdio: 'ignore' });
    execFileSync('git', ['worktree', 'add', '-b', 'feat/capsule', wtDir], { cwd: mainRepo, env: gitEnv, stdio: 'ignore' });

    const mainCtx = sidecar.buildSessionGitContext(mainRepo);
    assert.ok(mainCtx, '主仓应返回 gitContext');
    assert.equal(mainCtx.branch, 'main');
    assert.equal(mainCtx.isWorktree, false);
    assert.equal(mainCtx.repoName, 'demo-repo');

    const wtCtx = sidecar.buildSessionGitContext(wtDir);
    assert.ok(wtCtx, 'linked worktree 应返回 gitContext');
    assert.equal(wtCtx.branch, 'feat/capsule');
    assert.equal(wtCtx.isWorktree, true);
    assert.equal(wtCtx.repoName, 'demo-repo');
    assert.ok(wtCtx.worktreeName, 'worktree 应带 worktreeName');

    assert.equal(sidecar.buildSessionGitContext(plainDir), null, '非 Git 目录应返回 null');
    assert.equal(sidecar.buildSessionGitContext(null), null);

    // 验证前端注入脚本接线包含 .unit-git、WT 徽标、左键复制分支与 Shift+点击复制路径
    const clientSrc = readFileSync(join(repoRoot, 'src/cdp-layer/injected-client.ts'), 'utf8');
    assert.match(clientSrc, /class="unit unit-git"/);
    assert.match(clientSrc, /class="git-wt-badge"/);
    assert.match(clientSrc, /type:\s*'copy_clipboard_text'/);
    assert.match(clientSrc, /已复制分支名/);
    assert.match(clientSrc, /已复制工作区路径/);
  } finally {
    rmSync(baseDir, { recursive: true, force: true });
    cleanup();
  }
});
