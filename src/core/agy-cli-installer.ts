// 跨平台 Antigravity CLI (agy) 官方安全安装引擎（纯 Node 22 标准库，零外部运行时依赖）
// 严格遵守合规边界：
// 1. 绝不后台静默联网或静默安装——仅在用户显式点击安装后才请求官方发布通道；
// 2. 强制 HTTPS 域名白名单与逐跳重定向校验，下载载荷经 SHA-512 强校验后同盘原子落盘；
// 3. 绝不经 shell 拼接执行命令，安装完成后清理全部临时目录并刷新探测缓存。

import { createHash, randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  createReadStream,
  createWriteStream,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  unlinkSync
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { getEnvValue } from '../shared/agy-cli-probe.mjs';
import type { AgyCliInstallResult } from '../shared/types.js';
import {
  attachAgyCliInstallMeta,
  clearAgyCliCache,
  getAgyCliInstallPlan,
  OFFICIAL_AGY_MANIFEST_BASE_URL,
  OFFICIAL_AGY_UNIX_INSTALL_COMMAND,
  OFFICIAL_AGY_WINDOWS_INSTALL_COMMAND,
  probeAgyCliStatusAsync,
  type AgyCliInstallPlan,
  type AgyCliPlanOptions,
  type ResolveAgyCliOptions
} from './agy-cli.js';

export {
  attachAgyCliInstallMeta,
  getAgyCliInstallPlan,
  OFFICIAL_AGY_MANIFEST_BASE_URL,
  OFFICIAL_AGY_UNIX_INSTALL_COMMAND,
  OFFICIAL_AGY_WINDOWS_INSTALL_COMMAND,
  type AgyCliInstallPlan,
  type AgyCliPlanOptions
};

const execFileAsync = promisify(execFile);

const MANIFEST_HOST = 'antigravity-cli-auto-updater-974169037036.us-central1.run.app';
const DOWNLOAD_HOST = 'storage.googleapis.com';
const DOCS_HOST = 'antigravity.google';

const MAX_REDIRECT_HOPS = 5;
const MAX_MANIFEST_BYTES = 256 * 1024;
const MAX_BINARY_BYTES = 512 * 1024 * 1024;
const DEFAULT_MANIFEST_TIMEOUT_MS = 20_000;
const DEFAULT_DOWNLOAD_TIMEOUT_MS = 180_000;
const SETUP_HANDOFF_TIMEOUT_MS = 15_000;

const inFlightInstalls = new Map<string, Promise<AgyCliInstallResult>>();

export interface InstallOfficialAgyCliOptions {
  platform?: NodeJS.Platform;
  arch?: string;
  homeDir?: string;
  env?: NodeJS.ProcessEnv;
  execPath?: string;
  locale?: string;
  targetDir?: string;
  manifestBaseUrl?: string;
  allowLocalTestUrls?: boolean;
  fetchImpl?: typeof fetch;
  execFileAsyncImpl?: (
    file: string,
    args: readonly string[],
    options?: { env?: NodeJS.ProcessEnv; timeout?: number; windowsHide?: boolean }
  ) => Promise<{ stdout: string; stderr: string }>;
  probeOptions?: ResolveAgyCliOptions;
}

interface AgyManifestPayload {
  version: string;
  url: string;
  sha512: string;
}

/** 校验 agy CLI 官方 manifest 与安装包地址是否严格落在官方 HTTPS 白名单内。 */
export function isSafeAgyInstallUrl(rawUrl: string, allowLocalTestUrls = false): boolean {
  if (typeof rawUrl !== 'string' || !rawUrl.trim() || /[\x00-\x1f\x7f\\]/.test(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (allowLocalTestUrls && parsed.protocol === 'http:' && (host === '127.0.0.1' || host === 'localhost')) {
      return true;
    }
    if (parsed.protocol !== 'https:' || parsed.port !== '') return false;
    if (host === MANIFEST_HOST) {
      return parsed.pathname.startsWith('/manifests/');
    }
    if (host === DOWNLOAD_HOST) {
      return parsed.pathname.startsWith('/antigravity-public/');
    }
    if (host === DOCS_HOST) {
      return parsed.pathname.startsWith('/cli/');
    }
    return false;
  } catch {
    return false;
  }
}

function hasProxyEnv(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): boolean {
  return Boolean(
    getEnvValue(env, 'HTTPS_PROXY', platform) ||
    getEnvValue(env, 'https_proxy', platform) ||
    getEnvValue(env, 'HTTP_PROXY', platform) ||
    getEnvValue(env, 'http_proxy', platform) ||
    getEnvValue(env, 'ALL_PROXY', platform) ||
    getEnvValue(env, 'all_proxy', platform)
  );
}

async function fetchSafeWithRedirects(
  fetchImpl: typeof fetch,
  rawUrl: string,
  timeoutMs: number,
  allowLocalTestUrls: boolean,
  locale?: string
): Promise<{ ok: boolean; status: number; response?: Response; error?: string }> {
  let currentUrl = rawUrl;
  const deadline = Date.now() + timeoutMs;
  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    if (!isSafeAgyInstallUrl(currentUrl, allowLocalTestUrls)) {
      return {
        ok: false,
        status: 0,
        error: pickLocaleText(
          locale,
          `安全拦截：下载地址不在官方白名单内（${currentUrl}）`,
          `Security block: download URL is outside the official allowlist (${currentUrl})`
        )
      };
    }
    const remainingMs = Math.max(1000, deadline - Date.now());
    const resp = await fetchImpl(currentUrl, {
      method: 'GET',
      headers: { 'User-Agent': 'agy-prism-suite-cli-installer' },
      redirect: 'manual',
      signal: AbortSignal.timeout(remainingMs)
    });
    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers?.get?.('location');
      void resp.body?.cancel?.().catch(() => {});
      if (!location) {
        return { ok: false, status: resp.status, error: `HTTP ${resp.status} missing redirect location` };
      }
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }
    if (!resp.ok) {
      void resp.body?.cancel?.().catch(() => {});
      return { ok: false, status: resp.status, error: `HTTP ${resp.status}` };
    }
    return { ok: true, status: resp.status, response: resp };
  }
  return {
    ok: false,
    status: 0,
    error: pickLocaleText(
      locale,
      `安全拦截：重定向次数超过上限（${MAX_REDIRECT_HOPS} 次）`,
      `Security block: redirect count exceeded limit (${MAX_REDIRECT_HOPS})`
    )
  };
}

