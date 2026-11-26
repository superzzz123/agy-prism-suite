import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

async function importTs(relPath) {
  const res = await esbuild({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  return import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64')}`);
}

test('任务进度引擎：叶子节点去重计分、update_steps 解析与工具轨迹统计', async () => {
  const { parseMarkdownChecklistLeaves, TaskProgressService } = await importTs('src/core/task-progress.ts');

  const md = [
    '- [ ] 父任务（含子项不应重复计分）',
    '  - [x] 子项 1',
    '  - [/] 子项 2',
    '  - [ ] 子项 3',
    '- [x] 独立完成项'
  ].join('\n');
  const leaves = parseMarkdownChecklistLeaves(md);
  assert.equal(leaves.length, 4);
  assert.equal(leaves.filter((l) => l.status === 'done').length, 2);
  assert.equal(leaves.filter((l) => l.status === 'in_progress').length, 1);

  const brainDir = mkdtempSync(join(tmpdir(), 'agy-prism-task-'));
  try {
    const cid = 'conv-demo-001';
    const logDir = join(brainDir, cid, '.system_generated', 'logs');
    mkdirSync(logDir, { recursive: true });
    const now = new Date().toISOString();
    const lines = [
      JSON.stringify({ step_index: 1, source: 'USER', type: 'USER_INPUT', status: 'DONE', created_at: now }),
      JSON.stringify({
        step_index: 2,
        source: 'MODEL',
        type: 'PLANNER_RESPONSE',
        status: 'DONE',
        created_at: now,
        tool_calls: [
          {
            name: 'update_steps',
            args: {
              // 模拟真实 Antigravity transcript.jsonl 中 steps 被编码为 JSON 字符串的格式
              steps: JSON.stringify([
                { title: '调研代码', status: 'done' },
                { title: '实现核心功能', status: 'in_progress' },
                { title: '执行验证', status: 'pending' }
              ])
            }
          },
          { name: 'update_focus', args: { focus: '正在实现核心模块' } },
          { name: 'read_file', args: { Path: '/tmp/foo/demo.ts' } }
        ]
      })
    ];
    writeFileSync(join(logDir, 'transcript.jsonl'), `${lines.join('\n')}\n`, 'utf8');

    const svc = new TaskProgressService(brainDir);
    const snap = svc.getTaskProgress(cid);
    assert.ok(snap);
    assert.equal(snap.source, 'steps');
    assert.equal(snap.totalSteps, 3);
    assert.equal(snap.completedSteps, 1);
    assert.equal(snap.percent, 33);
    assert.equal(snap.headline, '正在实现核心模块');
    assert.equal(snap.toolCallCount, 1);
    assert.equal(snap.recentTimeline.length, 1);
    assert.match(snap.recentTimeline[0].label, /demo\.ts/);
  } finally {
    rmSync(brainDir, { recursive: true, force: true });
  }
});

test('5 套动效主题、强调色、宠物角色与增强开关持久化校验', async () => {
  const { loadSettings, saveSettings } = await importTs('src/shared/settings.ts');
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-settings-'));
  try {
    const saved = saveSettings(dir, {
      appearance: { theme: 'aurora', motionLevel: 'subtle', accentPreset: 'iris' },
      layer2Cdp: {
        enabled: true,
        mascot: true,
        mascotSpecies: 'quantum-fox',
        mascotDuo: true,
        taskProgress: true,
        unreadBadge: true,
        codeFold: true
      }
    });
    assert.equal(saved.appearance.theme, 'aurora');
    assert.equal(saved.appearance.motionLevel, 'subtle');
    assert.equal(saved.appearance.accentPreset, 'iris');
    assert.equal(saved.layer2Cdp.mascotSpecies, 'quantum-fox');
    assert.equal(saved.layer2Cdp.mascotDuo, true);
    assert.equal(saved.layer2Cdp.codeFold, true);

    const reloaded = loadSettings(dir);
    assert.equal(reloaded.appearance.theme, 'aurora');
    assert.equal(reloaded.layer2Cdp.mascotSpecies, 'quantum-fox');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('全量系统设置及下拉选择项翻译覆盖与自适应 SVG 品牌图标校验', async () => {
  const { getLocalePack, translateHostText } = await importTs('src/i18n/registry.ts');
  const zhCN = getLocalePack('zh-CN');
  const zhTW = getLocalePack('zh-TW');

  // 系统设置常见项与下拉选择项
  assert.equal(translateHostText('Always Proceed', zhCN), '始终自动执行');
  assert.equal(translateHostText('Request Review', zhCN), '每次请求审核');
  assert.equal(translateHostText('Proceed in Sandbox', zhCN), '仅在沙盒内自动执行');
  assert.equal(translateHostText('Send Immediately', zhCN), '立即打断并发送');
  assert.equal(translateHostText('Bottom Panel', zhCN), '底部面板');
  assert.equal(translateHostText('Side Panel', zhCN), '侧边面板');
  assert.equal(translateHostText('Outside of folders file access policy', zhCN), '工作区外文件访问策略');
  assert.equal(translateHostText('Browser JavaScript execution policy', zhCN), '浏览器 JavaScript 执行策略');
  assert.equal(
    translateHostText('Controls whether terminal commands require your approval before running.', zhCN),
    '控制终端命令在执行前是否需要你的手动确认。'
  );
  assert.equal(translateHostText('Always Proceed', zhTW), '始終自動執行');
  assert.equal(translateHostText('Started 3 subagents', zhCN), '已启动 3 个子代理');
  assert.equal(translateHostText('Ask anything, @ to mention, / for actions', zhCN), '随便问点什么，@ 提及文件，/ 触发快捷指令');

  // 词典规模校验（确保全量系统设置词典真正载入）
  assert.ok(Object.keys(zhCN.exact).length >= 520, `zh-CN 词条数应 >= 520，当前 ${Object.keys(zhCN.exact).length}`);

  // 全新自适应 SVG 图标检查：无深黑实底框、支持 prefers-color-scheme: dark、含棱镜多面体与折射光谱
  const svg = readFileSync(join(ROOT, 'assets', 'logo.svg'), 'utf8');
  assert.match(svg, /prefers-color-scheme:\s*dark/);
  assert.ok(!svg.includes('#090c14'), '新图标不应包含沉重深黑底框');
  assert.match(svg, /<polygon/);
});
