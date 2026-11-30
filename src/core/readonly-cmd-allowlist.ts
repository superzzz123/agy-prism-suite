// 只读白名单只决定是否免询问；任何解析歧义或写入能力都保留人工确认。
import { isSensitiveFilePath, normalizeReadonlyCommandCustomPrefixes } from '../shared/security-utils.js';
import type { ReadonlyCommandDecision, ReadonlyCommandPresetId } from '../shared/types.js';

export const READONLY_PRESET_PREFIXES: Record<ReadonlyCommandPresetId, readonly string[]> = {
  git_read: ['git status', 'git diff', 'git log', 'git show', 'git branch', 'git rev-parse', 'git remote -v', 'git ls-files', 'git blame'],
  fs_read: ['ls', 'pwd', 'wc', 'rg', 'find', 'head', 'tail', 'cat', 'stat', 'file', 'tree', 'which', 'node -v', 'npm -v'],
  test_check: ['npm test', 'npm run typecheck', 'npm run lint', 'npm run validate', 'npm run doctor', 'npx tsc --noEmit',
    'mvn test-compile', 'mvn test', 'pytest', 'go test', 'cargo check', 'cargo test']
};

interface CommandToken { raw: string; value: string }
const DANGEROUS_WORDS = new Set(['eval', 'xargs', 'sudo', 'su', 'rm', 'chmod', 'chown', 'tee', 'dd', 'curl', 'wget',
  'mkfs', 'exec', 'source', 'sh', 'bash', 'zsh', 'fish', 'cmd', 'powershell', 'pwsh', 'kill', 'pkill', 'killall']);
const GIT_GLOBAL_FLAGS = ['-c', '--config-env', '--exec-path', '--git-dir', '--work-tree', '--upload-pack'];
const BRANCH_WRITE_FLAGS = new Set(['--delete', '--move', '--copy', '--force', '--edit-description', '--set-upstream-to',
  '--unset-upstream', '--track', '--no-track', '--create-reflog']);
const BRANCH_FILTER_FLAGS = new Set(['--list', '--merged', '--no-merged', '--contains', '--no-contains', '--points-at', '--format', '--sort', '--column']);
const FS_READ_COMMANDS = new Set(['ls', 'wc', 'rg', 'find', 'head', 'tail', 'cat', 'stat', 'file', 'tree']);

/** 预分词所有只读预设前缀及等价长选项，避免每次评估重复 tokenize。 */
const COMPILED_PRESETS: Record<ReadonlyCommandPresetId, ReadonlyArray<{ prefix: string; tokens: string[] }>> = {
  git_read: READONLY_PRESET_PREFIXES.git_read.map((prefix) => ({ prefix, tokens: prefix.split(' ') })),
  fs_read: READONLY_PRESET_PREFIXES.fs_read.flatMap((prefix) => {
    const entries = [{ prefix, tokens: prefix.split(' ') }];
    if (prefix === 'node -v' || prefix === 'npm -v') {
      const alt = prefix.replace('-v', '--version');
      entries.push({ prefix: alt, tokens: alt.split(' ') });
    }
    return entries;
  }),
  test_check: READONLY_PRESET_PREFIXES.test_check.map((prefix) => ({ prefix, tokens: prefix.split(' ') }))
};

/** 检测 token 是否包含未加引号的 Shell 通配符（可能经 Shell 展开命中隐藏或系统敏感路径）。 */
function hasUnquotedGlob(raw: string): boolean {
  let quote = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === quote) { quote = ''; continue; }
    if (!quote && (ch === '"' || ch === "'")) { quote = ch; continue; }
    if (!quote && (ch === '*' || ch === '?' || ch === '[' || ch === ']' || ch === '{' || ch === '}')) return true;
  }
  return false;
}

/** 支持相邻引号片段拼成同一词，但不尝试解释任何转义或变量展开。 */
function tokenize(command: string): { tokens: CommandToken[]; error?: string } {
  const tokens: CommandToken[] = [];
  let quote = '';
  let raw = '';
  let value = '';
  for (const ch of command) {
    if (!quote && /\s/.test(ch)) {
      if (raw) tokens.push({ raw, value });
      raw = '';
      value = '';
      continue;
    }
    raw += ch;
    if (ch === quote) quote = '';
    else if (!quote && (ch === '"' || ch === "'")) quote = ch;
    else value += ch;
  }
  if (quote) return { tokens, error: '引号未闭合' };
  if (raw) tokens.push({ raw, value });
  return { tokens };
}

function executableName(value: string): string {
  return (value.split('/').at(-1) ?? '').toLowerCase().replace(/\.(?:exe|cmd|bat|com)$/, '');
}