async function readResponseTextLimited(resp: Response, maxBytes: number): Promise<string> {
  const clHeader = resp.headers?.get?.('content-length');
  if (clHeader) {
    const expected = Number(clHeader);
    if (Number.isFinite(expected) && expected > maxBytes) {
      throw new Error(`Response exceeds size limit (${expected} > ${maxBytes})`);
    }
  }
  if (!resp.body || typeof resp.body.getReader !== 'function') {
    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.length > maxBytes) throw new Error(`Response exceeds size limit (${buf.length} > ${maxBytes})`);
    return buf.toString('utf8');
  }
  const reader = resp.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`Response exceeds size limit (>${maxBytes})`);
      }
      chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total).toString('utf8');
}

async function streamResponseToFileWithSha512(
  resp: Response,
  dstPath: string,
  maxBytes: number
): Promise<{ bytes: number; sha512: string }> {
  const clHeader = resp.headers?.get?.('content-length');
  if (clHeader) {
    const expected = Number(clHeader);
    if (Number.isFinite(expected) && expected > maxBytes) {
      void resp.body?.cancel?.().catch(() => {});
      throw new Error(`Download exceeds size limit (${expected} > ${maxBytes})`);
    }
  }

  const hash = createHash('sha512');
  const ws = createWriteStream(dstPath, { flags: 'wx', mode: 0o600 });
  const writeChunk = (buf: Buffer) =>
    new Promise<void>((resolveWrite, rejectWrite) => {
      if (ws.write(buf)) resolveWrite();
      else ws.once('drain', resolveWrite);
      ws.once('error', rejectWrite);
    });
  const closeStream = () =>
    new Promise<void>((resolveClose, rejectClose) => {
      ws.once('error', rejectClose);
      ws.end(() => resolveClose());
    });

  let total = 0;
  try {
    if (!resp.body || typeof resp.body.getReader !== 'function') {
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length > maxBytes) throw new Error(`Download exceeds size limit (${buf.length} > ${maxBytes})`);
      total = buf.length;
      hash.update(buf);
      await writeChunk(buf);
      await closeStream();
      return { bytes: total, sha512: hash.digest('hex') };
    }

    const reader = resp.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new Error(`Download exceeds size limit (>${maxBytes})`);
        }
        const buf = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
        hash.update(buf);
        await writeChunk(buf);
      }
    } finally {
      reader.releaseLock();
    }
    await closeStream();
    return { bytes: total, sha512: hash.digest('hex') };
  } catch (err) {
    ws.destroy();
    try { unlinkSync(dstPath); } catch { /* 忽略清理失败 */ }
    throw err;
  }
}

