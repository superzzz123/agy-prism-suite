import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function runHook(scriptName, payload, envOverride = {}) {
  const stdout = execFileSync('node', [join(rootDir, 'dist', scriptName)], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    timeout: 8000,
    env: { ...process.env, ...envOverride }
  });
  return JSON.parse(stdout);
}

test('Phase 2 Hooks：SessionStart 托管上游 agy-fast 快照注入与开关短路', () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-h1-'));
  try {
    const out = runHook(
      'hook-session-start.mjs',
      { conversationId: 'test-conv-1', cwd: rootDir },
      { PLUGIN_DATA: dataDir }
    );
    const msg = out?.injectSteps?.[0]?.systemMessage?.systemMessage || '';
    assert.ok(msg.length > 40, '应注入非空启动快照');
    assert.ok(
      msg.includes('agy-prism-suite') || msg.includes('[agy-fast'),
      '快照应包含工作区信息或上游标识'
    );
    assert.ok(Buffer.byteLength(msg, 'utf8') <= 2000);

    // 仅关闭 sessionSnapshot 子开关时立即短路返回 {}
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ fastSuite: { sessionSnapshot: false } }));
    const snapOff = runHook(
      'hook-session-start.mjs',
      { conversationId: 'test-conv-1', cwd: rootDir },
      { PLUGIN_DATA: dataDir }
    );
    assert.deepEqual(snapOff, {});

    // 关闭旧字段 modules.fastTools 后也应双向兼容短路返回 {}
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ modules: { fastTools: false } }));
    const offOut = runHook(
      'hook-session-start.mjs',
      { conversationId: 'test-conv-1', cwd: rootDir },
      { PLUGIN_DATA: dataDir }
    );
    assert.deepEqual(offOut, {});
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('Phase 2 Hooks：PreInvocation 压缩后恢复、凭据脱敏与去重', () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-h2-'));
  const workDir = mkdtempSync(join(tmpdir(), 'agy-prism-w2-'));
  try {
    const transcript = join(workDir, 'transcript.jsonl');
    const lines = [
      JSON.stringify({ type: 'USER_INPUT', content: '请修复认证模块，临时令牌 sk-liveSecretToken99887766 不要泄露' }),
      JSON.stringify({ type: 'PLANNER_RESPONSE', content: '好的，我先检查认证配置。' }),
      JSON.stringify({ type: 'CHECKPOINT', step_index: 3, created_at: '2026-11-26T17:00:00Z' }),
      JSON.stringify({ type: 'USER_INPUT', content: '继续下一步验证' })
    ];
    writeFileSync(transcript, `${lines.join('\n')}\n`, 'utf8');

    const first = runHook(
      'hook-compact-rehydrate.mjs',
      { conversationId: 'conv-cp-1', transcriptPath: transcript, workspacePaths: [workDir] },
      { PLUGIN_DATA: dataDir }
    );
    const injected = first?.injectSteps?.[0]?.systemMessage?.systemMessage || '';
    assert.ok(injected.includes('[agy-prism-suite post-compact rehydration]'));
    assert.ok(!injected.includes('sk-liveSecretToken99887766'), '敏感令牌必须脱敏');
    assert.ok(injected.includes('[REDACTED_TOKEN]'));

    // 同一检查点二次调用应去重短路
    const second = runHook(
      'hook-compact-rehydrate.mjs',
      { conversationId: 'conv-cp-1', transcriptPath: transcript, workspacePaths: [workDir] },
      { PLUGIN_DATA: dataDir }
    );
    assert.deepEqual(second, {});
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('Phase 2 Hooks：Stop 自动命名递归与非桌面路径安全短路', () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-h3-'));
  try {
    const cliSkipped = runHook(
      'hook-auto-title.mjs',
      {
        hookEventName: 'Stop',
        conversationId: 'conv-cli-1',
        transcriptPath: '/tmp/.gemini/antigravity-cli/brain/conv-cli-1/transcript.jsonl'
      },
      { PLUGIN_DATA: dataDir }
    );
    assert.deepEqual(cliSkipped, {});

    const recursiveSkipped = runHook(
      'hook-auto-title.mjs',
      { hookEventName: 'Stop', conversationId: 'conv-1', transcriptPath: '/Users/u/.gemini/antigravity/brain/conv-1/t.jsonl' },
      { PLUGIN_DATA: dataDir, PRISM_TITLE_WORKER: '1' }
    );
    assert.deepEqual(recursiveSkipped, {});
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
});

test('Phase 3 MCP：5 合 1 编码提速工具与只读 Git 白名单校验', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'agy-prism-f-'));
  const workDir = mkdtempSync(join(tmpdir(), 'agy-prism-fw-'));
  const sampleFile = join(workDir, 'demo.ts');
  writeFileSync(sampleFile, 'export function hello(name: string) {\n  return `hi ${name}`;\n}\n', 'utf8');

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
    await call('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } });

    // 1. batch_search（含拦截非只读 git）
    const searchRes = await call('tools/call', {
      name: 'prism_batch_search',
      arguments: {
        cwd: workDir,
        queries: [
          { type: 'text', pattern: 'hello' },
          { type: 'glob', pattern: '*.ts' },
          { type: 'git', pattern: 'push --force' }
        ]
      }
    });
    const searchTxt = searchRes.result?.content?.[0]?.text || '';
    assert.ok(searchTxt.includes('demo.ts'));
    assert.ok(searchTxt.includes('[git 拦截]'));

    // 2. quick_outline
    const outlineRes = await call('tools/call', {
      name: 'prism_quick_outline',
      arguments: { cwd: workDir, paths: ['demo.ts'] }
    });
    assert.ok((outlineRes.result?.content?.[0]?.text || '').includes('function hello'));

    // 3. apply_edits + verify
    const editRes = await call('tools/call', {
      name: 'prism_apply_edits',
      arguments: {
        cwd: workDir,
        edits: [{ path: 'demo.ts', hunks: [{ target: 'hi ${name}', replacement: 'hello ${name}' }] }],
        verify: 'grep -q "hello" demo.ts'
      }
    });
    assert.equal(editRes.result?.isError, false);
    assert.ok(readFileSync(sampleFile, 'utf8').includes('hello ${name}'));

    // 4. run_checks
    const chkRes = await call('tools/call', {
      name: 'prism_run_checks',
      arguments: {
        cwd: workDir,
        commands: [
          { name: 'ok-1', command: 'echo pass1' },
          { name: 'ok-2', command: 'echo pass2' }
        ]
      }
    });
    assert.equal(chkRes.result?.isError, false);
    assert.ok((chkRes.result?.content?.[0]?.text || '').includes('[PASS'));
  } finally {
    proc.stdin.end();
    proc.kill('SIGTERM');
    rmSync(dataDir, { recursive: true, force: true });
    rmSync(workDir, { recursive: true, force: true });
  }
});
