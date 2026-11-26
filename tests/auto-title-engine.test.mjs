import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

test('净室自动命名引擎：开关持久化、模型/思考等级与自定义提示词 MCP 配置闭环', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-at-'));
  const proc = spawn('node', [join(rootDir, 'dist', 'mcp-server.mjs'), `--data-dir=${dataDir}`], {
    stdio: ['pipe', 'pipe', 'pipe']
  });
  let nextId = 1;
  const pending = new Map();
  let buf = '';
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    buf += chunk;
    let idx = buf.indexOf('\n');
    while (idx >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (line) {
        const msg = JSON.parse(line);
        const w = pending.get(msg.id);
        if (w) {
          pending.delete(msg.id);
          w(msg);
        }
      }
      idx = buf.indexOf('\n');
    }
  });
  const call = (method, params = {}) =>
    new Promise((res) => {
      const id = nextId++;
      pending.set(id, res);
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });

  try {
    await call('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'at-test', version: '1' } });

    // 1. 默认配置校验
    const initGet = await call('tools/call', { name: 'app_settings', arguments: { action: 'get' } });
    const s0 = initGet.result?.structuredContent?.settings;
    assert.equal(s0.autoTitle.enabled, true);
    assert.equal(s0.modules.autoTitle, true);
    assert.equal(s0.autoTitle.model, 'gemini-3.8-flash');
    assert.equal(s0.autoTitle.effort, 'low');
    assert.equal(s0.autoTitle.customPrompt, '');

    // 2. 更新模型、思考等级与自定义提示词
    const customRule = '统一使用 [模块名] 核心目标 格式，不使用 emoji，不超过 24 字。';
    const upd1 = await call('tools/call', {
      name: 'app_settings',
      arguments: {
        action: 'update',
        patch: {
          autoTitle: {
            model: 'claude-sonnet-5-5',
            effort: 'high',
            customPrompt: customRule,
            respectManualRename: false
          }
        }
      }
    });
    const s1 = upd1.result?.structuredContent?.settings;
    assert.equal(s1.autoTitle.model, 'claude-sonnet-5-5');
    assert.equal(s1.autoTitle.effort, 'high');
    assert.equal(s1.autoTitle.customPrompt, customRule);
    assert.equal(s1.autoTitle.respectManualRename, false);
    assert.equal(s1.autoTitle.avoidSiblingDuplicate, true, '未改动的子开关应保留');

    // 3. 关闭 autoTitle.enabled 应同步关闭 modules.autoTitle，且 Stop Hook 立即短路返回 {}
    const updOff = await call('tools/call', {
      name: 'app_settings',
      arguments: { action: 'update', patch: { autoTitle: { enabled: false } } }
    });
    const s2 = updOff.result?.structuredContent?.settings;
    assert.equal(s2.autoTitle.enabled, false);
    assert.equal(s2.modules.autoTitle, false);

    const hookOut = execFileSync('node', [join(rootDir, 'dist', 'hook-auto-title.mjs'), 'hook'], {
      input: JSON.stringify({
        hookEventName: 'Stop',
        conversationId: 'conv-off-1',
        transcriptPath: '/Users/u/.gemini/antigravity/brain/conv-off-1/transcript.jsonl'
      }),
      encoding: 'utf8',
      timeout: 5000,
      env: { ...process.env, PLUGIN_DATA: dataDir }
    });
    assert.deepEqual(JSON.parse(hookOut), {});

    // 4. 清空 customPrompt 恢复默认规则，并确认 overview 返回默认规则模板与统计对象
    await call('tools/call', {
      name: 'app_settings',
      arguments: { action: 'update', patch: { autoTitle: { enabled: true, customPrompt: '' } } }
    });
    const ov = await call('tools/call', {
      name: 'app_get_overview',
      arguments: { mode: 'dashboard' }
    });
    const payload = ov.result?.structuredContent;
    assert.equal(payload.settings.autoTitle.customPrompt, '');
    assert.ok(String(payload.autoTitleDefaultPrompt || '').includes('｜'));
    assert.equal(typeof payload.autoTitleUsage?.totalCalls, 'number');
  } finally {
    proc.stdin.end();
    proc.kill('SIGTERM');
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('净室自动命名引擎：模型思考对齐、默认规则 vs 自定义规则 Prompt 与双模式校验', async () => {
  // 通过构建产物验证规则与解析函数导出行为（直接测试构建后的源码逻辑通过 esbuild 模块校验）
  const out = execFileSync(
    'node',
    [
      '--input-type=module',
      '-e',
      `
      import assert from 'node:assert/strict';
      import { build } from 'esbuild';
      const res = await build({
        entryPoints: [${JSON.stringify(join(rootDir, 'src/core/auto-title-service.ts'))}],
        bundle: true, write: false, platform: 'node', format: 'esm', external: ['node:sqlite']
      });
      const modUrl = 'data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].text).toString('base64');
      const m = await import(modUrl);

      // 1. 模型 + 思考等级组合与不支持档位回退
      assert.equal(m.resolveCliModelAndEffort('gemini-3.8-flash', 'medium').cliModel, 'gemini-3.8-flash-medium');
      assert.equal(m.resolveCliModelAndEffort('gemini-3.8-flash', 'xhigh').cliModel, 'gemini-3.8-flash-high');
      assert.equal(m.resolveCliModelAndEffort('gemini-4-neon', 'xhigh').cliModel, 'gemini-4-neon-xhigh');
      assert.equal(m.resolveCliModelAndEffort('gpt-oss-120b', 'high').cliModel, 'gpt-oss-120b-medium');
      assert.equal(m.resolveCliModelAndEffort('custom-future-model', 'high').cliModel, 'custom-future-model');

      // 2. 自定义提示词 vs 默认规则切换
      const defP = m.buildAutoTitlePrompt({
        customPrompt: '   ',
        currentTitle: '',
        siblingTitles: [],
        firstUserGoal: '开发新功能',
        recentTurns: [{ role: 'user', text: '开发新功能' }]
      });
      assert.equal(defP.ruleMode, 'default');
      assert.ok(defP.prompt.includes('【默认命名规则】'));

      const cusP = m.buildAutoTitlePrompt({
        customPrompt: '所有标题必须以 [WR] 开头且不含 emoji',
        currentTitle: '',
        siblingTitles: [],
        firstUserGoal: '开发新功能',
        recentTurns: [{ role: 'user', text: '开发新功能' }]
      });
      assert.equal(cusP.ruleMode, 'custom');
      assert.ok(cusP.prompt.includes('所有标题必须以 [WR] 开头且不含 emoji'));
      assert.ok(!cusP.prompt.includes('【默认命名规则】'));

      // 3. 双模式标题校验：默认规则严格校验 emoji + ｜，自定义规则放宽结构限制但守住安全底线
      assert.equal(m.validateTitleCandidate('🧩 自动命名｜自定义规则', false), '🧩 自动命名｜自定义规则');
      assert.equal(m.validateTitleCandidate('[WR] 自动命名优化', false), null);
      assert.equal(m.validateTitleCandidate('[WR] 自动命名优化', true), '[WR] 自动命名优化');
      assert.equal(m.validateTitleCandidate('[WR] sk-secret123456', true), null);
      assert.equal(m.validateTitleCandidate('https://evil.test/a', true), null);
      console.log('AUTO_TITLE_UNIT_OK');
      `
    ],
    { cwd: rootDir, encoding: 'utf8', timeout: 15_000 }
  );
  assert.ok(out.includes('AUTO_TITLE_UNIT_OK'));
});
