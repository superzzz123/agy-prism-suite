// Agy Prism Suite 插件自更新核心引擎（纯 Node 22 标准库，零外部运行时依赖）
// 严格遵守合规边界：
// 1. 默认仅按 6 小时节流只读检查远端版本号（可在设置中一键关闭实现零联网），绝不静默下载或静默覆盖——所有本地更新均须由用户显式点击触发；
// 2. 绝不强杀重启 Antigravity 客户端，仅在更新后调用本机 RefreshMcpServers 热刷新并提醒用户按需重启；
// 3. 完整保护用户配置与数据目录（${PLUGIN_DATA}）及本地未提交开发代码，复制/Release 安装采用同盘 staging 原子替换与失败自动回滚。

import { createHash, randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { DEFAULT_PLUGIN_REPO_URL } from '../shared/settings.js';
import { discoverLsEndpoints } from './ls-client.js';
import type {
  PluginInstallMode,
  PluginSettings,
  PluginUpdateApplyResult,
  PluginUpdateChannel,
  PluginUpdateCheckResult,
  PluginUpdateEntry,
  PluginUpdateNotice,
  PluginUpdateState
} from '../shared/types.js';

const execFileAsync = promisify(execFile);

export const PLUGIN_NAME = 'agy-prism-suite';
export const COPY_RECEIPT_FILE = '.agy-prism-copy.json';
export const BUILD_META_FILE = 'dist/build-meta.json';

// 运行时白名单文件与目录（与 scripts/install.mjs 保持严格一致，额外纳入 CHANGELOG.md 以便本地展示更新历史）
export const UPDATE_RUNTIME_FILES = [
  'plugin.json',
  'mcp_config.json',
  'hooks.json',
  'package.json',
  'LICENSE',
  'README.md',
  'README_EN.md',
  'CHANGELOG.md'
] as const;

export const UPDATE_RUNTIME_DIRS = ['assets', 'dist', 'rules', 'sidecars', 'vendor'] as const;

const ALLOWED_DOWNLOAD_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'raw.githubusercontent.com',
  'codeload.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com'
]);

const MAX_REDIRECT_HOPS = 5;
const MAX_TEXT_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_ARCHIVE_RESPONSE_BYTES = 50 * 1024 * 1024;
const MAX_TAR_ENTRIES = 5000;
const MAX_TAR_UNCOMPRESSED_BYTES = 100 * 1024 * 1024;
const inFlightApplyMap = new Map<string, Promise<PluginUpdateApplyResult>>();
const inFlightAutoCheckMap = new Map<string, Promise<AutoUpdateCheckOutcome>>();

const GIT_ENV_SAFE = {
  GIT_TERMINAL_PROMPT: '0',
  GCM_INTERACTIVE: 'never'
};

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  webUrl: string;
  gitUrl: string;
  releasesUrl: string;
  issuesUrl: string;
}

export interface ChangelogSection {
  version: string;
  date: string;
  isUnreleased: boolean;
  body: string;
  highlights: string[];
}

export interface SelfUpdateRuntimeDeps {
  fetchImpl?: typeof fetch;
  execGit?: (args: string[], cwd?: string, timeoutMs?: number) => Promise<{ stdout: string; stderr: string }>;
  refreshLs?: (appDataDir?: string) => Promise<string[]>;
  allowLocalTestUrls?: boolean;
  appDataDir?: string;
}

/** 解析并校验 GitHub 仓库地址，统一规范化为无 .git 后缀的 HTTPS 主页链接 */
export function parseGitHubRepoUrl(rawUrl?: string): ParsedGitHubRepo {
  const cleaned = (rawUrl || DEFAULT_PLUGIN_REPO_URL).trim().replace(/\/+$/, '');
  const fallback = DEFAULT_PLUGIN_REPO_URL.replace(/\/+$/, '').replace(/\.git$/i, '');
  try {
    const u = new URL(cleaned.replace(/\.git$/i, ''));
    if (u.protocol === 'https:' && u.hostname.toLowerCase() === 'github.com') {
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && /^[A-Za-z0-9_.-]+$/.test(parts[0]) && /^[A-Za-z0-9_.-]+$/.test(parts[1])) {
        const owner = parts[0];
        const repo = parts[1].replace(/\.git$/i, '');
        const webUrl = `https://github.com/${owner}/${repo}`;
        return {
          owner,
          repo,
          webUrl,
          gitUrl: `${webUrl}.git`,
          releasesUrl: `${webUrl}/releases`,
          issuesUrl: `${webUrl}/issues`
        };
      }
    }
  } catch {
    // 非标准 URL 回退到默认仓库
  }
  const m = /github\.com\/([^/]+)\/([^/]+)/i.exec(fallback);
  const owner = m?.[1] || 'superzzz123';
  const repo = m?.[2] || 'agy-prism-suite';
  const webUrl = `https://github.com/${owner}/${repo}`;
  return {
    owner,
    repo,
    webUrl,
    gitUrl: `${webUrl}.git`,
    releasesUrl: `${webUrl}/releases`,
    issuesUrl: `${webUrl}/issues`
  };
}

/** 校验下载 URL 仅指向安全白名单主机（默认强制 HTTPS，拒绝自定义端口与嵌入式凭据） */
export function isSafeUpdateUrl(rawUrl: string, allowLocalTestUrls = false): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.username || parsed.password) return false;
    if (allowLocalTestUrls && parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')) {
      return true;
    }
    if (parsed.protocol !== 'https:' || parsed.port !== '') return false;
    return ALLOWED_DOWNLOAD_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** 解码常见 XML/HTML 实体，用于解析公开 GitHub releases.atom 摘要 */
function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

/** 解析 GitHub `releases/latest` 302 Location 头中的正式版本 Tag（强校验白名单主机与仓名防跳板伪造） */
export function parseReleaseTagFromRedirectLocation(
  location: string,
  baseUrl: string,
  repoInfo: ParsedGitHubRepo,
  allowLocalTestUrls = false
): { tag: string; version: string; releaseUrl: string } | null {
  const rawLoc = String(location || '').trim();
  if (!rawLoc) return null;
  let resolvedUrl: URL;
  try {
    resolvedUrl = new URL(rawLoc, baseUrl);
  } catch {
    return null;
  }
  if (!isSafeUpdateUrl(resolvedUrl.toString(), allowLocalTestUrls)) return null;
  const parts = resolvedUrl.pathname.split('/').filter(Boolean);
  // 形如 /<owner>/<repo>/releases/tag/<tag>
  if (
    parts.length < 5 ||
    parts[0].toLowerCase() !== repoInfo.owner.toLowerCase() ||
    parts[1].toLowerCase() !== repoInfo.repo.toLowerCase() ||
    parts[2].toLowerCase() !== 'releases' ||
    parts[3].toLowerCase() !== 'tag'
  ) {
    return null;
  }
  let tag = '';
  try {
    tag = decodeURIComponent(parts[4]).trim();
  } catch {
    tag = parts[4].trim();
  }
  if (!tag || tag.includes('/') || tag.includes('..')) return null;
  const version = normalizeVersionStr(tag);
  const parsed = parseSemver(version);
  if (!parsed || parsed.prerelease.length > 0) return null;
  return {
    tag,
    version,
    releaseUrl: `${repoInfo.releasesUrl}/tag/${encodeURIComponent(tag)}`
  };
}

/** 免 API 探测 `https://github.com/<owner>/<repo>/releases/latest` 302 跳转获取最新正式版 Tag */
export async function resolveLatestReleaseViaRedirect(
  fetchImpl: typeof fetch,
  repoInfo: ParsedGitHubRepo,
  timeoutMs = 8_000,
  allowLocalTestUrls = false
): Promise<{ tag: string; version: string; releaseUrl: string } | null> {
  const latestUrl = `${repoInfo.releasesUrl}/latest`;
  if (!isSafeUpdateUrl(latestUrl, allowLocalTestUrls)) return null;
  for (const method of ['HEAD', 'GET'] as const) {
    try {
      const resp = await fetchImpl(latestUrl, {
        method,
        headers: { 'User-Agent': 'agy-prism-suite-updater' },
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs)
      });
      const location = resp.headers?.get?.('location') || '';
      void resp.body?.cancel?.().catch(() => {});
      if (resp.status >= 300 && resp.status < 400 && location) {
        return parseReleaseTagFromRedirectLocation(location, latestUrl, repoInfo, allowLocalTestUrls);
      }
      if (resp.ok && resp.url && resp.url !== latestUrl) {
        return parseReleaseTagFromRedirectLocation(resp.url, latestUrl, repoInfo, allowLocalTestUrls);
      }
      if (method === 'HEAD' && (resp.status === 405 || resp.status === 501)) {
        continue;
      }
      return null;
    } catch {
      if (method === 'HEAD') continue;
      return null;
    }
  }
  return null;
}

/** 免 GitHub Token 解析公开 releases.atom，作为 API 403/429 限流回退数据源 */
export function parseGitHubReleasesAtom(xml: string, repoInfo: ParsedGitHubRepo): PluginUpdateEntry[] {
  const entries: PluginUpdateEntry[] = [];
  const entryRegex = /<entry\b[^>]*>([\s\S]*?)<\/entry>/gi;
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(xml)) !== null) {
    const block = match[1];
    const linkMatch = /<link\b[^>]*href=["']([^"']+)["'][^>]*>/i.exec(block);
    const idMatch = /<id>([\s\S]*?)<\/id>/i.exec(block);
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(block);
    const updatedMatch = /<updated>([\s\S]*?)<\/updated>/i.exec(block);
    const contentMatch = /<content[^>]*>([\s\S]*?)<\/content>/i.exec(block);

    const rawUrl = decodeXmlEntities(linkMatch?.[1] || '').trim();
    const tagFromUrl = /\/releases\/tag\/([^/?#]+)/i.exec(rawUrl)?.[1];
    const tagFromId = /\/([^/\s<]+)$/.exec(decodeXmlEntities(idMatch?.[1] || '').trim())?.[1];
    const rawTag = tagFromUrl || tagFromId || '';
    let tag = '';
    try {
      tag = decodeURIComponent(rawTag).trim();
    } catch {
      tag = rawTag.trim();
    }
    if (!tag) continue;

    const version = normalizeVersionStr(tag);
    const parsedSemver = parseSemver(version);
    if (!parsedSemver || parsedSemver.prerelease.length > 0) continue;

    const rawContent = decodeXmlEntities(contentMatch?.[1] || '');
    const body = rawContent
      .replace(/<\/(?:p|div|li|h[1-6]|br)>/gi, '\n')
      .replace(/<li[^>]*>/gi, '- ')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    entries.push({
      version,
      tag,
      title: decodeXmlEntities(titleMatch?.[1] || tag).trim() || tag,
      publishedAt: (updatedMatch?.[1] || '').trim(),
      body,
      highlights: extractHighlightsFromMarkdown(body),
      url: rawUrl || `${repoInfo.releasesUrl}/tag/${encodeURIComponent(tag)}`,
      source: 'github-release'
    });
  }
  entries.sort((a, b) => compareSemver(b.version, a.version));
  return entries;
}

/** 过滤工作台自更新目录树中的隐藏垃圾、字节码缓存与临时文件（对齐 agy plugin validate） */
function shouldSkipRuntimeTreeEntry(entryName: string): boolean {
  return !entryName || entryName.startsWith('.') || entryName === '__pycache__' || entryName.endsWith('.pyc') || entryName.endsWith('.tmp');
}

/** 安全递归复制目录树（规避 Windows 非 ASCII 路径下 cpSync 的已知异常、过滤隐藏缓存并拒绝符号链接） */
function copyTreeSafe(src: string, dst: string): void {
  const st = lstatSync(src);
  if (st.isSymbolicLink()) {
    throw new Error(`Refusing to copy symlink: ${src}`);
  }
  if (st.isDirectory()) {
    mkdirSync(dst, { recursive: true });
    for (const entry of readdirSync(src)) {
      if (shouldSkipRuntimeTreeEntry(entry)) continue;
      copyTreeSafe(join(src, entry), join(dst, entry));
    }
    return;
  }
  if (st.isFile()) {
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(src, dst);
  }
}

/** 安全递归删除目录树（规避 Windows 非 ASCII 路径下 rmSync 的已知异常） */
function removeTreeSafe(targetPath: string): void {
  let st;
  try {
    st = lstatSync(targetPath);
  } catch {
    return;
  }
  if (st.isSymbolicLink() || st.isFile()) {
    unlinkSync(targetPath);
    return;
  }
  if (st.isDirectory()) {
    for (const entry of readdirSync(targetPath)) {
      removeTreeSafe(join(targetPath, entry));
    }
    rmdirSync(targetPath);
  }
}

export function normalizeVersionStr(raw: string): string {
  return String(raw || '').trim().replace(/^v/i, '');
}

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

function parseSemver(raw: string): ParsedSemver | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(String(raw || '').trim());
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split('.').filter(Boolean) : []
  };
}

