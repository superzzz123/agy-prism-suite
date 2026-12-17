import { spawn } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  hasThreadAutoRenamed,
  loadThreadState,
  runAutoTitleWorker,
  type ThreadTitleState
} from '../core/auto-title-service.js';
import { dispatchNotification, isNotificationEventEnabled, type NotifyEventKind } from '../core/notifier.js';
import { SqliteAnalyticsService } from '../core/sqlite-analytics.js';
import { appendHookAudit } from '../shared/audit.js';
import { isPrismInternalWorkerEnv, isSafeConversationId, redactSecrets } from '../shared/security-utils.js';
import { loadSettings, resolveDataDir } from '../shared/settings.js';

interface StopHookPayload {
  hookEventName?: string;
  conversationId?: string;
  rootConversationId?: string;
  transcriptPath?: string;
  artifactDirectoryPath?: string;
  terminationReason?: string;
  trajectoryType?: number | string;
  lastUserInput?: string;
  error?: unknown;
  modelName?: string;
  fullyIdle?: boolean;
  continuationActive?: boolean;
}

const SKIP_TITLE_REASONS = new Set(['USER_CANCELED', 'ERROR', 'TERMINAL_CUSTOM_HOOK']);

/** 利用 Antigravity v2.38+ / CLI 1.5.22+ 注入的 rootConversationId 在入口零开销拦截子代理，避免无谓 spawn 与 RPC。 */
export function isSubagentStopPayload(payload: StopHookPayload): boolean {
  const cid = (payload.conversationId || '').trim();
  const rootCid = (payload.rootConversationId || '').trim();
  return Boolean(cid && rootCid && cid !== rootCid);
}

/** 入口零开销短路判断：会话已手动锁定，或开启「仅自动命名一次」且已完成首次改名时，无需再派生自动命名任务 */
export function shouldSkipAutoTitleForState(
  autoTitleCfg: { renameOnce?: boolean },
  prevState: ThreadTitleState | null | undefined
): boolean {
  if (!prevState) return false;
  if (prevState.locked) return true;
  if (autoTitleCfg.renameOnce && hasThreadAutoRenamed(prevState)) return true;
  return false;
}

/** 识别 Antigravity 自动生成 Commit Message 的临时会话（trajectoryType === 23），避免自动命名与通知误触发 */
export function isEphemeralCommitMessageSession(payload: StopHookPayload): boolean {
  if (payload.trajectoryType === 23) return true;
  if (typeof payload.trajectoryType === 'string') {
    const norm = payload.trajectoryType.trim();
    if (norm === '23' || /commit[_ -]?message/i.test(norm)) return true;
  }
  return false;
}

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

export function isDesktopPath(payload: StopHookPayload): boolean {
  const rawPaths = [payload.transcriptPath || '', payload.artifactDirectoryPath || '']
    .map((p) => p.trim().replace(/\\/g, '/'))
    .filter(Boolean);
  const customAppDir = (process.env.ANTIGRAVITY_APP_DATA_DIR || '').trim().replace(/\\/g, '/').replace(/\/+$/, '');
  const desktopRoot = customAppDir || join(homedir(), '.gemini', 'antigravity').replace(/\\/g, '/').replace(/\/+$/, '');
  const desktopRootLower = desktopRoot.toLowerCase();

  for (const p of rawPaths) {
    // 仅排除真正的 CLI/IDE 数据目录段，避免误杀名为 antigravity-cli 的普通项目仓库
    if (/(?:^|\/)\.gemini\/antigravity-(?:cli|ide)(?:\/|$)/i.test(p)) return false;
  }
  for (const p of rawPaths) {
    const lower = p.toLowerCase();
    if (customAppDir && (lower === desktopRootLower || lower.startsWith(`${desktopRootLower}/`))) return true;
    if (/(?:^|\/)\.gemini\/antigravity(?:\/|$)/i.test(p)) return true;
  }
  if (payload.conversationId && isSafeConversationId(payload.conversationId)) {
    return existsSync(join(desktopRoot, 'brain', payload.conversationId));
  }
  return false;
}

function dispatchStopHook(): void {
  if (isPrismInternalWorkerEnv(process.env) || process.env.PRISM_MASCOT_WORKER === '1') {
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
    isEphemeralCommitMessageSession(payload) ||
    isSubagentStopPayload(payload) ||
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
  let runTitle = wantTitle && desktopOk && (!payload.terminationReason || !SKIP_TITLE_REASONS.has(payload.terminationReason));
  if (runTitle && shouldSkipAutoTitleForState(settings.autoTitle, loadThreadState(dataDir, payload.conversationId))) {
    runTitle = false;
  }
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

  const scriptPath = (() => {
    try {
      return fileURLToPath(import.meta.url);
    } catch {
      return resolve(process.argv[1] || '');
    }
  })();
  const args = [
    scriptPath,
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

  // 敏感错误文本经环境变量传入 worker，不在命令行 argv 中暴露给 ps；先清除旧残留避免误继承
  const workerEnv: NodeJS.ProcessEnv = { ...process.env };
  for (const key of Object.keys(workerEnv)) {
    if (key.toLowerCase() === 'prism_notify_error') delete workerEnv[key];
  }
  workerEnv.PRISM_TITLE_WORKER = '1';
  if (safeError) workerEnv.PRISM_NOTIFY_ERROR = safeError;

  const child = spawn(process.execPath, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    cwd: tmpdir(),
    env: workerEnv
  });
  child.on('error', () => {
    // 后台 worker 启动异常不影响宿主 Stop Hook 正常收口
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
    for (const key of Object.keys(process.env)) {
      if (key.toLowerCase() === 'prism_notify_error') delete process.env[key];
    }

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
        let notifyTitle = loadThreadState(dataDir, cid)?.lastSeenTitle?.trim() || '';
        if (!notifyTitle) {
          try {
            const appDir = (process.env.ANTIGRAVITY_APP_DATA_DIR || '').trim() || join(homedir(), '.gemini', 'antigravity');
            const summaries = new SqliteAnalyticsService(appDir, { cacheDir: dataDir }).readSummariesMap();
            const row = summaries.get(cid);
            if (row?.title?.trim()) {
              notifyTitle = row.title.trim();
            } else if (row?.forkedFromConversationId) {
              const parentTitle = summaries.get(row.forkedFromConversationId)?.title?.trim();
              notifyTitle = parentTitle ? `分支自 ${parentTitle}` : `分支会话 ${cid.slice(0, 8)}`;
            }
          } catch {
            // 只读标题回退失败不影响通知发送
          }
        }
        jobs.push(
          dispatchNotification(dataDir, settings.notifications, {
            kind: notifyKind,
            title: notifyTitle || `会话 ${cid.slice(0, 8)}`,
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
  void main().catch(() => {
    if ((process.argv[2] || 'hook') === 'hook') {
      process.stdout.write('{}\n');
    }
  });
}
