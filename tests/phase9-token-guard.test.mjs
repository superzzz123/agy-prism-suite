import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const START = '# >>> agy-prism-suite managed ignore start >>>';
const END = '# <<< agy-prism-suite managed ignore end <<<';
const NOW = Date.parse('2026-11-20T12:00:00Z');

async function importTs(path) {
  const result = await build({ entryPoints: [join(repoRoot, path)], bundle: true, write: false, platform: 'node', format: 'esm', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const { detectProjectStacks, previewAntigravityIgnore, applyAntigravityIgnore, appendAntigravityIgnoreEntry } = await importTs('src/core/ignore-generator.ts');
const { stripAnsi, compressCheckOutput, compressGitDiff, detectRetryStorm, computeUpstreamHealthPulse } = await importTs('src/core/output-compressor.ts');

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'prism-phase9-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const home = join(temp, 'home');
  const config = join(home, '.gemini', 'config');
  const root = join(temp, 'workspace');
  const outside = join(temp, 'outside');
  for (const dir of [config, root, outside]) mkdirSync(dir, { recursive: true });
  // 所有审计入口都显式覆盖用户根，绝不回退到真实的用户配置目录。
  return { temp, home, config, root, outside, auditOptions: { homeDir: home, configRootDir: config, workspaceDir: root } };
}

function put(root, name, content = '') {
  const path = join(root, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return path;
}

function mcp(root, servers) {
  return put(root, 'mcp_config.json', JSON.stringify({ mcpServers: servers }));
}

function transcript(root, name, events) {
  return put(root, name, events.map((event) => JSON.stringify(event)).join('\n') + '\n');
}

function failure(message, index = 0, extra = {}) {
  return { type: 'response', status: 'error', message, timestampMs: NOW - 10_000 + index * 100, ...extra };
}

for (const [label, features, expected] of [
  ['空项目', [], ['generic']],
  ['Node 项目', ['package.json'], ['node', 'generic']],
  ['TypeScript 项目', ['tsconfig.json'], ['node', 'generic']],
  ['Maven 项目', ['pom.xml'], ['java_maven', 'generic']],
  ['Gradle 项目', ['build.gradle'], ['java_gradle', 'generic']],
  ['Gradle Kotlin 项目', ['build.gradle.kts'], ['java_gradle', 'generic']],
  ['Python 项目', ['pyproject.toml'], ['python', 'generic']],
  ['Go 项目', ['go.mod'], ['go', 'generic']],
  ['Rust 项目', ['Cargo.toml'], ['rust', 'generic']],
  ['混合栈项目', ['package.json', 'tsconfig.json', 'pom.xml', 'build.gradle', 'requirements.txt', 'go.mod', 'Cargo.toml'], ['node', 'java_maven', 'java_gradle', 'python', 'go', 'rust', 'generic']]
]) {
  test(`忽略规则：准确识别${label}并包含通用规则`, (t) => {
    const { root } = fixture(t);
    for (const name of features) put(root, name, '{}');
    assert.deepEqual(detectProjectStacks(root), expected);
  });
}

test('忽略规则：非法、相对、不存在以及普通文件路径均不能充当工作区', (t) => {
  const { root } = fixture(t);
  const file = put(root, 'ordinary.txt');
  for (const path of ['', '.', 'relative/project', null, undefined, `${root}\0`, `${root}/../workspace`, join(root, 'missing'), file]) {
    assert.deepEqual(detectProjectStacks(path), [], String(path));
  }
});

test('忽略规则：预览区分已有规则与建议同步规则，按文件去重估算新增忽略量', (t) => {
  const { root } = fixture(t);
  put(root, 'package.json', '{}');
  const gitignore = put(root, '.gitignore', 'node_modules/\n');
  const target = put(root, '.antigravityignore', '# 自定义规则\ndist\n');
  for (const path of ['node_modules/pkg/index.js', 'dist/app.js', 'build/app.js', 'coverage/report.txt', 'coverage/debug.log', 'notes/run.log']) put(root, path, '产物');
  const preview = previewAntigravityIgnore(root);
  assert.equal(preview.ok, true);
  assert.equal(preview.existingFile, true);
  assert.equal(preview.targetFile, join(realpathSync(root), '.antigravityignore'));
  assert.deepEqual(preview.detectedStacks, ['node', 'generic']);
  const dependency = preview.entries.find((entry) => entry.pattern === 'node_modules/');
  const dist = preview.entries.find((entry) => entry.pattern === 'dist/');
  assert.equal(dependency.alreadyPresent, false);
  assert.match(dependency.reason, /\.gitignore.*建议同步/);
  assert.equal(dependency.estimatedSkippedFiles, 1);
  assert.equal(dist.alreadyPresent, true);
  assert.equal(dist.estimatedSkippedFiles, 1);
  assert.equal(preview.entries.length, 21);
  assert.equal(preview.newEntriesCount, 20);
  assert.equal(preview.newEntriesCount, preview.entries.filter((entry) => !entry.alreadyPresent).length);
  assert.equal(preview.estimatedSkippedFiles, 5, '重叠命中 coverage 和日志模式的文件只能计一次，已有 dist 不计入新增量');
  assert.deepEqual(preview.previewBlock.trimEnd().split('\n'), [START, ...preview.entries.filter((entry) => !entry.alreadyPresent).map((entry) => entry.pattern), END]);
  assert.equal(readFileSync(gitignore, 'utf8'), 'node_modules/\n');
  assert.equal(readFileSync(target, 'utf8'), '# 自定义规则\ndist\n');
});

test('忽略规则：首次创建管理区块，再次自动应用保持内容、时间戳和备份状态不变', (t) => {
  const { root } = fixture(t);
  put(root, 'package.json', '{}');
  const preview = previewAntigravityIgnore(root);
  assert.equal(preview.existingFile, false);
  const first = applyAntigravityIgnore(root);
  assert.equal(first.ok, true);
  assert.equal(first.addedCount, preview.newEntriesCount);
  const before = readFileSync(first.targetFile, 'utf8');
  const beforeStat = statSync(first.targetFile);
  assert.equal(before, preview.previewBlock);
  assert.equal(existsSync(join(root, '.antigravityignore.prism.bak')), false);
  const second = applyAntigravityIgnore(root);
  assert.equal(second.ok, true);
  assert.equal(second.addedCount, 0);
  assert.equal(readFileSync(first.targetFile, 'utf8'), before);
  assert.equal(statSync(first.targetFile).mtimeMs, beforeStat.mtimeMs);
  assert.equal(statSync(first.targetFile).ino, beforeStat.ino);
  assert.equal(existsSync(join(root, '.antigravityignore.prism.bak')), false);
});

for (const managed of [false, true]) {
  test(`忽略规则：追加到${managed ? '已有管理区块' : '自定义文件'}时备份原文并保留自定义规则`, (t) => {
    const { root } = fixture(t);
    const original = '# 用户自定义\nprivate-artifacts/\n' + (managed ? `${START}\nold-generated/\n${END}\n` : '') + '!keep.log\n';
    const target = put(root, '.antigravityignore', original);
    const result = applyAntigravityIgnore(root, ['node_modules/', 'dist/', 'dist']);
    assert.equal(result.ok, true);
    assert.equal(result.addedCount, 2);
    assert.equal(result.skippedCount, 1);
    assert.equal(result.backupPath, join(realpathSync(root), '.antigravityignore.prism.bak'));
    assert.equal(readFileSync(result.backupPath, 'utf8'), original);
    const updated = readFileSync(target, 'utf8');
    assert.equal(updated.split(START).length - 1, 1);
    assert.equal(updated.split(END).length - 1, 1);
    assert.ok(updated.includes('# 用户自定义\nprivate-artifacts/\n'));
    assert.ok(updated.includes('!keep.log\n'));
    const block = updated.slice(updated.indexOf(START), updated.indexOf(END));
    assert.ok(block.includes('\nnode_modules/\n') && block.includes('\ndist/\n'));
    if (managed) assert.ok(block.includes('\nold-generated/\n'));
    assert.equal(applyAntigravityIgnore(root, ['dist', 'node_modules/']).addedCount, 0);
    assert.equal(readFileSync(target, 'utf8'), updated);
    assert.equal(readFileSync(result.backupPath, 'utf8'), original);
  });
}

test('忽略规则：单条追加移除前导相对标记，归一化后保持幂等', (t) => {
  const { root } = fixture(t);
  const first = appendAntigravityIgnoreEntry(root, '././generated/');
  assert.equal(first.ok, true);
  assert.equal(first.addedCount, 1);
  const content = readFileSync(first.targetFile, 'utf8');
  assert.equal(content, `${START}\ngenerated/\n${END}\n`);
  const second = appendAntigravityIgnoreEntry(root, 'generated');
  assert.equal(second.ok, true);
  assert.equal(second.addedCount, 0);
  assert.equal(second.skippedCount, 1);
  assert.equal(readFileSync(first.targetFile, 'utf8'), content);
});

test('忽略规则：空串、注释、控制字符、换行、绝对路径及父目录穿越全部拒绝', (t) => {
  const { root, outside } = fixture(t);
  const target = put(root, '.antigravityignore', 'custom/\n');
  for (const entry of ['', '   ', '# 注释', ' \t ', 'a\0b', 'a\x01b', 'a\x7fb', 'a\nb', 'a\rb', outside, 'C:\\outside', '\\\\host\\share', '~/private', '../outside', 'a/../../b', 'a\\..\\b', '!../outside']) {
    const result = appendAntigravityIgnoreEntry(root, entry);
    assert.equal(result.ok, false, JSON.stringify(entry));
    assert.equal(result.blocked, true, JSON.stringify(entry));
    assert.equal(result.addedCount, 0);
    assert.equal(readFileSync(target, 'utf8'), 'custom/\n');
    assert.equal(existsSync(join(root, '.antigravityignore.prism.bak')), false);
  }
});

for (const mode of ['工作区根软链', '目标文件软链', '备份文件软链', '.git', '.ssh', '.aws', '.gnupg', '.kube', '.docker']) {
  test(`忽略规则：路径牢笼拒绝${mode}且外部原文完整`, (t) => {
    const { temp, root, outside } = fixture(t);
    const sentinel = put(outside, '.antigravityignore', '外部自定义规则/\n');
    let workspace = root;
    if (mode === '工作区根软链') {
      workspace = join(temp, 'workspace-link');
      symlinkSync(outside, workspace, 'dir');
    } else if (mode === '目标文件软链') {
      symlinkSync(sentinel, join(root, '.antigravityignore'));
    } else if (mode === '备份文件软链') {
      put(root, '.antigravityignore', '内部自定义/\n');
      symlinkSync(sentinel, join(root, '.antigravityignore.prism.bak'));
    } else {
      workspace = join(root, mode);
      mkdirSync(workspace);
    }
    for (const selectedRoot of mode === '工作区根软链' ? [workspace, `${workspace}/`] : [workspace]) {
      for (const result of [applyAntigravityIgnore(selectedRoot, ['new/']), appendAntigravityIgnoreEntry(selectedRoot, 'another/')]) {
        assert.equal(result.ok, false);
        assert.equal(result.blocked, true);
        assert.equal(result.addedCount, 0);
      }
    }
    assert.equal(readFileSync(sentinel, 'utf8'), '外部自定义规则/\n');
    assert.equal(existsSync(join(outside, '.antigravityignore.prism.bak')), false);
    if (mode === '备份文件软链') assert.equal(readFileSync(join(root, '.antigravityignore'), 'utf8'), '内部自定义/\n');
    if (mode === '目标文件软链') assert.equal(lstatSync(join(root, '.antigravityignore')).isSymbolicLink(), true);
    if (mode.startsWith('.')) assert.equal(existsSync(join(workspace, '.antigravityignore')), false);
  });
}

test('输出压缩：移除颜色、标题、单转义和回车进度覆盖，保留最终可见文本', (t) => {
  fixture(t);
  const raw = '\x1b]0;终端标题\x07\x1b[31m失败\x1b[0m\r\n'
    + '\x1b]2;另一个标题\x1b\\\x1b7进度 10%\r进度 80%\r进度 100%\r\n\x1b8完成';
  assert.equal(stripAnsi(raw), '失败\n进度 100%\n完成');
  assert.equal(stripAnsi('\x9b32m通过\x9b0m\x9d0;标题\x9c'), '通过');
  assert.equal(stripAnsi('可见\x1b]0;未闭合标题'), '可见');
});

for (const runner of ['Maven', 'Vitest', 'Jest']) {
  test(`输出压缩：${runner} 大型失败日志节省至少百分之八十五并在小预算保全关键证据`, (t) => {
    fixture(t);
    const maven = runner === 'Maven';
    const cause = maven ? '[ERROR] IllegalStateException: missing balance' : 'AssertionError: expected balance to equal 9';
    const source = maven ? '    at acme.Pay.charge(Pay.java:42)' : '    at debit (src/billing.ts:27:11)';
    const summary = maven ? '[INFO] BUILD FAILURE' : runner === 'Vitest' ? 'Tests  1 failed | 2400 passed (2401)' : 'Tests: 1 failed, 2400 passed, 2401 total';
    const passing = Array.from({ length: 1400 }, (_, index) => maven
      ? `[INFO] Compiling module-${index}: copied generated resource into target/classes/application/component`
      : index % 2 ? ` ✓ src/components/component-${index}.test.ts (20 tests) 8ms` : `PASS src/components/component-${index}.test.ts (cached passing tests)`);
    const framework = Array.from({ length: 350 }, (_, index) => maven
      ? `    at org.springframework.context.support.AbstractApplicationContext.refresh(AbstractApplicationContext.java:${index + 100})`
      : `    at runTest (node_modules/@runner/core/dist/index.js:${index + 100}:9)`);
    const context = Array.from({ length: 35 }, (_, index) => `  diagnostic ${index}: checked account fixture and computed balance before the failing operation`);
    const raw = [...passing, cause, source, ...framework, ...context, summary, ''].join('\n');
    for (const budget of [4000, 240]) {
      const result = compressCheckOutput(raw, budget);
      assert.ok(result.originalChars >= 50_000);
      assert.equal(result.originalChars, raw.length);
      assert.equal(result.compressedChars, result.compressed.length);
      assert.ok(result.savedPercent >= 85, `${runner} 节省 ${result.savedPercent}%`);
      for (const evidence of [cause, source, summary]) assert.ok(result.compressed.includes(evidence), `预算 ${budget} 必须完整保留：${evidence}`);
      assert.equal(result.summaryLine, summary);
      assert.ok(result.droppedLines >= passing.length + framework.length);
      assert.ok(!result.compressed.includes('org.springframework.') && !result.compressed.includes('node_modules/'));
      assert.ok(result.compressed.length <= budget);
      if (budget === 240) {
        assert.equal(result.truncated, true);
        assert.match(result.compressed, /已截断/);
      }
    }
  });
}

test('差异压缩：业务差异完整保留，四类锁文件和生成物按真实增删行数折叠', (t) => {
  fixture(t);
  const business = ['diff --git a/src/app.ts b/src/app.ts', '--- a/src/app.ts', '+++ b/src/app.ts', '@@ -1,2 +1,2 @@', '-const limit = 1;', '+const limit = 2;', ' export { limit };'].join('\n');
  const paths = ['package-lock.json', 'pnpm-lock.yaml', 'dist/app.min.js', 'Cargo.lock'];
  const noise = paths.map((path) => [
    `diff --git a/${path} b/${path}`, `--- a/${path}`, `+++ b/${path}`, '@@ -1,120 +1,160 @@',
    ...Array.from({ length: 120 }, (_, index) => `-old-dependency-${index}: generated checksum abcdef0123456789`),
    ...Array.from({ length: 160 }, (_, index) => `+new-dependency-${index}: generated checksum 9876543210fedcba`)
  ].join('\n'));
  const raw = [noise[0], business, ...noise.slice(1)].join('\n') + '\n';
  const result = compressGitDiff(raw);
  assert.ok(result.compressed.includes(business));
  for (const path of paths) assert.ok(result.compressed.includes(`diff --git a/${path} b/${path} [filtered noise: +160/-120 lines]`));
  assert.ok(!result.compressed.includes('old-dependency-') && !result.compressed.includes('new-dependency-'));
  assert.ok(result.droppedLines > 0);
  assert.ok(result.savedPercent > 70);
  assert.equal(result.truncated, false);
});

for (const [label, message, kind] of [
  ['上游不可用', 'HTTP 503 Service Unavailable', 'upstream_503'],
  ['触发限流', 'HTTP 429 Too Many Requests', 'rate_limit'],
  ['响应超时', 'ETIMEDOUT request timed out', 'timeout'],
  ['同类业务错误', 'Error: invalid balance state', 'same_error']
]) {
  test(`重试风暴：${label}达到阈值才触发，中间请求和用户文本不冒充成功响应`, (t) => {
    const { root } = fixture(t);
    const events = [failure(message, 0), { type: 'request', timestampMs: NOW }, { role: 'user', content: '成功了，不用再 503 重试' }, failure(message, 1)];
    const path = transcript(root, 'events.jsonl', events);
    assert.equal(detectRetryStorm(path).detected, false);
    appendFileSync(path, '损坏记录不是成功响应\n' + JSON.stringify(failure(message, 2)) + '\n');
    const result = detectRetryStorm(path);
    assert.equal(result.detected, true);
    assert.equal(result.consecutiveCount, 3);
    assert.equal(result.threshold, 3);
    assert.equal(result.errorKind, kind);
    assert.equal(result.lastErrorAtMs, NOW - 9800);
    assert.match(result.signature, new RegExp(`^${kind}:[a-f0-9]{10}$`));
    assert.ok(result.advice.length > 0);
    assert.equal(detectRetryStorm(path, 4).detected, false);
  });
}

for (const success of [{ source: 'MODEL', content: '已完成' }, { role: 'assistant', content: '已完成' }]) {
  test(`重试风暴：${success.source ? '宿主模型' : '通用助手'}成功响应切断连续失败`, (t) => {
    const { root } = fixture(t);
    const path = transcript(root, 'events.jsonl', [...Array.from({ length: 3 }, (_, index) => failure('503 unavailable', index)), success]);
    assert.equal(detectRetryStorm(path).consecutiveCount, 0);
    appendFileSync(path, [failure('503 unavailable', 4), failure('503 unavailable', 5)].map(JSON.stringify).join('\n') + '\n');
    const result = detectRetryStorm(path);
    assert.equal(result.detected, false);
    assert.equal(result.consecutiveCount, 2);
    assert.equal(result.signature, '');
  });
}

test('重试风暴：不同错误类型和不同业务错误不能合并计数', (t) => {
  const { root } = fixture(t);
  for (const [index, messages] of [
    ['503 unavailable', '503 unavailable', 'timeout'],
    ['Error: invalid balance', 'Error: invalid balance', 'Error: missing account']
  ].entries()) {
    const path = transcript(root, `events-${index}.jsonl`, messages.map((message, position) => failure(message, position)));
    assert.equal(detectRetryStorm(path).detected, false);
    assert.equal(detectRetryStorm(path).consecutiveCount, 1);
  }
});

test('重试风暴：同场风暴签名稳定，新场风暴不同且错误样本中的凭据被脱敏', (t) => {
  const { root } = fixture(t);
  const bearer = 'phase9bearer0123456789';
  const key = 'sk-phase9key0123456789';
  const message = `HTTP 503 Bearer ${bearer} credential ${key}`;
  const events = Array.from({ length: 3 }, (_, index) => failure(message, index));
  const path = transcript(root, 'events.jsonl', events);
  const first = detectRetryStorm(path);
  assert.equal(first.detected, true);
  assert.equal(detectRetryStorm(path).signature, first.signature);
  appendFileSync(path, JSON.stringify(failure(message, 3)) + '\n');
  assert.equal(detectRetryStorm(path).signature, first.signature, '同场新增重试仍沿用起点签名');
  appendFileSync(path, [{ source: 'MODEL', content: '已恢复' }, ...events].map(JSON.stringify).join('\n') + '\n');
  const second = detectRetryStorm(path);
  assert.equal(second.detected, true);
  assert.notEqual(second.signature, first.signature);
  assert.ok(!second.sampleMessage.includes(bearer) && !second.sampleMessage.includes(key));
  assert.match(second.sampleMessage, /Bearer \[REDACTED\]/);
  assert.match(second.sampleMessage, /\[REDACTED_TOKEN\]/);
});

test('重试风暴：符号链接日志和缺失日志被拒绝，原始日志保持完整', (t) => {
  const { root, outside } = fixture(t);
  const actual = transcript(outside, 'events.jsonl', Array.from({ length: 3 }, (_, index) => failure('503 unavailable', index)));
  const before = readFileSync(actual);
  const link = join(root, 'linked.jsonl');
  symlinkSync(actual, link);
  assert.equal(detectRetryStorm(actual).detected, true);
  for (const path of [link, join(root, 'missing.jsonl')]) {
    const result = detectRetryStorm(path);
    assert.equal(result.detected, false);
    assert.equal(result.consecutiveCount, 0);
    assert.equal(result.sampleMessage, '');
  }
  assert.deepEqual(readFileSync(actual), before);
  assert.equal(computeUpstreamHealthPulse([link], 30, NOW).status, 'unknown');
});

for (const [label, successes, errors, expected, rate] of [
  ['无有效请求', 0, [], 'unknown', 0],
  ['少量偶发错误', 10, ['Error: bad input'], 'healthy', 9.1],
  ['错误率达到百分之二十', 4, ['timeout'], 'degraded', 20],
  ['至少两次错误', 20, ['timeout', 'Error: bad input'], 'degraded', 9.1],
  ['错误率达到百分之五十', 2, ['timeout', 'Error: bad input'], 'outage', 50],
  ['连续三次上游不可用', 0, ['503 unavailable', '503 unavailable', '503 unavailable'], 'outage', 100]
]) {
  test(`上游健康：${label}判定为${expected}`, (t) => {
    const { root } = fixture(t);
    const path = transcript(root, 'health.jsonl', [
      ...Array.from({ length: successes }, (_, index) => ({ role: 'assistant', content: '完成', timestampMs: NOW - index * 100 })),
      ...errors.map((message, index) => failure(message, index))
    ]);
    const result = computeUpstreamHealthPulse([path], 30, NOW);
    assert.equal(result.status, expected);
    assert.equal(result.checkedAtMs, NOW);
    assert.equal(result.totalRequests, successes + errors.length);
    assert.equal(result.errorCount, errors.length);
    assert.equal(result.errorRatePercent, rate);
    assert.equal(result.error503Count, errors.filter((message) => message.includes('503')).length);
    assert.equal(result.timeoutCount, errors.filter((message) => message.includes('timeout')).length);
  });
}

test('上游健康：窗口边界准确，带标识与匿名请求响应配对均只计一次', (t) => {
  const { root } = fixture(t);
  const start = NOW - 30 * 60_000;
  const events = [
    failure('503 过期请求', 0, { timestampMs: start - 1 }),
    failure('503 过远未来请求', 0, { timestampMs: NOW + 60_001 }),
    { type: 'error', message: '503 缺少时间' },
    { role: 'user', message: '503 只是引用文本', timestampMs: NOW },
    { type: 'request', requestId: 'first', timestampMs: start },
    { type: 'request', requestId: 'first', timestampMs: start },
    failure('503 窗口起点', 0, { requestId: 'first', timestampMs: start }),
    { type: 'request', request_id: 'second', timestampMs: NOW - 2000 },
    { source: 'MODEL', request_id: 'second', timestampMs: NOW - 1000, content: '成功' },
    { type: 'request', timestampMs: NOW },
    failure('timeout 允许的时钟偏差边界', 0, { timestampMs: NOW + 60_000 }),
    { type: 'request', requestId: 'pending', timestampMs: NOW }
  ];
  const path = transcript(root, 'health.jsonl', events);
  const result = computeUpstreamHealthPulse([path, path], 30, NOW);
  assert.equal(result.totalRequests, 4);
  assert.equal(result.errorCount, 2);
  assert.equal(result.error503Count, 1);
  assert.equal(result.timeoutCount, 1);
  assert.equal(result.errorRatePercent, 50);
  assert.deepEqual(result.recentEvents.map((event) => event.timestampMs), [NOW + 60_000, start]);
});

test('上游健康：跨日志错误按时间倒序且最多二十条，展示摘要不泄露凭据', (t) => {
  const { root } = fixture(t);
  const bearer = 'phase9healthbearer0123456789';
  const key = 'sk-phase9healthkey0123456789';
  const events = Array.from({ length: 25 }, (_, index) => failure(`503 Bearer ${bearer} ${key}`, index, { timestampMs: NOW - index * 1000 }));
  const paths = [transcript(root, 'odd.jsonl', events.filter((_, index) => index % 2)), transcript(root, 'even.jsonl', events.filter((_, index) => index % 2 === 0))];
  const result = computeUpstreamHealthPulse(paths, 30, NOW);
  assert.equal(result.totalRequests, 25);
  assert.equal(result.errorCount, 25);
  assert.equal(result.recentEvents.length, 20);
  assert.deepEqual(result.recentEvents.map((event) => event.timestampMs), Array.from({ length: 20 }, (_, index) => NOW - index * 1000));
  for (const event of result.recentEvents) {
    assert.equal(event.kind, '503');
    assert.ok(!event.summary.includes(bearer) && !event.summary.includes(key));
    assert.match(event.summary, /REDACTED/);
  }
});