export function parseSemverTuple(raw: string): [number, number, number] | null {
  const parsed = parseSemver(raw);
  return parsed ? [parsed.major, parsed.minor, parsed.patch] : null;
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return normalizeVersionStr(a).localeCompare(normalizeVersionStr(b));
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  if (pa.patch !== pb.patch) return pa.patch - pb.patch;
  // SemVer 2.0.0：无预发布标识的正式版高于同号预发布版
  const aPre = pa.prerelease;
  const bPre = pb.prerelease;
  if (aPre.length === 0 && bPre.length === 0) return 0;
  if (aPre.length === 0) return 1;
  if (bPre.length === 0) return -1;
  const len = Math.min(aPre.length, bPre.length);
  for (let i = 0; i < len; i++) {
    const ai = aPre[i];
    const bi = bPre[i];
    if (ai === bi) continue;
    const aNum = /^\d+$/.test(ai);
    const bNum = /^\d+$/.test(bi);
    if (aNum && bNum) return Number(ai) - Number(bi);
    if (aNum) return -1;
    if (bNum) return 1;
    return ai < bi ? -1 : 1;
  }
  return aPre.length - bPre.length;
}

/** 从 Markdown 更新正文抽取精简可读的要点列表（保留分类前缀，过滤空行与 HTML 注释） */
export function extractHighlightsFromMarkdown(markdown: string, maxItems = 14): string[] {
  const stripped = String(markdown || '').replace(/<!--[\s\S]*?-->/g, '');
  const lines = stripped.split(/\r?\n/);
  const items: string[] = [];
  let currentGroup = '';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const h3 = /^###\s+(.+)$/.exec(line);
    if (h3) {
      currentGroup = h3[1].trim();
      continue;
    }
    const bullet = /^[-*+]\s+(.+)$/.exec(line);
    if (bullet) {
      const content = bullet[1]
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .trim();
      if (!content || /^(暂无|none|n\/a|待补充)$/i.test(content)) continue;
      items.push(currentGroup ? `[${currentGroup}] ${content}` : content);
      if (items.length >= maxItems) break;
    }
  }

  if (items.length === 0) {
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#') || line.startsWith('>')) continue;
      items.push(line.slice(0, 160));
      if (items.length >= 4) break;
    }
  }
  return items;
}

/** 解析 Keep a Changelog 风格 Markdown，按版本号切分章节与要点 */
export function parseChangelogMarkdown(markdown: string): ChangelogSection[] {
  const cleaned = String(markdown || '').replace(/\r\n/g, '\n');
  const headingRe = /^##\s+\[?([^\]\n]+?)\]?(?:\s*[-–—]\s*(\d{4}-\d{2}-\d{2}))?\s*$/gm;
  const matches: Array<{ version: string; date: string; start: number; bodyStart: number }> = [];

  let m: RegExpExecArray | null;
  while ((m = headingRe.exec(cleaned)) !== null) {
    matches.push({
      version: m[1].trim(),
      date: (m[2] || '').trim(),
      start: m.index,
      bodyStart: headingRe.lastIndex
    });
  }

  const sections: ChangelogSection[] = [];
  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const nextStart = i + 1 < matches.length ? matches[i + 1].start : cleaned.length;
    const rawBody = cleaned.slice(cur.bodyStart, nextStart).replace(/<!--[\s\S]*?-->/g, '').trim();
    const isUnreleased = /^unreleased$/i.test(cur.version) || cur.version === '待发布';
    const normVer = isUnreleased ? 'Unreleased' : normalizeVersionStr(cur.version);
    sections.push({
      version: normVer,
      date: cur.date,
      isUnreleased,
      body: rawBody,
      highlights: extractHighlightsFromMarkdown(rawBody)
    });
  }
  return sections;
}

function defaultExecGit(args: string[], cwd?: string, timeoutMs = 15_000): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync('git', args, {
    cwd,
    timeout: timeoutMs,
    maxBuffer: 4_000_000,
    env: { ...process.env, ...GIT_ENV_SAFE },
    windowsHide: true
  });
}

