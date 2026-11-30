import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

let tsImportSeq = 0;
async function importTs(relPath) {
  const res = await build({
    entryPoints: [join(rootDir, relPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node22'
  });
  return import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text).toString('base64')}#${++tsImportSeq}`);
}

function isolatedHomeEnv(fakeHome) {
  return {
    HOME: fakeHome,
    USERPROFILE: fakeHome,
    HOMEDRIVE: '',
    HOMEPATH: fakeHome
  };
}

function runNodeScript(scriptRel, inputObj, envOverride = {}, extraArgs = []) {
  const stdout = execFileSync(process.execPath, [join(rootDir, scriptRel), ...extraArgs], {
    input: inputObj === null ? undefined : JSON.stringify(inputObj),
    encoding: 'utf8',
    timeout: 8000,
    env: { ...process.env, ...envOverride }
  });
  return stdout;
}

function runMcpCall(dataDir, toolName, toolArgs = {}, envOverride = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    const proc = spawn(process.execPath, [join(rootDir, 'dist', 'mcp-server.mjs'), `--data-dir=${dataDir}`], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, ...envOverride }
    });
    let buf = '';
    const pending = new Map();
    let seq = 1;
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buf += chunk;
      let idx = buf.indexOf('\n');
      while (idx >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (line) {
          const msg = JSON.parse(line);
          const fn = pending.get(msg.id);
          if (fn) {
            pending.delete(msg.id);
            fn(msg);
          }
        }
        idx = buf.indexOf('\n');
      }
    });
    const send = (method, params = {}) =>
      new Promise((res) => {
        const id = seq++;
        pending.set(id, res);
        proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
      });

    const timer = setTimeout(() => {
      proc.kill();
      rejectPromise(new Error(`MCP call timeout: ${toolName}`));
    }, 10_000);

    (async () => {
      try {
        await send('initialize', {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'phase7-test', version: '0.3.0' }
        });
        const resp = await send('tools/call', { name: toolName, arguments: toolArgs });
        clearTimeout(timer);
        proc.kill();
        resolvePromise(resp);
      } catch (err) {
        clearTimeout(timer);
        proc.kill();
        rejectPromise(err);
      }
    })();
  });
}

