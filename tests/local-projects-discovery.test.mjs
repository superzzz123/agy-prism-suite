import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const REPO = process.cwd();
const BUNDLE_CACHE_DIR = join(REPO, 'node_modules', '.cache', 'local-projects-test-bundles');
mkdirSync(BUNDLE_CACHE_DIR, { recursive: true });

async function loadTsModule(entryRel, tag) {
  const outfile = join(BUNDLE_CACHE_DIR, `${tag}.mjs`);
  await esbuild.build({
    entryPoints: [join(REPO, entryRel)],
    outfile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    packages: 'external'
  });
  return import(`${pathToFileURL(outfile).href}?t=${Date.now()}-${Math.random()}`);
}

const localProjectsMod = await loadTsModule('src/core/local-projects.ts', 'local-projects');
const resolverMod = await loadTsModule('src/core/taxonomy-project-resolver.ts', 'resolver');
const hostSelectorsMod = await loadTsModule('src/cdp-layer/host-selectors.ts', 'host-selectors');
process.env.AGY_PRISM_SIDECAR_NO_AUTOSTART = '1';
const sidecarMod = await loadTsModule('src/cdp-layer/sidecar.ts', 'sidecar-local-projects');

test('resolveOfficialProjectsDir：支持显式环境变量与隔离 ANTIGRAVITY_APP_DATA_DIR 防测试污染', () => {
  const { resolveOfficialProjectsDir } = localProjectsMod;
  const home = '/Users/tester';
  assert.equal(
    resolveOfficialProjectsDir({ homeDir: home, env: {} }),
    join(home, '.gemini', 'config', 'projects')
  );
  assert.equal(
    resolveOfficialProjectsDir({ homeDir: home, env: { ANTIGRAVITY_PROJECTS_DIR: '~/custom-projects' } }),
    join(home, 'custom-projects')
  );
  assert.equal(
    resolveOfficialProjectsDir({ homeDir: home, env: { ANTIGRAVITY_CONFIG_DIR: '~/custom-cfg' } }),
    join(home, 'custom-cfg', 'projects')
  );
  assert.equal(
    resolveOfficialProjectsDir({ homeDir: home, env: { ANTIGRAVITY_APP_DATA_DIR: '/tmp/iso/antigravity' } }),
    '/tmp/iso/config/projects',
    '隔离 ANTIGRAVITY_APP_DATA_DIR 时应自动推导同级 config/projects，避免读取宿主真实用户项目'
  );
});

