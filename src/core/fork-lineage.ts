// Antigravity v2.39+ Conversation Forking 与 /btw 分支血缘只读解析模块
// 严格遵守合规边界：仅对本机 SQLite 实施只读 Protobuf 解码，不触碰凭据、不改写数据库。

import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { decodeFields, firstNumber, firstString } from './protobuf.js';
import type { ConversationForkMeta, ConversationKind } from '../shared/types.js';

interface SqliteStatement {
  all(...params: unknown[]): Array<Record<string, unknown>>;
}

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  close(): void;
}

type DatabaseSyncCtor = new (path: string, options?: { readOnly?: boolean }) => SqliteDatabase;

let DatabaseSyncClass: DatabaseSyncCtor | null = null;
try {
  // 兼容 esbuild 内存 data: URI 动态导入（单测或无磁盘路径上下文）
  const baseUrl =
    typeof import.meta.url === 'string' && import.meta.url.startsWith('file:')
      ? import.meta.url
      : pathToFileURL(join(process.cwd(), 'package.json')).href;
  const req = createRequire(baseUrl);
  const sqliteMod = req('node:sqlite') as { DatabaseSync?: DatabaseSyncCtor };
  if (typeof sqliteMod?.DatabaseSync === 'function') {
    DatabaseSyncClass = sqliteMod.DatabaseSync;
  }
} catch {
  DatabaseSyncClass = null;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface DecodedParentReference {
  parentTrajectoryId: string;
  forkStepIndex: number;
  parentTrajectoryType: number;
  forkStepType: number;
  referenceType: number;
  parentConversationId: string;
}

export interface DecodedTrajectoryMetadata {
  projectId: string;
  worktreeId: string;
}

export interface DecodedSummaryForkInfo {
  forkedFromConversationId: string;
  hasChildForks: boolean;
}

export interface ConversationForkRecord {
  isFork: boolean;
  sessionKind: ConversationKind;
  parentConversationId: string | null;
  forkStepIndex: number | null;
  /** 分叉后属于本分支的起始步号（forkStepIndex + 1）；非分支会话为 0 */
  forkBase: number;
  trajectoryType: number;
  projectId: string;
  worktreeId: string | null;
}

const EMPTY_FORK_RECORD: ConversationForkRecord = {
  isFork: false,
  sessionKind: 'root',
  parentConversationId: null,
  forkStepIndex: null,
  forkBase: 0,
  trajectoryType: 4,
  projectId: '',
  worktreeId: null
};

const forkRecordCache = new Map<string, { stamp: string; record: ConversationForkRecord }>();

function normalizeUuid(raw: string): string {
  const trimmed = raw.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : '';
}

/** 从 conversation_summaries.raw_summary BLOB 提取顶级 Fork 父会话 ID（field 24）与子分支标记（field 29） */
export function decodeSummaryForkField(rawSummary: Uint8Array | null | undefined): DecodedSummaryForkInfo {
  if (!rawSummary || rawSummary.length === 0) {
    return { forkedFromConversationId: '', hasChildForks: false };
  }
  try {
    const fields = decodeFields(rawSummary);
    const forkedFrom = normalizeUuid(firstString(fields, 24));
    const hasChild = firstNumber(fields, 29, 0) > 0;
    return { forkedFromConversationId: forkedFrom, hasChildForks: hasChild };
  } catch {
    return { forkedFromConversationId: '', hasChildForks: false };
  }
}

/** 从单会话库 parent_references.data BLOB 提取分叉血缘与精确截止步号 */
export function decodeParentReferenceBlob(blob: Uint8Array | null | undefined): DecodedParentReference | null {
  if (!blob || blob.length === 0) return null;
  try {
    const f = decodeFields(blob);
    const parentTrajectoryId = normalizeUuid(firstString(f, 1));
    const forkStepIndex = firstNumber(f, 2, -1);
    const parentTrajectoryType = firstNumber(f, 3, 0);
    const forkStepType = firstNumber(f, 4, 0);
    const referenceType = firstNumber(f, 5, 0);
    const parentConversationId = normalizeUuid(firstString(f, 6));
    if (!parentConversationId && !parentTrajectoryId) return null;
    return {
      parentTrajectoryId,
      forkStepIndex: forkStepIndex >= 0 ? forkStepIndex : 0,
      parentTrajectoryType,
      forkStepType,
      referenceType,
      parentConversationId: parentConversationId || parentTrajectoryId
    };
  } catch {
    return null;
  }
}

/** 从单会话库 trajectory_metadata_blob.data 提取项目 ID（field 18）与 Worktree ID（field 19） */
export function decodeTrajectoryMetadataBlob(blob: Uint8Array | null | undefined): DecodedTrajectoryMetadata {
  if (!blob || blob.length === 0) return { projectId: '', worktreeId: '' };
  try {
    const f = decodeFields(blob);
    return {
      projectId: firstString(f, 18).trim(),
      worktreeId: firstString(f, 19).trim()
    };
  } catch {
    return { projectId: '', worktreeId: '' };
  }
}

/** 从单条 gen_metadata 字节计算稳定的脱敏去重短哈希（不包含任何正文或原始标识） */
export function buildGenerationDedupKey(executionId: string, requestId: string): string {
  const execClean = executionId.trim();
  const reqClean = requestId.trim();
  const raw = [execClean, reqClean].filter((s) => s.length >= 8 && /^[\x21-\x7e]+$/.test(s)).join('|');
  if (!raw) return '';
  return createHash('sha256').update(raw).digest('hex').slice(0, 16);
}

/** 在已打开的单会话只读 SQLite 连接上提取 Fork 血缘信息（零二次打开开销） */
export function readForkRecordFromOpenDb(db: SqliteDatabase, selfConversationId = ''): ConversationForkRecord {
  let trajectoryType = 4;
  let selfCid = selfConversationId.trim().toLowerCase();
  try {
    const metaRow = db.prepare('SELECT cascade_id, trajectory_type FROM trajectory_meta LIMIT 1').all()[0];
    if (metaRow) {
      const tType = Number(metaRow.trajectory_type ?? 4);
      if (Number.isFinite(tType) && tType > 0) trajectoryType = tType;
      if (!selfCid && typeof metaRow.cascade_id === 'string') {
        selfCid = metaRow.cascade_id.trim().toLowerCase();
      }
    }
  } catch {
    // 旧库可能无 trajectory_meta 表
  }

  let projectId = '';
  let worktreeId = '';
  try {
    const blobRow = db.prepare('SELECT data FROM trajectory_metadata_blob LIMIT 1').all()[0];
    if (blobRow?.data instanceof Uint8Array) {
      const decoded = decodeTrajectoryMetadataBlob(blobRow.data);
      projectId = decoded.projectId;
      worktreeId = decoded.worktreeId;
    }
  } catch {
    // 旧库可能无 trajectory_metadata_blob 表
  }

  let bestRef: DecodedParentReference | null = null;
  try {
    const refRows = db.prepare('SELECT data FROM parent_references ORDER BY idx').all();
    for (const row of refRows) {
      if (!(row.data instanceof Uint8Array)) continue;
      const decoded = decodeParentReferenceBlob(row.data);
      if (!decoded) continue;
      if (selfCid && decoded.parentConversationId.toLowerCase() === selfCid) continue;
      const isForkRef = decoded.referenceType === 2 || trajectoryType === 22;
      if (!isForkRef) continue;
      if (!bestRef || decoded.forkStepIndex >= bestRef.forkStepIndex) {
        bestRef = decoded;
      }
    }
  } catch {
    // 旧库可能无 parent_references 表
  }

  const isBtw = trajectoryType === 22;
  const isFork = Boolean(bestRef || isBtw);
  const sessionKind: ConversationKind = isBtw ? 'btw' : bestRef ? 'fork' : 'root';
  const forkStepIndex = bestRef ? bestRef.forkStepIndex : null;
  const forkBase = forkStepIndex !== null ? forkStepIndex + 1 : 0;

  return {
    isFork,
    sessionKind,
    parentConversationId: bestRef?.parentConversationId ?? null,
    forkStepIndex,
    forkBase,
    trajectoryType,
    projectId,
    worktreeId: worktreeId || null
  };
}

/** 独立轻量只读查询指定会话 .db 的 Fork 血缘记录（带文件指纹缓存，供 Hook / 子代理图谱 / 任务进度共用） */
export function readConversationForkRecord(dbPath: string, selfConversationId = ''): ConversationForkRecord {
  if (!DatabaseSyncClass || !dbPath) return { ...EMPTY_FORK_RECORD };
  let stamp = '';
  try {
    const main = statSync(dbPath, { throwIfNoEntry: false });
    if (!main?.isFile()) return { ...EMPTY_FORK_RECORD };
    const wal = statSync(`${dbPath}-wal`, { throwIfNoEntry: false });
    stamp = `${main.mtimeMs}:${main.size}|${wal ? `${wal.mtimeMs}:${wal.size}` : 'none'}`;
  } catch {
    return { ...EMPTY_FORK_RECORD };
  }
  const hit = forkRecordCache.get(dbPath);
  if (hit && hit.stamp === stamp) return hit.record;

  let db: SqliteDatabase | null = null;
  try {
    db = new DatabaseSyncClass(dbPath, { readOnly: true });
    db.exec('PRAGMA query_only=ON; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=1000;');
    const record = readForkRecordFromOpenDb(db, selfConversationId);
    forkRecordCache.delete(dbPath);
    forkRecordCache.set(dbPath, { stamp, record });
    if (forkRecordCache.size > 512) {
      const oldest = forkRecordCache.keys().next().value;
      if (oldest) forkRecordCache.delete(oldest);
    }
    return record;
  } catch {
    return { ...EMPTY_FORK_RECORD };
  } finally {
    db?.close();
  }
}

export interface PartitionedGenerations<T extends { stepIndices: number[]; context?: unknown }> {
  ownGenerations: T[];
  inheritedGenerations: T[];
  preForkContext: T['context'] | null;
}

/** 按 forkBase（= forkStepIndex + 1）将生成记录精确切分为父继承前缀与本分支净增量 */
export function partitionForkGenerations<T extends { stepIndices: number[]; context?: unknown }>(
  generations: readonly T[],
  forkBase: number
): PartitionedGenerations<T> {
  if (!Number.isFinite(forkBase) || forkBase <= 0) {
    return { ownGenerations: [...generations], inheritedGenerations: [], preForkContext: null };
  }
  const ownGenerations: T[] = [];
  const inheritedGenerations: T[] = [];
  let preForkContext: T['context'] | null = null;
  for (const g of generations) {
    // 只要该条生成记录所有 stepIndices 均严格小于 forkBase，即归类为父会话深拷贝前缀
    const isInherited = g.stepIndices.length > 0 && g.stepIndices.every((s) => s < forkBase);
    if (isInherited) {
      inheritedGenerations.push(g);
      if (g.context) preForkContext = g.context;
    } else {
      ownGenerations.push(g);
    }
  }
  return { ownGenerations, inheritedGenerations, preForkContext };
}

/** 构造对外标准化的 ConversationForkMeta（同时融合 summary 表子代理标记与单库血缘信息） */
export function buildConversationForkMeta(params: {
  record?: ConversationForkRecord | null;
  summaryForkParentId?: string;
  isSubagent?: boolean;
  parentTitle?: string;
  childForkIds?: string[];
}): ConversationForkMeta | undefined {
  const rec = params.record;
  const parentId = rec?.parentConversationId || params.summaryForkParentId || null;
  const isFork = Boolean(rec?.isFork || parentId);
  const childForkIds = params.childForkIds?.length ? [...params.childForkIds] : undefined;
  if (!isFork && !params.isSubagent && !childForkIds && !rec?.worktreeId) {
    return undefined;
  }
  const sessionKind: ConversationKind = params.isSubagent
    ? 'subagent'
    : rec?.sessionKind === 'btw'
      ? 'btw'
      : isFork
        ? 'fork'
        : 'root';
  return {
    isFork,
    sessionKind,
    parentConversationId: parentId,
    ...(params.parentTitle ? { parentTitle: params.parentTitle } : {}),
    forkStepIndex: rec?.forkStepIndex ?? null,
    ...(rec?.worktreeId ? { worktreeId: rec.worktreeId } : {}),
    ...(childForkIds ? { childForkIds } : {})
  };
}