test('Phase 7 (M7.1)：PreToolUse 安全闸门拦截 .env 与高危命令，未命中时返回必填 decision（命令走 ask / 文件走 allow）', () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-p7-g-'));
  const workDir = mkdtempSync(join(tmpdir(), 'agy-prism-p7-w-'));
  try {
    // 默认关闭状态应返回合法必填 decision（绝不输出 {} 触发 fail-closed）
    const offRes = JSON.parse(
      runNodeScript(
        'dist/hook-pre-tool-guard.mjs',
        {
          conversationId: 'c1',
          cwd: workDir,
          toolCall: { name: 'read_file', args: { Path: join(workDir, '.env') } }
        },
        { PLUGIN_DATA: dataDir }
      )
    );
    assert.deepEqual(offRes, { decision: 'allow' });

    // 开启敏感文件闸门与高危命令闸门
    writeFileSync(
      join(dataDir, 'settings.json'),
      JSON.stringify({
        guardrails: { sensitiveFileGate: true, dangerousCommandGate: true, largeReadHint: false }
      })
    );

    const envRes = JSON.parse(
      runNodeScript(
        'dist/hook-pre-tool-guard.mjs',
        {
          conversationId: 'c1',
          cwd: workDir,
          toolCall: { name: 'read_file', args: { Path: join(workDir, '.env.production') } }
        },
        { PLUGIN_DATA: dataDir }
      )
    );
    assert.equal(envRes.decision, 'force_ask');

    // .env.example 模板应放行
    const exampleRes = JSON.parse(
      runNodeScript(
        'dist/hook-pre-tool-guard.mjs',
        {
          conversationId: 'c1',
          cwd: workDir,
          toolCall: { name: 'read_file', args: { Path: join(workDir, '.env.example') } }
        },
        { PLUGIN_DATA: dataDir }
      )
    );
    assert.deepEqual(exampleRes, { decision: 'allow' });

    // 高危命令变体全拦截（rm -rf /*、git push --force、TRUNCATE/DROP）
    for (const cmd of [
      'rm -rf /tmp-not-root && rm -rf /',
      'rm -rf /*',
      'git push origin main --force',
      'mysql -e "TRUNCATE TABLE users;"',
      'psql -c "DROP DATABASE prod;"'
    ]) {
      const dangerousRes = JSON.parse(
        runNodeScript(
          'dist/hook-pre-tool-guard.mjs',
          { conversationId: 'c1', cwd: workDir, toolCall: { name: 'run_command', args: { CommandLine: cmd } } },
          { PLUGIN_DATA: dataDir }
        )
      );
      assert.equal(dangerousRes.decision, 'force_ask', `高危命令必须强制人工确认: ${cmd}`);
    }

    // 未知工具名与空工具名必须走 ask（绝不误 allow）
    for (const name of ['', 'unknown_custom_tool']) {
      const unkRes = JSON.parse(
        runNodeScript(
          'dist/hook-pre-tool-guard.mjs',
          { conversationId: 'c1', cwd: workDir, toolCall: { name, args: {} } },
          { PLUGIN_DATA: dataDir }
        )
      );
      assert.deepEqual(unkRes, { decision: 'ask' });
    }

    // 安全命令返回 ask（尊重宿主 Always Allow 缓存绝不绕过审批）
    const safeCmd = JSON.parse(
      runNodeScript(
        'dist/hook-pre-tool-guard.mjs',
        {
          conversationId: 'c1',
          cwd: workDir,
          toolCall: { name: 'run_command', args: { CommandLine: 'npm test' } }
        },
        { PLUGIN_DATA: dataDir }
      )
    );
    assert.deepEqual(safeCmd, { decision: 'ask' });
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('Phase 7 (M7.1)：PreInvocation 0-Token 死循环提醒通过 metadata.user_markdown 展示且 systemMessage 置空', () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-p7-loop-'));
  const workDir = mkdtempSync(join(tmpdir(), 'agy-prism-p7-lw-'));
  try {
    const transcript = join(workDir, 'transcript.jsonl');
    const lines = [
      JSON.stringify({ type: 'USER_INPUT', content: '修一下编译报错' }),
      JSON.stringify({ type: 'ERROR_MESSAGE', status: 'ERROR', content: 'error TS2304: Cannot find name foo' }),
      JSON.stringify({ type: 'ERROR_MESSAGE', status: 'ERROR', content: 'error TS2304: Cannot find name foo' }),
      JSON.stringify({ type: 'ERROR_MESSAGE', status: 'ERROR', content: 'error TS2304: Cannot find name foo' })
    ];
    writeFileSync(transcript, `${lines.join('\n')}\n`, 'utf8');

    const first = JSON.parse(
      runNodeScript(
        'dist/hook-compact-rehydrate.mjs',
        { conversationId: 'loop-1', transcriptPath: transcript, workspacePaths: [workDir] },
        { PLUGIN_DATA: dataDir }
      )
    );
    const step = first?.injectSteps?.[0]?.systemMessage;
    assert.ok(step, '连续 3 次报错应触发 0-Token 死循环提醒');
    assert.equal(step.systemMessage, '', 'systemMessage 必须为空，确保 0 Token 污染模型上下文');
    assert.ok(step.metadata?.user_markdown?.includes('死循环提示'));

    // 紧接着再次触发应防刷屏去重
    const second = JSON.parse(
      runNodeScript(
        'dist/hook-compact-rehydrate.mjs',
        { conversationId: 'loop-1', transcriptPath: transcript, workspacePaths: [workDir] },
        { PLUGIN_DATA: dataDir }
      )
    );
    assert.deepEqual(second, {});

    // 正常步骤恢复后报错计数必须清零，不再误判死循环
    const recoveredTranscript = join(workDir, 'transcript-ok.jsonl');
    writeFileSync(
      recoveredTranscript,
      [
        JSON.stringify({ type: 'ERROR_MESSAGE', status: 'ERROR', content: 'err 1' }),
        JSON.stringify({ type: 'ERROR_MESSAGE', status: 'ERROR', content: 'err 2' }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', status: 'DONE', content: '问题已解决' }),
        JSON.stringify({ type: 'ERROR_MESSAGE', status: 'ERROR', content: 'new isolated err' })
      ].join('\n') + '\n',
      'utf8'
    );
    const notLoop = JSON.parse(
      runNodeScript(
        'dist/hook-compact-rehydrate.mjs',
        { conversationId: 'loop-ok', transcriptPath: recoveredTranscript, workspacePaths: [workDir] },
        { PLUGIN_DATA: dataDir }
      )
    );
    assert.deepEqual(notLoop, {}, '正常步骤打断后的零散报错不应触发死循环提醒');
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('Phase 7 (M7.2)：PreToolUse WAL 快照捕获/行级 Diff/安全恢复及逃逸防护', async () => {
  const { listWalSnapshots, computeWalDiff, restoreWalSnapshot } = await importTs('src/core/wal-undo.ts');
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-p7-wal-'));
  const workDir = mkdtempSync(join(tmpdir(), 'agy-prism-p7-git-'));
  const outsideDir = mkdtempSync(join(tmpdir(), 'agy-prism-p7-out-'));
  try {
    const srcFile = join(workDir, 'app.ts');
    writeFileSync(srcFile, 'export const v = 1;\n', 'utf8');

    // 1. 开启 WAL 并通过 PreToolUse 捕获修改前快照
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ walUndo: { enabled: true } }));
    const hookOut = JSON.parse(
      runNodeScript(
        'dist/hook-pre-tool-guard.mjs',
        {
          conversationId: 'wal-conv-1',
          stepIdx: 7,
          cwd: workDir,
          workspacePaths: [workDir],
          toolCall: { name: 'edit_file', args: { Path: srcFile } }
        },
        { PLUGIN_DATA: dataDir }
      )
    );
    assert.deepEqual(hookOut, { decision: 'allow' });

    // 模拟 AI 误改文件
    writeFileSync(srcFile, 'export const v = 999;\n// broken\n', 'utf8');

    const items = listWalSnapshots(dataDir, 'wal-conv-1');
    assert.equal(items.length, 1);
    const snapId = items[0].id;

    // 核验行级 Unified Diff
    const diff = computeWalDiff(dataDir, snapId);
    assert.equal(diff.ok, true);
    assert.equal(diff.changed, true);
    assert.ok(diff.unifiedDiff.includes('-export const v = 1;'));
    assert.ok(diff.unifiedDiff.includes('+export const v = 999;'));

    // 越界恢复应被路径牢笼拦截
    const badRestore = restoreWalSnapshot(dataDir, snapId, [outsideDir]);
    assert.equal(badRestore.ok, false);

    // 合法工作区恢复应还原文件并生成反向快照
    const okRestore = restoreWalSnapshot(dataDir, snapId, [workDir]);
    assert.equal(okRestore.ok, true);
    assert.ok(okRestore.reverseSnapshotId);
    assert.equal(readFileSync(srcFile, 'utf8'), 'export const v = 1;\n');

    // 符号链接逃逸（文件软链、目录软链、悬空软链）均应被 WAL 拒绝捕获
    const secretOutside = join(outsideDir, 'outside.ts');
    writeFileSync(secretOutside, 'secret', 'utf8');
    const escapeLink = join(workDir, 'escape.ts');
    symlinkSync(secretOutside, escapeLink);
    const escapeDirLink = join(workDir, 'escape-dir');
    symlinkSync(outsideDir, escapeDirLink, 'dir');
    const danglingLink = join(workDir, 'dangling.ts');
    symlinkSync(join(outsideDir, 'not-yet.ts'), danglingLink);
    for (const target of [escapeLink, join(escapeDirLink, 'outside.ts'), danglingLink]) {
      runNodeScript(
        'dist/hook-pre-tool-guard.mjs',
        {
          conversationId: 'wal-conv-sym',
          stepIdx: 9,
          cwd: workDir,
          workspacePaths: [workDir],
          toolCall: { name: 'edit_file', args: { Path: target } }
        },
        { PLUGIN_DATA: dataDir }
      );
    }
    const symList = listWalSnapshots(dataDir, 'wal-conv-sym');
    assert.equal(symList.length, 0, '任何符号链接逃逸路径绝不可被 WAL 捕获');

    // 嵌套尚未创建的目录中的新文件：可被 WAL 捕获（existedBefore=false），撤回时安全删除新建文件
    const nestedNew = join(workDir, 'nested', 'sub', 'brand-new.ts');
    runNodeScript(
      'dist/hook-pre-tool-guard.mjs',
      {
        conversationId: 'wal-conv-new',
        stepIdx: 11,
        cwd: workDir,
        workspacePaths: [workDir],
        toolCall: { name: 'write_file', args: { Path: nestedNew } }
      },
      { PLUGIN_DATA: dataDir }
    );
    mkdirSync(join(workDir, 'nested', 'sub'), { recursive: true });
    writeFileSync(nestedNew, 'export const created = true;\n', 'utf8');
    const newList = listWalSnapshots(dataDir, 'wal-conv-new');
    assert.equal(newList.length, 1);
    assert.equal(newList[0].existedBefore, false);
    const undoNew = restoreWalSnapshot(dataDir, newList[0].id, [workDir]);
    assert.equal(undoNew.ok, true);
    assert.equal(existsSync(nestedNew), false, '撤回新建文件快照后应删除该新建文件');
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(workDir, { recursive: true, force: true });
    rmSync(outsideDir, { recursive: true, force: true });
  }
});

test('Phase 7 (M7.3 & M7.4)：CLI StatusLine 极速渲染、脱敏配置导出导入、4 档预设与冲突诊断', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-p7-cli-'));
  const fakeHome = mkdtempSync(join(tmpdir(), 'agy-prism-p7-home-'));
  try {
    // 准备脱敏配额缓存
    writeFileSync(
      join(dataDir, 'quota-latest.json'),
      JSON.stringify({
        fetchedAtMs: Date.now(),
        state: 'available',
        groups: [{ displayName: 'Gemini', buckets: [{ window: '5h', remainingPercent: 82 }, { window: 'weekly', remainingPercent: 64 }] }]
      })
    );

    const out = runNodeScript(
      'dist/cli-statusline.mjs',
      {
        model: 'gemini-4-neon',
        context_window: { used_tokens: 45000, max_tokens: 200000 },
        sandbox: false,
        tps: 68.4
      },
      { PLUGIN_DATA: dataDir },
      ['--data-dir', dataDir, '--style', 'ascii']
    );
    assert.ok(out.includes('gemini-4-neon'));
    assert.ok(out.includes('23%'));
    assert.ok(out.includes('5h:82%'));
    assert.ok(out.includes('7d:64%'));
    assert.ok(out.includes('SANDBOX:OFF'));

    // CLI StatusLine 容错：stdin 为 null 时不崩且保留 ASCII 风格
    const nullStdinOut = execFileSync(
      process.execPath,
      [join(rootDir, 'dist/cli-statusline.mjs'), '--data-dir', dataDir, '--style', 'ascii'],
      { input: 'null', encoding: 'utf8', timeout: 8000, env: { ...process.env, PLUGIN_DATA: dataDir } }
    );
    assert.ok(!nullStdinOut.includes('\x1b['), 'ASCII 模式遇到 null stdin 不应输出 ANSI 颜色或崩溃');

    // 测试脱敏导出自动清除 webhookUrl，导入校验 schema + 保留原机 Webhook + 支持覆盖 cacheTtlOverridesSec
    await runMcpCall(dataDir, 'app_settings', {
      action: 'update',
      patch: { notifications: { webhookEnabled: true, webhookUrl: 'https://open.feishu.cn/open-apis/bot/v2/hook/secret123' } }
    });
    const expResp = await runMcpCall(dataDir, 'app_settings_backup', { action: 'export' });
    const exp = expResp?.result?.structuredContent;
    assert.equal(exp.ok, true);
    assert.ok(!exp.json.includes('secret123'), '导出的配置 JSON 必须剥离私有 Webhook URL');
    assert.ok(exp.strippedFields.includes('notifications.webhookUrl'));

    // 导入空对象与非法 schema 必须被拒绝
    const badEmptyImport = await runMcpCall(dataDir, 'app_settings_backup', { action: 'import', rawJson: '{}' });
    assert.equal(badEmptyImport?.result?.structuredContent?.ok, false);
    const badSchemaImport = await runMcpCall(dataDir, 'app_settings_backup', {
      action: 'import',
      rawJson: JSON.stringify({ schema: 'other-tool/v1', settings: { appearance: { theme: 'nord' } } })
    });
    assert.equal(badSchemaImport?.result?.structuredContent?.ok, false);

    // 合法导入携带恶意外部 webhookUrl 时，必须强行沿用原机 webhookUrl（防劫持），同时可覆写 cacheTtlOverridesSec
    const parsedExport = JSON.parse(exp.json);
    parsedExport.settings.notifications.webhookUrl = 'https://attacker.example.com/steal';
    parsedExport.settings.telemetry.cacheTtlOverridesSec = { gemini: 180 };
    const okImport = await runMcpCall(dataDir, 'app_settings_backup', {
      action: 'import',
      rawJson: JSON.stringify(parsedExport)
    });
    assert.equal(okImport?.result?.structuredContent?.ok, true);
    assert.equal(
      okImport?.result?.structuredContent?.settings?.notifications?.webhookUrl,
      'https://open.feishu.cn/open-apis/bot/v2/hook/secret123',
      '导入绝不可覆盖原机 Webhook 地址'
    );
    assert.deepEqual(okImport?.result?.structuredContent?.settings?.telemetry?.cacheTtlOverridesSec, { gemini: 180 });

    const presetResp = await runMcpCall(dataDir, 'app_settings_backup', { action: 'apply_preset', presetId: 'focus' });
    assert.equal(presetResp?.result?.structuredContent?.ok, true);
    assert.equal(presetResp?.result?.structuredContent?.settings?.guardrails?.sensitiveFileGate, true);
    assert.equal(presetResp?.result?.structuredContent?.settings?.appearance?.compactDensity, true);

    // 模拟已安装冲突插件与全局 Skills 测试冲突诊断及 CLI wire/unwire 幂等（同时隔离 HOME 与 USERPROFILE）
    const homeEnv = isolatedHomeEnv(fakeHome);
    mkdirSync(join(fakeHome, '.gemini', 'config', 'plugins', 'agy-fast'), { recursive: true });
    mkdirSync(join(fakeHome, '.gemini', 'config', 'skills', 'demo-skill'), { recursive: true });
    writeFileSync(join(fakeHome, '.gemini', 'config', 'skills', 'demo-skill', 'SKILL.md'), '# Demo Skill\nhello world\n');
    const cliDir = join(fakeHome, '.gemini', 'antigravity-cli');
    mkdirSync(cliDir, { recursive: true });
    writeFileSync(join(cliDir, 'settings.json'), JSON.stringify({ theme: 'dark', keepMe: true }), 'utf8');

    const docResp = await runMcpCall(dataDir, 'app_conflict_doctor', {}, homeEnv);
    const doc = docResp?.result?.structuredContent?.report;
    assert.ok(doc.conflicts.some((c) => c.pluginName === 'agy-fast'));
    assert.equal(doc.skillFootprint.totalSkills, 1);
    assert.equal(doc.preToolGuardHookEnabled, false);

    // 宿主 config.json 将冲突插件标记为禁用后，强制刷新应立即消除冲突告警
    writeFileSync(
      join(fakeHome, '.gemini', 'config', 'config.json'),
      JSON.stringify({ plugins: { 'agy-fast': { enabled: false } } }),
      'utf8'
    );
    const docAfterDisableResp = await runMcpCall(dataDir, 'app_conflict_doctor', { forceRefresh: true }, homeEnv);
    const docAfterDisable = docAfterDisableResp?.result?.structuredContent?.report;
    assert.equal(docAfterDisable.conflicts.length, 0, 'config.json 中已禁用的冲突插件不应继续报错');

    const wireResp = await runMcpCall(dataDir, 'app_cli_hud_control', { action: 'wire' }, homeEnv);
    assert.equal(wireResp?.result?.structuredContent?.ok, true);
    assert.equal(wireResp?.result?.structuredContent?.state?.wiredToPrism, true);
    const wiredJson = JSON.parse(readFileSync(join(cliDir, 'settings.json'), 'utf8'));
    assert.equal(wiredJson.keepMe, true, '接入 CLI 状态栏不可破坏用户原有其他配置');
    assert.ok(wiredJson.statusLine?.command?.includes('cli-statusline.mjs'));

    const unwireResp = await runMcpCall(dataDir, 'app_cli_hud_control', { action: 'unwire' }, homeEnv);
    assert.equal(unwireResp?.result?.structuredContent?.ok, true);
    assert.equal(unwireResp?.result?.structuredContent?.state?.wiredToPrism, false);
    const unwiredJson = JSON.parse(readFileSync(join(cliDir, 'settings.json'), 'utf8'));
    assert.equal(unwiredJson.keepMe, true);
    assert.equal(unwiredJson.statusLine, undefined);

    // 非对象 JSON（如数组）不应被 cli-wiring 覆盖破坏
    writeFileSync(join(cliDir, 'settings.json'), '[]', 'utf8');
    const badWireResp = await runMcpCall(dataDir, 'app_cli_hud_control', { action: 'wire' }, homeEnv);
    assert.equal(badWireResp?.result?.structuredContent?.ok, false);
    assert.equal(readFileSync(join(cliDir, 'settings.json'), 'utf8'), '[]');
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(fakeHome, { recursive: true, force: true });
  }
});
