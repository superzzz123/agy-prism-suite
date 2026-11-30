import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { loadThreadState, runAutoTitleWorker } from '../core/auto-title-service.js';
import { dispatchNotification, isNotificationEventEnabled, type NotifyEventKind } from '../core/notifier.js';
import { appendHookAudit } from '../shared/audit.js';
import { isSafeConversationId, redactSecrets } from '../shared/security-utils.js';
import { loadSettings, resolveDataDir } from '../shared/settings.js';

interface StopHookPayload {
  hookEventName?: string;
  conversationId?: string;
  transcriptPath?: string;
  artifactDirectoryPath?: string;
  terminationReason?: string;
  error?: unknown;
  modelName?: string;
  fullyIdle?: boolean;
  continuationActive?: boolean;
}

const SKIP_TITLE_REASONS = new Set(['USER_CANCELED', 'ERROR', 'TERMINAL_CUSTOM_HOOK']);

function readStdinSafe(): string {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function normalizeHookError(raw: unknown): string {
  if (!raw) return '';
  const text =
    typeof raw === 'string'
      ? raw
      : typeof raw === 'object' && 'message' in raw && typeof (raw as { message?: unknown }).message === 'string'
        ? String((raw as { message: string }).message)
        : JSON.stringify(raw);
  return redactSecrets(text).replace(/\s+/g, ' ').trim().slice(0, 180);
}

function isDesktopPath(payload: StopHookPayload): boolean {
  const paths = [payload.transcriptPath || '', payload.artifactDirectoryPath || ''].join(' ').replace(/\\/g, '/');
  if (paths.includes('antigravity-cli') || paths.includes('antigravity-ide')) return false;
  if (/[\\/]\.gemini[\\/]antigravity[\\/]/i.test(paths)) return true;
  if (payload.conversationId && isSafeConversationId(payload.conversationId)) {
    return existsSync(join(homedir(), '.gemini', 'antigravity', 'brain', payload.conversationId));
  }
  return false;
}

function dispatchStopHook(): void {
  if (
    process.env.PRISM_TITLE_WORKER === '1' ||
    process.env.PRISM_MASCOT_WORKER === '1' ||
    process.env.PRISM_SUMMARY_WORKER === '1'
  ) {
    process.stdout.write('{}\n');
    return;
  }

  const dataDir = resolveDataDir();
  const settings = loadSettings(dataDir);
  const wantTitle = Boolean(settings.modules.autoTitle && settings.autoTitle.enabled);
  const notif = settings.notifications;
  const wantNotify = Boolean(
    notif.radarEnabled && (notif.soundEnabled || notif.osNotifyEnabled || (notif.webhookEnabled && notif.webhookUrl))
  );

  if (!wantTitle && !wantNotify) {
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
    !payload.conversationId
  ) {
    process.stdout.write('{}\n');
    return;
  }

  const desktopOk = isDesktopPath(payload);
  const cidSafe = isSafeConversationId(payload.conversationId);
  if (!cidSafe) {
    process.stdout.write('{}\n');
    return;
  }
  const runTitle = wantTitle && desktopOk && (!payload.terminationReason || !SKIP_TITLE_REASONS.has(payload.terminationReason));
  const candidateKind: NotifyEventKind | '' =
    wantNotify && payload.terminationReason !== 'USER_CANCELED'
      ? payload.terminationReason === 'ERROR' || Boolean(payload.error)
        ? 'error'
        : 'done'
      : '';
  // 先校验具体事件开关是否开启，避免已关闭 done/error 通知仍无谓 spawn 独立 Node 进程
  const notifyKind: NotifyEventKind | '' =
    candidateKind && isNotificationEventEnabled(notif, candidateKind) ? candidateKind : '';

  if (!runTitle && !notifyKind) {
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
  if (!runTitle) {
    args.push('--skip-title');
  }
  const safeError = normalizeHookError(payload.error);
  if (notifyKind) {
    args.push('--notify', notifyKind);
    if (payload.modelName) args.push('--model', String(payload.modelName).slice(0, 100));
  }

  // 敏感错误文本经环境变量传入 worker，不在命令行 argv 中暴露给 ps
  const child = spawn(process.execPath, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env: {
      ...process.env,
      PRISM_TITLE_WORKER: '1',
      ...(safeError ? { PRISM_NOTIFY_ERROR: safeError } : {})
    }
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
    let skipTitle = false;
    let notifyKind: NotifyEventKind | '' = '';
    let modelName = '';
    let errDetail = normalizeHookError(process.env.PRISM_NOTIFY_ERROR || '');

    for (let i = 1; i < argv.length; i++) {
      if (argv[i] === '--cid' && argv[i + 1]) cid = argv[++i];
      else if (argv[i] === '--data-dir' && argv[i + 1]) dataDir = argv[++i];
      else if (argv[i] === '--transcript' && argv[i + 1]) transcriptPath = argv[++i];
      else if (argv[i] === '--skip-title') skipTitle = true;
      else if (argv[i] === '--notify' && argv[i + 1]) notifyKind = argv[++i] as NotifyEventKind;
      else if (argv[i] === '--model' && argv[i + 1]) modelName = argv[++i];
      else if (argv[i] === '--error' && argv[i + 1]) errDetail = normalizeHookError(argv[++i]);
    }

    if (cid && isSafeConversationId(cid)) {
      const jobs: Array<Promise<unknown>> = [];
      if (!skipTitle) {
        jobs.push(
          runAutoTitleWorker({
            dataDir,
            conversationId: cid,
            transcriptPath: transcriptPath || undefined,
            delayMs: 1400
          })
        );
      }
      if (notifyKind === 'done' || notifyKind === 'error') {
        const settings = loadSettings(dataDir);
        const savedTitle = loadThreadState(dataDir, cid)?.lastSeenTitle?.trim();
        jobs.push(
          dispatchNotification(dataDir, settings.notifications, {
            kind: notifyKind,
            title: savedTitle || `会话 ${cid.slice(0, 8)}`,
            body: notifyKind === 'error' ? errDetail || '对话执行出现异常终止，请及时排查' : '本轮代理任务已执行完成，可返回查收结果',
            conversationId: cid,
            deepLink: `antigravity://conversation/${cid}`,
            modelName: modelName || undefined
          }).then((res) => {
            const channels = [
              res.sound.ok ? 'sound' : '',
              res.osNotify.ok ? 'os' : '',
              res.webhook.ok ? `webhook(${settings.notifications.webhookProvider})` : ''
            ].filter(Boolean);
            appendHookAudit(dataDir, {
              tsMs: Date.now(),
              hook: 'radar-notify',
              conversationId: cid,
              status: channels.length > 0 ? 'applied' : 'skipped',
              summary:
                channels.length > 0
                  ? `已派发 ${notifyKind === 'error' ? '异常' : '完成'} 通知：${channels.join(' + ')}`
                  : `通知未送达或渠道未开启 (${notifyKind})`,
              detail: res.webhook.attempted ? res.webhook.detail : undefined
            });
          })
        );
      }
      await Promise.allSettled(jobs);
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
