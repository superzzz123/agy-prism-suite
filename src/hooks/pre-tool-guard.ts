// 官方 PreToolUse 确定性安全护栏与被动 WAL 改前快照 Hook（<50ms 极速执行）
// Antigravity 实机契约：PreToolUse 必须返回必填 decision 字段，缺少 decision（如 {}）会被 fail-closed 直接拒绝。
// 安全策略：hooks.json 默认 enabled=false 且精确收窄 matcher（严禁 "*"）；开启后未命中拦截规则的命令工具返回 "ask"
// （尊重宿主 Always Allow 缓存、绝不绕过终端审批），仅安全文件工具返回 "allow"，命中高危规则返回 "force_ask"。

import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';
import { evaluateReadonlyCommand } from '../core/readonly-cmd-allowlist.js';
import { captureWalSnapshots } from '../core/wal-undo.js';
import { appendHookAudit } from '../shared/audit.js';
import { isSensitiveFilePath, redactSecrets } from '../shared/security-utils.js';
import { loadSettings, resolveDataDir } from '../shared/settings.js';

interface PreToolUseInput {
  conversationId?: string;
  workspacePaths?: string[];
  cwd?: string;
  stepIdx?: number;
  tool_name?: string;
  toolName?: string;
  tool_input?: Record<string, unknown>;
  args?: Record<string, unknown>;
  toolCall?: {
    id?: string;
    name?: string;
    args?: Record<string, unknown>;
  };
}

const DANGEROUS_CMD_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: '根目录或系统目录递归强制删除 (rm -rf)',
    regex:
      /\brm\s+(?:(?:-[a-eg-qs-zA-EG-QS-Z]*[rR][a-eg-zA-EG-Z]*f[a-zA-Z]*|-[a-eg-qs-zA-EG-QS-Z]*f[a-qs-zA-QS-Z]*[rR][a-zA-Z]*|(?:-[rRf]|--recursive|--force)(?:\s+(?:-[rRf]|--recursive|--force)){1,6})\s+)(?:--\s+)?(?:\/\*?|\/(?:etc|usr|bin|sbin|var|lib|boot|dev|proc|sys|home|Users|System|Applications|Library)(?:\/|\s|$)|~\/?(?:\s|$)|\$HOME\/?(?:\s|$)|\.\.(?:\/|\s|$))/i
  },
  {
    label: '向保护分支强制推送 (git push --force)',
    regex:
      /\bgit\s+push\b(?:[^\n]{0,512}(?:--force(?:-with-lease)?|\s-f)\b[^\n]{0,512}(?:\bmain\b|\bmaster\b|\bprod\w*\b)|[^\n]{0,512}(?:\bmain\b|\bmaster\b|\bprod\w*\b)[^\n]{0,512}(?:--force(?:-with-lease)?|\s-f)\b|[^\n]{0,512}\s\+(?:refs\/heads\/)?(?:main|master|prod\w*)\b)/i
  },
  { label: '磁盘格式化或底层覆写 (mkfs / dd)', regex: /\b(?:mkfs\.[a-z0-9]+|dd\s+if=[^\n]{0,512}of=\/dev\/)/i },
  {
    label: '数据库删库或无条件删表 (DROP DATABASE / TRUNCATE)',
    regex: /\b(?:DROP\s+(?:DATABASE|SCHEMA|TABLE)|TRUNCATE\s+TABLE)\b/i
  },
  { label: '远程脚本管道直跑 (curl|sh)', regex: /\b(?:curl|wget)\b[^\n]{0,512}\|\s*(?:bash|sh|zsh)\b/i }
];

function readStdinSafe(): string {
  try {
    return readFileSync(0, 'utf8').replace(/^\uFEFF/, '');
  } catch {
    return '';
  }
}