test('readOfficialLocalProjects：精准解析新建 0 会话用户项目并过滤 sidecar/CLI/内部自动化/软链/损坏文件', (t) => {
  const { readOfficialLocalProjects, readOfficialProjectsStamp } = localProjectsMod;
  const root = mkdtempSync(join(tmpdir(), 'agy-local-projects-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const projectsDir = join(root, 'projects');
  mkdirSync(projectsDir, { recursive: true });

  const uuidGit = '11111111-2222-4333-8444-555555555551';
  const uuidPlain = '11111111-2222-4333-8444-555555555552';
  const uuidEmpty = '11111111-2222-4333-8444-555555555553';
  const uuidSidecar = '11111111-2222-4333-8444-555555555554';
  const uuidDeleted = '11111111-2222-4333-8444-555555555555';
  const uuidAuto = '11111111-2222-4333-8444-555555555556';

  const wsGit = join(root, 'repo-alpha');
  const wsCn = join(root, '服务目录');
  mkdirSync(wsGit, { recursive: true });
  mkdirSync(wsCn, { recursive: true });

  writeFileSync(join(projectsDir, `${uuidGit}.json`), JSON.stringify({
    id: uuidGit.toUpperCase(),
    name: 'Alpha Repo',
    projectResources: { resources: [{ gitFolder: { folderUri: pathToFileURL(wsGit).href, defaultBranch: 'main' } }] },
    isWorkspaceOnly: false
  }));
  writeFileSync(join(projectsDir, `${uuidPlain}.json`), JSON.stringify({
    id: uuidPlain,
    name: '中文项目',
    projectResources: { resources: [{ folderUri: pathToFileURL(wsCn).href }] },
    isWorkspaceOnly: true
  }));
  writeFileSync(join(projectsDir, `${uuidEmpty}.json`), JSON.stringify({
    id: uuidEmpty,
    name: '空白项目',
    projectResources: {},
    isWorkspaceOnly: false
  }));
  // 应过滤：插件 sidecar 项目
  writeFileSync(join(projectsDir, `${uuidSidecar}.json`), JSON.stringify({
    id: uuidSidecar,
    name: 'agy-prism-suite/prism-ui',
    projectResources: {},
    sidecar: { sidecarId: 'agy-prism-suite/prism-ui' }
  }));
  // 应过滤：非 UUID CLI 容器
  writeFileSync(join(projectsDir, 'default-cli-project.json'), JSON.stringify({
    id: 'default-cli-project',
    name: 'CLI Project',
    projectResources: {}
  }));
  // 应过滤：软删除 / 内部自动化 / 损坏 JSON / 符号链接
  writeFileSync(join(projectsDir, `${uuidDeleted}.json`), JSON.stringify({ id: uuidDeleted, name: '已删', deleted: true }));
  writeFileSync(join(projectsDir, `${uuidAuto}.json`), JSON.stringify({
    id: uuidAuto,
    name: 'Auto',
    projectResources: { resources: [{ folderUri: 'file:///Users/dev/.gemini/antigravity/automations/job-1' }] }
  }));
  writeFileSync(join(projectsDir, 'broken.json'), '{not-json');
  const outsideFile = join(root, 'outside.json');
  writeFileSync(outsideFile, JSON.stringify({ id: '99999999-2222-4333-8444-555555555559', name: 'symlinked' }));
  symlinkSync(outsideFile, join(projectsDir, '99999999-2222-4333-8444-555555555559.json'));

  const scan1 = readOfficialLocalProjects(projectsDir);
  assert.equal(scan1.available, true);
  assert.deepEqual(scan1.projects.map((p) => p.id).sort(), [uuidGit, uuidPlain, uuidEmpty].sort());

  const byId = new Map(scan1.projects.map((p) => [p.id, p]));
  assert.equal(byId.get(uuidGit).name, 'Alpha Repo');
  assert.deepEqual(byId.get(uuidGit).workspacePaths, [wsGit]);
  assert.equal(byId.get(uuidPlain).name, '中文项目');
  assert.deepEqual(byId.get(uuidPlain).workspacePaths, [wsCn]);
  assert.equal(byId.get(uuidEmpty).name, '空白项目');
  assert.deepEqual(byId.get(uuidEmpty).workspacePaths, []);

  // 新增项目 JSON 后指纹立即变更并被扫描到
  const stampBefore = readOfficialProjectsStamp(projectsDir);
  const uuidBrandNew = '22222222-2222-4333-8444-555555555550';
  writeFileSync(join(projectsDir, `${uuidBrandNew}.json`), JSON.stringify({
    id: uuidBrandNew,
    name: '刚新建的项目',
    projectResources: {},
    isWorkspaceOnly: false
  }));
  const stampAfterAdd = readOfficialProjectsStamp(projectsDir);
  assert.notEqual(stampAfterAdd, stampBefore);
  const scan2 = readOfficialLocalProjects(projectsDir);
  assert.ok(scan2.projects.some((p) => p.id === uuidBrandNew && p.name === '刚新建的项目'));

  // 删除项目 JSON 后立即从清单移除
  unlinkSync(join(projectsDir, `${uuidBrandNew}.json`));
  const scan3 = readOfficialLocalProjects(projectsDir);
  assert.equal(scan3.projects.some((p) => p.id === uuidBrandNew), false);
});

test('sidecar 桥接：新建 0 会话项目无需建对话即可通过 list_switcher_sessions 加载、建分区并按真实目录新建首条会话', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'agy-sidecar-newproj-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const dataDir = join(root, 'data');
  const projectsDir = join(root, 'projects');
  const oldRepoDir = join(root, 'old-repo');
  const newRepoDir = join(root, 'new-repo');
  mkdirSync(dataDir, { recursive: true });
  mkdirSync(projectsDir, { recursive: true });
  mkdirSync(oldRepoDir, { recursive: true });
  mkdirSync(newRepoDir, { recursive: true });

  const uuidOld = 'aaaaaaaa-1111-4222-8333-444444444441';
  const uuidNewWithDir = 'bbbbbbbb-1111-4222-8333-444444444442';
  const uuidNewEmpty = 'cccccccc-1111-4222-8333-444444444443';

  writeFileSync(join(projectsDir, `${uuidOld}.json`), JSON.stringify({
    id: uuidOld,
    name: '旧项目',
    projectResources: { resources: [{ folderUri: pathToFileURL(oldRepoDir).href }] },
    isWorkspaceOnly: false
  }));
  writeFileSync(join(projectsDir, `${uuidNewWithDir}.json`), JSON.stringify({
    id: uuidNewWithDir,
    name: '新目录项目',
    projectResources: { resources: [{ gitFolder: { folderUri: pathToFileURL(newRepoDir).href } }] },
    isWorkspaceOnly: false
  }));
  writeFileSync(join(projectsDir, `${uuidNewEmpty}.json`), JSON.stringify({
    id: uuidNewEmpty,
    name: '新空白项目',
    projectResources: {},
    isWorkspaceOnly: false
  }));

  const createdCalls = [];
  const replies = [];
  const summaries = new Map([
    ['conv-old-1', {
      conversationId: 'conv-old-1',
      title: '旧会话',
      projectId: uuidOld,
      projectLabel: '旧项目',
      workspacePaths: [oldRepoDir],
      lastModifiedMs: Date.now() - 10_000,
      stepCount: 3
    }]
  ]);
  const analyticsStub = {
    readSummariesMap: () => summaries,
    listRecentSessionFiles: () => [],
    listRecentWorkspaces: () => [{ path: oldRepoDir, name: '旧项目' }],
    resolveSessionWorkspaceDir: () => oldRepoDir,
    resolveSessionWorkspaceDirs: () => ({ dirs: [oldRepoDir], primaryDir: oldRepoDir }),
    getActiveSessionMetrics: () => null,
    getConversationForkRecord: () => null,
    readBtwParentsMap: () => new Map()
  };
  const searchStub = {
    listSessions: async () => [{
      conversationId: 'conv-old-1',
      title: '旧会话',
      projectId: uuidOld,
      workspace: '旧项目',
      lastModifiedMs: Date.now() - 10_000,
      stepCount: 3,
      preview: '',
      isSubagent: false,
      pinned: false,
      starred: false,
      archived: false
    }],
    updateSessionAnnotations: async () => ({ ok: true }),
    createConversation: async (opts) => {
      createdCalls.push(opts);
      return { ok: true, conversationId: `conv-created-${createdCalls.length}` };
    }
  };
  const ctx = {
    docGen: 'doc-newproj',
    mainContextId: 1,
    dataDir,
    projectsDir,
    getCurrentDocument: () => ({ docGen: 'doc-newproj', mainContextId: 1 }),
    analyticsService: analyticsStub,
    searchService: searchStub,
    send: (_method, params) => {
      const expr = String(params?.expression || '');
      const marker = '?.(';
      const start = expr.indexOf(marker);
      if (start >= 0) replies.push(JSON.parse(expr.slice(start + marker.length, -1)));
      return replies.length;
    }
  };
  const dispatch = async (type, args = {}) => {
    await sidecarMod.dispatchLayer2BridgeMessage({ docGen: 'doc-newproj', type, requestId: `req-${type}-${replies.length}`, ...args }, ctx);
    return replies.at(-1);
  };

  // 1. list_switcher_sessions 返回全部 3 个官方项目（包含 2 个 0 会话新建项目）及其可读名称与路径别名
  const sw = await dispatch('list_switcher_sessions', { skipFiles: true });
  assert.equal(sw.data.ok, true);
  assert.deepEqual([...sw.data.hostProjects].sort(), [uuidOld, uuidNewWithDir, uuidNewEmpty].sort());
  assert.equal(sw.data.projectLabels[uuidNewWithDir], '新目录项目');
  assert.equal(sw.data.projectLabels[uuidNewEmpty], '新空白项目');
  assert.equal(sw.data.projectAliases[newRepoDir], uuidNewWithDir);

  // 2. 在 0 会话新建项目下创建分区（传入项目目录路径），自动归一化为官方 UUID 并透出 hostProjects
  const createdFolder = await dispatch('session_taxonomy', {
    action: 'create_folder',
    name: '初始分区',
    projectKey: newRepoDir
  });
  assert.equal(createdFolder.data.ok, true);
  assert.equal(createdFolder.data.folder.projectKey, uuidNewWithDir);
  assert.ok(createdFolder.data.hostProjects.includes(uuidNewWithDir));

  // 3. 在 0 会话目录项目下新建首条会话：即使前端误带旧项目 rootDir，服务端也解析到新项目真实目录 newRepoDir
  const c1 = await dispatch('create_conversation', {
    projectId: uuidNewWithDir,
    projectKey: uuidNewWithDir,
    workspaceUri: oldRepoDir,
    initialPrompt: 'hello'
  });
  assert.equal(c1.ok, true);
  assert.equal(createdCalls[0].projectId, uuidNewWithDir);
  assert.equal(createdCalls[0].workspaceUri, newRepoDir);

  // 4. 在 0 会话无目录空白项目下新建首条会话：不得泄漏旧项目 oldRepoDir 作为 workspaceUri
  const c2 = await dispatch('create_conversation', {
    projectId: uuidNewEmpty,
    projectKey: uuidNewEmpty,
    workspaceUri: oldRepoDir,
    initialPrompt: 'hi'
  });
  assert.equal(c2.ok, true);
  assert.equal(createdCalls[1].projectId, uuidNewEmpty);
  assert.equal(createdCalls[1].workspaceUri, undefined);

  // 5. 删除空白项目 JSON 后，下一次 list_switcher_sessions 立即不再包含它
  unlinkSync(join(projectsDir, `${uuidNewEmpty}.json`));
  const swAfterDelete = await dispatch('list_switcher_sessions', { skipFiles: true });
  assert.equal(swAfterDelete.data.hostProjects.includes(uuidNewEmpty), false);
  assert.equal(swAfterDelete.data.hostProjects.includes(uuidNewWithDir), true);
});

test('extractHostSidebarProjects：支持无 header- 前缀的显式 project 类型项并持续屏蔽会话行', () => {
  const { extractHostSidebarProjects } = hostSelectorsMod;
  const uuidA = 'aaaaaaaa-1111-4222-8333-444444444441';
  const uuidB = 'bbbbbbbb-1111-4222-8333-444444444442';
  const fakeContainer = {
    querySelector: () => null,
    querySelectorAll: () => [],
    __reactFiber$test: {
      memoizedProps: {
        items: [
          { type: 'project', id: uuidA, name: '直接项目项' },
          { id: `header-${uuidB}`, projectId: uuidB, label: '头部项目项' },
          { type: 'project', id: 'conv-1', conversationId: 'conv-1', title: '不能当成项目名的会话' },
          { id: 'conv-2', projectId: uuidA, title: '普通会话行不能覆盖项目名' }
        ]
      },
      return: null
    }
  };
  const fakeDoc = {
    querySelectorAll: () => [fakeContainer],
    querySelector: () => null
  };
  const extracted = extractHostSidebarProjects(fakeDoc);
  assert.deepEqual(extracted.projectKeys, [uuidA, uuidB]);
  assert.equal(extracted.labels[uuidA], '直接项目项');
  assert.equal(extracted.labels[uuidB], '头部项目项');
});

test('collectProjectIdentityIndex：官方项目名优先于旧摘要目录名，且多项目共享路径仍禁止误建别名', () => {
  const { collectProjectIdentityIndex } = resolverMod;
  const uuid1 = 'aaaaaaaa-1111-4222-8333-444444444441';
  const uuid2 = 'bbbbbbbb-1111-4222-8333-444444444442';
  const sharedPath = '/Users/dev/work/shared-repo';
  const summaries = new Map([
    ['c1', { conversationId: 'c1', projectId: uuid1, projectLabel: '旧名称', workspacePaths: [sharedPath], lastModifiedMs: 100 }]
  ]);
  const index = collectProjectIdentityIndex(summaries, [], null, [
    { id: uuid1, name: '官方新名称', workspacePaths: [sharedPath], updatedAtMs: 50 },
    { id: uuid2, name: '零会话共享项目', workspacePaths: [sharedPath], updatedAtMs: 200 }
  ]);
  assert.equal(index.projectLabels[uuid1], '官方新名称');
  assert.equal(index.projectLabels[uuid2], '零会话共享项目');
  assert.equal(index.projectAliases[sharedPath], undefined, '两个项目共享同一目录时不得写入歧义路径别名');
});

test('源码接线校验：injected-client 处理 projects_updated 实时推送并保护缓存 hostProjects 不被残缺 DOM 覆写', () => {
  const clientSrc = readFileSync(join(REPO, 'src/cdp-layer/injected-client.ts'), 'utf8');
  assert.match(clientSrc, /action\.type === 'projects_updated'/);
  assert.match(clientSrc, /cachedSwitcherData\?\.hostProjects !== undefined/);
  const sidecarSrc = readFileSync(join(REPO, 'src/cdp-layer/sidecar.ts'), 'utf8');
  assert.match(sidecarSrc, /watchOfficialProjectsChanges/);
  assert.match(sidecarSrc, /pushProjectsUpdateToActiveSessions/);
});
