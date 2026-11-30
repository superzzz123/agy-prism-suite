/** 生成工作区忽略规则，并通过备份和同目录原子替换保护用户已有内容。@author wangrong */
import { randomUUID } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readdirSync, realpathSync, renameSync, unlinkSync, writeFileSync, type Stats } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep, win32 } from 'node:path';
import { isSensitiveFilePath, redactSecrets } from '../shared/security-utils.js';
import type { IgnoreGenApplyResult, IgnoreGenEntry, IgnoreGenPreview, IgnoreGenStackKind } from '../shared/types.js';

const START = '# >>> agy-prism-suite managed ignore start >>>';
const END = '# <<< agy-prism-suite managed ignore end <<<';
const BLOCKED_ROOTS = new Set(['.git', '.ssh', '.aws', '.gnupg', '.kube', '.docker']);
const FEATURES: Array<[IgnoreGenStackKind, string[]]> = [
  ['node', ['package.json', 'tsconfig.json', 'pnpm-lock.yaml', 'yarn.lock', 'package-lock.json', 'bun.lockb']],
  ['java_maven', ['pom.xml', 'mvnw']],
  ['java_gradle', ['build.gradle', 'build.gradle.kts', 'settings.gradle', 'settings.gradle.kts', 'gradlew']],
  ['python', ['pyproject.toml', 'requirements.txt', 'setup.py', 'Pipfile', 'poetry.lock', 'uv.lock']],
  ['go', ['go.mod', 'go.sum']], ['rust', ['Cargo.toml', 'Cargo.lock']]
];
const PATTERNS: Record<IgnoreGenStackKind, Array<[string, string]>> = {
  node: [
    ['node_modules/', '依赖目录体积大且可重新安装'],
    ['dist/', '构建产物可重新生成'],
    ['build/', '构建产物可重新生成'],
    ['.next/', '框架构建缓存'],
    ['.nuxt/', '框架构建缓存'],
    ['.turbo/', '增量任务缓存'],
    ['package-lock.json', '锁文件体积庞大，常规编码无需索引'],
    ['pnpm-lock.yaml', '锁文件体积庞大，常规编码无需索引'],
    ['yarn.lock', '锁文件体积庞大，常规编码无需索引'],
    ['*.min.js', '压缩构建产物，Token 噪声极高'],
    ['*.map', 'SourceMap 体积大且无需注入上下文']
  ],
  java_maven: [['target/', '编译、测试及打包产物'], ['*.jar', '编译打包后的二进制制品'], ['*.war', 'Web 归档二进制制品'], ['*.class', '字节码产物']],
  java_gradle: [['build/', '编译、测试及打包产物'], ['.gradle/', '构建工具本地缓存'], ['*.jar', '编译打包后的二进制制品'], ['*.class', '字节码产物']],
  python: [['__pycache__/', '解释器字节码缓存'], ['*.pyc', '解释器字节码'], ['.venv/', '可重建的虚拟环境'], ['venv/', '可重建的虚拟环境'], ['.pytest_cache/', '测试缓存'], ['.mypy_cache/', '类型检查缓存'], ['.ruff_cache/', '代码检查缓存'], ['poetry.lock', '锁文件体积大，无需索引'], ['uv.lock', '锁文件体积大，无需索引']],
  go: [['vendor/', '可恢复的依赖副本'], ['bin/', '编译后的可执行文件']],
  rust: [['target/', '编译与增量构建产物'], ['Cargo.lock', '依赖锁文件体积大，常规任务无需索引']],
  generic: [['.git/', '版本控制内部数据'], ['coverage/', '覆盖率报告'], ['*.log', '运行日志'], ['*.zip', '归档压缩包'], ['*.tar.gz', '归档压缩包'], ['.DS_Store', '系统目录元数据'], ['tmp/', '临时工作文件'], ['temp/', '临时工作文件'], ['.env', '私有环境配置'], ['.env.*', '环境配置及其副本，请按需保留示例文件']]
};

