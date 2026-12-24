// 上游 INK-Q/agy-fast 托管状态查询、版本检测、安全冒烟同步、规则合成与离线基准分析引擎
// 设计目标：零修改托管 vendor/agy-fast/，支持后续上游发布新版本后一键无冲突同步更新

import { createHash, randomBytes } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { parseJsoncSafe } from '../shared/jsonc.mjs';
import { DEFAULT_AGY_FAST_REPO } from '../shared/settings.js';
import type {
  AgyFastBenchmarkResult,
  AgyFastBenchmarkSplitReport,
  AgyFastUpstreamState,
  FastToolLoadingMode,
  FastUpstreamChannel
} from '../shared/types.js';

const execFileAsync = promisify(execFile);

export const AGY_FAST_REQUIRED_FILES = [
  'LICENSE',
  'dist/mcp-server.mjs',
  'dist/session-start.mjs',
  'dist/benchmark.mjs',
  'rules/AGENTS.md'
] as const;

export const AGY_FAST_CORE_TOOL_NAMES = [
  'batch_search',
  'apply_edits',
  'quick_outline',
  'read_slices',
  'run_checks'
] as const;

const RULES_BEGIN_MARKER = '<!-- BEGIN:AGY-FAST-UPSTREAM -->';
const RULES_END_MARKER = '<!-- END:AGY-FAST-UPSTREAM -->';

export interface UpstreamMetadataFile {
  repoUrl: string;
  channel: FastUpstreamChannel;
  version: string;
  commit: string;
  syncedAtMs: number;
  files: Record<string, string>;
}

export interface UpstreamCheckResult {
  ok: boolean;
  repoUrl: string;
  channel: FastUpstreamChannel;
  currentVersion: string;
  currentCommit: string;
  latestVersion: string;
  latestCommit: string;
  hasUpdate: boolean;
  checkedAtMs: number;
  error?: string;
}

export interface UpstreamSyncResult {
  ok: boolean;
  previousVersion: string;
  newVersion: string;
  commit: string;
  repoUrl: string;
  channel: FastUpstreamChannel;
  syncedAtMs: number;
  rulesUpdated: boolean;
  toolsVerified: string[];
  error?: string;
}

export function resolveVendorDir(pluginRoot: string): string {
  return resolve(pluginRoot, 'vendor', 'agy-fast');
}