function readJsonSafe<T>(filePath: string): T | null {
  try {
    if (!existsSync(filePath)) return null;
    return JSON.parse(readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

export function readInstalledPluginVersion(pluginRoot: string): string {
  const manifest = readJsonSafe<{ version?: string }>(join(pluginRoot, 'plugin.json'));
  if (manifest?.version && typeof manifest.version === 'string' && manifest.version.trim()) {
    return normalizeVersionStr(manifest.version);
  }
  const pkg = readJsonSafe<{ version?: string }>(join(pluginRoot, 'package.json'));
  if (pkg?.version && typeof pkg.version === 'string' && pkg.version.trim()) {
    return normalizeVersionStr(pkg.version);
  }
  return '0.3.0';
}

function readGitDirInfoSync(repoDir: string): { commit: string; branch: string } {
  const gitPath = join(repoDir, '.git');
  if (!existsSync(gitPath)) return { commit: '', branch: '' };
  try {
    let gitDir = gitPath;
    if (lstatSync(gitPath).isFile()) {
      const ptr = readFileSync(gitPath, 'utf8').trim();
      const matched = /^gitdir:\s*(.+)$/i.exec(ptr);
      if (matched) gitDir = resolve(repoDir, matched[1].trim());
    }
    const headRaw = readFileSync(join(gitDir, 'HEAD'), 'utf8').trim();
    if (headRaw.startsWith('ref:')) {
      const refName = headRaw.slice(4).trim();
      const branch = refName.startsWith('refs/heads/') ? refName.slice('refs/heads/'.length) : refName;
      const looseRefPath = join(gitDir, refName);
      if (existsSync(looseRefPath)) {
        return { commit: readFileSync(looseRefPath, 'utf8').trim(), branch };
      }
      const packedPath = join(gitDir, 'packed-refs');
      if (existsSync(packedPath)) {
        const lines = readFileSync(packedPath, 'utf8').split(/\r?\n/);
        for (const line of lines) {
          if (!line || line.startsWith('#') || line.startsWith('^')) continue;
          const [hash, name] = line.trim().split(/\s+/);
          if (name === refName && hash) return { commit: hash, branch };
        }
      }
      return { commit: '', branch };
    }
    return { commit: /^[0-9a-f]{7,40}$/i.test(headRaw) ? headRaw : '', branch: 'detached' };
  } catch {
    return { commit: '', branch: '' };
  }
}

function readLocalChangelogPreview(pluginRoot: string, currentVersion: string): string[] {
  const clPath = join(pluginRoot, 'CHANGELOG.md');
  if (!existsSync(clPath)) return [];
  try {
    const sections = parseChangelogMarkdown(readFileSync(clPath, 'utf8'));
    const exact = sections.find((sec) => !sec.isUnreleased && sec.version === currentVersion && sec.highlights.length > 0);
    if (exact) return exact.highlights.slice(0, 6);
    const first = sections.find((sec) => sec.highlights.length > 0);
    return first ? first.highlights.slice(0, 6) : [];
  } catch {
    return [];
  }
}

/** 100% 纯本地只读探测当前插件版本、安装方式与更新能力（绝不发起任何网络请求） */
export function readPluginUpdateState(
  pluginRoot: string,
  settings?: PluginSettings
): PluginUpdateState {
  const repoInfo = parseGitHubRepoUrl(settings?.updates?.repoUrl || DEFAULT_PLUGIN_REPO_URL);
  const channel: PluginUpdateChannel = settings?.updates?.channel === 'main' ? 'main' : 'release';
  const currentVersion = readInstalledPluginVersion(pluginRoot);

  let resolvedRoot = pluginRoot;
  try {
    resolvedRoot = realpathSync(pluginRoot);
  } catch {
    resolvedRoot = pluginRoot;
  }

  const receipt = readJsonSafe<{ mode?: string; sourceRoot?: string; commit?: string; version?: string }>(
    join(pluginRoot, COPY_RECEIPT_FILE)
  );
  const buildMeta = readJsonSafe<{ version?: string; commit?: string; builtAt?: string }>(
    join(pluginRoot, BUILD_META_FILE)
  );

  let installMode: PluginInstallMode = 'unknown';
  let sourceRoot = '';
  let gitDirForMeta = '';

  if (receipt) {
    if (receipt.mode === 'release') {
      installMode = 'release-copy';
    } else if (receipt.sourceRoot && existsSync(join(receipt.sourceRoot, '.git'))) {
      installMode = 'git-copy';
      sourceRoot = receipt.sourceRoot;
      gitDirForMeta = receipt.sourceRoot;
    } else {
      installMode = 'release-copy';
      sourceRoot = receipt.sourceRoot || '';
    }
  } else if (existsSync(join(resolvedRoot, '.git'))) {
    installMode = 'git-link';
    sourceRoot = resolvedRoot;
    gitDirForMeta = resolvedRoot;
  } else if (existsSync(join(pluginRoot, 'plugin.json'))) {
    installMode = 'release-copy';
  }

  const gitMeta = gitDirForMeta ? readGitDirInfoSync(gitDirForMeta) : { commit: '', branch: '' };
  const currentCommit = gitMeta.commit || receipt?.commit || buildMeta?.commit || '';
  const gitBranch = gitMeta.branch || '';

  return {
    currentVersion,
    currentCommit,
    repoUrl: repoInfo.webUrl,
    releasesUrl: repoInfo.releasesUrl,
    issuesUrl: repoInfo.issuesUrl,
    channel,
    installMode,
    pluginRoot,
    sourceRoot,
    gitDirty: false,
    gitBranch,
    canOneClickUpdate: installMode !== 'unknown',
    blockReason: installMode === 'unknown' ? '未识别到有效的插件安装目录' : undefined,
    localChangelogPreview: readLocalChangelogPreview(pluginRoot, currentVersion)
  };
}

async function inspectGitDirtyStatus(
  repoDir: string,
  execGit: NonNullable<SelfUpdateRuntimeDeps['execGit']>
): Promise<{ dirty: boolean; count: number }> {
  if (!repoDir || !existsSync(join(repoDir, '.git'))) return { dirty: false, count: 0 };
  try {
    const { stdout } = await execGit(['status', '--porcelain'], repoDir, 5000);
    const lines = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    return { dirty: lines.length > 0, count: lines.length };
  } catch {
    return { dirty: false, count: 0 };
  }
}

async function resolveOriginDefaultBranch(
  repoDir: string,
  execGit: NonNullable<SelfUpdateRuntimeDeps['execGit']>
): Promise<'main' | 'master'> {
  try {
    await execGit(['rev-parse', '--verify', '-q', 'refs/remotes/origin/main'], repoDir, 5000);
    return 'main';
  } catch {
    try {
      await execGit(['rev-parse', '--verify', '-q', 'refs/remotes/origin/master'], repoDir, 5000);
      return 'master';
    } catch {
      return 'main';
    }
  }
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseApiItem {
  tag_name?: string;
  name?: string;
  body?: string;
  draft?: boolean;
  prerelease?: boolean;
  published_at?: string;
  html_url?: string;
  target_commitish?: string;
  assets?: GitHubReleaseAsset[];
}

interface GitHubCommitApiItem {
  sha?: string;
  html_url?: string;
  commit?: {
    message?: string;
    author?: { date?: string };
    committer?: { date?: string };
  };
}

async function readResponseBufferLimited(resp: Response, maxBytes: number): Promise<Buffer> {
  const clHeader = resp.headers?.get?.('content-length');
  if (clHeader) {
    const expected = Number(clHeader);
    if (Number.isFinite(expected) && expected > maxBytes) {
      throw new Error(`响应体超过体积上限（${expected} > ${maxBytes} 字节）`);
    }
  }
  if (!resp.body || typeof resp.body.getReader !== 'function') {
    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.length > maxBytes) {
      throw new Error(`响应体超过体积上限（${buf.length} > ${maxBytes} 字节）`);
    }
    return buf;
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
        throw new Error(`响应体超过体积上限（>${maxBytes} 字节）`);
      }
      chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

/** 强制逐跳校验白名单的受控 HTTP GET（防止重定向跳转到非受信主机） */
async function fetchSafeWithRedirects(
  fetchImpl: typeof fetch,
  rawUrl: string,
  headers: Record<string, string>,
  timeoutMs: number,
  allowLocalTestUrls = false
): Promise<{ ok: boolean; status: number; response?: Response; error?: string }> {
  let currentUrl = rawUrl;
  const deadline = Date.now() + timeoutMs;
  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    if (!isSafeUpdateUrl(currentUrl, allowLocalTestUrls)) {
      return { ok: false, status: 0, error: `安全拦截：下载地址不在白名单范围内（${currentUrl}）` };
    }
    const remainingMs = Math.max(1000, deadline - Date.now());
    const resp = await fetchImpl(currentUrl, {
      method: 'GET',
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(remainingMs)
    });
    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers?.get?.('location');
      void resp.body?.cancel?.().catch(() => {});
      if (!location) {
        return { ok: false, status: resp.status, error: `HTTP ${resp.status} 缺少重定向目标` };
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
  return { ok: false, status: 0, error: `安全拦截：重定向次数超过上限（${MAX_REDIRECT_HOPS} 次）` };
}

async function fetchJsonWithTimeout<T>(
  fetchImpl: typeof fetch,
  url: string,
  timeoutMs = 12_000,
  allowLocalTestUrls = false
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  try {
    const res = await fetchSafeWithRedirects(
      fetchImpl,
      url,
      {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'agy-prism-suite-updater'
      },
      timeoutMs,
      allowLocalTestUrls
    );
    if (!res.ok || !res.response) {
      return { ok: false, status: res.status, error: res.error };
    }
    const buf = await readResponseBufferLimited(res.response, MAX_TEXT_RESPONSE_BYTES);
    const data = JSON.parse(buf.toString('utf8')) as T;
    return { ok: true, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : String(err) };
  }
}

async function fetchTextWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  timeoutMs = 12_000,
  allowLocalTestUrls = false
): Promise<{ ok: boolean; status: number; text?: string; error?: string }> {
  try {
    const res = await fetchSafeWithRedirects(
      fetchImpl,
      url,
      { 'User-Agent': 'agy-prism-suite-updater' },
      timeoutMs,
      allowLocalTestUrls
    );
    if (!res.ok || !res.response) {
      return { ok: false, status: res.status, error: res.error };
    }
    const buf = await readResponseBufferLimited(res.response, MAX_TEXT_RESPONSE_BYTES);
    return { ok: true, status: res.status, text: buf.toString('utf8') };
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : String(err) };
  }
}

function pickReleaseAssets(assets: GitHubReleaseAsset[] | undefined): { assetUrl?: string; checksumUrl?: string } {
  const list = Array.isArray(assets) ? assets : [];
  const tarAsset =
    list.find((a) => typeof a.name === 'string' && /runtime\.tar\.gz$/i.test(a.name)) ||
    list.find((a) => typeof a.name === 'string' && /\.tar\.gz$/i.test(a.name));
  const checksumAsset = list.find((a) => typeof a.name === 'string' && /sha256/i.test(a.name));
  return {
    assetUrl: tarAsset?.browser_download_url || undefined,
    checksumUrl: checksumAsset?.browser_download_url || undefined
  };
}

function summarizeEntriesMarkdown(entries: PluginUpdateEntry[]): string {
  if (entries.length === 0) return '';
  return entries
    .map((entry) => {
      const head = `### ${entry.title || entry.tag}${entry.publishedAt ? ` (${entry.publishedAt.slice(0, 10)})` : ''}`;
      if (entry.highlights.length > 0) {
        return `${head}\n${entry.highlights.map((h) => `- ${h}`).join('\n')}`;
      }
      return entry.body ? `${head}\n${entry.body}` : head;
    })
    .join('\n\n');
}

function buildEntriesFromCommits(
  commits: GitHubCommitApiItem[],
  repoInfo: ParsedGitHubRepo,
  latestCommit: string
): PluginUpdateEntry[] {
  const lines = commits
    .slice(0, 25)
    .map((c) => {
      const shortSha = (c.sha || '').slice(0, 7);
      const firstLine = (c.commit?.message || '').split(/\r?\n/)[0]?.trim() || '';
      if (!firstLine) return '';
      return shortSha ? `${firstLine} (${shortSha})` : firstLine;
    })
    .filter(Boolean);
  if (lines.length === 0) return [];
  const latestDate = commits[0]?.commit?.committer?.date || commits[0]?.commit?.author?.date || '';
  return [
    {
      version: `main@${latestCommit.slice(0, 7)}`,
      tag: 'main',
      title: `main 分支最新提交 (${lines.length})`,
      publishedAt: latestDate,
      body: lines.map((l) => `- ${l}`).join('\n'),
      highlights: lines,
      url: `${repoInfo.webUrl}/commits/main`,
      source: 'git-commits'
    }
  ];
}

async function resolveRemoteViaGitLsRemote(
  gitUrl: string,
  channel: PluginUpdateChannel,
  execGit: NonNullable<SelfUpdateRuntimeDeps['execGit']>
): Promise<{ version: string; tag: string; commit: string } | null> {
  try {
    const { stdout } = await execGit(['ls-remote', '--tags', '--heads', gitUrl], undefined, 15_000);
    const heads = new Map<string, string>();
    const tags = new Map<string, string>();
    const peeled = new Map<string, string>();
    for (const line of stdout.split(/\r?\n/)) {
      const [hash, ref] = line.trim().split(/\s+/);
      if (!hash || !ref) continue;
      if (ref.startsWith('refs/heads/')) {
        heads.set(ref.slice('refs/heads/'.length), hash);
      } else if (ref.startsWith('refs/tags/')) {
        const name = ref.slice('refs/tags/'.length);
        if (name.endsWith('^{}')) peeled.set(name.slice(0, -3), hash);
        else tags.set(name, hash);
      }
    }
    if (channel === 'release') {
      const semverTags = Array.from(tags.keys()).filter((t) => {
        const parsed = parseSemver(t);
        return parsed !== null && parsed.prerelease.length === 0;
      });
      semverTags.sort((a, b) => compareSemver(a, b));
      const latestTag = semverTags[semverTags.length - 1];
      if (latestTag) {
        return {
          version: normalizeVersionStr(latestTag),
          tag: latestTag,
          commit: peeled.get(latestTag) || tags.get(latestTag) || ''
        };
      }
    }
    const mainHash = heads.get('main') || heads.get('master') || '';
    const branch = heads.has('main') ? 'main' : 'master';
    if (!mainHash) return null;
    return {
      version: `${branch}@${mainHash.slice(0, 7)}`,
      tag: branch,
      commit: mainHash
    };
  } catch {
    return null;
  }
}

/** 手动检查远端更新并汇总结构化更新内容（支持 GitHub Release 正式版与 main 开发版双通道） */
export async function checkPluginUpdate(
  pluginRoot: string,
  options?: {
    channel?: PluginUpdateChannel;
    repoUrl?: string;
    settings?: PluginSettings;
    deps?: SelfUpdateRuntimeDeps;
  }
): Promise<PluginUpdateCheckResult> {
  const fetchImpl = options?.deps?.fetchImpl ?? globalThis.fetch;
  const execGit = options?.deps?.execGit ?? defaultExecGit;
  const local = readPluginUpdateState(pluginRoot, options?.settings);
  const repoInfo = parseGitHubRepoUrl(options?.repoUrl || options?.settings?.updates?.repoUrl || local.repoUrl);
  const channel: PluginUpdateChannel = options?.channel || local.channel || 'release';
  const checkedAtMs = Date.now();

  // 实时核验 Git 工作树是否干净，保护开发者未提交代码
  const dirtyStatus = local.installMode === 'git-link'
    ? await inspectGitDirtyStatus(local.sourceRoot, execGit)
    : { dirty: false, count: 0 };
  const gitDirty = dirtyStatus.dirty;
  const gitDirtyCount = dirtyStatus.count;
  const canForceUpdate = local.installMode !== 'unknown';
  const canOneClickUpdate = local.installMode !== 'unknown' && !gitDirty;
  const blockReason = gitDirty
    ? `当前本地仓库存在 ${gitDirtyCount} 项未提交改动，为防止覆盖已暂停普通一键更新；你可以先提交/暂存本地修改，或点击「强制更新」（将自动 stash 备份未提交改动后同步远端版本）。`
    : local.blockReason;

  const baseFail = (error: string): PluginUpdateCheckResult => ({
    ok: false,
    checkedAtMs,
    channel,
    repoUrl: repoInfo.webUrl,
    currentVersion: local.currentVersion,
    currentCommit: local.currentCommit,
    latestVersion: local.currentVersion,
    latestTag: `v${local.currentVersion}`,
    latestCommit: local.currentCommit,
    hasUpdate: false,
    aheadCount: 0,
    installMode: local.installMode,
    gitDirty,
    gitDirtyCount,
    canOneClickUpdate,
    canForceUpdate,
    blockReason,
    notesSource: 'none',
    entries: [],
    summaryMarkdown: '',
    releaseUrl: repoInfo.releasesUrl,
    error
  });

  try {
    const apiBase = `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}`;
    const rawBase = `https://raw.githubusercontent.com/${repoInfo.owner}/${repoInfo.repo}`;

    // 1. 正式版通道：优先读取 GitHub Releases，跨版本聚合更新日志；若尚未发正式版则回退至 main 预览
    if (channel === 'release') {
      const relRes = await fetchJsonWithTimeout<GitHubReleaseApiItem[]>(fetchImpl, `${apiBase}/releases?per_page=10`);
      if (relRes.ok && Array.isArray(relRes.data)) {
        const stableReleases = relRes.data.filter((r) => !r.draft && !r.prerelease && r.tag_name);
        if (stableReleases.length > 0) {
          stableReleases.sort((a, b) => compareSemver(String(b.tag_name || ''), String(a.tag_name || '')));
          const latest = stableReleases[0];
          const latestTag = String(latest.tag_name || '').trim();
          const latestVersion = normalizeVersionStr(latestTag);
          const hasUpdate = compareSemver(latestVersion, local.currentVersion) > 0;
          const assets = pickReleaseAssets(latest.assets);

          // 汇总所有高于当前版本的 Release 更新说明；若已是最新则展示当前最新 Release 摘要
          const targetReleases = hasUpdate
            ? stableReleases.filter((r) => compareSemver(normalizeVersionStr(String(r.tag_name || '')), local.currentVersion) > 0)
            : [latest];

          // 如果任意目标 Release 正文为空，尝试从最新 tag 的 CHANGELOG.md 补充
          let remoteChangelogSections: ChangelogSection[] | null = null;
          if (targetReleases.some((r) => !String(r.body || '').trim())) {
            const clRes = await fetchTextWithTimeout(fetchImpl, `${rawBase}/${encodeURIComponent(latestTag)}/CHANGELOG.md`);
            if (clRes.ok && clRes.text) {
              remoteChangelogSections = parseChangelogMarkdown(clRes.text);
            }
          }

          const entries: PluginUpdateEntry[] = targetReleases.map((r) => {
            const tag = String(r.tag_name || '').trim();
            const ver = normalizeVersionStr(tag);
            let body = String(r.body || '').trim();
            let source: PluginUpdateEntry['source'] = 'github-release';
            if (!body && remoteChangelogSections) {
              const matched = remoteChangelogSections.find((sec) => !sec.isUnreleased && sec.version === ver);
              if (matched?.body) {
                body = matched.body;
                source = 'changelog';
              }
            }
            const highlights = extractHighlightsFromMarkdown(body);
            return {
              version: ver,
              tag,
              title: String(r.name || tag).trim(),
              publishedAt: String(r.published_at || ''),
              body,
              highlights,
              url: String(r.html_url || `${repoInfo.releasesUrl}/tag/${encodeURIComponent(tag)}`),
              source
            };
          });

          return {
            ok: true,
            checkedAtMs,
            channel,
            repoUrl: repoInfo.webUrl,
            currentVersion: local.currentVersion,
            currentCommit: local.currentCommit,
            latestVersion,
            latestTag,
            latestCommit: String(latest.target_commitish || ''),
            hasUpdate,
            aheadCount: hasUpdate ? targetReleases.length : 0,
            installMode: local.installMode,
            gitDirty,
            gitDirtyCount,
            canOneClickUpdate,
            canForceUpdate,
            blockReason,
            notesSource: entries.some((e) => e.source === 'github-release') ? 'github-release' : entries.length > 0 ? 'changelog' : 'none',
            entries,
            summaryMarkdown: summarizeEntriesMarkdown(entries),
            releaseUrl: String(latest.html_url || repoInfo.releasesUrl),
            assetUrl: assets.assetUrl,
            checksumUrl: assets.checksumUrl
          };
        }

        // 仓库尚未发布任何 GitHub Release：优雅回退查看 main 最新提交与远端 CHANGELOG.md
        const mainFallback = await checkMainBranchUpdate({
          fetchImpl,
          execGit,
          apiBase,
          rawBase,
          repoInfo,
          local,
          checkedAtMs,
          gitDirty,
          gitDirtyCount,
          canOneClickUpdate,
          canForceUpdate,
          blockReason,
          reportedChannel: 'release',
          noReleaseFallbackNote: '仓库尚未发布正式 GitHub Release，已自动展示 main 分支最新变更。'
        });
        return mainFallback;
      }

      // GitHub API 遇 403/429 限流或故障时，先免 Token 回退公开 releases.atom，再走 releases/latest 302 重定向，最后兜底 git ls-remote
      const atomRes = await fetchTextWithTimeout(fetchImpl, `${repoInfo.webUrl}/releases.atom`);
      if (atomRes.ok && atomRes.text) {
        const atomEntries = parseGitHubReleasesAtom(atomRes.text, repoInfo);
        if (atomEntries.length > 0) {
          const latestAtom = atomEntries[0];
          const hasUpdate = compareSemver(latestAtom.version, local.currentVersion) > 0;
          const targetEntries = hasUpdate
            ? atomEntries.filter((e) => compareSemver(e.version, local.currentVersion) > 0)
            : [latestAtom];
          const expectedAssetName = `${PLUGIN_NAME}-v${latestAtom.version}-runtime.tar.gz`;
          const assetUrl = `${repoInfo.releasesUrl}/download/${encodeURIComponent(latestAtom.tag)}/${expectedAssetName}`;
          const checksumUrl = `${repoInfo.releasesUrl}/download/${encodeURIComponent(latestAtom.tag)}/SHA256SUMS.txt`;
          return {
            ok: true,
            checkedAtMs,
            channel,
            repoUrl: repoInfo.webUrl,
            currentVersion: local.currentVersion,
            currentCommit: local.currentCommit,
            latestVersion: latestAtom.version,
            latestTag: latestAtom.tag,
            latestCommit: '',
            hasUpdate,
            aheadCount: hasUpdate ? targetEntries.length : 0,
            installMode: local.installMode,
            gitDirty,
            gitDirtyCount,
            canOneClickUpdate,
            canForceUpdate,
            blockReason,
            notesSource: 'github-release',
            entries: targetEntries,
            summaryMarkdown: summarizeEntriesMarkdown(targetEntries),
            releaseUrl: latestAtom.url,
            assetUrl,
            checksumUrl,
            fallbackNotice: 'GitHub API 暂时受限，已自动回退至公开 releases.atom 获取版本信息。'
          };
        }
      }

      // releases.atom 不可用或为空时，通过免 API 限流的 releases/latest 302 跳转 + raw CHANGELOG.md 轻量探测
      const redirectTarget = await resolveLatestReleaseViaRedirect(
        fetchImpl,
        repoInfo,
        8_000,
        Boolean(options?.deps?.allowLocalTestUrls)
      );
      if (redirectTarget) {
        const hasUpdate = compareSemver(redirectTarget.version, local.currentVersion) > 0;
        const clRes = await fetchTextWithTimeout(
          fetchImpl,
          `${rawBase}/${encodeURIComponent(redirectTarget.tag)}/CHANGELOG.md`,
          12_000,
          Boolean(options?.deps?.allowLocalTestUrls)
        );
        const entries: PluginUpdateEntry[] = [];
        if (clRes.ok && clRes.text) {
          const secs = parseChangelogMarkdown(clRes.text);
          const picked = secs.filter(
            (s) => !s.isUnreleased && (hasUpdate ? compareSemver(s.version, local.currentVersion) > 0 : s.version === redirectTarget.version)
          );
          for (const sec of picked.slice(0, 5)) {
            entries.push({
              version: sec.version,
              tag: `v${sec.version}`,
              title: `v${sec.version}`,
              publishedAt: sec.date,
              body: sec.body,
              highlights: sec.highlights,
              url: redirectTarget.releaseUrl,
              source: 'changelog'
            });
          }
        }
        const expectedAssetName = `${PLUGIN_NAME}-v${redirectTarget.version}-runtime.tar.gz`;
        const assetUrl = `${repoInfo.releasesUrl}/download/${encodeURIComponent(redirectTarget.tag)}/${expectedAssetName}`;
        const checksumUrl = `${repoInfo.releasesUrl}/download/${encodeURIComponent(redirectTarget.tag)}/SHA256SUMS.txt`;
        return {
          ok: true,
          checkedAtMs,
          channel,
          repoUrl: repoInfo.webUrl,
          currentVersion: local.currentVersion,
          currentCommit: local.currentCommit,
          latestVersion: redirectTarget.version,
          latestTag: redirectTarget.tag,
          latestCommit: '',
          hasUpdate,
          aheadCount: hasUpdate ? Math.max(1, entries.length) : 0,
          installMode: local.installMode,
          gitDirty,
          gitDirtyCount,
          canOneClickUpdate,
          canForceUpdate,
          blockReason,
          notesSource: entries.length > 0 ? 'changelog' : 'none',
          entries,
          summaryMarkdown: summarizeEntriesMarkdown(entries),
          releaseUrl: redirectTarget.releaseUrl,
          assetUrl,
          checksumUrl,
          fallbackNotice: 'GitHub API 暂时受限，已自动回退至 releases/latest 重定向通道获取最新版本。'
        };
      }

      // releases.atom 与 releases/latest 均不可用时，最后兜底通过 git ls-remote + raw CHANGELOG.md 降级校验
      const lsTarget = await resolveRemoteViaGitLsRemote(repoInfo.gitUrl, 'release', execGit);
      if (lsTarget) {
        const isSemverTag = parseSemverTuple(lsTarget.tag) !== null;
        const hasUpdate = isSemverTag
          ? compareSemver(lsTarget.version, local.currentVersion) > 0
          : Boolean(local.currentCommit && lsTarget.commit && local.currentCommit !== lsTarget.commit);
        const clRes = await fetchTextWithTimeout(fetchImpl, `${rawBase}/${encodeURIComponent(lsTarget.tag)}/CHANGELOG.md`);
        const entries: PluginUpdateEntry[] = [];
        if (clRes.ok && clRes.text) {
          const secs = parseChangelogMarkdown(clRes.text);
          const picked = isSemverTag
            ? secs.filter((s) => !s.isUnreleased && (hasUpdate ? compareSemver(s.version, local.currentVersion) > 0 : s.version === lsTarget.version))
            : secs.filter((s) => s.isUnreleased && s.highlights.length > 0);
          for (const sec of picked.slice(0, 5)) {
            entries.push({
              version: sec.version,
              tag: sec.isUnreleased ? 'main' : `v${sec.version}`,
              title: sec.isUnreleased ? '待发布更新 (CHANGELOG)' : `v${sec.version}`,
              publishedAt: sec.date,
              body: sec.body,
              highlights: sec.highlights,
              url: repoInfo.releasesUrl,
              source: 'changelog'
            });
          }
        }
        const lsAssetName = isSemverTag ? `${PLUGIN_NAME}-v${lsTarget.version}-runtime.tar.gz` : '';
        const lsAssetUrl = isSemverTag
          ? `${repoInfo.releasesUrl}/download/${encodeURIComponent(lsTarget.tag)}/${lsAssetName}`
          : undefined;
        const lsChecksumUrl = isSemverTag
          ? `${repoInfo.releasesUrl}/download/${encodeURIComponent(lsTarget.tag)}/SHA256SUMS.txt`
          : undefined;
        return {
          ok: true,
          checkedAtMs,
          channel,
          repoUrl: repoInfo.webUrl,
          currentVersion: local.currentVersion,
          currentCommit: local.currentCommit,
          latestVersion: lsTarget.version,
          latestTag: lsTarget.tag,
          latestCommit: lsTarget.commit,
          hasUpdate,
          aheadCount: hasUpdate ? 1 : 0,
          installMode: local.installMode,
          gitDirty,
          gitDirtyCount,
          canOneClickUpdate,
          canForceUpdate,
          blockReason,
          notesSource: entries.length > 0 ? 'changelog' : 'none',
          entries,
          summaryMarkdown: summarizeEntriesMarkdown(entries),
          releaseUrl: isSemverTag ? `${repoInfo.releasesUrl}/tag/${encodeURIComponent(lsTarget.tag)}` : repoInfo.webUrl,
          assetUrl: lsAssetUrl,
          checksumUrl: lsChecksumUrl,
          fallbackNotice: `GitHub API 暂不可用（${relRes.error || '限流'}），已通过只读 Git 与 CHANGELOG 完成校验。`
        };
      }
      return baseFail(relRes.error || '无法连接 GitHub 检查更新');
    }

    // 2. main 开发版通道
    return await checkMainBranchUpdate({
      fetchImpl,
      execGit,
      apiBase,
      rawBase,
      repoInfo,
      local,
      checkedAtMs,
      gitDirty,
      gitDirtyCount,
      canOneClickUpdate,
      canForceUpdate,
      blockReason,
      reportedChannel: 'main'
    });
  } catch (err) {
    return baseFail(err instanceof Error ? err.message : String(err));
  }
}

async function checkMainBranchUpdate(params: {
  fetchImpl: typeof fetch;
  execGit: NonNullable<SelfUpdateRuntimeDeps['execGit']>;
  apiBase: string;
  rawBase: string;
  repoInfo: ParsedGitHubRepo;
  local: PluginUpdateState;
  checkedAtMs: number;
  gitDirty: boolean;
  gitDirtyCount: number;
  canOneClickUpdate: boolean;
  canForceUpdate: boolean;
  blockReason?: string;
  reportedChannel: PluginUpdateChannel;
  noReleaseFallbackNote?: string;
}): Promise<PluginUpdateCheckResult> {
  const {
    fetchImpl,
    execGit,
    apiBase,
    rawBase,
    repoInfo,
    local,
    checkedAtMs,
    gitDirty,
    gitDirtyCount,
    canOneClickUpdate,
    canForceUpdate,
    blockReason,
    reportedChannel,
    noReleaseFallbackNote
  } = params;

  const [headRes, clRes, pkgRes] = await Promise.all([
    fetchJsonWithTimeout<GitHubCommitApiItem>(fetchImpl, `${apiBase}/commits/main`),
    fetchTextWithTimeout(fetchImpl, `${rawBase}/main/CHANGELOG.md`),
    fetchJsonWithTimeout<{ version?: string }>(fetchImpl, `${rawBase}/main/plugin.json`)
  ]);

  let latestCommit = headRes.ok && headRes.data?.sha ? headRes.data.sha : '';
  let latestCommitDate = headRes.ok ? (headRes.data?.commit?.committer?.date || headRes.data?.commit?.author?.date || '') : '';
  let fallbackNotice = noReleaseFallbackNote;

  if (!latestCommit) {
    const lsTarget = await resolveRemoteViaGitLsRemote(repoInfo.gitUrl, 'main', execGit);
    if (!lsTarget?.commit) {
      return {
        ok: false,
        checkedAtMs,
        channel: reportedChannel,
        repoUrl: repoInfo.webUrl,
        currentVersion: local.currentVersion,
        currentCommit: local.currentCommit,
        latestVersion: local.currentVersion,
        latestTag: 'main',
        latestCommit: local.currentCommit,
        hasUpdate: false,
        aheadCount: 0,
        installMode: local.installMode,
        gitDirty,
        gitDirtyCount,
        canOneClickUpdate,
        canForceUpdate,
        blockReason,
        notesSource: 'none',
        entries: [],
        summaryMarkdown: '',
        releaseUrl: repoInfo.webUrl,
        error: headRes.error || '无法获取远端 main 分支状态'
      };
    }
    latestCommit = lsTarget.commit;
    fallbackNotice = fallbackNotice || `GitHub API 暂不可用（${headRes.error || '限流'}），已降级通过只读 Git 完成检测。`;
  }

  const remoteManifestVersion = pkgRes.ok && pkgRes.data?.version ? normalizeVersionStr(pkgRes.data.version) : '';
  const hasCommitDiff = Boolean(local.currentCommit && latestCommit && !latestCommit.startsWith(local.currentCommit) && !local.currentCommit.startsWith(latestCommit));
  const hasVersionDiff = Boolean(remoteManifestVersion && compareSemver(remoteManifestVersion, local.currentVersion) > 0);
  let hasUpdate = local.currentCommit ? hasCommitDiff : hasVersionDiff;

  const entries: PluginUpdateEntry[] = [];
  let aheadCount = hasUpdate ? 1 : 0;

  // 1) 优先从远端 CHANGELOG.md 抽取 [Unreleased] 与高于本地版本的章节
  if (clRes.ok && clRes.text) {
    const sections = parseChangelogMarkdown(clRes.text);
    const unreleased = sections.find((s) => s.isUnreleased && s.highlights.length > 0);
    if (unreleased) {
      entries.push({
        version: remoteManifestVersion ? `${remoteManifestVersion} (main)` : `main@${latestCommit.slice(0, 7)}`,
        tag: 'main',
        title: '待发布更新内容 (CHANGELOG · Unreleased)',
        publishedAt: latestCommitDate,
        body: unreleased.body,
        highlights: unreleased.highlights,
        url: `${repoInfo.webUrl}/blob/main/CHANGELOG.md`,
        source: 'changelog'
      });
    }
    const newerVersions = sections.filter(
      (s) => !s.isUnreleased && compareSemver(s.version, local.currentVersion) > 0 && s.highlights.length > 0
    );
    for (const sec of newerVersions.slice(0, 4)) {
      entries.push({
        version: sec.version,
        tag: `v${sec.version}`,
        title: `v${sec.version}`,
        publishedAt: sec.date,
        body: sec.body,
        highlights: sec.highlights,
        url: `${repoInfo.webUrl}/blob/main/CHANGELOG.md`,
        source: 'changelog'
      });
    }
  }

  // 2) 补充 GitHub Compare 提交列表（有本地 commit 且落后远端时）
  if (hasCommitDiff && local.currentCommit) {
    const cmpRes = await fetchJsonWithTimeout<{
      ahead_by?: number;
      commits?: GitHubCommitApiItem[];
    }>(fetchImpl, `${apiBase}/compare/${encodeURIComponent(local.currentCommit)}...main`);
    if (cmpRes.ok && cmpRes.data) {
      if (typeof cmpRes.data.ahead_by === 'number') {
        if (cmpRes.data.ahead_by === 0) {
          // 本地领先远端（存在未推送提交）或与远端等价，不应误报远端有更新
          hasUpdate = false;
          aheadCount = 0;
        } else if (cmpRes.data.ahead_by > 0) {
          aheadCount = cmpRes.data.ahead_by;
        }
      }
      if (Array.isArray(cmpRes.data.commits) && cmpRes.data.commits.length > 0) {
        const reversed = [...cmpRes.data.commits].reverse();
        entries.push(...buildEntriesFromCommits(reversed, repoInfo, latestCommit));
      }
    }
  } else if (entries.length === 0 && headRes.ok && headRes.data) {
    entries.push(...buildEntriesFromCommits([headRes.data], repoInfo, latestCommit));
  }

  const latestLabel = remoteManifestVersion && hasVersionDiff
    ? `${remoteManifestVersion} (${latestCommit.slice(0, 7)})`
    : `main@${latestCommit.slice(0, 7)}`;

  const notesSource = entries.some((e) => e.source === 'changelog')
    ? 'changelog'
    : entries.some((e) => e.source === 'git-commits')
      ? 'git-commits'
      : 'none';

  return {
    ok: true,
    checkedAtMs,
    channel: reportedChannel,
    repoUrl: repoInfo.webUrl,
    currentVersion: local.currentVersion,
    currentCommit: local.currentCommit,
    latestVersion: latestLabel,
    latestTag: 'main',
    latestCommit,
    hasUpdate,
    aheadCount,
    installMode: local.installMode,
    gitDirty,
    gitDirtyCount,
    canOneClickUpdate,
    canForceUpdate,
    blockReason,
    notesSource,
    entries,
    summaryMarkdown: summarizeEntriesMarkdown(entries),
    releaseUrl: `${repoInfo.webUrl}/commits/main`,
    fallbackNotice
  };
}

function sha256Buffer(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

function parseExpectedChecksum(checksumText: string, fileName: string): string | null {
  const targetBase = basename(fileName).toLowerCase();
  for (const rawLine of checksumText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = /^([0-9a-f]{64})\s+\*?(.+)$/i.exec(line);
    if (!m) continue;
    const candidate = basename(m[2].trim()).toLowerCase();
    if (candidate === targetBase) return m[1].toLowerCase();
  }
  return null;
}

function readTarNullString(buf: Buffer, start: number, len: number): string {
  const end = Math.min(buf.length, start + len);
  let nul = start;
  while (nul < end && buf[nul] !== 0) nul++;
  return buf.subarray(start, nul).toString('utf8');
}

interface SafeTarEntry {
  relPath: string;
  segments: string[];
  type: 'file' | 'dir';
  data: Buffer;
  mode: number;
}

function parseTarSize(buf: Buffer, offset: number): number {
  const first = buf[offset];
  // GNU base-256 编码（最高位为 1）：拒绝负数（次高位为 1）及超出安全整数上限的大数
  if ((first & 0x80) !== 0) {
    if ((first & 0x40) !== 0) return -1;
    let val = BigInt(first & 0x7f);
    for (let i = 1; i < 12; i++) {
      val = (val << 8n) | BigInt(buf[offset + i]);
    }
    if (val > BigInt(Number.MAX_SAFE_INTEGER)) return -1;
    return Number(val);
  }
  const raw = readTarNullString(buf, offset, 12).trim();
  if (!raw) return 0;
  if (!/^[0-7]+$/.test(raw)) return -1;
  const parsed = Number.parseInt(raw, 8);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : -1;
}

function parseTarMode(buf: Buffer, offset: number, isDir: boolean): number {
  const raw = readTarNullString(buf, offset, 8).trim();
  if (!raw || !/^[0-7]+$/.test(raw)) return isDir ? 0o755 : 0o644;
  const parsed = Number.parseInt(raw, 8) & 0o777;
  // 屏蔽危险特殊位并确保当前用户至少可读写（目录可执行）
  return isDir ? ((parsed | 0o700) & 0o777) : ((parsed | 0o600) & 0o755);
}

function verifyTarHeaderChecksum(header: Buffer): boolean {
  const rawChksum = readTarNullString(header, 148, 8).trim();
  if (!rawChksum || !/^[0-7]+$/.test(rawChksum)) return false;
  const expected = Number.parseInt(rawChksum, 8);
  let unsignedSum = 0;
  let signedSum = 0;
  for (let i = 0; i < 512; i++) {
    const byte = i >= 148 && i < 156 ? 0x20 : header[i];
    unsignedSum += byte;
    signedSum += byte < 128 ? byte : byte - 256;
  }
  return expected === unsignedSum || expected === signedSum;
}

/** 严格按 POSIX PAX 规范以 UTF-8 字节长度解析扩展头，并禁止危险稀疏/链接/全局路径覆写键 */
function parsePaxRecords(data: Buffer, isGlobal: boolean): { path?: string; size?: number } {
  let pos = 0;
  const out: { path?: string; size?: number } = {};
  while (pos < data.length) {
    const sp = data.indexOf(0x20, pos);
    if (sp <= pos) {
      throw new Error('安全拦截：更新包 PAX 扩展头格式异常（缺少长度分隔符）');
    }
    const lenText = data.subarray(pos, sp).toString('ascii');
    if (!/^\d+$/.test(lenText)) {
      throw new Error('安全拦截：更新包 PAX 扩展头长度字段非法');
    }
    const recLen = Number.parseInt(lenText, 10);
    const recEnd = pos + recLen;
    if (!Number.isSafeInteger(recLen) || recLen <= sp - pos + 1 || recEnd > data.length) {
      throw new Error('安全拦截：更新包 PAX 扩展头长度越界');
    }
    if (data[recEnd - 1] !== 0x0a) {
      throw new Error('安全拦截：更新包 PAX 扩展头缺少换行终止符');
    }
    const rec = data.subarray(sp + 1, recEnd - 1).toString('utf8');
    const eq = rec.indexOf('=');
    if (eq > 0) {
      const key = rec.slice(0, eq);
      const val = rec.slice(eq + 1);
      if (key.startsWith('GNU.sparse.') || key === 'linkpath' || key === 'GNU.dumpdir') {
        throw new Error(`安全拦截：更新包 PAX 扩展头包含禁止的键 '${key}'`);
      }
      if (key === 'path') {
        if (isGlobal) {
          throw new Error("安全拦截：更新包全局 PAX 头 'g' 禁止覆写路径");
        }
        out.path = val;
      } else if (key === 'size') {
        if (isGlobal) {
          throw new Error("安全拦截：更新包全局 PAX 头 'g' 禁止覆写体积");
        }
        if (!/^\d+$/.test(val)) {
          throw new Error('安全拦截：更新包 PAX size 字段非法');
        }
        const n = Number(val);
        if (!Number.isSafeInteger(n) || n < 0) {
          throw new Error('安全拦截：更新包 PAX size 字段越界');
        }
        out.size = n;
      }
    }
    pos = recEnd;
  }
  return out;
}

const WINDOWS_RESERVED_SEGMENT_RE = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i;
const MAX_TAR_META_PAYLOAD_BYTES = 64 * 1024;
const MAX_TAR_TOTAL_HEADERS = MAX_TAR_ENTRIES * 2;

function validateSafeTarEntryPath(rawEntryPath: string): { relPath: string; segments: string[] } {
  if (!rawEntryPath || rawEntryPath.includes('\0')) {
    throw new Error('安全拦截：更新包包含非法空路径或空字节条目');
  }
  const normalized = rawEntryPath.replace(/\\/g, '/');
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) {
    throw new Error(`安全拦截：更新包包含绝对路径条目（${rawEntryPath}）`);
  }
  const rawParts = normalized.split('/');
  if (rawParts.includes('..')) {
    throw new Error(`安全拦截：更新包包含路径穿越条目（${rawEntryPath}）`);
  }
  const segments = rawParts.filter((seg) => seg.length > 0 && seg !== '.');
  for (const seg of segments) {
    if (
      seg === '..' ||
      seg.includes(':') ||
      /[\x00-\x1f]/.test(seg) ||
      WINDOWS_RESERVED_SEGMENT_RE.test(seg)
    ) {
      throw new Error(`安全拦截：更新包包含非法路径段（${rawEntryPath}）`);
    }
  }
  return { relPath: segments.join('/'), segments };
}

/** 纯 Node 单遍严格解析 tar.gz 归档：同时服务于校验与直接安全落盘，彻底消除与外部 tar 的 Parser Differential */
function parseTarGzEntriesSafe(archiveBuf: Buffer): SafeTarEntry[] {
  const tarBuf = gunzipSync(archiveBuf, { maxOutputLength: MAX_TAR_UNCOMPRESSED_BYTES + 16 * 1024 * 1024 });
  const entries: SafeTarEntry[] = [];
  let offset = 0;
  let entryCount = 0;
  let totalHeaderCount = 0;
  let consecutiveMetaHeaders = 0;
  let totalFileBytes = 0;
  let sawZeroEof = false;
  let nextPaxPath: string | null = null;
  let nextPaxSize: number | null = null;
  let nextGnuLongName: string | null = null;

  while (offset + 512 <= tarBuf.length) {
    const header = tarBuf.subarray(offset, offset + 512);
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (header[i] !== 0) {
        allZero = false;
        break;
      }
    }
    if (allZero) {
      sawZeroEof = true;
      // POSIX EOF 为全零填充；检查剩余全部字节不得夹藏任何非零头块，杜绝单零块提前终止绕过
      for (let tail = offset + 512; tail < tarBuf.length; tail++) {
        if (tarBuf[tail] !== 0) {
          throw new Error('安全拦截：更新包 TAR 零块后存在隐藏非零数据');
        }
      }
      break;
    }

    totalHeaderCount += 1;
    if (totalHeaderCount > MAX_TAR_TOTAL_HEADERS) {
      throw new Error(`安全拦截：更新包头部数量超过上限（>${MAX_TAR_TOTAL_HEADERS}）`);
    }

    if (!verifyTarHeaderChecksum(header)) {
      throw new Error('安全拦截：更新包 TAR 头部校验和不匹配');
    }

    const rawSize = parseTarSize(header, 124);
    if (rawSize < 0) {
      throw new Error('安全拦截：更新包 TAR 头部体积字段损坏');
    }
    const typeCode = header[156];
    const typeFlag = typeCode === 0 ? '0' : String.fromCharCode(typeCode);
    const isMetaHeader = typeFlag === 'x' || typeFlag === 'g' || typeFlag === 'L';
    if (isMetaHeader && rawSize > MAX_TAR_META_PAYLOAD_BYTES) {
      throw new Error(`安全拦截：更新包 TAR 元数据头体积超限（>${MAX_TAR_META_PAYLOAD_BYTES} 字节）`);
    }
    const size = isMetaHeader ? rawSize : (nextPaxSize ?? rawSize);
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    const nextOffset = dataStart + Math.ceil(size / 512) * 512;
    if (dataEnd > tarBuf.length || nextOffset > tarBuf.length) {
      throw new Error('安全拦截：更新包 TAR 归档不完整或已截断');
    }

    if (typeFlag === 'x' || typeFlag === 'g') {
      consecutiveMetaHeaders += 1;
      if (consecutiveMetaHeaders > 4) {
        throw new Error('安全拦截：更新包包含异常连续的 TAR 元数据头');
      }
      const pax = parsePaxRecords(tarBuf.subarray(dataStart, dataEnd), typeFlag === 'g');
      if (typeFlag === 'x') {
        nextPaxPath = pax.path ?? null;
        nextPaxSize = typeof pax.size === 'number' ? pax.size : null;
      }
      offset = nextOffset;
      continue;
    }
    if (typeFlag === 'L') {
      consecutiveMetaHeaders += 1;
      if (consecutiveMetaHeaders > 4) {
        throw new Error('安全拦截：更新包包含异常连续的 TAR 元数据头');
      }
      nextGnuLongName = readTarNullString(tarBuf, dataStart, size);
      offset = nextOffset;
      continue;
    }
    consecutiveMetaHeaders = 0;

    // 仅在标准 POSIX ustar ("ustar\0") 下启用 prefix 字段，防止 oldgnu 头部借偏移 345 掩盖绝对/盘符路径
    const magic = header.subarray(257, 263).toString('ascii');
    const isPosixUstar = magic === 'ustar\0';
    const prefix = isPosixUstar ? readTarNullString(header, 345, 155) : '';
    const baseName = readTarNullString(header, 0, 100);
    const rawEntryPath = nextPaxPath ?? nextGnuLongName ?? (prefix ? `${prefix}/${baseName}` : baseName);
    nextPaxPath = null;
    nextPaxSize = null;
    nextGnuLongName = null;

    if (typeFlag !== '0' && typeFlag !== '5') {
      throw new Error(`安全拦截：更新包包含不允许的条目类型 '${typeFlag}'（${rawEntryPath}）`);
    }
    const isDirEntry = typeFlag === '5' || rawEntryPath.endsWith('/') || rawEntryPath.endsWith('\\');
    if (isDirEntry && size !== 0) {
      throw new Error(`安全拦截：更新包目录条目不允许携带非零数据体（${rawEntryPath}）`);
    }

    const { relPath, segments } = validateSafeTarEntryPath(rawEntryPath);
    if (segments.length === 0) {
      if (size !== 0) {
        throw new Error(`安全拦截：更新包根目录占位条目不允许携带非零数据体（${rawEntryPath}）`);
      }
      // 允许 0 字节根目录 './' 占位条目，直接跳过不落盘
      offset = nextOffset;
      continue;
    }

    entryCount += 1;
    if (entryCount > MAX_TAR_ENTRIES) {
      throw new Error(`安全拦截：更新包条目数超过上限（>${MAX_TAR_ENTRIES}）`);
    }
    if (!isDirEntry) {
      totalFileBytes += size;
      if (totalFileBytes > MAX_TAR_UNCOMPRESSED_BYTES) {
        throw new Error(`安全拦截：更新包解压总体积超过上限（>${MAX_TAR_UNCOMPRESSED_BYTES} 字节）`);
      }
    }

    entries.push({
      relPath,
      segments,
      type: isDirEntry ? 'dir' : 'file',
      data: isDirEntry ? Buffer.alloc(0) : tarBuf.subarray(dataStart, dataEnd),
      mode: parseTarMode(header, 100, isDirEntry)
    });
    offset = nextOffset;
  }

  // 检查不足 512 字节的残余尾部不得携带非零垃圾数据
  if (!sawZeroEof && offset < tarBuf.length) {
    for (let tail = offset; tail < tarBuf.length; tail++) {
      if (tarBuf[tail] !== 0) {
        throw new Error('安全拦截：更新包 TAR 尾部存在未对齐的非零残余数据');
      }
    }
  }

  if (entryCount === 0) {
    throw new Error('压缩包为空，已中止更新');
  }
  return entries;
}

/** 解压前逐块解析 POSIX ustar/PAX 头部，拦截符号链接、硬链接、设备文件、路径穿越与归档炸弹 */
export function inspectTarGzBufferBeforeExtract(archiveBuf: Buffer): void {
  parseTarGzEntriesSafe(archiveBuf);
}

function isPathWithinExtractRoot(realExtractRoot: string, candidateRealPath: string): boolean {
  const rel = relative(realExtractRoot, candidateRealPath);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !rel.startsWith('../') && !rel.startsWith('..\\') && !isAbsolute(rel));
}

/** 纯 Node 单遍严格解析并安全落盘 tar.gz，完全不再调用外部 tar 二进制，彻底杜绝解析器差异与 Tar Slip */
async function verifyAndExtractTarGz(archivePath: string, extractDir: string, archiveBuf?: Buffer): Promise<void> {
  const buf = archiveBuf ?? readFileSync(archivePath);
  const entries = parseTarGzEntriesSafe(buf);
  mkdirSync(extractDir, { recursive: true });
  const realExtractRoot = realpathSync(extractDir);

  const ensureSafeDirChain = (dirSegments: string[]): string => {
    let cur = realExtractRoot;
    for (const seg of dirSegments) {
      cur = join(cur, seg);
      if (pathExistsIncludingBrokenSymlink(cur)) {
        const st = lstatSync(cur);
        if (st.isSymbolicLink() || !st.isDirectory()) {
          throw new Error(`安全拦截：更新包解压目录冲突或存在符号链接（${seg}）`);
        }
      } else {
        mkdirSync(cur, { mode: 0o755 });
      }
    }
    const realCur = realpathSync(cur);
    if (!isPathWithinExtractRoot(realExtractRoot, realCur)) {
      throw new Error('安全拦截：更新包解压目录越出沙箱边界');
    }
    return realCur;
  };

  for (const entry of entries) {
    if (entry.type === 'dir') {
      ensureSafeDirChain(entry.segments);
      continue;
    }
    const parentSegments = entry.segments.slice(0, -1);
    const fileName = entry.segments[entry.segments.length - 1];
    const safeParent = ensureSafeDirChain(parentSegments);
    const destPath = join(safeParent, fileName);
    if (pathExistsIncludingBrokenSymlink(destPath)) {
      const existing = lstatSync(destPath);
      if (existing.isSymbolicLink() || existing.isDirectory()) {
        throw new Error(`安全拦截：更新包目标路径存在符号链接或目录冲突（${entry.relPath}）`);
      }
    }
    writeFileSync(destPath, entry.data, { mode: entry.mode });
    if (process.platform !== 'win32') {
      try {
        chmodSync(destPath, entry.mode);
      } catch {
        // 忽略底层文件系统不支持 chmod
      }
    }
  }
}

function findExtractedPluginRoot(extractDir: string): string {
  if (existsSync(join(extractDir, 'plugin.json'))) return extractDir;
  const children = readdirSync(extractDir).filter((name) => !name.startsWith('.'));
  if (children.length === 1) {
    const nested = join(extractDir, children[0]);
    if (existsSync(join(nested, 'plugin.json'))) return nested;
  }
  throw new Error('更新包中未找到有效的 plugin.json 根目录');
}

function assertNoSymlinksRecursive(dirPath: string): void {
  for (const name of readdirSync(dirPath)) {
    const full = join(dirPath, name);
    const st = lstatSync(full);
    if (st.isSymbolicLink()) {
      throw new Error(`安全拦截：更新包内不允许包含符号链接（${name}）`);
    }
    if (st.isDirectory()) {
      assertNoSymlinksRecursive(full);
    }
  }
}

function verifyRuntimeCoreFiles(rootDir: string): { version: string } {
  const manifestPath = join(rootDir, 'plugin.json');
  const mcpServerPath = join(rootDir, 'dist', 'mcp-server.mjs');
  const appHtmlPath = join(rootDir, 'dist', 'app.html');
  const mcpConfigPath = join(rootDir, 'mcp_config.json');

  if (!existsSync(manifestPath)) throw new Error('更新校验失败：缺少 plugin.json');
  if (!existsSync(mcpServerPath)) throw new Error('更新校验失败：缺少 dist/mcp-server.mjs');
  if (!existsSync(appHtmlPath)) throw new Error('更新校验失败：缺少 dist/app.html');
  if (!existsSync(mcpConfigPath)) throw new Error('更新校验失败：缺少 mcp_config.json');

  const manifest = readJsonSafe<{ name?: string; version?: string }>(manifestPath);
  if (!manifest || manifest.name !== PLUGIN_NAME) {
    throw new Error(`更新校验失败：plugin.json 名称不匹配（${manifest?.name || 'unknown'}）`);
  }
  return { version: normalizeVersionStr(manifest.version || '0.3.0') };
}

function pathExistsIncludingBrokenSymlink(filePath: string): boolean {
  try {
    lstatSync(filePath);
    return true;
  } catch {
    return false;
  }
}

/** 同盘 staging 原子替换运行时插件目录（完整保护 ${PLUGIN_DATA}，失败自动回滚） */
function swapRuntimeDirectoryAtomically(
  sourceRuntimeRoot: string,
  targetPluginDir: string,
  receiptInfo: { mode: 'copy' | 'release'; sourceRoot?: string; version: string; commit: string }
): void {
  assertNoSymlinksRecursive(sourceRuntimeRoot);
  const parentDir = dirname(targetPluginDir);
  mkdirSync(parentDir, { recursive: true });

  const stamp = `${process.pid}-${Date.now()}-${randomUUID().slice(0, 8)}`;
  const stageDir = join(parentDir, `.${PLUGIN_NAME}.update-stage.${stamp}`);
  const backupDir = join(parentDir, `.${PLUGIN_NAME}.update-backup.${stamp}`);

  try {
    mkdirSync(stageDir, { recursive: true });
    for (const relFile of UPDATE_RUNTIME_FILES) {
      const src = join(sourceRuntimeRoot, relFile);
      if (pathExistsIncludingBrokenSymlink(src)) {
        const dst = join(stageDir, relFile);
        copyTreeSafe(src, dst);
        if (relFile === 'mcp_config.json') {
          try { chmodSync(dst, 0o600); } catch { /* Windows 忽略 POSIX 权限位 */ }
        }
      }
    }
    for (const relDir of UPDATE_RUNTIME_DIRS) {
      const src = join(sourceRuntimeRoot, relDir);
      if (pathExistsIncludingBrokenSymlink(src)) {
        copyTreeSafe(src, join(stageDir, relDir));
      }
    }

    assertNoSymlinksRecursive(stageDir);
    verifyRuntimeCoreFiles(stageDir);

    writeFileSync(
      join(stageDir, COPY_RECEIPT_FILE),
      `${JSON.stringify(
        {
          name: PLUGIN_NAME,
          mode: receiptInfo.mode,
          sourceRoot: receiptInfo.sourceRoot || '',
          version: receiptInfo.version,
          commit: receiptInfo.commit,
          updatedAt: new Date().toISOString()
        },
        null,
        2
      )}\n`,
      'utf8'
    );

    let movedExisting = false;
    try {
      if (pathExistsIncludingBrokenSymlink(targetPluginDir)) {
        renameSync(targetPluginDir, backupDir);
        movedExisting = true;
      }
      renameSync(stageDir, targetPluginDir);
    } catch (swapErr) {
      if (movedExisting && !pathExistsIncludingBrokenSymlink(targetPluginDir) && pathExistsIncludingBrokenSymlink(backupDir)) {
        try {
          renameSync(backupDir, targetPluginDir);
        } catch {
          // 忽略回滚次生异常
        }
      }
      throw swapErr;
    }

    // 备份清理独立于原子替换事务，避免切换已成功后因文件句柄占用触发误回滚
    if (movedExisting) {
      try {
        removeTreeSafe(backupDir);
      } catch {
        // 忽略 Windows 偶发文件锁导致的残留备份目录清理失败
      }
    }
  } finally {
    if (pathExistsIncludingBrokenSymlink(stageDir)) {
      try {
        removeTreeSafe(stageDir);
      } catch {
        // 忽略临时目录清理异常
      }
    }
  }
}

function normalizeLoopbackLsBaseUrl(rawAddr: string): string | null {
  try {
    const cleaned = rawAddr.trim();
    const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `http://${cleaned}`;
    const u = new URL(withProto);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase();
    if (host !== '127.0.0.1' && host !== 'localhost' && host !== '::1' && host !== '[::1]') {
      return null;
    }
    const port = u.port ? Number(u.port) : u.protocol === 'https:' ? 443 : 80;
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

/** 轻量尝试通知本机运行中的 Antigravity Language Server 热刷新 MCP 服务 */
async function defaultRefreshLocalLs(appDataDir?: string): Promise<string[]> {
  const refreshed: string[] = [];
  const endpoints = discoverLsEndpoints(appDataDir).filter((ep) => Boolean(normalizeLoopbackLsBaseUrl(ep.baseUrl)));

  for (const ep of endpoints) {
    try {
      const headers = {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-codeium-csrf-token': ep.csrfToken
      };
      const pRes = await fetch(`${ep.baseUrl}/exa.language_server_pb.LanguageServerService/GetAllPlugins`, {
        method: 'POST',
        headers,
        body: '{}',
        signal: AbortSignal.timeout(3000)
      });
      void pRes.body?.cancel?.().catch(() => {});
      if (!pRes.ok) continue;
      for (const serverName of [`${PLUGIN_NAME}_prism`, `${PLUGIN_NAME}_fast`]) {
        const r = await fetch(`${ep.baseUrl}/exa.language_server_pb.LanguageServerService/RefreshMcpServers`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ serverName }),
          signal: AbortSignal.timeout(4000)
        });
        void r.body?.cancel?.().catch(() => {});
        if (r.ok && !refreshed.includes(serverName)) refreshed.push(serverName);
      }
      // 不再在首个 200 OK 处提前 break：同时兼容桌面端 LS 与 CLI 1.6+ Shared Server 多端点并存热刷新
    } catch {
      // 单端点失败继续尝试下一端点
    }
  }
  return refreshed;
}

