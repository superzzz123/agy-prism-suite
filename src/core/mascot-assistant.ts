// 桌面宠物伴侣低成本小模型汇总与互动服务（100% 官方 agy CLI 沙盒调用，零私有 API）
// 默认自动选用最低成本快速模型（如 gemini-3-flash + low 思考等级），支持：
// 1. 当前对话实时进度与上下文健康汇总
// 2. 今日用量、费用、缓存省钱与配额余量播报
// 3. 宠物人设打气与双宠接力互动
// 4. 用户自由一句提问（基于当前会话与今日只读统计上下文简明答复）

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveCliModelAndEffort } from '../shared/auto-title-presets.js';
import type {
  AutoTitleEffort,
  MascotSpecies,
  QuotaSnapshot,
  RichUsageDashboardData,
  SessionMetrics,
  TaskProgressSnapshot
} from '../shared/types.js';

export type MascotAskKind = 'session_summary' | 'today_brief' | 'cheer' | 'custom';

export interface MascotAskInput {
  kind: MascotAskKind;
  species: MascotSpecies;
  duo: boolean;
  roster?: MascotSpecies[];
  question?: string;
  model?: string;
  effort?: AutoTitleEffort;
  session: SessionMetrics | null;
  taskProgress: TaskProgressSnapshot | null;
  quota: QuotaSnapshot | null;
  todayUsage: RichUsageDashboardData | null;
}

export interface MascotAskResult {
  ok: boolean;
  reply: string;
  partnerReply?: string;
  modelUsed: string;
  usedFallback?: boolean;
  errorReason?: string;
  durationMs: number;
}

const SPECIES_PERSONA: Record<MascotSpecies, { name: string; style: string }> = {
  'prism-sprite': { name: '棱镜光灵', style: '灵动清澈、喜欢用光学与光谱比喻、简短温柔' },
  'quantum-fox': { name: '量子星狐', style: '机灵元气、干劲十足、带一点俏皮鼓励感' },
  'astro-owl': { name: '星云猫头鹰', style: '沉稳靠谱、条理清晰、像贴心架构师伙伴' },
  'crystal-slime': { name: '琉璃水滴灵', style: '软萌治愈、轻松幽默、擅长缓解写代码焦虑' },
  'nebula-cat': { name: '星云小猫', style: '慵懒优雅、傲娇又贴心、偶尔带一点小猫式轻快语调' },
  'cyber-shiba': { name: '赛博柴犬', style: '热情忠诚、活力满满、像随时给你加油打气的阿柴战友' },
  'aurora-dragon': { name: '极光幼龙', style: '飒爽敏锐、爱守护代码堡垒、带一点奇幻极光气质' },
  'star-bunny': { name: '星糖月兔', style: '软糯温柔、细腻体贴、总记得提醒节奏与护眼' }
};

const MASCOT_REPLY_SCHEMA = JSON.stringify({
  type: 'object',
  properties: {
    reply: { type: 'string' },
    partnerReply: { type: 'string' }
  },
  required: ['reply']
});

function findAgyBinary(): string | null {
  const candidates = [
    process.env.AGY_BIN?.trim(),
    join(homedir(), '.local', 'bin', 'agy'),
    '/opt/homebrew/bin/agy',
    '/usr/local/bin/agy',
    '/Applications/Antigravity.app/Contents/Resources/app/bin/agy'
  ].filter((p): p is string => Boolean(p));

  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  try {
    const out = execFileSync('which', ['agy'], { encoding: 'utf8', timeout: 2500 }).trim();
    if (out && existsSync(out)) return out;
  } catch {
    // 忽略
  }
  return null;
}

