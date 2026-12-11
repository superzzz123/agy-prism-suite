import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

test('净室自动命名引擎：开关持久化、预置规则切换、模型/思考等级与自定义提示词 MCP 配置闭环', async () => {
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

    // 1. 默认配置校验（新默认规则应为极简直述 concise）
    const initGet = await call('tools/call', { name: 'app_settings', arguments: { action: 'get' } });
    const s0 = initGet.result?.structuredContent?.settings;
    assert.equal(s0.autoTitle.enabled, true);
    assert.equal(s0.modules.autoTitle, true);
    assert.equal(s0.autoTitle.model, 'gemini-4-hydrogen');
    assert.equal(s0.autoTitle.effort, 'low');
    assert.equal(s0.autoTitle.ruleMode, 'preset');
    assert.equal(s0.autoTitle.rulePreset, 'concise');
    assert.equal(s0.autoTitle.customPrompt, '');

    // 2. 切换预置规则并验证持久化
    const updPreset = await call('tools/call', {
      name: 'app_settings',
      arguments: {
        action: 'update',
        patch: { autoTitle: { rulePreset: 'topic-first' } }
      }
    });
    const sPreset = updPreset.result?.structuredContent?.settings;
    assert.equal(sPreset.autoTitle.ruleMode, 'preset');
    assert.equal(sPreset.autoTitle.rulePreset, 'topic-first');

    // 3. 兼容旧调用：仅更新 customPrompt 非空时自动切到 custom 模式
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
    assert.equal(s1.autoTitle.ruleMode, 'custom');
    assert.equal(s1.autoTitle.customPrompt, customRule);
    assert.equal(s1.autoTitle.respectManualRename, false);
    assert.equal(s1.autoTitle.avoidSiblingDuplicate, true, '未改动的子开关应保留');

    // 4. 切回预置规则时应保留已填写的 customPrompt 方便后续切换回来
    const updBackPreset = await call('tools/call', {
      name: 'app_settings',
      arguments: {
        action: 'update',
        patch: { autoTitle: { ruleMode: 'preset', rulePreset: 'tag-lite' } }
      }
    });
    const sBack = updBackPreset.result?.structuredContent?.settings;
    assert.equal(sBack.autoTitle.ruleMode, 'preset');
    assert.equal(sBack.autoTitle.rulePreset, 'tag-lite');
    assert.equal(sBack.autoTitle.customPrompt, customRule);

    // 5. 关闭 autoTitle.enabled 应同步关闭 modules.autoTitle，且 Stop Hook 立即短路返回 {}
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

    // 6. 清空 customPrompt 恢复推荐默认预置，并确认 overview 返回极简直述默认模板与统计对象
    await call('tools/call', {
      name: 'app_settings',
      arguments: { action: 'update', patch: { autoTitle: { enabled: true, rulePreset: 'concise', customPrompt: '' } } }
    });
    const ov = await call('tools/call', {
      name: 'app_get_overview',
      arguments: { mode: 'dashboard' }
    });
    const payload = ov.result?.structuredContent;
    assert.equal(payload.settings.autoTitle.ruleMode, 'preset');
    assert.equal(payload.settings.autoTitle.rulePreset, 'concise');
    assert.equal(payload.settings.autoTitle.customPrompt, '');
    assert.ok(String(payload.autoTitleDefaultPrompt || '').includes('极简直述'));
    assert.ok(String(payload.autoTitleDefaultPrompt || '').includes('禁止使用任何 emoji'));
    assert.equal(typeof payload.autoTitleUsage?.totalCalls, 'number');
  } finally {
    proc.stdin.end();
    proc.kill('SIGTERM');
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('净室自动命名引擎：模型思考对齐、多套预置 vs 自定义规则 Prompt 与分风格校验', async () => {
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

      // 1. 默认模型置顶为 Hydrogen、已下架 3.8 Flash 自动迁移、思考等级组合与不支持档位回退
      assert.equal(m.AUTO_TITLE_MODEL_PRESETS[0].id, 'gemini-4-hydrogen');
      assert.ok(!m.AUTO_TITLE_MODEL_PRESETS.some((p) => p.id === 'gemini-3.8-flash'), '已下架的 gemini-3.8-flash 不应继续出现在模型预设列表');
      assert.equal(m.resolveCliModelAndEffort('', 'low').cliModel, 'gemini-4-hydrogen-low');
      assert.equal(m.resolveCliModelAndEffort('gemini-4-hydrogen', 'medium').cliModel, 'gemini-4-hydrogen-medium');
      assert.equal(m.resolveCliModelAndEffort('gemini-4-hydrogen', 'xhigh').cliModel, 'gemini-4-hydrogen-xhigh');
      assert.equal(m.resolveCliModelAndEffort('gemini-3.8-flash', 'medium').cliModel, 'gemini-4-hydrogen-medium');
      assert.equal(m.resolveCliModelAndEffort('gemini-3.8-flash-low', 'high').cliModel, 'gemini-4-hydrogen-high');
      assert.equal(m.resolveCliModelAndEffort('gemini-4-argon', 'xhigh').cliModel, 'gemini-4-argon-high');
      assert.equal(m.resolveCliModelAndEffort('gemini-4-neon', 'xhigh').cliModel, 'gemini-4-neon-xhigh');
      assert.equal(m.resolveCliModelAndEffort('gpt-oss-120b', 'high').cliModel, 'gpt-oss-120b-medium');
      assert.equal(m.resolveCliModelAndEffort('custom-future-model', 'high').cliModel, 'custom-future-model');

      // 2. 预置规则清单完整性与示例样式检查
      assert.equal(m.DEFAULT_AUTO_TITLE_RULE_PRESET_ID, 'concise');
      assert.ok(m.AUTO_TITLE_RULE_PRESETS.length >= 5);
      for (const preset of m.AUTO_TITLE_RULE_PRESETS) {
        assert.ok(preset.label && preset.summary && preset.formatHint && preset.prompt);
        assert.ok(preset.examples.length >= 3, preset.id + ' 应提供至少 3 条参考示例');
      }

      // 3. 预置规则 vs 自定义提示词切换
      const defP = m.buildAutoTitlePrompt({
        customPrompt: '   ',
        currentTitle: '',
        siblingTitles: [],
        firstUserGoal: '开发新功能',
        recentTurns: [{ role: 'user', text: '开发新功能' }]
      });
      assert.equal(defP.ruleMode, 'preset');
      assert.equal(defP.rulePreset, 'concise');
      assert.ok(defP.prompt.includes('【预置命名规则：极简直述】'));

      const tagP = m.buildAutoTitlePrompt({
        ruleMode: 'preset',
        rulePreset: 'tag-lite',
        customPrompt: '已保存的旧自定义草稿不应生效',
        currentTitle: '',
        siblingTitles: [],
        firstUserGoal: '排查登录超时',
        recentTurns: [{ role: 'user', text: '排查登录超时' }]
      });
      assert.equal(tagP.ruleMode, 'preset');
      assert.equal(tagP.rulePreset, 'tag-lite');
      assert.ok(tagP.prompt.includes('【预置命名规则：轻量标签】'));
      assert.ok(!tagP.prompt.includes('已保存的旧自定义草稿不应生效'));

      const cusP = m.buildAutoTitlePrompt({
        customPrompt: '所有标题必须以 [WR] 开头且不含 emoji',
        currentTitle: '',
        siblingTitles: [],
        firstUserGoal: '开发新功能',
        recentTurns: [{ role: 'user', text: '开发新功能' }]
      });
      assert.equal(cusP.ruleMode, 'custom');
      assert.ok(cusP.prompt.includes('所有标题必须以 [WR] 开头且不含 emoji'));
      assert.ok(!cusP.prompt.includes('【预置命名规则：'));

      // 4. 分风格候选标题校验：默认极简直述去花哨、轻量标签规范括号、旧版严格校验、自定义守住安全底线
      assert.equal(m.validateTitleCandidate('优化自动命名规则与预置设置', false), '优化自动命名规则与预置设置');
      assert.equal(
        m.validateTitleCandidate('🧩 自动命名｜规则优化', { ruleMode: 'preset', rulePreset: 'concise' }),
        '自动命名 规则优化',
        '极简直述应自动剥离偶发 emoji 与竖线分隔符'
      );
      assert.equal(
        m.validateTitleCandidate('[优化] 自动命名预置规则与设置页', { ruleMode: 'preset', rulePreset: 'tag-lite' }),
        '[优化] 自动命名预置规则与设置页'
      );
      assert.equal(
        m.validateTitleCandidate('【排查】结算接口 502', { ruleMode: 'preset', rulePreset: 'tag-lite' }),
        '[排查] 结算接口 502'
      );
      assert.equal(
        m.validateTitleCandidate('普通无标签标题', { ruleMode: 'preset', rulePreset: 'tag-lite' }),
        null
      );
      assert.equal(
        m.validateTitleCandidate('🧩 自动命名｜自定义规则', { ruleMode: 'preset', rulePreset: 'legacy-emoji' }),
        '🧩 自动命名｜自定义规则'
      );
      assert.equal(
        m.validateTitleCandidate('没有表情与竖线', { ruleMode: 'preset', rulePreset: 'legacy-emoji' }),
        null
      );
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

test('自动命名设置页：展示预置规则候选、切换预置更新示例样式并支持切换自定义规则', async () => {
  const out = execFileSync(
    'node',
    [
      '--input-type=module',
      '-e',
      `
      import assert from 'node:assert/strict';
      import { build } from 'esbuild';
      const [viewBundle, settingsBundle] = await Promise.all([
        build({
          entryPoints: [${JSON.stringify(join(rootDir, 'src/app-ui/settings-view.ts'))}],
          bundle: true, write: false, platform: 'node', format: 'esm'
        }),
        build({
          entryPoints: [${JSON.stringify(join(rootDir, 'src/shared/settings.ts'))}],
          bundle: true, write: false, platform: 'node', format: 'esm'
        })
      ]);
      const viewMod = await import('data:text/javascript;base64,' + Buffer.from(viewBundle.outputFiles[0].text).toString('base64'));
      const setMod = await import('data:text/javascript;base64,' + Buffer.from(settingsBundle.outputFiles[0].text).toString('base64'));

      const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const baseData = {
        pluginVersion: '0.3.0',
        dataDir: '/tmp/test',
        settings: setMod.mergeSettings({}),
        quota: { available: false, windows: [], models: [], refreshedAtMs: Date.now() },
        activeSession: { conversationId: 'conv-1', title: '测试会话', turnCount: 2, updatedAtMs: Date.now() },
        complianceChecks: []
      };

      // 0. 旧配置落盘的已下架 gemini-3.8-flash 应通过 mergeSettings 自动迁移至 gemini-4-hydrogen
      assert.equal(setMod.mergeSettings({}).autoTitle.model, 'gemini-4-hydrogen');
      assert.equal(setMod.mergeSettings({ autoTitle: { model: 'gemini-3.8-flash' } }).autoTitle.model, 'gemini-4-hydrogen');
      assert.equal(setMod.mergeSettings({ autoTitle: { model: 'gemini-3.8-flash-low' } }).autoTitle.model, 'gemini-4-hydrogen');
      assert.equal(setMod.mergeSettings({ layer2Cdp: { mascotModel: 'gemini-3.8-flash' } }).layer2Cdp.mascotModel, 'gemini-4-hydrogen');
      assert.equal(setMod.mergeSettings({ layer2Cdp: { mascotModel: 'auto' } }).layer2Cdp.mascotModel, 'auto');

      // 1. 默认预置模式：渲染全部预置卡片与「极简直述」示例样式参考
      const htmlConcise = viewMod.renderSettingsAutotitleSection({
        data: baseData,
        sectionFilter: 'autotitle',
        titlePromptDraft: null,
        esc,
        fmtTime: () => '12:00'
      });
      assert.ok(htmlConcise.includes('预置 · 极简直述'));
      assert.ok(htmlConcise.includes('示例样式参考 · 极简直述'));
      assert.ok(htmlConcise.includes('优化自动命名规则与预置设置'));
      assert.ok(htmlConcise.includes('data-rule-preset="topic-first"'));
      assert.ok(htmlConcise.includes('data-rule-preset="tag-lite"'));
      assert.ok(htmlConcise.includes('id="auto-title-prompt-fork-preset"'));

      // 2. 切换为「轻量标签」预置后，示例样式参考同步切换
      const dataTag = {
        ...baseData,
        settings: setMod.mergeSettings({ autoTitle: { ruleMode: 'preset', rulePreset: 'tag-lite' } })
      };
      const htmlTag = viewMod.renderSettingsAutotitleSection({
        data: dataTag,
        sectionFilter: 'autotitle',
        titlePromptDraft: null,
        esc,
        fmtTime: () => '12:00'
      });
      assert.ok(htmlTag.includes('预置 · 轻量标签'));
      assert.ok(htmlTag.includes('示例样式参考 · 轻量标签'));
      assert.ok(htmlTag.includes('[优化] 自动命名预置规则与设置页'));
      assert.ok(htmlTag.includes('id="auto-title-preset-reset"'));

      // 3. 切换为自定义模式后，显示自定义规则编辑框、模板载入与保存按钮
      const dataCustom = {
        ...baseData,
        settings: setMod.mergeSettings({ autoTitle: { ruleMode: 'custom', customPrompt: '只用 10 字以内中文概括' } })
      };
      const htmlCustom = viewMod.renderSettingsAutotitleSection({
        data: dataCustom,
        sectionFilter: 'autotitle',
        titlePromptDraft: null,
        esc,
        fmtTime: () => '12:00'
      });
      assert.ok(htmlCustom.includes('id="auto-title-prompt-input"'));
      assert.ok(htmlCustom.includes('id="auto-title-template-select"'));
      assert.ok(htmlCustom.includes('id="auto-title-prompt-save"'));
      assert.ok(htmlCustom.includes('只用 10 字以内中文概括'));
      console.log('AUTO_TITLE_UI_OK');
      `
    ],
    { cwd: rootDir, encoding: 'utf8', timeout: 15_000 }
  );
  assert.ok(out.includes('AUTO_TITLE_UI_OK'));
});