/** 用户手动点击「一键更新」或「强制更新」：按当前安装形态安全拉取或原子替换，并触发热刷新（同目录单飞防并发） */
export async function applyPluginUpdate(
  pluginRoot: string,
  options?: {
    channel?: PluginUpdateChannel;
    force?: boolean;
    repoUrl?: string;
    settings?: PluginSettings;
    checkSnapshot?: PluginUpdateCheckResult;
    deps?: SelfUpdateRuntimeDeps;
  }
): Promise<PluginUpdateApplyResult> {
  let lockKey = resolve(pluginRoot);
  try {
    lockKey = realpathSync(lockKey);
  } catch {
    // 目录尚未就绪时退回绝对路径
  }
  const existing = inFlightApplyMap.get(lockKey);
  if (existing) return existing;

  const task = applyPluginUpdateInternal(pluginRoot, options).finally(() => {
    inFlightApplyMap.delete(lockKey);
  });
  inFlightApplyMap.set(lockKey, task);
  return task;
}

async function applyPluginUpdateInternal(
  pluginRoot: string,
  options?: {
    channel?: PluginUpdateChannel;
    force?: boolean;
    repoUrl?: string;
    settings?: PluginSettings;
    checkSnapshot?: PluginUpdateCheckResult;
    deps?: SelfUpdateRuntimeDeps;
  }
): Promise<PluginUpdateApplyResult> {
  const fetchImpl = options?.deps?.fetchImpl ?? globalThis.fetch;
  const execGit = options?.deps?.execGit ?? defaultExecGit;
  const refreshLs = options?.deps?.refreshLs ?? defaultRefreshLocalLs;
  const allowLocalTestUrls = Boolean(options?.deps?.allowLocalTestUrls);
  const force = Boolean(options?.force);
  const steps: string[] = [];

  const local = readPluginUpdateState(pluginRoot, options?.settings);
  const channel: PluginUpdateChannel = options?.channel || local.channel || 'release';
  const repoInfo = parseGitHubRepoUrl(options?.repoUrl || options?.settings?.updates?.repoUrl || local.repoUrl);

  const fail = (error: string, strategy: PluginUpdateApplyResult['strategy'] = 'noop'): PluginUpdateApplyResult => ({
    ok: false,
    appliedAtMs: Date.now(),
    strategy,
    forced: force || undefined,
    previousVersion: local.currentVersion,
    newVersion: local.currentVersion,
    previousCommit: local.currentCommit,
    newCommit: local.currentCommit,
    installMode: local.installMode,
    needsRestart: false,
    refreshedServers: [],
    message: error,
    steps,
    error
  });

  if (local.installMode === 'unknown') {
    return fail('未识别到有效的插件安装目录，无法执行一键更新。');
  }

  try {
    // 1. 若外部未传刚查好的快照，先执行一次只读检查获取最新目标与下载资产
    const check = options?.checkSnapshot?.ok
      ? options.checkSnapshot
      : await checkPluginUpdate(pluginRoot, {
          channel,
          repoUrl: repoInfo.webUrl,
          settings: options?.settings,
          deps: options?.deps
        });

    if (!check.ok) {
      return fail(check.error || '更新前检查远端版本失败');
    }
    if (!check.hasUpdate && !force) {
      return {
        ok: true,
        appliedAtMs: Date.now(),
        strategy: 'noop',
        previousVersion: local.currentVersion,
        newVersion: local.currentVersion,
        previousCommit: local.currentCommit,
        newCommit: local.currentCommit,
        installMode: local.installMode,
        needsRestart: false,
        refreshedServers: [],
        message: `当前已是最新版本（v${local.currentVersion}），无需更新。`,
        steps: ['已完成版本核对：本地已是最新']
      };
    }

    // 2. 策略 A：Git 软链安装（默认安全快进；显式 force=true 时自动 stash 备份本地未提交改动后强制对齐远端）
    if (local.installMode === 'git-link') {
      const repoDir = local.sourceRoot;
      const dirtyStatus = await inspectGitDirtyStatus(repoDir, execGit);
      let backupRef: string | undefined;

      if (!force) {
        if (dirtyStatus.dirty) {
          return fail(
            `本地仓库存在 ${dirtyStatus.count} 项未提交改动，已安全拦截一键更新；请先提交/暂存本地修改，或改用「强制更新」。`,
            'git-pull'
          );
        }
        steps.push('工作树干净，开始拉取远端更新');
        await execGit(['fetch', '--tags', 'origin'], repoDir, 30_000);

        const useTagTarget = channel === 'release' && parseSemverTuple(check.latestTag) !== null;
        if (useTagTarget) {
          try {
            await execGit(['merge', '--ff-only', check.latestTag], repoDir, 20_000);
            steps.push(`已快进至发布标签 ${check.latestTag}`);
          } catch {
            // 当前本地分支已有分叉但处于干净状态时，不强行 reset，明确提示用户可手动处理或强制更新
            return fail(
              `本地分支无法快进合并至 ${check.latestTag}（存在未推送提交或分支偏离），请手动处理或点击「强制更新」直接对齐远端版本。`,
              'git-pull'
            );
          }
        } else {
          try {
            const targetBranch = await resolveOriginDefaultBranch(repoDir, execGit);
            await execGit(['pull', '--ff-only', 'origin', targetBranch], repoDir, 30_000);
            steps.push(`已快进拉取 origin/${targetBranch} 最新代码`);
          } catch {
            return fail(
              '本地分支无法快进拉取远端主分支（存在未推送提交或分支偏离），请手动处理或点击「强制更新」直接对齐远端版本。',
              'git-pull'
            );
          }
        }
      } else {
        // 强制更新路径：先尽力自动 stash 备份未提交修改与未跟踪文件（绝不触碰 .gitignore 忽略文件如 node_modules）
        if (dirtyStatus.dirty) {
          const stamp = new Date().toISOString().replace(/[:.]/g, '-');
          try {
            const stashOut = await execGit(
              [
                '-c', 'user.name=agy-prism-updater',
                '-c', 'user.email=updater@local',
                'stash', 'push', '--include-untracked',
                '-m', `agy-prism-suite force-update backup ${stamp}`
              ],
              repoDir,
              20_000
            );
            if (!/No local changes to save/i.test(stashOut.stdout || '')) {
              let stashSha = '';
              try {
                const rev = await execGit(['rev-parse', '--short', 'stash@{0}'], repoDir, 5_000);
                stashSha = rev.stdout.trim();
              } catch {
                // 无法读取短 SHA 不影响已创建的 stash
              }
              backupRef = stashSha ? `stash@{0} (${stashSha})` : 'stash@{0}';
              steps.push(`已将本地 ${dirtyStatus.count} 项未提交改动自动备份至 git stash：${backupRef}（可运行 git stash list 找回）`);
            }
          } catch {
            // 若仓库正处于未完成的 merge/rebase 状态导致 stash 失败，尝试中止异常状态后继续强制对齐
            await execGit(['merge', '--abort'], repoDir, 8_000).catch(() => {});
            await execGit(['rebase', '--abort'], repoDir, 8_000).catch(() => {});
            steps.push('本地仓库处于冲突或特殊状态未能创建 stash，已尝试清理状态并继续强制对齐');
          }
        } else {
          steps.push('已启用强制更新模式，正在同步远端最新引用');
        }

        await execGit(['fetch', '--tags', '--force', 'origin'], repoDir, 30_000);

        const useTagTarget = channel === 'release' && parseSemverTuple(check.latestTag) !== null;
        const applyForceAlign = async (): Promise<string> => {
          if (useTagTarget) {
            if (local.gitBranch && local.gitBranch !== 'detached') {
              await execGit(['reset', '--hard', check.latestTag], repoDir, 20_000);
            } else {
              await execGit(['checkout', '--force', check.latestTag], repoDir, 20_000);
            }
            return `发布标签 ${check.latestTag}`;
          }
          const targetBranch = await resolveOriginDefaultBranch(repoDir, execGit);
          const remoteRef = `origin/${targetBranch}`;
          if (local.gitBranch === targetBranch) {
            await execGit(['reset', '--hard', remoteRef], repoDir, 20_000);
          } else {
            await execGit(['checkout', '-B', targetBranch, remoteRef], repoDir, 20_000);
          }
          return remoteRef;
        };

        let alignedLabel = '';
        try {
          alignedLabel = await applyForceAlign();
        } catch {
          // 若仍存在未忽略的冲突未跟踪文件，仅清理未跟踪文件（不带 -x，严禁删除 node_modules 等忽略资产）后重试一次
          await execGit(['clean', '-fd'], repoDir, 15_000).catch(() => {});
          alignedLabel = await applyForceAlign();
        }
        steps.push(`已强制重置工作区并对齐至 ${alignedLabel}`);
      }

      // 仅当缺失 dist 核心产物且存在本地 node_modules 时才执行本机构建（绝不硬编码 'node'）
      if ((!existsSync(join(repoDir, 'dist', 'mcp-server.mjs')) || !existsSync(join(repoDir, 'dist', 'app.html')))
        && existsSync(join(repoDir, 'node_modules'))
        && existsSync(join(repoDir, 'scripts', 'build.mjs'))) {
        await execFileAsync(process.execPath, [join(repoDir, 'scripts', 'build.mjs')], {
          cwd: repoDir,
          timeout: 60_000,
          windowsHide: true
        });
        steps.push('已重新生成 dist 构建产物');
      }

      const verified = verifyRuntimeCoreFiles(repoDir);
      // 对齐 CLI v1.5.29+ 凭据权限要求：git pull/reset 后重新收紧 mcp_config.json 为仅所有者可读写的 0600
      if (process.platform !== 'win32') {
        const repoMcpConfig = join(repoDir, 'mcp_config.json');
        if (existsSync(repoMcpConfig)) {
          try {
            chmodSync(repoMcpConfig, 0o600);
          } catch {
            // 忽略只读文件系统权限调整异常
          }
        }
      }
      const { stdout: newCommitRaw } = await execGit(['rev-parse', 'HEAD'], repoDir, 5000);
      const newCommit = newCommitRaw.trim() || check.latestCommit;
      if (force && local.currentCommit && newCommit && !newCommit.startsWith(local.currentCommit) && !local.currentCommit.startsWith(newCommit)) {
        steps.push(`原本地提交 ${local.currentCommit.slice(0, 7)} 仍保留于 git reflog，可随时回溯`);
      }
      steps.push(`产物校验通过（v${verified.version}）`);

      const refreshedServers = await refreshLs(options?.deps?.appDataDir).catch(() => []);
      if (refreshedServers.length > 0) {
        steps.push(`已发送 MCP 热刷新（${refreshedServers.join(', ')}）`);
      }

      const backupHint = backupRef ? `；本地改动已备份至 ${backupRef}` : '';
      return {
        ok: true,
        appliedAtMs: Date.now(),
        strategy: force ? 'git-force-reset' : 'git-pull',
        forced: force || undefined,
        backupRef,
        previousVersion: local.currentVersion,
        newVersion: verified.version,
        previousCommit: local.currentCommit,
        newCommit,
        installMode: local.installMode,
        needsRestart: true,
        refreshedServers,
        message: force
          ? `强制更新完成：v${local.currentVersion} → v${verified.version}（${newCommit.slice(0, 7)}）${backupHint}，请按需重启或重载 Antigravity 使最新进程生效。`
          : `更新完成：v${local.currentVersion} → v${verified.version}（${newCommit.slice(0, 7)}），请按需重启或重载 Antigravity 使最新进程生效。`,
        steps
      };
    }

    // 3. 策略 B：复制安装 / Release 安装
    // 优先使用 Release 运行时包或 GitHub 源码归档（零 Git 依赖），若配置了干净本地 git-copy 源仓且无发布包则走源仓快进 + 原子复制
    if (force) {
      steps.push('已启用强制更新模式：将重新下载校验并覆盖运行时目录（保留用户配置与历史数据）');
    }
    const archiveUrl = check.assetUrl
      || (channel === 'release' && parseSemverTuple(check.latestTag) !== null
        ? `https://codeload.github.com/${repoInfo.owner}/${repoInfo.repo}/tar.gz/refs/tags/${encodeURIComponent(check.latestTag)}`
        : `https://codeload.github.com/${repoInfo.owner}/${repoInfo.repo}/tar.gz/refs/heads/main`);

    if (!isSafeUpdateUrl(archiveUrl, allowLocalTestUrls)) {
      return fail(`安全拦截：更新包下载地址不在白名单范围内（${archiveUrl}）`, 'release-archive');
    }

    const workDir = mkdtempSync(join(tmpdir(), 'agy-prism-self-update-'));
    try {
      const archiveName = check.assetUrl ? basename(new URL(check.assetUrl).pathname) : `agy-prism-suite-${check.latestTag}.tar.gz`;
      const archivePath = join(workDir, archiveName);

      steps.push(`正在下载更新包：${archiveName}`);
      const dlRes = await fetchSafeWithRedirects(
        fetchImpl,
        archiveUrl,
        { 'User-Agent': 'agy-prism-suite-updater' },
        45_000,
        allowLocalTestUrls
      );
      if (!dlRes.ok || !dlRes.response) {
        return fail(`下载更新包失败：${dlRes.error || `HTTP ${dlRes.status}`}`, 'release-archive');
      }
      const archiveBuf = await readResponseBufferLimited(dlRes.response, MAX_ARCHIVE_RESPONSE_BYTES);
      if (archiveBuf.length < 128) {
        return fail('下载的更新包体积异常，已中止替换', 'release-archive');
      }

      // 若发布附带 SHA256SUMS.txt，强制执行完整性校验（非法校验和地址同样阻断，绝不静默跳过）
      if (check.checksumUrl) {
        if (!isSafeUpdateUrl(check.checksumUrl, allowLocalTestUrls)) {
          return fail(`安全拦截：校验和文件地址不在白名单范围内（${check.checksumUrl}）`, 'release-archive');
        }
        const sumRes = await fetchTextWithTimeout(fetchImpl, check.checksumUrl, 12_000, allowLocalTestUrls);
        if (!sumRes.ok || !sumRes.text) {
          return fail(`校验和文件下载失败（${sumRes.error || 'unknown'}），为保证安全已中止更新`, 'release-archive');
        }
        const expectedHex = parseExpectedChecksum(sumRes.text, archiveName);
        if (!expectedHex) {
          return fail(`SHA256SUMS.txt 中未找到 ${archiveName} 的校验记录，已中止更新`, 'release-archive');
        }
        const actualHex = sha256Buffer(archiveBuf);
        if (actualHex !== expectedHex) {
          return fail(`更新包 SHA-256 校验不匹配（期望 ${expectedHex.slice(0, 12)}…，实际 ${actualHex.slice(0, 12)}…），已中止更新`, 'release-archive');
        }
        steps.push('SHA-256 完整性校验通过');
      }

      writeFileSync(archivePath, archiveBuf);
      const extractDir = join(workDir, 'extracted');
      await verifyAndExtractTarGz(archivePath, extractDir, archiveBuf);
      const extractedRoot = findExtractedPluginRoot(extractDir);
      const verified = verifyRuntimeCoreFiles(extractedRoot);
      steps.push(`更新包安全解压并校验通过（v${verified.version}）`);

      const nextCommit = check.latestCommit
        || readJsonSafe<{ commit?: string }>(join(extractedRoot, BUILD_META_FILE))?.commit
        || '';

      // 归档替换已脱离本地 git 源仓，统一落盘为 release 收据以防后续重复读取旧源仓 commit
      swapRuntimeDirectoryAtomically(extractedRoot, pluginRoot, {
        mode: 'release',
        sourceRoot: '',
        version: verified.version,
        commit: nextCommit
      });
      steps.push('已完成同盘 staging 原子替换（用户配置与历史数据完整保留）');

      const refreshedServers = await refreshLs(options?.deps?.appDataDir).catch(() => []);
      if (refreshedServers.length > 0) {
        steps.push(`已发送 MCP 热刷新（${refreshedServers.join(', ')}）`);
      }

      return {
        ok: true,
        appliedAtMs: Date.now(),
        strategy: 'release-archive',
        forced: force || undefined,
        previousVersion: local.currentVersion,
        newVersion: verified.version,
        previousCommit: local.currentCommit,
        newCommit: nextCommit,
        installMode: local.installMode,
        needsRestart: true,
        refreshedServers,
        message: force
          ? `强制更新完成：v${local.currentVersion} → v${verified.version}（运行时文件已重新覆盖），请按需重启或重载 Antigravity 使最新进程生效。`
          : `更新完成：v${local.currentVersion} → v${verified.version}，请按需重启或重载 Antigravity 使最新进程生效。`,
        steps
      };
    } finally {
      removeTreeSafe(workDir);
    }
  } catch (err) {
    return fail(err instanceof Error ? err.message : String(err));
  }
}

