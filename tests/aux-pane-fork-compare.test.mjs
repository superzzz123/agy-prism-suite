import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

test('F9: MCP Server open_prism_dashboard 声明官方 global + aux_pane 双入口且无冗余侧栏壳', () => {
  const serverSrc = readFileSync(join(repoRoot, 'src/mcp/server.ts'), 'utf8');
  assert.match(serverSrc, /type:\s*'global'/);
  assert.match(serverSrc, /type:\s*'aux_pane'/);
  assert.doesNotMatch(serverSrc, /open_prism_monitor/);
});

test('F9: Hooks CLI 输出官方 systemMessage.metadata.user_markdown（零模型上下文冗余）', () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-f9-hook-data-'));
  const workDir = mkdtempSync(join(tmpdir(), 'agy-f9-hook-work-'));
  try {
    const startStdout = execFileSync(process.execPath, [join(repoRoot, 'dist', 'hook-session-start.mjs')], {
      input: JSON.stringify({ conversationId: 'conv-start-1', cwd: repoRoot }),
      encoding: 'utf8',
      timeout: 8000,
      env: { ...process.env, PLUGIN_DATA: dataDir }
    });
    const startJson = JSON.parse(startStdout);
    assert.ok(startJson?.injectSteps?.[0]?.systemMessage?.systemMessage);
    assert.match(startJson?.injectSteps?.[0]?.systemMessage?.metadata?.user_markdown || '', /Prism Suite/);

    const transcript = join(workDir, 'transcript.jsonl');
    writeFileSync(
      transcript,
      [
        JSON.stringify({ type: 'USER_INPUT', content: '检查工作台总览视图' }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', content: '已完成精简并保留核心监控卡片。' }),
        JSON.stringify({ type: 'CHECKPOINT', step_index: 4, created_at: '2026-12-10T08:00:00Z' }),
        JSON.stringify({ type: 'USER_INPUT', content: '请执行单测校验' })
      ].join('\n') + '\n',
      'utf8'
    );
    const rehydrateStdout = execFileSync(process.execPath, [join(repoRoot, 'dist', 'hook-compact-rehydrate.mjs')], {
      input: JSON.stringify({ conversationId: 'conv-cp-f9', transcriptPath: transcript, workspacePaths: [workDir] }),
      encoding: 'utf8',
      timeout: 8000,
      env: { ...process.env, PLUGIN_DATA: dataDir }
    });
    const rehydrateJson = JSON.parse(rehydrateStdout);
    const userMd = rehydrateJson?.injectSteps?.[0]?.systemMessage?.metadata?.user_markdown || '';
    assert.match(userMd, /Prism Suite 压缩恢复已触发/);
    assert.match(userMd, /检查点/);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('工作台总览已移除「同源 Fork 多分支对比」卡片且保留 aux_pane 侧栏样式', () => {
  const overviewSrc = readFileSync(join(repoRoot, 'src/app-ui/usage-overview.ts'), 'utf8');
  const appSrc = readFileSync(join(repoRoot, 'src/app-ui/app.ts'), 'utf8');
  const cssSrc = readFileSync(join(repoRoot, 'src/app-ui/styles.css'), 'utf8');
  assert.doesNotMatch(overviewSrc, /renderOverviewForkCompareCard|ov-fork-compare-card|同源 Fork 多分支对比/);
  assert.doesNotMatch(appSrc, /forkCompareMode|ov-fork-mode-btn/);
  assert.doesNotMatch(cssSrc, /\.ov-fork-families-list|\.ov-fork-role-pill/);
  assert.match(cssSrc, /\.ov-aux-pill\s*\{/, '保留 aux_pane 紧凑侧栏徽标样式');
});
