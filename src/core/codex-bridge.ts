// 本机 OpenAI Codex app-server 双向 JSON-RPC 桥接核心、事件落盘与 127.0.0.1 认证 SSE 实时流服务
// 设计原则：
// 1. 零外部运行时依赖，严格只调用本机官方 `codex app-server --stdio` 进程；
// 2. 模型、思考等级、沙箱与审批策略默认完全沿用 ~/.codex/config.toml，仅在显式传参或用户设置覆盖时下发；
// 3. 本地回环 SSE 服务仅监听 127.0.0.1 随机端口，使用仅存内存的随机 32 字节 Bearer Token 鉴权，绝不落盘或暴露给模型；
// 4. 所有输出与报错经安全脱敏并设内存上限，事件快照持久化到 ${PLUGIN_DATA}/codex-runs/，重开历史对话可完整回看。

import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { EventEmitter } from 'node:events';
import {
  accessSync,
  constants as fsConstants,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  watch,
  writeFileSync,
  type FSWatcher
} from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { homedir } from 'node:os';
import { basename, delimiter, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { expandHomePrefix } from '../shared/path-key.js';
import { redactSecrets } from '../shared/security-utils.js';
import { loadSettings, saveSettings } from '../shared/settings.js';
import type {
  CodexApprovalPolicy,
  CodexBinaryStatus,
  CodexBridgeSettings,
  CodexCollabSummary,
  CodexCommandActionSummary,
  CodexFileChangeEntry,
  CodexModelOption,
  CodexPendingApproval,
  CodexPlanStepItem,
  CodexReasoningEffort,
  CodexRunSnapshot,
  CodexRunStatus,
  CodexRunSummary,
  CodexSandboxMode,
  CodexTimelineItem,
  CodexTokenUsage
} from '../shared/types.js';

const execFileAsync = promisify(execFile);

const MAX_COMMAND_OUTPUT_CHARS = 48_000;
const MAX_DIFF_CHARS_PER_FILE = 24_000;
const MAX_UNIFIED_DIFF_CHARS = 96_000;
const MAX_TIMELINE_ITEMS = 120;
const RPC_TIMEOUT_MS = 30_000;
const SSE_COALESCE_MS = 45;
const SSE_HEARTBEAT_MS = 15_000;
const RUN_ID_RE = /^[a-zA-Z0-9_-]{4,80}$/;
const CODEX_MCP_SERVER_NAME_RE = /^[A-Za-z0-9_-]{1,80}$/;

/** 从 ~/.codex/config.toml 提取已注册的顶层 [mcp_servers.<name>] 名称，只读解析，不修改原文件。 */
export function extractCodexConfigMcpServerNames(tomlText: string): string[] {
  if (!tomlText) return [];
  const names = new Set<string>();
  for (const rawLine of tomlText.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line.startsWith('[') || !line.endsWith(']')) continue;
    const inner = line.slice(1, -1).trim();
    if (!inner.startsWith('mcp_servers.')) continue;
    const rest = inner.slice('mcp_servers.'.length).trim();
    if (!rest) continue;
    let firstSeg = '';
    if (rest.startsWith('"') || rest.startsWith("'")) {
      const q = rest[0];
      const end = rest.indexOf(q, 1);
      if (end > 1) firstSeg = rest.slice(1, end).trim();
    } else {
      const dot = rest.indexOf('.');
      firstSeg = (dot >= 0 ? rest.slice(0, dot) : rest).trim();
    }
    if (CODEX_MCP_SERVER_NAME_RE.test(firstSeg)) {
      names.add(firstSeg);
    }
  }
  return Array.from(names);
}

/** 构造 codex app-server 启动参数；slimRuntime=true 时按次关闭桌面端 MCP、插件与记忆，不改动 config.toml。 */
export function buildCodexAppServerArgs(opts: {
  slimRuntime: boolean;
  mcpServerNames?: readonly string[];
}): string[] {
  const args: string[] = ['app-server'];
  if (opts.slimRuntime) {
    args.push(
      '-c', 'model_verbosity=low',
      '-c', 'memories.generate_memories=false',
      '-c', 'memories.use_memories=false',
      '--disable', 'memories',
      '--disable', 'plugins'
    );
    const seen = new Set<string>();
    for (const rawName of opts.mcpServerNames || []) {
      const name = String(rawName || '').trim();
      if (!name || seen.has(name) || !CODEX_MCP_SERVER_NAME_RE.test(name)) continue;
      seen.add(name);
      args.push('-c', `mcp_servers.${name}.enabled=false`);
    }
  }
  args.push('--stdio');
  return args;
}

/** 将 sandbox 模式转为 turn/start 协议的 sandboxPolicy，用于在复用线程时显式覆写权限避免沿用旧权限。 */
export function buildCodexTurnSandboxPolicy(sandbox?: string | null): Record<string, unknown> | null {
  const clean = (sandbox || '').trim();
  if (clean === 'read-only') {
    return { type: 'readOnly' };
  }
  if (clean === 'workspace-write') {
    return {
      type: 'workspaceWrite',
      writableRoots: [],
      networkAccess: false,
      excludeTmpdirEnvVar: false,
      excludeSlashTmp: false
    };
  }
  if (clean === 'danger-full-access') {
    return { type: 'dangerFullAccess' };
  }
  return null;
}

function readLocalCodexMcpServerNames(codexHome: string): string[] {
  try {
    const configPath = join(codexHome, 'config.toml');
    if (!existsSync(configPath)) return [];
    const content = readFileSync(configPath, 'utf8');
    return extractCodexConfigMcpServerNames(content);
  } catch {
    return [];
  }
}

export type CodexApprovalDecision = 'accept' | 'acceptForSession' | 'decline' | 'cancel';

export interface StartCodexRunParams {
  prompt: string;
  cwd?: string;
  threadId?: string;
  parentRunId?: string;
  conversationId?: string;
  title?: string;
  model?: string;
  effort?: CodexReasoningEffort;
  sandbox?: CodexSandboxMode;
  approvalPolicy?: CodexApprovalPolicy;
}

export interface WaitCodexRunOptions {
  timeoutSec?: number;
  idleTimeoutSec?: number;
}

export interface WaitCodexRunResult {
  ok: boolean;
  wakeReason: 'completed' | 'failed' | 'interrupted' | 'waiting_approval' | 'timeout' | 'idle_timeout' | 'not_found';
  run: CodexRunSummary | null;
  finalMessage: string;
  changedFiles: string[];
  pendingApproval: CodexPendingApproval | null;
  errorMessage?: string | null;
}

export interface CodexLiveEndpointInfo {
  origin: string;
  token: string;
}

export interface CodexSpawnFactory {
  (binaryPath: string, args: string[], options: { cwd?: string; env: NodeJS.ProcessEnv }): ChildProcess;
}

