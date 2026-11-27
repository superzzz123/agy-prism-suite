import { existsSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type {
  ContextCategoryItem,
  DetailedUsageBundle,
  HeatmapDay,
  ModelUsageRow,
  RequestLogRow,
  RichModelUsageRow,
  RichUsageDashboardData,
  SessionMetrics,
  SessionTurnPoint,
  UsageAnalyticsSummary,
  UsageBucketSlice,
  UsageDimensionRow,
  UsageTimeRange,
  UsageTrendBucket
} from '../shared/types.js';
import {
  decodeDurationMs,
  decodeFields,
  firstBytes,
  firstNumber,
  firstString,
  nestedFields
} from './protobuf.js';

interface SqliteStatement {
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
}

interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
  close: () => void;
}

type DatabaseSyncCtor = new (path: string, options?: { readOnly?: boolean }) => SqliteDatabase;

let DatabaseSyncClass: DatabaseSyncCtor | null = null;
try {
  const mod = (process as unknown as { getBuiltinModule?: (id: string) => { DatabaseSync?: DatabaseSyncCtor } })
    .getBuiltinModule?.('node:sqlite');
  if (mod?.DatabaseSync) {
    DatabaseSyncClass = mod.DatabaseSync;
  } else {
    const req = createRequire(import.meta.url);
    DatabaseSyncClass = (req('node:sqlite') as { DatabaseSync: DatabaseSyncCtor }).DatabaseSync;
  }
} catch {
  DatabaseSyncClass = null;
}

interface DecodedGeneration {
  stepIndices: number[];
  timestampMs: number | null;
  status: 'ok' | 'error';
  modelName: string;
  role: 'planner' | 'execution' | '';
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  responseTokens: number;
  ttftMs: number | null;
  streamingMs: number | null;
  durationMs: number | null;
  context: {
    usedTokens: number;
    maxTokens: number;
    categories: Array<{
      key: string;
      label: string;
      tokens: number;
      children: Array<{ label: string; tokens: number }>;
    }>;
  } | null;
}

interface CompactionCheckpointInfo {
  stepIdx: number;
  timestampMs: number | null;
  summaryTokens: number;
  summaryBytes: number;
}

interface ParsedConversationDb {
  stamp: string;
  generations: DecodedGeneration[];
  compactionCount: number;
  latestCompletedCompaction: CompactionCheckpointInfo | null;
  compactingInProgress: boolean;
  stepCount: number;
  lastTimestampMs: number;
}

interface SummaryRow {
  conversationId: string;
  title: string;
  lastModifiedMs: number;
  stepCount: number;
  parentConversationId: string;
}

// 静态离线参考单价（美元 / 百万 Token），纯本地计算不外联
const STATIC_MODEL_PRICING: Array<{
  match: RegExp;
  inputPerM: number;
  cacheReadPerM: number;
  outputPerM: number;
}> = [
  { match: /flash[-_\s]?lite/i, inputPerM: 0.1, cacheReadPerM: 0.01, outputPerM: 0.4 },
  { match: /flash|argon/i, inputPerM: 0.3, cacheReadPerM: 0.03, outputPerM: 2.5 },
  { match: /pro|neon|ultra/i, inputPerM: 1.25, cacheReadPerM: 0.125, outputPerM: 10.0 },
  { match: /opus/i, inputPerM: 15.0, cacheReadPerM: 1.5, outputPerM: 75.0 },
  { match: /sonnet/i, inputPerM: 3.0, cacheReadPerM: 0.3, outputPerM: 15.0 },
  { match: /haiku/i, inputPerM: 0.8, cacheReadPerM: 0.08, outputPerM: 4.0 },
  { match: /gpt-5|o3|o4/i, inputPerM: 2.5, cacheReadPerM: 0.25, outputPerM: 10.0 }
];

function inferModelProvider(modelName: string): string {
  const m = (modelName || '').toLowerCase();
  if (m.includes('gemini') || m.includes('gemma')) return 'Google';
  if (m.includes('claude')) return 'Anthropic';
  if (m.includes('gpt') || m.includes('o1') || m.includes('o3') || m.includes('o4')) return 'OpenAI';
  if (m.includes('deepseek')) return 'DeepSeek';
  if (m.includes('qwen')) return 'Qwen';
  return '本地会话';
}

function estimateCostUsd(
  modelName: string,
  inputTokens: number,
  cacheReadTokens: number,
  outputTokens: number
): number {
  const tier = STATIC_MODEL_PRICING.find((p) => p.match.test(modelName)) ?? {
    inputPerM: 1.25,
    cacheReadPerM: 0.125,
    outputPerM: 10.0
  };
  return (
    (inputTokens * tier.inputPerM +
      cacheReadTokens * tier.cacheReadPerM +
      outputTokens * tier.outputPerM) /
    1_000_000
  );
}

function decodeTimestampMs(raw: Uint8Array | null): number | null {
  if (!raw || raw.length === 0) return null;
  const f = decodeFields(raw);
  const sec = firstNumber(f, 1, 0);
  if (sec <= 1_000_000_000) return null;
  const nanos = firstNumber(f, 2, 0);
  return Math.round(sec * 1000 + nanos / 1_000_000);
}

function decodeStepIndices(rawList: Array<number | Uint8Array> | undefined): number[] {
  if (!rawList || rawList.length === 0) return [];
  const out: number[] = [];
  for (const item of rawList) {
    if (typeof item === 'number' && Number.isInteger(item) && item >= 0) {
      out.push(item);
    } else if (item instanceof Uint8Array) {
      let pos = 0;
      while (pos < item.length) {
        let v = 0;
        let shift = 0;
        while (pos < item.length) {
          const b = item[pos++];
          v |= (b & 0x7f) << shift;
          if ((b & 0x80) === 0) break;
          shift += 7;
        }
        if (v >= 0) out.push(v);
      }
    }
  }
  return out;
}

function decodeGenerationBlob(raw: Uint8Array): DecodedGeneration {
  const gen = decodeFields(raw);
  const stepIndices = decodeStepIndices(gen.get(2));
  const chat = nestedFields(gen, 1);
  const plannerConfig = nestedFields(gen, 3);
  const planExecute = nestedFields(plannerConfig, 60);
  const usage = nestedFields(chat, 4);
  const start = nestedFields(chat, 9);
  const ctx = nestedFields(start, 10);
  const breakdown = nestedFields(ctx, 3);

  const modelEnum = firstNumber(chat, 3, 0);
  const execModelEnum = firstNumber(planExecute, 1, 0);
  const role: 'planner' | 'execution' | '' = execModelEnum
    ? (modelEnum === execModelEnum ? 'execution' : 'planner')
    : '';

  const maxTokens = firstNumber(ctx, 4, 0);
  const usedTokens = firstNumber(ctx, 1, 0);
  const rawGroups = breakdown.get(1) ?? [];
  const categories = rawGroups
    .filter((v): v is Uint8Array => v instanceof Uint8Array)
    .map((groupBytes, idx) => {
      const group = decodeFields(groupBytes);
      const children = (group.get(5) ?? [])
        .filter((v): v is Uint8Array => v instanceof Uint8Array)
        .map((childBytes) => {
          const child = decodeFields(childBytes);
          return {
            label: firstString(child, 1) || 'Item',
            tokens: firstNumber(child, 3, 0)
          };
        });
      return {
        key: `cat-${idx}`,
        label: firstString(group, 1) || `Segment ${idx + 1}`,
        tokens: firstNumber(group, 4, 0),
        children
      };
    });

  const ttftMs = decodeDurationMs(firstBytes(chat, 11));
  const streamingMs = decodeDurationMs(firstBytes(chat, 12));
  const durationMs =
    ttftMs !== null || streamingMs !== null
      ? Math.round((ttftMs ?? 0) + (streamingMs ?? 0))
      : null;

  return {
    stepIndices,
    timestampMs: null,
    status: 'ok',
    modelName: firstString(chat, 21) || firstString(chat, 19) || 'Unknown',
    role,
    inputTokens: firstNumber(usage, 2, 0),
    cacheReadTokens: firstNumber(usage, 5, 0),
    outputTokens: firstNumber(usage, 3, 0),
    thinkingTokens: firstNumber(usage, 9, 0),
    responseTokens: firstNumber(usage, 10, 0),
    ttftMs,
    streamingMs,
    durationMs,
    context: maxTokens > 0 ? { usedTokens, maxTokens, categories } : null
  };
}

export class SqliteAnalyticsService {
  private readonly dbCache = new Map<string, ParsedConversationDb>();
  private readonly desktopDir: string;
  private readonly cliDir: string;

  constructor(appDataDir?: string) {
    const home = homedir();
    this.desktopDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join(home, '.gemini', 'antigravity');
    this.cliDir = join(home, '.gemini', 'antigravity-cli');
  }

