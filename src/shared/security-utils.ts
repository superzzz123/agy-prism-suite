// 共享安全、脱敏与工作区路径牢笼工具（纯 Node 标准库，零外部依赖）
// 统一服务于 compact-rehydrate、Smart Handoff、Markdown 导出、SVG 体检卡与 Webhook 摘要脱敏

import { closeSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs';
import { basename, extname, isAbsolute, relative, sep } from 'node:path';

export const BLOCKED_SEGMENTS = new Set([
  '.git',
  'node_modules',
  '__pycache__',
  '.ssh',
  '.aws',
  '.gnupg',
  '.kube',
  '.docker',
  'tmp',
  'temp'
]);

export const BLOCKED_NAME_REGEX = /^(\.env.*|.*secret.*|.*credential.*|token\.json|id_rsa.*|id_ed25519.*)$/i;

export const ALLOWED_ENV_EXAMPLES = /^\.env\.(example|sample|template|dist)$/i;

const SOURCE_CODE_EXTS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.java', '.kt', '.py', '.go',
  '.rs', '.c', '.cc', '.cpp', '.h', '.hpp', '.cs', '.rb', '.php', '.swift',
  '.vue', '.svelte', '.md', '.css', '.scss', '.less', '.html'
]);

export const BLOCKED_EXTS = new Set([
  '.pem',
  '.key',
  '.ppk',
  '.p8',
  '.gpg',
  '.db',
  '.sqlite',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.mp4',
  '.pdf',
  '.zip',
  '.tar',
  '.gz',
  '.wasm',
  '.exe',
  '.dll',
  '.so',
  '.dylib'
]);

/**
 * 校验 conversationId 仅包含安全单段字符，杜绝目录穿越（禁止 .. / \ 与空字节）
 */
export function isSafeConversationId(conversationId: string): boolean {
  const cleaned = typeof conversationId === 'string' ? conversationId.trim() : '';
  if (!cleaned || cleaned.length > 128) return false;
  if (cleaned === '.' || cleaned === '..' || cleaned.includes('..')) return false;
  return /^[A-Za-z0-9._-]+$/.test(cleaned);
}

/**
 * 仅从文件尾部按字节窗口只读读取 UTF-8 文本，避免大体积 transcript.jsonl 触发全量内存膨胀；
 * 若命中符号链接或非普通文件则返回 null。
 */
export function readFileTailUtf8(
  filePath: string,
  maxBytes: number
): { content: string; truncated: boolean; size: number; mtimeMs: number } | null {
  try {
    const lst = lstatSync(filePath);
    if (lst.isSymbolicLink() || !lst.isFile()) return null;
    if (lst.size <= 0) {
      return { content: '', truncated: false, size: 0, mtimeMs: lst.mtimeMs };
    }
    const safeMax = Math.max(4096, Math.floor(maxBytes));
    const readSize = Math.min(lst.size, safeMax);
    const offset = Math.max(0, lst.size - readSize);
    const fd = openSync(filePath, 'r');
    try {
      const buf = Buffer.alloc(readSize);
      let total = 0;
      while (total < readSize) {
        const n = readSync(fd, buf, total, readSize - total, offset + total);
        if (n <= 0) break;
        total += n;
      }
      let content = buf.subarray(0, total).toString('utf8');
      if (offset > 0) {
        const firstNl = content.indexOf('\n');
        content = firstNl >= 0 ? content.slice(firstNl + 1) : '';
      }
      return {
        content,
        truncated: offset > 0,
        size: lst.size,
        mtimeMs: lst.mtimeMs
      };
    } finally {
      closeSync(fd);
    }
  } catch {
    return null;
  }
}

/**
 * 脱敏常见凭据、PEM 私钥、Bearer/Basic Token、URL 凭据、云厂商密钥、JWT 与 JSON/KV 敏感参数
 */
