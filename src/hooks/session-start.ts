import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAgyFastUpstreamState } from '../core/agy-fast-sync.js';
import { appendHookAudit } from '../shared/audit.js';
import { isStandaloneScratchPath } from '../shared/path-key.js';
import { isPrismInternalWorkerEnv } from '../shared/security-utils.js';
import { loadSettings, resolveDataDir } from '../shared/settings.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(__dirname, '..');

interface HookInput {
  conversationId?: string;
  rootConversationId?: string;
  workspacePaths?: string[];
  cwd?: string;
}

/** 识别子代理启动上下文（rootConversationId 与自身 conversationId 不同），对齐官方规范跳过重复快照注入。 */
export function isSubagentSessionStart(input: HookInput): boolean {
  const cid = (input.conversationId || '').trim();
  const rootCid = (input.rootConversationId || '').trim();
  return Boolean(cid && rootCid && cid !== rootCid);
}

const MAX_BYTES = 1500;
const SCAN_DEADLINE_MS = 240;
const SKIP_DIRS = new Set([
  '.git', '.jj', 'node_modules', 'dist', 'build', 'target', '.next', '.nuxt', '.venv', 'venv',
  '__pycache__', '.cache', 'Library', 'Desktop', 'Documents', 'Downloads', 'Pictures',
  'Movies', 'Music', 'AppData', 'Windows', 'System32', '.ssh', '.aws', '.gnupg'
]);

function readStdinSafe(): string {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function safeGitSummary(cwd: string): string {
  try {
    const baseArgs = [
      '--no-optional-locks',
      '-c', 'core.fsmonitor=false',
      '-c', 'gpg.program=false',
      '--no-pager'
    ];
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };
    const branch = execFileSync('git', [...baseArgs, 'rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd,
      encoding: 'utf8',
      timeout: 700,
      env,
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true
    }).trim();
    const statusLines = execFileSync('git', [...baseArgs, 'status', '--short'], {
      cwd,
      encoding: 'utf8',
      timeout: 700,
      env,
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true
    })
      .split('\n')
      .filter((l) => l.trim().length > 0);
    const logLines = execFileSync('git', [...baseArgs, 'log', '-n', '3', '--oneline'], {
      cwd,
      encoding: 'utf8',
      timeout: 700,
      env,
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true
    })
      .split('\n')
      .filter((l) => l.trim().length > 0);

    const out = [`Git: branch \`${branch}\`${statusLines.length > 0 ? ` (${statusLines.length} modified)` : ' (clean)'}`];
    if (statusLines.length > 0) {
      out.push(`Dirty: ${statusLines.slice(0, 5).map((s) => s.trim()).join(', ')}`);
    }
    if (logLines.length > 0) {
      out.push('Recent commits:');
      for (const l of logLines) out.push(`  - ${l.slice(0, 100)}`);
    }
    return out.join('\n');
  } catch {
    return '';
  }
}

function detectManifests(cwd: string): string {
  const notes: string[] = [];
  const pkgPath = join(cwd, 'package.json');
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { name?: string; scripts?: Record<string, string> };
      const scripts = Object.keys(pkg.scripts ?? {}).slice(0, 8).join(', ');
      notes.push(`package.json(${pkg.name || basename(cwd)}): scripts=[${scripts}]`);
    } catch {
      // 忽略损坏 JSON
    }
  }
  for (const name of ['pom.xml', 'build.gradle', 'pyproject.toml', 'Cargo.toml', 'go.mod', 'Makefile']) {
    if (existsSync(join(cwd, name))) notes.push(name);
  }
  return notes.length > 0 ? `Manifests: ${notes.join(' | ')}` : '';
}

function scanTwoLevelTree(cwd: string): string {
  const resolved = resolve(cwd);
  if (resolved === '/' || resolved === resolve(homedir())) {
    return '';
  }
  const deadline = Date.now() + SCAN_DEADLINE_MS;
  const lines: string[] = [];
  try {
    const entries = readdirSync(resolved).sort();
    for (const name of entries) {
      if (Date.now() > deadline || lines.length >= 24) break;
      if (SKIP_DIRS.has(name)) continue;
      const full = join(resolved, name);
      let isDir = false;
      try {
        isDir = statSync(full).isDirectory();
      } catch {
        continue;
      }
      if (isDir) {
        let subNames: string[] = [];
        try {
          subNames = readdirSync(full)
            .filter((s) => !SKIP_DIRS.has(s))
            .sort()
            .slice(0, 6);
        } catch {
          subNames = [];
        }
        lines.push(`  ${name}/ (${subNames.join(', ')})`);
      } else {
        lines.push(`  ${name}`);
      }
    }
  } catch {
    return '';
  }
  return lines.length > 0 ? `Layout:\n${lines.join('\n')}` : '';
}

function trimToUtf8Bytes(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return text;
  let cut = text;
  while (cut.length > 0 && Buffer.byteLength(`${cut}\n...[truncated]`, 'utf8') > maxBytes) {
    cut = cut.slice(0, Math.floor(cut.length * 0.85));
  }
  return `${cut}\n...[truncated]`;
}