export const UPDATE_CHECK_CACHE_FILE = 'plugin-update-cache.json';
/** 自动更新检查默认最小间隔（6 小时），兼顾及时性与 GitHub API 限流友好 */
export const AUTO_UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
/** 自动检查网络异常时的退避时长（1 小时），避免离线或受限网络下频繁重试 */
export const AUTO_UPDATE_ERROR_BACKOFF_MS = 60 * 60 * 1000;

interface PersistedUpdateCheckCache {
  schemaVersion: 1;
  savedAtMs: number;
  lastFailedAtMs?: number;
  result?: PluginUpdateCheckResult;
}

/** 生成用于去重与「忽略此版本」比对的稳定版本标识。 */
export function resolvePluginUpdateIdentity(
  res: Pick<PluginUpdateCheckResult, 'channel' | 'latestVersion' | 'latestTag' | 'latestCommit'>
): string {
  if (res.channel === 'main') {
    const sha = (res.latestCommit || '').trim().slice(0, 7);
    if (sha) return `main@${sha}`;
    return (res.latestVersion || res.latestTag || 'main').trim();
  }
  const ver = normalizeVersionStr(res.latestVersion || res.latestTag || '');
  return ver || (res.latestTag || '').trim();
}

/** 判定某次检查发现的新版本是否已被用户显式忽略。 */
export function isPluginUpdateDismissed(
  res: PluginUpdateCheckResult | null | undefined,
  dismissedVersion?: string
): boolean {
  const dismissed = String(dismissedVersion || '').trim();
  if (!res || !res.ok || !res.hasUpdate || !dismissed) return false;
  const id = resolvePluginUpdateIdentity(res);
  if (!id) return false;
  if (dismissed === id) return true;
  if (res.channel === 'release' && normalizeVersionStr(dismissed) === normalizeVersionStr(id)) return true;
  return false;
}