function validateSafeRootDir(rootDir: string): string {
  if (typeof rootDir !== 'string' || !rootDir.trim() || !isAbsolute(rootDir) || rootDir.includes('\0') || rootDir.split(/[\\/]/).includes('..')) {
    throw new Error('工作区必须是非空绝对路径，且不能包含空字节或父目录路径段');
  }
  // 先去掉末尾分隔符，避免目录链接借助末尾斜杠被当作普通目录。
  const stat = lstatSync(resolve(rootDir));
  if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error('工作区根目录必须是真实目录，不能是符号链接');
  const root = realpathSync(rootDir);
  if (root.split(/[\\/]/).some((part) => BLOCKED_ROOTS.has(part.toLowerCase()))) throw new Error('不允许写入版本控制或系统凭据目录');
  return root;
}

function optionalStat(path: string): Stats | undefined {
  try { return lstatSync(path); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

function ordinaryFile(path: string): boolean {
  try { const stat = lstatSync(path); return stat.isFile() && !stat.isSymbolicLink(); } catch { return false; }
}

function readOrdinary(path: string): { text: string; stat?: Stats } {
  const stat = optionalStat(path);
  if (!stat) return { text: '' };
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('忽略文件必须是普通文件，符号链接和特殊文件已被拦截');
  if (stat.size > 4 * 1024 * 1024) throw new Error('忽略文件超过 4 MB，请先整理后重试');
  const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const current = fstatSync(fd);
    if (!current.isFile() || current.ino !== stat.ino || current.dev !== stat.dev) throw new Error('忽略文件在读取前发生变化，请重试');
    return { text: readFileSync(fd, 'utf8'), stat: current };
  } finally { closeSync(fd); }
}

function normalize(pattern: string): string { return pattern.trim().replace(/\/+$/, ''); }

function existingPatterns(text: string): Set<string> {
  return new Set(text.split(/\r?\n/).map(normalize).filter((line) => line && !line.startsWith('#')));
}

function managedBlock(entries: string[], newline = '\n'): string { return [START, ...entries, END, ''].join(newline); }

function failureMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  return /[\u3400-\u9fff]/.test(message) ? redactSecrets(message) : `工作区文件操作失败（${(error as NodeJS.ErrnoException)?.code ?? '未知错误'}）`;
}

/** 只查看根目录的普通特征文件；无效工作区不推断技术栈。 */
export function detectProjectStacks(rootDir: string): IgnoreGenStackKind[] {
  try {
    const root = validateSafeRootDir(rootDir);
    return [...FEATURES.filter(([, files]) => files.some((name) => ordinaryFile(join(root, name)))).map(([stack]) => stack), 'generic'];
  } catch { return []; }
}

function shallowFiles(root: string): string[] {
  const files: string[] = [];
  let visited = 0;
  const walk = (dir: string, depth: number): void => {
    if (depth > 4 || visited >= 3000) return;
    try {
      for (const name of readdirSync(dir).sort()) {
        if (visited >= 3000) break;
        visited += 1;
        const path = join(dir, name);
        try {
          const stat = lstatSync(path);
          if (stat.isSymbolicLink()) continue;
          if (stat.isFile()) files.push(relative(root, path).split(sep).join('/'));
          else if (stat.isDirectory() && !isSensitiveFilePath(path).sensitive) walk(path, depth + 1);
        } catch { /* 并发移除或无权限的子项不影响轻量估算。 */ }
      }
    } catch { /* 无权限目录按未统计处理，估算值不会冒充完整计数。 */ }
  };
  walk(root, 0);
  return files;
}

function patternMatcher(pattern: string): RegExp {
  const escaped = normalize(pattern).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
  return new RegExp(`(?:^|/)${escaped}(?:/|$)`);
}