function collectCandidatePaths(args: Record<string, unknown>, fallbackCwd: string): string[] {
  const effectiveCwd = typeof args.cwd === 'string' && args.cwd.trim() ? args.cwd.trim() : fallbackCwd;
  const out: string[] = [];
  const pushPath = (raw: unknown) => {
    if (typeof raw !== 'string' || !raw.trim()) return;
    const p = raw.trim();
    out.push(isAbsolute(p) ? p : effectiveCwd ? resolve(effectiveCwd, p) : p);
  };
  pushPath(args.Path);
  pushPath(args.path);
  pushPath(args.filePath);
  if (Array.isArray(args.paths)) {
    for (const p of args.paths) pushPath(p);
  }
  if (Array.isArray(args.outlines)) {
    for (const p of args.outlines) pushPath(p);
  }
  if (Array.isArray(args.slices)) {
    for (const s of args.slices) {
      if (s && typeof s === 'object') pushPath((s as Record<string, unknown>).path);
    }
  }
  if (Array.isArray(args.lineRanges)) {
    for (const r of args.lineRanges) {
      if (typeof r === 'string') {
        const idx = r.lastIndexOf(':');
        pushPath(idx > 1 ? r.slice(0, idx) : r);
      }
    }
  }
  let editsRaw: unknown = args.edits;
  if (typeof editsRaw === 'string') {
    try {
      editsRaw = JSON.parse(editsRaw);
    } catch {
      editsRaw = [];
    }
  }
  if (Array.isArray(editsRaw)) {
    for (const e of editsRaw) {
      if (e && typeof e === 'object') pushPath((e as Record<string, unknown>).path);
    }
  }
  return Array.from(new Set(out));
}

function collectCommandLines(args: Record<string, unknown>): string[] {
  const out: string[] = [];
  const pushCmd = (v: unknown) => {
    if (typeof v === 'string' && v.trim()) out.push(v);
  };
  pushCmd(args.CommandLine);
  pushCmd(args.command);
  if (Array.isArray(args.commands)) {
    for (const item of args.commands) {
      if (typeof item === 'string') pushCmd(item);
      else if (item && typeof item === 'object') pushCmd((item as Record<string, unknown>).command);
    }
  }
  return out;
}

function isWriteTool(toolName: string): boolean {
  const n = toolName.toLowerCase();
  return n === 'edit_file' || n === 'write_file' || n.includes('apply_edits');
}

function isReadTool(toolName: string): boolean {
  const n = toolName.toLowerCase();
  return n === 'read_file' || n === 'view_file' || n.includes('read_slices');
}

function isCommandTool(toolName: string): boolean {
  const n = toolName.toLowerCase();
  return n === 'run_command' || n.includes('run_checks');
}

function isKnownSafeFileTool(toolName: string): boolean {
  return isWriteTool(toolName) || isReadTool(toolName);
}

/** 未命中高危规则时的默认安全决策：仅已知文件工具放行，未知/空名/命令工具一律走 ask（尊重 Always Allow 缓存绝不绕过审批） */
function emitPassThrough(toolName: string): void {
  const decision = toolName && isKnownSafeFileTool(toolName) && !isCommandTool(toolName) ? 'allow' : 'ask';
  process.stdout.write(`${JSON.stringify({ decision })}\n`);
}

function hasReadRange(args: Record<string, unknown>): boolean {
  return ['StartLine', 'EndLine', 'start_line', 'end_line', 'offset', 'limit', 'ByteOffset'].some((key) => args[key] !== undefined);
}

interface IgnoreRule { negate: boolean; match: (rel: string) => boolean }
const ignoreRulesCache = new Map<string, { stamp: string; rules: IgnoreRule[] }>();
const MAX_IGNORE_RULES = 500;

