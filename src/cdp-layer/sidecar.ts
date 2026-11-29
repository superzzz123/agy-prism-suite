// Layer 2 独立可选 Sidecar 守护进程
// 安全边界：默认关闭不连接；开启自动重启开关后仅对未带调试端口的桌面主进程执行温和重启并带防死循环熔断；强制顶层主 Frame + docGen 防护

import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadThreadState, runAutoTitleWorker, saveThreadState } from '../core/auto-title-service.js';
import { detectInstalledApps, executeLocalFileAction } from '../core/file-actions.js';
import { loadActiveCustomLocalePack } from '../core/locale-loader.js';
import { fetchConversationRunState } from '../core/ls-client.js';
import {
  disposeMascotWarmSession,
  runMascotQuickQuery,
  warmupMascotSession,
  type MascotAskKind
} from '../core/mascot-assistant.js';
import { QuotaService } from '../core/quota-service.js';
import { SessionSearchService } from '../core/session-search.js';
import { SqliteAnalyticsService } from '../core/sqlite-analytics.js';
import { TaskProgressService } from '../core/task-progress.js';
import { loadSettings, resolveDataDir } from '../shared/settings.js';
import type {
  AutoTitleEffort,
  ConversationRunState,
  Layer2StatusInfo,
  MascotSpecies,
  PluginSettings
} from '../shared/types.js';
import { formatManualLaunchCommand, resetRelaunchGuard, triggerHostRelaunchForCdp } from './host-relauncher.js';