export function redactSecrets(text: string): string {
  if (!text) return '';
  return text
    .replace(
      /-----BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY-----[\s\S]{1,16384}?-----END [A-Z0-9 ]{0,40}PRIVATE KEY-----/g,
      '[REDACTED_PRIVATE_KEY]'
    )
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{12,}/gi, '$1 [REDACTED]')
    .replace(/\b([a-z][a-z0-9+.-]{1,15}:\/\/[^:\s/@"'<>]{1,128}:)([^@\s/"'<>]{1,256})(@)/gi, '$1[REDACTED]$3')
    .replace(
      /\b(sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,}|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,}|xox[baprs]-[0-9A-Za-z-]{12,}|glpat-[A-Za-z0-9_-]{12,})\b/g,
      '[REDACTED_TOKEN]'
    )
    .replace(/\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_JWT]')
    .replace(
      /(["']?\b(?:password|passwd|secret|api[_-]?key|api[_-]?secret|access[_-]?token|refresh[_-]?token|auth[_-]?token|session[_-]?token|token|private[_-]?key|client[_-]?secret|webhook[_-]?url)\b["']?\s*[:=]\s*["']?)(?!\[REDACTED(?:_[A-Z]+)*\])([^\s"',;}\]]{6,})/gi,
      '$1[REDACTED]'
    );
}

/**
 * 去除系统注入包裹标签，提取纯净用户/对话文本
 */
export function stripSystemNoise(text: string): string {
  if (!text) return '';
  return text
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, '')
    .replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/g, '')
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/g, '')
    .replace(/<CONTEXT_SUMMARY>[\s\S]*?<\/CONTEXT_SUMMARY>/g, '')
    .replace(/<\/?USER_REQUEST>/g, '')
    .trim();
}

/**
 * 强力脱敏文本用于对外分享（如 SVG 体检卡）：剥离绝对路径、邮箱、UUID 与凭据
 */
export function sanitizeShareText(text: string): string {
  return redactSecrets(text)
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[ID]')
    .replace(/\b[A-Za-z0-9_%+-]{1,64}(?:\.[A-Za-z0-9_%+-]{1,64}){0,8}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){1,8}\b/g, '[EMAIL]')
    .replace(
      /(?:~\/|\/(?:Users|home|root|var|tmp|opt|etc|private|Volumes|mnt\/[a-z])\/|[A-Za-z]:[\\/]|\\\\[^\\\s"'<>|]{1,128}\\)[^\s"'<>|]{1,512}/gi,
      '[PATH]'
    );
}

/**
 * 掩码展示 Webhook URL（仅保留协议与主机，隐藏路径密钥）
 */
export function maskWebhookUrl(url: string): string {
  const cleaned = url.trim();
  if (!cleaned) return '';
  try {
    const u = new URL(cleaned);
    return `${u.protocol}//${u.host}/***`;
  } catch {
    return '[INVALID_URL]';
  }
}

function isRelativeInside(realRoot: string, realTarget: string): string | null {
  const cmpRoot = process.platform === 'win32' ? realRoot.toLowerCase() : realRoot;
  const cmpTarget = process.platform === 'win32' ? realTarget.toLowerCase() : realTarget;
  if (cmpTarget === cmpRoot) return '';
  const rel = relative(cmpRoot, cmpTarget);
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || rel.startsWith('../') || rel.startsWith('..\\') || isAbsolute(rel)) {
    return null;
  }
  // 返回原始大小写相对路径便于后续判断
  return relative(realRoot, realTarget);
}

/**
 * 校验文件是否位于授权工作区根内且非符号链接、非高危目录或敏感文件
 */