  isSqliteAvailable(): boolean {
    return DatabaseSyncClass !== null;
  }

  readSummariesMap(): Map<string, SummaryRow> {
    const map = new Map<string, SummaryRow>();
    if (!DatabaseSyncClass) return map;
    const dbPath = join(this.desktopDir, 'conversation_summaries.db');
    if (!existsSync(dbPath)) return map;

    let db: SqliteDatabase | null = null;
    try {
      db = new DatabaseSyncClass(dbPath, { readOnly: true });
      db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=1000;');
      const rows = db
        .prepare(
          'SELECT conversation_id, title, last_modified_time, step_count, parent_conversation_id FROM conversation_summaries'
        )
        .all();
      for (const r of rows) {
        const cid = String(r.conversation_id ?? '');
        if (!cid) continue;
        const t = Date.parse(String(r.last_modified_time ?? ''));
        map.set(cid, {
          conversationId: cid,
          title: String(r.title ?? ''),
          lastModifiedMs: Number.isFinite(t) ? t : 0,
          stepCount: Number(r.step_count ?? 0),
          parentConversationId: String(r.parent_conversation_id ?? '')
        });
      }
    } catch {
      // 数据库被锁或不存在时返回空映射
    } finally {
      db?.close();
    }
    return map;
  }

  private readConversationDb(filePath: string): ParsedConversationDb | null {
    if (!DatabaseSyncClass || !existsSync(filePath)) return null;

    let stamp = '';
    let fallbackMtime = 0;
    try {
      const mainSt = statSync(filePath);
      fallbackMtime = mainSt.mtimeMs;
      let walPart = '';
      try {
        const walSt = statSync(`${filePath}-wal`);
        walPart = `${walSt.mtimeMs}:${walSt.size}`;
        if (walSt.mtimeMs > fallbackMtime) fallbackMtime = walSt.mtimeMs;
      } catch {
        walPart = 'none';
      }
      stamp = `${mainSt.mtimeMs}:${mainSt.size}|${walPart}`;
    } catch {
      return null;
    }

    const cached = this.dbCache.get(filePath);
    if (cached && cached.stamp === stamp) {
      return cached;
    }

    let db: SqliteDatabase | null = null;
    try {
      db = new DatabaseSyncClass(filePath, { readOnly: true });
      db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=1000;');

      const generations: DecodedGeneration[] = [];
      try {
        for (const row of db.prepare('SELECT data FROM gen_metadata ORDER BY idx').all()) {
          if (row.data instanceof Uint8Array) {
            try {
              generations.push(decodeGenerationBlob(row.data));
            } catch {
              // 跳过半写入记录
            }
          }
        }
      } catch {
        // 某些极旧库可能缺少 gen_metadata
      }

      let compactionCount = 0;
      let latestCompletedCompaction: CompactionCheckpointInfo | null = null;
      let latestRunningCompactionIdx = -1;
      let stepCount = 0;
      const stepTimeMap = new Map<number, { createdMs: number | null; completedMs: number | null; status: number }>();
      try {
        const cols = db.prepare('PRAGMA table_info(steps)').all();
        const colNames = new Set(cols.map((c) => String(c.name ?? '')));
        const hasStepType = colNames.has('step_type');
        const hasMetadata = colNames.has('metadata');
        const hasStatus = colNames.has('status');
        const hasStepPayload = colNames.has('step_payload');
        const selectCols = [
          'idx',
          hasStepType ? 'step_type' : '0 AS step_type',
          hasStatus ? 'status' : '0 AS status',
          hasMetadata ? 'metadata' : 'NULL AS metadata'
        ].join(', ');
        const rows = db.prepare(`SELECT ${selectCols} FROM steps`).all();
        stepCount = rows.length;
        for (const r of rows) {
          const idx = Number(r.idx);
          const status = Number(r.status ?? 0);
          let createdMs: number | null = null;
          let completedMs: number | null = null;
          let stepMeta: Map<number, Array<number | Uint8Array>> | null = null;
          if (hasMetadata && r.metadata instanceof Uint8Array && r.metadata.length > 0) {
            try {
              stepMeta = decodeFields(r.metadata);
              createdMs = decodeTimestampMs(firstBytes(stepMeta, 1));
              completedMs = decodeTimestampMs(firstBytes(stepMeta, 7)) ?? decodeTimestampMs(firstBytes(stepMeta, 8));
              stepTimeMap.set(idx, { createdMs, completedMs, status });
            } catch {
              // 忽略单步元数据解析失败
            }
          }
          if (hasStepType && Number(r.step_type) === 23) {
            // status: 1=PENDING, 2=RUNNING, 3=DONE, 4=ERROR, 5=CANCELED
            if (status === 3 || status === 0) {
              compactionCount++;
              let summaryTokens = 0;
              if (stepMeta) {
                const usage = nestedFields(stepMeta, 9);
                const respTok = firstNumber(usage, 10, 0);
                const outTok = firstNumber(usage, 3, 0);
                const thinkTok = firstNumber(usage, 9, 0);
                summaryTokens = respTok > 0 ? respTok : Math.max(0, outTok - thinkTok);
              }
              if (!latestCompletedCompaction || idx >= latestCompletedCompaction.stepIdx) {
                latestCompletedCompaction = {
                  stepIdx: idx,
                  timestampMs: completedMs ?? createdMs,
                  summaryTokens,
                  summaryBytes: 0
                };
              }
            } else if (status === 1 || status === 2) {
              if (idx > latestRunningCompactionIdx) latestRunningCompactionIdx = idx;
            }
          }
        }

        // 仅当最新一条已完成压缩缺少 usage responseTokens 时，按单条读取 step_payload 估算摘要字节数
        if (latestCompletedCompaction && latestCompletedCompaction.summaryTokens <= 0 && hasStepPayload) {
          try {
            const payloadRows = db
              .prepare(`SELECT step_payload FROM steps WHERE idx = ${Math.trunc(latestCompletedCompaction.stepIdx)} LIMIT 1`)
              .all();
            const payloadRow = payloadRows[0];
            if (payloadRow?.step_payload instanceof Uint8Array && payloadRow.step_payload.length > 0) {
              const sp = decodeFields(payloadRow.step_payload);
              const f30 = nestedFields(sp, 30);
              const summaryBytes = firstBytes(f30, 5)?.length ?? 0;
              latestCompletedCompaction.summaryBytes = summaryBytes;
            }
          } catch {
            // 忽略单条载荷回退失败
          }
        }
      } catch {
        // 忽略无 steps 表情况
      }

      // 将 steps 精确时间戳回填至对应的每条 gen_metadata 请求
      for (const g of generations) {
        let bestTs: number | null = null;
        let bestEnd: number | null = null;
        let hasErr = false;
        for (const sIdx of g.stepIndices) {
          const info = stepTimeMap.get(sIdx);
          if (!info) continue;
          if (info.createdMs && (bestTs === null || info.createdMs < bestTs)) {
            bestTs = info.createdMs;
          }
          if (info.completedMs && (bestEnd === null || info.completedMs > bestEnd)) {
            bestEnd = info.completedMs;
          }
          if (info.status === 4 || info.status === 5) hasErr = true;
        }
        if (bestTs !== null) {
          g.timestampMs = bestTs;
          if (g.durationMs === null && bestEnd !== null && bestEnd >= bestTs) {
            g.durationMs = bestEnd - bestTs;
          }
        }
        if (hasErr) g.status = 'error';
      }

      const compactingInProgress =
        latestRunningCompactionIdx >= 0 &&
        (!latestCompletedCompaction || latestRunningCompactionIdx > latestCompletedCompaction.stepIdx);

      const parsed: ParsedConversationDb = {
        stamp,
        generations,
        compactionCount,
        latestCompletedCompaction,
        compactingInProgress,
        stepCount,
        lastTimestampMs: fallbackMtime
      };

      this.dbCache.set(filePath, parsed);
      if (this.dbCache.size > 500) {
        const firstKey = this.dbCache.keys().next().value;
        if (firstKey) this.dbCache.delete(firstKey);
      }
      return parsed;
    } catch {
      return null;
    } finally {
      db?.close();
    }
  }

