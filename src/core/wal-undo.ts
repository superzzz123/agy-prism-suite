// 被动行级 WAL 文件修改前快照与安全一键撤回引擎（零外部依赖）
// 严格执行工作区路径牢笼、符号链接拦截、敏感文件屏蔽与 LRU 容量淘汰；恢复前自动留存反向快照防误操作

import { createHash, randomBytes } from 'node:crypto';
import {
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
  type Stats
} from 'node:fs';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { BLOCKED_EXTS, BLOCKED_SEGMENTS, isSensitiveFilePath } from '../shared/security-utils.js';
import type { WalDiffResult, WalSnapshotMeta } from '../shared/types.js';

const WAL_INDEX_FILE = 'index.json';
const WAL_LOCK_FILE = '.index.lock';
const MAX_ENTRIES = 300;
const MAX_DIFF_BYTES = 2 * 1024 * 1024;
const ORPHAN_BAK_GRACE_MS = 5 * 60 * 1000;
const LOCK_SLEEP_BUF = typeof SharedArrayBuffer !== 'undefined' ? new Int32Array(new SharedArrayBuffer(4)) : null;

function sleepSyncMs(ms: number): void {
  if (LOCK_SLEEP_BUF) {
    try {
      Atomics.wait(LOCK_SLEEP_BUF, 0, 0, ms);
      return;
    } catch { /* 环境禁用了 Atomics.wait 时回退短等待 */ }
  }
  const waitUntil = Date.now() + ms;
  while (Date.now() < waitUntil) { /* 兜底让步 */ }
}

function walRoot(dataDir: string): string {
  return join(dataDir, 'wal');
}

function withWalLock<T>(dataDir: string, fn: () => T, onTimeout?: () => T): T {
  const dir = walRoot(dataDir);
  mkdirSync(dir, { recursive: true });
  const lockPath = join(dir, WAL_LOCK_FILE);
  let fd: number | null = null;
  const deadline = Date.now() + 1500;
  while (fd === null) {
    try {
      fd = openSync(lockPath, 'wx', 0o600);
      writeFileSync(fd, `${process.pid}:${Date.now()}\n`, 'utf8');
    } catch {
      // 回收超过 10s 的僵死锁
      try {
        const st = statSync(lockPath);
        if (Date.now() - st.mtimeMs > 10_000) {
          rmSync(lockPath, { force: true });
          continue;
        }
      } catch {
        continue;
      }
      if (Date.now() >= deadline) break;
      sleepSyncMs(15);
    }
  }
  if (fd === null) {
    // 超时不无锁穿透覆写 index.json，避免并发 lost update
    if (onTimeout) return onTimeout();
    throw new Error('WAL 索引锁等待超时');
  }
  try {
    return fn();
  } finally {
    try { closeSync(fd); } catch { /* 忽略 */ }
    try { rmSync(lockPath, { force: true }); } catch { /* 忽略 */ }
  }
}

function loadIndex(dataDir: string): WalSnapshotMeta[] {
  const idxPath = join(walRoot(dataDir), WAL_INDEX_FILE);
  try {
    if (!existsSync(idxPath) || lstatSync(idxPath).isSymbolicLink()) return [];
    const parsed = JSON.parse(readFileSync(idxPath, 'utf8'));
    return Array.isArray(parsed) ? (parsed as WalSnapshotMeta[]) : [];
  } catch {
    return [];
  }
}

function saveIndex(dataDir: string, entries: WalSnapshotMeta[]): void {
  const dir = walRoot(dataDir);
  mkdirSync(dir, { recursive: true });
  const idxPath = join(dir, WAL_INDEX_FILE);
  const tmp = `${idxPath}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    writeFileSync(tmp, `${JSON.stringify(entries, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, idxPath);
  } finally {
    try { rmSync(tmp, { force: true }); } catch { /* 忽略 */ }
  }
}

