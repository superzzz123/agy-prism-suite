import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as esbuild from 'esbuild';

process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
process.env.AGY_PRISM_NO_AUTO_RELAUNCH = '1';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function loadModules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-f3-wt-mod-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/core/git-worktree.ts'),
      join(repoRoot, 'src/core/sqlite-analytics.ts'),
      join(repoRoot, 'src/core/taxonomy-project-resolver.ts'),
      join(repoRoot, 'src/core/file-preview-service.ts'),
      join(repoRoot, 'src/core/cache-cleaner.ts'),
      join(repoRoot, 'src/cdp-layer/sidecar.ts')
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    gitWt: await import(pathToFileURL(join(outDir, 'core/git-worktree.mjs')).href),
    analytics: await import(pathToFileURL(join(outDir, 'core/sqlite-analytics.mjs')).href),
    resolver: await import(pathToFileURL(join(outDir, 'core/taxonomy-project-resolver.mjs')).href),
    preview: await import(pathToFileURL(join(outDir, 'core/file-preview-service.mjs')).href),
    cleaner: await import(pathToFileURL(join(outDir, 'core/cache-cleaner.mjs')).href),
    sidecar: await import(pathToFileURL(join(outDir, 'cdp-layer/sidecar.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

function runGit(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com'
    }
  });
}