interface PendingRpc {
  method: string;
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface PendingServerApproval {
  approval: CodexPendingApproval;
  rpcId: string | number;
  runId: string;
  method: string;
}

function asObj(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function str(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function num(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function isExecutableFile(filePath: string): boolean {
  try {
    accessSync(filePath, process.platform === 'win32' ? fsConstants.F_OK : fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function appendBounded(current: string, delta: string, limit: number): { text: string; truncated: boolean } {
  if (!delta) return { text: current, truncated: false };
  const combined = current + delta;
  if (combined.length <= limit) return { text: combined, truncated: false };
  const headKeep = Math.floor(limit * 0.25);
  const tailKeep = Math.max(256, limit - headKeep - 64);
  const marker = '\n… [中间输出已按上限折叠以保持界面流畅] …\n';
  return {
    text: combined.slice(0, headKeep) + marker + combined.slice(-tailKeep),
    truncated: true
  };
}

function deriveTitle(prompt: string, explicitTitle?: string): string {
  const custom = (explicitTitle || '').trim();
  if (custom) return custom.slice(0, 80);
  const firstLine = prompt
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0) || 'Codex 任务';
  return firstLine.length > 68 ? `${firstLine.slice(0, 67)}…` : firstLine;
}

function formatSandboxLabel(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  const obj = asObj(raw);
  const t = str(obj.type);
  if (t === 'readOnly') return 'read-only';
  if (t === 'workspaceWrite') return 'workspace-write';
  if (t === 'dangerFullAccess') return 'danger-full-access';
  if (t === 'externalSandbox') return 'external-sandbox';
  return t || 'config.toml';
}

function formatApprovalLabel(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  const obj = asObj(raw);
  if (obj.granular) return 'granular';
  return 'config.toml';
}

function normalizeFileChanges(rawChanges: unknown): CodexFileChangeEntry[] {
  if (!Array.isArray(rawChanges)) return [];
  const out: CodexFileChangeEntry[] = [];
  for (const entry of rawChanges) {
    const obj = asObj(entry);
    const filePath = str(obj.path).trim();
    if (!filePath) continue;
    const kindObj = asObj(obj.kind);
    const kindType = str(kindObj.type, typeof obj.kind === 'string' ? obj.kind : 'update');
    const kind: 'add' | 'delete' | 'update' =
      kindType === 'add' ? 'add' : kindType === 'delete' ? 'delete' : 'update';
    const rawDiff = str(obj.diff);
    const diff = rawDiff.length > MAX_DIFF_CHARS_PER_FILE
      ? `${rawDiff.slice(0, MAX_DIFF_CHARS_PER_FILE)}\n… [Diff 过长已截断]`
      : rawDiff;
    out.push({
      path: filePath,
      kind,
      movePath: typeof kindObj.move_path === 'string' ? kindObj.move_path : null,
      diff
    });
  }
  return out;
}

function normalizeCommandActions(raw: unknown): CodexCommandActionSummary[] {
  if (!Array.isArray(raw)) return [];
  const out: CodexCommandActionSummary[] = [];
  for (const entry of raw.slice(0, 24)) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const rawType = str(rec.type);
    const type: CodexCommandActionSummary['type'] =
      rawType === 'read' || rawType === 'listFiles' || rawType === 'search' ? rawType : 'unknown';
    const pathVal = str(rec.path) || null;
    const nameVal = str(rec.name) || null;
    const queryVal = str(rec.query) || null;
    const cmdVal = str(rec.command);
    out.push({
      type,
      ...(pathVal ? { path: pathVal } : {}),
      ...(nameVal ? { name: nameVal } : {}),
      ...(queryVal ? { query: queryVal } : {}),
      ...(cmdVal ? { command: cmdVal.slice(0, 240) } : {})
    });
  }
  return out;
}

function normalizeCollabSummary(rawItem: Record<string, unknown>): CodexCollabSummary {
  const tool = str(rawItem.tool, 'delegate');
  const receivers = Array.isArray(rawItem.receiverThreadIds)
    ? rawItem.receiverThreadIds.map((x) => str(x)).filter(Boolean).slice(0, 32)
    : [];
  const statesObj = rawItem.agentsStates && typeof rawItem.agentsStates === 'object' && !Array.isArray(rawItem.agentsStates)
    ? (rawItem.agentsStates as Record<string, unknown>)
    : null;
  let runningCount = 0;
  let completedCount = 0;
  let erroredCount = 0;
  let stateTotal = 0;
  if (statesObj) {
    for (const val of Object.values(statesObj)) {
      if (!val || typeof val !== 'object') continue;
      stateTotal += 1;
      const st = str((val as Record<string, unknown>).status);
      if (st === 'running' || st === 'pendingInit') runningCount += 1;
      else if (st === 'completed') completedCount += 1;
      else if (st === 'errored' || st === 'interrupted') erroredCount += 1;
    }
  }
  const agentCount = Math.max(receivers.length, stateTotal, tool === 'spawnAgent' ? 1 : 0);
  const rawPrompt = str(rawItem.prompt);
  return {
    tool,
    ...(receivers.length > 0 ? { receiverThreadIds: receivers } : {}),
    ...(agentCount > 0 ? { agentCount } : {}),
    ...(runningCount > 0 ? { runningCount } : {}),
    ...(completedCount > 0 ? { completedCount } : {}),
    ...(erroredCount > 0 ? { erroredCount } : {}),
    ...(rawPrompt ? { prompt: rawPrompt.slice(0, 240) } : {})
  };
}

function normalizeWebSearchActionType(rawAction: unknown): 'search' | 'openPage' | 'findInPage' | 'other' {
  if (!rawAction || typeof rawAction !== 'object') return 'search';
  const t = str((rawAction as Record<string, unknown>).type);
  if (t === 'openPage' || t === 'findInPage' || t === 'other') return t;
  return 'search';
}

function toSummary(snap: CodexRunSnapshot): CodexRunSummary {
  const previewSrc = (snap.finalMessage || snap.errorMessage || '').trim();
  return {
    runId: snap.runId,
    threadId: snap.threadId,
    turnId: snap.turnId,
    parentRunId: snap.parentRunId ?? null,
    conversationId: snap.conversationId ?? null,
    title: snap.title,
    prompt: snap.prompt,
    cwd: snap.cwd,
    status: snap.status,
    model: snap.model,
    effort: snap.effort,
    sandbox: snap.sandbox,
    approvalPolicy: snap.approvalPolicy,
    startedAtMs: snap.startedAtMs,
    updatedAtMs: snap.updatedAtMs,
    completedAtMs: snap.completedAtMs,
    lastEventSeq: snap.lastEventSeq,
    commandCount: snap.commandCount,
    changedFilesCount: snap.changedFiles.length,
    changedFiles: [...snap.changedFiles],
    hasPendingApproval: Boolean(snap.pendingApproval),
    tokenUsage: snap.tokenUsage ? { ...snap.tokenUsage } : null,
    finalPreview: previewSrc.length > 200 ? `${previewSrc.slice(0, 199)}…` : previewSrc,
    errorMessage: snap.errorMessage ?? null
  };
}

export function resolveCodexBinaryCandidates(configuredPath = ''): string[] {
  const candidates: string[] = [];
  const push = (p: string | undefined): void => {
    const trimmed = (p || '').trim();
    if (!trimmed) return;
    const expanded = expandHomePrefix(trimmed, homedir());
    if (!candidates.includes(expanded)) candidates.push(expanded);
  };

  push(configuredPath);
  push(process.env.CODEX_BIN);

  const envPath = process.env.PATH || '';
  const exeNames = process.platform === 'win32' ? ['codex.exe', 'codex.cmd', 'codex'] : ['codex'];
  for (const dir of envPath.split(delimiter)) {
    const clean = dir.trim();
    if (!clean) continue;
    for (const exe of exeNames) {
      push(join(clean, exe));
    }
  }

  if (process.platform === 'darwin') {
    push('/opt/homebrew/bin/codex');
    push('/usr/local/bin/codex');
    push(join(homedir(), '.local', 'bin', 'codex'));
    push('/Applications/Codex.app/Contents/Resources/codex');
  } else if (process.platform === 'linux') {
    push('/usr/local/bin/codex');
    push('/usr/bin/codex');
    push(join(homedir(), '.local', 'bin', 'codex'));
  } else if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
    push(join(localAppData, 'Programs', 'codex', 'codex.exe'));
  }

  return candidates;
}

export async function probeCodexBinary(configuredPath = ''): Promise<CodexBinaryStatus> {
  const candidates = resolveCodexBinaryCandidates(configuredPath);
  const codexHome = process.env.CODEX_HOME?.trim() || join(homedir(), '.codex');
  for (const candidate of candidates) {
    if (!existsSync(candidate) || !isExecutableFile(candidate)) continue;
    try {
      const { stdout, stderr } = await execFileAsync(candidate, ['--version'], {
        timeout: 3000,
        windowsHide: true
      });
      const version = (stdout || stderr || '').trim().split(/\r?\n/)[0]?.trim() || 'codex';
      return {
        available: true,
        binaryPath: candidate,
        version,
        codexHome,
        connected: false
      };
    } catch {
      // 继续尝试下一个候选路径
    }
  }
  return {
    available: false,
    binaryPath: configuredPath.trim(),
    version: '',
    codexHome,
    connected: false,
    error: '未在本机探测到可用的 codex CLI，请确认已安装 Codex CLI 或在设置中填写可执行文件路径。'
  };
}

export class CodexBridgeService {
  private readonly dataDir: string;
  private readonly runsDir: string;
  private readonly liveStatePath: string;
  private readonly actionsDir: string;
  private readonly pluginVersion: string;
  private readonly defaultWorkspaceResolver: () => string;
  private readonly resolveBoardHtml?: () => string;
  private readonly spawnFactory: CodexSpawnFactory;
  private readonly emitter = new EventEmitter();

  private runs = new Map<string, CodexRunSnapshot>();
  private runOrder: string[] = [];
  private activeRunByThread = new Map<string, string>();
  private runByTurn = new Map<string, string>();
  private loadedThreads = new Set<string>();
  private pendingApprovals = new Map<string, PendingServerApproval>();

  private child: ChildProcess | null = null;
  private connectPromise: Promise<void> | null = null;
  private connectedBinaryPath = '';
  private connectedVersion = '';
  private connectedCodexHome = process.env.CODEX_HOME?.trim() || join(homedir(), '.codex');
  private requestedSlimRuntime: boolean | null = null;
  private startedSlimRuntime = false;
  private stdoutBuf = '';
  private nextRpcId = 1;
  private pendingRpcs = new Map<number, PendingRpc>();
  private cachedBinaryStatus: { checkedAtMs: number; binaryPath: string; status: CodexBinaryStatus } | null = null;
  private cachedModels: { checkedAtMs: number; models: CodexModelOption[] } | null = null;

  private httpServer: Server | null = null;
  private httpStartPromise: Promise<CodexLiveEndpointInfo> | null = null;
  private liveEndpoint: CodexLiveEndpointInfo | null = null;
  private readonly authToken: string;
  private runSseClients = new Map<string, Set<ServerResponse>>();
  private globalSseClients = new Set<ServerResponse>();
  private flushTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private globalFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private persistTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private liveFileTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingLiveRunId = '';
  private actionsWatcher: FSWatcher | null = null;
  private actionsPollTimer: ReturnType<typeof setInterval> | null = null;
  private drainingActions = false;
  private drainActionsAgain = false;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private disposed = false;

  constructor(opts: {
    dataDir: string;
    pluginVersion?: string;
    resolveDefaultWorkspace?: () => string;
    resolveBoardHtml?: () => string;
    spawnFactory?: CodexSpawnFactory;
  }) {
    this.dataDir = opts.dataDir;
    this.runsDir = join(opts.dataDir, 'codex-runs');
    this.liveStatePath = join(this.runsDir, 'live-state.json');
    this.actionsDir = join(this.runsDir, 'actions');
    this.pluginVersion = opts.pluginVersion || '0.6.0';
    this.defaultWorkspaceResolver = opts.resolveDefaultWorkspace || (() => process.cwd());
    this.resolveBoardHtml = opts.resolveBoardHtml;
    this.spawnFactory =
      opts.spawnFactory ||
      ((binaryPath, args, spawnOpts) =>
        spawn(binaryPath, args, {
          cwd: spawnOpts.cwd,
          env: spawnOpts.env,
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true
        }));
    this.authToken = randomBytes(32).toString('hex');
    this.emitter.setMaxListeners(64);
    this.loadPersistedRuns();
    this.startActionsBridgeWatcher();
  }

  private startActionsBridgeWatcher(): void {
    try {
      mkdirSync(this.actionsDir, { recursive: true });
      this.actionsWatcher = watch(this.actionsDir, { persistent: false }, (_ev, filename) => {
        if (this.disposed) return;
        if (filename && String(filename).endsWith('.tmp')) return;
        void this.drainPendingBridgeActions();
      });
      this.actionsWatcher.on('error', () => {
        try { this.actionsWatcher?.close(); } catch { /* ignore */ }
        this.actionsWatcher = null;
      });
    } catch {
      this.actionsWatcher = null;
    }
    this.actionsPollTimer = setInterval(() => {
      if (!this.disposed && (this.getActiveCount() > 0 || existsSync(this.actionsDir))) {
        void this.drainPendingBridgeActions();
      }
    }, 600);
    this.actionsPollTimer.unref?.();
  }

  private async drainPendingBridgeActions(): Promise<void> {
    if (this.drainingActions) {
      this.drainActionsAgain = true;
      return;
    }
    this.drainingActions = true;
    try {
      do {
        this.drainActionsAgain = false;
        let files: string[];
        try {
          if (!existsSync(this.actionsDir)) return;
          files = readdirSync(this.actionsDir)
            .filter((f) => f.endsWith('.json') && !f.endsWith('.tmp'))
            .sort();
        } catch {
          return;
        }
        for (const file of files) {
          const fullPath = join(this.actionsDir, file);
          let raw = '';
          try {
            raw = readFileSync(fullPath, 'utf8');
            unlinkSync(fullPath);
          } catch {
            continue;
          }
          try {
            const cmd = asObj(JSON.parse(raw));
            const action = str(cmd.action);
            const runId = str(cmd.runId).trim();
            if (!runId) continue;
            if (action === 'interrupt') {
              await this.interruptRun(runId);
            } else if (action === 'steer') {
              const message = str(cmd.message).trim();
              if (message) await this.steerOrFollowUp(runId, message);
            } else if (action === 'approve') {
              const decision = str(cmd.decision, 'accept') as CodexApprovalDecision;
              const approvalId = str(cmd.approvalId).trim() || undefined;
              const answers = cmd.answers && typeof cmd.answers === 'object' ? asObj(cmd.answers) : undefined;
              await this.approveRun(runId, decision, approvalId, answers);
            }
          } catch {
            // 忽略损坏动作文件
          }
        }
      } while (this.drainActionsAgain && !this.disposed);
    } finally {
      this.drainingActions = false;
    }
  }

  private writeLiveStateNow(runId: string): void {
    if (this.liveFileTimer) {
      clearTimeout(this.liveFileTimer);
      this.liveFileTimer = null;
    }
    const snap = this.runs.get(runId);
    if (!snap) return;
    try {
      mkdirSync(this.runsDir, { recursive: true });
      const payload = {
        updatedAtMs: Date.now(),
        activeCount: this.getActiveCount(),
        run: snap
      };
      const tmp = `${this.liveStatePath}.${process.pid}.${randomUUID().slice(0, 6)}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(payload)}\n`, { encoding: 'utf8', mode: 0o600 });
      renameSync(tmp, this.liveStatePath);
    } catch {
      // 实时文件同步失败不影响主流程
    }
  }

  private scheduleLiveStateWrite(runId: string, immediate = false): void {
    this.pendingLiveRunId = runId;
    if (immediate) {
      this.writeLiveStateNow(runId);
      return;
    }
    if (this.liveFileTimer) return;
    this.liveFileTimer = setTimeout(() => {
      this.liveFileTimer = null;
      const targetId = this.pendingLiveRunId || runId;
      if (targetId) this.writeLiveStateNow(targetId);
    }, 110);
    this.liveFileTimer.unref?.();
  }

  private getBridgeSettings(): CodexBridgeSettings {
    return loadSettings(this.dataDir).codexBridge;
  }

  public async getBinaryStatus(forceRefresh = false): Promise<CodexBinaryStatus> {
    const cfgPath = this.getBridgeSettings().binaryPath;
    if (
      !forceRefresh &&
      this.cachedBinaryStatus &&
      this.cachedBinaryStatus.binaryPath === cfgPath &&
      Date.now() - this.cachedBinaryStatus.checkedAtMs < 20_000
    ) {
      return {
        ...this.cachedBinaryStatus.status,
        connected: Boolean(this.child && !this.child.killed && this.child.exitCode === null),
        codexHome: this.connectedCodexHome || this.cachedBinaryStatus.status.codexHome
      };
    }
    const status = await probeCodexBinary(cfgPath);
    status.connected = Boolean(this.child && !this.child.killed && this.child.exitCode === null);
    if (this.connectedCodexHome) status.codexHome = this.connectedCodexHome;
    this.cachedBinaryStatus = { checkedAtMs: Date.now(), binaryPath: cfgPath, status };
    return { ...status };
  }

  public async listModels(forceRefresh = false): Promise<{
    ok: boolean;
    models: CodexModelOption[];
    defaultModel: string;
    defaultEffort: CodexReasoningEffort;
    error?: string;
  }> {
    const settings = this.getBridgeSettings();
    const now = Date.now();
    if (!forceRefresh && this.cachedModels && now - this.cachedModels.checkedAtMs < 5 * 60_000) {
      return {
        ok: true,
        models: this.cachedModels.models.map((m) => ({ ...m, supportedEfforts: [...m.supportedEfforts] })),
        defaultModel: settings.defaultModel,
        defaultEffort: settings.defaultEffort
      };
    }
    try {
      await this.ensureAppServer();
      const raw = asObj(await this.sendRpc('model/list', {}, 15_000));
      const data = Array.isArray(raw.data) ? raw.data : [];
      const models: CodexModelOption[] = [];
      for (const entry of data) {
        const rec = asObj(entry);
        if (rec.hidden === true) continue;
        const id = str(rec.id || rec.model).trim();
        if (!id) continue;
        const displayName = str(rec.displayName).trim() || id;
        const description = str(rec.description).trim() || undefined;
        const rawEfforts = Array.isArray(rec.supportedReasoningEfforts) ? rec.supportedReasoningEfforts : [];
        const supportedEfforts: string[] = [];
        for (const ef of rawEfforts) {
          const efName = typeof ef === 'string' ? ef.trim() : str(asObj(ef).reasoningEffort).trim();
          if (efName && !supportedEfforts.includes(efName)) supportedEfforts.push(efName);
        }
        models.push({
          id,
          displayName,
          ...(description ? { description } : {}),
          ...(rec.isDefault === true ? { isDefault: true } : {}),
          ...(str(rec.defaultReasoningEffort).trim() ? { defaultEffort: str(rec.defaultReasoningEffort).trim() } : {}),
          supportedEfforts
        });
      }
      this.cachedModels = { checkedAtMs: Date.now(), models };
      return {
        ok: true,
        models: models.map((m) => ({ ...m, supportedEfforts: [...m.supportedEfforts] })),
        defaultModel: settings.defaultModel,
        defaultEffort: settings.defaultEffort
      };
    } catch (err) {
      return {
        ok: false,
        models: this.cachedModels ? this.cachedModels.models.map((m) => ({ ...m, supportedEfforts: [...m.supportedEfforts] })) : [],
        defaultModel: settings.defaultModel,
        defaultEffort: settings.defaultEffort,
        error: redactSecrets(err instanceof Error ? err.message : String(err))
      };
    }
  }

  public updatePreferences(patch: {
    defaultModel?: string;
    defaultEffort?: CodexReasoningEffort;
  }): { ok: boolean; defaultModel: string; defaultEffort: CodexReasoningEffort } {
    const nextPatch: Partial<CodexBridgeSettings> = {};
    if (typeof patch.defaultModel === 'string') {
      const cleanModel = patch.defaultModel.trim();
      nextPatch.defaultModel = cleanModel === 'inherit' || cleanModel === 'config.toml' ? '' : cleanModel.slice(0, 120);
    }
    if (typeof patch.defaultEffort === 'string') {
      const cleanEffort = patch.defaultEffort.trim() as CodexReasoningEffort;
      nextPatch.defaultEffort = cleanEffort || 'inherit';
    }
    const saved = saveSettings(this.dataDir, { codexBridge: nextPatch });
    return {
      ok: true,
      defaultModel: saved.codexBridge.defaultModel,
      defaultEffort: saved.codexBridge.defaultEffort
    };
  }

  public listRuns(limit = 40): CodexRunSummary[] {
    const max = Math.max(1, Math.min(200, Math.trunc(limit)));
    const items: CodexRunSummary[] = [];
    for (const runId of this.runOrder) {
      const snap = this.runs.get(runId);
      if (snap) items.push(toSummary(snap));
      if (items.length >= max) break;
    }
    return items;
  }

  public getRun(runId: string): CodexRunSnapshot | null {
    const snap = this.runs.get(runId);
    return snap ? structuredClone(snap) : null;
  }

  public getActiveCount(): number {
    let count = 0;
    for (const snap of this.runs.values()) {
      if (snap.status === 'starting' || snap.status === 'running' || snap.status === 'waiting_approval') {
        count += 1;
      }
    }
    return count;
  }

  public deleteRun(runId: string): { ok: boolean; error?: string } {
    const snap = this.runs.get(runId);
    if (!snap) return { ok: false, error: '未找到指定运行记录' };
    if (snap.status === 'starting' || snap.status === 'running' || snap.status === 'waiting_approval') {
      return { ok: false, error: '运行中的任务请先中止后再删除' };
    }
    this.runs.delete(runId);
    this.runOrder = this.runOrder.filter((id) => id !== runId);
    try {
      const file = this.runFilePath(runId);
      if (existsSync(file)) unlinkSync(file);
    } catch {
      // 忽略清理异常
    }
    this.scheduleGlobalBroadcast();
    return { ok: true };
  }

  public async ensureLiveServer(): Promise<CodexLiveEndpointInfo> {
    if (this.liveEndpoint) return this.liveEndpoint;
    if (this.httpStartPromise) return this.httpStartPromise;

    this.httpStartPromise = new Promise<CodexLiveEndpointInfo>((resolvePromise, rejectPromise) => {
      const server = createServer((req, res) => {
        void this.handleHttpRequest(req, res).catch((err) => {
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          }
          res.end(JSON.stringify({ ok: false, error: redactSecrets(err instanceof Error ? err.message : String(err)) }));
        });
      });

      server.on('error', (err) => {
        this.httpStartPromise = null;
        rejectPromise(err);
      });

      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (!addr || typeof addr === 'string') {
          this.httpStartPromise = null;
          rejectPromise(new Error('Failed to bind local Codex SSE server'));
          return;
        }
        this.httpServer = server;
        server.unref?.();
        this.liveEndpoint = {
          origin: `http://127.0.0.1:${addr.port}`,
          token: this.authToken
        };
        if (!this.heartbeatTimer) {
          this.heartbeatTimer = setInterval(() => this.sendSseHeartbeats(), SSE_HEARTBEAT_MS);
          this.heartbeatTimer.unref?.();
        }
        resolvePromise(this.liveEndpoint);
      });
    });

    return this.httpStartPromise;
  }