/** 从本机可见模型中择优挑选最低成本极速模型（对齐当前 agy CLI 合法模型族与思考等级） */
export function selectCheapestFastCliModel(
  quota: QuotaSnapshot | null,
  effort: AutoTitleEffort = 'low'
): string {
  const models = quota?.models ?? [];
  const available = models
    .filter((m) => m.state !== 'exhausted')
    .map((m) => `${m.modelId} ${m.label}`.toLowerCase());

  if (available.some((s) => s.includes('3.8-flash') || s.includes('3.8 flash') || s.includes('flash'))) {
    return resolveCliModelAndEffort('gemini-3.8-flash', effort).cliModel;
  }
  if (available.some((s) => s.includes('hydrogen'))) {
    return resolveCliModelAndEffort('gemini-4-hydrogen', effort).cliModel;
  }
  if (available.some((s) => s.includes('argon'))) {
    return resolveCliModelAndEffort('gemini-4-argon', effort).cliModel;
  }
  if (available.some((s) => s.includes('sonnet'))) {
    return resolveCliModelAndEffort('claude-sonnet-5-5', effort).cliModel;
  }
  if (available.some((s) => s.includes('gpt-oss') || s.includes('120b'))) {
    return resolveCliModelAndEffort('gpt-oss-120b', effort).cliModel;
  }
  if (available.some((s) => s.includes('carbon'))) {
    return resolveCliModelAndEffort('gemini-4-carbon', effort).cliModel;
  }
  if (available.some((s) => s.includes('neon'))) {
    return resolveCliModelAndEffort('gemini-4-neon', effort).cliModel;
  }
  if (available.some((s) => s.includes('opus'))) {
    return resolveCliModelAndEffort('claude-opus-5-5', effort).cliModel;
  }
  return resolveCliModelAndEffort('gemini-3.8-flash', effort).cliModel;
}

/** 结合用户配置的宠物模型、思考等级与配额快照，解析最终传给 agy CLI 的精确参数 */
export function resolveMascotCliModel(
  configuredModel: string | undefined,
  configuredEffort: AutoTitleEffort | undefined,
  quota: QuotaSnapshot | null
): { cliModel: string; effectiveEffort: AutoTitleEffort; displayLabel: string } {
  const effort: AutoTitleEffort = configuredEffort ?? 'low';
  const raw = (configuredModel || 'auto').trim();
  if (!raw || raw.toLowerCase() === 'auto') {
    const autoCliModel = selectCheapestFastCliModel(quota, effort);
    const resolved = resolveCliModelAndEffort(autoCliModel, effort);
    return {
      cliModel: resolved.cliModel,
      effectiveEffort: resolved.effectiveEffort,
      displayLabel: resolved.displayLabel
    };
  }
  const resolved = resolveCliModelAndEffort(raw, effort);
  return {
    cliModel: resolved.cliModel,
    effectiveEffort: resolved.effectiveEffort,
    displayLabel: resolved.displayLabel
  };
}