  private buildSessionMetrics(
    conversationId: string,
    source: 'desktop' | 'cli',
    parsed: ParsedConversationDb,
    summary?: SummaryRow,
    subagentCount = 0
  ): SessionMetrics {
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let ttftSum = 0;
    let ttftCount = 0;
    let streamTokSum = 0;
    let streamMsSum = 0;
    let peakTps = 0;
    let costUsd = 0;
    let latestModel = 'Unknown';
    let plannerModel = '';
    let execModel = '';
    let latestContext: DecodedGeneration['context'] = null;
    const allTurns: SessionTurnPoint[] = [];
    let prevUsed = 0;

    for (let i = 0; i < parsed.generations.length; i++) {
      const g = parsed.generations[i];
      totalInput += g.inputTokens;
      totalCache += g.cacheReadTokens;
      totalOutput += g.outputTokens;
      totalThinking += g.thinkingTokens;
      const turnCost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
      costUsd += turnCost;

      if (g.modelName && g.modelName !== 'Unknown') latestModel = g.modelName;
      if (g.role === 'planner' && g.modelName) plannerModel = g.modelName;
      if (g.role === 'execution' && g.modelName) execModel = g.modelName;
      if (g.context) latestContext = g.context;

      if (g.ttftMs && g.ttftMs > 0) {
        ttftSum += g.ttftMs;
        ttftCount++;
      }
      let turnTps: number | null = null;
      if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
        streamTokSum += g.outputTokens;
        streamMsSum += g.streamingMs;
        const tps = g.outputTokens / (g.streamingMs / 1000);
        turnTps = Number(tps.toFixed(1));
        if (tps > peakTps) peakTps = tps;
      }

      const curUsed = g.context?.usedTokens ?? (g.inputTokens + g.cacheReadTokens);
      const turnPrompt = g.inputTokens + g.cacheReadTokens;
      const turnCacheHit = turnPrompt > 0 ? Number(((g.cacheReadTokens / turnPrompt) * 100).toFixed(2)) : 0;
      allTurns.push({
        idx: i + 1,
        timestampMs: g.timestampMs,
        usedTokens: curUsed,
        deltaTokens: i === 0 ? curUsed : curUsed - prevUsed,
        inputTokens: g.inputTokens,
        cacheReadTokens: g.cacheReadTokens,
        outputTokens: g.outputTokens,
        thinkingTokens: g.thinkingTokens,
        cacheHitRate: turnCacheHit,
        costUsd: Number(turnCost.toFixed(4)),
        tps: turnTps,
        ttftMs: g.ttftMs,
        streamingMs: g.streamingMs,
        durationMs: g.durationMs,
        modelName: g.modelName,
        status: g.status
      });
      prevUsed = curUsed;
    }

    // 对偶发缺失 timestampMs 的轮次做相邻插值/兜底，确保当前会话时段热力图连续完整
    const endFallback = summary?.lastModifiedMs || parsed.lastTimestampMs || Date.now();
    for (let i = 0; i < allTurns.length; i++) {
      if (allTurns[i].timestampMs && allTurns[i].timestampMs! > 0) continue;
      const prevTs = i > 0 ? allTurns[i - 1].timestampMs : null;
      let nextTs: number | null = null;
      for (let j = i + 1; j < allTurns.length; j++) {
        if (allTurns[j].timestampMs && allTurns[j].timestampMs! > 0) {
          nextTs = allTurns[j].timestampMs;
          break;
        }
      }
      if (prevTs && nextTs) {
        allTurns[i].timestampMs = Math.round((prevTs + nextTs) / 2);
      } else if (prevTs) {
        allTurns[i].timestampMs = prevTs + 15_000;
      } else if (nextTs) {
        allTurns[i].timestampMs = Math.max(1, nextTs - 15_000);
      } else {
        allTurns[i].timestampMs = endFallback - (allTurns.length - 1 - i) * 30_000;
      }
    }

    const totalPrompt = totalInput + totalCache;
    const cacheHitRate = totalPrompt > 0 ? Number(((totalCache / totalPrompt) * 100).toFixed(1)) : 0;
    let used = latestContext?.usedTokens ?? 0;
    const max = latestContext?.maxTokens ?? 0;

    let categories: ContextCategoryItem[] = (latestContext?.categories ?? []).map((c) => ({
      key: c.key,
      label: c.label,
      tokens: c.tokens,
      percent: max > 0 ? Number(((c.tokens / max) * 100).toFixed(1)) : 0,
      children: c.children
    }));

    // 检测“刚刚完成原生 /compact 压缩、尚未发起下一轮对话”：
    // Antigravity 在 /compact 时只写入 steps(step_type=23, status=3)，不新增 gen_metadata，
    // 因此直接用静态基础上下文（System/Tools/Skills/Rules 等）+ 本次压缩摘要真实 responseTokens 实时刷新水位，
    // 下一轮新对话产生 gen_metadata（stepIdx > cp.stepIdx）后自动无缝切换回服务端精确值。
    let maxGenStepIdx = -1;
    let lastGenTs: number | null = null;
    for (const g of parsed.generations) {
      for (const sIdx of g.stepIndices) {
        if (sIdx > maxGenStepIdx) maxGenStepIdx = sIdx;
      }
      if (g.timestampMs && (lastGenTs === null || g.timestampMs > lastGenTs)) {
        lastGenTs = g.timestampMs;
      }
    }

    const cp = parsed.latestCompletedCompaction;
    const isPostCompactionPendingNextTurn = Boolean(
      cp &&
        latestContext &&
        max > 0 &&
        used > 0 &&
        (maxGenStepIdx >= 0 ? cp.stepIdx > maxGenStepIdx : (cp.timestampMs ?? 0) > (lastGenTs ?? 0))
    );

    let contextEstimatedAfterCompaction = false;
    let lastCompactionFreedTokens = 0;
    if (isPostCompactionPendingNextTurn && cp && latestContext) {
      const isChatCategory = (label: string) => /chat\s*messages/i.test(label.trim());
      const staticCats = categories.filter((c) => !isChatCategory(c.label));
      const prevChatCat = categories.find((c) => isChatCategory(c.label));
      const staticBaseTokens =
        staticCats.length > 0
          ? staticCats.reduce((acc, c) => acc + c.tokens, 0)
          : Math.min(used, Math.round(max * 0.08));

      const rawSummaryTokens =
        cp.summaryTokens > 0
          ? cp.summaryTokens
          : cp.summaryBytes > 0
            ? Math.round(cp.summaryBytes / 3.5)
            : 1500;
      const prevChatTokens = prevChatCat?.tokens ?? Math.max(0, used - staticBaseTokens);
      const compactedChatTokens =
        prevChatTokens > 0 ? Math.min(prevChatTokens, Math.max(600, rawSummaryTokens)) : Math.max(600, rawSummaryTokens);

      const estimatedUsed = Math.min(used, staticBaseTokens + compactedChatTokens);
      if (estimatedUsed < used) {
        lastCompactionFreedTokens = used - estimatedUsed;
        used = estimatedUsed;
        contextEstimatedAfterCompaction = true;

        const updatedCats: ContextCategoryItem[] = categories.map((c) =>
          isChatCategory(c.label)
            ? {
                ...c,
                tokens: compactedChatTokens,
                percent: max > 0 ? Number(((compactedChatTokens / max) * 100).toFixed(1)) : 0
              }
            : c
        );
        if (!prevChatCat && categories.length > 0) {
          updatedCats.push({
            key: 'cat-compacted-chat',
            label: 'Chat Messages',
            tokens: compactedChatTokens,
            percent: max > 0 ? Number(((compactedChatTokens / max) * 100).toFixed(1)) : 0,
            children: []
          });
        }
        categories = updatedCats;
      }
    }

    const usagePct = max > 0 ? Number(Math.min(100, (used / max) * 100).toFixed(1)) : 0;

    // 诊断短间隔异常掉缓存（借鉴 Prompt Cache 5 分钟观察窗口逻辑：间隔 <4.5min、非上下文压缩、上轮高命中却突降）
    let cacheDropCount = 0;
    for (let i = 1; i < allTurns.length; i++) {
      const prev = allTurns[i - 1];
      const cur = allTurns[i];
      const gapMs = (cur.timestampMs ?? 0) - (prev.timestampMs ?? 0);
      const isShortGap = gapMs > 0 && gapMs < 270_000;
      const isCompactedDrop = cur.deltaTokens < -12_000;
      if (isShortGap && !isCompactedDrop && prev.cacheHitRate >= 50 && cur.cacheHitRate < 25 && cur.inputTokens >= 2000) {
        cur.cacheDropped = true;
        cacheDropCount++;
      }
    }

    const lastRequestAtMs =
      allTurns.length > 0
        ? allTurns[allTurns.length - 1].timestampMs ?? summary?.lastModifiedMs ?? parsed.lastTimestampMs
        : summary?.lastModifiedMs || parsed.lastTimestampMs || null;