  private verifyAuth(req: IncomingMessage): boolean {
    const auth = req.headers.authorization || '';
    const prefix = 'Bearer ';
    if (!auth.startsWith(prefix)) return false;
    const supplied = auth.slice(prefix.length).trim();
    const expectedBuf = Buffer.from(this.authToken, 'utf8');
    const suppliedBuf = Buffer.from(supplied, 'utf8');
    if (expectedBuf.length !== suppliedBuf.length) return false;
    return timingSafeEqual(expectedBuf, suppliedBuf);
  }

  private setCorsHeaders(res: ServerResponse): void {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Cache-Control', 'no-store');
  }

  private async readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
    return new Promise((resolvePromise, rejectPromise) => {
      const chunks: Buffer[] = [];
      let total = 0;
      req.on('data', (chunk: Buffer) => {
        total += chunk.length;
        if (total > 256 * 1024) {
          rejectPromise(new Error('Request body too large'));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        try {
          const raw = Buffer.concat(chunks).toString('utf8').trim();
          resolvePromise(raw ? asObj(JSON.parse(raw)) : {});
        } catch {
          rejectPromise(new Error('Invalid JSON body'));
        }
      });
      req.on('error', rejectPromise);
    });
  }

  private async handleHttpRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    this.setCorsHeaders(res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = parsedUrl.pathname;

    // GET /ui/codex-board -> 仅返回无任何数据与凭据的空白静态 UI 壳（由父窗 postMessage 注入内存 Bearer Token 后拉取数据）
    if (req.method === 'GET' && pathname === '/ui/codex-board' && this.resolveBoardHtml) {
      const rawHtml = this.resolveBoardHtml();
      const modeTag = '<script>window.__PRISM_CODEX_MODE__="board";</script>';
      const idx = rawHtml.indexOf('</head>');
      const html = idx >= 0 ? `${rawHtml.slice(0, idx)}${modeTag}${rawHtml.slice(idx)}` : `${modeTag}${rawHtml}`;
      const origin = this.liveEndpoint?.origin || 'http://127.0.0.1';
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src ${origin}`
      });
      res.end(html);
      return;
    }

    if (!this.verifyAuth(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
      return;
    }

    // GET /api/stream -> 全局运行列表 SSE
    if (req.method === 'GET' && pathname === '/api/stream') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      this.globalSseClients.add(res);
      req.on('close', () => {
        this.globalSseClients.delete(res);
      });
      const binaryStatus = await this.getBinaryStatus(false);
      this.writeSseEvent(res, 'runs', {
        runs: this.listRuns(60),
        activeCount: this.getActiveCount(),
        binaryStatus
      });
      return;
    }

    // GET /api/models -> 本机 Codex 可用模型矩阵与当前默认模型/强度
    if (req.method === 'GET' && pathname === '/api/models') {
      const result = await this.listModels(parsedUrl.searchParams.get('refresh') === '1');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
      return;
    }

    // POST /api/preferences -> 保存默认模型与思考强度（仅修改插件设置，绝不改 ~/.codex/config.toml）
    if (req.method === 'POST' && pathname === '/api/preferences') {
      const body = await this.readJsonBody(req);
      const result = this.updatePreferences({
        ...(typeof body.defaultModel === 'string' ? { defaultModel: body.defaultModel } : {}),
        ...(typeof body.defaultEffort === 'string' ? { defaultEffort: body.defaultEffort as CodexReasoningEffort } : {})
      });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
      return;
    }

    // GET /api/runs -> 列表与状态
    if (req.method === 'GET' && pathname === '/api/runs') {
      const binaryStatus = await this.getBinaryStatus(parsedUrl.searchParams.get('refresh') === '1');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: true,
          runs: this.listRuns(60),
          activeCount: this.getActiveCount(),
          binaryStatus
        })
      );
      return;
    }

    // POST /api/runs -> 直接在看板发起任务
    if (req.method === 'POST' && pathname === '/api/runs') {
      const body = await this.readJsonBody(req);
      const prompt = str(body.prompt).trim();
      if (!prompt) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'prompt 不能为空' }));
        return;
      }
      const snap = await this.startRun({
        prompt,
        cwd: str(body.cwd).trim() || undefined,
        threadId: str(body.threadId).trim() || undefined,
        title: str(body.title).trim() || undefined,
        model: str(body.model).trim() || undefined,
        effort: (str(body.effort).trim() || undefined) as CodexReasoningEffort | undefined,
        sandbox: (str(body.sandbox).trim() || undefined) as CodexSandboxMode | undefined,
        approvalPolicy: (str(body.approvalPolicy).trim() || undefined) as CodexApprovalPolicy | undefined
      });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, run: snap }));
      return;
    }

    const runMatch = /^\/api\/runs\/([a-zA-Z0-9_-]+)(?:\/(stream|steer|interrupt|approve))?$/.exec(pathname);
    if (!runMatch) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Not found' }));
      return;
    }

    const [, runId, action] = runMatch;

    if (req.method === 'GET' && action === 'stream') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      let set = this.runSseClients.get(runId);
      if (!set) {
        set = new Set();
        this.runSseClients.set(runId, set);
      }
      set.add(res);
      req.on('close', () => {
        const bucket = this.runSseClients.get(runId);
        if (bucket) {
          bucket.delete(res);
          if (bucket.size === 0) this.runSseClients.delete(runId);
        }
      });
      const snap = this.getRun(runId);
      if (snap) {
        this.writeSseEvent(res, 'snapshot', { run: snap });
      } else {
        this.writeSseEvent(res, 'missing', { runId });
      }
      return;
    }

    if (req.method === 'GET' && !action) {
      const snap = this.getRun(runId);
      res.writeHead(snap ? 200 : 404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(snap ? { ok: true, run: snap } : { ok: false, error: 'Run not found' }));
      return;
    }

    if (req.method === 'DELETE' && !action) {
      const result = this.deleteRun(runId);
      res.writeHead(result.ok ? 200 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
      return;
    }

    if (req.method === 'POST' && action === 'steer') {
      const body = await this.readJsonBody(req);
      const message = str(body.message).trim();
      const result = await this.steerOrFollowUp(runId, message);
      res.writeHead(result.ok ? 200 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
      return;
    }

    if (req.method === 'POST' && action === 'interrupt') {
      const result = await this.interruptRun(runId);
      res.writeHead(result.ok ? 200 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
      return;
    }

    if (req.method === 'POST' && action === 'approve') {
      const body = await this.readJsonBody(req);
      const decision = str(body.decision, 'accept') as CodexApprovalDecision;
      const approvalId = str(body.approvalId).trim() || undefined;
      const answers = asObj(body.answers);
      const result = await this.approveRun(runId, decision, approvalId, answers);
      res.writeHead(result.ok ? 200 : 400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
      return;
    }

    res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
  }

  private writeSseEvent(res: ServerResponse, eventName: string, payload: unknown): void {
    try {
      if (res.writableEnded || res.destroyed) return;
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    } catch {
      // 客户端已断开
    }
  }

  private sendSseHeartbeats(): void {
    const ping = `: heartbeat ${Date.now()}\n\n`;
    for (const res of this.globalSseClients) {
      try {
        if (!res.writableEnded && !res.destroyed) res.write(ping);
      } catch {
        this.globalSseClients.delete(res);
      }
    }
    for (const [runId, clients] of this.runSseClients) {
      for (const res of clients) {
        try {
          if (!res.writableEnded && !res.destroyed) res.write(ping);
        } catch {
          clients.delete(res);
        }
      }
      if (clients.size === 0) this.runSseClients.delete(runId);
    }
  }

  private scheduleRunBroadcast(runId: string, immediate = false): void {
    const dispatch = (): void => {
      this.flushTimers.delete(runId);
      const snap = this.runs.get(runId);
      if (!snap) return;
      const clients = this.runSseClients.get(runId);
      if (clients && clients.size > 0) {
        const cloned = structuredClone(snap);
        for (const res of clients) {
          this.writeSseEvent(res, 'snapshot', { run: cloned });
        }
      }
      this.emitter.emit(`run:${runId}`, snap);
      this.scheduleGlobalBroadcast();
      this.scheduleLiveStateWrite(runId, immediate);
    };

    if (immediate) {
      const existing = this.flushTimers.get(runId);
      if (existing) clearTimeout(existing);
      dispatch();
      return;
    }
    if (this.flushTimers.has(runId)) return;
    const timer = setTimeout(dispatch, SSE_COALESCE_MS);
    timer.unref?.();
    this.flushTimers.set(runId, timer);
  }

  private scheduleGlobalBroadcast(): void {
    if (this.globalSseClients.size === 0) return;
    if (this.globalFlushTimer) return;
    this.globalFlushTimer = setTimeout(() => {
      this.globalFlushTimer = null;
      const payload = {
        runs: this.listRuns(60),
        activeCount: this.getActiveCount()
      };
      for (const res of this.globalSseClients) {
        this.writeSseEvent(res, 'runs', payload);
      }
    }, SSE_COALESCE_MS);
    this.globalFlushTimer.unref?.();
  }

  private resolveSlimRuntimeDesired(): boolean {
    const envRaw = (process.env.CODEX_SLIM_RUNTIME || '').trim().toLowerCase();
    if (envRaw === '0' || envRaw === 'false' || envRaw === 'no') return false;
    if (envRaw === '1' || envRaw === 'true' || envRaw === 'yes') return true;
    return this.getBridgeSettings().slimRuntime !== false;
  }

  private resolveEphemeralThreadsDesired(settings: CodexBridgeSettings): boolean {
    const envRaw = (process.env.CODEX_PERSIST_THREADS || '').trim().toLowerCase();
    if (envRaw === '1' || envRaw === 'true' || envRaw === 'yes') return false;
    if (envRaw === '0' || envRaw === 'false' || envRaw === 'no') return true;
    return settings.ephemeralThreads !== false;
  }

  public isSlimRuntimeActive(): boolean {
    return this.startedSlimRuntime;
  }

  private stopAppServerChildQuietly(): void {
    const proc = this.child;
    this.child = null;
    this.loadedThreads.clear();
    this.stdoutBuf = '';
    this.requestedSlimRuntime = null;
    this.startedSlimRuntime = false;
    if (proc && proc.exitCode === null) {
      try { proc.stdin?.end(); } catch { /* ignore */ }
      try { proc.kill('SIGTERM'); } catch { /* ignore */ }
    }
  }

  private async spawnAndInitializeAppServer(binaryPath: string, version: string, slim: boolean): Promise<void> {
    const mcpServerNames = slim ? readLocalCodexMcpServerNames(this.connectedCodexHome) : [];
    const launchArgs = buildCodexAppServerArgs({ slimRuntime: slim, mcpServerNames });
    const child = this.spawnFactory(binaryPath, launchArgs, {
      cwd: this.defaultWorkspaceResolver(),
      env: { ...process.env }
    });

    this.child = child;
    this.connectedBinaryPath = binaryPath;
    this.connectedVersion = version;
    this.stdoutBuf = '';
    this.loadedThreads.clear();

    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (chunk: string) => this.handleAppServerStdout(chunk));
    child.stderr?.setEncoding('utf8');
    child.stderr?.on('data', () => {
      // stderr 为 Codex 内部诊断信息，不干扰 MCP stdout
    });

    let exitHandled = false;
    const handleExit = (code: number | null, signal: NodeJS.Signals | null): void => {
      if (exitHandled) return;
      exitHandled = true;
      if (this.child !== child) return;
      this.child = null;
      this.startedSlimRuntime = false;
      this.loadedThreads.clear();
      const reason = `codex app-server 进程已退出（code=${code ?? 'null'}, signal=${signal ?? 'none'}）`;
      for (const [id, pending] of this.pendingRpcs) {
        clearTimeout(pending.timer);
        pending.reject(new Error(`${pending.method}: ${reason}`));
        this.pendingRpcs.delete(id);
      }
      for (const [key, pendingApproval] of this.pendingApprovals) {
        this.pendingApprovals.delete(key);
        const snap = this.runs.get(pendingApproval.runId);
        if (snap) snap.pendingApproval = null;
      }
      for (const snap of this.runs.values()) {
        if (snap.status === 'starting' || snap.status === 'running' || snap.status === 'waiting_approval') {
          snap.status = 'failed';
          snap.errorMessage = reason;
          snap.completedAtMs = Date.now();
          snap.updatedAtMs = snap.completedAtMs;
          snap.lastEventSeq += 1;
          this.persistRunNow(snap);
          this.scheduleRunBroadcast(snap.runId, true);
        }
      }
    };

    child.on('exit', handleExit);
    child.on('error', () => {
      handleExit(null, null);
    });

    try {
      const initResp = asObj(
        await this.sendRpc('initialize', {
          clientInfo: {
            name: 'agy-prism-suite',
            title: 'Agy Prism Suite',
            version: this.pluginVersion
          },
          capabilities: {
            experimentalApi: true,
            requestAttestation: false
          }
        })
      );
      if (typeof initResp.codexHome === 'string' && initResp.codexHome.trim()) {
        this.connectedCodexHome = initResp.codexHome.trim();
      }
      this.sendNotification('initialized', undefined);
      this.startedSlimRuntime = slim;
    } catch (err) {
      if (this.child === child) {
        this.child = null;
      }
      this.startedSlimRuntime = false;
      this.loadedThreads.clear();
      this.stdoutBuf = '';
      if (child.exitCode === null) {
        try { child.kill('SIGTERM'); } catch { /* ignore */ }
      }
      throw err;
    }
  }

  private async ensureAppServer(): Promise<void> {
    const desiredSlim = this.resolveSlimRuntimeDesired();
    if (this.child && !this.child.killed && this.child.exitCode === null) {
      const busy = this.getActiveCount() > 0 || this.pendingRpcs.size > 0;
      if (desiredSlim === this.requestedSlimRuntime || busy) {
        return;
      }
      this.stopAppServerChildQuietly();
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.connectPromise = (async () => {
      const status = await this.getBinaryStatus(false);
      if (!status.available || !status.binaryPath) {
        throw new Error(status.error || '本机未找到可用的 codex 可执行文件');
      }
      try {
        await this.spawnAndInitializeAppServer(status.binaryPath, status.version, desiredSlim);
      } catch (err) {
        if (!desiredSlim) throw err;
        // 精简参数不兼容时自动平滑回退标准 --stdio，绝不阻塞主流程
        await this.spawnAndInitializeAppServer(status.binaryPath, status.version, false);
      }
      this.requestedSlimRuntime = desiredSlim;
    })();

    try {
      await this.connectPromise;
    } finally {
      this.connectPromise = null;
    }
  }

  private sendRawJson(payload: Record<string, unknown>): void {
    if (!this.child || !this.child.stdin || this.child.stdin.destroyed) {
      throw new Error('codex app-server 连接未就绪');
    }
    this.child.stdin.write(`${JSON.stringify(payload)}\n`);
  }

  private sendNotification(method: string, params?: Record<string, unknown>): void {
    const payload: Record<string, unknown> = { method };
    if (params !== undefined) payload.params = params;
    this.sendRawJson(payload);
  }

  private sendRpc(method: string, params: Record<string, unknown>, timeoutMs = RPC_TIMEOUT_MS): Promise<unknown> {
    const id = this.nextRpcId++;
    return new Promise((resolvePromise, rejectPromise) => {
      const timer = setTimeout(() => {
        this.pendingRpcs.delete(id);
        rejectPromise(new Error(`Codex RPC 超时（${method}）`));
      }, timeoutMs);
      timer.unref?.();
      this.pendingRpcs.set(id, {
        method,
        resolve: resolvePromise,
        reject: rejectPromise,
        timer
      });
      try {
        this.sendRawJson({ id, method, params });
      } catch (err) {
        clearTimeout(timer);
        this.pendingRpcs.delete(id);
        rejectPromise(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  private handleAppServerStdout(chunk: string): void {
    this.stdoutBuf += chunk;
    let nl = this.stdoutBuf.indexOf('\n');
    while (nl >= 0) {
      const line = this.stdoutBuf.slice(0, nl).trim();
      this.stdoutBuf = this.stdoutBuf.slice(nl + 1);
      if (line) {
        this.dispatchAppServerLine(line);
      }
      nl = this.stdoutBuf.indexOf('\n');
    }
  }

  private dispatchAppServerLine(line: string): void {
    let msg: Record<string, unknown>;
    try {
      msg = asObj(JSON.parse(line));
    } catch {
      return;
    }

    const hasId = msg.id !== undefined && msg.id !== null;
    const method = typeof msg.method === 'string' ? msg.method : '';

    // 1. 响应客户端请求
    if (hasId && !method) {
      const idNum = typeof msg.id === 'number' ? msg.id : Number(msg.id);
      const pending = this.pendingRpcs.get(idNum);
      if (!pending) return;
      this.pendingRpcs.delete(idNum);
      clearTimeout(pending.timer);
      if (msg.error) {
        const errObj = asObj(msg.error);
        pending.reject(new Error(redactSecrets(str(errObj.message, JSON.stringify(msg.error)))));
      } else {
        pending.resolve(msg.result);
      }
      return;
    }

    // 2. 服务端发起的交互式审批 / 输入请求
    if (hasId && method) {
      this.handleServerRequest(msg.id as string | number, method, asObj(msg.params));
      return;
    }

    // 3. 服务端单向实时事件通知
    if (method) {
      this.handleServerNotification(method, asObj(msg.params));
    }
  }

  private resolveRunForEvent(params: Record<string, unknown>): CodexRunSnapshot | null {
    const turnId = str(params.turnId) || str(asObj(params.turn).id);
    if (turnId) {
      const mapped = this.runByTurn.get(turnId);
      if (mapped) {
        const snap = this.runs.get(mapped);
        if (snap) return snap;
      }
    }
    const threadId = str(params.threadId);
    if (threadId) {
      const mapped = this.activeRunByThread.get(threadId);
      if (mapped) {
        const snap = this.runs.get(mapped);
        if (snap) return snap;
      }
    }
    return null;
  }

  private findOrCreateTimelineItem(
    run: CodexRunSnapshot,
    id: string,
    kind: CodexTimelineItem['kind'],
    title: string,
    startedAtMs?: number
  ): CodexTimelineItem {
    let item = run.items.find((entry) => entry.id === id);
    if (!item) {
      const now = startedAtMs ?? Date.now();
      item = {
        id,
        kind,
        status: 'running',
        title,
        text: '',
        startedAtMs: now,
        updatedAtMs: now
      };
      run.items.push(item);
      if (run.items.length > MAX_TIMELINE_ITEMS) {
        run.items.splice(0, run.items.length - MAX_TIMELINE_ITEMS);
      }
    }
    return item;
  }

  private handleServerRequest(rpcId: string | number, method: string, params: Record<string, unknown>): void {
    const run = this.resolveRunForEvent(params);
    if (!run) {
      // 若无对应活跃任务，礼貌拒绝避免 app-server 悬挂
      try {
        this.sendRawJson({ id: rpcId, result: { decision: 'decline' } });
      } catch {
        // 忽略
      }
      return;
    }

    const now = Date.now();
    const approvalId = str(params.approvalId) || `apr_${randomUUID().slice(0, 8)}`;
    const itemId = str(params.itemId, approvalId);

    if (method === 'item/commandExecution/requestApproval') {
      const approval: CodexPendingApproval = {
        approvalId,
        kind: 'command',
        itemId,
        command: str(params.command) || null,
        cwd: str(params.cwd) || null,
        reason: str(params.reason) || null,
        startedAtMs: num(params.startedAtMs) ?? now
      };
      this.registerPendingApproval(run, rpcId, method, approval);
      return;
    }

    if (method === 'item/fileChange/requestApproval') {
      const approval: CodexPendingApproval = {
        approvalId,
        kind: 'file_change',
        itemId,
        reason: str(params.reason) || null,
        grantRoot: str(params.grantRoot) || null,
        startedAtMs: num(params.startedAtMs) ?? now
      };
      this.registerPendingApproval(run, rpcId, method, approval);
      return;
    }

    if (method === 'item/tool/requestUserInput') {
      const rawQuestions = Array.isArray(params.questions) ? params.questions : [];
      const questions = rawQuestions.map((q, idx) => {
        const qo = asObj(q);
        const opts = Array.isArray(qo.options)
          ? qo.options.map((o) => {
              const oo = asObj(o);
              return { label: str(oo.label), description: str(oo.description) || undefined };
            })
          : undefined;
        return {
          id: str(qo.id, `q_${idx}`),
          header: str(qo.header) || undefined,
          question: str(qo.question, 'Codex 请求补充信息'),
          options: opts
        };
      });
      const approval: CodexPendingApproval = {
        approvalId,
        kind: 'user_input',
        itemId,
        reason: questions[0]?.question || 'Codex 请求确认或补充输入',
        questions,
        startedAtMs: now
      };
      this.registerPendingApproval(run, rpcId, method, approval);
      return;
    }

    // 未知服务端请求返回标准错误避免阻塞
    try {
      this.sendRawJson({ id: rpcId, error: { code: -32601, message: `Unsupported client callback: ${method}` } });
    } catch {
      // 忽略
    }
  }

  private registerPendingApproval(
    run: CodexRunSnapshot,
    rpcId: string | number,
    method: string,
    approval: CodexPendingApproval
  ): void {
    this.pendingApprovals.set(approval.approvalId, {
      approval,
      rpcId,
      runId: run.runId,
      method
    });
    run.pendingApproval = approval;
    run.status = 'waiting_approval';
    run.updatedAtMs = Date.now();
    run.lastEventSeq += 1;

    // 活跃审批仅通过 run.pendingApproval 展示，不向 items 堆入永久「等待审批」噪音行
    this.schedulePersistRun(run.runId);
    this.scheduleRunBroadcast(run.runId, true);
  }

  private handleServerNotification(method: string, params: Record<string, unknown>): void {
    const run = this.resolveRunForEvent(params);
    if (!run) return;
    const now = Date.now();

    switch (method) {
      case 'turn/started': {
        const turn = asObj(params.turn);
        const turnId = str(turn.id);
        if (turnId) {
          run.turnId = turnId;
          this.runByTurn.set(turnId, run.runId);
        }
        if (run.status === 'starting') run.status = 'running';
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.scheduleRunBroadcast(run.runId, true);
        return;
      }

      case 'turn/plan/updated': {
        run.planExplanation = typeof params.explanation === 'string' ? params.explanation : null;
        if (Array.isArray(params.plan)) {
          run.planSteps = params.plan.map((s) => {
            const so = asObj(s);
            return { step: str(so.step), status: str(so.status, 'pending') };
          });
        }
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.schedulePersistRun(run.runId);
        this.scheduleRunBroadcast(run.runId);
        return;
      }

      case 'turn/diff/updated': {
        const diff = str(params.diff);
        run.unifiedDiff = diff.length > MAX_UNIFIED_DIFF_CHARS
          ? `${diff.slice(0, MAX_UNIFIED_DIFF_CHARS)}\n… [总 Diff 过长已截断]`
          : diff;
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.schedulePersistRun(run.runId);
        this.scheduleRunBroadcast(run.runId);
        return;
      }

      case 'thread/tokenUsage/updated': {
        const usageObj = asObj(params.tokenUsage);
        const total = asObj(usageObj.total);
        const totalTokens = num(total.totalTokens);
        if (totalTokens !== null) {
          run.tokenUsage = {
            totalTokens,
            inputTokens: num(total.inputTokens) ?? 0,
            cachedInputTokens: num(total.cachedInputTokens) ?? 0,
            outputTokens: num(total.outputTokens) ?? 0,
            reasoningOutputTokens: num(total.reasoningOutputTokens) ?? 0,
            modelContextWindow: num(usageObj.modelContextWindow)
          };
          run.updatedAtMs = now;
          run.lastEventSeq += 1;
          this.scheduleRunBroadcast(run.runId);
        }
        return;
      }

      case 'item/started': {
        this.applyThreadItem(run, asObj(params.item), 'started', num(params.startedAtMs) ?? now);
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.scheduleRunBroadcast(run.runId);
        return;
      }

      case 'item/completed': {
        this.applyThreadItem(run, asObj(params.item), 'completed', num(params.completedAtMs) ?? now);
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.schedulePersistRun(run.runId);
        this.scheduleRunBroadcast(run.runId);
        return;
      }

      case 'item/reasoning/summaryTextDelta':
      case 'item/reasoning/textDelta': {
        const itemId = str(params.itemId, `reasoning_${run.items.length}`);
        const delta = str(params.delta);
        if (!delta) return;
        const item = this.findOrCreateTimelineItem(run, itemId, 'reasoning', '思考过程', now);
        const next = appendBounded(item.text, delta, MAX_COMMAND_OUTPUT_CHARS);
        item.text = next.text;
        item.updatedAtMs = now;
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.scheduleRunBroadcast(run.runId);
        return;
      }

      case 'item/plan/delta': {
        const itemId = str(params.itemId, `plan_${run.items.length}`);
        const delta = str(params.delta);
        if (!delta) return;
        const item = this.findOrCreateTimelineItem(run, itemId, 'plan', '执行计划', now);
        const next = appendBounded(item.text, delta, MAX_COMMAND_OUTPUT_CHARS);
        item.text = next.text;
        item.updatedAtMs = now;
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.scheduleRunBroadcast(run.runId);
        return;
      }

      case 'item/agentMessage/delta': {
        const itemId = str(params.itemId, `msg_${run.items.length}`);
        const delta = str(params.delta);
        if (!delta) return;
        const item = this.findOrCreateTimelineItem(run, itemId, 'message', 'Codex 回复', now);
        item.text += delta;
        item.updatedAtMs = now;
        run.finalMessage = item.text;
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.scheduleRunBroadcast(run.runId);
        return;
      }

      case 'item/commandExecution/outputDelta': {
        const itemId = str(params.itemId);
        const delta = str(params.delta);
        if (!itemId || !delta) return;
        const item = this.findOrCreateTimelineItem(run, itemId, 'command', '执行命令', now);
        const next = appendBounded(item.output || '', delta, MAX_COMMAND_OUTPUT_CHARS);
        item.output = next.text;
        item.outputTruncated = item.outputTruncated || next.truncated;
        item.updatedAtMs = now;
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.scheduleRunBroadcast(run.runId);
        return;
      }

      case 'item/fileChange/patchUpdated': {
        const itemId = str(params.itemId, `file_${run.items.length}`);
        const files = normalizeFileChanges(params.changes);
        const item = this.findOrCreateTimelineItem(run, itemId, 'file_change', '修改文件', now);
        item.files = files;
        item.title = files.length > 0 ? `修改 ${files.length} 个文件` : '修改文件';
        item.updatedAtMs = now;
        this.mergeChangedFiles(run, files);
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.schedulePersistRun(run.runId);
        this.scheduleRunBroadcast(run.runId);
        return;
      }

      case 'item/fileChange/outputDelta': {
        const itemId = str(params.itemId);
        const delta = str(params.delta);
        if (!itemId || !delta) return;
        const item = this.findOrCreateTimelineItem(run, itemId, 'file_change', '修改文件', now);
        const next = appendBounded(item.output || '', delta, MAX_COMMAND_OUTPUT_CHARS);
        item.output = next.text;
        item.updatedAtMs = now;
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.scheduleRunBroadcast(run.runId);
        return;
      }

      case 'turn/completed': {
        const turn = asObj(params.turn);
        const turnStatus = str(turn.status, 'completed');
        const turnErr = asObj(turn.error);
        if (turnStatus === 'interrupted') {
          run.status = 'interrupted';
        } else if (turnStatus === 'failed') {
          run.status = 'failed';
          run.errorMessage = redactSecrets(str(turnErr.message, 'Codex 回合执行失败'));
        } else {
          run.status = 'completed';
        }
        // 清理残留的未完成状态项
        for (const item of run.items) {
          if (item.status === 'running') {
            item.status = run.status === 'failed' ? 'failed' : 'completed';
            item.completedAtMs = now;
          }
        }
        // 尝试从最后一条 agentMessage 补齐 finalMessage
        if (!run.finalMessage) {
          const lastMsg = [...run.items].reverse().find((it) => it.kind === 'message' && it.text.trim());
          if (lastMsg) run.finalMessage = lastMsg.text;
        }
        run.pendingApproval = null;
        run.completedAtMs = now;
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        if (this.activeRunByThread.get(run.threadId) === run.runId) {
          this.activeRunByThread.delete(run.threadId);
        }
        this.persistRunNow(run);
        this.scheduleRunBroadcast(run.runId, true);
        return;
      }

      case 'error':
      case 'warning': {
        const msg = redactSecrets(str(asObj(params.error).message) || str(params.message) || str(params.warning));
        if (!msg) return;
        const item = this.findOrCreateTimelineItem(run, `${method}:${now}:${run.lastEventSeq}`, 'error', method === 'error' ? '执行异常' : '警告提示', now);
        item.text = msg;
        item.status = method === 'error' ? 'failed' : 'completed';
        item.completedAtMs = now;
        if (method === 'error' && params.willRetry === false) {
          run.errorMessage = msg;
        }
        run.updatedAtMs = now;
        run.lastEventSeq += 1;
        this.scheduleRunBroadcast(run.runId, method === 'error');
        return;
      }

      default:
        return;
    }
  }

  private mergeChangedFiles(run: CodexRunSnapshot, files: CodexFileChangeEntry[]): void {
    for (const f of files) {
      if (f.path && !run.changedFiles.includes(f.path)) {
        run.changedFiles.push(f.path);
      }
    }
  }

  private applyThreadItem(
    run: CodexRunSnapshot,
    rawItem: Record<string, unknown>,
    phase: 'started' | 'completed',
    ts: number
  ): void {
    const type = str(rawItem.type);
    const id = str(rawItem.id, `${type}_${run.items.length}`);
    if (!type || type === 'userMessage' || type === 'hookPrompt') return;

    if (type === 'reasoning') {
      const item = this.findOrCreateTimelineItem(run, id, 'reasoning', '思考过程', ts);
      const summaryArr = Array.isArray(rawItem.summary) ? rawItem.summary.map((x) => str(x)).filter(Boolean) : [];
      const contentArr = Array.isArray(rawItem.content) ? rawItem.content.map((x) => str(x)).filter(Boolean) : [];
      const combined = (summaryArr.length > 0 ? summaryArr : contentArr).join('\n').trim();
      if (combined && combined.length >= item.text.length) {
        item.text = combined;
      }
      item.status = phase === 'completed' ? 'completed' : 'running';
      if (phase === 'completed') item.completedAtMs = ts;
      item.updatedAtMs = ts;
      return;
    }

    if (type === 'plan') {
      const item = this.findOrCreateTimelineItem(run, id, 'plan', '执行计划', ts);
      const text = str(rawItem.text);
      if (text && text.length >= item.text.length) item.text = text;
      item.status = phase === 'completed' ? 'completed' : 'running';
      if (phase === 'completed') item.completedAtMs = ts;
      item.updatedAtMs = ts;
      return;
    }

    if (type === 'agentMessage') {
      const item = this.findOrCreateTimelineItem(run, id, 'message', 'Codex 回复', ts);
      const rawPhase = str(rawItem.phase);
      if (rawPhase) item.phase = rawPhase;
      const text = str(rawItem.text);
      if (text && text.length >= item.text.length) {
        item.text = text;
        run.finalMessage = text;
      }
      item.status = phase === 'completed' ? 'completed' : 'running';
      if (phase === 'completed') item.completedAtMs = ts;
      item.updatedAtMs = ts;
      return;
    }

    if (type === 'commandExecution') {
      const command = str(rawItem.command, '执行命令');
      const shortCmd = command.length > 96 ? `${command.slice(0, 95)}…` : command;
      const existed = run.items.some((entry) => entry.id === id);
      const item = this.findOrCreateTimelineItem(run, id, 'command', shortCmd, ts);
      item.command = command;
      item.title = shortCmd;
      item.cwd = str(rawItem.cwd) || run.cwd;
      const actions = normalizeCommandActions(rawItem.commandActions);
      if (actions.length > 0) item.commandActions = actions;
      const agg = str(rawItem.aggregatedOutput);
      if (agg && agg.length >= (item.output || '').length) {
        const bounded = appendBounded('', agg, MAX_COMMAND_OUTPUT_CHARS);
        item.output = bounded.text;
        item.outputTruncated = bounded.truncated;
      }
      const exitCode = num(rawItem.exitCode);
      if (exitCode !== null) item.exitCode = exitCode;
      const dur = num(rawItem.durationMs);
      if (dur !== null) item.durationMs = dur;
      const rawStatus = str(rawItem.status);
      if (phase === 'completed' || rawStatus === 'completed' || rawStatus === 'failed' || rawStatus === 'declined') {
        item.status = rawStatus === 'declined' ? 'declined' : rawStatus === 'failed' || (exitCode !== null && exitCode !== 0) ? 'failed' : 'completed';
        item.completedAtMs = ts;
      } else {
        item.status = 'running';
      }
      if (!existed) run.commandCount += 1;
      item.updatedAtMs = ts;
      return;
    }

    if (type === 'fileChange') {
      const files = normalizeFileChanges(rawItem.changes);
      const title = files.length > 0 ? `修改 ${files.length} 个文件` : '修改文件';
      const item = this.findOrCreateTimelineItem(run, id, 'file_change', title, ts);
      if (files.length > 0) {
        item.files = files;
        item.title = title;
        this.mergeChangedFiles(run, files);
      }
      const rawStatus = str(rawItem.status);
      if (phase === 'completed' || rawStatus === 'completed' || rawStatus === 'failed' || rawStatus === 'declined') {
        item.status = rawStatus === 'declined' ? 'declined' : rawStatus === 'failed' ? 'failed' : 'completed';
        item.completedAtMs = ts;
      }
      item.updatedAtMs = ts;
      return;
    }

    if (type === 'mcpToolCall' || type === 'dynamicToolCall' || type === 'webSearch' || type === 'collabAgentToolCall') {
      const toolLabel =
        type === 'mcpToolCall'
          ? `MCP 工具：${str(rawItem.server)}.${str(rawItem.tool)}`
          : type === 'webSearch'
            ? `联网搜索：${str(rawItem.query, '查询')}`
            : type === 'collabAgentToolCall'
              ? `子代理协作：${str(rawItem.tool, 'delegate')}`
              : `工具调用：${str(rawItem.tool, type)}`;
      const item = this.findOrCreateTimelineItem(run, id, 'tool', toolLabel, ts);
      item.title = toolLabel;
      item.toolKind =
        type === 'mcpToolCall'
          ? 'mcp'
          : type === 'webSearch'
            ? 'web_search'
            : type === 'collabAgentToolCall'
              ? 'collab'
              : 'dynamic';
      if (type === 'webSearch') {
        item.webSearchActionType = normalizeWebSearchActionType(rawItem.action);
        const q = str(rawItem.query);
        if (q) item.text = q;
      } else if (type === 'collabAgentToolCall') {
        item.collab = normalizeCollabSummary(rawItem);
        if (item.collab.prompt) item.text = item.collab.prompt;
      }
      const dur = num(rawItem.durationMs);
      if (dur !== null) item.durationMs = dur;
      const rawStatus = str(rawItem.status);
      if (phase === 'completed' || rawStatus === 'completed' || rawStatus === 'failed') {
        item.status = rawStatus === 'failed' ? 'failed' : 'completed';
        item.completedAtMs = ts;
      }
      item.updatedAtMs = ts;
    }
  }

  public async startRun(params: StartCodexRunParams): Promise<CodexRunSnapshot> {
    const settings = this.getBridgeSettings();
    if (!settings.enabled) {
      throw new Error('Codex 协同模块已在 Agy Prism Suite 设置中关闭，请先开启后再调用。');
    }
    const prompt = (params.prompt || '').trim();
    if (!prompt) {
      throw new Error('prompt 不能为空');
    }

    await this.ensureLiveServer();
    await this.ensureAppServer();

    const cwd = (params.cwd || '').trim()
      ? resolve(expandHomePrefix(params.cwd!.trim(), homedir()))
      : this.defaultWorkspaceResolver();

    // 默认沿用 ~/.codex/config.toml：仅在显式传参或设置非 inherit/非空时覆盖
    const effModel = (params.model ?? settings.defaultModel ?? '').trim();
    const rawEffort = params.effort && params.effort !== 'inherit' ? params.effort : settings.defaultEffort;
    const effEffort = rawEffort && rawEffort !== 'inherit' ? rawEffort : '';
    const rawSandbox = params.sandbox && params.sandbox !== 'inherit' ? params.sandbox : settings.defaultSandbox;
    const effSandbox = rawSandbox && rawSandbox !== 'inherit' ? rawSandbox : '';
    const rawApproval = params.approvalPolicy && params.approvalPolicy !== 'inherit'
      ? params.approvalPolicy
      : settings.defaultApprovalPolicy;
    const effApproval = rawApproval && rawApproval !== 'inherit' ? rawApproval : '';

    const useEphemeral = this.resolveEphemeralThreadsDesired(settings);
    let threadId = (params.threadId || '').trim();
    const isReusedThread = Boolean(threadId);
    let resolvedModel = effModel || 'config.toml';
    let resolvedEffort = effEffort || 'config.toml';
    let resolvedSandbox = effSandbox || 'config.toml';
    let resolvedApproval = effApproval || 'config.toml';

    if (threadId) {
      if (!this.loadedThreads.has(threadId)) {
        const resumeReq: Record<string, unknown> = { threadId, cwd, excludeTurns: true };
        if (effModel) resumeReq.model = effModel;
        if (effSandbox) resumeReq.sandbox = effSandbox;
        if (effApproval) resumeReq.approvalPolicy = effApproval;
        const resumeResp = asObj(await this.sendRpc('thread/resume', resumeReq));
        this.loadedThreads.add(threadId);
        if (str(resumeResp.model)) resolvedModel = str(resumeResp.model);
        if (str(resumeResp.reasoningEffort)) resolvedEffort = str(resumeResp.reasoningEffort);
        if (resumeResp.sandbox) resolvedSandbox = formatSandboxLabel(resumeResp.sandbox);
        if (resumeResp.approvalPolicy) resolvedApproval = formatApprovalLabel(resumeResp.approvalPolicy);
      }
    } else {
      const startReq: Record<string, unknown> = { cwd, ephemeral: useEphemeral };
      if (effModel) startReq.model = effModel;
      if (effSandbox) startReq.sandbox = effSandbox;
      if (effApproval) startReq.approvalPolicy = effApproval;
      const startResp = asObj(await this.sendRpc('thread/start', startReq));
      const thread = asObj(startResp.thread);
      threadId = str(thread.id);
      if (!threadId) {
        throw new Error('Codex thread/start 未返回有效 thread.id');
      }
      this.loadedThreads.add(threadId);
      if (str(startResp.model)) resolvedModel = str(startResp.model);
      if (str(startResp.reasoningEffort)) resolvedEffort = str(startResp.reasoningEffort);
      if (startResp.sandbox) resolvedSandbox = formatSandboxLabel(startResp.sandbox);
      if (startResp.approvalPolicy) resolvedApproval = formatApprovalLabel(startResp.approvalPolicy);
    }

    const turnSandboxPolicy = buildCodexTurnSandboxPolicy(effSandbox);
    if (effSandbox && turnSandboxPolicy) {
      resolvedSandbox = effSandbox;
    }

    const runId = `cdx_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const now = Date.now();
    const snapshot: CodexRunSnapshot = {
      runId,
      threadId,
      turnId: null,
      parentRunId: params.parentRunId ?? null,
      conversationId: (params.conversationId || '').trim() || null,
      title: deriveTitle(prompt, params.title),
      prompt,
      cwd,
      status: 'starting',
      model: resolvedModel,
      effort: resolvedEffort,
      sandbox: resolvedSandbox,
      approvalPolicy: resolvedApproval,
      startedAtMs: now,
      updatedAtMs: now,
      completedAtMs: null,
      lastEventSeq: 1,
      commandCount: 0,
      changedFilesCount: 0,
      changedFiles: [],
      hasPendingApproval: false,
      tokenUsage: null,
      finalPreview: '',
      errorMessage: null,
      planExplanation: null,
      planSteps: [],
      items: [],
      unifiedDiff: '',
      finalMessage: '',
      pendingApproval: null
    };

    this.runs.set(runId, snapshot);
    this.runOrder = [runId, ...this.runOrder.filter((id) => id !== runId)];
    this.activeRunByThread.set(threadId, runId);

    const turnReq: Record<string, unknown> = {
      threadId,
      cwd,
      input: [{ type: 'text', text: prompt, text_elements: [] }]
    };
    if (effModel) turnReq.model = effModel;
    if (effEffort) turnReq.effort = effEffort;
    if (effApproval) turnReq.approvalPolicy = effApproval;
    // 复用线程或显式指定 sandbox 时，在 turn/start 中显式覆写 sandboxPolicy，防止沿用旧线程权限
    if (turnSandboxPolicy && (isReusedThread || Boolean(params.sandbox && params.sandbox !== 'inherit'))) {
      turnReq.sandboxPolicy = turnSandboxPolicy;
    }

    try {
      const turnResp = asObj(await this.sendRpc('turn/start', turnReq));
      const turn = asObj(turnResp.turn);
      const turnId = str(turn.id);
      if (turnId) {
        snapshot.turnId = turnId;
        this.runByTurn.set(turnId, runId);
      }
      if (snapshot.status === 'starting') snapshot.status = 'running';
      snapshot.updatedAtMs = Date.now();
      snapshot.lastEventSeq += 1;
      this.persistRunNow(snapshot);
      this.pruneOldRuns(settings.maxHistoryRuns);
      this.scheduleRunBroadcast(runId, true);
      return structuredClone(snapshot);
    } catch (err) {
      snapshot.status = 'failed';
      snapshot.errorMessage = redactSecrets(err instanceof Error ? err.message : String(err));
      snapshot.completedAtMs = Date.now();
      snapshot.updatedAtMs = snapshot.completedAtMs;
      if (this.activeRunByThread.get(threadId) === runId) {
        this.activeRunByThread.delete(threadId);
      }
      this.persistRunNow(snapshot);
      this.scheduleRunBroadcast(runId, true);
      throw err;
    }
  }

  public async waitRun(runId: string, opts?: WaitCodexRunOptions): Promise<WaitCodexRunResult> {
    const initial = this.runs.get(runId);
    if (!initial) {
      return {
        ok: false,
        wakeReason: 'not_found',
        run: null,
        finalMessage: '',
        changedFiles: [],
        pendingApproval: null,
        errorMessage: `未找到 runId=${runId}`
      };
    }

    const buildResult = (
      snap: CodexRunSnapshot,
      wakeReason: WaitCodexRunResult['wakeReason']
    ): WaitCodexRunResult => ({
      ok: wakeReason === 'completed' || wakeReason === 'waiting_approval' || wakeReason === 'interrupted',
      wakeReason,
      run: toSummary(snap),
      finalMessage: snap.finalMessage,
      changedFiles: [...snap.changedFiles],
      pendingApproval: snap.pendingApproval ? structuredClone(snap.pendingApproval) : null,
      errorMessage: snap.errorMessage ?? null
    });

    if (
      initial.status === 'completed' ||
      initial.status === 'failed' ||
      initial.status === 'interrupted' ||
      initial.status === 'waiting_approval'
    ) {
      return buildResult(initial, initial.status);
    }

    const settings = this.getBridgeSettings();
    // 宿主单次 MCP 工具调用约 180s 触发 deadline，单段上限收敛在 150s（默认 120s），超长任务返回 timeout 后由主代理无感分段续等
    const timeoutMs = Math.max(5, Math.min(150, opts?.timeoutSec ?? settings.waitTimeoutSec)) * 1000;
    const idleMs = Math.max(5, Math.min(900, opts?.idleTimeoutSec ?? settings.idleTimeoutSec)) * 1000;

    return new Promise<WaitCodexRunResult>((resolvePromise) => {
      let settled = false;
      let idleTimer: ReturnType<typeof setTimeout> | null = null;
      let hardTimer: ReturnType<typeof setTimeout> | null = null;

      const finish = (snap: CodexRunSnapshot, reason: WaitCodexRunResult['wakeReason']): void => {
        if (settled) return;
        settled = true;
        this.emitter.off(`run:${runId}`, onUpdate);
        if (idleTimer) clearTimeout(idleTimer);
        if (hardTimer) clearTimeout(hardTimer);
        resolvePromise(buildResult(snap, reason));
      };

      const resetIdle = (): void => {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
          const cur = this.runs.get(runId) || initial;
          finish(cur, 'idle_timeout');
        }, idleMs);
        idleTimer.unref?.();
      };

      const onUpdate = (snap: CodexRunSnapshot): void => {
        resetIdle();
        if (
          snap.status === 'completed' ||
          snap.status === 'failed' ||
          snap.status === 'interrupted' ||
          snap.status === 'waiting_approval'
        ) {
          finish(snap, snap.status);
        }
      };

      hardTimer = setTimeout(() => {
        const cur = this.runs.get(runId) || initial;
        finish(cur, 'timeout');
      }, timeoutMs);
      hardTimer.unref?.();

      resetIdle();
      this.emitter.on(`run:${runId}`, onUpdate);
    });
  }

  public async steerOrFollowUp(
    runId: string,
    message: string
  ): Promise<{ ok: boolean; mode?: 'steer' | 'follow_up'; run?: CodexRunSnapshot; error?: string }> {
    const text = (message || '').trim();
    if (!text) return { ok: false, error: '追加指令不能为空' };
    const snap = this.runs.get(runId);
    if (!snap) return { ok: false, error: `未找到 runId=${runId}` };

    // 活跃回合 -> 原生 turn/steer 中途插队纠偏
    if ((snap.status === 'running' || snap.status === 'starting') && snap.turnId) {
      try {
        await this.ensureAppServer();
        await this.sendRpc('turn/steer', {
          threadId: snap.threadId,
          expectedTurnId: snap.turnId,
          input: [{ type: 'text', text, text_elements: [] }]
        });
        const now = Date.now();
        const item = this.findOrCreateTimelineItem(snap, `steer:${now}:${snap.lastEventSeq}`, 'steer', '中途纠偏指令', now);
        item.text = text;
        item.status = 'completed';
        item.completedAtMs = now;
        snap.updatedAtMs = now;
        snap.lastEventSeq += 1;
        this.schedulePersistRun(runId);
        this.scheduleRunBroadcast(runId, true);
        return { ok: true, mode: 'steer', run: structuredClone(snap) };
      } catch (err) {
        return { ok: false, error: redactSecrets(err instanceof Error ? err.message : String(err)) };
      }
    }

    // 已结束回合 -> 复用同一 threadId 发起追问新回合
    try {
      const nextRun = await this.startRun({
        prompt: text,
        cwd: snap.cwd,
        threadId: snap.threadId,
        parentRunId: snap.runId,
        conversationId: snap.conversationId ?? undefined,
        title: `追问 · ${snap.title}`
      });
      return { ok: true, mode: 'follow_up', run: nextRun };
    } catch (err) {
      return { ok: false, error: redactSecrets(err instanceof Error ? err.message : String(err)) };
    }
  }

  public async interruptRun(runId: string): Promise<{ ok: boolean; run?: CodexRunSnapshot; error?: string }> {
    const snap = this.runs.get(runId);
    if (!snap) return { ok: false, error: `未找到 runId=${runId}` };
    if (snap.status !== 'running' && snap.status !== 'starting' && snap.status !== 'waiting_approval') {
      return { ok: true, run: structuredClone(snap) };
    }

    // 若正在等审批，先取消审批再中断回合
    if (snap.pendingApproval) {
      await this.approveRun(runId, 'cancel', snap.pendingApproval.approvalId);
    }

    try {
      if (snap.turnId && this.child && this.child.exitCode === null) {
        await this.sendRpc('turn/interrupt', { threadId: snap.threadId, turnId: snap.turnId }, 8000);
      }
    } catch {
      // 忽略中断竞态错误，直接兜底更新本地状态
    }

    const now = Date.now();
    if (snap.status === 'running' || snap.status === 'starting' || snap.status === 'waiting_approval') {
      snap.status = 'interrupted';
      snap.completedAtMs = now;
      snap.updatedAtMs = now;
      snap.lastEventSeq += 1;
      for (const item of snap.items) {
        if (item.status === 'running') {
          item.status = 'completed';
          item.completedAtMs = now;
        }
      }
      if (this.activeRunByThread.get(snap.threadId) === runId) {
        this.activeRunByThread.delete(snap.threadId);
      }
      this.persistRunNow(snap);
      this.scheduleRunBroadcast(runId, true);
    }
    return { ok: true, run: structuredClone(snap) };
  }

  public async approveRun(
    runId: string,
    decision: CodexApprovalDecision,
    approvalId?: string,
    answers?: Record<string, unknown>
  ): Promise<{ ok: boolean; run?: CodexRunSnapshot; error?: string }> {
    const snap = this.runs.get(runId);
    if (!snap) return { ok: false, error: `未找到 runId=${runId}` };

    const targetId = approvalId || snap.pendingApproval?.approvalId;
    if (!targetId) {
      return { ok: false, error: '当前任务没有待处理审批' };
    }
    const pending = this.pendingApprovals.get(targetId);
    if (!pending || pending.runId !== runId) {
      snap.pendingApproval = null;
      return { ok: false, error: '审批请求已过期或已处理' };
    }
    this.pendingApprovals.delete(targetId);

    try {
      if (pending.approval.kind === 'user_input') {
        const formattedAnswers: Record<string, { answers: string[] }> = {};
        const src = answers || {};
        for (const [k, v] of Object.entries(src)) {
          if (Array.isArray(v)) {
            formattedAnswers[k] = { answers: v.map((x) => String(x)) };
          } else if (typeof v === 'string' && v.trim()) {
            formattedAnswers[k] = { answers: [v.trim()] };
          }
        }
        this.sendRawJson({ id: pending.rpcId, result: { answers: formattedAnswers } });
      } else {
        this.sendRawJson({ id: pending.rpcId, result: { decision } });
      }
    } catch (err) {
      return { ok: false, error: redactSecrets(err instanceof Error ? err.message : String(err)) };
    }

    const now = Date.now();
    snap.pendingApproval = null;
    if (snap.status === 'waiting_approval') {
      snap.status = decision === 'cancel' ? 'interrupted' : 'running';
    }
    if (decision === 'decline' || decision === 'cancel') {
      const detail = pending.approval.command || pending.approval.grantRoot || pending.approval.reason || '';
      const item = this.findOrCreateTimelineItem(
        snap,
        `approval:${targetId}`,
        'approval',
        `${decision === 'decline' ? '已拒绝' : '已取消'}：${detail || '待确认操作'}`,
        now
      );
      item.text = detail;
      item.status = 'declined';
      item.completedAtMs = now;
      item.updatedAtMs = now;
    } else {
      // 放行后不保留「等待审批」残留项，避免长任务刷屏
      snap.items = snap.items.filter((it) => it.id !== `approval:${targetId}`);
    }
    snap.updatedAtMs = now;
    snap.lastEventSeq += 1;
    this.schedulePersistRun(runId);
    this.scheduleRunBroadcast(runId, true);
    return { ok: true, run: structuredClone(snap) };
  }

  private runFilePath(runId: string): string {
    if (!RUN_ID_RE.test(runId)) {
      throw new Error(`Invalid runId: ${runId}`);
    }
    return join(this.runsDir, `${runId}.json`);
  }

  private schedulePersistRun(runId: string): void {
    if (this.persistTimers.has(runId)) return;
    const timer = setTimeout(() => {
      this.persistTimers.delete(runId);
      const snap = this.runs.get(runId);
      if (snap) this.persistRunNow(snap);
    }, 800);
    timer.unref?.();
    this.persistTimers.set(runId, timer);
  }

  private persistRunNow(snap: CodexRunSnapshot): void {
    const existing = this.persistTimers.get(snap.runId);
    if (existing) {
      clearTimeout(existing);
      this.persistTimers.delete(snap.runId);
    }
    try {
      mkdirSync(this.runsDir, { recursive: true });
      const target = this.runFilePath(snap.runId);
      const tmp = `${target}.${process.pid}.${randomUUID().slice(0, 6)}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(snap)}\n`, { encoding: 'utf8', mode: 0o600 });
      renameSync(tmp, target);
    } catch {
      // 持久化失败不影响实时主流程
    }
  }

  private loadPersistedRuns(): void {
    try {
      if (!existsSync(this.runsDir)) return;
      const files = readdirSync(this.runsDir).filter((name) => name.endsWith('.json') && !name.includes('.tmp'));
      const loaded: CodexRunSnapshot[] = [];
      for (const file of files) {
        try {
          const parsed = JSON.parse(readFileSync(join(this.runsDir, file), 'utf8')) as CodexRunSnapshot;
          if (!parsed || typeof parsed.runId !== 'string' || !RUN_ID_RE.test(parsed.runId)) continue;
          // 上次进程退出时遗留的活跃状态自动降级为 interrupted，避免僵尸运行态
          if (parsed.status === 'starting' || parsed.status === 'running' || parsed.status === 'waiting_approval') {
            parsed.status = 'interrupted';
            parsed.pendingApproval = null;
            parsed.hasPendingApproval = false;
            parsed.completedAtMs = parsed.completedAtMs ?? parsed.updatedAtMs ?? Date.now();
          }
          loaded.push(parsed);
        } catch {
          // 跳过损坏文件
        }
      }
      loaded.sort((a, b) => (b.startedAtMs || 0) - (a.startedAtMs || 0));
      const maxKeep = this.getBridgeSettings().maxHistoryRuns;
      for (const snap of loaded.slice(0, maxKeep)) {
        this.runs.set(snap.runId, snap);
        this.runOrder.push(snap.runId);
      }
    } catch {
      // 忽略目录不可读
    }
  }

  private pruneOldRuns(maxKeep: number): void {
    const limit = Math.max(10, Math.min(200, Math.trunc(maxKeep)));
    while (this.runOrder.length > limit) {
      const oldestId = this.runOrder.pop();
      if (!oldestId) break;
      const snap = this.runs.get(oldestId);
      if (snap && (snap.status === 'starting' || snap.status === 'running' || snap.status === 'waiting_approval')) {
        this.runOrder.unshift(oldestId);
        break;
      }
      this.runs.delete(oldestId);
      try {
        const f = this.runFilePath(oldestId);
        if (existsSync(f)) unlinkSync(f);
      } catch {
        // 忽略
      }
    }
  }

  public formatCompactWaitText(res: WaitCodexRunResult): string {
    if (!res.run) {
      return `Codex 任务状态未知：${res.errorMessage || res.wakeReason}`;
    }
    const r = res.run;
    const durSec = ((r.completedAtMs ?? Date.now()) - r.startedAtMs) / 1000;
    const lines: string[] = [
      `[Codex ${res.wakeReason}] runId=${r.runId} | threadId=${r.threadId} | ${r.model}${r.effort && r.effort !== 'config.toml' ? ` · ${r.effort}` : ''} | ${durSec.toFixed(1)}s | 命令 ${r.commandCount} 次 | 修改文件 ${r.changedFilesCount} 个`
    ];
    if (r.tokenUsage) {
      lines.push(
        `Token: total=${r.tokenUsage.totalTokens}, in=${r.tokenUsage.inputTokens} (cached=${r.tokenUsage.cachedInputTokens}), out=${r.tokenUsage.outputTokens}`
      );
    }
    if (res.changedFiles.length > 0) {
      const shown = res.changedFiles.slice(0, 20).map((p) => basename(p) === p ? p : p);
      lines.push(`修改文件：${shown.join(', ')}${res.changedFiles.length > 20 ? ` 等共 ${res.changedFiles.length} 个` : ''}`);
    }
    if (res.wakeReason === 'waiting_approval' && res.pendingApproval) {
      lines.push(
        `等待审批（approvalId=${res.pendingApproval.approvalId}，类型=${res.pendingApproval.kind}）：${res.pendingApproval.command || res.pendingApproval.reason || res.pendingApproval.grantRoot || ''}`
      );
      lines.push('用户可在对话内步骤流直接点击「允许 / 拒绝」，或调用 codex_steer 传入 approvalDecision 响应。');
    } else if (res.wakeReason === 'timeout') {
      lines.push(
        `单段等待到期，Codex 仍在持续执行中（非异常）。请立即再次调用 codex_wait({ runId: "${r.runId}" }) 接续等待。`
      );
    } else if (res.wakeReason === 'idle_timeout') {
      lines.push(
        `Codex 静默时间达到看门狗阈值，可再次调用 codex_wait({ runId: "${r.runId}" }) 继续等待，或用 codex_stop 中止。`
      );
    }
    if (res.errorMessage) {
      lines.push(`异常信息：${res.errorMessage}`);
    }
    if (res.finalMessage.trim()) {
      const trimmed = res.finalMessage.trim();
      const body = trimmed.length > 8000 ? `${trimmed.slice(0, 8000)}\n… [正文较长，完整内容已在任务页实时卡片中展示]` : trimmed;
      lines.push('', body);
    }
    return lines.join('\n');
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const timer of this.flushTimers.values()) clearTimeout(timer);
    this.flushTimers.clear();
    if (this.globalFlushTimer) {
      clearTimeout(this.globalFlushTimer);
      this.globalFlushTimer = null;
    }
    if (this.liveFileTimer) {
      clearTimeout(this.liveFileTimer);
      this.liveFileTimer = null;
    }
    if (this.actionsPollTimer) {
      clearInterval(this.actionsPollTimer);
      this.actionsPollTimer = null;
    }
    if (this.actionsWatcher) {
      try { this.actionsWatcher.close(); } catch { /* ignore */ }
      this.actionsWatcher = null;
    }
    for (const timer of this.persistTimers.values()) clearTimeout(timer);
    this.persistTimers.clear();
    for (const res of this.globalSseClients) {
      try { res.end(); } catch { /* ignore */ }
    }
    this.globalSseClients.clear();
    for (const clients of this.runSseClients.values()) {
      for (const res of clients) {
        try { res.end(); } catch { /* ignore */ }
      }
    }
    this.runSseClients.clear();
    if (this.httpServer) {
      try { this.httpServer.close(); } catch { /* ignore */ }
      this.httpServer = null;
    }
    if (this.child && this.child.exitCode === null) {
      try { this.child.kill('SIGTERM'); } catch { /* ignore */ }
      this.child = null;
    }
  }
}