function fmtTok(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

/** 构造精简只读上下文（严禁传敏感凭据或大段原文，确保极速低耗） */
function buildCompactContext(input: MascotAskInput): string {
  const lines: string[] = [];
  if (input.session) {
    const s = input.session;
    lines.push(
      `当前会话：标题「${s.title.slice(0, 48)}」，模型=${s.modelName}，上下文占用=${s.contextUsagePercent}%（${fmtTok(s.contextUsedTokens)}/${fmtTok(s.contextMaxTokens)}），累计=${s.generationCount}轮，缓存命中=${s.cacheHitRate}%，流式速度=${s.streamingTps ?? '无'} tok/s，费用≈$${s.estimatedCostUsd.toFixed(3)}`
    );
  } else {
    lines.push('当前会话：全新空白对话（尚无消耗记录）');
  }

  if (input.taskProgress && (input.taskProgress.totalSteps > 0 || input.taskProgress.phase !== 'idle')) {
    const tp = input.taskProgress;
    lines.push(
      `任务状态：阶段=${tp.phase}，进度=${tp.completedSteps}/${tp.totalSteps}，焦点=${tp.headline.slice(0, 50)}，工具调用=${tp.toolCallCount}次`
    );
  }

  if (input.todayUsage) {
    const t = input.todayUsage;
    const topModel = t.models[0]?.modelName || '暂无';
    lines.push(
      `今日统计：请求=${t.totalRequests}次，总Token=${fmtTok(t.totalTokens)}，缓存命中=${t.overallCacheHitRate}%，费用≈$${t.estimatedTotalCostUsd.toFixed(2)}（缓存省$${t.estimatedCacheSavedUsd.toFixed(2)}），主力模型=${topModel}`
    );
  }

  if (input.quota && input.quota.groups.length > 0) {
    const qStr = input.quota.groups
      .slice(0, 3)
      .map((g) => `${g.displayName}:${Math.round(g.primaryBucket?.remainingPercent ?? 0)}%`)
      .join(' / ');
    lines.push(`当前额度余量：${qStr}`);
  }

  return lines.join('\n');
}

/** 本地无网络/CLI 兜底快报，保证宠物永远秒回不冷场 */
export function buildLocalFallbackReply(input: MascotAskInput): { reply: string; partnerReply?: string } {
  const persona = SPECIES_PERSONA[input.species] || SPECIES_PERSONA['prism-sprite'];
  if (input.kind === 'session_summary') {
    if (!input.session) {
      return {
        reply: `全新空白对话已就绪！上下文 0%，思路轻盈，随时可以开干 ✦`,
        partnerReply: input.duo ? '我已经准备好陪跑啦~' : undefined
      };
    }
    const s = input.session;
    const tp = input.taskProgress;
    const stepTxt = tp && tp.totalSteps > 0 ? `，任务已完成 ${tp.completedSteps}/${tp.totalSteps} 步` : '';
    const warn = s.contextUsagePercent >= 78 ? '，上下文偏高建议点一下压缩' : '，水位很健康';
    return {
      reply: `当前用 ${s.modelName} 聊了 ${s.generationCount} 轮${stepTxt}；上下文 ${s.contextUsagePercent}%（缓存命中 ${s.cacheHitRate}%）${warn}。`,
      partnerReply: input.duo ? (s.contextUsagePercent >= 78 ? '压缩一下立刻轻装上阵！' : '节奏超稳，继续冲！') : undefined
    };
  }

  if (input.kind === 'today_brief') {
    const t = input.todayUsage;
    if (!t || t.totalRequests === 0) {
      return {
        reply: '今天还没有模型调用记录呢，发第一条消息后我来帮你实时统计！',
        partnerReply: input.duo ? '今日首胜等你开启~' : undefined
      };
    }
    const qMin = (input.quota?.groups ?? []).reduce((mn, g) => {
      const p = g.primaryBucket?.remainingPercent;
      return typeof p === 'number' && p < mn ? p : mn;
    }, 100);
    return {
      reply: `今日已调用 ${t.totalRequests} 次，消耗 ${fmtTok(t.totalTokens)} Token，缓存命中 ${t.overallCacheHitRate}% 帮你省下 $${t.estimatedCacheSavedUsd.toFixed(2)}，最低额度池剩 ${Math.round(qMin)}%。`,
      partnerReply: input.duo ? (t.overallCacheHitRate >= 75 ? '这缓存命中率太漂亮了！' : '记得喝口水休息下眼~') : undefined
    };
  }

  if (input.kind === 'custom' && input.question) {
    return {
      reply: `${persona.name}收到你的消息啦！暂未连通轻量模型，先附上速览：${input.session ? `当前上下文 ${input.session.contextUsagePercent}%，缓存 ${input.session.cacheHitRate}%` : '当前为空白新对话'}。`,
      partnerReply: input.duo ? '有需要随时再点我汇总~' : undefined
    };
  }

  return {
    reply: `${persona.name}一直在输入框上方陪着你！${input.session ? `这轮节奏很稳，上下文才 ${input.session.contextUsagePercent}%。` : '新对话清爽开局，一起高效推进吧 ✦'}`,
    partnerReply: input.duo ? '双倍元气加持中！' : undefined
  };
}

function buildPromptText(input: MascotAskInput): string {
  const persona = SPECIES_PERSONA[input.species] || SPECIES_PERSONA['prism-sprite'];
  const ctx = buildCompactContext(input);

  let taskLine = '';
  if (input.kind === 'session_summary') {
    taskLine = '请用 2 句精炼中文总结当前会话的进展、上下文健康度及一条可执行建议（总字数不超过 75 字）。';
  } else if (input.kind === 'today_brief') {
    taskLine = '请用 2 句精炼中文播报今天的用量、缓存节省和配额余量，给一句轻松护眼/节奏建议（总字数不超过 75 字）。';
  } else if (input.kind === 'cheer') {
    taskLine = '请结合当前工作状态，用 1 句俏皮温暖的话给开发者打气互动（不超过 45 字）。';
  } else {
    taskLine = `开发者对你说：「${(input.question || '').trim().slice(0, 220)}」。请结合上方实时数据用简洁自然、符合人设的中文回答（不超过 95 字）。`;
  }

  const squadCount = Math.max(input.roster?.length ?? 0, input.duo ? 2 : 1);
  const partnerNames = (input.roster ?? [])
    .slice(1)
    .map((sp) => SPECIES_PERSONA[sp]?.name)
    .filter(Boolean);
  const duoRule =
    squadCount >= 2
      ? `当前同台共有 ${squadCount} 只宠物${partnerNames.length ? `（伙伴：${partnerNames.join('、')}）` : ''}，请额外在 partnerReply 中提供 1 句伙伴简短接梗附和（不超过 22 字）。`
      : '无需 partnerReply，可留空字符串。';

  return [
    `你是 Antigravity 桌面宠物「${persona.name}」，性格：${persona.style}。`,
    '请直接按结构化字段填写纯中文自然语言回复：reply 与 partnerReply 字段值内禁止再嵌套 JSON 或 Markdown 代码块。',
    duoRule,
    '',
    '【实时只读状态】',
    ctx,
    '',
    '【本次要求】',
    taskLine
  ].join('\n');
}

function unwrapNestedReplyFields(
  rawReply: string,
  rawPartner?: string
): { reply: string; partnerReply?: string } {
  let reply = rawReply.trim();
  let partnerReply = rawPartner?.trim() || undefined;

  // 若模型误将 JSON 对象再次序列化写入 reply 字符串中，自动安全解包
  for (let depth = 0; depth < 2 && reply.startsWith('{') && reply.endsWith('}'); depth += 1) {
    try {
      const inner = JSON.parse(reply) as Record<string, unknown>;
      if (inner && typeof inner === 'object' && typeof inner.reply === 'string' && inner.reply.trim()) {
        reply = inner.reply.trim();
        if (!partnerReply && typeof inner.partnerReply === 'string' && inner.partnerReply.trim()) {
          partnerReply = inner.partnerReply.trim();
        }
        continue;
      }
    } catch {
      // 非 JSON 文本，保持原样
    }
    break;
  }

  return { reply, partnerReply };
}

function extractReplyFromObject(obj: unknown): { reply: string; partnerReply?: string } | null {
  if (!obj || typeof obj !== 'object') return null;
  const rec = obj as Record<string, unknown>;
  if (typeof rec.reply === 'string' && rec.reply.trim()) {
    return unwrapNestedReplyFields(
      rec.reply,
      typeof rec.partnerReply === 'string' ? rec.partnerReply : undefined
    );
  }
  return null;
}

function parseReplyTextBlock(rawText: string): { reply: string; partnerReply?: string } | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return null;

  const tryObj = (s: string): { reply: string; partnerReply?: string } | null => {
    try {
      return extractReplyFromObject(JSON.parse(s));
    } catch {
      return null;
    }
  };

  // 1. 整体作为 JSON 对象解析
  const whole = tryObj(cleaned);
  if (whole) return whole;

  // 2. 兼容 agy 多轮结构化输出在 response 中产生的多行 JSON（按行倒序取最后一条有效回复）
  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const lineHit = tryObj(lines[i]);
    if (lineHit) return lineHit;
  }

  // 3. 若文本内嵌非嵌套 JSON 对象片段，取最后一个含 "reply" 的片段
  const flatMatches = cleaned.match(/\{[^{}]*"reply"\s*:\s*"[\s\S]*?"[^{}]*\}/g);
  if (flatMatches) {
    for (let i = flatMatches.length - 1; i >= 0; i -= 1) {
      const hit = tryObj(flatMatches[i]);
      if (hit) return hit;
    }
  }

  // 4. 若本身像损坏的 JSON，不再直接把原始花括号吐给用户
  if (cleaned.startsWith('{') || cleaned.startsWith('[')) return null;
  return { reply: cleaned.slice(0, 140) };
}