async function computeFileSha512(filePath: string): Promise<string> {
  return new Promise((resolveHash, rejectHash) => {
    const hash = createHash('sha512');
    const rs = createReadStream(filePath);
    rs.on('error', rejectHash);
    rs.on('data', (chunk) => hash.update(chunk));
    rs.on('end', () => resolveHash(hash.digest('hex')));
  });
}

function defaultExecFileAsync(
  file: string,
  args: readonly string[],
  options?: { env?: NodeJS.ProcessEnv; timeout?: number; windowsHide?: boolean }
): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync(file, [...args], {
    env: options?.env,
    timeout: options?.timeout,
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: options?.windowsHide ?? true
  }) as Promise<{ stdout: string; stderr: string }>;
}

function parseManifestPayload(rawText: string, allowLocalTestUrls: boolean, locale?: string): AgyManifestPayload {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error(pickLocaleText(locale, '官方发布清单 JSON 解析失败', 'Failed to parse official release manifest JSON'));
  }
  const version = typeof parsed?.version === 'string' ? parsed.version.trim() : '';
  const url = typeof parsed?.url === 'string' ? parsed.url.trim() : '';
  const sha512 = typeof parsed?.sha512 === 'string' ? parsed.sha512.trim().toLowerCase() : '';
  if (!version || !url || !/^[0-9a-f]{128}$/.test(sha512)) {
    throw new Error(
      pickLocaleText(
        locale,
        '官方发布清单缺少有效的版本、下载地址或 SHA-512 校验值',
        'Official release manifest is missing valid version, URL, or SHA-512 checksum'
      )
    );
  }
  if (!isSafeAgyInstallUrl(url, allowLocalTestUrls)) {
    throw new Error(
      pickLocaleText(
        locale,
        `安全拦截：清单中的安装包地址不在官方白名单内（${url}）`,
        `Security block: package URL in manifest is outside the official allowlist (${url})`
      )
    );
  }
  return { version, url, sha512 };
}

function resolveExtractedBinary(extractDir: string, locale?: string): string {
  const preferred = join(extractDir, 'antigravity');
  if (existsSync(preferred)) {
    const st = lstatSync(preferred);
    if (st.isSymbolicLink() || !st.isFile()) {
      throw new Error(pickLocaleText(locale, '安全拦截：解包产物包含符号链接或非法文件类型', 'Security block: extracted payload contains symlink or invalid file type'));
    }
    return preferred;
  }
  const entries = readdirSync(extractDir);
  for (const name of entries) {
    if (name === '.' || name === '..') continue;
    const candidate = join(extractDir, name);
    const st = lstatSync(candidate);
    if (st.isSymbolicLink()) {
      throw new Error(pickLocaleText(locale, '安全拦截：解包目录包含符号链接', 'Security block: extracted archive contains symlink'));
    }
    if (st.isFile() && (name === 'agy' || name === 'antigravity' || name === 'agy.exe')) {
      return candidate;
    }
  }
  throw new Error(pickLocaleText(locale, '解包完成但未找到预期的 antigravity / agy 二进制文件', 'Archive extracted but expected antigravity/agy binary was not found'));
}