/** 将成功的更新检查结果提炼为可供 Toast/首页胶囊/看板横幅消费的轻量提示摘要。 */
export function toPluginUpdateNotice(
  res: PluginUpdateCheckResult | null | undefined,
  dismissedVersion?: string
): PluginUpdateNotice | null {
  if (!res || !res.ok || !res.hasUpdate) return null;
  if (isPluginUpdateDismissed(res, dismissedVersion)) return null;
  const versionId = resolvePluginUpdateIdentity(res);
  if (!versionId) return null;
  const highlights: string[] = [];
  for (const entry of res.entries || []) {
    for (const h of entry.highlights || []) {
      const cleaned = String(h || '').trim();
      if (cleaned) highlights.push(cleaned);
      if (highlights.length >= 4) break;
    }
    if (highlights.length >= 4) break;
  }
  return {
    channel: res.channel,
    versionId,
    currentVersion: res.currentVersion,
    latestVersion: res.latestVersion,
    latestTag: res.latestTag,
    ...(res.latestCommit ? { latestCommit: res.latestCommit } : {}),
    aheadCount: res.aheadCount,
    releaseUrl: res.releaseUrl || `${res.repoUrl}/releases`,
    canOneClickUpdate: Boolean(res.canOneClickUpdate),
    checkedAtMs: res.checkedAtMs,
    highlights
  };
}

