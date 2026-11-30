import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { runAutoTitleWorker } from '../core/auto-title-service.js';
import { loadSettings, resolveDataDir } from '../shared/settings.js';

interface StopHookPayload {
  hookEventName?: string;
  conversationId?: string;
  transcriptPath?: string;
  artifactDirectoryPath?: string;
  terminationReason?: string;
  fullyIdle?: boolean;
  continuationActive?: boolean;
}

const SKIP_TERMINATION_REASONS = new Set(['USER_CANCELED', 'ERROR', 'TERMINAL_CUSTOM_HOOK']);

function readStdinSafe(): string {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function isDesktopPath(payload: StopHookPayload): boolean {
  const paths = [payload.transcriptPath || '', payload.artifactDirectoryPath || ''].join(' ').replace(/\\/g, '/');
  if (paths.includes('antigravity-cli') || paths.includes('antigravity-ide')) return false;
  if (paths.includes('/.gemini/antigravity/')) return true;
  if (payload.conversationId) {
    return existsSync(join(homedir(), '.gemini', 'antigravity', 'brain', payload.conversationId));
  }
  return false;
}

function dispatchStopHook(): void {
  if (process.env.PRISM_TITLE_WORKER === '1' || process.env.PRISM_MASCOT_WORKER === '1') {
    process.stdout.write('{}\n');
    return;
  }

  const dataDir = resolveDataDir();
  const settings = loadSettings(dataDir);
  if (!settings.modules.autoTitle || !settings.autoTitle.enabled) {
    process.stdout.write('{}\n');
    return;
  }

  const raw = readStdinSafe();
  if (!raw.trim()) {
    process.stdout.write('{}\n');
    return;
  }

  let payload: StopHookPayload = {};
  try {
    payload = JSON.parse(raw) as StopHookPayload;
  } catch {
    process.stdout.write('{}\n');
    return;
  }

  if (
    (payload.hookEventName && payload.hookEventName !== 'Stop') ||
    payload.continuationActive === true ||
    payload.fullyIdle === false ||
    (payload.terminationReason && SKIP_TERMINATION_REASONS.has(payload.terminationReason)) ||
    !payload.conversationId ||
    !isDesktopPath(payload)
  ) {
    process.stdout.write('{}\n');
    return;
  }

  const args = [
    process.argv[1],
    'worker',
    '--cid', payload.conversationId,
    '--data-dir', dataDir
  ];
  if (payload.transcriptPath) {
    args.push('--transcript', payload.transcriptPath);
  }

  const child = spawn(process.execPath, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env: { ...process.env, PRISM_TITLE_WORKER: '1' }
  });
  child.unref();
  process.stdout.write('{}\n');
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const mode = argv[0] || 'hook';
  if (mode === 'worker') {
    let cid = '';
    let dataDir = resolveDataDir();
    let transcriptPath = '';
    for (let i = 1; i < argv.length; i++) {
      if (argv[i] === '--cid' && argv[i + 1]) cid = argv[++i];
      else if (argv[i] === '--data-dir' && argv[i + 1]) dataDir = argv[++i];
      else if (argv[i] === '--transcript' && argv[i + 1]) transcriptPath = argv[++i];
    }
    if (cid) {
      await runAutoTitleWorker({
        dataDir,
        conversationId: cid,
        transcriptPath: transcriptPath || undefined,
        delayMs: 1400
      });
    }
    return;
  }
  dispatchStopHook();
}

void main().catch(() => {
  if ((process.argv[2] || 'hook') === 'hook') {
    process.stdout.write('{}\n');
  }
});
