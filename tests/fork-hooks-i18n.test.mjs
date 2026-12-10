import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import * as esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

function encodeVarint(value) {
  const bytes = [];
  let v = BigInt(value);
  while (v >= 0x80n) {
    bytes.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  bytes.push(Number(v));
  return Buffer.from(bytes);
}
function encodeLenField(fieldNo, payload) {
  const buf = typeof payload === 'string' ? Buffer.from(payload, 'utf8') : Buffer.from(payload);
  return Buffer.concat([encodeVarint((fieldNo << 3) | 2), encodeVarint(buf.length), buf]);
}
function encodeVarintField(fieldNo, value) {
  return Buffer.concat([encodeVarint((fieldNo << 3) | 0), encodeVarint(value)]);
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

async function loadModules() {
  const outDir = mkdtempSync(join(tmpdir(), 'agy-f5-hooks-'));
  await esbuild.build({
    entryPoints: [
      join(repoRoot, 'src/core/auto-title-service.ts'),
      join(repoRoot, 'src/hooks/compact-rehydrate.ts'),
      join(repoRoot, 'src/cdp-layer/dom-i18n.ts'),
      join(repoRoot, 'src/shared/settings.ts'),
      join(repoRoot, 'src/i18n/host-registry.ts'),
      join(repoRoot, 'src/i18n/locales/host-zh-CN.ts'),
      join(repoRoot, 'src/i18n/locales/host-zh-TW.ts')
    ],
    outdir: outDir,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  return {
    autoTitle: await import(pathToFileURL(join(outDir, 'core/auto-title-service.mjs')).href),
    rehydrate: await import(pathToFileURL(join(outDir, 'hooks/compact-rehydrate.mjs')).href),
    domI18n: await import(pathToFileURL(join(outDir, 'cdp-layer/dom-i18n.mjs')).href),
    settings: await import(pathToFileURL(join(outDir, 'shared/settings.mjs')).href),
    hostReg: await import(pathToFileURL(join(outDir, 'i18n/host-registry.mjs')).href),
    zhCN: await import(pathToFileURL(join(outDir, 'i18n/locales/host-zh-CN.mjs')).href),
    zhTW: await import(pathToFileURL(join(outDir, 'i18n/locales/host-zh-TW.mjs')).href),
    cleanup: () => rmSync(outDir, { recursive: true, force: true })
  };
}

test('F5 Fork 自动命名增量 Prompt、压缩恢复分叉边界与 Worktree 路径重映射、宿主汉化断开零开销', async () => {
  const mods = await loadModules();
  const cacheParent = join(repoRoot, 'node_modules', '.cache');
  mkdirSync(cacheParent, { recursive: true });
  const sandbox = realpathSync(mkdtempSync(join(cacheParent, 'f5-hooks-box-')));
  const appDir = join(sandbox, 'antigravity');
  const dataDir = join(sandbox, 'plugin-data');
  const mainRepo = join(sandbox, 'main-repo');
  const wtRepo = join(sandbox, 'wt-fork');
  mkdirSync(join(appDir, 'conversations'), { recursive: true });
  mkdirSync(mainRepo, { recursive: true });
  mkdirSync(dataDir, { recursive: true });

  try {
    // 1. 验证 buildAutoTitlePrompt 支持 Fork 增量目标与父标题避重
    const built = mods.autoTitle.buildAutoTitlePrompt({
      ruleMode: 'preset',
      rulePreset: 'concise',
      customPrompt: '',
      currentTitle: '认证模块架构重构',
      projectHint: 'main-repo',
      siblingTitles: ['认证模块架构重构'],
      firstUserGoal: '改用 OAuth2 PKCE 实现单点登录',
      recentTurns: [{ role: 'user', text: '改用 OAuth2 PKCE 实现单点登录' }],
      forkContext: {
        branchGoal: '改用 OAuth2 PKCE 实现单点登录',
        parentBackground: '梳理认证模块现状并排查过期刷新逻辑',
        parentTitle: '认证模块架构重构'
      }
    });
    assert.match(built.prompt, /"is_fork_branch": true/);
    assert.match(built.prompt, /"branch_goal": "改用 OAuth2 PKCE 实现单点登录"/);
    assert.match(built.prompt, /"parent_title_to_differentiate": "认证模块架构重构"/);

    // 2. 构建真实 Git 主仓 + Worktree 并写入 Fork SQLite（forkStepIndex = 10 -> forkBase = 11）
    runGit(mainRepo, ['init', '-b', 'main']);
    writeFileSync(join(mainRepo, 'DESIGN.md'), '# Main Design\n', 'utf8');
    writeFileSync(join(mainRepo, 'auth.ts'), 'export const auth = 1;\n', 'utf8');
    runGit(mainRepo, ['add', '.']);
    runGit(mainRepo, ['commit', '-m', 'init']);
    runGit(mainRepo, ['worktree', 'add', '-b', 'feat/pkce', wtRepo]);
    writeFileSync(join(wtRepo, 'auth.ts'), 'export const auth = "pkce";\n', 'utf8');

    const parentCid = '11111111-1111-4111-8111-111111111111';
    const forkCid = '22222222-2222-4222-8222-222222222222';
    const forkDb = new DatabaseSync(join(appDir, 'conversations', `${forkCid}.db`));
    forkDb.exec(`
      CREATE TABLE trajectory_meta (id INTEGER PRIMARY KEY, trajectory_type INTEGER);
      CREATE TABLE parent_references (idx INTEGER PRIMARY KEY, data BLOB);
    `);
    forkDb.prepare('INSERT INTO trajectory_meta VALUES (1, 4)').run();
    const pref = Buffer.concat([
      encodeLenField(1, 'parent-traj'),
      encodeVarintField(2, 10),
      encodeVarintField(5, 2),
      encodeLenField(6, parentCid)
    ]);
    forkDb.prepare('INSERT INTO parent_references VALUES (0, ?)').run(pref);
    forkDb.close();

    // 2a. 父历史压缩点（step_index = 6 < forkBase 11）必须被跳过，绝不重复注入 42KB
    const logsDir = join(appDir, 'brain', forkCid, '.system_generated', 'logs');
    mkdirSync(logsDir, { recursive: true });
    const transcriptPath = join(logsDir, 'transcript.jsonl');
    writeFileSync(
      transcriptPath,
      [
        JSON.stringify({ step_index: 2, type: 'USER_INPUT', content: '父会话旧任务' }),
        JSON.stringify({ step_index: 6, type: 'CHECKPOINT', created_at: '2026-12-01T00:00:00Z' })
      ].join('\n')
    );
    const resPre = mods.rehydrate.runCompactRehydrate(
      { conversationId: forkCid, transcriptPath, workspacePaths: [wtRepo] },
      { dataDir, appDataDir: appDir }
    );
    assert.equal(resPre.injected, false);
    assert.equal(resPre.reason, 'pre_fork_checkpoint_skipped');

    // 2b. 本分支新增压缩点（step_index = 18 >= forkBase 11）：正常恢复 + 将主仓 auth.ts 路径重映射至当前 Worktree + 输出 userMarkdown
    writeFileSync(
      transcriptPath,
      [
        JSON.stringify({ step_index: 2, type: 'USER_INPUT', content: '父会话旧任务' }),
        JSON.stringify({ step_index: 6, type: 'CHECKPOINT', created_at: '2026-12-01T00:00:00Z' }),
        JSON.stringify({ step_index: 12, type: 'USER_INPUT', content: '在新分支改用 PKCE' }),
        JSON.stringify({ step_index: 14, type: 'EDIT_FILE', content: `Edited ${join(mainRepo, 'auth.ts')}` }),
        JSON.stringify({ step_index: 18, type: 'CHECKPOINT', created_at: '2026-12-10T01:00:00Z' })
      ].join('\n')
    );
    const resPost = mods.rehydrate.runCompactRehydrate(
      { conversationId: forkCid, transcriptPath, workspacePaths: [wtRepo] },
      { dataDir, appDataDir: appDir }
    );
    assert.equal(resPost.injected, true);
    assert.ok((resPost.remappedFileCount ?? 0) >= 1, '主仓路径应安全重映射至当前 Worktree');
    assert.ok(resPost.payload?.includes(join(wtRepo, 'auth.ts')), '恢复清单中应指向当前 Worktree 的 auth.ts');
    assert.ok(resPost.userMarkdown && resPost.userMarkdown.includes('Prism Suite'), '应生成官方 user_markdown 提示');

    // 3. 验证 hideVoiceButton 设置默认值与持久化 + v2.38/v2.39 简繁词条
    const defaults = mods.settings.mergeSettings({});
    assert.equal(defaults.layer2Cdp.hideVoiceButton, false);
    const updated = mods.settings.mergeSettings({ layer2Cdp: { hideVoiceButton: true } });
    assert.equal(updated.layer2Cdp.hideVoiceButton, true);
    assert.equal(mods.hostReg.translateHostText('Voice mode', mods.zhCN.HOST_LOCALE_ZH_CN), '语音模式');
    assert.equal(mods.hostReg.translateHostText('Bring your own key', mods.zhTW.HOST_LOCALE_ZH_TW), '自帶 API 金鑰 (BYOK)');

    // 4. 验证 HostDomTranslator 关闭宿主汉化（apply(null)）后彻底断开 MutationObserver（零流式 CPU 开销）
    let disconnected = false;
    const prevDoc = globalThis.document;
    const prevMO = globalThis.MutationObserver;
    try {
      globalThis.MutationObserver = class {
        observe() {}
        disconnect() { disconnected = true; }
        takeRecords() { return []; }
      };
      globalThis.document = {
        body: {
          nodeType: 1,
          tagName: 'BODY',
          childNodes: [],
          attributes: [],
          isConnected: true,
          hasAttribute() { return false; },
          getAttribute() { return null; },
          setAttribute() {},
          matches() { return false; },
          closest() { return null; }
        },
        addEventListener() {},
        removeEventListener() {}
      };
      const tr = new mods.domI18n.HostDomTranslator();
      assert.equal(tr.isObserving(), false);
      tr.apply(mods.zhCN.HOST_LOCALE_ZH_CN);
      assert.equal(tr.isObserving(), true);
      tr.apply(null);
      assert.equal(tr.isObserving(), false, '关闭宿主汉化后 MutationObserver 必须立即断开');
      assert.equal(disconnected, true);
    } finally {
      globalThis.document = prevDoc;
      globalThis.MutationObserver = prevMO;
    }
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
    mods.cleanup();
  }
});