export function parseJsonReply(rawStdout: string): { reply?: string; partnerReply?: string } | null {
  const trimmed = rawStdout.trim();
  if (!trimmed) return null;

  let outer: Record<string, unknown> | null = null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object') {
      outer = parsed as Record<string, unknown>;
    }
  } catch {
    outer = null;
  }

  if (outer) {
    if (outer.status === 'ERROR') return null;

    // 优先读取 agy --output-format json --json-schema 的标准结构化结果字段
    const fromStructured = extractReplyFromObject(outer.structured_output);
    if (fromStructured) return fromStructured;

    const fromDirect = extractReplyFromObject(outer);
    if (fromDirect) return fromDirect;

    const candidateStr =
      (typeof outer.response === 'string' && outer.response) ||
      (typeof outer.result === 'string' && outer.result) ||
      (typeof outer.text === 'string' && outer.text) ||
      (typeof outer.output === 'string' && outer.output) ||
      '';
    if (candidateStr) {
      const fromText = parseReplyTextBlock(candidateStr);
      if (fromText) return fromText;
    }
    return null;
  }

  return parseReplyTextBlock(trimmed);
}

function resolveMascotTimeoutSec(effort: AutoTitleEffort): number {
  if (effort === 'low') return 35;
  if (effort === 'medium') return 50;
  return 75;
}