test('F3 Git Worktree 主仓自动归并、文件路由与主仓对比、.db 保护与孤儿 Worktree 安全清理', async () => {
  const mods = await loadModules();
  const cacheParent = join(repoRoot, 'node_modules', '.cache');
  mkdirSync(cacheParent, { recursive: true });
  const sandbox = realpathSync(mkdtempSync(join(cacheParent, 'f3-wt-box-')));
  const agyDir = join(sandbox, 'antigravity');
  const managedWorktreesDir = join(agyDir, 'worktrees');
  const mainRepo = join(sandbox, 'main-app');
  const activeWt = join(sandbox, 'wt-active');
  const manualOutsideWt = join(sandbox, 'wt-manual-outside');
  const cleanOrphanWt = join(managedWorktreesDir, 'wt-orphan-clean');
  const dirtyOrphanWt = join(managedWorktreesDir, 'wt-orphan-dirty');
  const ignoredAssetWt = join(managedWorktreesDir, 'wt-orphan-env');
  const detachedCommitWt = join(managedWorktreesDir, 'wt-orphan-detached');
  const offlineManualWt = join(sandbox, 'wt-offline-drive');
  const dataDir = join(sandbox, 'plugin-data');
  mkdirSync(mainRepo, { recursive: true });
  mkdirSync(join(agyDir, 'conversations'), { recursive: true });
  mkdirSync(join(agyDir, 'brain'), { recursive: true });
  mkdirSync(managedWorktreesDir, { recursive: true });
  mkdirSync(dataDir, { recursive: true });

  const prevHome = process.env.HOME;
  const prevUserProfile = process.env.USERPROFILE;
  try {
    // 1. 构建真实主仓库 + 活跃/手工/托管孤儿 Worktree
    runGit(mainRepo, ['init', '-b', 'main']);
    writeFileSync(join(mainRepo, '.gitignore'), '.env\n*.sqlite\n', 'utf8');
    writeFileSync(join(mainRepo, 'app.ts'), 'export const mode = "main";\n', 'utf8');
    runGit(mainRepo, ['add', '.']);
    runGit(mainRepo, ['commit', '-m', 'init']);

    runGit(mainRepo, ['worktree', 'add', '-b', 'feat/fork-active', activeWt]);
    runGit(mainRepo, ['worktree', 'add', '-b', 'feat/manual-outside', manualOutsideWt]);
    runGit(mainRepo, ['worktree', 'add', '-b', 'feat/orphan-clean', cleanOrphanWt]);
    runGit(mainRepo, ['worktree', 'add', '-b', 'feat/orphan-dirty', dirtyOrphanWt]);
    runGit(mainRepo, ['worktree', 'add', '-b', 'feat/orphan-env', ignoredAssetWt]);
    runGit(mainRepo, ['worktree', 'add', '--detach', detachedCommitWt]);
    runGit(mainRepo, ['worktree', 'add', '-b', 'feat/offline-drive', offlineManualWt]);
    // 模拟外接盘/加密卷未连接：仅目录暂时不可见，但主仓 .git/worktrees 注册表元数据仍在
    rmSync(offlineManualWt, { recursive: true, force: true });

    // 在活跃 Worktree 修改同名文件，以便验证精准路由与主仓对比
    writeFileSync(join(activeWt, 'app.ts'), 'export const mode = "worktree-fork";\n', 'utf8');
    // 在脏孤儿 Worktree 制造未提交修改
    writeFileSync(join(dirtyOrphanWt, 'untracked.txt'), 'unsaved work\n', 'utf8');
    // 在含 gitignored 本地资产的孤儿 Worktree 放入 .env
    writeFileSync(join(ignoredAssetWt, '.env'), 'SECRET_KEY=keep-me\n', 'utf8');
    // 在 detached HEAD 孤儿 Worktree 制造一个未被任何分支/标签引用的独有本地提交
    writeFileSync(join(detachedCommitWt, 'app.ts'), 'export const mode = "detached-only-commit";\n', 'utf8');
    runGit(detachedCommitWt, ['add', 'app.ts']);
    runGit(detachedCommitWt, ['commit', '-m', 'detached local commit']);

    // 验证只读 Worktree 探测
    const mainInfo = mods.gitWt.resolveGitWorktreeInfo(mainRepo);
    assert.equal(mainInfo?.isGitRepo, true);
    assert.equal(mainInfo?.isWorktree, false);
    assert.equal(mainInfo?.branch, 'main');

    const wtInfo = mods.gitWt.resolveGitWorktreeInfo(activeWt);
    assert.equal(wtInfo?.isGitRepo, true);
    assert.equal(wtInfo?.isWorktree, true);
    assert.equal(wtInfo?.branch, 'feat/fork-active');
    assert.equal(wtInfo?.mainRepoPath, mainRepo);

    // 2. 写入 conversation_summaries.db：主仓会话 + Worktree Fork 会话（无独立 project_id，检验归并）
    const projectUuid = '12345678-1234-4123-8123-1234567890ab';
    const mainCid = 'aaaaaaaa-1111-4111-8111-111111111111';
    const wtCid = 'bbbbbbbb-2222-4222-8222-222222222222';
    const dbOnlyCid = 'cccccccc-3333-4333-8333-333333333333';

    const summaryDb = new DatabaseSync(join(agyDir, 'conversation_summaries.db'));
    summaryDb.exec(`
      CREATE TABLE conversation_summaries (
        conversation_id TEXT PRIMARY KEY,
        title TEXT,
        last_modified_time TEXT,
        step_count INTEGER,
        parent_conversation_id TEXT,
        project_id TEXT,
        workspace_uris TEXT,
        raw_summary BLOB
      );
    `);
    summaryDb.prepare(`INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`).run(
      mainCid, '主仓任务', new Date(Date.now() - 10_000).toISOString(), 8, '', projectUuid, JSON.stringify([pathToFileURL(mainRepo).href])
    );
    summaryDb.prepare(`INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`).run(
      wtCid, 'Worktree 分支任务', new Date().toISOString(), 10, '', '', JSON.stringify([pathToFileURL(activeWt).href])
    );
    summaryDb.close();

    // 额外创建一个仅在 conversations/<cid>.db 存在的新会话 + 超龄 brain/<cid> 验证 .db 补扫保护
    writeFileSync(join(agyDir, 'conversations', `${dbOnlyCid}.db`), 'stub-db');
    const dbOnlyBrain = join(agyDir, 'brain', dbOnlyCid);
    mkdirSync(dbOnlyBrain, { recursive: true });
    writeFileSync(join(dbOnlyBrain, 'plan.md'), 'active brain');
    const oldDate = new Date(Date.now() - 20 * 86400_000);
    utimesSync(join(dbOnlyBrain, 'plan.md'), oldDate, oldDate);
    utimesSync(dbOnlyBrain, oldDate, oldDate);

    // 验证 SqliteAnalyticsService + ProjectIdentityIndex 主仓归并
    const analytics = new mods.analytics.SqliteAnalyticsService(agyDir, dataDir);
    const summaries = analytics.readSummariesMap();
    const wtSummary = summaries.get(wtCid);
    assert.equal(wtSummary?.worktreePath, activeWt);
    assert.equal(wtSummary?.worktreeBranch, 'feat/fork-active');
    assert.equal(wtSummary?.mainRepoPath, mainRepo);
    assert.equal(wtSummary?.projectLabel, 'main-app', 'Worktree 会话不应以临时工作树名分裂项目名');

    const recentWs = analytics.listRecentWorkspaces(10);
    assert.equal(recentWs.length, 1, 'Worktree 应归并至主仓，不污染最近工作区列表');
    assert.equal(recentWs[0].path, mainRepo);

    assert.equal(analytics.resolveSessionWorkspaceDir(wtCid), activeWt, '单会话解析必须保留真实 Worktree 目录用于文件路由');

    const sessions = [
      { conversationId: mainCid, projectId: projectUuid, workspace: 'main-app' },
      { conversationId: wtCid, projectId: '', workspace: activeWt }
    ];
    const index = mods.resolver.collectProjectIdentityIndex(summaries, sessions);
    assert.equal(sessions[1].projectKey, projectUuid, 'Worktree 会话应自动归并到主仓官方项目 UUID');
    assert.equal(index.projectAliases[activeWt], projectUuid);

    // 3. 验证 buildFileQuickLook Worktree 信息与主仓同名文件对比
    const ql = await mods.preview.buildFileQuickLook(activeWt, 'app.ts', { mode: 'diff', compareWithMain: true });
    assert.equal(ql.ok, true);
    assert.equal(ql.worktree?.isWorktree, true);
    assert.equal(ql.worktree?.branch, 'feat/fork-active');
    assert.equal(ql.worktree?.mainFileExists, true);
    assert.equal(ql.gitDiff?.source, 'worktree_vs_main');
    assert.equal(ql.gitDiff?.changed, true);
    assert.match(ql.gitDiff?.unifiedDiff || '', /worktree-fork/);

    // 4. 验证 sidecar file_quicklook 透传 conversationId 后精准命中 Worktree 文件而非主仓旧文件
    const sent = [];
    const ctx = {
      docGen: 'doc-wt',
      mainContextId: 1,
      getCurrentDocument: () => ({ docGen: 'doc-wt', mainContextId: 1 }),
      send: (_method, params) => { sent.push(params?.expression || ''); return 1; },
      dataDir,
      analyticsService: analytics
    };
    await mods.sidecar.dispatchLayer2BridgeMessage(
      { docGen: 'doc-wt', requestId: 'req-wt-1', type: 'file_quicklook', relPath: 'app.ts', conversationId: wtCid, mode: 'source' },
      ctx
    );
    const joined = sent.join('\n');
    assert.match(joined, /worktree-fork/, '携带 Worktree conversationId 的相对路径快览必须命中该 Worktree 内文件');

    // 5. 验证 cache-cleaner：.db 活跃保护 + 托管孤儿 Worktree 边界与资产保护（绝不误扫手工/ignored/detached/全局 prune）
    for (const dir of [manualOutsideWt, cleanOrphanWt, dirtyOrphanWt, ignoredAssetWt, detachedCommitWt]) {
      utimesSync(dir, oldDate, oldDate);
      utimesSync(join(dir, 'app.ts'), oldDate, oldDate);
      if (existsSync(join(dir, '.gitignore'))) utimesSync(join(dir, '.gitignore'), oldDate, oldDate);
    }
    utimesSync(join(dirtyOrphanWt, 'untracked.txt'), oldDate, oldDate);
    utimesSync(join(ignoredAssetWt, '.env'), oldDate, oldDate);

    const scan = mods.cleaner.scanStorageWaste({
      antigravityDir: agyDir,
      dataDir,
      electronUserDataDir: '',
      orphanDays: 14
    });
    assert.equal(scan.ok, true);
    assert.equal(
      scan.items.some((item) => item.category === 'orphan_brain' && item.relPath.includes(dbOnlyCid)),
      false,
      '仅存在 conversations/<cid>.db 的活跃会话 brain/ 不得误判为孤儿'
    );
    const wtItems = scan.items.filter((item) => item.category === 'orphan_worktree');
    assert.equal(
      wtItems.some((item) => item.relPath.includes('wt-manual-outside')),
      false,
      '托管 worktrees/ 目录外的用户手工 Worktree 绝不可入榜'
    );
    assert.equal(wtItems.length, 4, '应仅检出托管目录内的 4 个孤儿 Worktree');
    const cleanItem = wtItems.find((item) => item.relPath.includes('wt-orphan-clean'));
    const dirtyItem = wtItems.find((item) => item.relPath.includes('wt-orphan-dirty'));
    const envItem = wtItems.find((item) => item.relPath.includes('wt-orphan-env'));
    const detachedItem = wtItems.find((item) => item.relPath.includes('wt-orphan-detached'));
    assert.ok(cleanItem && cleanItem.safeToClean === true, '干净托管孤儿 Worktree 应允许受控清理');
    assert.ok(dirtyItem && dirtyItem.safeToClean === false, '有未提交改动的孤儿 Worktree 必须锁定禁止清理');
    assert.equal(dirtyItem.worktreeMeta?.dirty, true);
    assert.ok(envItem && envItem.safeToClean === false, '含 .env 等 gitignored 资产的 Worktree 必须锁定禁止清理');
    assert.equal(envItem.worktreeMeta?.ignoredCount, 1);
    assert.ok(detachedItem && detachedItem.safeToClean === false, '含 detached HEAD 独有本地提交的 Worktree 必须锁定禁止清理');
    assert.equal(detachedItem.worktreeMeta?.detachedCommitCount, 1);

    // 底层直接调用带 managedRoot 也必须拒绝移除托管目录外的手工 Worktree
    const rejectOutside = mods.gitWt.removeOrphanWorktreeSafe(mainRepo, manualOutsideWt, { managedRoot: managedWorktreesDir });
    assert.equal(rejectOutside.ok, false, 'removeOrphanWorktreeSafe(managedRoot) 必须拒绝托管外手工 Worktree');
    assert.equal(existsSync(manualOutsideWt), true);

    // 尝试清理全部 4 项：脏/.env/detached 全部被保护跳过，仅干净托管孤儿移除成功
    const cleanRes = mods.cleaner.cleanStorageItems([cleanItem.id, dirtyItem.id, envItem.id, detachedItem.id], {
      antigravityDir: agyDir,
      dataDir,
      electronUserDataDir: '',
      orphanDays: 14
    });
    assert.deepEqual(cleanRes.cleanedIds, [cleanItem.id]);
    assert.equal(cleanRes.skipped.some((s) => s.id === dirtyItem.id), true);
    assert.equal(cleanRes.skipped.some((s) => s.id === envItem.id), true);
    assert.equal(cleanRes.skipped.some((s) => s.id === detachedItem.id), true);
    assert.equal(existsSync(cleanOrphanWt), false, '干净托管孤儿 Worktree 应被 git worktree remove 移除');
    assert.equal(existsSync(dirtyOrphanWt), true, '脏孤儿 Worktree 绝不可被删除');
    assert.equal(existsSync(join(ignoredAssetWt, '.env')), true, 'gitignored 的 .env 本地资产绝不可被删除');
    assert.equal(existsSync(detachedCommitWt), true, '含 detached HEAD 独有本地提交的 Worktree 绝不可被删除');
    assert.equal(existsSync(manualOutsideWt), true, '用户手工 Worktree 绝不可被删除');
    const remainingWts = mods.gitWt.listGitWorktrees(mainRepo);
    assert.equal(
      remainingWts.some((entry) => entry.path === cleanOrphanWt),
      false,
      '主仓 Git Worktree 注册表应已同步注销干净孤儿'
    );
    assert.equal(
      remainingWts.some((entry) => entry.path === offlineManualWt),
      true,
      '清理单个托管孤儿绝不可执行全局 git worktree prune 误毁离线/外接盘手工 Worktree 注册表'
    );
  } finally {
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    if (prevUserProfile === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUserProfile;
    rmSync(sandbox, { recursive: true, force: true });
    mods.cleanup();
  }
});
