import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
async function importTs(path) {
  const result = await build({ entryPoints: [join(repoRoot, path)], bundle: true, write: false, platform: 'node', format: 'esm', target: 'node22' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}
const { READONLY_PRESET_PREFIXES, hasShellMetaOrInjection, evaluateReadonlyCommand } = await importTs('src/core/readonly-cmd-allowlist.ts');
const enabled = { enabled: true, presets: ['git_read', 'fs_read', 'test_check'] };

// 每一项单独登记测试，避免循环中的早期失败掩盖其余攻击样本。
const metaAttacks = [
  'git status; id', 'git status && id', 'git status || id', 'git status & id',
  'cat public.txt | sort', 'ls > out', 'ls >> out', 'ls 2> out', 'ls 2>&1', 'cat < input',
  'ls `id`', 'ls $(id)', 'cat <(id)', 'ls >(id)', 'ls ${IFS}', 'ls $HOME', 'ls $1', 'ls $VAR', 'ls $IFS',
  'ls\nid', 'ls\rid', 'ls\0id', 'ls\u2028id', 'ls\u2029id', 'ls\x01id', 'ls\x08id', 'ls\x0bid', 'ls\x0cid', 'ls\x1fid', 'ls\x7fid',
  'RM -rf /', 'Sudo ls', 'g""it status', "'g'it status", '"cat" public.txt', "'r''m' -rf .", 'l\\s', 'g\\it status',
  'cat \\.env', 'ls \\', 'cat "a;rm -rf /"', 'cat "unfinished', "ls 'unfinished", 'IFS=, git status', 'GIT_SSH_COMMAND=helper git status',
  ...['eval', 'xargs', 'sudo', 'su', 'rm', 'chmod', 'chown', 'tee', 'dd', 'curl', 'wget', 'mkfs', 'exec', 'source',
    'sh', 'bash', 'zsh', 'fish', 'cmd', 'powershell', 'pwsh', 'kill', 'pkill', 'killall', '/bin/rm', '/usr/bin/sudo', '/bin/RM.exe', 'cmd.cmd', 'pwsh.bat', 'curl.com']
    .map((word) => `ls ${word}`),
  'ls /usr/bin/"su"do', 'ls r""m', 'cat "quoted|pipe"'
];
for (const [index, command] of metaAttacks.entries()) {
  test(`M11 注入防线 ${index + 1}: ${JSON.stringify(command)}`, () => {
    assert.equal(typeof hasShellMetaOrInjection(command), 'string');
    const result = evaluateReadonlyCommand(command, enabled);
    assert.equal(result.allow, false);
    assert.equal(result.decision, 'force_ask');
    assert.equal(result.requiresForceAsk, true);
    assert.equal(result.blockedBy, 'metachar');
  });
}

const unsafeAttacks = [
  ...['-D', '-d', '-m', '-M', '-c', '-C', '-f', '-u', '-l', '--delete', '--move', '--copy', '--force', '--edit-description',
    '--set-upstream-to', '--set-upstream-to=main', '--unset-upstream', '--track', '--no-track', '--create-reflog', '-vD', '-ad', '-fm', 'new-feat']
    .map((flag) => `git branch ${flag}`),
  'git -c core.pager=helper log', 'git -cfoo=bar log', 'git --config-env=key=ENV log', 'git --exec-path=/opt/tools status',
  'git --git-dir=other status', 'git --work-tree=other status', 'git log --upload-pack=helper',
  'git diff --output=x', 'git diff --output out', 'git log --ext-diff', 'git show --textconv', 'git log --exec=helper', 'git show --exec helper',
  'git remote add origin local', 'git remote remove origin', 'git remote rename a b', 'git remote set-url a b', 'git remote prune origin', 'git remote update',
  ...['-delete', '-exec', '-execdir', '-ok', '-okdir', '-fls', '-fprint', '-fprint0', '-fprintf'].map((flag) => `find . ${flag}`),
  'rg --pre=helper foo', 'rg --pre helper foo', 'rg --pre-glob=*.ts foo', 'rg --pre-glob *.ts foo',
  'node -v -e 1', 'node --version --eval 1', 'npm -v install', 'npm --version --eval 1',
  'npx tsc --noEmit=false', 'npx tsc --noEmit false', 'npx tsc --noEmit -b', 'npx tsc --noEmit --build',
  'npx tsc --noEmit -w', 'npx tsc --noEmit --watch', 'npx tsc --noEmit --emitDeclarationOnly',
  'git push', 'git reset', 'git clean', 'git checkout feature', 'npm install', 'npm publish', 'node -e 1', 'python -c print(1)'
];
for (const [index, command] of unsafeAttacks.entries()) {
  test(`M11 写操作防线 ${index + 1}: ${command}`, () => {
    const result = evaluateReadonlyCommand(command, enabled);
    assert.equal(result.allow, false);
    assert.equal(result.decision, 'force_ask');
    assert.equal(result.requiresForceAsk, true);
    assert.equal(result.blockedBy, 'unsafe_subcommand');
  });
}

const sensitiveAttacks = [
  'cat .env', 'cat .env.local', 'cat .envrc', 'cat .e""nv', 'cat ".env"', "cat './.env.local'", 'head ~/.ssh/id_rsa',
  'tail /etc/shadow', 'cat /etc/passwd', 'cat /etc/gshadow', 'cat /etc/master.passwd', 'cat /etc/sudoers',
  'cat /private/etc/shadow', 'cat /private/etc/master.passwd', 'cat prod.pem', 'cat prod.key', 'cat prod.p8', 'cat prod.ppk', 'cat prod.gpg',
  'cat ~/.aws/credentials', 'cat ~/.gnupg/config', 'cat ~/.kube/config', 'cat ~/.docker/config.json', 'ls ~/.ssh',
  'rg key .env', 'cat --file=.env', 'cat -f=.env', 'cat --file=.e""nv', 'cat token.json', 'cat .git/config', 'cat id_rsa.pub', 'cat id_ed25519.pub'
];
for (const [index, command] of sensitiveAttacks.entries()) {
  test(`M11 敏感路径防线 ${index + 1}: ${command}`, () => {
    const result = evaluateReadonlyCommand(command, enabled);
    assert.equal(result.allow, false);
    assert.equal(result.decision, 'force_ask');
    assert.equal(result.requiresForceAsk, true);
    assert.equal(result.blockedBy, 'sensitive_path');
  });
}

test('M11 精确预设与正常只读命令全部可用', () => {
  assert.deepEqual(READONLY_PRESET_PREFIXES.git_read, ['git status', 'git diff', 'git log', 'git show', 'git branch', 'git rev-parse', 'git remote -v', 'git ls-files', 'git blame']);
  assert.deepEqual(READONLY_PRESET_PREFIXES.fs_read, ['ls', 'pwd', 'wc', 'rg', 'find', 'head', 'tail', 'cat', 'stat', 'file', 'tree', 'which', 'node -v', 'npm -v']);
  assert.deepEqual(READONLY_PRESET_PREFIXES.test_check, ['npm test', 'npm run typecheck', 'npm run lint', 'npm run validate', 'npm run doctor', 'npx tsc --noEmit', 'mvn test-compile', 'mvn test', 'pytest', 'go test', 'cargo check', 'cargo test']);
  for (const [preset, commands] of Object.entries(READONLY_PRESET_PREFIXES)) {
    for (const command of commands) {
      const decision = evaluateReadonlyCommand(command, { enabled: true, presets: [preset] });
      assert.equal(decision.allow, true, command);
      assert.equal(decision.decision, 'allow');
      assert.equal(decision.requiresForceAsk, false);
      assert.equal(decision.matchedPreset, preset);
      assert.equal(decision.matchedPrefix, command);
    }
  }
  for (const command of ['rg "foo$" src', 'rg "two words" src', "cat 'safe file.txt'", 'cat read""me.md', 'git branch -avv',
    'git branch --list feature/* release/*', 'git branch --merged main', 'git branch --no-merged main', 'git branch --contains HEAD',
    'git branch --no-contains HEAD', 'git branch --points-at HEAD', 'git branch --format %(refname)', 'git branch --sort -committerdate',
    'git branch --column always', 'node --version', 'npm --version', 'cat .env.example', 'cat .env.sample', 'cat .env.template', 'cat .env.dist']) {
    assert.equal(evaluateReadonlyCommand(command, enabled).allow, true, command);
  }
  assert.equal(hasShellMetaOrInjection('rg "foo$" src'), null);
});

test('M11 词法前缀边界、大小写和禁用开关', () => {
  for (const command of ['GIT status', 'lsblk', 'npm testing', 'git statuses', 'git "status"', 'git sta""tus', 'npx tsc "--noEmit"']) {
    const result = evaluateReadonlyCommand(command, enabled);
    assert.equal(result.allow, false, command);
    assert.equal(result.blockedBy, 'not_in_allowlist');
  }
  assert.equal(evaluateReadonlyCommand('ls', { enabled: true, presets: [] }).allow, false);
  const disabled = evaluateReadonlyCommand('ls; id', { ...enabled, enabled: false });
  assert.deepEqual(disabled, { allow: false, decision: 'ask', requiresForceAsk: false, blockedBy: 'disabled', reason: disabled.reason });
});

test('M11 自定义前缀清洗与二次安全检查', () => {
  const dangerous = ['rm -rf', 'sudo ls', 'ls;id', 'git branch -D', 'find -delete', 'cat\nid', 'git push', 'git reset', 'git clean',
    'git checkout', 'npm install', 'npm publish', 'node -e', 'python -c', 'cat .env', 'ls\u2028id'];
  const custom = { enabled: true, presets: [], customPrefixes: [...dangerous, '  printf   hello ', 'git remote --verbose'] };
  for (const prefix of dangerous) assert.equal(evaluateReadonlyCommand(`${prefix} extra`, custom).allow, false, prefix);
  assert.equal(evaluateReadonlyCommand('cat id', custom).allow, false);
  assert.equal(evaluateReadonlyCommand('ls id', custom).allow, false);
  assert.equal(evaluateReadonlyCommand('printf hello world', custom).allow, true);
  assert.equal(evaluateReadonlyCommand('git remote --verbose', custom).allow, true);
  assert.equal(evaluateReadonlyCommand('printf hello; id', custom).allow, false);
  assert.equal(evaluateReadonlyCommand('printf hello .env', custom).blockedBy, 'sensitive_path');
  assert.equal(evaluateReadonlyCommand('printf "hello"', custom).allow, false);
});