async function runInstallFlow(options: InstallOfficialAgyCliOptions): Promise<AgyCliInstallResult> {
  const platform = options.platform ?? process.platform;
  const arch = options.arch ?? process.arch;
  const home = options.homeDir ?? homedir();
  const env = options.env ?? process.env;
  const execPath = options.execPath ?? process.execPath;
  const locale = options.locale;
  const allowLocalTestUrls = options.allowLocalTestUrls === true;
  const fetchImpl = options.fetchImpl ?? fetch;
  const runExec = options.execFileAsyncImpl ?? defaultExecFileAsync;
  const isCustomFetch = Boolean(options.fetchImpl);

  const plan = getAgyCliInstallPlan({
    platform,
    arch,
    homeDir: home,
    env,
    locale,
    manifestBaseUrl: options.manifestBaseUrl
  });
  const targetDir = options.targetDir || plan.defaultInstallDir;
  const binaryName = platform === 'win32' ? 'agy.exe' : 'agy';
  const targetPath = join(targetDir, binaryName);
  const steps: string[] = [];

  const probeOpts: ResolveAgyCliOptions = {
    env,
    platform,
    homeDir: home,
    execPath,
    forceRefresh: true,
    ...options.probeOptions
  };

  const makeFailure = async (error: string): Promise<AgyCliInstallResult> => {
    const status = attachAgyCliInstallMeta(
      await probeAgyCliStatusAsync(probeOpts).catch(() => ({ available: false, checkedAtMs: Date.now() })),
      { platform, arch, homeDir: home, env, locale, manifestBaseUrl: options.manifestBaseUrl }
    );
    return {
      ok: false,
      installedAtMs: Date.now(),
      message: pickLocaleText(
        locale,
        `安装 agy CLI 失败：${error}`,
        `Failed to install agy CLI: ${error}`
      ),
      steps,
      manualCommand: plan.manualInstallCommand,
      agyCliStatus: status,
      error
    };
  };

  // 1. 先复核当前是否已安装可用，避免覆盖用户已通过 Homebrew 等渠道安装的二进制
  const existing = attachAgyCliInstallMeta(await probeAgyCliStatusAsync(probeOpts), {
    platform,
    arch,
    homeDir: home,
    env,
    locale,
    manifestBaseUrl: options.manifestBaseUrl
  });
  if (existing.available) {
    steps.push(
      pickLocaleText(
        locale,
        `已检测到可用 agy CLI（${existing.version || 'available'} · ${existing.path || 'PATH'}），无需重复安装`,
        `Detected existing agy CLI (${existing.version || 'available'} · ${existing.path || 'PATH'}); no reinstall needed`
      )
    );
    return {
      ok: true,
      installedAtMs: Date.now(),
      alreadyInstalled: true,
      version: existing.version,
      installedPath: existing.path,
      needsRestartForHooks: false,
      message: pickLocaleText(
        locale,
        `本机已安装 agy CLI（${existing.version || 'available'}），已刷新为就绪状态`,
        `agy CLI (${existing.version || 'available'}) is already installed and ready`
      ),
      steps,
      manualCommand: plan.manualInstallCommand,
      agyCliStatus: existing
    };
  }

  if (!plan.canAutoInstall || !plan.manifestUrl || !plan.manifestPlatform) {
    return makeFailure(
      plan.unsupportedReason ||
      pickLocaleText(locale, '当前运行环境不支持一键安装', 'Current environment does not support one-click install')
    );
  }

  let stagingDir = '';
  try {
    // 2. 拉取官方发布清单
    steps.push(
      pickLocaleText(
        locale,
        `识别运行平台：${plan.manifestPlatform}`,
        `Detected platform: ${plan.manifestPlatform}`
      )
    );

    let manifestRaw = '';
    try {
      const manifestRes = await fetchSafeWithRedirects(
        fetchImpl,
        plan.manifestUrl,
        DEFAULT_MANIFEST_TIMEOUT_MS,
        allowLocalTestUrls,
        locale
      );
      if (!manifestRes.ok || !manifestRes.response) {
        throw new Error(manifestRes.error || `HTTP ${manifestRes.status}`);
      }
      manifestRaw = await readResponseTextLimited(manifestRes.response, MAX_MANIFEST_BYTES);
    } catch (fetchErr) {
      // 仅在真实运行且存在代理环境变量时，安全降级到系统 curl（强制仅允许 HTTPS 且参数零 shell 拼接）
      if (!isCustomFetch && !allowLocalTestUrls && hasProxyEnv(env, platform) && isSafeAgyInstallUrl(plan.manifestUrl, false)) {
        const curlRes = await runExec(
          platform === 'win32' ? 'curl.exe' : 'curl',
          ['-fsSL', '--proto', '=https', '--proto-redir', '=https', '--max-redirs', String(MAX_REDIRECT_HOPS), '--', plan.manifestUrl],
          { env, timeout: DEFAULT_MANIFEST_TIMEOUT_MS, windowsHide: true }
        );
        manifestRaw = curlRes.stdout;
      } else {
        throw fetchErr;
      }
    }

    const manifest = parseManifestPayload(manifestRaw, allowLocalTestUrls, locale);
    steps.push(
      pickLocaleText(
        locale,
        `获取官方最新版本：v${manifest.version}`,
        `Resolved official latest version: v${manifest.version}`
      )
    );

    // 3. 创建临时 staging 目录并流式下载安装包 + 同步计算 SHA-512
    const stagingParent = platform === 'win32'
      ? join(getEnvValue(env, 'LOCALAPPDATA', 'win32').trim() || tmpdir(), 'antigravity')
      : join(home, '.cache', 'antigravity');
    mkdirSync(stagingParent, { recursive: true });
    stagingDir = mkdtempSync(join(stagingParent, 'prism-agy-install-'));

    const isTarGz = /\.tar\.gz(?:$|[?#])/i.test(manifest.url);
    const payloadFile = join(stagingDir, isTarGz ? 'agy.tar.gz' : binaryName);

    let actualSha512 = '';
    try {
      const pkgRes = await fetchSafeWithRedirects(
        fetchImpl,
        manifest.url,
        DEFAULT_DOWNLOAD_TIMEOUT_MS,
        allowLocalTestUrls,
        locale
      );
      if (!pkgRes.ok || !pkgRes.response) {
        throw new Error(pkgRes.error || `HTTP ${pkgRes.status}`);
      }
      const dl = await streamResponseToFileWithSha512(pkgRes.response, payloadFile, MAX_BINARY_BYTES);
      actualSha512 = dl.sha512;
    } catch (dlErr) {
      if (!isCustomFetch && !allowLocalTestUrls && hasProxyEnv(env, platform) && isSafeAgyInstallUrl(manifest.url, false)) {
        try { unlinkSync(payloadFile); } catch { /* ignore */ }
        await runExec(
          platform === 'win32' ? 'curl.exe' : 'curl',
          [
            '-fsSL',
            '--proto', '=https',
            '--proto-redir', '=https',
            '--max-redirs', String(MAX_REDIRECT_HOPS),
            '--max-filesize', String(MAX_BINARY_BYTES),
            '-o', payloadFile,
            '--', manifest.url
          ],
          { env, timeout: DEFAULT_DOWNLOAD_TIMEOUT_MS, windowsHide: true }
        );
        actualSha512 = await computeFileSha512(payloadFile);
      } else {
        throw dlErr;
      }
    }

    if (actualSha512.toLowerCase() !== manifest.sha512) {
      return makeFailure(
        pickLocaleText(
          locale,
          'SHA-512 完整性校验未通过，已中止安装并清理临时文件',
          'SHA-512 checksum verification failed; installation aborted and staging files cleaned'
        )
      );
    }
    steps.push(
      pickLocaleText(
        locale,
        '安装包下载完成，SHA-512 校验通过',
        'Package downloaded and SHA-512 checksum verified'
      )
    );

    // 4. 若为 .tar.gz 则先审核压缩包条目防路径穿越，再安全解包提取二进制
    let readyBinaryPath = payloadFile;
    if (isTarGz) {
      const listRes = await runExec('tar', ['-tzf', payloadFile], {
        env,
        timeout: 30_000,
        windowsHide: true
      });
      const tarEntries = String(listRes.stdout || '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      for (const entry of tarEntries) {
        const cleaned = entry.replace(/^\.\//, '');
        if (!cleaned) continue;
        if (cleaned.startsWith('/') || cleaned.includes('\\') || cleaned.split('/').includes('..')) {
          throw new Error(
            pickLocaleText(
              locale,
              `安全拦截：官方归档包含非法路径条目（${entry}）`,
              `Security block: archive contains unsafe path entry (${entry})`
            )
          );
        }
      }
      const extractDir = join(stagingDir, 'extracted');
      mkdirSync(extractDir, { recursive: true });
      await runExec('tar', ['-xzf', payloadFile, '-C', extractDir], {
        env,
        timeout: 60_000,
        windowsHide: true
      });
      readyBinaryPath = resolveExtractedBinary(extractDir, locale);
      steps.push(pickLocaleText(locale, '已完成官方归档安全校验与解包', 'Verified and extracted official release archive'));
    }

    // 5. 同盘原子写入目标路径并赋予执行权限
    mkdirSync(targetDir, { recursive: true });
    const tmpTarget = join(dirname(targetPath), `.${binaryName}.${process.pid}.${randomUUID()}.tmp`);
    try {
      copyFileSync(readyBinaryPath, tmpTarget);
      if (platform !== 'win32') {
        chmodSync(tmpTarget, 0o755);
      }
      if (platform === 'darwin') {
        await runExec('xattr', ['-d', 'com.apple.quarantine', tmpTarget], {
          env,
          timeout: 5000,
          windowsHide: true
        }).catch(() => { /* 无隔离属性时忽略 */ });
      }
      renameSync(tmpTarget, targetPath);
    } catch (installErr) {
      try { unlinkSync(tmpTarget); } catch { /* ignore */ }
      throw installErr;
    }
    steps.push(
      pickLocaleText(
        locale,
        `已安装二进制至 ${targetPath}`,
        `Installed binary to ${targetPath}`
      )
    );

    // 6. 调用官方原生环境初始化（非致命，与官方 install.sh / install.ps1 保持一致）
    const setupArgs = options.targetDir ? ['install', '--dir', options.targetDir] : ['install'];
    try {
      await runExec(targetPath, setupArgs, {
        env,
        timeout: SETUP_HANDOFF_TIMEOUT_MS,
        windowsHide: true
      });
      steps.push(
        pickLocaleText(
          locale,
          '已运行官方 `agy install` 配置终端环境',
          'Configured shell environment via `agy install`'
        )
      );
    } catch {
      steps.push(
        pickLocaleText(
          locale,
          '二进制已就绪（跳过非致命 Shell PATH 配置警告，插件可直接识别）',
          'Binary ready (ignored non-fatal shell PATH setup warning; plugin detects it directly)'
        )
      );
    }

    // 7. 清除缓存并实测 --version 验证生效
    clearAgyCliCache();
    const verified = attachAgyCliInstallMeta(await probeAgyCliStatusAsync(probeOpts), {
      platform,
      arch,
      homeDir: home,
      env,
      locale,
      manifestBaseUrl: options.manifestBaseUrl
    });
    if (!verified.available) {
      return makeFailure(
        pickLocaleText(
          locale,
          `文件已写入 ${targetPath}，但验证 \`agy --version\` 未通过，请检查执行权限或在终端手动运行确认`,
          `Binary was written to ${targetPath} but \`agy --version\` verification failed; check permissions or run manually in terminal`
        )
      );
    }

    const finalVer = verified.version || manifest.version;
    steps.push(
      pickLocaleText(
        locale,
        `自检通过：${finalVer}（${verified.path || targetPath}）`,
        `Verification passed: ${finalVer} (${verified.path || targetPath})`
      )
    );

    return {
      ok: true,
      installedAtMs: Date.now(),
      alreadyInstalled: false,
      version: finalVer,
      installedPath: verified.path || targetPath,
      needsRestartForHooks: true,
      message: pickLocaleText(
        locale,
        `已成功安装 Antigravity CLI（${finalVer}），自动命名、桌宠问答与思考摘要现已可用`,
        `Successfully installed Antigravity CLI (${finalVer}); Auto Title, Mascot Quick Chat, and Thought Summary are now available`
      ),
      steps,
      manualCommand: plan.manualInstallCommand,
      agyCliStatus: verified
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    return makeFailure(rawMsg || 'unknown error');
  } finally {
    if (stagingDir) {
      try {
        rmSync(stagingDir, { recursive: true, force: true });
      } catch {
        // 忽略临时目录清理锁冲突
      }
    }
  }
}

/** 单飞防重入执行 Antigravity CLI 官方一键安装。 */
export function installOfficialAgyCli(options: InstallOfficialAgyCliOptions = {}): Promise<AgyCliInstallResult> {
  const key = `${options.platform ?? process.platform}\0${options.homeDir ?? homedir()}\0${options.targetDir ?? ''}`;
  const existing = inFlightInstalls.get(key);
  if (existing) return existing;
  const task = runInstallFlow(options).finally(() => {
    if (inFlightInstalls.get(key) === task) inFlightInstalls.delete(key);
  });
  inFlightInstalls.set(key, task);
  return task;
}