export function isSafeWorkspaceFile(filePath: string, workspaceRoots: string[]): boolean {
  if (!filePath || !isAbsolute(filePath) || filePath.includes('\0')) {
    return false;
  }
  if (filePath.split(/[\\/]/).includes('..')) {
    return false;
  }
  try {
    const lst = lstatSync(filePath);
    if (lst.isSymbolicLink() || !lst.isFile() || lst.size > 1_500_000) return false;
    const real = realpathSync(filePath);
    let matchedRel: string | null = null;
    for (const root of workspaceRoots) {
      try {
        const realRoot = realpathSync(root);
        const rel = isRelativeInside(realRoot, real);
        if (rel !== null) {
          matchedRel = rel;
          break;
        }
      } catch {
        // 忽略无效工作区根
      }
    }
    if (matchedRel === null) return false;
    // 仅检查工作区内部的相对路径段，避免 /tmp 下的合法工作区被祖先路径误杀
    const relParts = matchedRel.split(/[\\/]/).filter(Boolean).map((p) => p.toLowerCase());
    if (relParts.some((p) => BLOCKED_SEGMENTS.has(p))) return false;
    const name = basename(real);
    if (isSensitiveFilePath(real).sensitive) return false;
    if (BLOCKED_EXTS.has(extname(name).toLowerCase())) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * 判定路径是否命中敏感文件策略（可供后续安全护栏与导出过滤复用）
 */
export function isSensitiveFilePath(filePath: string): { sensitive: boolean; reason: string } {
  const normalized = (filePath || '').trim();
  if (!normalized) return { sensitive: false, reason: '' };
  const name = basename(normalized).replace(/[. ]+$/, '');
  if (ALLOWED_ENV_EXAMPLES.test(name)) {
    return { sensitive: false, reason: '' };
  }
  if (/^\.env(?:rc)?($|\.)/i.test(name)) {
    return { sensitive: true, reason: `敏感环境配置文件 (${name})` };
  }
  if (/(?:^|[\\/])\.git[\\/]config$/i.test(normalized)) {
    return { sensitive: true, reason: 'Git 仓库配置文件 (.git/config)' };
  }
  if (/(?:^|[\\/])\.(ssh|aws|gnupg|kube|docker)(?:[\\/]|$)/i.test(normalized)) {
    return { sensitive: true, reason: '系统凭据或密钥目录' };
  }
  const ext = extname(name).toLowerCase();
  if (
    ext === '.pem' ||
    ext === '.key' ||
    ext === '.ppk' ||
    ext === '.p8' ||
    ext === '.gpg' ||
    ext === '.p12' ||
    ext === '.pfx' ||
    ext === '.jks' ||
    ext === '.kdbx' ||
    ext === '.ovpn'
  ) {
    return { sensitive: true, reason: `密钥证书后缀 (${ext})` };
  }
  // 精确密钥/凭据文件名始终拦截；含 secret/credential 字样的常规业务源码文件放行避免误杀
  if (/^(token\.json|id_rsa.*|id_ed25519.*|\.npmrc|\.netrc|\.pypirc)$/i.test(name)) {
    return { sensitive: true, reason: `疑似密钥或凭据文件 (${name})` };
  }
  if (BLOCKED_NAME_REGEX.test(name) && !SOURCE_CODE_EXTS.has(ext)) {
    return { sensitive: true, reason: `疑似密钥或凭据文件 (${name})` };
  }
  return { sensitive: false, reason: '' };
}

/**
 * 按 UTF-8 字节上限安全截断文本，并自动闭合遗留 Markdown 代码围栏
 */
export function trimUtf8(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return text;
  const suffix = '\n...[truncated]';
  const reserve = Buffer.byteLength(`\n\`\`\`${suffix}`, 'utf8');
  const limit = Math.max(0, maxBytes - reserve);
  let out = text;
  while (out.length > 0 && Buffer.byteLength(out, 'utf8') > limit) {
    out = out.slice(0, Math.floor(out.length * 0.85));
  }
  // 避免在 UTF-16 代理对中间截断
  if (out.length > 0) {
    const code = out.charCodeAt(out.length - 1);
    if (code >= 0xd800 && code <= 0xdbff) out = out.slice(0, -1);
  }
  const fences = (out.match(/```/g) ?? []).length;
  return fences % 2 === 1 ? `${out}\n\`\`\`${suffix}` : `${out}${suffix}`;
}

function isBlockedPrivateOrMetaHost(rawHost: string): boolean {
  const host = rawHost.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
    return true;
  }
  // 仅在 IPv6 字面量（包含冒号）上执行 IPv6 保留段校验，防止误杀以 fc/fd 开头的公网域名（如 fcm.googleapis.com）
  if (host.includes(':')) {
    if (
      host === '::1' ||
      host === '::' ||
      /^fe[89ab][0-9a-f]?:/i.test(host) ||
      /^f[cd][0-9a-f]{0,2}:/i.test(host) ||
      /^ff[0-9a-f]{0,2}:/i.test(host) ||
      host.startsWith('::ffff:') ||
      /^::(?:0:){0,5}[0-9a-f]{1,4}:[0-9a-f]{1,4}$/i.test(host) ||
      /^::\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^64:ff9b(?::1)?:/i.test(host) ||
      /^2002:/i.test(host) ||
      /^2001:0?:/i.test(host) ||
      host.startsWith('100::')
    ) {
      return true;
    }
    return false;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true;
  }
  return false;
}

function parseBraceQuantifier(slice: string): { len: number; min: number; max: number } | null {
  const m = /^\{(\d+)(?:,(\d*))?\}/.exec(slice);
  if (!m) return null;
  const min = Number.parseInt(m[1], 10);
  const max = m[2] === undefined ? min : m[2] === '' ? Number.POSITIVE_INFINITY : Number.parseInt(m[2], 10);
  if (!Number.isFinite(min) || (Number.isFinite(max) && max < min)) return null;
  return { len: m[0].length, min, max };
}

/**
 * 共享正则抗 ReDoS 安全校验：
 * - 拒绝反向引用、超长模式、过深括号嵌套与语法错误；
 * - 数值化解析 `{m}`/`{m,}`/`{m,n}`（彻底堵死 `{020}` 前导零、`{1,4096}` 大区间与 `{1,3}`×N 变长量词绕过）；
 * - 拦截嵌套重复量词、重复分支分组、串联分支分组（`(a|aa)`×N）、过多可选分支分组（`(a|a)?`×N）、过多无界/宽区间量词（`a+a+a+`、`(.+)`×N）与过多可选链（`a?^N a^N`）；
 * - 子分组闭合时按各分支最大值向上累加至父组，杜绝括号包裹或 `|` 分支重置导致的计数绕过；
 * - 保留安全常用正则（如 `^BUG-[0-9]+`、`^(fix|bug)?[-:]\d+`、`^Turn (\d+)$`、`^v\d{1,3}\.\d{1,3}\.\d{1,3}$`）。
 */
export function assertSafeRegexPattern(pattern: string, flags = 'i', maxLength = 200): void {
  if (!pattern || pattern.length > maxLength) {
    throw new Error(`正则表达式不能超过 ${maxLength} 个字符`);
  }
  try {
    new RegExp(pattern, flags);
  } catch {
    throw new Error('正则表达式语法不合法');
  }

  interface RegexGroupStats {
    repeated: boolean;
    alternative: boolean;
    curWide: number;
    maxWide: number;
    curOptAlt: number;
    maxOptAlt: number;
    curOptional: number;
    maxOptional: number;
    curAltGroup: number;
    maxAltGroup: number;
  }

  const createGroupStats = (): RegexGroupStats => ({
    repeated: false,
    alternative: false,
    curWide: 0,
    maxWide: 0,
    curOptAlt: 0,
    maxOptAlt: 0,
    curOptional: 0,
    maxOptional: 0,
    curAltGroup: 0,
    maxAltGroup: 0
  });

  const checkGroupLimits = (group: RegexGroupStats): void => {
    if (group.curWide >= 3) {
      throw new Error('正则表达式包含过多重叠无界量词');
    }
    if (group.curOptAlt >= 4) {
      throw new Error('正则表达式包含过多可选分支分组');
    }
    if (group.curAltGroup >= 4) {
      throw new Error('正则表达式包含过多串联分支分组');
    }
    if (group.curOptional >= 10) {
      throw new Error('正则表达式包含过多可选或变长量词');
    }
  };

  const groups: RegexGroupStats[] = [createGroupStats()];

  const isWideBrace = (b: { min: number; max: number }): boolean =>
    b.max === Number.POSITIVE_INFINITY || b.max - b.min >= 4 || b.max >= 20;

  let inClass = false;
  let lastTokenWasQuantifier = false;

  for (let index = 0; index < pattern.length; index += 1) {
    const ch = pattern[index];
    if (ch === '\\') {
      const next = pattern[index + 1] ?? '';
      if (!inClass && (/[1-9]/.test(next) || (next === 'k' && pattern[index + 2] === '<'))) {
        throw new Error('正则表达式不能包含反向引用');
      }
      index += 1;
      lastTokenWasQuantifier = false;
      continue;
    }
    if (inClass) {
      if (ch === ']') inClass = false;
      continue;
    }
    if (ch === '[') {
      inClass = true;
      lastTokenWasQuantifier = false;
      continue;
    }
    if (ch === '(') {
      if (groups.length >= 16) {
        throw new Error('正则表达式括号嵌套过深');
      }
      groups.push(createGroupStats());
      lastTokenWasQuantifier = false;
      continue;
    }
    if (ch === ')' && groups.length > 1) {
      const group = groups.pop()!;
      const parent = groups.at(-1)!;
      const tail = pattern.slice(index + 1);
      const nextCh = tail[0] ?? '';
      const brace = nextCh === '{' ? parseBraceQuantifier(tail) : null;
      const repeats = nextCh === '+' || nextCh === '*' || Boolean(brace && brace.max > 1);
      const isOptional = nextCh === '?' || Boolean(brace && brace.min === 0 && brace.max === 1);
      const isFlexibleBrace = Boolean(brace && !isWideBrace(brace) && brace.max > brace.min);
      const isWide = nextCh === '+' || nextCh === '*' || Boolean(brace && isWideBrace(brace));

      if (repeats && (group.repeated || group.alternative)) {
        throw new Error('正则表达式包含危险嵌套量词或重复分支');
      }
      // 结算子组所有分支中的最大回溯计数，并累加到父组，防止括号包裹或 `|` 分支清零绕过全局限制
      const groupWide = Math.max(group.maxWide, group.curWide);
      const groupOptAlt = Math.max(group.maxOptAlt, group.curOptAlt);
      const groupOptional = Math.max(group.maxOptional, group.curOptional);
      const groupAltGroup = Math.max(group.maxAltGroup, group.curAltGroup) + (group.alternative ? 1 : 0);

      parent.repeated ||= group.repeated || repeats || isOptional || isFlexibleBrace;
      parent.alternative ||= group.alternative;
      parent.curWide += groupWide + (isWide ? 1 : 0);
      parent.curOptAlt += groupOptAlt + (isOptional && group.alternative ? 1 : 0);
      parent.curAltGroup += groupAltGroup;
      if (isWide) {
        parent.curOptional += groupOptional;
      } else if (isOptional) {
        parent.curOptional += groupOptional + 1;
      } else if (isFlexibleBrace && brace) {
        parent.curOptional += groupOptional + Math.min(4, brace.max - brace.min);
      } else {
        parent.curOptional += groupOptional;
      }
      checkGroupLimits(parent);

      // 跳过已由分组闭合消费的量词字符，避免下一轮循环重复计数
      if (brace) {
        index += brace.len;
        lastTokenWasQuantifier = true;
      } else if (nextCh === '+' || nextCh === '*' || nextCh === '?') {
        index += 1;
        lastTokenWasQuantifier = true;
      } else {
        lastTokenWasQuantifier = false;
      }
      continue;
    }
    if (ch === '|') {
      const top = groups.at(-1)!;
      top.alternative = true;
      top.maxWide = Math.max(top.maxWide, top.curWide);
      top.maxOptAlt = Math.max(top.maxOptAlt, top.curOptAlt);
      top.maxOptional = Math.max(top.maxOptional, top.curOptional);
      top.maxAltGroup = Math.max(top.maxAltGroup, top.curAltGroup);
      top.curWide = 0;
      top.curOptAlt = 0;
      top.curOptional = 0;
      top.curAltGroup = 0;
      lastTokenWasQuantifier = false;
      continue;
    }
    if (ch === '+' || ch === '*') {
      const top = groups.at(-1)!;
      top.repeated = true;
      top.curWide += 1;
      checkGroupLimits(top);
      lastTokenWasQuantifier = true;
      continue;
    }
    if (ch === '?') {
      // 忽略分组前缀 `(?:` / `(?=` 与惰性修饰符 `*?` / `+?` / `??` / `{...}?`
      if (pattern[index - 1] === '(' || lastTokenWasQuantifier) {
        lastTokenWasQuantifier = false;
        continue;
      }
      const top = groups.at(-1)!;
      top.repeated = true;
      top.curOptional += 1;
      checkGroupLimits(top);
      lastTokenWasQuantifier = true;
      continue;
    }
    if (ch === '{') {
      const brace = parseBraceQuantifier(pattern.slice(index));
      if (brace) {
        const top = groups.at(-1)!;
        if (brace.max > 1 || brace.min === 0) {
          top.repeated = true;
        }
        if (isWideBrace(brace)) {
          top.curWide += 1;
        } else if (brace.max > brace.min) {
          top.curOptional += Math.min(4, brace.max - brace.min);
        }
        checkGroupLimits(top);
        index += brace.len - 1;
        lastTokenWasQuantifier = true;
        continue;
      }
    }
    lastTokenWasQuantifier = false;
  }
}

/**
 * 校验外部 Webhook 地址格式：
 * - https:// 禁止嵌入式凭据与私网/回环/云元数据 IP 字面量（防 SSRF）；
 * - http:// 仅放行本地回环（127.0.0.1 / localhost / [::1]）用于本地调试。
 */
export function isAllowedWebhookUrl(rawUrl: string): boolean {
  const cleaned = (rawUrl || '').trim();
  if (!cleaned || cleaned.length > 512) return false;
  try {
    const parsed = new URL(cleaned);
    if (parsed.username || parsed.password) return false;
    if (parsed.protocol === 'https:') {
      return Boolean(parsed.hostname) && !isBlockedPrivateOrMetaHost(parsed.hostname);
    }
    if (parsed.protocol === 'http:') {
      const host = parsed.hostname.toLowerCase();
      return host === '127.0.0.1' || host === 'localhost' || host === '[::1]' || host === '::1';
    }
    return false;
  } catch {
    return false;
  }
}

const UNSAFE_READONLY_COMMAND_PREFIXES = new Set([
  'rm', 'sudo', 'su', 'chmod', 'chown', 'mv', 'dd', 'mkfs', 'eval', 'exec', 'xargs',
  'sh', 'bash', 'zsh', 'fish', 'cmd', 'powershell', 'pwsh', 'curl', 'wget', 'kill', 'pkill', 'killall'
]);

/** 共享只读白名单自定义前缀清洗（不依赖完整 settings.ts，避免拖拽全量配置与主题色板）。 */
export function normalizeReadonlyCommandCustomPrefixes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    // 必须在空白归一化前拒绝控制字符，避免隐藏的命令分隔符被洗成合法前缀。
    if (typeof item !== 'string' || /[\x00-\x1f\x7f]/.test(item)) continue;
    const prefix = item.trim().replace(/\s+/g, ' ');
    if (prefix.length > 80 || !/^[A-Za-z0-9._:@/-]+(?:\s+[A-Za-z0-9._:@/+=-]+)*$/.test(prefix)) continue;
    // 同时识别带路径或可执行扩展名的首词，避免绕过高危入口限制。
    const command = (prefix.split(' ')[0].split('/').pop() ?? '').toLowerCase().replace(/\.(?:exe|cmd|bat|com)$/, '');
    if (UNSAFE_READONLY_COMMAND_PREFIXES.has(command) || out.includes(prefix)) continue;
    out.push(prefix);
    if (out.length >= 20) break;
  }
  return out;
}

/**
 * 判断当前进程是否处于 Prism 内部后台 agy CLI Worker 环境（自动标题、桌宠快聊、思考摘要）。
 * 命中后 MCP 服务与 Hooks 须立即退化为空桩或空输出，杜绝递归拉起子进程与冗余工具注入。
 */
export function isPrismInternalWorkerEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  return (
    env.PRISM_INTERNAL_WORKER === '1' ||
    env.PRISM_MASCOT_WORKER === '1' ||
    env.PRISM_TITLE_WORKER === '1' ||
    env.PRISM_SUMMARY_WORKER === '1'
  );
}