    return {
      conversationId,
      title: summary?.title || `${conversationId.slice(0, 8)}...`,
      source,
      lastModifiedMs: summary?.lastModifiedMs || parsed.lastTimestampMs,
      stepCount: summary?.stepCount || parsed.stepCount,
      compactionCount: parsed.compactionCount,
      modelName: latestModel,
      plannerModelName: plannerModel,
      executionModelName: execModel,
      contextUsedTokens: used,
      contextMaxTokens: max,
      contextUsagePercent: usagePct,
      categories,
      recentTurns: allTurns.slice(-18),
      allTurns: allTurns.slice(-300),
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      cacheHitRate,
      avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
      streamingTps: streamMsSum > 0 ? Number((streamTokSum / (streamMsSum / 1000)).toFixed(1)) : null,
      peakTps: peakTps > 0 ? Number(peakTps.toFixed(1)) : null,
      generationCount: parsed.generations.length,
      subagentCount,
      estimatedCostUsd: Number(costUsd.toFixed(4)),
      lastRequestAtMs,
      cacheDropCount,
      contextEstimatedAfterCompaction,
      compactingInProgress: parsed.compactingInProgress,
      lastCompactionTimestampMs: cp?.timestampMs ?? null,
      lastCompactionFreedTokens
    };
  }

  private listDbFiles(dir: string, source: 'desktop' | 'cli'): Array<{
    conversationId: string;
    filePath: string;
    source: 'desktop' | 'cli';
    mtimeMs: number;
  }> {
    const convDir = join(dir, 'conversations');
    if (!existsSync(convDir)) return [];
    try {
      return readdirSync(convDir)
        .filter((f) => f.endsWith('.db'))
        .map((f) => {
          const filePath = join(convDir, f);
          let mtimeMs = 0;
          try {
            mtimeMs = statSync(filePath).mtimeMs;
            try {
              const walMtime = statSync(`${filePath}-wal`).mtimeMs;
              if (walMtime > mtimeMs) mtimeMs = walMtime;
            } catch {
              // 无 WAL
            }
          } catch {
            mtimeMs = 0;
          }
          return {
            conversationId: basename(f, '.db'),
            filePath,
            source,
            mtimeMs
          };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs);
    } catch {
      return [];
    }
  }

  /** 轻量获取单个会话 .db 与 .db-wal 的合并修改指纹（仅 2 次 statSync，供 Sidecar 秒级变更推送） */
  getConversationDbStamp(conversationId?: string): string {
    const id = conversationId?.trim();
    if (!id) return '';
    const candidates = [
      join(this.desktopDir, 'conversations', `${id}.db`),
      join(this.cliDir, 'conversations', `${id}.db`)
    ];
    for (const filePath of candidates) {
      if (!existsSync(filePath)) continue;
      try {
        const mainSt = statSync(filePath);
        let walPart = 'none';
        try {
          const walSt = statSync(`${filePath}-wal`);
          walPart = `${Math.trunc(walSt.mtimeMs)}:${walSt.size}`;
        } catch {
          walPart = 'none';
        }
        return `${Math.trunc(mainSt.mtimeMs)}:${mainSt.size}|${walPart}`;
      } catch {
        return '';
      }
    }
    return '';
  }

  getActiveSessionMetrics(
    preferredConversationId?: string,
    options?: { strict?: boolean }
  ): SessionMetrics | null {
    const summaries = this.readSummariesMap();

    // 统计每个父会话的子智能体数量
    const subagentCounts = new Map<string, number>();
    for (const s of summaries.values()) {
      if (s.parentConversationId) {
        subagentCounts.set(s.parentConversationId, (subagentCounts.get(s.parentConversationId) ?? 0) + 1);
      }
    }

    const strict = Boolean(options?.strict);
    const targetId =
      preferredConversationId !== undefined
        ? preferredConversationId.trim()
        : strict
          ? ''
          : process.env.ANTIGRAVITY_CONVERSATION_ID?.trim() || '';

    if (targetId) {
      const desktopFile = join(this.desktopDir, 'conversations', `${targetId}.db`);
      if (existsSync(desktopFile)) {
        const parsed = this.readConversationDb(desktopFile);
        if (parsed) {
          return this.buildSessionMetrics(
            targetId,
            'desktop',
            parsed,
            summaries.get(targetId),
            subagentCounts.get(targetId) ?? 0
          );
        }
      }
      const cliFile = join(this.cliDir, 'conversations', `${targetId}.db`);
      if (existsSync(cliFile)) {
        const parsed = this.readConversationDb(cliFile);
        if (parsed) {
          return this.buildSessionMetrics(targetId, 'cli', parsed, summaries.get(targetId), 0);
        }
      }
      // 严格模式（如新建会话尚无本地生成记录）：直接返回 null 绝不误读旧会话！
      if (strict) return null;
    } else if (strict) {
      return null;
    }

    // 未指定且非严格模式时，优先取最近修改的非子代理桌面端会话
    const desktopFiles = this.listDbFiles(this.desktopDir, 'desktop');
    const chosen =
      desktopFiles.find((f) => !summaries.get(f.conversationId)?.parentConversationId) ||
      desktopFiles[0] ||
      this.listDbFiles(this.cliDir, 'cli')[0];

    if (!chosen) return null;
    const parsed = this.readConversationDb(chosen.filePath);
    if (!parsed) return null;
    return this.buildSessionMetrics(
      chosen.conversationId,
      chosen.source,
      parsed,
      summaries.get(chosen.conversationId),
      subagentCounts.get(chosen.conversationId) ?? 0
    );
  }

  getCumulativeTotals(maxSessions = 500): {
    totalTokens: number;
    scannedSessions: number;
    estimatedTotalCostUsd: number;
  } {
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, 'desktop'),
      ...this.listDbFiles(this.cliDir, 'cli')
    ]
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, maxSessions);

    let totalTokens = 0;
    let scannedSessions = 0;
    let totalCostUsd = 0;

    for (const file of allFiles) {
      const parsed = this.readConversationDb(file.filePath);
      if (!parsed) continue;
      scannedSessions++;
      for (const g of parsed.generations) {
        totalTokens += g.inputTokens + g.cacheReadTokens + g.outputTokens;
        totalCostUsd += estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
      }
    }

    return {
      totalTokens,
      scannedSessions,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3))
    };
  }

  getDetailedUsageBundle(maxSessions = 260, maxRequests = 120): DetailedUsageBundle {
    const summaries = this.readSummariesMap();
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, 'desktop'),
      ...this.listDbFiles(this.cliDir, 'cli')
    ]
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, maxSessions);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayMap = new Map<string, { tokens: number; requests: number; costUsd: number }>();
    const dayKeys: string[] = [];
    for (let i = 370; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86_400_000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      dayKeys.push(key);
      dayMap.set(key, { tokens: 0, requests: 0, costUsd: 0 });
    }

    let scannedSessions = 0;
    let totalRequests = 0;
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let totalCostUsd = 0;
    let desktopRequests = 0;
    let desktopTokens = 0;
    let cliRequests = 0;
    let cliTokens = 0;

    const allReqs: RequestLogRow[] = [];

    for (const file of allFiles) {
      const parsed = this.readConversationDb(file.filePath);
      if (!parsed) continue;
      scannedSessions++;

      const summary = summaries.get(file.conversationId);
      const fallbackMs = summary?.lastModifiedMs || parsed.lastTimestampMs || file.mtimeMs;
      const convTitle = summary?.title || `${file.conversationId.slice(0, 8)}...`;

      for (let i = 0; i < parsed.generations.length; i++) {
        const g = parsed.generations[i];
        const reqTokens = g.inputTokens + g.cacheReadTokens + g.outputTokens;
        if (reqTokens <= 0) continue;

        totalRequests++;
        totalInput += g.inputTokens;
        totalCache += g.cacheReadTokens;
        totalOutput += g.outputTokens;
        totalThinking += g.thinkingTokens;

        const cost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
        totalCostUsd += cost;

        if (file.source === 'desktop') {
          desktopRequests++;
          desktopTokens += reqTokens;
        } else {
          cliRequests++;
          cliTokens += reqTokens;
        }

        const tsMs = g.timestampMs ?? Math.max(0, fallbackMs - (parsed.generations.length - 1 - i) * 15_000);
        const d = new Date(tsMs);
        const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const bucket = dayMap.get(dateKey);
        if (bucket) {
          bucket.tokens += reqTokens;
          bucket.requests += 1;
          bucket.costUsd += cost;
        }

        const promptSum = g.inputTokens + g.cacheReadTokens;
        const cacheHitRate = promptSum > 0 ? Number(((g.cacheReadTokens / promptSum) * 100).toFixed(2)) : 0;
        const tps =
          g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20
            ? Number((g.outputTokens / (g.streamingMs / 1000)).toFixed(1))
            : null;

        allReqs.push({
          timestampMs: tsMs,
          conversationId: file.conversationId,
          conversationTitle: convTitle,
          source: file.source,
          modelName: g.modelName || 'Unknown',
          inputTokens: g.inputTokens,
          cacheReadTokens: g.cacheReadTokens,
          totalInputTokens: promptSum,
          outputTokens: g.outputTokens,
          thinkingTokens: g.thinkingTokens,
          cacheHitRate,
          costUsd: Number(cost.toFixed(4)),
          ttftMs: g.ttftMs,
          streamingMs: g.streamingMs,
          durationMs: g.durationMs,
          tps,
          status: g.status
        });
      }
    }

    const nonZeroTokens = dayKeys
      .map((k) => dayMap.get(k)?.tokens ?? 0)
      .filter((n) => n > 0)
      .sort((a, b) => a - b);
    const p25 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.25)] ?? 1;
    const p50 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.5)] ?? 1;
    const p80 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.8)] ?? 1;

    const heatmap: HeatmapDay[] = dayKeys.map((date) => {
      const b = dayMap.get(date) ?? { tokens: 0, requests: 0, costUsd: 0 };
      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (b.tokens > 0) {
        if (b.tokens >= p80) level = 4;
        else if (b.tokens >= p50) level = 3;
        else if (b.tokens >= p25) level = 2;
        else level = 1;
      }
      return {
        date,
        tokens: b.tokens,
        requests: b.requests,
        costUsd: Number(b.costUsd.toFixed(4)),
        level
      };
    });

    allReqs.sort((a, b) => b.timestampMs - a.timestampMs);
    const totalPrompt = totalInput + totalCache;

    return {
      generatedAtMs: Date.now(),
      scannedSessions,
      totalRequests,
      totalTokens: totalInput + totalCache + totalOutput,
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      overallCacheHitRate: totalPrompt > 0 ? Number(((totalCache / totalPrompt) * 100).toFixed(2)) : 0,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3)),
      desktopRequests,
      desktopTokens,
      cliRequests,
      cliTokens,
      heatmap,
      recentRequests: allReqs.slice(0, maxRequests)
    };
  }

  getUsageAnalytics(maxSessions = 160): UsageAnalyticsSummary {
    const summaries = this.readSummariesMap();
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, 'desktop'),
      ...this.listDbFiles(this.cliDir, 'cli')
    ]
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, maxSessions);

    const modelAgg = new Map<
      string,
      {
        requests: number;
        inputTokens: number;
        cacheReadTokens: number;
        outputTokens: number;
        thinkingTokens: number;
        costUsd: number;
      }
    >();

    // 初始化近 53 周（371 天）热力图桶
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayMap = new Map<string, { tokens: number; requests: number }>();
    const dayKeys: string[] = [];
    for (let i = 370; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86_400_000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      dayKeys.push(key);
      dayMap.set(key, { tokens: 0, requests: 0 });
    }

    let desktopSessions = 0;
    let cliSessions = 0;
    let totalRequests = 0;
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let ttftSum = 0;
    let ttftCount = 0;
    let streamTokSum = 0;
    let streamMsSum = 0;
    let totalCostUsd = 0;

    const recentSessions: UsageAnalyticsSummary['recentSessions'] = [];

    for (const file of allFiles) {
      const parsed = this.readConversationDb(file.filePath);
      if (!parsed) continue;

      if (file.source === 'desktop') desktopSessions++;
      else cliSessions++;

      const summary = summaries.get(file.conversationId);
      const sessionMs = summary?.lastModifiedMs || parsed.lastTimestampMs || file.mtimeMs;
      const d = new Date(sessionMs);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const dayBucket = dayMap.get(dateKey);

      let sessionTokens = 0;
      let latestCtxPct = 0;
      let latestModel = 'Unknown';

      for (const g of parsed.generations) {
        totalRequests++;
        totalInput += g.inputTokens;
        totalCache += g.cacheReadTokens;
        totalOutput += g.outputTokens;
        totalThinking += g.thinkingTokens;

        const reqTokens = g.inputTokens + g.cacheReadTokens + g.outputTokens;
        sessionTokens += reqTokens;
        const cost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
        totalCostUsd += cost;

        if (g.modelName && g.modelName !== 'Unknown') latestModel = g.modelName;
        if (g.context && g.context.maxTokens > 0) {
          latestCtxPct = Number(Math.min(100, (g.context.usedTokens / g.context.maxTokens) * 100).toFixed(1));
        }
        if (g.ttftMs && g.ttftMs > 0) {
          ttftSum += g.ttftMs;
          ttftCount++;
        }
        if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
          streamTokSum += g.outputTokens;
          streamMsSum += g.streamingMs;
        }

        if (dayBucket) {
          dayBucket.tokens += reqTokens;
          dayBucket.requests += 1;
        }

        const key = g.modelName || 'Unknown';
        const row = modelAgg.get(key) ?? {
          requests: 0,
          inputTokens: 0,
          cacheReadTokens: 0,
          outputTokens: 0,
          thinkingTokens: 0,
          costUsd: 0
        };
        row.requests++;
        row.inputTokens += g.inputTokens;
        row.cacheReadTokens += g.cacheReadTokens;
        row.outputTokens += g.outputTokens;
        row.thinkingTokens += g.thinkingTokens;
        row.costUsd += cost;
        modelAgg.set(key, row);
      }

      if (recentSessions.length < 25 && !summary?.parentConversationId) {
        recentSessions.push({
          conversationId: file.conversationId,
          title: summary?.title || `${file.conversationId.slice(0, 8)}...`,
          source: file.source,
          lastModifiedMs: sessionMs,
          contextUsagePercent: latestCtxPct,
          totalTokens: sessionTokens,
          modelName: latestModel
        });
      }
    }

    // 计算 5 档热力强度
    const nonZeroTokens = dayKeys
      .map((k) => dayMap.get(k)?.tokens ?? 0)
      .filter((n) => n > 0)
      .sort((a, b) => a - b);
    const p25 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.25)] ?? 1;
    const p50 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.5)] ?? 1;
    const p80 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.8)] ?? 1;

    const heatmap: HeatmapDay[] = dayKeys.map((date) => {
      const b = dayMap.get(date) ?? { tokens: 0, requests: 0 };
      let level: 0 | 1 | 2 | 3 | 4 = 0;
      if (b.tokens > 0) {
        if (b.tokens >= p80) level = 4;
        else if (b.tokens >= p50) level = 3;
        else if (b.tokens >= p25) level = 2;
        else level = 1;
      }
      return { date, tokens: b.tokens, requests: b.requests, level };
    });

    const models: ModelUsageRow[] = [...modelAgg.entries()]
      .map(([modelName, agg]) => {
        const prompt = agg.inputTokens + agg.cacheReadTokens;
        return {
          modelName,
          requests: agg.requests,
          inputTokens: agg.inputTokens,
          cacheReadTokens: agg.cacheReadTokens,
          outputTokens: agg.outputTokens,
          thinkingTokens: agg.thinkingTokens,
          cacheHitRate: prompt > 0 ? Number(((agg.cacheReadTokens / prompt) * 100).toFixed(1)) : 0,
          estimatedCostUsd: Number(agg.costUsd.toFixed(4))
        };
      })
      .sort((a, b) => b.inputTokens + b.cacheReadTokens + b.outputTokens - (a.inputTokens + a.cacheReadTokens + a.outputTokens));

    const totalPrompt = totalInput + totalCache;
    return {
      generatedAtMs: Date.now(),
      scannedSessions: desktopSessions + cliSessions,
      desktopSessions,
      cliSessions,
      totalRequests,
      totalTokens: totalInput + totalCache + totalOutput,
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      overallCacheHitRate: totalPrompt > 0 ? Number(((totalCache / totalPrompt) * 100).toFixed(1)) : 0,
      avgStreamingTps: streamMsSum > 0 ? Number((streamTokSum / (streamMsSum / 1000)).toFixed(1)) : null,
      avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3)),
      heatmap,
      models,
      recentSessions
    };
  }

  getRichUsageDashboard(range: UsageTimeRange = '30d', maxRequests = 160): RichUsageDashboardData {
    const summaries = this.readSummariesMap();
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, 'desktop'),
      ...this.listDbFiles(this.cliDir, 'cli')
    ].sort((a, b) => b.mtimeMs - a.mtimeMs);

    const now = new Date();
    const nowMs = now.getTime();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const rangeStartMs =
      range === 'today'
        ? todayStart
        : range === '7d'
          ? todayStart - 6 * 86_400_000
          : range === '30d'
            ? todayStart - 29 * 86_400_000
            : 0;

    const toDateKey = (d: Date): string =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const endDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const start53w = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate());
    start53w.setDate(endDay.getDate() - 364 - endDay.getDay());
    const heatMap53w = new Map<string, { tokens: number; requests: number; costUsd: number }>();
    for (let cursor = new Date(start53w); cursor <= endDay; cursor.setDate(cursor.getDate() + 1)) {
      heatMap53w.set(toDateKey(cursor), { tokens: 0, requests: 0, costUsd: 0 });
    }

    // 今日 24h × 15min 精细热力切片（96 格）
    const todayQuarterSlots: NonNullable<RichUsageDashboardData['todayQuarterSlots']> = [];
    for (let h = 0; h < 24; h++) {
      for (let q = 0; q < 4; q++) {
        const hh = String(h).padStart(2, '0');
        const mm = String(q * 15).padStart(2, '0');
        todayQuarterSlots.push({
          hour: h,
          quarter: q,
          label: `${hh}:${mm}`,
          tokens: 0,
          requests: 0,
          costUsd: 0
        });
      }
    }

    // 近 7 天 × 24 小时日-时热力矩阵
    const weekdayNames = ['日', '一', '二', '三', '四', '五', '六'];
    const weeklyHourMap = new Map<
      string,
      NonNullable<RichUsageDashboardData['weeklyHourMatrix']>[number]
    >();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate() - i);
      const key = toDateKey(d);
      weeklyHourMap.set(key, {
        date: key,
        shortLabel: `${d.getMonth() + 1}/${d.getDate()}`,
        weekday: weekdayNames[d.getDay()],
        totalTokens: 0,
        totalRequests: 0,
        totalCostUsd: 0,
        hours: Array.from({ length: 24 }, (_, hour) => ({
          hour,
          tokens: 0,
          requests: 0,
          costUsd: 0
        }))
      });
    }

    const trendGranularity: 'hour' | 'day' | 'week' =
      range === 'today' ? 'hour' : range === 'all' ? 'week' : 'day';
    type DimAgg = {
      label: string;
      requests: number;
      failedRequests: number;
      inputTokens: number;
      cacheReadTokens: number;
      outputTokens: number;
      thinkingTokens: number;
      costUsd: number;
      streamTok: number;
      streamMs: number;
      timedSpeedCount: number;
      peakTps: number;
      ttftSum: number;
      ttftCnt: number;
      provider?: string;
    };

    const makeTrendEntry = (label: string) => ({
      label,
      tokens: 0,
      inputTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
      thinkingTokens: 0,
      requests: 0,
      costUsd: 0,
      streamTok: 0,
      streamMs: 0,
      timedCount: 0,
      modelTokens: new Map<string, number>(),
      byModel: new Map<string, UsageBucketSlice>(),
      byProvider: new Map<string, UsageBucketSlice>(),
      byModelProvider: new Map<string, UsageBucketSlice>(),
      bySource: new Map<string, UsageBucketSlice>()
    });

    const addBucketSlice = (
      map: Map<string, UsageBucketSlice>,
      key: string,
      tok: number,
      inTok: number,
      cacheTok: number,
      outTok: number,
      cost: number,
      sTok: number,
      sMs: number
    ) => {
      const cur = map.get(key) ?? {
        tokens: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        requests: 0,
        costUsd: 0,
        streamTok: 0,
        streamMs: 0
      };
      cur.tokens += tok;
      cur.inputTokens += inTok;
      cur.cacheReadTokens += cacheTok;
      cur.outputTokens += outTok;
      cur.requests += 1;
      cur.costUsd += cost;
      cur.streamTok += sTok;
      cur.streamMs += sMs;
      map.set(key, cur);
    };

    const trendMap = new Map<string, ReturnType<typeof makeTrendEntry>>();

    if (trendGranularity === 'hour') {
      for (let h = 0; h < 24; h++) {
        const k = String(h).padStart(2, '0');
        trendMap.set(k, makeTrendEntry(`${k}:00`));
      }
    } else if (trendGranularity === 'day') {
      const days = range === '7d' ? 7 : 30;
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate() - i);
        const k = toDateKey(d);
        trendMap.set(k, makeTrendEntry(`${d.getMonth() + 1}/${d.getDate()}`));
      }
    } else {
      for (let w = 15; w >= 0; w--) {
        const d = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate() - w * 7);
        const k = `W${15 - w}`;
        trendMap.set(k, makeTrendEntry(`${d.getMonth() + 1}/${d.getDate()}`));
      }
    }

    const hourlyDistribution = new Array<number>(24).fill(0);
    const activeDayTokens = new Map<string, number>();

    let scannedSessions = 0;
    let activeSessionsInRange = 0;
    let desktopRequests = 0;
    let desktopTokens = 0;
    let cliRequests = 0;
    let cliTokens = 0;
    let totalRequests = 0;
    let failedRequests = 0;
    let unpricedRequests = 0;
    let totalInputTokens = 0;
    let totalCacheReadTokens = 0;
    let totalOutputTokens = 0;
    let totalThinkingTokens = 0;
    let estimatedTotalCostUsd = 0;
    let estimatedCacheSavedUsd = 0;
    let cacheDropCount = 0;
    let streamTokSum = 0;
    let streamMsSum = 0;
    let timedSpeedCount = 0;
    let peakStreamingTps = 0;
    const ttftSamples: number[] = [];

    const modelAgg = new Map<string, DimAgg>();
    const providerAgg = new Map<string, DimAgg>();
    const sourceAgg = new Map<string, DimAgg>();
    const modelProviderAgg = new Map<string, DimAgg>();

    const addDimAgg = (
      map: Map<string, DimAgg>,
      key: string,
      label: string,
      opts: {
        provider?: string;
        failed: boolean;
        inTok: number;
        cacheTok: number;
        outTok: number;
        thinkTok: number;
        cost: number;
        sTok: number;
        sMs: number;
        tpsVal: number | null;
        ttftMs: number | null;
      }
    ) => {
      const cur = map.get(key) ?? {
        label,
        requests: 0,
        failedRequests: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        thinkingTokens: 0,
        costUsd: 0,
        streamTok: 0,
        streamMs: 0,
        timedSpeedCount: 0,
        peakTps: 0,
        ttftSum: 0,
        ttftCnt: 0,
        provider: opts.provider
      };
      cur.requests += 1;
      if (opts.failed) cur.failedRequests += 1;
      cur.inputTokens += opts.inTok;
      cur.cacheReadTokens += opts.cacheTok;
      cur.outputTokens += opts.outTok;
      cur.thinkingTokens += opts.thinkTok;
      cur.costUsd += opts.cost;
      if (opts.sMs > 0 && opts.sTok > 0) {
        cur.streamTok += opts.sTok;
        cur.streamMs += opts.sMs;
        cur.timedSpeedCount += 1;
        if (opts.tpsVal !== null && opts.tpsVal > cur.peakTps) cur.peakTps = opts.tpsVal;
      }
      if (opts.ttftMs && opts.ttftMs > 0 && opts.ttftMs < 180_000) {
        cur.ttftSum += opts.ttftMs;
        cur.ttftCnt += 1;
      }
      map.set(key, cur);
    };

    const recentSessions: RichUsageDashboardData['recentSessions'] = [];
    const recentRequests: Array<RequestLogRow & { cacheDropped?: boolean }> = [];

    for (const f of allFiles) {
      const parsed = this.readConversationDb(f.filePath);
      if (!parsed || parsed.generations.length === 0) continue;
      scannedSessions++;

      const summary = summaries.get(f.conversationId);
      const title = summary?.title || `${f.conversationId.slice(0, 8)}...`;
      let sessionHadInRange = false;
      let sessionTotalTok = 0;
      let latestModel = 'Unknown';
      let latestUsed = 0;
      let latestMax = 0;

      let prevTs = 0;
      let prevHit = 0;
      let prevUsedTok = 0;

      for (const g of parsed.generations) {
        const ts = g.timestampMs ?? summary?.lastModifiedMs ?? f.mtimeMs;
        const tok = g.inputTokens + g.cacheReadTokens + g.outputTokens;
        const cost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
        const noCacheCost = estimateCostUsd(g.modelName, g.inputTokens + g.cacheReadTokens, 0, g.outputTokens);
        const saved = Math.max(0, noCacheCost - cost);
        const curUsed = g.context?.usedTokens ?? (g.inputTokens + g.cacheReadTokens);
        const promptSum = g.inputTokens + g.cacheReadTokens;
        const hitRate = promptSum > 0 ? Number(((g.cacheReadTokens / promptSum) * 100).toFixed(2)) : 0;

        const gapMs = prevTs > 0 ? ts - prevTs : 0;
        const isCompacted = curUsed - prevUsedTok < -12_000;
        const cacheDropped =
          prevTs > 0 &&
          gapMs > 0 &&
          gapMs < 270_000 &&
          !isCompacted &&
          prevHit >= 50 &&
          hitRate < 25 &&
          g.inputTokens >= 2000;

        prevTs = ts;
        prevHit = hitRate;
        prevUsedTok = curUsed;

        const dObj = new Date(ts);
        const dKey = toDateKey(dObj);
        const hCell = heatMap53w.get(dKey);
        if (hCell) {
          hCell.tokens += tok;
          hCell.requests += 1;
          hCell.costUsd += cost;
        }
        activeDayTokens.set(dKey, (activeDayTokens.get(dKey) ?? 0) + tok);

        if (ts >= todayStart && ts < todayStart + 86_400_000) {
          const qIdx = dObj.getHours() * 4 + Math.floor(dObj.getMinutes() / 15);
          const qSlot = todayQuarterSlots[qIdx];
          if (qSlot) {
            qSlot.tokens += tok;
            qSlot.requests += 1;
            qSlot.costUsd += cost;
          }
        }
        const weekRow = weeklyHourMap.get(dKey);
        if (weekRow) {
          const hr = weekRow.hours[dObj.getHours()];
          if (hr) {
            hr.tokens += tok;
            hr.requests += 1;
            hr.costUsd += cost;
          }
          weekRow.totalTokens += tok;
          weekRow.totalRequests += 1;
          weekRow.totalCostUsd += cost;
        }

        sessionTotalTok += tok;
        if (g.modelName && g.modelName !== 'Unknown') latestModel = g.modelName;
        if (g.context) {
          latestUsed = g.context.usedTokens;
          latestMax = g.context.maxTokens;
        }

        if (rangeStartMs > 0 && ts < rangeStartMs) continue;
        sessionHadInRange = true;

        totalRequests++;
        if (g.status === 'error') failedRequests++;
        if (cost <= 0 && tok > 0) unpricedRequests++;
        totalInputTokens += g.inputTokens;
        totalCacheReadTokens += g.cacheReadTokens;
        totalOutputTokens += g.outputTokens;
        totalThinkingTokens += g.thinkingTokens;
        estimatedTotalCostUsd += cost;
        estimatedCacheSavedUsd += saved;
        if (cacheDropped) cacheDropCount++;
        hourlyDistribution[dObj.getHours()] += tok;

        if (f.source === 'desktop') {
          desktopRequests++;
          desktopTokens += tok;
        } else {
          cliRequests++;
          cliTokens += tok;
        }

        let tps: number | null = null;
        let sTok = 0;
        let sMs = 0;
        if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
          sTok = g.outputTokens;
          sMs = g.streamingMs;
          streamTokSum += sTok;
          streamMsSum += sMs;
          timedSpeedCount++;
          const v = sTok / (sMs / 1000);
          tps = Number(v.toFixed(1));
          if (v > peakStreamingTps) peakStreamingTps = v;
        }
        if (g.ttftMs && g.ttftMs > 0 && g.ttftMs < 180_000) {
          ttftSamples.push(g.ttftMs);
        }

        const mKey = g.modelName || 'Unknown';
        const providerName = inferModelProvider(mKey);
        const mpKey = `${mKey} · ${providerName}`;
        const srcLabel = f.source === 'desktop' ? 'Antigravity' : 'Antigravity CLI';

        let tKey: string | null = null;
        if (trendGranularity === 'hour') {
          tKey = String(dObj.getHours()).padStart(2, '0');
        } else if (trendGranularity === 'day') {
          tKey = dKey;
        } else {
          const daysAgo = Math.floor((endDay.getTime() - new Date(dObj.getFullYear(), dObj.getMonth(), dObj.getDate()).getTime()) / 86_400_000);
          const wAgo = Math.floor(daysAgo / 7);
          if (wAgo >= 0 && wAgo < 16) tKey = `W${15 - wAgo}`;
        }
        const tb = tKey ? trendMap.get(tKey) : null;
        if (tb) {
          tb.tokens += tok;
          tb.inputTokens += g.inputTokens;
          tb.cacheReadTokens += g.cacheReadTokens;
          tb.outputTokens += g.outputTokens;
          tb.thinkingTokens += g.thinkingTokens;
          tb.requests += 1;
          tb.costUsd += cost;
          if (sMs > 0 && sTok > 0) {
            tb.streamTok += sTok;
            tb.streamMs += sMs;
            tb.timedCount += 1;
          }
          tb.modelTokens.set(mKey, (tb.modelTokens.get(mKey) ?? 0) + tok);
          addBucketSlice(tb.byModel, mKey, tok, g.inputTokens, g.cacheReadTokens, g.outputTokens, cost, sTok, sMs);
          addBucketSlice(tb.byProvider, providerName, tok, g.inputTokens, g.cacheReadTokens, g.outputTokens, cost, sTok, sMs);
          addBucketSlice(tb.byModelProvider, mpKey, tok, g.inputTokens, g.cacheReadTokens, g.outputTokens, cost, sTok, sMs);
          addBucketSlice(tb.bySource, srcLabel, tok, g.inputTokens, g.cacheReadTokens, g.outputTokens, cost, sTok, sMs);
        }

        const dimPayload = {
          provider: providerName,
          failed: g.status === 'error',
          inTok: g.inputTokens,
          cacheTok: g.cacheReadTokens,
          outTok: g.outputTokens,
          thinkTok: g.thinkingTokens,
          cost,
          sTok,
          sMs,
          tpsVal: tps,
          ttftMs: g.ttftMs
        };
        addDimAgg(modelAgg, mKey, mKey, dimPayload);
        addDimAgg(providerAgg, providerName, providerName, dimPayload);
        addDimAgg(sourceAgg, srcLabel, srcLabel, dimPayload);
        addDimAgg(modelProviderAgg, mpKey, mpKey, dimPayload);

        if (recentRequests.length < maxRequests * 3) {
          recentRequests.push({
            timestampMs: ts,
            conversationId: f.conversationId,
            conversationTitle: title,
            source: f.source,
            modelName: mKey,
            inputTokens: g.inputTokens,
            cacheReadTokens: g.cacheReadTokens,
            totalInputTokens: promptSum,
            outputTokens: g.outputTokens,
            thinkingTokens: g.thinkingTokens,
            cacheHitRate: hitRate,
            costUsd: Number(cost.toFixed(4)),
            ttftMs: g.ttftMs,
            streamingMs: g.streamingMs,
            durationMs: g.durationMs,
            tps,
            status: g.status,
            cacheDropped
          });
        }
      }

      if (sessionHadInRange) {
        activeSessionsInRange++;
        if (recentSessions.length < 16) {
          recentSessions.push({
            conversationId: f.conversationId,
            title,
            source: f.source,
            lastModifiedMs: summary?.lastModifiedMs || parsed.lastTimestampMs || f.mtimeMs,
            contextUsagePercent: latestMax > 0 ? Number(Math.min(100, (latestUsed / latestMax) * 100).toFixed(1)) : 0,
            totalTokens: sessionTotalTok,
            modelName: latestModel
          });
        }
      }
    }

    let currentStreakDays = 0;
    for (let i = 0; i < 365; i++) {
      const d = new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate() - i);
      if ((activeDayTokens.get(toDateKey(d)) ?? 0) > 0) {
        currentStreakDays++;
      } else if (i === 0) {
        continue;
      } else {
        break;
      }
    }

    let peakDayDate: string | null = null;
    let peakDayTokens = 0;
    let activeDaysCount = 0;
    for (const [date, tok] of activeDayTokens.entries()) {
      if (tok > 0) {
        activeDaysCount++;
        if (tok > peakDayTokens) {
          peakDayTokens = tok;
          peakDayDate = date;
        }
      }
    }

    let peakHour: number | null = null;
    let peakHourTok = 0;
    for (let h = 0; h < 24; h++) {
      if (hourlyDistribution[h] > peakHourTok) {
        peakHourTok = hourlyDistribution[h];
        peakHour = h;
      }
    }

    const allNonZeroDates = [...activeDayTokens.entries()].filter(([, v]) => v > 0).map(([k]) => k).sort();
    const earliestActiveMs = allNonZeroDates.length > 0 ? Date.parse(`${allNonZeroDates[0]}T00:00:00`) : nowMs;
    const activeSpanDays = Math.ceil((nowMs - earliestActiveMs) / 86_400_000);
    const heatmapMode: '53w' | 'recent_28d' = activeSpanDays <= 35 && range !== 'all' ? 'recent_28d' : '53w';

    const all53wEntries = [...heatMap53w.entries()];
    const rawHeatEntries =
      heatmapMode === 'recent_28d'
        ? all53wEntries.slice(-28)
        : all53wEntries;

    const toLeveledHeatmap = (entries: Array<[string, { tokens: number; requests: number; costUsd: number }]>): HeatmapDay[] => {
      const nz = entries.map(([, v]) => v.tokens).filter((v) => v > 0).sort((a, b) => a - b);
      const q25 = nz[Math.floor(nz.length * 0.25)] ?? 1;
      const q50 = nz[Math.floor(nz.length * 0.5)] ?? 1;
      const q80 = nz[Math.floor(nz.length * 0.8)] ?? 1;
      return entries.map(([date, v]) => {
        let level: 0 | 1 | 2 | 3 | 4 = 0;
        if (v.tokens > 0) {
          if (v.tokens >= q80) level = 4;
          else if (v.tokens >= q50) level = 3;
          else if (v.tokens >= q25) level = 2;
          else level = 1;
        }
        return {
          date,
          tokens: v.tokens,
          requests: v.requests,
          costUsd: Number(v.costUsd.toFixed(4)),
          level
        };
      });
    };

    const heatmap: HeatmapDay[] = toLeveledHeatmap(rawHeatEntries);
    const heatmap53w: HeatmapDay[] = toLeveledHeatmap(all53wEntries);

    // 智能裁剪周历起点：从最早活跃日前 1 周的周日开始（最少保留 12 周 84 天，最多 53 周）
    const firstActiveIdx = all53wEntries.findIndex(([, v]) => v.tokens > 0 || v.requests > 0);
    let trimStartIdx = Math.max(0, all53wEntries.length - 84);
    if (firstActiveIdx >= 0) {
      const aligned = Math.max(0, Math.floor(firstActiveIdx / 7) * 7 - 7);
      trimStartIdx = Math.min(trimStartIdx, aligned);
    }
    trimStartIdx = Math.floor(trimStartIdx / 7) * 7;
    const trimmedWeeksHeatmap: HeatmapDay[] = toLeveledHeatmap(all53wEntries.slice(trimStartIdx));

    const weeklyHourMatrix: NonNullable<RichUsageDashboardData['weeklyHourMatrix']> = [...weeklyHourMap.values()].map(
      (row) => ({
        ...row,
        totalCostUsd: Number(row.totalCostUsd.toFixed(4)),
        hours: row.hours.map((h) => ({
          ...h,
          costUsd: Number(h.costUsd.toFixed(4))
        }))
      })
    );
    for (const sl of todayQuarterSlots) {
      sl.costUsd = Number(sl.costUsd.toFixed(4));
    }

    const totalTokens = totalInputTokens + totalCacheReadTokens + totalOutputTokens;
    const totalPrompt = totalInputTokens + totalCacheReadTokens;
    const overallCacheHitRate = totalPrompt > 0 ? Number(((totalCacheReadTokens / totalPrompt) * 100).toFixed(2)) : 0;

    ttftSamples.sort((a, b) => a - b);
    const avgTtftMs =
      ttftSamples.length > 0
        ? Math.round(ttftSamples.reduce((acc, v) => acc + v, 0) / ttftSamples.length)
        : null;
    const medianTtftMs = ttftSamples.length > 0 ? Math.round(ttftSamples[Math.floor(ttftSamples.length * 0.5)]) : null;
    const p90TtftMs = ttftSamples.length > 0 ? Math.round(ttftSamples[Math.min(ttftSamples.length - 1, Math.floor(ttftSamples.length * 0.9))]) : null;

    const mapToRecord = (m: Map<string, UsageBucketSlice>): Record<string, UsageBucketSlice> => {
      const out: Record<string, UsageBucketSlice> = {};
      for (const [k, v] of m.entries()) {
        out[k] = { ...v, costUsd: Number(v.costUsd.toFixed(4)) };
      }
      return out;
    };

    const trendBuckets: UsageTrendBucket[] = [...trendMap.entries()].map(([key, v]) => {
      let topModel = '';
      let topTok = 0;
      for (const [m, t] of v.modelTokens.entries()) {
        if (t > topTok) {
          topTok = t;
          topModel = m;
        }
      }
      return {
        key,
        label: v.label,
        tokens: v.tokens,
        inputTokens: v.inputTokens,
        cacheReadTokens: v.cacheReadTokens,
        outputTokens: v.outputTokens,
        thinkingTokens: v.thinkingTokens,
        requests: v.requests,
        costUsd: Number(v.costUsd.toFixed(4)),
        topModel,
        avgTps: v.streamMs > 0 ? Number((v.streamTok / (v.streamMs / 1000)).toFixed(1)) : null,
        timedCount: v.timedCount,
        byModel: mapToRecord(v.byModel),
        byProvider: mapToRecord(v.byProvider),
        byModelProvider: mapToRecord(v.byModelProvider),
        bySource: mapToRecord(v.bySource)
      };
    });

    const toDimRows = (map: Map<string, DimAgg>): UsageDimensionRow[] =>
      [...map.entries()]
        .map(([key, v]) => {
          const tok = v.inputTokens + v.cacheReadTokens + v.outputTokens;
          const prompt = v.inputTokens + v.cacheReadTokens;
          return {
            key,
            label: v.label,
            requests: v.requests,
            tokens: tok,
            inputTokens: v.inputTokens,
            cacheReadTokens: v.cacheReadTokens,
            outputTokens: v.outputTokens,
            costUsd: Number(v.costUsd.toFixed(4)),
            cacheHitRate: prompt > 0 ? Number(((v.cacheReadTokens / prompt) * 100).toFixed(2)) : 0,
            avgTps: v.streamMs > 0 ? Number((v.streamTok / (v.streamMs / 1000)).toFixed(1)) : null,
            peakTps: v.peakTps > 0 ? Number(v.peakTps.toFixed(1)) : null,
            timedSpeedCount: v.timedSpeedCount,
            avgTtftMs: v.ttftCnt > 0 ? Math.round(v.ttftSum / v.ttftCnt) : null,
            ttftCount: v.ttftCnt,
            sharePercent: totalTokens > 0 ? Number(((tok / totalTokens) * 100).toFixed(1)) : 0
          };
        })
        .sort((a, b) => b.tokens - a.tokens);

    const models: RichModelUsageRow[] = [...modelAgg.entries()]
      .map(([modelName, v]) => {
        const mTok = v.inputTokens + v.cacheReadTokens + v.outputTokens;
        const mPrompt = v.inputTokens + v.cacheReadTokens;
        return {
          modelName,
          provider: v.provider ?? inferModelProvider(modelName),
          requests: v.requests,
          failedRequests: v.failedRequests,
          inputTokens: v.inputTokens,
          cacheReadTokens: v.cacheReadTokens,
          outputTokens: v.outputTokens,
          thinkingTokens: v.thinkingTokens,
          cacheHitRate: mPrompt > 0 ? Number(((v.cacheReadTokens / mPrompt) * 100).toFixed(2)) : 0,
          estimatedCostUsd: Number(v.costUsd.toFixed(4)),
          avgTps: v.streamMs > 0 ? Number((v.streamTok / (v.streamMs / 1000)).toFixed(1)) : null,
          peakTps: v.peakTps > 0 ? Number(v.peakTps.toFixed(1)) : null,
          timedSpeedCount: v.timedSpeedCount,
          avgTtftMs: v.ttftCnt > 0 ? Math.round(v.ttftSum / v.ttftCnt) : null,
          ttftCount: v.ttftCnt,
          sharePercent: totalTokens > 0 ? Number(((mTok / totalTokens) * 100).toFixed(1)) : 0
        };
      })
      .sort((a, b) => b.inputTokens + b.cacheReadTokens + b.outputTokens - (a.inputTokens + a.cacheReadTokens + a.outputTokens));

    const providerBreakdown = toDimRows(providerAgg);
    const sourceBreakdown = toDimRows(sourceAgg);
    const modelProviderBreakdown = toDimRows(modelProviderAgg);

    recentRequests.sort((a, b) => b.timestampMs - a.timestampMs);
    recentSessions.sort((a, b) => b.lastModifiedMs - a.lastModifiedMs);

    const spanDenom = range === 'today' ? 1 : range === '7d' ? 7 : range === '30d' ? Math.max(1, Math.min(30, activeDaysCount || 1)) : Math.max(1, activeDaysCount);

    return {
      range,
      generatedAtMs: nowMs,
      scannedSessions,
      activeSessionsInRange,
      desktopRequests,
      desktopTokens,
      cliRequests,
      cliTokens,
      totalRequests,
      failedRequests,
      unpricedRequests,
      totalTokens,
      totalInputTokens,
      totalCacheReadTokens,
      totalOutputTokens,
      totalThinkingTokens,
      overallCacheHitRate,
      cacheDropCount,
      estimatedTotalCostUsd: Number(estimatedTotalCostUsd.toFixed(4)),
      estimatedCacheSavedUsd: Number(estimatedCacheSavedUsd.toFixed(4)),
      avgStreamingTps: streamMsSum > 0 ? Number((streamTokSum / (streamMsSum / 1000)).toFixed(1)) : null,
      peakStreamingTps: peakStreamingTps > 0 ? Number(peakStreamingTps.toFixed(1)) : null,
      timedSpeedCount,
      avgTtftMs,
      ttftCount: ttftSamples.length,
      medianTtftMs,
      p90TtftMs,
      activeDaysCount,
      currentStreakDays,
      dailyAvgTokens: Math.round(totalTokens / spanDenom),
      peakDayDate,
      peakDayTokens,
      peakHour,
      hourlyDistribution,
      trendGranularity,
      trendBuckets,
      heatmapMode,
      heatmap,
      heatmap53w,
      trimmedWeeksHeatmap,
      todayQuarterSlots,
      weeklyHourMatrix,
      models,
      providerBreakdown,
      sourceBreakdown,
      modelProviderBreakdown,
      recentSessions: recentSessions.slice(0, 12),
      recentRequests: recentRequests.slice(0, maxRequests)
    };
  }
}