function extractCliErrorReason(stdout: string, stderr: string, code: number | null): string {
  const trimmed = stdout.trim();
  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed) as { status?: string; error?: string };
      if (parsed.status === 'ERROR' && typeof parsed.error === 'string' && parsed.error.trim()) {
        return parsed.error.trim().slice(0, 160);
      }
    } catch {
      // 忽略非 JSON 输出
    }
  }
  const errLine = stderr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean);
  if (errLine) return errLine.slice(0, 160);
  if (typeof code === 'number' && code !== 0) return `agy CLI exit ${code}`;
  return 'unparsed structured reply';
}

function summarizeShortErrorTag(reason: string): string {
  const lower = reason.toLowerCase();
  if (lower.includes('invalid model')) return '模型参数不兼容';
  if (lower.includes('auth') || lower.includes('login') || lower.includes('unauthorized')) return '未登录或凭据失效';
  if (lower.includes('quota') || lower.includes('exhausted') || lower.includes('rate')) return '额度不足或限流';
  if (lower.includes('timeout')) return '响应超时';
  return '本地兜底';
}

/** 调用本机官方 agy CLI 所选模型完成宠物汇总或互动问答（动态超时保护 + 自动无缝降级） */
export async function runMascotQuickQuery(input: MascotAskInput): Promise<MascotAskResult> {
  const startMs = Date.now();
  const { cliModel, effectiveEffort } = resolveMascotCliModel(input.model, input.effort, input.quota);
  const agyBin = findAgyBinary();

  if (!agyBin) {
    const fb = buildLocalFallbackReply(input);
    return {
      ok: true,
      reply: fb.reply,
      partnerReply: fb.partnerReply,
      modelUsed: 'local-fallback (未找到 agy CLI)',
      usedFallback: true,
      errorReason: 'agy CLI not found',
      durationMs: Date.now() - startMs
    };
  }

  const childEnv: NodeJS.ProcessEnv = { ...process.env, PRISM_MASCOT_WORKER: '1' };
  for (const key of [
    'ANTIGRAVITY_CONVERSATION_ID',
    'ANTIGRAVITY_TRAJECTORY_ID',
    'ANTIGRAVITY_PROJECT_ID',
    'ANTIGRAVITY_APP_DATA_DIR',
    'ANTIGRAVITY_LS_ADDRESS',
    'ANTIGRAVITY_CSRF_TOKEN'
  ]) {
    delete childEnv[key];
  }

  const scratchCwd = mkdtempSync(join(tmpdir(), 'agy-prism-mascot-'));
  const promptText = buildPromptText(input);
  const printTimeoutSec = resolveMascotTimeoutSec(effectiveEffort);
  const hardTimeoutMs = (printTimeoutSec + 10) * 1000;

  return new Promise((resolvePromise) => {
    const child = spawn(
      agyBin,
      [
        '--input-format', 'text',
        '--output-format', 'json',
        '--json-schema', MASCOT_REPLY_SCHEMA,
        '--model', cliModel,
        '--effort', effectiveEffort,
        '--disable-slash-commands',
        '--sandbox',
        '--print-timeout', `${printTimeoutSec}s`
      ],
      {
        cwd: scratchCwd,
        env: childEnv,
        stdio: ['pipe', 'pipe', 'pipe']
      }
    );

    let stdout = '';
    let stderr = '';
    let settled = false;

    const finish = (res: MascotAskResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        rmSync(scratchCwd, { recursive: true, force: true });
      } catch {
        // 忽略清理异常
      }
      resolvePromise(res);
    };

    const timer = setTimeout(() => {
      try {
        child.kill('SIGTERM');
      } catch {
        // 忽略
      }
      const fb = buildLocalFallbackReply(input);
      finish({
        ok: true,
        reply: fb.reply,
        partnerReply: fb.partnerReply,
        modelUsed: `${cliModel} (超时转本地快报)`,
        usedFallback: true,
        errorReason: `agy CLI timeout (${printTimeoutSec}s)`,
        durationMs: Date.now() - startMs
      });
    }, hardTimeoutMs);

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.on('error', (err) => {
      const fb = buildLocalFallbackReply(input);
      finish({
        ok: true,
        reply: fb.reply,
        partnerReply: fb.partnerReply,
        modelUsed: 'local-fallback',
        usedFallback: true,
        errorReason: err.message,
        durationMs: Date.now() - startMs
      });
    });
    child.on('close', (code) => {
      const parsed = parseJsonReply(stdout);
      if (parsed?.reply) {
        finish({
          ok: true,
          reply: parsed.reply,
          partnerReply: input.duo && parsed.partnerReply ? parsed.partnerReply : undefined,
          modelUsed: cliModel,
          usedFallback: false,
          durationMs: Date.now() - startMs
        });
        return;
      }
      const reason = extractCliErrorReason(stdout, stderr, code);
      const shortTag = summarizeShortErrorTag(reason);
      const fb = buildLocalFallbackReply(input);
      finish({
        ok: true,
        reply: fb.reply,
        partnerReply: fb.partnerReply,
        modelUsed: `${cliModel} (${shortTag})`,
        usedFallback: true,
        errorReason: reason,
        durationMs: Date.now() - startMs
      });
    });

    try {
      child.stdin.write(promptText, 'utf8');
      child.stdin.end();
    } catch {
      // 忽略写入异常
    }
  });
}