function readPersistedUpdateCacheRaw(dataDir: string): PersistedUpdateCheckCache | null {
  const filePath = join(dataDir, UPDATE_CHECK_CACHE_FILE);
  try {
    if (!existsSync(filePath) || lstatSync(filePath).isSymbolicLink()) return null;
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as PersistedUpdateCheckCache;
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writePersistedUpdateCacheRaw(dataDir: string, payload: PersistedUpdateCheckCache): void {
  const filePath = join(dataDir, UPDATE_CHECK_CACHE_FILE);
  try {
    mkdirSync(dataDir, { recursive: true });
    if (existsSync(filePath) && lstatSync(filePath).isSymbolicLink()) return;
    const tmp = `${filePath}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(payload, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, filePath);
  } catch {
    // 缓存写入异常绝不影响主流程
  }
}

function isCachedResultMatchingCurrent(
  cached: PluginUpdateCheckResult | undefined,
  currentState: PluginUpdateState
): cached is PluginUpdateCheckResult {
  if (!cached || !cached.ok) return false;
  if (cached.channel !== currentState.channel) return false;
  if (cached.repoUrl !== currentState.repoUrl) return false;
  if (normalizeVersionStr(cached.currentVersion) !== normalizeVersionStr(currentState.currentVersion)) return false;
  if (currentState.currentCommit && cached.currentCommit && cached.currentCommit !== currentState.currentCommit) {
    return false;
  }
  return true;
}

/** 纯本地只读加载与当前版本及渠道一致的最近一次更新检查缓存（绝不发起网络请求）。 */
export function readCachedPluginUpdateCheck(
  dataDir: string,
  currentState: PluginUpdateState
): PluginUpdateCheckResult | null {
  const raw = readPersistedUpdateCacheRaw(dataDir);
  if (!raw || !isCachedResultMatchingCurrent(raw.result, currentState)) return null;
  return raw.result;
}

/** 将最新检查结果持久化至插件数据目录，供多端复用与节流。 */
export function saveCachedPluginUpdateCheck(
  dataDir: string,
  res: PluginUpdateCheckResult,
  nowMs = Date.now()
): void {
  const prev = readPersistedUpdateCacheRaw(dataDir);
  if (res.ok) {
    writePersistedUpdateCacheRaw(dataDir, {
      schemaVersion: 1,
      savedAtMs: nowMs,
      result: res
    });
    return;
  }
  writePersistedUpdateCacheRaw(dataDir, {
    schemaVersion: 1,
    savedAtMs: prev?.savedAtMs ?? nowMs,
    lastFailedAtMs: nowMs,
    ...(prev?.result ? { result: prev.result } : {})
  });
}

/** 清理已持久化的更新检查缓存（例如执行升级或切换渠道后调用）。 */
export function clearCachedPluginUpdateCheck(dataDir: string): void {
  const filePath = join(dataDir, UPDATE_CHECK_CACHE_FILE);
  try {
    if (existsSync(filePath) && !lstatSync(filePath).isSymbolicLink()) {
      unlinkSync(filePath);
    }
  } catch {
    // 忽略清理异常
  }
}

/** 判断当前时刻是否到期执行一次自动更新检查（纯函数，处理时钟回拨与错误退避）。 */
export function shouldRunAutoPluginUpdateCheck(input: {
  enabled: boolean;
  lastCheckedAtMs: number | null;
  lastFailedAtMs: number | null;
  nowMs?: number;
  intervalMs?: number;
  errorBackoffMs?: number;
}): boolean {
  if (!input.enabled) return false;
  const now = input.nowMs ?? Date.now();
  const interval = Math.max(60_000, input.intervalMs ?? AUTO_UPDATE_CHECK_INTERVAL_MS);
  const backoff = Math.max(60_000, input.errorBackoffMs ?? AUTO_UPDATE_ERROR_BACKOFF_MS);
  if (
    typeof input.lastFailedAtMs === 'number' &&
    Number.isFinite(input.lastFailedAtMs) &&
    now >= input.lastFailedAtMs &&
    now - input.lastFailedAtMs < backoff
  ) {
    return false;
  }
  if (
    typeof input.lastCheckedAtMs === 'number' &&
    Number.isFinite(input.lastCheckedAtMs) &&
    now >= input.lastCheckedAtMs &&
    now - input.lastCheckedAtMs < interval
  ) {
    return false;
  }
  return true;
}

export interface AutoUpdateCheckOutcome {
  checked: boolean;
  fromCache: boolean;
  result: PluginUpdateCheckResult | null;
  notice: PluginUpdateNotice | null;
}

/**
 * 节流式自动更新检查：
 * - 严格尊重 settings.updates.autoCheck 开关（关闭时零联网）；
 * - 6 小时内命中同版本缓存直接复用，零网络请求；
 * - 绝不静默下载或覆盖文件，仅返回检查结果与轻量新版本提示摘要。
 */
export async function checkPluginUpdateIfDue(
  pluginRoot: string,
  dataDir: string,
  options?: {
    settings?: PluginSettings;
    force?: boolean;
    nowMs?: number;
    intervalMs?: number;
    errorBackoffMs?: number;
    deps?: SelfUpdateRuntimeDeps;
  }
): Promise<AutoUpdateCheckOutcome> {
  const settings = options?.settings;
  const enabled = settings?.updates?.autoCheck !== false;
  const dismissedVersion = settings?.updates?.dismissedVersion || '';
  const nowMs = options?.nowMs ?? Date.now();
  const local = readPluginUpdateState(pluginRoot, settings);
  const rawCache = readPersistedUpdateCacheRaw(dataDir);
  const matchedCached = rawCache && isCachedResultMatchingCurrent(rawCache.result, local) ? rawCache.result : null;

  if (!options?.force && !enabled) {
    return {
      checked: false,
      fromCache: Boolean(matchedCached),
      result: matchedCached,
      notice: null
    };
  }

  const due =
    Boolean(options?.force) ||
    shouldRunAutoPluginUpdateCheck({
      enabled,
      lastCheckedAtMs: matchedCached?.checkedAtMs ?? null,
      lastFailedAtMs: rawCache?.lastFailedAtMs ?? null,
      nowMs,
      intervalMs: options?.intervalMs,
      errorBackoffMs: options?.errorBackoffMs
    });

  if (!due) {
    return {
      checked: false,
      fromCache: Boolean(matchedCached),
      result: matchedCached,
      notice: toPluginUpdateNotice(matchedCached, dismissedVersion)
    };
  }

  const inFlightKey = `${resolve(pluginRoot)}::${resolve(dataDir)}::${local.channel}`;
  if (!options?.force) {
    const existing = inFlightAutoCheckMap.get(inFlightKey);
    if (existing) return existing;
  }

  const task = (async (): Promise<AutoUpdateCheckOutcome> => {
    const fresh = await checkPluginUpdate(pluginRoot, {
      channel: local.channel,
      settings,
      deps: options?.deps
    });
    const normalizedFresh: PluginUpdateCheckResult =
      typeof options?.nowMs === 'number' && Number.isFinite(options.nowMs)
        ? { ...fresh, checkedAtMs: options.nowMs }
        : fresh;
    saveCachedPluginUpdateCheck(dataDir, normalizedFresh, nowMs);
    const effective = normalizedFresh.ok ? normalizedFresh : matchedCached;
    return {
      checked: true,
      fromCache: !normalizedFresh.ok && Boolean(matchedCached),
      result: effective,
      notice: toPluginUpdateNotice(effective, dismissedVersion)
    };
  })();

  if (!options?.force) {
    inFlightAutoCheckMap.set(inFlightKey, task);
    void task.finally(() => {
      if (inFlightAutoCheckMap.get(inFlightKey) === task) {
        inFlightAutoCheckMap.delete(inFlightKey);
      }
    });
  }
  return task;
}
