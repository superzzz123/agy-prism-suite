// Layer 2 独立可选 Sidecar 守护进程
// 严格遵守安全边界：默认关闭不连接；绝不静默杀进程重启客户端；强制顶层主 Frame + docGen 防护

import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadActiveCustomLocalePack } from '../core/locale-loader.js';
import { QuotaService } from '../core/quota-service.js';
import { SqliteAnalyticsService } from '../core/sqlite-analytics.js';
import { TaskProgressService } from '../core/task-progress.js';
import { loadSettings, resolveDataDir } from '../shared/settings.js';
import type { Layer2StatusInfo, PluginSettings } from '../shared/types.js';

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

const activeSessions = new Map<
  string,
  { ws: WebSocket; docGen: string; mainContextId: number | null; cleanup: () => void }
>();
let lastSettingsFingerprint = '';

function resolveClientBundlePath(): string {
  const adjacent = resolve(__dirname, 'cdp-client.js');
  if (existsSync(adjacent)) return adjacent;
  return resolve(__dirname, '../../dist/cdp-client.js');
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
      launchCommand: 'open -n -a "Antigravity" --args --remote-debugging-port=0',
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

  const pushTelemetryToPage = async (forceRefresh = false, conversationId?: string) => {
    const [quota, session] = await Promise.all([
      quotaService.getQuota({ forceRefresh, lowThresholdPercent: settings.quota.lowThresholdPercent }),
      Promise.resolve(analyticsService.getActiveSessionMetrics(conversationId))
    ]);
    const taskProgress = session ? taskProgressService.getTaskProgress(session.conversationId) : null;
    const payload = JSON.stringify({
      fetchedAtMs: quota.fetchedAtMs,
      quotaState: quota.state,
      groups: quota.groups,
      models: quota.models,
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
        expression: 'window.__agyPrismLayer2Cleanup && window.__agyPrismLayer2Cleanup()',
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
    activeSessions.set(target.id, { ws, docGen, mainContextId: null, cleanup });
    send('Page.enable');
    send('Runtime.enable');
    send('Page.getFrameTree');
    send('Runtime.addBinding', { name: '__agyPrismLayer2Bridge' });
    const script = buildInjectSource(settings, docGen);
    addScriptReqId = send('Page.addScriptToEvaluateOnNewDocument', { source: script });
    send('Runtime.evaluate', { expression: script, silent: true });
    writeStatus('connected', `已连接 ${activeSessions.size} 个 Antigravity 窗口`, true);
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
        };
        if (body.docGen !== docGen) return;
        if (body.type === 'pull_metrics') {
          void pushTelemetryToPage(Boolean(body.forceRefresh), body.conversationId);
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
  for (const s of [...activeSessions.values()]) {
    s.cleanup();
  }
}

async function pollLoop(): Promise<void> {
  const settings = loadSettings(dataDir);
  if (!settings.layer2Cdp.enabled) {
    if (activeSessions.size > 0) detachAll();
    writeStatus('disabled', '桌面视觉与交互增强当前处于关闭状态，可在偏好设置中随时开启。', false);
    return;
  }

  const activeCustomPack = settings.localization.enabled
    ? loadActiveCustomLocalePack(dataDir, settings.localization.locale)
    : null;
  const fp = JSON.stringify({
    appearance: settings.appearance,
    l2: settings.layer2Cdp,
    localization: settings.localization,
    customPackTag: activeCustomPack
      ? `${activeCustomPack.code}:${Object.keys(activeCustomPack.exact).length}:${activeCustomPack.patterns.length}`
      : ''
  });
  if (lastSettingsFingerprint && lastSettingsFingerprint !== fp && activeSessions.size > 0) {
    detachAll();
  }
  lastSettingsFingerprint = fp;

  const port = readDebugPort();
  if (!port) {
    writeStatus('waiting_cdp_port', '未发现 DevToolsActivePort（绝不静默强杀宿主，请按指引带调试端口启动）', true);
    return;
  }

  const targets = await listHubTargets(port);
  if (targets.length === 0) {
    writeStatus('waiting_cdp_port', `已发现端口 ${port}，等待 Antigravity 主窗口就绪`, true);
    return;
  }

  for (const t of targets) {
    attachTarget(t, settings);
  }
}

function gracefulExit(): void {
  detachAll();
  setTimeout(() => process.exit(0), 140);
}

process.on('SIGTERM', gracefulExit);
process.on('SIGINT', gracefulExit);

void pollLoop();
setInterval(() => {
  void pollLoop();
}, 6000);
