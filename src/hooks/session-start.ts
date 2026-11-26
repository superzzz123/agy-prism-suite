import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { appendHookAudit } from '../shared/audit.js';
import { loadSettings, resolveDataDir } from '../shared/settings.js';

interface HookInput {
  conversationId?: string;
  workspacePaths?: string[];
  cwd?: string;
}

const MAX_BYTES = 1500;
const SCAN_DEADLINE_MS = 240;
const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', 'target', '.next', '.nuxt', '.venv', 'venv',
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
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    const statusLines = execFileSync('git', [...baseArgs, 'status', '--short'], {
      cwd,
      encoding: 'utf8',
      timeout: 700,
      env,
      stdio: ['ignore', 'pipe', 'ignore']
    })
      .split('\n')
      .filter((l) => l.trim().length > 0);
    const logLines = execFileSync('git', [...baseArgs, 'log', '-n', '3', '--oneline'], {
      cwd,
      encoding: 'utf8',
      timeout: 700,
      env,
      stdio: ['ignore', 'pipe', 'ignore']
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

function main(): void {
  const dataDir = resolveDataDir();
  const settings = loadSettings(dataDir);
  if (!settings.modules.fastTools) {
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

  const cwd = input.cwd || input.workspacePaths?.[0];
  if (!cwd || !existsSync(cwd)) {
    process.stdout.write('{}\n');
    return;
  }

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
    summary: `注入工作区启动快照 (${Buffer.byteLength(message, 'utf8')}B)`,
    detail: cwd
  });

  process.stdout.write(
    `${JSON.stringify({
      injectSteps: [{ systemMessage: { systemMessage: message } }]
    })}\n`
  );
}

try {
  main();
} catch {
  process.stdout.write('{}\n');
}