/** 返回可审阅的新增区块，已有规则只标注而不改写。 */
export function previewAntigravityIgnore(rootDir: string): IgnoreGenPreview {
  const result: IgnoreGenPreview = { ok: false, rootDir, targetFile: '', existingFile: false, detectedStacks: [], entries: [], newEntriesCount: 0, estimatedSkippedFiles: 0, previewBlock: '' };
  try {
    const root = validateSafeRootDir(rootDir);
    const target = join(root, '.antigravityignore');
    const current = readOrdinary(target);
    let gitText = '';
    try { gitText = readOrdinary(join(root, '.gitignore')).text; } catch { /* 参考文件异常时不阻止主忽略文件的预览。 */ }
    const present = existingPatterns(current.text);
    const gitPatterns = existingPatterns(gitText);
    const detectedStacks = detectProjectStacks(root);
    const seen = new Set<string>();
    const files = shallowFiles(root);
    const matched = new Set<string>();
    const entries: IgnoreGenEntry[] = [];
    for (const stack of detectedStacks) {
      for (const [pattern, explanation] of PATTERNS[stack]) {
        const key = normalize(pattern);
        if (seen.has(key)) continue;
        seen.add(key);
        const alreadyPresent = present.has(key);
        const rx = patternMatcher(pattern);
        const matching = files.filter((path) => rx.test(path));
        if (!alreadyPresent) {
          for (const file of matching) matched.add(file);
        }
        const reason = explanation + (!alreadyPresent && gitPatterns.has(key) ? '（.gitignore 已有，建议同步写入 .antigravityignore 避免索引读取）' : '');
        entries.push({ pattern, reason, stack, alreadyPresent, estimatedSkippedFiles: matching.length });
      }
    }
    const additions = entries.filter((entry) => !entry.alreadyPresent).map((entry) => entry.pattern);
    return { ...result, ok: true, rootDir: root, targetFile: target, existingFile: Boolean(current.stat), detectedStacks, entries,
      newEntriesCount: additions.length, estimatedSkippedFiles: matched.size, previewBlock: managedBlock(additions) };
  } catch (error) { return { ...result, error: failureMessage(error) }; }
}

function cleanEntry(raw: string): string {
  if (typeof raw !== 'string' || /[\x00-\x1f\x7f]/.test(raw)) throw new Error('忽略规则不能包含空字节、换行或其他控制字符');
  const entry = raw.trim().replace(/^(?:\.\/)+/, '');
  if (!entry || entry.startsWith('#')) return '';
  const path = entry.replace(/^!/, '');
  if (!path || entry.length > 240 || isAbsolute(path) || win32.isAbsolute(path) || /^[A-Za-z]:|^~[\\/]/.test(path) || path.split(/[\\/]/).includes('..')) {
    throw new Error('忽略规则必须是工作区内的相对模式，不能穿越父目录或超过 240 个字符');
  }
  return entry;
}

function verifyParent(originalRoot: string, root: string, target: string): void {
  if (validateSafeRootDir(originalRoot) !== root || realpathSync(dirname(target)) !== root) throw new Error('目标父目录已变化，已阻止工作区外写入');
}

function sameFile(path: string, expected?: Stats): void {
  const current = optionalStat(path);
  if (current?.isSymbolicLink() || (current && !current.isFile())) throw new Error('目标文件被替换为链接或特殊文件，已阻止写入');
  if (Boolean(current) !== Boolean(expected) || (current && expected && (current.ino !== expected.ino || current.dev !== expected.dev || current.size !== expected.size || current.mtimeMs !== expected.mtimeMs))) {
    throw new Error('文件在预览后发生变化，请刷新后重试');
  }
}

