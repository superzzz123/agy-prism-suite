import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
process.env.AGY_PRISM_NO_AUTO_RELAUNCH = '1';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 'tester',
  GIT_AUTHOR_EMAIL: 'tester@example.com',
  GIT_COMMITTER_NAME: 'tester',
  GIT_COMMITTER_EMAIL: 'tester@example.com',
  GIT_TERMINAL_PROMPT: '0'
};

function runGit(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...args], {
    env: GIT_ENV,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim();
}

function initRepoWithCommit(dir, branch = 'main', fileName = 'app.txt', content = 'v1\n') {
  mkdirSync(dir, { recursive: true });
  runGit(dir, ['init', '-b', branch]);
  writeFileSync(join(dir, fileName), content);
  runGit(dir, ['add', fileName]);
  runGit(dir, ['commit', '-m', `init ${branch}`]);
}

async function buildModules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-branch-switcher-test-'));
  await esbuild.build({
    entryPoints: {
      gitWorktree: join(repoRoot, 'src/core/git-worktree.ts'),
      sidecar: join(repoRoot, 'src/cdp-layer/sidecar.ts'),
      popoverViews: join(repoRoot, 'src/cdp-layer/popover-views.ts')
    },
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    external: ['node:sqlite'],
    outExtension: { '.js': '.mjs' }
  });
  const load = (name) => import(pathToFileURL(join(outDir, `${name}.mjs`)).href);
  return {
    gitWorktree: await load('gitWorktree'),
    sidecar: await load('sidecar'),
    popoverViews: await load('popoverViews'),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

let mods;
test.before(async () => {
  mods = await buildModules();
});
test.after(() => {
  mods?.cleanup();
});

test('核心 Git 分支检索、安全切换、远端跟踪、Worktree 占用、冲突自动暂存与 fetch 同步', async () => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'agy-git-br-core-')));
  try {
    const originBare = join(base, 'origin.git');
    const repo = join(base, 'work-repo');
    const secondClone = join(base, 'second-clone');
    const wtDir = join(base, 'work-wt-held');

    mkdirSync(originBare, { recursive: true });
    runGit(originBare, ['init', '--bare', '-b', 'main']);

    initRepoWithCommit(repo, 'main', 'app.txt', 'main-base\n');
    runGit(repo, ['remote', 'add', 'origin', originBare]);
    runGit(repo, ['push', '-u', 'origin', 'main']);

    // 远端独有分支 feat/remote-only（随后删除本地分支，仅保留远端引用）
    runGit(repo, ['switch', '-c', 'feat/remote-only']);
    writeFileSync(join(repo, 'remote.txt'), 'from remote\n');
    runGit(repo, ['add', 'remote.txt']);
    runGit(repo, ['commit', '-m', 'add remote-only feature']);
    runGit(repo, ['push', '-u', 'origin', 'feat/remote-only']);
    runGit(repo, ['switch', 'main']);
    runGit(repo, ['branch', '-D', 'feat/remote-only']);

    // 本地分支 feat/conflict 修改同一个 app.txt，用于验证冲突检测与安全暂存切换
    runGit(repo, ['switch', '-c', 'feat/conflict']);
    writeFileSync(join(repo, 'app.txt'), 'conflict-branch-version\n');
    runGit(repo, ['add', 'app.txt']);
    runGit(repo, ['commit', '-m', 'modify app.txt on feat/conflict']);
    runGit(repo, ['switch', 'main']);

    // 在 main 上制造领先上游 1 个提交，同时注册一个占用分支 wt/held 的 Worktree
    writeFileSync(join(repo, 'ahead.txt'), 'ahead 1\n');
    runGit(repo, ['add', 'ahead.txt']);
    runGit(repo, ['commit', '-m', 'local ahead commit']);
    runGit(repo, ['worktree', 'add', '-b', 'wt/held', wtDir]);

    // 1. 列出分支：验证本地/远端分组、ahead 计数、跳过 origin/HEAD、标注 Worktree 占用
    const listed = await mods.gitWorktree.listGitBranches(repo);
    assert.equal(listed.ok, true);
    assert.equal(listed.currentBranch, 'main');
    assert.equal(listed.isDetached, false);
    assert.deepEqual(listed.remotes, ['origin']);
    assert.equal(listed.status.dirty, false);
    assert.equal(listed.branches[0].name, 'main');
    assert.equal(listed.branches[0].isCurrent, true);
    assert.equal(listed.branches[0].ahead, 1);
    assert.equal(listed.branches[0].upstream, 'origin/main');
    assert.equal(listed.branches.some((b) => b.name.endsWith('/HEAD')), false, '不应列出 origin/HEAD 符号引用');

    const remoteOnly = listed.branches.find((b) => b.kind === 'remote' && b.localBranchName === 'feat/remote-only');
    assert.ok(remoteOnly, '应包含远端独有分支 origin/feat/remote-only');
    assert.equal(remoteOnly.remoteName, 'origin');
    assert.equal(remoteOnly.hasLocalBranch, false);

    const heldBranch = listed.branches.find((b) => b.kind === 'local' && b.name === 'wt/held');
    assert.ok(heldBranch, '应包含本地分支 wt/held');
    assert.equal(heldBranch.occupiedByWorktreePath, wtDir);

    // 2. 拒绝非法分支名与参数注入
    const badFlag = await mods.gitWorktree.switchGitBranch({ repoPath: repo, target: '-f', kind: 'create' });
    assert.equal(badFlag.ok, false);
    assert.equal(badFlag.code, 'invalid_branch_name');

    // 3. 拒绝切换至已被其他 Worktree 占用的分支
    const heldRes = await mods.gitWorktree.switchGitBranch({ repoPath: repo, target: 'wt/held', kind: 'local' });
    assert.equal(heldRes.ok, false);
    assert.equal(heldRes.code, 'worktree_occupied');
    assert.equal(heldRes.worktreePath, wtDir);

    // 4. 检出远端分支并自动建立本地跟踪
    const checkoutRemote = await mods.gitWorktree.switchGitBranch({
      repoPath: repo,
      target: 'origin/feat/remote-only',
      kind: 'remote'
    });
    assert.equal(checkoutRemote.ok, true);
    assert.equal(checkoutRemote.branch, 'feat/remote-only');
    assert.equal(checkoutRemote.created, true);
    assert.equal(checkoutRemote.trackedRemote, 'origin/feat/remote-only');
    assert.equal(runGit(repo, ['rev-parse', '--abbrev-ref', 'HEAD']), 'feat/remote-only');

    // 5. 同分支再次切换返回 already_current
    const sameRes = await mods.gitWorktree.switchGitBranch({
      repoPath: repo,
      target: 'feat/remote-only',
      kind: 'local'
    });
    assert.equal(sameRes.ok, true);
    assert.equal(sameRes.code, 'already_current');

    // 6. 新建并切换本地分支，重复新建拦截 branch_exists
    const createdRes = await mods.gitWorktree.switchGitBranch({
      repoPath: repo,
      target: 'feat/new-ui',
      kind: 'create'
    });
    assert.equal(createdRes.ok, true);
    assert.equal(createdRes.created, true);
    assert.equal(runGit(repo, ['rev-parse', '--abbrev-ref', 'HEAD']), 'feat/new-ui');

    const dupCreate = await mods.gitWorktree.switchGitBranch({
      repoPath: repo,
      target: 'feat/new-ui',
      kind: 'create'
    });
    assert.equal(dupCreate.ok, false);
    assert.equal(dupCreate.code, 'branch_exists');

    // 7. 未提交冲突检测与安全 autoStash 切换
    writeFileSync(join(repo, 'app.txt'), 'uncommitted-local-edit\n');
    const conflictRes = await mods.gitWorktree.switchGitBranch({
      repoPath: repo,
      target: 'feat/conflict',
      kind: 'local'
    });
    assert.equal(conflictRes.ok, false);
    assert.equal(conflictRes.code, 'dirty_conflict');
    assert.ok(conflictRes.conflictFiles?.includes('app.txt'), '冲突列表应精确包含 app.txt');
    assert.equal(readFileSync(join(repo, 'app.txt'), 'utf8'), 'uncommitted-local-edit\n', '失败时绝不破坏用户未提交修改');

    const stashedRes = await mods.gitWorktree.switchGitBranch({
      repoPath: repo,
      target: 'feat/conflict',
      kind: 'local',
      autoStash: true
    });
    assert.equal(stashedRes.ok, true);
    assert.equal(stashedRes.stashed, true);
    assert.equal(stashedRes.branch, 'feat/conflict');
    assert.match(runGit(repo, ['stash', 'list']), /agy-prism-auto-stash/);

    // 8. 检测到进行中的 Merge 时禁止切换分支
    const mergeHeadFile = join(repo, '.git', 'MERGE_HEAD');
    writeFileSync(mergeHeadFile, `${runGit(repo, ['rev-parse', 'HEAD'])}\n`);
    try {
      const duringMerge = await mods.gitWorktree.listGitBranches(repo);
      assert.equal(duringMerge.status.inProgressOp, 'merge');
      const blockedMerge = await mods.gitWorktree.switchGitBranch({
        repoPath: repo,
        target: 'main',
        kind: 'local'
      });
      assert.equal(blockedMerge.ok, false);
      assert.equal(blockedMerge.code, 'operation_in_progress');
    } finally {
      rmSync(mergeHeadFile, { force: true });
    }

    // 9. fetchGitRemotes 拉取新远端分支并自动 prune 已删远端分支
    execFileSync('git', ['clone', originBare, secondClone], { env: GIT_ENV, stdio: 'ignore' });
    runGit(secondClone, ['switch', '-c', 'release/v9']);
    writeFileSync(join(secondClone, 'v9.txt'), 'v9\n');
    runGit(secondClone, ['add', 'v9.txt']);
    runGit(secondClone, ['commit', '-m', 'release v9']);
    runGit(secondClone, ['push', '-u', 'origin', 'release/v9']);
    runGit(secondClone, ['push', 'origin', '--delete', 'feat/remote-only']);

    const fetchRes = await mods.gitWorktree.fetchGitRemotes(repo);
    assert.equal(fetchRes.ok, true);
    const afterFetch = await mods.gitWorktree.listGitBranches(repo);
    assert.ok(afterFetch.branches.some((b) => b.kind === 'remote' && b.localBranchName === 'release/v9'));
    assert.equal(
      afterFetch.branches.some((b) => b.kind === 'remote' && b.localBranchName === 'feat/remote-only'),
      false,
      '--prune 应清理远端已删除分支'
    );
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('Sidecar 桥接路径授权边界、防上层仓库越权及切分支即时刷新遥测', async () => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'agy-git-br-bridge-')));
  const dataDir = join(base, 'data');
  const hubDir = join(base, 'authorized-hub');
  const subRepo = join(hubDir, 'svc-billing');
  const outsideRepo = join(base, 'outside-secret');
  const outerRepo = join(base, 'unauth-outer-repo');
  const allowedSubDir = join(outerRepo, 'sub-pkg');

  mkdirSync(dataDir, { recursive: true });
  initRepoWithCommit(subRepo, 'main');
  runGit(subRepo, ['branch', 'feat/pay']);
  initRepoWithCommit(outsideRepo, 'main');
  initRepoWithCommit(outerRepo, 'main');
  mkdirSync(allowedSubDir, { recursive: true });

  const sent = [];
  let telemetryPushes = 0;
  const fakeAnalytics = {
    resolveSessionWorkspaceDirs: () => ({ dirs: [hubDir, allowedSubDir] }),
    resolveSessionWorkspaceDir: () => hubDir,
    listRecentWorkspaces: () => []
  };
  const ctx = {
    docGen: 'doc-br',
    mainContextId: 1,
    dataDir,
    projectsDir: null,
    analyticsService: fakeAnalytics,
    getCurrentDocument: () => ({ docGen: 'doc-br', mainContextId: 1 }),
    pushTelemetry: async () => {
      telemetryPushes += 1;
    },
    send: (method, params) => {
      sent.push({ method, params });
      return sent.length;
    }
  };

  const extractLastReply = () => {
    const expr = String(sent[sent.length - 1]?.params?.expression || '');
    const m = expr.match(/window\.__agyPrismLayer2RunAction\?\.\((.*)\)$/);
    assert.ok(m, `未找到桥接回包：${expr}`);
    return JSON.parse(m[1]);
  };

  try {
    // 1. 授权汇总目录下的子仓库可以正常列分支与切换分支，且触发 pushTelemetry
    await mods.sidecar.dispatchLayer2BridgeMessage(
      { docGen: 'doc-br', type: 'git_list_branches', requestId: 'r1', repoPath: subRepo },
      ctx
    );
    const listReply = extractLastReply();
    assert.equal(listReply.type, 'git_list_branches_result');
    assert.equal(listReply.ok, true);
    assert.equal(listReply.currentBranch, 'main');

    await mods.sidecar.dispatchLayer2BridgeMessage(
      { docGen: 'doc-br', type: 'git_switch_branch', requestId: 'r2', repoPath: subRepo, target: 'feat/pay', kind: 'local' },
      ctx
    );
    const swReply = extractLastReply();
    assert.equal(swReply.type, 'git_switch_branch_result');
    assert.equal(swReply.ok, true);
    assert.equal(swReply.branch, 'feat/pay');
    assert.equal(swReply.branchList?.currentBranch, 'feat/pay');
    assert.equal(telemetryPushes, 1, '切分支成功后应立即触发 pushTelemetry 刷新底栏');

    // 2. 越权目录必须被拦截
    await mods.sidecar.dispatchLayer2BridgeMessage(
      { docGen: 'doc-br', type: 'git_switch_branch', requestId: 'r3', repoPath: outsideRepo, target: 'main', kind: 'local' },
      ctx
    );
    const deniedReply = extractLastReply();
    assert.equal(deniedReply.ok, false);
    assert.equal(deniedReply.code, 'unauthorized');
    assert.match(deniedReply.message, /安全拦截/);

    // 3. 允许子目录但所属 .git 根位于未授权上层目录时，必须拒绝向上越权操作整个仓库
    await mods.sidecar.dispatchLayer2BridgeMessage(
      { docGen: 'doc-br', type: 'git_list_branches', requestId: 'r4', repoPath: allowedSubDir },
      ctx
    );
    const ancestorDenied = extractLastReply();
    assert.equal(ancestorDenied.ok, false);
    assert.match(ancestorDenied.error, /安全拦截/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('分支检索引擎排序、高亮防 XSS、候选分支名校验与弹框视图渲染', () => {
  const {
    UNIFIED_POPOVER_WIDTH,
    UNIFIED_POPOVER_HEIGHT,
    getPopoverWidth,
    filterAndRankGitBranches,
    countMatchedBranchesByScope,
    formatCompactBranchRefHtml,
    highlightBranchMatchHtml,
    formatBranchRelativeTime,
    isLikelyValidNewBranchQuery,
    renderPopoverBodyHtml
  } = mods.popoverViews;

  assert.equal(UNIFIED_POPOVER_WIDTH, 616);
  assert.equal(UNIFIED_POPOVER_HEIGHT, 560);
  assert.equal(getPopoverWidth('repos'), UNIFIED_POPOVER_WIDTH);
  assert.equal(getPopoverWidth('context'), UNIFIED_POPOVER_WIDTH);

  const sampleBranches = [
    {
      fullRef: 'refs/heads/main',
      name: 'main',
      kind: 'local',
      remoteName: '',
      localBranchName: 'main',
      commit: '1111111',
      committerDateSec: 1_700_000_000,
      subject: 'release 0.7.0',
      isCurrent: true,
      upstream: 'origin/main',
      ahead: 2,
      behind: 0,
      upstreamGone: false,
      hasLocalBranch: true
    },
    {
      fullRef: 'refs/heads/feat/billing-audit',
      name: 'feat/billing-audit',
      kind: 'local',
      remoteName: '',
      localBranchName: 'feat/billing-audit',
      commit: '2222222',
      committerDateSec: 1_700_000_500,
      subject: 'FixBug#140084 账单导出核对',
      isCurrent: false,
      upstream: '',
      ahead: 0,
      behind: 0,
      upstreamGone: false,
      hasLocalBranch: true
    },
    {
      fullRef: 'refs/remotes/origin/ac8.x/wangrong0528',
      name: 'origin/ac8.x/wangrong0528',
      kind: 'remote',
      remoteName: 'origin',
      localBranchName: 'ac8.x/wangrong0528',
      commit: '3333333',
      committerDateSec: 1_700_000_200,
      subject: '国际站分支合入',
      isCurrent: false,
      upstream: '',
      ahead: 0,
      behind: 0,
      upstreamGone: false,
      hasLocalBranch: false
    },
    {
      fullRef: 'refs/heads/wt/locked-branch',
      name: 'wt/locked-branch',
      kind: 'local',
      remoteName: '',
      localBranchName: 'wt/locked-branch',
      commit: '4444444',
      committerDateSec: 1_700_000_100,
      subject: 'worktree branch',
      isCurrent: false,
      upstream: '',
      ahead: 0,
      behind: 0,
      upstreamGone: false,
      hasLocalBranch: true,
      occupiedByWorktreePath: '/work/demo-wt',
      occupiedByWorktreeName: 'demo-wt'
    }
  ];

  // 1. 检索排序与多词/模糊/提交说明/SHA 命中
  assert.deepEqual(
    filterAndRankGitBranches(sampleBranches, '', 'local').map((b) => b.name),
    ['main', 'feat/billing-audit', 'wt/locked-branch']
  );
  assert.deepEqual(
    filterAndRankGitBranches(sampleBranches, '', 'remote').map((b) => b.name),
    ['origin/ac8.x/wangrong0528']
  );
  assert.equal(filterAndRankGitBranches(sampleBranches, '140084', 'all')[0]?.name, 'feat/billing-audit');
  assert.equal(filterAndRankGitBranches(sampleBranches, 'ac8 wr', 'all')[0]?.name, 'origin/ac8.x/wangrong0528');
  assert.equal(filterAndRankGitBranches(sampleBranches, 'fba', 'all')[0]?.name, 'feat/billing-audit');
  assert.equal(filterAndRankGitBranches(sampleBranches, '3333', 'all')[0]?.name, 'origin/ac8.x/wangrong0528');

  // 2. 高亮必须严格转义 HTML，且超长路径支持中间省略与目录前缀弱化
  const hl = highlightBranchMatchHtml('<script>feat/auth</script>', 'feat');
  assert.ok(!hl.includes('<script>'), '高亮输出不得包含未转义脚本标签');
  assert.match(hl, /<mark class="cv-br-hl">feat<\/mark>/);

  const midTrunc = formatCompactBranchRefHtml(
    'origin/ac8.x/international-station/release/2026-q4/checkout-recovery-140085',
    '140085',
    34
  );
  assert.match(midTrunc, /class="cv-br-ns"/, '斜杠前缀应弱化渲染');
  assert.match(midTrunc, /…/, '超长分支名应执行中间省略');
  assert.match(midTrunc, /<mark class="cv-br-hl">140085<\/mark>/, '中间省略应保住命中片段与末级名');
  assert.deepEqual(countMatchedBranchesByScope(sampleBranches, 'ac8'), { all: 1, local: 0, remote: 1 });
  assert.deepEqual(
    filterAndRankGitBranches(sampleBranches, '', 'local', 'name').map((b) => b.name),
    ['main', 'feat/billing-audit', 'wt/locked-branch']
  );

  // 3. 候选新建分支名校验与相对时间格式化
  assert.equal(isLikelyValidNewBranchQuery('feat/branch-switcher'), true);
  assert.equal(isLikelyValidNewBranchQuery('-bad'), false);
  assert.equal(isLikelyValidNewBranchQuery('feat..bad'), false);
  assert.equal(isLikelyValidNewBranchQuery('has space'), false);
  assert.equal(isLikelyValidNewBranchQuery('HEAD'), false);
  assert.match(formatBranchRelativeTime(1000, 1000 * 1000 + 30_000), /刚刚|now/);
  assert.match(formatBranchRelativeTime(1000, 1000 * 1000 + 3_600_000 * 2), /2/);

  // 4. 单 Git 仓库自动直达 408×416 紧凑分支切换器（冲突恢复条 + 收纳菜单 + 底部 28px 实时详情条）
  const singleGc = {
    branch: 'main',
    isWorktree: false,
    repoName: 'home-repo',
    worktreePath: '/work/home-repo',
    projectName: 'home-repo',
    totalCount: 1,
    gitRepoCount: 1,
    scannedSubrepos: false,
    workspaces: [
      {
        name: 'home-repo',
        path: '/work/home-repo',
        isGitRepo: true,
        branch: 'main',
        headCommit: '1111111',
        isWorktree: false,
        repoName: 'home-repo',
        kind: 'workspace'
      }
    ]
  };
  const singleData = {
    ok: true,
    repoPath: '/work/home-repo',
    repoName: 'home-repo',
    currentBranch: 'main',
    isDetached: false,
    headCommit: '1111111',
    remotes: ['origin'],
    status: { dirty: true, stagedCount: 1, modifiedCount: 2, untrackedCount: 0, inProgressOp: null },
    branches: sampleBranches,
    totalLocal: 3,
    totalRemote: 1,
    fetchedAtMs: Date.now()
  };

  const singleConflictHtml = renderPopoverBodyHtml({
    kind: 'repos',
    isDark: true,
    session: null,
    gitContext: singleGc,
    branchView: {
      activeRepoPath: '/work/home-repo',
      query: 'billing',
      scope: 'all',
      sortMode: 'recent',
      openMenu: '',
      detailOpen: true,
      loading: false,
      fetching: false,
      switchingRef: null,
      selectedIndex: 0,
      renderLimit: 120,
      data: singleData,
      error: '',
      banner: {
        tone: 'danger',
        message: '本地未提交改动与目标分支存在冲突',
        conflictRetry: {
          repoPath: '/work/home-repo',
          target: 'feat/billing-audit',
          kind: 'local',
          files: ['src/app.ts']
        }
      }
    },
    quotaGroups: [],
    quotaState: 'available',
    modelLabel: 'Gemini',
    vizStyle: 'vial',
    subTrack: 'comp',
    trendMode: 'total',
    speedChart: 'line',
    heatmapMetric: 'tokens',
    usageFilter: 'all',
    usageView: 'requests',
    compactNotice: ''
  });

  assert.match(singleConflictHtml, /data-branch-search="1"/);
  assert.match(singleConflictHtml, /data-branch-scope="local"/);
  assert.match(singleConflictHtml, /data-branch-fetch="1"/);
  assert.match(singleConflictHtml, /data-branch-autostash-switch="1"/);
  assert.match(singleConflictHtml, /data-repo-copy-branch="main"/);
  assert.match(singleConflictHtml, /data-branch-footer="1"/);
  assert.match(singleConflictHtml, /cv-br-detail-box/);
  assert.match(singleConflictHtml, /src\/app\.ts/);

  // 输入未使用的新分支名时自动插入「新建并切换到」行
  const singleCreateHtml = renderPopoverBodyHtml({
    kind: 'repos',
    isDark: false,
    session: null,
    gitContext: singleGc,
    branchView: {
      activeRepoPath: '/work/home-repo',
      query: 'feat/brand-new',
      scope: 'all',
      loading: false,
      fetching: false,
      switchingRef: null,
      selectedIndex: 0,
      renderLimit: 120,
      data: singleData,
      error: '',
      banner: null
    },
    quotaGroups: [],
    quotaState: 'available',
    modelLabel: 'Gemini',
    vizStyle: 'vial',
    subTrack: 'comp',
    trendMode: 'total',
    speedChart: 'line',
    heatmapMetric: 'tokens',
    usageFilter: 'all',
    usageView: 'requests',
    compactNotice: ''
  });
  assert.match(singleCreateHtml, /data-branch-create="feat\/brand-new"/);

  // 5. 多仓库紧凑视图默认列出仓库；切入后顶部仓库名支持点击返回仓库列表
  const multiGitContext = {
    branch: 'main',
    isWorktree: false,
    repoName: 'repo-a',
    worktreePath: '/work/repo-a',
    projectName: 'Multi',
    totalCount: 2,
    gitRepoCount: 2,
    scannedSubrepos: false,
    workspaces: [
      { name: 'repo-a', path: '/work/repo-a', isGitRepo: true, branch: 'main', headCommit: '', isWorktree: false, repoName: 'repo-a', kind: 'workspace' },
      { name: 'repo-b', path: '/work/repo-b', isGitRepo: true, branch: 'dev', headCommit: '', isWorktree: false, repoName: 'repo-b', kind: 'workspace' }
    ]
  };
  const multiListHtml = renderPopoverBodyHtml({
    kind: 'repos',
    isDark: false,
    session: null,
    gitContext: multiGitContext,
    quotaGroups: [],
    quotaState: 'available',
    modelLabel: 'Gemini',
    vizStyle: 'vial',
    subTrack: 'comp',
    trendMode: 'total',
    speedChart: 'line',
    heatmapMetric: 'tokens',
    usageFilter: 'all',
    usageView: 'requests',
    compactNotice: ''
  });
  assert.match(multiListHtml, /data-repo-open-branches="\/work\/repo-a"/);
  assert.match(multiListHtml, /data-repo-open-branches="\/work\/repo-b"/);
  assert.match(multiListHtml, /data-repo-filter="1"/);

  const multiDrillHtml = renderPopoverBodyHtml({
    kind: 'repos',
    isDark: false,
    session: null,
    gitContext: multiGitContext,
    branchView: {
      activeRepoPath: '/work/repo-b',
      query: '',
      scope: 'all',
      loading: false,
      fetching: false,
      switchingRef: null,
      selectedIndex: 1,
      renderLimit: 120,
      data: {
        ok: true,
        repoPath: '/work/repo-b',
        repoName: 'repo-b',
        currentBranch: 'dev',
        isDetached: false,
        headCommit: '2222222',
        remotes: ['origin'],
        status: { dirty: false, stagedCount: 0, modifiedCount: 0, untrackedCount: 0, inProgressOp: null },
        branches: sampleBranches,
        totalLocal: 3,
        totalRemote: 1,
        fetchedAtMs: Date.now()
      },
      error: '',
      banner: null
    },
    quotaGroups: [],
    quotaState: 'available',
    modelLabel: 'Gemini',
    vizStyle: 'vial',
    subTrack: 'comp',
    trendMode: 'total',
    speedChart: 'line',
    heatmapMetric: 'tokens',
    usageFilter: 'all',
    usageView: 'requests',
    compactNotice: ''
  });
  assert.match(multiDrillHtml, /data-branch-back="1"/);
  assert.match(multiDrillHtml, /data-pop-switch="repos"/);
  assert.match(multiDrillHtml, /data-branch-menu="more"/);
  assert.match(multiDrillHtml, /data-branch-switch-target="feat\/billing-audit"/);
  assert.match(multiDrillHtml, /data-repo-reveal="\/work\/demo-wt"/);

  // 6. 构建产物接线校验
  const distClient = readFileSync(join(repoRoot, 'dist/cdp-client.js'), 'utf8');
  const distSidecar = readFileSync(join(repoRoot, 'dist/cdp-sidecar.mjs'), 'utf8');
  assert.ok(distClient.includes('git_list_branches'), 'dist/cdp-client.js 应包含 git_list_branches');
  assert.ok(distClient.includes('git_switch_branch'), 'dist/cdp-client.js 应包含 git_switch_branch');
  assert.ok(distClient.includes('git_fetch_branches'), 'dist/cdp-client.js 应包含 git_fetch_branches');
  assert.ok(distSidecar.includes('git_list_branches_result'), 'dist/cdp-sidecar.mjs 应包含 git_list_branches_result');
  assert.ok(distSidecar.includes('git_switch_branch_result'), 'dist/cdp-sidecar.mjs 应包含 git_switch_branch_result');
  assert.ok(distSidecar.includes('git_fetch_branches_result'), 'dist/cdp-sidecar.mjs 应包含 git_fetch_branches_result');
});