function sha256File(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function parseSemverTuple(tag: string): [number, number, number] | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(tag.trim());
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function compareSemver(a: string, b: string): number {
  const pa = parseSemverTuple(a);
  const pb = parseSemverTuple(b);
  if (!pa || !pb) return a.localeCompare(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

function atomicWriteText(targetPath: string, content: string, options?: { mode?: number }): void {
  mkdirSync(dirname(targetPath), { recursive: true });
  const tmp = `${targetPath}.${process.pid}.${Date.now()}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    if (typeof options?.mode === 'number') {
      writeFileSync(tmp, content, { encoding: 'utf8', mode: options.mode, flag: 'wx' });
      try {
        chmodSync(tmp, options.mode);
      } catch {
        // Windows 忽略 POSIX 权限位
      }
    } else {
      writeFileSync(tmp, content, { encoding: 'utf8', flag: 'wx' });
    }
    renameSync(tmp, targetPath);
  } catch (err) {
    try {
      unlinkSync(tmp);
    } catch {
      // 临时文件可能未创建或已移除
    }
    throw err;
  }
}

export function readAgyFastUpstreamState(pluginRoot: string): AgyFastUpstreamState {
  const vendorDir = resolveVendorDir(pluginRoot);
  const metaPath = join(vendorDir, 'upstream.json');
  const missingFiles = AGY_FAST_REQUIRED_FILES.filter((rel) => !existsSync(join(vendorDir, rel)));

  let meta: Partial<UpstreamMetadataFile> = {};
  if (existsSync(metaPath)) {
    try {
      meta = JSON.parse(readFileSync(metaPath, 'utf8')) as Partial<UpstreamMetadataFile>;
    } catch {
      meta = {};
    }
  }

  return {
    installed: existsSync(metaPath) && missingFiles.length === 0,
    repoUrl: typeof meta.repoUrl === 'string' && meta.repoUrl ? meta.repoUrl : DEFAULT_AGY_FAST_REPO,
    channel: meta.channel === 'main' ? 'main' : 'release',
    version: typeof meta.version === 'string' && meta.version ? meta.version : '未同步',
    commit: typeof meta.commit === 'string' ? meta.commit : '',
    syncedAtMs: typeof meta.syncedAtMs === 'number' ? meta.syncedAtMs : null,
    filesReady: missingFiles.length === 0,
    missingFiles
  };
}

async function resolveRemoteTarget(
  repoUrl: string,
  channel: FastUpstreamChannel,
  explicitRef?: string
): Promise<{ ref: string; version: string; commit: string }> {
  const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };
  const { stdout } = await execFileAsync('git', ['ls-remote', '--tags', '--heads', '--', repoUrl], {
    timeout: 20_000,
    maxBuffer: 2_000_000,
    env: gitEnv,
    windowsHide: true
  });

  const heads = new Map<string, string>();
  const tags = new Map<string, string>();
  const peeledTags = new Map<string, string>();

  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const [hash, refName] = line.split(/\s+/);
    if (!hash || !refName) continue;
    if (refName.startsWith('refs/heads/')) {
      heads.set(refName.slice('refs/heads/'.length), hash);
    } else if (refName.startsWith('refs/tags/')) {
      const rawTag = refName.slice('refs/tags/'.length);
      if (rawTag.endsWith('^{}')) {
        peeledTags.set(rawTag.slice(0, -3), hash);
      } else {
        tags.set(rawTag, hash);
      }
    }
  }

  if (explicitRef && explicitRef.trim()) {
    const wanted = explicitRef.trim();
    const tagHash = peeledTags.get(wanted) || tags.get(wanted);
    if (tagHash) {
      return { ref: wanted, version: wanted, commit: tagHash };
    }
    const headHash = heads.get(wanted);
    if (headHash) {
      return { ref: wanted, version: `${wanted}@${headHash.slice(0, 7)}`, commit: headHash };
    }
    throw new Error(`远端仓库未找到指定 ref：${wanted}`);
  }

  if (channel === 'main') {
    const mainHash = heads.get('main') || heads.get('master');
    const branch = heads.has('main') ? 'main' : 'master';
    if (!mainHash) throw new Error('远端仓库未找到 main/master 分支');
    return { ref: branch, version: `${branch}@${mainHash.slice(0, 7)}`, commit: mainHash };
  }

  const semverTags = Array.from(tags.keys()).filter((t) => parseSemverTuple(t) !== null);
  semverTags.sort((a, b) => compareSemver(a, b));
  const latestTag = semverTags[semverTags.length - 1];
  if (!latestTag) {
    const fallbackHash = heads.get('main') || '';
    if (!fallbackHash) throw new Error('远端仓库未找到 semver 发布标签或 main 分支');
    return { ref: 'main', version: `main@${fallbackHash.slice(0, 7)}`, commit: fallbackHash };
  }
  return {
    ref: latestTag,
    version: latestTag,
    commit: peeledTags.get(latestTag) || tags.get(latestTag) || ''
  };
}

export async function checkAgyFastUpstreamUpdate(
  pluginRoot: string,
  options?: { repoUrl?: string; channel?: FastUpstreamChannel; ref?: string }
): Promise<UpstreamCheckResult> {
  const cur = readAgyFastUpstreamState(pluginRoot);
  const repoUrl = options?.repoUrl?.trim() || cur.repoUrl || DEFAULT_AGY_FAST_REPO;
  const channel: FastUpstreamChannel = options?.channel || cur.channel || 'release';
  const checkedAtMs = Date.now();

  try {
    const remote = await resolveRemoteTarget(repoUrl, channel, options?.ref);
    const hasUpdate =
      !cur.installed ||
      (cur.commit && remote.commit ? cur.commit !== remote.commit : cur.version !== remote.version);

    return {
      ok: true,
      repoUrl,
      channel,
      currentVersion: cur.version,
      currentCommit: cur.commit,
      latestVersion: remote.version,
      latestCommit: remote.commit,
      hasUpdate,
      checkedAtMs
    };
  } catch (err) {
    return {
      ok: false,
      repoUrl,
      channel,
      currentVersion: cur.version,
      currentCommit: cur.commit,
      latestVersion: cur.version,
      latestCommit: cur.commit,
      hasUpdate: false,
      checkedAtMs,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}

/** 隔离启动上游 mcp-server.mjs 做真实 JSON-RPC 握手冒烟校验，确保同步产物健康可用 */
async function smokeTestUpstreamMcp(mcpServerPath: string): Promise<string[]> {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, [mcpServerPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      env: { ...process.env, AGY_FAST_AUTO_UPDATE: 'off' }
    });
    let stdoutBuf = '';
    let stderrBuf = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill('SIGTERM');
      rejectPromise(new Error(`上游 MCP 冒烟校验超时 (stderr=${stderrBuf.slice(0, 200)})`));
    }, 10_000);

    const finish = (err: Error | null, tools?: string[]) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        child.stdin.end();
        child.kill('SIGTERM');
      } catch {
        // 忽略清理异常
      }
      if (err) rejectPromise(err);
      else resolvePromise(tools || []);
    };

    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (d) => {
      stderrBuf += d;
    });
    child.on('error', (err) => finish(err));

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk;
      let nl = stdoutBuf.indexOf('\n');
      while (nl >= 0) {
        const line = stdoutBuf.slice(0, nl).trim();
        stdoutBuf = stdoutBuf.slice(nl + 1);
        if (line) {
          try {
            const msg = JSON.parse(line) as {
              id?: number;
              result?: { tools?: Array<{ name?: string }> };
              error?: { message?: string };
            };
            if (msg.id === 1) {
              child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
              child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} })}\n`);
            } else if (msg.id === 2) {
              if (msg.error) {
                finish(new Error(`tools/list 返回错误：${msg.error.message || 'unknown'}`));
                return;
              }
              const names = (msg.result?.tools || []).map((t) => String(t.name || '')).filter(Boolean);
              for (const reqTool of AGY_FAST_CORE_TOOL_NAMES) {
                if (!names.includes(reqTool)) {
                  finish(new Error(`上游 MCP 缺少核心工具：${reqTool}`));
                  return;
                }
              }
              finish(null, names);
              return;
            }
          } catch {
            // 忽略非 JSON 行
          }
        }
        nl = stdoutBuf.indexOf('\n');
      }
    });

    child.stdin.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'agy-prism-sync-smoke', version: '1.0.0' }
        }
      })}\n`
    );
  });
}

/** 将上游 rules/AGENTS.md 映射为 Agy Prism Suite 托管命名空间并合成到主规则标记块内 */
export function renderSyncedRulesMarkdown(upstreamRulesRaw: string, version: string): string {
  const adapted = upstreamRulesRaw
    .replace(/mcp_agy-fast_fast_/g, 'mcp_agy-prism-suite_fast_')
    .replace(/agy-fast_fast/g, 'agy-prism-suite_fast')
    .replace(/mcp\/agy-fast_fast\//g, 'mcp/agy-prism-suite_fast/')
    .replace(/dist\/mcp-server\.mjs/g, 'dist/agy-fast-bridge.mjs')
    .replace(/^#\s+agy-fast\s+/m, '## 2. agy-fast 批量提速与延迟卫生规则（已集成 ')
    .replace(/^## 2\. agy-fast 批量提速与延迟卫生规则（已集成 ([^\n]+)/m, '## 2. agy-fast 批量提速与延迟卫生规则（托管上游 `INK-Q/agy-fast` ' + version + '）')
    .trim();

  return [
    RULES_BEGIN_MARKER,
    `<!-- 自动同步自 INK-Q/agy-fast (${version})，请勿手动修改此标记块内部；执行 npm run sync:agy-fast 时自动刷新 -->`,
    '当用户在 Agy Prism Suite 中启用 `fastSuite` 开关时，严格遵循以下路由与延迟卫生规则（单项关闭时跳过对应工具）：',
    '',
    adapted,
    RULES_END_MARKER
  ].join('\n');
}

export function updatePluginRulesFromVendor(pluginRoot: string, version: string): boolean {
  const vendorRulesPath = join(resolveVendorDir(pluginRoot), 'rules', 'AGENTS.md');
  const mainRulesPath = resolve(pluginRoot, 'rules', 'AGENTS.md');
  if (!existsSync(vendorRulesPath)) return false;

  const upstreamRaw = readFileSync(vendorRulesPath, 'utf8');
  const syncedBlock = renderSyncedRulesMarkdown(upstreamRaw, version);

  const headerBase = [
    '# Agy Prism Suite 路由与体验规则',
    '',
    '本插件严格运行在 Google Antigravity 官方合规框架内，整合光学监控看板（`agy-prism-suite_prism`）与托管上游 `INK-Q/agy-fast` 批量提速套件（`agy-prism-suite_fast`）。',
    '',
    '## 1. 面板与额度查询',
    '- 用户询问实时 5h/7d 模型额度、上下文水位、53 周热力图或希望使用 Model Lab 元素周期表查看模型余量时，调用 `open_prism_dashboard`（全屏看板）。',
    '- 切勿猜测额度或编造模型剩余比例。',
    '- 若检测到 `SessionStart` 注入的启动快照（`[agy-fast` 或 `[agy-prism-suite startup snapshot]`），直接复用其 Git 与目录信息，勿重复运行 `ls` 或 `git status`。',
    ''
  ].join('\n');

  let nextDoc = '';
  if (existsSync(mainRulesPath)) {
    const existing = readFileSync(mainRulesPath, 'utf8');
    const startIdx = existing.indexOf(RULES_BEGIN_MARKER);
    const endIdx = existing.indexOf(RULES_END_MARKER);
    if (startIdx >= 0 && endIdx > startIdx) {
      const before = existing.slice(0, startIdx).trimEnd();
      const after = existing.slice(endIdx + RULES_END_MARKER.length).trimStart();
      nextDoc = after ? `${before}\n\n${syncedBlock}\n\n${after}\n` : `${before}\n\n${syncedBlock}\n`;
    } else {
      nextDoc = `${headerBase}\n${syncedBlock}\n`;
    }
  } else {
    nextDoc = `${headerBase}\n${syncedBlock}\n`;
  }

  atomicWriteText(mainRulesPath, nextDoc);
  return true;
}

/** 同步 mcp_config.json 中 agy-fast 5 个工具的 eager / lazy 加载模式 */
export function syncMcpToolLoadingConfig(pluginRoot: string, toolLoading: FastToolLoadingMode): boolean {
  const cfgPath = resolve(pluginRoot, 'mcp_config.json');
  if (!existsSync(cfgPath)) return false;
  try {
    const parsed = parseJsoncSafe(readFileSync(cfgPath, 'utf8')) as {
      mcpServers?: Record<string, { command?: string; args?: string[]; tools?: Record<string, { eager?: boolean }> }>;
    };
    const fastServer = parsed.mcpServers?.fast;
    if (!fastServer) return false;
    const isEager = toolLoading === 'eager';
    const nextTools: Record<string, { eager: boolean }> = {};
    for (const toolName of AGY_FAST_CORE_TOOL_NAMES) {
      nextTools[toolName] = { eager: isEager };
    }
    fastServer.tools = nextTools;
    // 对齐 CLI v1.5.29 本地凭据安全策略，写回 mcp_config.json 时强制 owner-only 0600 权限
    atomicWriteText(cfgPath, `${JSON.stringify(parsed, null, 2)}\n`, { mode: 0o600 });
    return true;
  } catch {
    return false;
  }
}

export async function syncAgyFastUpstream(
  pluginRoot: string,
  options?: {
    repoUrl?: string;
    channel?: FastUpstreamChannel;
    ref?: string;
    fromDir?: string;
  }
): Promise<UpstreamSyncResult> {
  const prev = readAgyFastUpstreamState(pluginRoot);
  const repoUrl = options?.repoUrl?.trim() || prev.repoUrl || DEFAULT_AGY_FAST_REPO;
  const channel: FastUpstreamChannel = options?.channel || prev.channel || 'release';
  const stageDir = mkdtempSync(join(tmpdir(), 'agy-fast-sync-'));

  try {
    let sourceDir = '';
    let resolvedVersion = 'local';
    let resolvedCommit = '';

    if (options?.fromDir) {
      sourceDir = resolve(options.fromDir);
      if (!existsSync(sourceDir)) {
        throw new Error(`本地源目录不存在：${sourceDir}`);
      }
      const pkgPath = join(sourceDir, 'plugin.json');
      if (existsSync(pkgPath)) {
        try {
          const manifest = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version?: string };
          if (manifest.version) resolvedVersion = `v${manifest.version.replace(/^v/, '')}`;
        } catch {
          // 忽略解析异常
        }
      }
      resolvedCommit = 'local-dir';
    } else {
      const remote = await resolveRemoteTarget(repoUrl, channel, options?.ref);
      resolvedVersion = remote.version;
      resolvedCommit = remote.commit;
      sourceDir = join(stageDir, 'upstream');
      const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };
      await execFileAsync(
        'git',
        ['clone', '--depth', '1', '--branch', remote.ref, '--single-branch', '--', repoUrl, sourceDir],
        { timeout: 45_000, maxBuffer: 4_000_000, env: gitEnv, windowsHide: true }
      );
      try {
        const { stdout } = await execFileAsync('git', ['-C', sourceDir, 'rev-parse', 'HEAD'], {
          timeout: 5000,
          env: gitEnv,
          windowsHide: true
        });
        if (stdout.trim()) resolvedCommit = stdout.trim();
      } catch {
        // 保留 ls-remote commit
      }
    }

    // 1. 校验核心上游产物存在性、非符号链接普通文件与 MIT 许可证
    for (const rel of AGY_FAST_REQUIRED_FILES) {
      const p = join(sourceDir, rel);
      if (!existsSync(p)) {
        throw new Error(`上游缺少必需文件：${rel}`);
      }
      const st = lstatSync(p);
      if (!st.isFile() || st.isSymbolicLink()) {
        throw new Error(`安全拦截：上游文件非法或为符号链接：${rel}`);
      }
    }
    const licenseText = readFileSync(join(sourceDir, 'LICENSE'), 'utf8');
    if (!/MIT License/i.test(licenseText) || /GNU General Public/i.test(licenseText)) {
      throw new Error('上游 LICENSE 校验未通过：仅允许 MIT 协议同步');
    }

    // 2. 隔离执行真实 MCP 握手冒烟校验
    const toolsVerified = await smokeTestUpstreamMcp(join(sourceDir, 'dist', 'mcp-server.mjs'));

    // 3. 原子写入 vendor/agy-fast/（刻意排除 updater.mjs 以遵守零后台静默更新红线）
    const vendorDir = resolveVendorDir(pluginRoot);
    const filesHash: Record<string, string> = {};
    for (const rel of AGY_FAST_REQUIRED_FILES) {
      const srcPath = join(sourceDir, rel);
      const dstPath = join(vendorDir, rel);
      mkdirSync(dirname(dstPath), { recursive: true });
      const tmpDst = `${dstPath}.${process.pid}.tmp`;
      copyFileSync(srcPath, tmpDst);
      renameSync(tmpDst, dstPath);
      filesHash[rel] = sha256File(dstPath);
    }

    const syncedAtMs = Date.now();
    const meta: UpstreamMetadataFile = {
      repoUrl,
      channel,
      version: resolvedVersion,
      commit: resolvedCommit,
      syncedAtMs,
      files: filesHash
    };
    atomicWriteText(join(vendorDir, 'upstream.json'), `${JSON.stringify(meta, null, 2)}\n`);

    // 4. 自动同步 rules/AGENTS.md 标记块
    const rulesUpdated = updatePluginRulesFromVendor(pluginRoot, resolvedVersion);

    return {
      ok: true,
      previousVersion: prev.version,
      newVersion: resolvedVersion,
      commit: resolvedCommit,
      repoUrl,
      channel,
      syncedAtMs,
      rulesUpdated,
      toolsVerified
    };
  } catch (err) {
    return {
      ok: false,
      previousVersion: prev.version,
      newVersion: prev.version,
      commit: prev.commit,
      repoUrl,
      channel,
      syncedAtMs: Date.now(),
      rulesUpdated: false,
      toolsVerified: [],
      error: err instanceof Error ? err.message : String(err)
    };
  } finally {
    rmSync(stageDir, { recursive: true, force: true });
  }
}

export async function runAgyFastBenchmark(
  pluginRoot: string,
  recent = 10
): Promise<AgyFastBenchmarkResult> {
  const benchPath = join(resolveVendorDir(pluginRoot), 'dist', 'benchmark.mjs');
  const safeRecent = Math.max(1, Math.min(50, Math.round(recent)));
  const generatedAtMs = Date.now();
  if (!existsSync(benchPath)) {
    return {
      ok: false,
      recent: safeRecent,
      generatedAtMs,
      report: null,
      output: '',
      error: '未找到 vendor/agy-fast/dist/benchmark.mjs，请先同步上游 agy-fast。'
    };
  }
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [benchPath, 'analyze', '--local', '--recent', String(safeRecent), '--split-usage', '--json'],
      {
        timeout: 25_000,
        maxBuffer: 2_000_000,
        env: { ...process.env, NO_COLOR: '1' },
        windowsHide: true
      }
    );
    const cleanedStdout = stdout.replace(/\x1b\[[0-9;]*m/g, '').trim();
    const cleanedStderr = stderr.replace(/\x1b\[[0-9;]*m/g, '').trim();

    if (!cleanedStdout) {
      return {
        ok: true,
        recent: safeRecent,
        generatedAtMs,
        report: null,
        warning: cleanedStderr || undefined,
        output: '本地暂无可分析的 Antigravity 会话日志'
      };
    }

    const parsed = JSON.parse(cleanedStdout) as Partial<AgyFastBenchmarkSplitReport>;
    if (!parsed || !parsed.overall || !parsed.withAgyFast || !parsed.withoutAgyFast) {
      return {
        ok: false,
        recent: safeRecent,
        generatedAtMs,
        report: null,
        warning: cleanedStderr || undefined,
        output: '',
        error: '基准返回数据缺少分组指标结构，请尝试同步上游 agy-fast。'
      };
    }

    const report = parsed as AgyFastBenchmarkSplitReport;
    const summary = `已分析近 ${report.overall.sessions} 个会话（启用 agy-fast ${report.overall.sessionsWithAgyFast}/${report.overall.sessions}，有效吞吐 ${report.overall.effectiveTps.toFixed(1)} tok/s）`;
    return {
      ok: true,
      recent: safeRecent,
      generatedAtMs,
      report,
      warning: cleanedStderr || undefined,
      output: summary
    };
  } catch (err) {
    return {
      ok: false,
      recent: safeRecent,
      generatedAtMs,
      report: null,
      output: '',
      error: err instanceof Error ? err.message : String(err)
    };
  }
}