function atomicWrite(originalRoot: string, root: string, target: string, content: string, expected?: Stats): void {
  const temporary = join(root, `.antigravityignore.prism-${randomUUID()}.tmp`);
  let created = false;
  try {
    verifyParent(originalRoot, root, target);
    sameFile(target, expected);
    const fd = openSync(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0), expected ? expected.mode & 0o777 : 0o600);
    created = true;
    try { writeFileSync(fd, content, 'utf8'); } finally { closeSync(fd); }
    // 原子替换前再次核验，避免备份期间的并发修改被覆盖。
    verifyParent(originalRoot, root, target);
    sameFile(target, expected);
    renameSync(temporary, target);
    created = false;
  } finally {
    if (created) {
      try { unlinkSync(temporary); } catch { /* 仅清理由本次独占创建的临时文件。 */ }
    }
  }
}

function insertEntries(text: string, additions: string[]): string {
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const start = text.indexOf(START);
  const end = text.indexOf(END);
  if (start >= 0 || end >= 0) {
    if (start < 0 || end <= start || text.indexOf(START, start + START.length) >= 0 || text.indexOf(END, end + END.length) >= 0) {
      throw new Error('已有管理区块标记不完整或重复，请先修复标记后重试');
    }
    const before = text.slice(0, end);
    return before + (before.endsWith('\n') ? '' : newline) + additions.join(newline) + newline + text.slice(end);
  }
  return text + (text && !text.endsWith('\n') ? newline : '') + managedBlock(additions, newline);
}

/** 按调用方选择幂等写入，备份与目标文件均拒绝符号链接。 */
export function applyAntigravityIgnore(rootDir: string, entries?: string[]): IgnoreGenApplyResult {
  const result: IgnoreGenApplyResult = { ok: false, rootDir, targetFile: '', addedCount: 0, skippedCount: 0, message: '' };
  try {
    const root = validateSafeRootDir(rootDir);
    const target = join(root, '.antigravityignore');
    result.targetFile = target;
    const current = readOrdinary(target);
    let requested = entries;
    if (requested === undefined) {
      const preview = previewAntigravityIgnore(rootDir);
      if (!preview.ok) throw new Error(preview.error ?? '无法生成忽略规则预览');
      requested = preview.entries.filter((entry) => !entry.alreadyPresent).map((entry) => entry.pattern);
    }
    const present = existingPatterns(current.text);
    const additions: string[] = [];
    for (const raw of requested) {
      const entry = cleanEntry(raw);
      const key = normalize(entry);
      if (!entry || present.has(key)) { result.skippedCount += 1; continue; }
      additions.push(entry);
      present.add(key);
    }
    if (!additions.length) return { ...result, ok: true, rootDir: root, message: '规则已存在或没有新增条目，文件未改写' };
    const updated = insertEntries(current.text, additions);
    verifyParent(rootDir, root, target);
    sameFile(target, current.stat);
    if (current.stat) {
      const backup = join(root, '.antigravityignore.prism.bak');
      const backupStat = optionalStat(backup);
      if (backupStat && (backupStat.isSymbolicLink() || !backupStat.isFile())) throw new Error('备份路径为符号链接或特殊文件，已阻止写入');
      atomicWrite(rootDir, root, backup, current.text, backupStat);
      result.backupPath = backup;
    }
    atomicWrite(rootDir, root, target, updated, current.stat);
    return { ...result, ok: true, rootDir: root, addedCount: additions.length, message: `已安全追加 ${additions.length} 条忽略规则` };
  } catch (error) {
    const message = failureMessage(error);
    return { ...result, blocked: true, message, error: message };
  }
}

/** 单条入口使用同一写入流程，禁止空值和仅注释的输入。 */
export function appendAntigravityIgnoreEntry(rootDir: string, entry: string): IgnoreGenApplyResult {
  try {
    const cleaned = cleanEntry(entry);
    if (!cleaned) throw new Error('忽略规则不能为空或仅包含注释');
    return applyAntigravityIgnore(rootDir, [cleaned]);
  } catch (error) {
    const message = failureMessage(error);
    return { ok: false, rootDir, targetFile: '', addedCount: 0, skippedCount: 0, blocked: true, message, error: message };
  }
}