interface CdpTarget {
  id: string;
  type: string;
  title: string;
  url: string;
  webSocketDebuggerUrl?: string;
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = resolveDataDir();
const quotaService = new QuotaService(dataDir);
const analyticsService = new SqliteAnalyticsService();
const taskProgressService = new TaskProgressService();
const searchService = new SessionSearchService();

const activeSessions = new Map<
  string,
  {
    ws: WebSocket;
    docGen: string;
    mainContextId: number | null;
    lastConversationId: string;
    lastIsNewChat: boolean;
    lastDbStamp: string;
    lastTranscriptStamp: string;
    lastRunState: ConversationRunState | null;
    telemetrySeq: number;
    pushTelemetry: (forceRefresh?: boolean, conversationId?: string, isNewChat?: boolean) => Promise<void>;
    send: (method: string, params?: Record<string, unknown>) => number;
    cleanup: () => void;
  }
>();
let lastSettingsFingerprint = '';
let pollInFlight = false;
let quickRetryTimer: ReturnType<typeof setTimeout> | null = null;

function resolveClientBundlePath(): string {
  const adjacent = resolve(__dirname, 'cdp-client.js');
  if (existsSync(adjacent)) return adjacent;
  return resolve(__dirname, '../../dist/cdp-client.js');
}

function readFileSig(filePath: string): string {
  try {
    const st = statSync(filePath);
    return st.size > 1024 ? `${Math.trunc(st.mtimeMs)}:${st.size}` : '';
  } catch {
    return '';
  }
}

const selfBundlePath = resolve(__dirname, 'cdp-sidecar.mjs');
const initialSelfBundleSig = existsSync(selfBundlePath) ? readFileSig(selfBundlePath) : '';

function computeSettingsFingerprint(settings: PluginSettings): string {
  const activeCustomPack = settings.localization.enabled
    ? loadActiveCustomLocalePack(dataDir, settings.localization.locale)
    : null;
  let clientBundleSig = '';
  try {
    const st = statSync(resolveClientBundlePath());
    clientBundleSig = `${Math.trunc(st.mtimeMs)}:${st.size}`;
  } catch {
    clientBundleSig = '';
  }
  return JSON.stringify({
    appearance: settings.appearance,
    l2: settings.layer2Cdp,
    localization: settings.localization,
    defaultModel: settings.defaultModel,
    clientBundleSig,
    customPackTag: activeCustomPack
      ? `${activeCustomPack.code}:${Object.keys(activeCustomPack.exact).length}:${activeCustomPack.patterns.length}`
      : ''
  });
}

function buildInjectSource(settings: PluginSettings, docGen: string): string {
  const customLocalePack = settings.localization.enabled
    ? loadActiveCustomLocalePack(dataDir, settings.localization.locale)
    : null;
  const bootConfig = JSON.stringify({
    docGen,
    themeMode: settings.appearance.theme,
    motionLevel: settings.appearance.motionLevel,
    accentPreset: settings.appearance.accentPreset,
    vialAnimation: settings.appearance.vialAnimation && settings.appearance.motionLevel !== 'off',
    lowThresholdPercent: settings.quota.lowThresholdPercent,
    flags: settings.layer2Cdp,
    localization: settings.localization,
    defaultModel: settings.defaultModel,
    installedApps: detectInstalledApps().map((a) => ({ id: a.id, label: a.label, kind: a.kind })),
    customLocalePack
  });
  const bundleCode = readFileSync(resolveClientBundlePath(), 'utf8');
  return `window.__AGY_PRISM_L2_CONFIG__ = ${bootConfig};\n${bundleCode}`;
}

function writeStatus(state: Layer2StatusInfo['state'], message: string, enabled: boolean): void {
  try {
    mkdirSync(dataDir, { recursive: true });
    const filePath = join(dataDir, 'layer2-status.json');
    const payload: Layer2StatusInfo = {
      enabled,
      state,
      message,
      launchCommand: formatManualLaunchCommand(),
      updatedAtMs: Date.now()
    };
    const tmp = `${filePath}.${process.pid}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(payload, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, filePath);
  } catch {
    // 忽略状态落盘失败
  }
}

function resolveDevToolsPortFile(): string {
  const fromEnv = process.env.AGY_BROWSER_ACTIVE_PORT_FILE?.trim();
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  if (process.platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort');
  }
  if (process.platform === 'win32') {
    return join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'Antigravity', 'DevToolsActivePort');
  }
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'Antigravity', 'DevToolsActivePort');
}

function readDebugPort(): number | null {
  const p = resolveDevToolsPortFile();
  if (!existsSync(p)) return null;
  try {
    const firstLine = readFileSync(p, 'utf8').split(/\r?\n/)[0]?.trim() || '';
    const port = Number.parseInt(firstLine, 10);
    return Number.isInteger(port) && port > 0 && port < 65536 ? port : null;
  } catch {
    return null;
  }
}

async function listHubTargets(port: number): Promise<CdpTarget[]> {
  try {
    const resp = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2500) });
    if (!resp.ok) return [];
    const items = (await resp.json()) as CdpTarget[];
    return items.filter(
      (t) =>
        t.type === 'page' &&
        Boolean(t.webSocketDebuggerUrl) &&
        !t.url.startsWith('devtools://') &&
        !t.url.startsWith('plugin://') &&
        !t.url.startsWith('vscode-webview://') &&
        !t.url.startsWith('data:')
    );
  } catch {
    return [];
  }
}

function attachTarget(target: CdpTarget, settings: PluginSettings): void {
  if (!target.webSocketDebuggerUrl || activeSessions.has(target.id)) return;
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  const docGen = randomBytes(12).toString('hex');
  let msgId = 1;
  let mainFrameId = '';
  let mainContextId: number | null = null;
  let addScriptReqId = -1;
  let scriptIdentifier = '';

  const send = (method: string, params: Record<string, unknown> = {}): number => {
    if (ws.readyState !== WebSocket.OPEN) return -1;
    const id = msgId++;
    ws.send(JSON.stringify({ id, method, params }));
    return id;
  };

  const pushTelemetryToPage = async (forceRefresh = false, conversationId?: string, isNewChat = false) => {
    const entry = activeSessions.get(target.id);
    const reqSeq = entry ? ++entry.telemetrySeq : 0;
    const reqCid = isNewChat ? '' : (conversationId?.trim() || '');
    const strict = isNewChat || Boolean(reqCid);
    const [quota, session, prefetchedRunState] = await Promise.all([
      quotaService.getQuota({ forceRefresh, lowThresholdPercent: settings.quota.lowThresholdPercent }),
      Promise.resolve(
        isNewChat ? null : analyticsService.getActiveSessionMetrics(reqCid || undefined, { strict })
      ),
      reqCid ? fetchConversationRunState(reqCid, 1200) : Promise.resolve(null)
    ]);
    const targetCid = isNewChat ? '' : (session?.conversationId || reqCid);
    const runState =
      !isNewChat && targetCid
        ? reqCid === targetCid
          ? prefetchedRunState
          : await fetchConversationRunState(targetCid, 1200)
        : null;
    const currentEntry = activeSessions.get(target.id);
    if (currentEntry) {
      // 丢弃切会话或新请求之后迟到的过期响应，避免旧会话运行态串台覆盖新会话
      if (reqSeq > 0 && reqSeq < currentEntry.telemetrySeq) return;
      if (currentEntry.lastIsNewChat !== Boolean(isNewChat)) return;
      if (currentEntry.lastConversationId && reqCid && currentEntry.lastConversationId !== reqCid) return;
      currentEntry.lastRunState = runState;
      if (targetCid) {
        currentEntry.lastTranscriptStamp = taskProgressService.getTranscriptStamp(targetCid);
      }
    }
    const taskProgress = !isNewChat && targetCid ? taskProgressService.getTaskProgress(targetCid, { runState }) : null;
    const payload = JSON.stringify({
      fetchedAtMs: quota.fetchedAtMs,
      quotaState: quota.state,
      groups: quota.groups,
      models: quota.models,
      conversationId: targetCid || null,
      runState,
      session,
      taskProgress
    });
    send('Runtime.evaluate', {
      expression: `window.__agyPrismLayer2PushTelemetry && window.__agyPrismLayer2PushTelemetry(${payload})`,
      silent: true
    });
  };

  const cleanup = () => {
    try {
      if (scriptIdentifier) {
        send('Page.removeScriptToEvaluateOnNewDocument', { identifier: scriptIdentifier });
      }
      send('Runtime.evaluate', {
        expression: `window.__agyPrismLayer2Cleanup && window.__agyPrismLayer2Cleanup(${JSON.stringify(docGen)})`,
        silent: true
      });
    } catch {
      // 忽略关闭期错误
    }
    setTimeout(() => {
      try {
        ws.close();
      } catch {
        // 忽略
      }
    }, 80);
    activeSessions.delete(target.id);
  };

  ws.addEventListener('open', () => {
    activeSessions.set(target.id, {
      ws,
      docGen,
      mainContextId: null,
      lastConversationId: '',
      lastIsNewChat: false,
      lastDbStamp: '',
      lastTranscriptStamp: '',
      lastRunState: null,
      telemetrySeq: 0,
      pushTelemetry: pushTelemetryToPage,
      send,
      cleanup
    });
    send('Page.enable');
    send('Runtime.enable');
    send('Page.getFrameTree');
    send('Runtime.addBinding', { name: '__agyPrismLayer2Bridge' });
    const script = buildInjectSource(settings, docGen);
    addScriptReqId = send('Page.addScriptToEvaluateOnNewDocument', { source: script });
    send('Runtime.evaluate', { expression: script, silent: true });
    resetRelaunchGuard(dataDir);
    writeStatus('connected', `已连接 ${activeSessions.size} 个 Antigravity 窗口`, true);
    if (settings.layer2Cdp.mascot) {
      // 窗口连接后后台零 Token 预热常驻流式 agy Worker，消除首次快聊 ~5s 冷启动
      try {
        warmupMascotSession({
          model: settings.layer2Cdp.mascotModel,
          effort: settings.layer2Cdp.mascotEffort
        });
      } catch {
        // 预热失败静默忽略，提问时自动兜底
      }
    }
  });

  ws.addEventListener('message', (event) => {
    try {
      const msg = JSON.parse(String(event.data)) as {
        id?: number;
        method?: string;
        params?: Record<string, unknown>;
        result?: { frameTree?: { frame?: { id?: string } }; identifier?: string };
      };
      if (msg.id && msg.id === addScriptReqId && msg.result?.identifier) {
        scriptIdentifier = msg.result.identifier;
      }
      if (msg.result?.frameTree?.frame?.id) {
        mainFrameId = msg.result.frameTree.frame.id;
      }
      if (msg.method === 'Runtime.executionContextCreated') {
        const ctx = msg.params?.context as { id?: number; auxData?: { isDefault?: boolean; frameId?: string } } | undefined;
        if (ctx?.id && ctx.auxData?.isDefault && (!mainFrameId || ctx.auxData.frameId === mainFrameId)) {
          mainContextId = ctx.id;
          const entry = activeSessions.get(target.id);
          if (entry) entry.mainContextId = ctx.id;
        }
      }
      if (msg.method === 'Runtime.bindingCalled' && msg.params?.name === '__agyPrismLayer2Bridge') {
        const ctxId = Number(msg.params.executionContextId);
        if (mainContextId !== null && ctxId !== mainContextId) return;
        const body = JSON.parse(String(msg.params.payload || '{}')) as {
          docGen?: string;
          type?: string;
          forceRefresh?: boolean;
          conversationId?: string;
          isNewChat?: boolean;
          title?: string;
          pinned?: boolean;
          starred?: boolean;
          archived?: boolean;
          action?: string;
          filePath?: string;
          reveal?: boolean;
          requestId?: string;
          kind?: MascotAskKind;
          species?: MascotSpecies;
          duo?: boolean;
          roster?: MascotSpecies[];
          question?: string;
          model?: string;
          effort?: AutoTitleEffort;
        };
        if (body.docGen !== docGen) return;
        const notifyToast = (message: string) => {
          send('Runtime.evaluate', {
            expression: `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify({ type: 'toast', message })})`,
            silent: true
          });
        };
        if (body.type === 'pull_metrics') {
          const entry = activeSessions.get(target.id);
          if (entry) {
            const cid = typeof body.conversationId === 'string' ? body.conversationId.trim() : '';
            const changedConv = entry.lastConversationId !== cid || entry.lastIsNewChat !== Boolean(body.isNewChat);
            entry.lastConversationId = cid;
            entry.lastIsNewChat = Boolean(body.isNewChat);
            entry.lastDbStamp = cid && !entry.lastIsNewChat ? analyticsService.getConversationDbStamp(cid) : '';
            entry.lastTranscriptStamp = cid && !entry.lastIsNewChat ? taskProgressService.getTranscriptStamp(cid) : '';
            if (changedConv) entry.lastRunState = null;
          }
          void pushTelemetryToPage(Boolean(body.forceRefresh), body.conversationId, Boolean(body.isNewChat));
        } else if (body.type === 'mascot_warmup') {
          try {
            const latestSettings = loadSettings(dataDir);
            if (latestSettings.layer2Cdp.mascot) {
              const requestedModel =
                typeof body.model === 'string' && body.model.trim()
                  ? body.model.trim()
                  : latestSettings.layer2Cdp.mascotModel;
              const requestedEffort =
                body.effort === 'low' || body.effort === 'medium' || body.effort === 'high' || body.effort === 'xhigh'
                  ? body.effort
                  : latestSettings.layer2Cdp.mascotEffort;
              warmupMascotSession({ model: requestedModel, effort: requestedEffort });
            }
          } catch {
            // 预热异常静默忽略
          }
        } else if (body.type === 'mascot_ask') {
          void (async () => {
            try {
              const latestSettings = loadSettings(dataDir);
              const isBlank = Boolean(body.isNewChat);
              const strict = isBlank || Boolean(body.conversationId);
              // 取配额上下文加 250ms 快速防阻塞保护，绝不拖慢流式请求起跑
              const quotaPromise = Promise.race([
                quotaService
                  .getQuota({ forceRefresh: false, lowThresholdPercent: latestSettings.quota.lowThresholdPercent })
                  .catch(() => null),
                new Promise<null>((resolve) => setTimeout(() => resolve(null), 250))
              ]);
              const [quota, session, todayUsage] = await Promise.all([
                quotaPromise,
                Promise.resolve(isBlank ? null : analyticsService.getActiveSessionMetrics(body.conversationId, { strict })),
                Promise.resolve(analyticsService.getRichUsageDashboard('today', 20))
              ]);
              const targetCid = isBlank ? '' : (session?.conversationId || (typeof body.conversationId === 'string' ? body.conversationId.trim() : ''));
              const runState = targetCid ? await fetchConversationRunState(targetCid, 600) : null;
              const taskProgress = targetCid ? taskProgressService.getTaskProgress(targetCid, { runState }) : null;
              const roster = Array.isArray(body.roster) && body.roster.length > 0 ? body.roster : latestSettings.layer2Cdp.mascotRoster;
              const requestedModel = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : latestSettings.layer2Cdp.mascotModel;
              const requestedEffort =
                body.effort === 'low' || body.effort === 'medium' || body.effort === 'high' || body.effort === 'xhigh'
                  ? body.effort
                  : latestSettings.layer2Cdp.mascotEffort;
              const res = await runMascotQuickQuery({
                kind: body.kind || 'cheer',
                species: body.species || roster[0] || latestSettings.layer2Cdp.mascotSpecies || 'prism-sprite',
                duo: Boolean(body.duo || roster.length >= 2),
                roster,
                question: body.question,
                model: requestedModel,
                effort: requestedEffort,
                session,
                taskProgress,
                quota,
                todayUsage,
                // 零节流直推：模型每吐出一块真实 text_delta，立即实时推给前端对话框
                onStreamChunk: (chunk) => {
                  send('Runtime.evaluate', {
                    expression: `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify({
                      type: 'mascot_stream',
                      requestId: body.requestId,
                      reply: chunk.reply,
                      partnerReply: chunk.partnerReply,
                      modelUsed: chunk.modelUsed
                    })})`,
                    silent: true
                  });
                }
              });
              send('Runtime.evaluate', {
                expression: `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify({
                  type: 'mascot_reply',
                  requestId: body.requestId,
                  reply: res.reply,
                  partnerReply: res.partnerReply,
                  modelUsed: res.modelUsed
                })})`,
                silent: true
              });
            } catch {
              send('Runtime.evaluate', {
                expression: `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify({
                  type: 'mascot_reply',
                  requestId: body.requestId,
                  reply: '宠物助理临时开小差了，已自动解锁，请再试一次 ✦',
                  modelUsed: 'error'
                })})`,
                silent: true
              });
            }
          })();
        } else if (body.type === 'session_action' && body.conversationId) {
          void searchService
            .updateSessionAnnotations(body.conversationId, {
              title: typeof body.title === 'string' ? body.title : undefined,
              pinned: typeof body.pinned === 'boolean' ? body.pinned : undefined,
              starred: typeof body.starred === 'boolean' ? body.starred : undefined,
              archived: typeof body.archived === 'boolean' ? body.archived : undefined
            })
            .then((res) => {
              if (!res.ok) notifyToast(`会话操作失败：${res.error || '未知错误'}`);
            });
        } else if (body.type === 'auto_title_action' && body.conversationId) {
          if (body.action === 'toggle_lock') {
            const prev = loadThreadState(dataDir, body.conversationId);
            const nextLocked = !prev?.locked;
            saveThreadState(dataDir, {
              conversationId: body.conversationId,
              locked: nextLocked,
              lastSeenTitle: prev?.lastSeenTitle || '',
              lastFingerprint: '',
              lastUserTurns: prev?.lastUserTurns || 0,
              updatedAtMs: Date.now()
            });
            notifyToast(nextLocked ? '已锁定自动标题（AI 不会再覆盖）' : '已解锁自动标题');
          } else if (body.action === 'apply') {
            void runAutoTitleWorker({
              dataDir,
              conversationId: body.conversationId,
              forceApply: true
            }).then((res) => {
              notifyToast(res.ok && res.title ? `AI 已更新标题：${res.title}` : `AI 起名未生效：${res.status}`);
            });
          }
        } else if (body.type === 'open_local_file' && body.filePath) {
          const fileAction =
            body.action === 'reveal' || body.action === 'open_with' || body.action === 'copy_file'
              ? body.action
              : body.reveal
                ? 'reveal'
                : 'default';
          void executeLocalFileAction({
            filePath: body.filePath,
            action: fileAction,
            appId: typeof (body as Record<string, unknown>).appId === 'string' ? String((body as Record<string, unknown>).appId) : undefined,
            line: typeof (body as Record<string, unknown>).line === 'number' ? Number((body as Record<string, unknown>).line) : undefined,
            col: typeof (body as Record<string, unknown>).col === 'number' ? Number((body as Record<string, unknown>).col) : undefined
          }).then((res) => {
            notifyToast(res.message);
          });
        }
      }
    } catch {
      // 忽略单条解析异常
    }
  });

  ws.addEventListener('close', () => activeSessions.delete(target.id));
  ws.addEventListener('error', () => activeSessions.delete(target.id));
}

function detachAll(): void {
  disposeMascotWarmSession();
  for (const s of [...activeSessions.values()]) {
    s.cleanup();
  }
}

function scheduleQuickRetry(delayMs = 1500): void {
  if (quickRetryTimer) return;
  quickRetryTimer = setTimeout(() => {
    quickRetryTimer = null;
    void pollLoop();
  }, delayMs);
}

async function handleMissingCdpTargets(settings: PluginSettings, discoveredPort: number | null): Promise<void> {
  if (activeSessions.size > 0) return;
  const allowAutoRelaunch =
    settings.layer2Cdp.autoRelaunchCdp &&
    (process.platform === 'darwin' || process.platform === 'win32') &&
    process.env.AGY_PRISM_NO_AUTO_RELAUNCH !== '1';

  if (!allowAutoRelaunch) {
    const msg = discoveredPort
      ? `已发现端口 ${discoveredPort}，等待 Antigravity 主窗口就绪（若非调试模式启动，可在偏好设置开启自动温和重启）`
      : '未检测到调试端口（可在偏好设置开启「自动温和重启」，或在「偏好设置 → 运行诊断」中手动一键重启）';
    writeStatus('waiting_cdp_port', msg, true);
    return;
  }

  const res = await triggerHostRelaunchForCdp({
    dataDir,
    reason: 'auto',
    requireAncestorMatch: true
  });

  if (res.outcome === 'already_cdp') {
    writeStatus(
      'waiting_cdp_port',
      discoveredPort ? `已发现端口 ${discoveredPort}，等待 Antigravity 主窗口就绪…` : res.message,
      true
    );
    scheduleQuickRetry(1500);
    return;
  }

  if (res.outcome === 'triggered' || res.outcome === 'cooldown' || res.outcome === 'lock_busy') {
    writeStatus('relaunching', res.message, true);
    return;
  }

  if (res.outcome === 'loop_breaker') {
    writeStatus('error', res.message, true);
    return;
  }

  writeStatus('waiting_cdp_port', res.message, true);
}

async function pollLoop(): Promise<void> {
  if (pollInFlight) return;
  pollInFlight = true;
  try {
    // 若自身 dist/cdp-sidecar.mjs 已被重新构建，则干净卸载并优雅退出，交由宿主 restart_policy=always 拉起新版
    if (initialSelfBundleSig) {
      const currentSelfSig = readFileSig(selfBundlePath);
      if (currentSelfSig && currentSelfSig !== initialSelfBundleSig) {
        gracefulExit();
        return;
      }
    }

    const settings = loadSettings(dataDir);
    if (!settings.layer2Cdp.enabled) {
      if (activeSessions.size > 0) detachAll();
      writeStatus('disabled', '桌面视觉与交互增强当前处于关闭状态，可在偏好设置中随时开启。', false);
      return;
    }

    const fp = computeSettingsFingerprint(settings);
    if (lastSettingsFingerprint && lastSettingsFingerprint !== fp && activeSessions.size > 0) {
      detachAll();
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
    lastSettingsFingerprint = fp;

    const port = readDebugPort();
    if (!port) {
      await handleMissingCdpTargets(settings, null);
      return;
    }

    const targets = await listHubTargets(port);
    if (targets.length === 0) {
      await handleMissingCdpTargets(settings, port);
      return;
    }

    for (const t of targets) {
      attachTarget(t, settings);
    }
  } finally {
    pollInFlight = false;
  }
}

/** 轻量消费由侧边栏 MCP 工具写入的 host-action.json（如远程触发安全 /compact） */
function consumeHostActionQueue(): void {
  if (activeSessions.size === 0) return;
  const actionPath = join(dataDir, 'host-action.json');
  if (!existsSync(actionPath)) return;
  try {
    const raw = readFileSync(actionPath, 'utf8');
    unlinkSync(actionPath);
    const parsed = JSON.parse(raw) as { type?: string; ts?: number; conversationId?: string };
    if (!parsed?.type) return;
    if (typeof parsed.ts === 'number' && Date.now() - parsed.ts > 20_000) return;
    const expr = `window.__agyPrismLayer2RunAction && window.__agyPrismLayer2RunAction(${JSON.stringify(parsed)})`;
    for (const s of activeSessions.values()) {
      s.send('Runtime.evaluate', { expression: expr, silent: true });
    }
  } catch {
    // 忽略瞬时读写冲突
  }
}

function gracefulExit(): void {
  disposeMascotWarmSession();
  detachAll();
  setTimeout(() => process.exit(0), 140);
}

process.on('SIGTERM', gracefulExit);
process.on('SIGINT', gracefulExit);

let watchTickCount = 0;
let watchInFlight = false;

/** 轻量检测当前已打开会话 .db/.db-wal、transcript.jsonl 与服务端 runState 变更，秒级主动推送前端实时刷新 */
async function watchActiveConversationChanges(): Promise<void> {
  if (activeSessions.size === 0 || watchInFlight) return;
  watchInFlight = true;
  watchTickCount++;
  try {
    for (const session of activeSessions.values()) {
      if (!session.lastConversationId || session.lastIsNewChat) continue;
      const cid = session.lastConversationId;
      const nextDbStamp = analyticsService.getConversationDbStamp(cid);
      const nextTranscriptStamp = taskProgressService.getTranscriptStamp(cid);
      const dbChanged = Boolean(nextDbStamp && nextDbStamp !== session.lastDbStamp);
      const transcriptChanged = Boolean(nextTranscriptStamp && nextTranscriptStamp !== session.lastTranscriptStamp);

      let runStateChanged = false;
      if (!dbChanged && !transcriptChanged && (session.lastRunState === 'RUN_STATE_RUNNING' || watchTickCount % 3 === 0)) {
        const nextRunState = await fetchConversationRunState(cid, 800);
        if (nextRunState !== null && nextRunState !== session.lastRunState) {
          session.lastRunState = nextRunState;
          runStateChanged = true;
        }
      }

      if (!dbChanged && !transcriptChanged && !runStateChanged) continue;
      if (nextDbStamp) session.lastDbStamp = nextDbStamp;
      if (nextTranscriptStamp) session.lastTranscriptStamp = nextTranscriptStamp;
      void session.pushTelemetry(false, cid, false);
    }
  } finally {
    watchInFlight = false;
  }
}

void pollLoop();
setInterval(() => {
  void pollLoop();
}, 6000);
setInterval(() => {
  consumeHostActionQueue();
}, 800);
setInterval(() => {
  void watchActiveConversationChanges();
}, 1200);