/** 元字符即使位于引号内也拒绝，避免不同执行入口再次解释命令。 */
export function hasShellMetaOrInjection(cmd: string, preParsed?: { tokens: CommandToken[]; error?: string }): string | null {
  if (/[;&|<>`\n\r\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u2028\u2029]/.test(cmd)) return '命令包含控制字符或命令连接、重定向符号';
  if (/\$(?:[({A-Za-z_0-9]|[?@*!#$-])/.test(cmd)) return '命令包含变量展开或命令替换';
  if (cmd.includes('\\')) return '命令包含反斜杠转义';
  const parsed = preParsed ?? tokenize(cmd);
  if (parsed.error) return parsed.error;
  const first = parsed.tokens[0];
  if (first && /["']/.test(first.raw)) return '命令名不能包含引号拼接';
  if (first && /^[A-Za-z_][A-Za-z0-9_]*=/.test(first.value)) return '命令不能带环境变量赋值前缀';
  if (parsed.tokens.some((token) => DANGEROUS_WORDS.has(executableName(token.value)))) return '命令包含高危命令词';
  return null;
}

function sensitivePathReason(tokens: CommandToken[]): string | null {
  for (const token of tokens) {
    // 参数赋值右侧同样可能是路径；检测的是还原后的值而非带引号的原文。
    const values = [token.value, ...token.value.split('=').slice(1)];
    for (const value of values) {
      const path = value.replace(/\/+$/, '');
      const sensitive = isSensitiveFilePath(path);
      if (sensitive.sensitive) return sensitive.reason;
      if (/^(?:\/private)?\/etc\/(?:shadow|passwd|gshadow|master\.passwd|sudoers)(?:\/|$)/i.test(path)) return '系统认证配置路径';
      const name = path.split('/').at(-1) ?? '';
      if (/^\.env/i.test(name) && !/^\.env\.(?:example|sample|template|dist)$/i.test(name)) return '敏感环境配置路径';
    }
  }
  return null;
}

/** 拦截可能经 Shell glob 展开绕过敏感路径检查的未引用通配符参数（不影响 git branch --list feature/* 等非文件系统过滤）。 */
function sensitiveGlobReason(tokens: CommandToken[]): string | null {
  const command = tokens[0] ? executableName(tokens[0].value) : '';
  const isFsRead = FS_READ_COMMANDS.has(command);
  for (let idx = 1; idx < tokens.length; idx += 1) {
    const token = tokens[idx];
    if (!hasUnquotedGlob(token.raw)) continue;
    const values = [token.value, ...token.value.split('=').slice(1)];
    for (const value of values) {
      const lower = value.replace(/\/+$/, '').toLowerCase();
      if (
        /^(?:\/private)?\/etc\//.test(lower)
        || lower.startsWith('~/')
        || /(?:^|\/)\.[a-z0-9_*?[\]{}-]+$/.test(lower)
        || /(?:passw|shadow|sudoers|id_rs|id_ed|secret|token|cred|\.pem|\.key|\.p8|\.ppk|\.gpg)/i.test(lower)
        || (isFsRead && !token.value.startsWith('-'))
      ) {
        return '通配符路径可能命中敏感文件';
      }
    }
  }
  return null;
}

function flagMatches(value: string, flag: string): boolean {
  return value === flag || value.startsWith(`${flag}=`);
}

function unsafeBranch(args: string[]): boolean {
  let filterValues = 0;
  let requiredValue = false;
  let listPatterns = false;
  let positionalOnly = false;
  for (const arg of args) {
    if (requiredValue) { requiredValue = false; continue; }
    if (!positionalOnly && arg === '--') {
      positionalOnly = true;
      continue;
    }
    if (!positionalOnly && arg.startsWith('-')) {
      filterValues = 0;
      const flag = arg.split('=')[0];
      if (BRANCH_WRITE_FLAGS.has(flag) || /^-[^-]*[dDmMcCful]/.test(arg)) return true;
      if (flag === '--list') listPatterns = true;
      if ((flag === '--sort' || flag === '--format') && !arg.includes('=')) requiredValue = true;
      if (BRANCH_FILTER_FLAGS.has(flag) && !arg.includes('=')) filterValues = 1;
      continue;
    }
    if (filterValues > 0) filterValues -= 1;
    else if (!listPatterns) return true;
  }
  return false;
}

function unsafeCommandReason(tokens: CommandToken[]): string | null {
  const values = tokens.map((token) => token.value);
  const [rawName = '', subcommand = '', ...args] = values;
  const command = executableName(rawName);
  const allArgs = values.slice(1);
  if (command === 'git') {
    if (/^-c.+/.test(subcommand) || allArgs.some((arg) => GIT_GLOBAL_FLAGS.some((flag) => flagMatches(arg, flag)))) return '禁止 Git 配置或外部执行参数';
    if (['push', 'reset', 'clean', 'checkout', 'switch', 'restore', 'add', 'commit', 'merge', 'rebase', 'fetch', 'pull', 'config', 'tag', 'worktree'].includes(subcommand)) return 'Git 子命令可能写入仓库';
    if (subcommand === 'branch' && unsafeBranch(args)) return '分支命令包含写参数或创建分支的位置参数';
    if (['diff', 'log', 'show'].includes(subcommand)
      && args.some((arg) => ['--output', '--ext-diff', '--textconv', '--exec'].some((flag) => flagMatches(arg, flag)))) return '禁止差异输出写文件或执行外部程序';
    if (subcommand === 'remote' && (args.length === 0 || args.some((arg) => !['-v', '--verbose'].includes(arg)))) return '仅允许读取远端列表';
  }
  if (command === 'find' && allArgs.some((arg) => ['-delete', '-exec', '-execdir', '-ok', '-okdir', '-fls', '-fprint', '-fprint0', '-fprintf'].includes(arg))) return '禁止查找命令写入或执行动作';
  if (command === 'rg' && allArgs.some((arg) => ['--pre', '--pre-glob'].some((flag) => flagMatches(arg, flag)))) return '禁止搜索预处理程序';
  if (command === 'node' && !(allArgs.length === 1 && ['-v', '--version'].includes(subcommand))) return '仅允许查询运行时版本';
  if (command === 'npm') {
    if (['install', 'i', 'ci', 'publish', 'unpublish', 'exec', 'x', 'update', 'uninstall', 'rebuild', 'link'].includes(subcommand)) return '包管理命令可能安装、发布或执行代码';
    if (['-v', '--version'].includes(subcommand) && allArgs.length !== 1) return '版本命令不能追加执行参数';
  }
  if (/^python(?:\d+(?:\.\d+)*)?$/.test(command) && allArgs.some((arg) => arg === '-c' || arg.startsWith('-c'))) return '禁止解释器执行内联代码';
  if (command === 'npx' && subcommand === 'tsc') {
    if (!args.includes('--noEmit') || args.some((arg, index) => /^--noEmit=/.test(arg)
      || (arg === '--noEmit' && args[index + 1] === 'false')
      || ['-b', '--build', '-w', '--watch', '--emitDeclarationOnly'].some((flag) => flagMatches(arg, flag)))) return '仅允许不生成文件的单次类型检查';
  }
  return null;
}

function matchesPrefixTokens(tokens: CommandToken[], prefixTokens: readonly string[]): boolean {
  return prefixTokens.length > 0 && prefixTokens.length <= tokens.length && prefixTokens.every((token, index) =>
    token === tokens[index].value && !/["'\\]/.test(tokens[index].raw));
}

/** 白名单命中前先完成全部安全判定，自定义前缀不能覆盖任何安全拦截。 */
export function evaluateReadonlyCommand(
  command: string,
  options: { enabled: boolean; presets: ReadonlyCommandPresetId[]; customPrefixes?: string[] }
): ReadonlyCommandDecision & { requiresForceAsk?: boolean } {
  if (!options.enabled) return { allow: false, decision: 'ask', requiresForceAsk: false, blockedBy: 'disabled', reason: '只读命令自动放行已关闭' };
  const parsed = tokenize(command);
  const tokens = parsed.tokens;
  const checks: Array<[ReadonlyCommandDecision['blockedBy'], string | null]> = [
    ['metachar', hasShellMetaOrInjection(command, parsed)],
    ['sensitive_path', sensitivePathReason(tokens)],
    ['unsafe_subcommand', unsafeCommandReason(tokens)],
    ['sensitive_path', sensitiveGlobReason(tokens)]
  ];
  for (const [blockedBy, reason] of checks) {
    if (reason) return { allow: false, decision: 'force_ask', requiresForceAsk: true, blockedBy, reason };
  }
  for (const preset of options.presets) {
    for (const entry of COMPILED_PRESETS[preset] ?? []) {
      if (matchesPrefixTokens(tokens, entry.tokens)) {
        return { allow: true, decision: 'allow', requiresForceAsk: false, matchedPreset: preset,
          matchedPrefix: entry.prefix, reason: '命中启用的只读命令预设' };
      }
    }
  }
  // 先检查原文，防止归一化空白时把隐藏换行洗成合法前缀。
  const rawPrefixes = (options.customPrefixes ?? []).filter((prefix) => typeof prefix === 'string' && !hasShellMetaOrInjection(prefix));
  for (const prefix of normalizeReadonlyCommandCustomPrefixes(rawPrefixes)) {
    const parsedPrefix = tokenize(prefix);
    if (hasShellMetaOrInjection(prefix, parsedPrefix) || sensitivePathReason(parsedPrefix.tokens) || unsafeCommandReason(parsedPrefix.tokens)) continue;
    if (matchesPrefixTokens(tokens, parsedPrefix.tokens.map((t) => t.value))) {
      return { allow: true, decision: 'allow', requiresForceAsk: false, matchedPrefix: prefix, reason: '命中安全自定义只读前缀' };
    }
  }
  return { allow: false, decision: 'ask', requiresForceAsk: false, blockedBy: 'not_in_allowlist', reason: '未命中只读白名单，需要确认' };
}