function toShortPath(filePath: string): string {
  const parts = filePath.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts.length <= 2 ? filePath : `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
}

function relativeInsideRoot(realRoot: string, realTarget: string): string | null {
  const cmpRoot = process.platform === 'win32' ? realRoot.toLowerCase() : realRoot;
  const cmpTarget = process.platform === 'win32' ? realTarget.toLowerCase() : realTarget;
  if (cmpTarget === cmpRoot) return '';
  const rel = relative(cmpRoot, cmpTarget);
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null;
  return relative(realRoot, realTarget);
}

function tryLstat(p: string): Stats | null {
  try {
    return lstatSync(p);
  } catch {
    return null;
  }
}

function resolveWorkspaceRoots(workspaceRoots: string[]): string[] {
  const resolvedRoots: string[] = [];
  for (const root of workspaceRoots) {
    try {
      resolvedRoots.push(realpathSync(root));
    } catch {
      // 忽略无效工作区根
    }
  }
  return resolvedRoots;
}

function isInsideAuthorizedRoots(targetPath: string, workspaceRoots: string[], preResolvedRoots?: string[]): boolean {
  if (!targetPath || !isAbsolute(targetPath) || targetPath.includes('\0')) {
    return false;
  }
  if (targetPath.split(/[\\/]/).includes('..')) {
    return false;
  }
  if (isSensitiveFilePath(targetPath).sensitive) return false;
  try {
    const resolvedRoots = preResolvedRoots ?? resolveWorkspaceRoots(workspaceRoots);
    if (resolvedRoots.length === 0) return false;

    const normalizedTarget = resolve(targetPath);
    // 若目标路径存在（含悬空软链），通过 lstat 直接拦截任何符号链接或目录
    const targetLst = tryLstat(normalizedTarget);
    if (targetLst) {
      if (targetLst.isSymbolicLink() || !targetLst.isFile()) return false;
    }

    // 向上回溯找到最近已存在的祖先目录，同时记录尚未创建的尾部路径段
    const pendingParts: string[] = [];
    let existing = normalizedTarget;
    while (!tryLstat(existing)) {
      const parent = dirname(existing);
      if (parent === existing) return false;
      pendingParts.unshift(basename(existing));
      existing = parent;
    }

    // 校验已存在节点及其工作区内每一级父目录均非符号链接（防目录软链逃逸）
    const existingLst = tryLstat(existing);
    if (!existingLst || existingLst.isSymbolicLink()) return false;
    if (pendingParts.length > 0 && !existingLst.isDirectory()) return false;

    const realExisting = realpathSync(existing);
    const realTarget = pendingParts.length > 0 ? join(realExisting, ...pendingParts) : realExisting;

    let matchedRoot: string | null = null;
    let matchedRel: string | null = null;
    for (const realRoot of resolvedRoots) {
      const rel = relativeInsideRoot(realRoot, realTarget);
      if (rel !== null) {
        matchedRoot = realRoot;
        matchedRel = rel;
        break;
      }
    }
    if (matchedRoot === null || matchedRel === null) return false;

    // 沿相对路径逐段检查工作区内是否存在目录软链
    let cursor = matchedRoot;
    const relParts = matchedRel.split(/[\\/]/).filter(Boolean);
    for (const seg of relParts) {
      if (BLOCKED_SEGMENTS.has(seg.toLowerCase())) return false;
      cursor = join(cursor, seg);
      const st = tryLstat(cursor);
      if (st && st.isSymbolicLink()) return false;
    }

    // 对 realpath 后的最终路径再次校验敏感策略（阻断目录软链映射到 .git/config 或 .env）
    if (isSensitiveFilePath(realTarget).sensitive) return false;
    return true;
  } catch {
    return false;
  }
}

function pruneWalStorage(
  dataDir: string,
  entries: WalSnapshotMeta[],
  maxTotalBytes: number,
  protectedIds?: Set<string>
): WalSnapshotMeta[] {
  const dir = walRoot(dataDir);
  const sorted = [...entries].sort((a, b) => b.capturedAtMs - a.capturedAtMs);
  const kept: WalSnapshotMeta[] = [];
  let accBytes = 0;

  for (const item of sorted) {
    const isProtected = Boolean(protectedIds?.has(item.id));
    if (isProtected || (kept.length < MAX_ENTRIES && accBytes + item.bytes <= maxTotalBytes)) {
      kept.push(item);
      accBytes += item.bytes;
    } else {
      try {
        rmSync(join(dir, `${item.id}.bak`), { force: true });
      } catch {
        // 忽略清理失败
      }
    }
  }
  // 顺带回收超过保护宽限期且未登记在索引中的孤儿 .bak，防止进程异常退出导致目录增长
  const keptIds = new Set(kept.map((item) => item.id));
  const nowMs = Date.now();
  try {
    for (const name of readdirSync(dir)) {
      if (!name.endsWith('.bak')) continue;
      const id = name.slice(0, -4);
      if (keptIds.has(id)) continue;
      const fullPath = join(dir, name);
      const st = tryLstat(fullPath);
      if (st && st.isFile() && !st.isSymbolicLink() && nowMs - st.mtimeMs > ORPHAN_BAK_GRACE_MS) {
        try { rmSync(fullPath, { force: true }); } catch { /* 忽略清理失败 */ }
      }
    }
  } catch { /* 忽略目录扫描异常 */ }
  return kept;
}

export interface CaptureWalParams {
  dataDir: string;
  conversationId: string;
  stepIdx: number;
  toolName: string;
  filePaths: string[];
  workspaceRoots: string[];
  maxFileSizeMb?: number;
  maxTotalSizeMb?: number;
  protectedIds?: Set<string>;
}

/**
 * 在文件修改工具执行前被动捕获原文件快照
 */
export function captureWalSnapshots(params: CaptureWalParams): WalSnapshotMeta[] {
  const maxFileBytes = Math.max(1, params.maxFileSizeMb ?? 5) * 1024 * 1024;
  const maxTotalBytes = Math.max(20, params.maxTotalSizeMb ?? 100) * 1024 * 1024;
  const dir = walRoot(params.dataDir);
  mkdirSync(dir, { recursive: true });

  const resolvedRoots = resolveWorkspaceRoots(params.workspaceRoots);
  if (resolvedRoots.length === 0) return [];
  const uniquePaths = Array.from(new Set(params.filePaths.map((p) => p.trim()).filter(Boolean)));
  const staged: WalSnapshotMeta[] = [];

  // 读盘、哈希与写 .bak 在全局索引锁外执行，缩短临界区；单文件大小严格遵循 maxFileBytes 而非硬编码 1.5MB
  for (const filePath of uniquePaths) {
    if (!isInsideAuthorizedRoots(filePath, params.workspaceRoots, resolvedRoots)) continue;
    const lst = tryLstat(filePath);
    const existedBefore = lst !== null;
    if (existedBefore && BLOCKED_EXTS.has(extname(filePath).toLowerCase())) continue;

    let buf = Buffer.alloc(0);
    if (lst) {
      try {
        if (!lst.isFile() || lst.isSymbolicLink() || lst.size > maxFileBytes) continue;
        buf = readFileSync(filePath);
      } catch {
        continue;
      }
    }

    const nowMs = Date.now();
    const hash = createHash('sha256').update(buf).digest('hex');
    const id = `${nowMs}-${randomBytes(6).toString('hex')}`;

    if (existedBefore) {
      writeFileSync(join(dir, `${id}.bak`), buf, { mode: 0o600 });
    }

    staged.push({
      id,
      conversationId: params.conversationId || 'unknown',
      stepIdx: params.stepIdx,
      toolName: params.toolName,
      filePath,
      shortPath: toShortPath(filePath),
      capturedAtMs: nowMs,
      existedBefore,
      bytes: buf.length,
      sha256: hash
    });
  }

  if (staged.length === 0) return [];

  return withWalLock(
    params.dataDir,
    () => {
      const index = loadIndex(params.dataDir);
      for (const meta of staged) index.unshift(meta);
      const pruned = pruneWalStorage(params.dataDir, index, maxTotalBytes, params.protectedIds);
      saveIndex(params.dataDir, pruned);
      return staged;
    },
    () => {
      // 锁超时放弃入库并清理本次暂存的 .bak，避免孤儿文件与索引竞态
      for (const meta of staged) {
        if (meta.existedBefore) {
          try { rmSync(join(dir, `${meta.id}.bak`), { force: true }); } catch { /* 忽略 */ }
        }
      }
      return [];
    }
  );
}

export function listWalSnapshots(dataDir: string, conversationId?: string, limit = 40): WalSnapshotMeta[] {
  const all = loadIndex(dataDir);
  const filtered = conversationId ? all.filter((e) => e.conversationId === conversationId) : all;
  const safeLimit = Number.isFinite(limit) ? Math.floor(limit) : 40;
  return filtered.slice(0, Math.max(1, Math.min(200, safeLimit)));
}

/**
 * 行级 Unified Diff 计算（共同前后缀裁切 + 限额内真 LCS 分 hunk Diff，超限降级摘要防卡顿）
 */
function buildLineUnifiedDiff(beforeText: string, afterText: string, fileLabel: string): {
  changed: boolean;
  addedLines: number;
  removedLines: number;
  unifiedDiff: string;
} {
  if (beforeText === afterText) {
    return { changed: false, addedLines: 0, removedLines: 0, unifiedDiff: '' };
  }
  const a = beforeText.split(/\r?\n/);
  const b = afterText.split(/\r?\n/);

  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }

  const midA = a.slice(prefix, a.length - suffix);
  const midB = b.slice(prefix, b.length - suffix);
  const out: string[] = [
    `--- a/${fileLabel} (WAL 快照)`,
    `+++ b/${fileLabel} (当前磁盘)`
  ];

  // 限额内（矩阵 <= 400,000 单元格）使用真 LCS 精确生成多 hunk diff，避免分散改动虚增统计
  if (midA.length * midB.length <= 400_000 && midA.length <= 900 && midB.length <= 900) {
    const m = midA.length;
    const n = midB.length;
    const dp = new Uint32Array((m + 1) * (n + 1));
    const stride = n + 1;
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        dp[i * stride + j] =
          midA[i] === midB[j]
            ? dp[(i + 1) * stride + (j + 1)] + 1
            : Math.max(dp[(i + 1) * stride + j], dp[i * stride + (j + 1)]);
      }
    }
    type Op = { kind: ' ' | '-' | '+'; line: string; lineA: number; lineB: number };
    const ops: Op[] = [];
    let i = 0;
    let j = 0;
    let addedLines = 0;
    let removedLines = 0;
    while (i < m || j < n) {
      if (i < m && j < n && midA[i] === midB[j]) {
        ops.push({ kind: ' ', line: midA[i], lineA: prefix + i + 1, lineB: prefix + j + 1 });
        i++;
        j++;
      } else if (i < m && (j === n || dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)])) {
        ops.push({ kind: '-', line: midA[i], lineA: prefix + i + 1, lineB: prefix + j + 1 });
        removedLines++;
        i++;
      } else {
        ops.push({ kind: '+', line: midB[j], lineA: prefix + i + 1, lineB: prefix + j + 1 });
        addedLines++;
        j++;
      }
    }

    // 提取变更区段及前后 2 行上下文拼成多个 hunk
    const ctx = 2;
    const ranges: Array<{ start: number; end: number }> = [];
    for (let idx = 0; idx < ops.length; idx++) {
      if (ops[idx].kind === ' ') continue;
      const start = Math.max(0, idx - ctx);
      const end = Math.min(ops.length - 1, idx + ctx);
      if (ranges.length > 0 && start <= ranges[ranges.length - 1].end + 1) {
        ranges[ranges.length - 1].end = end;
      } else {
        ranges.push({ start, end });
      }
    }
    let emitted = 0;
    for (const r of ranges) {
      const slice = ops.slice(r.start, r.end + 1);
      const startA = slice[0]?.lineA ?? prefix + 1;
      const startB = slice[0]?.lineB ?? prefix + 1;
      const countA = slice.filter((o) => o.kind !== '+').length;
      const countB = slice.filter((o) => o.kind !== '-').length;
      out.push(`@@ -${startA},${countA} +${startB},${countB} @@`);
      for (const o of slice) {
        if (emitted >= 360) {
          out.push('... (diff output truncated at 360 lines)');
          return { changed: true, addedLines, removedLines, unifiedDiff: out.join('\n') };
        }
        out.push(`${o.kind}${o.line}`);
        emitted++;
      }
    }
    return { changed: true, addedLines, removedLines, unifiedDiff: out.join('\n') };
  }

  // 大范围变更摘要降级模式
  out.push(`@@ -${prefix + 1},${midA.length} +${prefix + 1},${midB.length} @@ (大范围变更摘要模式)`);
  const ctxBefore = a.slice(Math.max(0, prefix - 2), prefix);
  const ctxAfter = a.slice(a.length - suffix, Math.min(a.length, a.length - suffix + 2));

  for (const l of ctxBefore) out.push(` ${l}`);
  for (const l of midA.slice(0, 120)) out.push(`-${l}`);
  if (midA.length > 120) out.push(`-...(${midA.length - 120} lines omitted)`);
  for (const l of midB.slice(0, 120)) out.push(`+${l}`);
  if (midB.length > 120) out.push(`+...(${midB.length - 120} lines omitted)`);
  for (const l of ctxAfter) out.push(` ${l}`);

  return {
    changed: true,
    addedLines: midB.length,
    removedLines: midA.length,
    unifiedDiff: out.join('\n')
  };
}

function isBinaryBuffer(buf: Buffer): boolean {
  const sample = buf.subarray(0, Math.min(buf.length, 8192));
  return sample.includes(0);
}

/**
 * 查看指定 WAL 快照与当前磁盘文件的行级 Diff（含软链、敏感文件、普通文件与体积安全校验）
 */
export function computeWalDiff(
  dataDir: string,
  snapshotId: string,
  workspaceRoots?: string[]
): WalDiffResult {
  const fail = (error: string, filePath = ''): WalDiffResult => ({
    ok: false,
    snapshotId,
    filePath,
    changed: false,
    addedLines: 0,
    removedLines: 0,
    unifiedDiff: '',
    error
  });

  const entry = loadIndex(dataDir).find((e) => e.id === snapshotId);
  if (!entry) return fail('未找到指定 WAL 快照');

  try {
    if (isSensitiveFilePath(entry.filePath).sensitive) {
      return fail('安全拦截：禁止对比敏感路径文件', entry.filePath);
    }
    if (workspaceRoots && workspaceRoots.length > 0 && !isInsideAuthorizedRoots(entry.filePath, workspaceRoots)) {
      return fail('安全拦截：目标文件超出已授权工作区边界', entry.filePath);
    }

    const bakPath = join(walRoot(dataDir), `${entry.id}.bak`);
    let beforeBuf = Buffer.alloc(0);
    if (entry.existedBefore && existsSync(bakPath)) {
      const bakLst = tryLstat(bakPath);
      if (!bakLst || bakLst.isSymbolicLink() || !bakLst.isFile()) {
        return fail('WAL 备份文件异常', entry.filePath);
      }
      if (bakLst.size > MAX_DIFF_BYTES) {
        return fail('WAL 备份文件超过 2 MB，跳过行级 Diff', entry.filePath);
      }
      beforeBuf = readFileSync(bakPath);
    }

    let afterBuf = Buffer.alloc(0);
    const curLst = tryLstat(entry.filePath);
    if (curLst) {
      if (curLst.isSymbolicLink() || !curLst.isFile()) {
        return fail('安全拦截：目标当前不是普通文件（可能为符号链接或目录）', entry.filePath);
      }
      const realCur = realpathSync(entry.filePath);
      if (isSensitiveFilePath(realCur).sensitive) {
        return fail('安全拦截：真实目标路径命中敏感文件策略', entry.filePath);
      }
      if (curLst.size > MAX_DIFF_BYTES) {
        return fail('目标文件超过 2 MB，跳过行级 Diff', entry.filePath);
      }
      afterBuf = readFileSync(realCur);
    }

    if (isBinaryBuffer(beforeBuf) || isBinaryBuffer(afterBuf)) {
      const changed = !beforeBuf.equals(afterBuf);
      return {
        ok: true,
        snapshotId: entry.id,
        filePath: entry.filePath,
        changed,
        addedLines: 0,
        removedLines: 0,
        unifiedDiff: changed
          ? `Binary files a/${entry.shortPath} (${beforeBuf.length}B) and b/${entry.shortPath} (${afterBuf.length}B) differ`
          : ''
      };
    }

    const diff = buildLineUnifiedDiff(beforeBuf.toString('utf8'), afterBuf.toString('utf8'), entry.shortPath);
    return {
      ok: true,
      snapshotId: entry.id,
      filePath: entry.filePath,
      ...diff
    };
  } catch (err) {
    return fail(`计算 Diff 失败：${err instanceof Error ? err.message : String(err)}`, entry.filePath);
  }
}

export interface RestoreWalOptions {
  maxFileSizeMb?: number;
  maxTotalSizeMb?: number;
}

/**
 * 一键恢复指定 WAL 快照（强制校验工作区路径牢笼 + 先读入并校验 SHA-256 防止反向快照淘汰销毁自身 + 保留原文件权限）
 */
export function restoreWalSnapshot(
  dataDir: string,
  snapshotId: string,
  workspaceRoots: string[],
  options?: RestoreWalOptions
): { ok: boolean; filePath: string; reverseSnapshotId?: string; message: string } {
  const entry = loadIndex(dataDir).find((e) => e.id === snapshotId);
  if (!entry) {
    return { ok: false, filePath: '', message: '未找到指定 WAL 快照' };
  }
  if (!isInsideAuthorizedRoots(entry.filePath, workspaceRoots)) {
    return { ok: false, filePath: entry.filePath, message: '安全拦截：目标文件超出已授权工作区边界或命中敏感路径' };
  }

  // 在写反向快照之前先把待恢复的 .bak 读入内存并校验 SHA-256，防止 LRU 淘汰销毁当前正在恢复的备份
  let restoreContent: Buffer | null = null;
  if (entry.existedBefore) {
    const bakPath = join(walRoot(dataDir), `${entry.id}.bak`);
    const bakLst = tryLstat(bakPath);
    if (!bakLst || bakLst.isSymbolicLink() || !bakLst.isFile()) {
      return { ok: false, filePath: entry.filePath, message: 'WAL 备份内容文件已丢失' };
    }
    restoreContent = readFileSync(bakPath);
    const actualSha = createHash('sha256').update(restoreContent).digest('hex');
    if (entry.sha256 && actualSha !== entry.sha256) {
      return { ok: false, filePath: entry.filePath, message: '安全拦截：WAL 备份 SHA-256 校验不一致，已中止恢复' };
    }
  }

  // 恢复前留存当前磁盘状态作为反向快照（透传配额上限并保护 entry.id 不被 LRU 淘汰）
  const reverse = captureWalSnapshots({
    dataDir,
    conversationId: entry.conversationId,
    stepIdx: entry.stepIdx,
    toolName: 'wal_restore_backup',
    filePaths: [entry.filePath],
    workspaceRoots,
    maxFileSizeMb: options?.maxFileSizeMb,
    maxTotalSizeMb: options?.maxTotalSizeMb,
    protectedIds: new Set([entry.id])
  });

  const tmp = `${entry.filePath}.prism-wal.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    if (!entry.existedBefore) {
      const curLst = tryLstat(entry.filePath);
      if (curLst && !curLst.isSymbolicLink() && curLst.isFile()) {
        unlinkSync(entry.filePath);
      }
      return {
        ok: true,
        filePath: entry.filePath,
        reverseSnapshotId: reverse[0]?.id,
        message: `已撤回新建文件：${entry.shortPath}`
      };
    }

    const prevMode = tryLstat(entry.filePath)?.mode;
    mkdirSync(dirname(entry.filePath), { recursive: true });
    writeFileSync(tmp, restoreContent!, prevMode ? { mode: prevMode & 0o777 } : undefined);
    renameSync(tmp, entry.filePath);
    return {
      ok: true,
      filePath: entry.filePath,
      reverseSnapshotId: reverse[0]?.id,
      message: `已安全恢复 ${entry.shortPath} 至步骤 #${entry.stepIdx} 修改前状态`
    };
  } catch (err) {
    return { ok: false, filePath: entry.filePath, message: `恢复失败：${String(err)}` };
  } finally {
    try { rmSync(tmp, { force: true }); } catch { /* 忽略 */ }
  }
}

export function clearWalSnapshots(dataDir: string): number {
  const dir = walRoot(dataDir);
  if (!existsSync(dir)) return 0;
  let removed = 0;
  for (const f of readdirSync(dir)) {
    try {
      rmSync(join(dir, f), { force: true });
      removed++;
    } catch {
      // 忽略
    }
  }
  return removed;
}