function tryUpstreamSessionStart(
  rawStdin: string,
  editsFormat: string,
  toolLoading: string
): { rawOutput: string; injectedBytes: number } | null {
  const vendorDir = resolve(pluginRoot, 'vendor', 'agy-fast');
  const upstreamScript = join(vendorDir, 'dist', 'session-start.mjs');
  if (!existsSync(upstreamScript)) return null;

  const res = spawnSync(process.execPath, [upstreamScript], {
    input: rawStdin,
    encoding: 'utf8',
    timeout: 3200,
    maxBuffer: 256 * 1024,
    windowsHide: true,
    env: {
      ...process.env,
      PLUGIN_ROOT: vendorDir,
      AGY_PLUGIN_ROOT: vendorDir,
      AGY_FAST_AUTO_UPDATE: 'off',
      AGY_FAST_EDITS_FORMAT: editsFormat,
      // 前向兼容预留：上游 v0.3.5 session-start.mjs 当前仅解析此环境变量，未用于 resolveHostCompat
      AGY_FAST_TOOL_LOADING: toolLoading
    }
  });
  if (res.status !== 0 || !res.stdout?.trim()) return null;

  try {
    const parsed = JSON.parse(res.stdout) as {
      injectSteps?: Array<{ systemMessage?: { systemMessage?: string; metadata?: Record<string, unknown> } }>;
    };
    const sysMsg = parsed?.injectSteps?.[0]?.systemMessage;
    const msg = sysMsg?.systemMessage || '';
    if (!msg) return null;
    const injectedBytes = Buffer.byteLength(msg, 'utf8');
    if (sysMsg && !sysMsg.metadata?.user_markdown) {
      sysMsg.metadata = {
        ...(sysMsg.metadata ?? {}),
        user_markdown: `> **Prism Suite 启动快照已就绪**（${(injectedBytes / 1024).toFixed(1)} KB 工作区与 Git 脉络，已注入对话上下文）`
      };
    }
    return {
      rawOutput: `${JSON.stringify(parsed)}\n`,
      injectedBytes
    };
  } catch {
    return null;
  }
}

function main(): void {
  if (process.env.PRISM_MASCOT_WORKER === '1' || process.env.PRISM_TITLE_WORKER === '1' || isPrismInternalWorkerEnv()) {
    process.stdout.write('{}\n');
    return;
  }
  const dataDir = resolveDataDir();
  const settings = loadSettings(dataDir);
  if (!settings.modules.fastTools || !settings.fastSuite.enabled || !settings.fastSuite.sessionSnapshot) {
    process.stdout.write('{}\n');
    return;
  }

  const raw = readStdinSafe();
  if (!raw.trim()) {
    process.stdout.write('{}\n');
    return;
  }

  let input: HookInput = {};
  try {
    input = JSON.parse(raw) as HookInput;
  } catch {
    process.stdout.write('{}\n');
    return;
  }

  if (isSubagentSessionStart(input)) {
    process.stdout.write('{}\n');
    return;
  }

  // 优先采用真实工作区；CLI 1.5.31+ 无工作区对话默认 cwd 为会话隔离 scratch/，直接零开销短路避免注入脏快照
  const workspaceCandidate = input.workspacePaths?.find((p) => Boolean(p && !isStandaloneScratchPath(p)));
  const fallbackCwd = input.cwd && !isStandaloneScratchPath(input.cwd) ? input.cwd : undefined;
  const cwd = workspaceCandidate || fallbackCwd;
  if (!cwd || !existsSync(cwd)) {
    process.stdout.write('{}\n');
    return;
  }

  // 优先委托托管上游 vendor/agy-fast/dist/session-start.mjs（强制禁用后台静默更新，保留完整宿主探测与快照）
  const upstream = tryUpstreamSessionStart(raw, settings.fastSuite.editsFormat, settings.fastSuite.toolLoading);
  if (upstream) {
    const upMeta = readAgyFastUpstreamState(pluginRoot);
    appendHookAudit(dataDir, {
      tsMs: Date.now(),
      hook: 'session-start',
      conversationId: input.conversationId || '',
      status: 'applied',
      summary: `注入上游 agy-fast(${upMeta.version}) 启动快照 (${upstream.injectedBytes}B)`,
      detail: cwd
    });
    process.stdout.write(upstream.rawOutput);
    return;
  }

  // 兜底：若上游脚本暂未同步，使用内置轻量快照确保永不空窗
  const parts = [`[agy-prism-suite startup snapshot] Workspace: ${cwd}`];
  const git = safeGitSummary(cwd);
  if (git) parts.push(git);
  const manifests = detectManifests(cwd);
  if (manifests) parts.push(manifests);
  const tree = scanTwoLevelTree(cwd);
  if (tree) parts.push(tree);

  const message = trimToUtf8Bytes(parts.join('\n'), MAX_BYTES);
  appendHookAudit(dataDir, {
    tsMs: Date.now(),
    hook: 'session-start',
    conversationId: input.conversationId || '',
    status: 'applied',
    summary: `注入内置工作区启动快照 (${Buffer.byteLength(message, 'utf8')}B)`,
    detail: cwd
  });

  const bytes = Buffer.byteLength(message, 'utf8');
  const userMarkdown = `> **Prism Suite 启动快照已注入** · \`${basename(cwd)}\`（${(bytes / 1024).toFixed(1)} KB）`;
  process.stdout.write(
    `${JSON.stringify({
      injectSteps: [{ systemMessage: { systemMessage: message, metadata: { user_markdown: userMarkdown } } }]
    })}\n`
  );
}

function isExecutedDirectly(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  const normalizeForCompare = (p: string): string => (process.platform === 'win32' ? p.toLowerCase() : p);
  const toReal = (p: string): string => {
    const fn = process.platform === 'win32' && typeof realpathSync.native === 'function' ? realpathSync.native : realpathSync;
    return fn(p);
  };
  try {
    return normalizeForCompare(toReal(resolve(entry))) === normalizeForCompare(toReal(fileURLToPath(import.meta.url)));
  } catch {
    try {
      return normalizeForCompare(resolve(entry)) === normalizeForCompare(resolve(fileURLToPath(import.meta.url)));
    } catch {
      return false;
    }
  }
}

if (isExecutedDirectly()) {
  try {
    main();
  } catch {
    process.stdout.write('{}\n');
  }
}
