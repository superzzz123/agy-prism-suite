import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as esbuild from 'esbuild';

process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
process.env.AGY_PRISM_NO_AUTO_RELAUNCH = '1';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

async function buildTestModules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-inline-bar-test-'));
  await esbuild.build({
    entryPoints: {
      settings: join(repoRoot, 'src/shared/settings.ts'),
      gitWorktree: join(repoRoot, 'src/core/git-worktree.ts'),
      analytics: join(repoRoot, 'src/core/sqlite-analytics.ts'),
      sidecar: join(repoRoot, 'src/cdp-layer/sidecar.ts'),
      popoverViews: join(repoRoot, 'src/cdp-layer/popover-views.ts'),
      uxPolish: join(repoRoot, 'src/cdp-layer/ux-polish.ts'),
      settingsView: join(repoRoot, 'src/app-ui/settings-view.ts')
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
    settings: await load('settings'),
    gitWorktree: await load('gitWorktree'),
    analytics: await load('analytics'),
    sidecar: await load('sidecar'),
    popoverViews: await load('popoverViews'),
    uxPolish: await load('uxPolish'),
    settingsView: await load('settingsView'),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

function initGitRepo(dir, branch = 'main') {
  mkdirSync(dir, { recursive: true });
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 'test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'test',
    GIT_COMMITTER_EMAIL: 'test@example.com'
  };
  execFileSync('git', ['init', '-b', branch], { cwd: dir, env, stdio: 'ignore' });
  writeFileSync(join(dir, 'README.md'), `# ${branch}\n`);
  execFileSync('git', ['add', 'README.md'], { cwd: dir, env, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, env, stdio: 'ignore' });
  return env;
}

let mods;
test.before(async () => {
  mods = await buildTestModules();
});
test.after(() => {
  mods?.cleanup();
});

test('配置模型：inlineBarItems 默认全开、兼容旧 taskProgress 且支持双向同步', () => {
  const { DEFAULT_SETTINGS, mergeSettings, saveSettings, loadSettings } = mods.settings;
  assert.deepEqual(DEFAULT_SETTINGS.layer2Cdp.inlineBarItems, {
    context: true,
    speed: true,
    tokens: true,
    task: true,
    repos: true
  });

  // 老配置只有 taskProgress: false 时自动继承到 inlineBarItems.task
  const migrated = mergeSettings({ layer2Cdp: { taskProgress: false } });
  assert.equal(migrated.layer2Cdp.taskProgress, false);
  assert.deepEqual(migrated.layer2Cdp.inlineBarItems, {
    context: true,
    speed: true,
    tokens: true,
    task: false,
    repos: true
  });

  const dataDir = mkdtempSync(join(tmpdir(), 'agy-inline-settings-'));
  try {
    const saved1 = saveSettings(dataDir, {
      layer2Cdp: { inlineBarItems: { speed: false, task: false } }
    });
    assert.equal(saved1.layer2Cdp.inlineBarItems.speed, false);
    assert.equal(saved1.layer2Cdp.inlineBarItems.task, false);
    assert.equal(saved1.layer2Cdp.inlineBarItems.repos, true);
    assert.equal(saved1.layer2Cdp.taskProgress, false);

    // 反向通过旧 taskProgress 开关重新打开，inlineBarItems.task 同步回 true
    const saved2 = saveSettings(dataDir, { layer2Cdp: { taskProgress: true } });
    assert.equal(saved2.layer2Cdp.taskProgress, true);
    assert.equal(saved2.layer2Cdp.inlineBarItems.task, true);
    assert.equal(saved2.layer2Cdp.inlineBarItems.speed, false);
    assert.deepEqual(loadSettings(dataDir).layer2Cdp.inlineBarItems, saved2.layer2Cdp.inlineBarItems);

    // 仅保留 task 一项时，通过旧 taskProgress=false 开关不可将 5 项全部清空
    saveSettings(dataDir, {
      layer2Cdp: { inlineBarItems: { context: false, speed: false, tokens: false, task: true, repos: false } }
    });
    const guarded = saveSettings(dataDir, { layer2Cdp: { taskProgress: false } });
    assert.equal(guarded.layer2Cdp.taskProgress, true, '唯一开启项为 task 时旧开关不能清零');
    assert.equal(guarded.layer2Cdp.inlineBarItems.task, true);

    // 手工异常配置 5 项全 false 时，mergeSettings 至少保底上下文项
    const repaired = mergeSettings({
      layer2Cdp: {
        taskProgress: false,
        inlineBarItems: { context: false, speed: false, tokens: false, task: false, repos: false }
      }
    });
    assert.equal(repaired.layer2Cdp.inlineBarItems.context, true);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('多目录项目与单汇总父目录一级子仓库探测（含 Worktree、非 Git 目录与缓存刷新）', () => {
  const base = mkdtempSync(join(tmpdir(), 'agy-multi-repo-'));
  try {
    const repoA = join(base, 'acx-charge');
    const repoB = join(base, 'acx-market');
    const wtB = join(base, 'acx-market-wt');
    const plainDocs = join(base, 'docs-notes');
    const envA = initGitRepo(repoA, 'ac8.x/dev');
    const envB = initGitRepo(repoB, 'main');
    execFileSync('git', ['worktree', 'add', '-b', 'feat/billing', wtB], { cwd: repoB, env: envB, stdio: 'ignore' });
    mkdirSync(plainDocs, { recursive: true });

    // 1. 多目录项目：全部挂载文件夹均保留并解析各自 Git 分支与 WT 标识
    const multi = mods.sidecar.buildSessionWorkspaceGitContext([repoA, wtB, plainDocs], { projectName: '计费联调项目' });
    assert.ok(multi);
    assert.equal(multi.projectName, '计费联调项目');
    assert.equal(multi.branch, 'ac8.x/dev');
    assert.equal(multi.totalCount, 3);
    assert.equal(multi.gitRepoCount, 2);
    assert.equal(multi.scannedSubrepos, false);
    assert.deepEqual(
      multi.workspaces.map((w) => [w.name, w.isGitRepo, w.branch, w.isWorktree, w.kind]),
      [
        ['acx-charge', true, 'ac8.x/dev', false, 'workspace'],
        ['acx-market-wt', true, 'feat/billing', true, 'workspace'],
        ['docs-notes', false, '', false, 'workspace']
      ]
    );

    // 2. 单汇总非 Git 父目录：自动补探一级子仓库并跳过 node_modules 等构建目录
    const hub = join(base, 'workspace-hub');
    const subAlpha = join(hub, 'alpha-svc');
    const subBeta = join(hub, 'beta-ui');
    const ignoredNm = join(hub, 'node_modules', 'fake-pkg');
    initGitRepo(subAlpha, 'dev');
    initGitRepo(subBeta, 'release/2.0');
    initGitRepo(ignoredNm, 'should-skip');
    mkdirSync(join(hub, 'plain-dir'), { recursive: true });

    const hubCtx = mods.sidecar.buildSessionWorkspaceGitContext([hub]);
    assert.ok(hubCtx);
    assert.equal(hubCtx.scannedSubrepos, true);
    assert.equal(hubCtx.totalCount, 2);
    assert.equal(hubCtx.gitRepoCount, 2);
    assert.equal(hubCtx.rootDir, hub);
    assert.deepEqual(
      hubCtx.workspaces.map((w) => [w.name, w.branch, w.kind]),
      [
        ['alpha-svc', 'dev', 'subrepo'],
        ['beta-ui', 'release/2.0', 'subrepo']
      ]
    );

    // 3. 切换分支后清理缓存可立即同步最新分支
    const beforeRefresh = mods.gitWorktree.scanProjectWorkspaceRepos([repoA]);
    assert.equal(beforeRefresh.branch, 'ac8.x/dev');
    execFileSync('git', ['checkout', '-b', 'hotfix/999'], { cwd: repoA, env: envA, stdio: 'ignore' });
    mods.gitWorktree.clearGitWorktreeCache();
    const refreshed = mods.gitWorktree.scanProjectWorkspaceRepos([repoA]);
    assert.equal(refreshed.branch, 'hotfix/999');

    // 4. 单个纯非 Git 且无子仓库目录：新接口仍返回目录清单，旧接口保持返回 null
    const emptyPlain = join(base, 'just-notes');
    mkdirSync(emptyPlain, { recursive: true });
    const plainCtx = mods.sidecar.buildSessionWorkspaceGitContext([emptyPlain]);
    assert.ok(plainCtx);
    assert.equal(plainCtx.totalCount, 1);
    assert.equal(plainCtx.gitRepoCount, 0);
    assert.equal(plainCtx.workspaces[0].isGitRepo, false);
    assert.equal(mods.sidecar.buildSessionGitContext(emptyPlain), null);

    // 5. 软链工作区根目录不应被静默丢弃
    const linkedRepo = join(base, 'linked-acx-charge');
    symlinkSync(repoA, linkedRepo, 'dir');
    const linkedCtx = mods.gitWorktree.scanProjectWorkspaceRepos([linkedRepo]);
    assert.ok(linkedCtx, '软链挂载的 Git 工作区目录必须正常识别');
    assert.equal(linkedCtx.branch, 'hotfix/999');
    assert.equal(linkedCtx.gitRepoCount, 1);

    // 6. 上层 Git 仓库内的非 Git 汇总目录：优先识别一级子仓库；无子仓库的子目录仍向上回溯 monorepo
    const outerMono = join(base, 'outer-mono');
    initGitRepo(outerMono, 'mono-main');
    const nestedHub = join(outerMono, 'repos-hub');
    initGitRepo(join(nestedHub, 'svc-one'), 'feat/one');
    initGitRepo(join(nestedHub, 'svc-two'), 'feat/two');
    const nestedHubCtx = mods.gitWorktree.scanProjectWorkspaceRepos([nestedHub]);
    assert.ok(nestedHubCtx);
    assert.equal(nestedHubCtx.scannedSubrepos, true, '上层总仓内的非 Git 汇总目录应优先列出其一级子仓库');
    assert.deepEqual(
      nestedHubCtx.workspaces.map((w) => [w.name, w.branch, w.kind]),
      [
        ['svc-one', 'feat/one', 'subrepo'],
        ['svc-two', 'feat/two', 'subrepo']
      ]
    );
    const monoSubPkg = join(outerMono, 'packages', 'web');
    mkdirSync(monoSubPkg, { recursive: true });
    const monoSubCtx = mods.gitWorktree.scanProjectWorkspaceRepos([monoSubPkg]);
    assert.ok(monoSubCtx);
    assert.equal(monoSubCtx.scannedSubrepos, false);
    assert.equal(monoSubCtx.branch, 'mono-main', '不含子仓库的 monorepo 子目录应向上回溯所属仓库分支');

    // 7. 汇总目录子仓库超过 32 个上限时按名称确定性截断并标记 subreposTruncated
    const hugeHub = join(base, 'huge-hub');
    mkdirSync(hugeHub, { recursive: true });
    for (let i = 34; i >= 1; i -= 1) {
      const repoDir = join(hugeHub, `repo-${String(i).padStart(2, '0')}`);
      mkdirSync(join(repoDir, '.git'), { recursive: true });
      writeFileSync(join(repoDir, '.git', 'HEAD'), `ref: refs/heads/b-${i}\n`);
    }
    const hugeCtx = mods.gitWorktree.scanProjectWorkspaceRepos([hugeHub]);
    assert.ok(hugeCtx);
    assert.equal(hugeCtx.scannedSubrepos, true);
    assert.equal(hugeCtx.subreposTruncated, true);
    assert.equal(hugeCtx.totalCount, 32);
    assert.equal(hugeCtx.workspaces[0].name, 'repo-01');
    assert.equal(hugeCtx.workspaces[31].name, 'repo-32');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('SQLite 多工作区解析：保留全部挂载目录并支持同项目兜底', () => {
  const cacheParent = join(repoRoot, 'node_modules', '.cache');
  mkdirSync(cacheParent, { recursive: true });
  const tempRoot = realpathSync(mkdtempSync(join(cacheParent, 'agy-sql-ws-')));
  const desktopDir = join(tempRoot, 'desktop');
  const dataDir = join(tempRoot, 'plugin-data');
  const dirA = join(tempRoot, 'repo-a');
  const dirB = join(tempRoot, 'repo-b');
  mkdirSync(desktopDir, { recursive: true });
  mkdirSync(dataDir, { recursive: true });
  mkdirSync(dirA, { recursive: true });
  mkdirSync(dirB, { recursive: true });
  try {
    const db = new DatabaseSync(join(desktopDir, 'conversation_summaries.db'));
    db.exec(`
      CREATE TABLE conversation_summaries (
        conversation_id TEXT PRIMARY KEY,
        title TEXT,
        last_modified_time TEXT,
        step_count INTEGER,
        parent_conversation_id TEXT,
        project_id TEXT,
        workspace_uris TEXT
      );
    `);
    const uris = JSON.stringify([pathToFileURL(dirA).href, pathToFileURL(dirB).href]);
    db.prepare(
      'INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run('cid-multi', '多仓库会话', '2026-12-20T10:00:00Z', 5, '', 'proj-uuid-001', uris);
    db.prepare(
      'INSERT INTO conversation_summaries VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run('cid-empty', '同项目新会话', '2026-12-21T10:00:00Z', 1, '', 'proj-uuid-001', '[]');
    db.close();

    const svc = new mods.analytics.SqliteAnalyticsService(desktopDir, dataDir);
    const res1 = svc.resolveSessionWorkspaceDirs('cid-multi');
    assert.equal(res1.projectId, 'proj-uuid-001');
    assert.deepEqual(res1.dirs, [dirA, dirB]);

    const res2 = svc.resolveSessionWorkspaceDirs('cid-empty');
    assert.equal(res2.projectId, 'proj-uuid-001');
    assert.deepEqual(res2.dirs, [dirA, dirB]);

    // 明确传入尚未入库的新会话 ID 且禁用 fallbackRecent 时，不得串显示最近其他项目的目录
    const resUnknown = svc.resolveSessionWorkspaceDirs('cid-brand-new-not-indexed', { fallbackRecent: false });
    assert.deepEqual(resUnknown.dirs, []);
  } finally {
    rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('Sidecar 零闪屏热更新与桥接落盘：修改底栏展示项不触发重注，全关拦截', async () => {
  const { DEFAULT_SETTINGS, loadSettings } = mods.settings;
  const changed = structuredClone(DEFAULT_SETTINGS);
  changed.layer2Cdp.inlineBarItems.speed = false;
  changed.layer2Cdp.inlineBarItems.tokens = false;
  changed.layer2Cdp.taskProgress = false;
  changed.layer2Cdp.inlineBarItems.task = false;

  assert.equal(
    mods.sidecar.computeSettingsFingerprint(changed),
    mods.sidecar.computeSettingsFingerprint(DEFAULT_SETTINGS),
    '切换底栏展示项不应引起结构重注指纹变化'
  );
  assert.notEqual(
    mods.sidecar.computeHotInlineBarFingerprint(changed),
    mods.sidecar.computeHotInlineBarFingerprint(DEFAULT_SETTINGS),
    '热更新指纹应精确感知 inlineBarItems 变更'
  );

  const dataDir = mkdtempSync(join(tmpdir(), 'agy-bridge-bar-'));
  const sent = [];
  const ctx = {
    docGen: 'doc-1',
    mainContextId: 1,
    dataDir,
    getCurrentDocument: () => ({ docGen: 'doc-1', mainContextId: 1 }),
    send: (method, params) => {
      sent.push({ method, params });
      return sent.length;
    }
  };
  try {
    await mods.sidecar.dispatchLayer2BridgeMessage(
      {
        docGen: 'doc-1',
        type: 'update_inline_bar_items',
        requestId: 'req-1',
        items: { context: true, speed: false, tokens: false, task: false, repos: true }
      },
      ctx
    );
    const saved = loadSettings(dataDir);
    assert.deepEqual(saved.layer2Cdp.inlineBarItems, {
      context: true,
      speed: false,
      tokens: false,
      task: false,
      repos: true
    });
    assert.equal(saved.layer2Cdp.taskProgress, false);

    // 尝试将 5 项全部关闭时必须拦截并保留原配置
    sent.length = 0;
    await mods.sidecar.dispatchLayer2BridgeMessage(
      {
        docGen: 'doc-1',
        type: 'update_inline_bar_items',
        requestId: 'req-2',
        items: { context: false, speed: false, tokens: false, task: false, repos: false }
      },
      ctx
    );
    assert.equal(loadSettings(dataDir).layer2Cdp.inlineBarItems.repos, true);
    assert.ok(sent.some((m) => String(m.params?.expression || '').includes('"ok":false')));
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('弹框视图与窄宽响应：repos 弹框、5 弹框快捷勾选条与精简模式不误隐', () => {
  const html = mods.popoverViews.renderPopoverBodyHtml({
    kind: 'repos',
    isDark: true,
    session: null,
    gitContext: {
      branch: 'ac8.x/dev',
      isWorktree: false,
      repoName: 'acx-charge',
      worktreePath: '/Users/dev/work/acx-charge',
      projectName: 'ACX 核心联调',
      totalCount: 3,
      gitRepoCount: 2,
      scannedSubrepos: false,
      workspaces: [
        { name: 'acx-charge', path: '/Users/dev/work/acx-charge', isGitRepo: true, branch: 'ac8.x/dev', headCommit: 'abc1234', isWorktree: false, repoName: 'acx-charge', kind: 'workspace' },
        { name: 'acx-market-wt', path: '/Users/dev/work/acx-market-wt', isGitRepo: true, branch: 'feat/pay', headCommit: 'def5678', isWorktree: true, worktreeName: 'pay', repoName: 'acx-market', kind: 'workspace' },
        { name: 'design-docs', path: '/Users/dev/work/design-docs', isGitRepo: false, branch: '', headCommit: '', isWorktree: false, repoName: 'design-docs', kind: 'workspace' }
      ]
    },
    inlineBarItems: { context: true, speed: false, tokens: true, task: true, repos: true },
    barConfigOpen: true,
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

  assert.match(html, /ACX 核心联调/);
  assert.match(html, /acx-charge/);
  assert.match(html, /ac8\.x\/dev/);
  assert.match(html, /acx-market-wt/);
  assert.match(html, /feat\/pay/);
  assert.match(html, /design-docs/);
  assert.match(html, /data-repo-copy-branch="ac8\.x\/dev"/);
  assert.match(html, /data-repo-copy-path="\/Users\/dev\/work\/design-docs"/);
  assert.match(html, /data-repo-reveal="\/Users\/dev\/work\/acx-charge"/);
  assert.match(html, /data-repo-copy-all="1"/);
  assert.match(html, /data-repo-filter-empty="1"/);
  assert.match(html, /data-bar-item-toggle="repos"/);

  // 截断态应显示按名称截断提示
  const truncHtml = mods.popoverViews.renderPopoverBodyHtml({
    kind: 'repos',
    isDark: true,
    session: null,
    gitContext: {
      branch: 'main',
      isWorktree: false,
      repoName: 'repo-01',
      worktreePath: '/work/repo-01',
      projectName: 'huge-hub',
      totalCount: 32,
      gitRepoCount: 32,
      scannedSubrepos: true,
      subreposTruncated: true,
      workspaces: Array.from({ length: 7 }, (_, i) => ({
        name: `repo-0${i + 1}`,
        path: `/work/repo-0${i + 1}`,
        isGitRepo: true,
        branch: 'main',
        headCommit: '',
        isWorktree: false,
        repoName: `repo-0${i + 1}`,
        kind: 'subrepo'
      }))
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
  assert.match(truncHtml, /data-repo-filter="1"/);
  assert.match(truncHtml, /截断|Showing first/);
  assert.match(html, /data-bar-item-toggle="speed" aria-pressed="false"/);
  assert.match(html, /data-pop-switch="repos"/);

  // 窄宽度下若用户仅保留 1–2 个底栏项，不应折叠到 icons/minimal 导致仓库胶囊消失
  assert.equal(mods.uxPolish.resolveBarDensity(400, { visibleCount: 1 }), 'full');
  assert.equal(mods.uxPolish.resolveBarDensity(400, { visibleCount: 2 }), 'full');
  assert.equal(mods.uxPolish.resolveBarDensity(400), 'icons');

  // 五弹框统一宽度留出足够顶栏空间，且旧单仓库载荷也能由 buildFallbackWorkspaces 兜底
  assert.ok(mods.popoverViews.UNIFIED_POPOVER_WIDTH >= 610, '弹框宽度应容纳 5 Tab 与顶栏微按钮');
  const fallbackList = mods.popoverViews.buildFallbackWorkspaces({
    branch: 'main',
    isWorktree: false,
    repoName: 'legacy-repo',
    worktreePath: '/work/legacy-repo'
  });
  assert.equal(fallbackList.length, 1);
  assert.equal(fallbackList[0].branch, 'main');
});

test('设置页渲染、搜索索引与构建产物接线', () => {
  const { DEFAULT_SETTINGS } = mods.settings;
  const overview = {
    settings: {
      ...structuredClone(DEFAULT_SETTINGS),
      layer2Cdp: {
        ...structuredClone(DEFAULT_SETTINGS.layer2Cdp),
        enabled: true,
        vial: true,
        inlineBarItems: { context: true, speed: false, tokens: true, task: true, repos: true }
      }
    },
    layer2Status: { enabled: true, state: 'connected', message: 'ok', launchCommand: '', updatedAtMs: 0 }
  };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const html = mods.settingsView.renderSettingsDesktopSection(overview, esc);
  assert.match(html, /data-inline-bar-item="context" checked/);
  assert.match(html, /data-inline-bar-item="speed">/);
  assert.match(html, /data-inline-bar-item="repos" checked/);

  const searchItems = mods.settingsView.buildSettingsSearchIndex(overview);
  const found = searchItems.find((item) => item.id === 'layer2Cdp.inlineBarItems');
  assert.ok(found, '设置搜索索引应收录 layer2Cdp.inlineBarItems');
  assert.equal(found.drawerId, 'settings-desktop-window-drawer');

  const distApp = readFileSync(join(repoRoot, 'dist/app.html'), 'utf8');
  const distClient = readFileSync(join(repoRoot, 'dist/cdp-client.js'), 'utf8');
  assert.ok(distApp.includes('inline-bar-item-chk'), 'dist/app.html 应包含底栏项复选框接线');
  assert.ok(distClient.includes('update_inline_bar_items'), 'dist/cdp-client.js 应包含底栏配置桥接');
  assert.ok(distClient.includes('inline_bar_updated'), 'dist/cdp-client.js 应包含底栏热更新处理');
  assert.ok(distClient.includes('data-repo-copy-branch'), 'dist/cdp-client.js 应包含仓库分支复制交互');

  // 回归源码契约：新会话不串项目、首包过期遥测清 gitContext、隐藏胶囊时不锚定隐藏节点、复制失败不误提示
  const sidecarSrc = readFileSync(join(repoRoot, 'src/cdp-layer/sidecar.ts'), 'utf8');
  const clientSrc = readFileSync(join(repoRoot, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.match(sidecarSrc, /resolveSessionWorkspaceDirs\(targetCid,\s*\{\s*fallbackRecent:\s*false\s*\}\)/);
  assert.match(clientSrc, /subagentAttribution:\s*null,\s*gitContext:\s*null/);
  assert.match(clientSrc, /\.unit-git:not\(\.is-user-hidden\)/);
  assert.match(clientSrc, /if \(res && typeof res === 'object' && 'ok' in res && res\.ok\)\s*\{\s*flashCopiedBtn\(btn\);/);
  assert.match(clientSrc, /const onlyReposEnabled =/);
  assert.match(clientSrc, /gitBtn\.classList\.add\('is-placeholder'\)/);
  assert.match(clientSrc, /data-repo-filter-empty/);
  assert.match(clientSrc, /panelEl\?\.getBoundingClientRect\(\)\.height/);
  const appSrc = readFileSync(join(repoRoot, 'src/app-ui/app.ts'), 'utf8');
  assert.match(appSrc, /data-inline-bar-guard-hint/);
});