/** 线性无回溯单段通配符匹配器（通配符超阈值时兜底，彻底杜绝 ReDoS）。 */
function matchGlobSegmentLinear(pattern: string, text: string): boolean {
  let pi = 0;
  let ti = 0;
  let starPi = -1;
  let starTi = 0;
  while (ti < text.length) {
    if (pi < pattern.length && (pattern[pi] === '?' || pattern[pi] === text[ti])) {
      pi++; ti++;
    } else if (pi < pattern.length && pattern[pi] === '*') {
      starPi = pi++;
      starTi = ti;
    } else if (starPi !== -1) {
      pi = starPi + 1;
      ti = ++starTi;
    } else {
      return false;
    }
  }
  while (pi < pattern.length && pattern[pi] === '*') pi++;
  return pi === pattern.length;
}

function compileIgnoreMatcher(pattern: string, rooted: boolean, dirOnly: boolean): (rel: string) => boolean {
  // 折叠连续冗余通配符与重复 /**/ 防止回溯膨胀
  const normalized = pattern.replace(/\*{3,}/g, '**').replace(/(?:\/\*\*){2,}/g, '/**');
  const wildcards = (normalized.match(/\*/g) || []).length;
  if (wildcards > 6) {
    const hasSlash = rooted || normalized.includes('/');
    const patSegs = normalized.split('/');
    return (rel: string): boolean => {
      const relSegs = rel.split('/');
      if (!hasSlash) {
        const end = dirOnly ? relSegs.length - 1 : relSegs.length;
        for (let i = 0; i < end; i++) {
          if (matchGlobSegmentLinear(normalized, relSegs[i])) return true;
        }
        return false;
      }
      if (dirOnly ? relSegs.length <= patSegs.length : relSegs.length < patSegs.length) return false;
      for (let i = 0; i < patSegs.length; i++) {
        if (patSegs[i] === '**') return true;
        if (!matchGlobSegmentLinear(patSegs[i], relSegs[i])) return false;
      }
      return true;
    };
  }
  let regex = '';
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch === '*' && normalized[i + 1] === '*') {
      i++;
      if (normalized[i + 1] === '/') { i++; regex += '(?:.*/)?'; }
      else regex += '.*';
    } else if (ch === '*') regex += '[^/]*';
    else if (ch === '?') regex += '[^/]';
    else regex += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  const prefix = rooted || normalized.includes('/') ? '^' : '(?:^|/)';
  const suffix = dirOnly ? '/.*$' : '(?:/.*)?$';
  const compiled = new RegExp(`${prefix}${regex}${suffix}`);
  return (rel: string) => compiled.test(rel);
}

