import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const START = '# >>> agy-prism-suite managed ignore start >>>';
const END = '# <<< agy-prism-suite managed ignore end <<<';

async function importTs(path) {
  const result = await build({ entryPoints: [join(repoRoot, path)], bundle: true, write: false, platform: 'node', format: 'esm', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const { detectProjectStacks, previewAntigravityIgnore, applyAntigravityIgnore, appendAntigravityIgnoreEntry } = await importTs('src/core/ignore-generator.ts');

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'prism-phase9-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const home = join(temp, 'home');
  const config = join(home, '.gemini', 'config');
  const root = join(temp, 'workspace');
  const outside = join(temp, 'outside');
  for (const dir of [config, root, outside]) mkdirSync(dir, { recursive: true });
  return { temp, home, config, root, outside, auditOptions: { homeDir: home, configRootDir: config, workspaceDir: root } };
}

function put(root, name, content = '') {
  const path = join(root, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return path;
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