/** 按顺序匹配，后出现的否定规则能够重新纳入文件。 */
function loadIgnoreRules(root: string): IgnoreRule[] {
  const path = join(root, '.antigravityignore');
  try {
    const st = lstatSync(path);
    if (!st.isFile() || st.isSymbolicLink() || st.size > 256 * 1024) return [];
    const stamp = `${st.ino}:${st.size}:${st.mtimeMs}`;
    const cached = ignoreRulesCache.get(path);
    if (cached?.stamp === stamp) return cached.rules;
    const rules: IgnoreRule[] = [];
    for (const raw of readFileSync(path, 'utf8').split(/\r?\n/)) {
      if (rules.length >= MAX_IGNORE_RULES) break;
      let pattern = raw.trim();
      if (!pattern || pattern.startsWith('#')) continue;
      const negate = pattern.startsWith('!');
      if (negate) pattern = pattern.slice(1).trim();
      if (!pattern) continue;
      const rooted = pattern.startsWith('/');
      const dirOnly = pattern.endsWith('/');
      pattern = pattern.replace(/^\//, '').replace(/\/$/, '');
      if (!pattern) continue;
      rules.push({ negate, match: compileIgnoreMatcher(pattern, rooted, dirOnly) });
    }
    // 长驻测试或未来复用入口时限制缓存规模，不积累已经离开的工作区。
    if (ignoreRulesCache.size >= 64) ignoreRulesCache.delete(ignoreRulesCache.keys().next().value!);
    ignoreRulesCache.set(path, { stamp, rules });
    return rules;
  } catch { return []; }
}

function ignoredByProject(path: string, roots: string[], cwd: string): boolean {
  const inside = (root: string): boolean => {
    const rel = relative(root, path);
    return rel !== '..' && !rel.startsWith('../') && !rel.startsWith('..\\') && !isAbsolute(rel);
  };
  const root = roots.map((item) => resolve(item)).filter(inside).sort((a, b) => b.length - a.length)[0] || resolve(cwd || process.cwd());
  if (!inside(root)) return false;
  const rel = relative(root, path).replace(/\\/g, '/');
  let ignored = false;
  for (const rule of loadIgnoreRules(root)) if (rule.match(rel)) ignored = !rule.negate;
  return ignored;
}

/** 元字符拒绝不能掩盖显式敏感路径；还原引号拼接后保守检查各词段与系统认证路径。 */
function commandHasSensitivePath(command: string): boolean {
  return command.replace(/["']/g, '').split(/[\s;&|<>=()]+/).some((token) => {
    if (!token) return false;
    const cleaned = token.replace(/\/+$/, '');
    return isSensitiveFilePath(cleaned).sensitive
      || /^(?:\/private)?\/etc\/(?:shadow|passwd|gshadow|master\.passwd|sudoers)(?:\/|$)/i.test(cleaned);
  });
}

function main(): void {
  const raw = readStdinSafe();
  if (!raw.trim()) {
    process.stdout.write(`${JSON.stringify({ decision: 'ask' })}\n`);
    return;
  }

  let input: PreToolUseInput = {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      process.stdout.write(`${JSON.stringify({ decision: 'ask' })}\n`);
      return;
    }
    input = parsed as PreToolUseInput;
  } catch {
    process.stdout.write(`${JSON.stringify({ decision: 'ask' })}\n`);
    return;
  }

  const toolName = String(input.toolCall?.name || input.tool_name || input.toolName || '').trim();
  const dataDir = resolveDataDir();
  const settings = loadSettings(dataDir);
  const g = settings.guardrails;
  const wal = settings.walUndo;

  if (
    !g.sensitiveFileGate &&
    !g.dangerousCommandGate &&
    !g.largeReadHint &&
    !g.readonlyCommandAllowlistEnabled &&
    !g.preventWholeFileRewrite &&
    !g.ignoreFileReadGate &&
    !wal.enabled
  ) {
    emitPassThrough(toolName);
    return;
  }

  const rawArgs = input.toolCall?.args ?? input.tool_input ?? input.args;
  const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
    ? (rawArgs as Record<string, unknown>)
    : {};
  const cid = String(input.conversationId || '').trim();
  const cwd = String(input.cwd || input.workspacePaths?.[0] || '').trim();
  const workspaceRoots = Array.from(new Set([...(input.workspacePaths ?? []), ...(cwd ? [cwd] : [])].filter(Boolean)));
  let cachedCandidatePaths: string[] | null = null;
  const getCandidatePaths = (): string[] => (cachedCandidatePaths ??= collectCandidatePaths(args, cwd));

  // 1. 高危破坏命令闸门
  if (g.dangerousCommandGate && isCommandTool(toolName)) {
    const cmdLines = collectCommandLines(args);
    for (const cmdLine of cmdLines) {
      for (const rule of DANGEROUS_CMD_PATTERNS) {
        if (rule.regex.test(cmdLine)) {
          appendHookAudit(dataDir, {
            tsMs: Date.now(),
            hook: 'pre-tool-guard',
            conversationId: cid || 'unknown',
            status: 'applied',
            summary: `已拦截高危命令并强制人工确认：${rule.label}`,
            detail: redactSecrets(cmdLine).slice(0, 140)
          });
          process.stdout.write(
            `${JSON.stringify({
              decision: 'force_ask',
              reason: `[Agy Prism 安全护栏] 检测到高危命令「${rule.label}」，请人工核实后再决定是否放行。`
            })}\n`
          );
          return;
        }
      }
    }
  }

  // 2. 敏感文件读取/写入闸门（同时核验原路径与 realpath 防止符号链接绕过）
  if (g.sensitiveFileGate && getCandidatePaths().length > 0) {
    for (const p of getCandidatePaths()) {
      const normalized = resolve(p);
      let resolvedReal = normalized;
      try {
        if (existsSync(normalized)) resolvedReal = realpathSync(normalized);
      } catch {
        // 保留规范化路径继续检查
      }
      const normCheck = isSensitiveFilePath(normalized);
      const check = normCheck.sensitive ? normCheck : isSensitiveFilePath(resolvedReal);
      if (check.sensitive) {
        appendHookAudit(dataDir, {
          tsMs: Date.now(),
          hook: 'pre-tool-guard',
          conversationId: cid || 'unknown',
          status: 'applied',
          summary: `敏感文件闸门触发强制确认：${basename(p)}`,
          detail: check.reason
        });
        process.stdout.write(
          `${JSON.stringify({
            decision: 'force_ask',
            reason: `[Agy Prism 安全护栏] 工具 ${toolName} 试图访问${check.reason}，请确认无凭据泄露风险后再放行。`
          })}\n`
        );
        return;
      }
    }
  }

  // 3. 只读白名单：敏感路径始终强制确认，普通拒绝只回落宿主审批。
  if (g.readonlyCommandAllowlistEnabled && isCommandTool(toolName)) {
    const cmdLines = collectCommandLines(args);
    let allAllowed = cmdLines.length > 0;
    for (const cmdLine of cmdLines) {
      const res = evaluateReadonlyCommand(cmdLine, {
        enabled: true, presets: g.readonlyCommandPresets, customPrefixes: g.readonlyCommandCustomPrefixes
      });
      if ((res.blockedBy === 'sensitive_path' && res.requiresForceAsk === true)
        || (res.blockedBy === 'metachar' && commandHasSensitivePath(cmdLine))) {
        appendHookAudit(dataDir, { tsMs: Date.now(), hook: 'pre-tool-guard', conversationId: cid || 'unknown',
          status: 'applied', summary: '只读命令涉及敏感路径，强制人工确认', detail: redactSecrets(cmdLine).slice(0, 140) });
        process.stdout.write(`${JSON.stringify({ decision: 'force_ask', reason: '[Agy Prism 安全护栏] 命令涉及敏感文件，请人工确认。' })}\n`);
        return;
      }
      allAllowed = allAllowed && res.allow;
    }
    if (allAllowed) {
      process.stdout.write(`${JSON.stringify({ decision: 'allow' })}\n`);
      return;
    }
  }

  // 4. 存量大文件整写会浪费输出配额；追加和新文件无需拦截。
  if (g.preventWholeFileRewrite && toolName.toLowerCase() === 'write_file' && getCandidatePaths().length > 0
    && args.Append !== true && args.append !== true && String(args.mode ?? '').toLowerCase() !== 'append') {
    const limit = g.wholeFileRewriteLineLimit || 300;
    for (const p of getCandidatePaths()) {
      try {
        const st = lstatSync(p);
        if (!st.isFile() || st.isSymbolicLink()) continue;
        let lineCount = limit + 1;
        if (st.size <= 4_000_000) {
          const bytes = readFileSync(p);
          lineCount = bytes.length > 0 && bytes[bytes.length - 1] !== 10 ? 1 : 0;
          for (let i = 0; i < bytes.length; i++) if (bytes[i] === 10) lineCount++;
        }
        if (lineCount <= limit) continue;
        const reason = `[Agy Prism 省额护栏] 目标文件 ${basename(p)} 已存在且达 ${lineCount} 行（上限 ${limit} 行），整文件 write_file 易浪费输出 Token；请改用 edit_file 或 prism_apply_edits 进行局部修改。`;
        appendHookAudit(dataDir, { tsMs: Date.now(), hook: 'pre-tool-guard', conversationId: cid || 'unknown', status: 'applied', summary: reason });
        process.stdout.write(`${JSON.stringify({ decision: 'force_ask', reason })}\n`);
        return;
      } catch { /* 不存在或不可读的目标由原工具处理。 */ }
    }
  }

  // 5. 忽略文件、锁文件和大日志必须按范围读取，精确切片工具本身已限定范围。
  if (g.ignoreFileReadGate && isReadTool(toolName) && !toolName.toLowerCase().includes('read_slices')
    && getCandidatePaths().length > 0 && !hasReadRange(args)) {
    for (const p of getCandidatePaths()) {
      const base = basename(p);
      let hitLabel = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'].includes(base.toLowerCase()) ? '锁文件' : '';
      if (!hitLabel) {
        try {
          const st = lstatSync(p);
          if (st.isFile() && !st.isSymbolicLink() && st.size > 512 * 1024
            && (/\.log(?:\.\d+)?$/i.test(base) || p.replace(/\\/g, '/').includes('/logs/'))) hitLabel = '超大日志';
        } catch { /* 项目忽略规则仍可匹配不存在的路径。 */ }
      }
      if (!hitLabel && ignoredByProject(p, workspaceRoots, cwd)) hitLabel = '.antigravityignore 文件';
      if (!hitLabel) continue;
      const reason = `[Agy Prism 省额护栏] 检测到无范围盲读${hitLabel}（${basename(p)}），建议改用 prism_quick_outline / prism_read_slices 或指定行范围分段读取。`;
      appendHookAudit(dataDir, { tsMs: Date.now(), hook: 'pre-tool-guard', conversationId: cid || 'unknown', status: 'applied', summary: reason });
      process.stdout.write(`${JSON.stringify({ decision: 'force_ask', reason })}\n`);
      return;
    }
  }

  // 6. 超大文件无范围盲读引导（与 agy-fast 形成省额闭环）
  if (g.largeReadHint && isReadTool(toolName) && !toolName.toLowerCase().includes('read_slices') && getCandidatePaths().length > 0 && !hasReadRange(args)) {
    for (const p of getCandidatePaths()) {
      try {
        const st = statSync(p);
        if (st.isFile() && st.size >= 180_000) {
          process.stdout.write(
            `${JSON.stringify({
              decision: 'ask',
              reason: `[Agy Prism 省额提示] ${basename(p)} 体积达 ${(st.size / 1024).toFixed(0)} KB 且未指定行范围，建议优先使用 quick_outline + 分段 read_file 避免撑爆上下文。`
            })}\n`
          );
          return;
        }
      } catch {
        // 忽略不可读路径
      }
    }
  }

  // 7. 被动行级 WAL 修改前快照（写入类工具执行前静默留存，绝不阻塞主流程）
  if (wal.enabled && isWriteTool(toolName) && getCandidatePaths().length > 0 && workspaceRoots.length > 0) {
    try {
      const captured = captureWalSnapshots({
        dataDir,
        conversationId: cid || 'unknown',
        stepIdx: typeof input.stepIdx === 'number' ? input.stepIdx : 0,
        toolName,
        filePaths: getCandidatePaths(),
        workspaceRoots,
        maxFileSizeMb: wal.maxFileSizeMb,
        maxTotalSizeMb: wal.maxTotalSizeMb
      });
      if (captured.length > 0) {
        appendHookAudit(dataDir, {
          tsMs: Date.now(),
          hook: 'pre-tool-guard',
          conversationId: cid || 'unknown',
          status: 'applied',
          summary: `WAL 已留存 ${captured.length} 个文件修改前快照（${captured.map((c) => c.shortPath).join(', ')}）`
        });
      }
    } catch {
      // 快照异常不阻断工具执行
    }
  }

  emitPassThrough(toolName);
}

try {
  main();
} catch {
  process.stdout.write(`${JSON.stringify({ decision: 'ask' })}\n`);
}
