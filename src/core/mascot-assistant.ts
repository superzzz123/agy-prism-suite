// 桌面宠物伴侣低成本小模型汇总与互动服务（100% 官方 agy CLI 沙盒调用，零私有 API）
// 默认自动选用最低成本快速模型（如 gemini-3-flash + low 思考等级），支持：
// 1. 当前对话实时进度与上下文健康汇总
// 2. 今日用量、费用、缓存省钱与配额余量播报
// 3. 宠物人设打气与双宠接力互动
// 4. 用户自由一句提问（基于当前会话与今日只读统计上下文简明答复）

import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildIsolatedWorkerAgyArgs,
  resolveAgyCliInvocationAsync,
  type ResolvedAgyInvocation
} from './agy-cli.js';
import { isEnglishLocale, pickLocaleText } from '../i18n/locale-utils.js';
import { resolveCliModelAndEffort } from '../shared/auto-title-models.js';
import { stripLeakedThoughtTags } from '../shared/thought-filter.js';
import type {
  AutoTitleEffort,
  MascotSpecies,
  QuotaSnapshot,
  RichUsageDashboardData,
  SessionMetrics,
  TaskProgressSnapshot
} from '../shared/types.js';

export type MascotAskKind = 'session_summary' | 'today_brief' | 'cheer' | 'custom';

export interface MascotStreamChunk {
  reply: string;
  partnerReply?: string;
  modelUsed: string;
}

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
  /** 插件界面生效语言 */
  locale?: string;
  /** 实时流式输出增量回调（每当 agy stream-json 吐出有效文本增量时触发） */
  onStreamChunk?: (chunk: MascotStreamChunk) => void;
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

const SPECIES_PERSONA: Record<MascotSpecies, { name: string; style: string; enName: string; enStyle: string }> = {
  'prism-sprite': { name: '棱镜光灵', style: '灵动清澈、喜欢用光学与光谱比喻、简短温柔', enName: 'Prism Sprite', enStyle: 'bright, gentle, fond of light & spectrum metaphors, concise' },
  'quantum-fox': { name: '量子星狐', style: '机灵元气、干劲十足、带一点俏皮鼓励感', enName: 'Quantum Fox', enStyle: 'clever, energetic, playful and encouraging' },
  'astro-owl': { name: '星云猫头鹰', style: '沉稳靠谱、条理清晰、像贴心架构师伙伴', enName: 'Astro Owl', enStyle: 'calm, dependable, structured like a thoughtful architect buddy' },
  'crystal-slime': { name: '琉璃水滴灵', style: '软萌治愈、轻松幽默、擅长缓解写代码焦虑', enName: 'Crystal Slime', enStyle: 'cozy, soothing, lighthearted, great at easing coding stress' },
  'nebula-cat': { name: '星云小猫', style: '慵懒优雅、傲娇又贴心、偶尔带一点小猫式轻快语调', enName: 'Nebula Cat', enStyle: 'graceful, slightly sassy yet caring, with a playful feline tone' },
  'cyber-shiba': { name: '赛博柴犬', style: '热情忠诚、活力满满、像随时给你加油打气的阿柴战友', enName: 'Cyber Shiba', enStyle: 'loyal, upbeat, enthusiastic cheerleader teammate' },
  'aurora-dragon': { name: '极光幼龙', style: '飒爽敏锐、爱守护代码堡垒、带一点奇幻极光气质', enName: 'Aurora Dragon', enStyle: 'sharp, spirited, guardian of the codebase with aurora flair' },
  'star-bunny': { name: '星糖月兔', style: '软糯温柔、细腻体贴、总记得提醒节奏与护眼', enName: 'Star Bunny', enStyle: 'warm, attentive, always reminds you to pace yourself and rest your eyes' },
  'quad-star': { name: '四芒星灵', style: '璀璨灵动、思维敏锐、喜欢用星芒与灵感闪现比喻、简短俏皮', enName: 'Quad Star', enStyle: 'sparkling, quick-witted, fond of starlight & inspiration metaphors' }
};

const MAX_ONESHOT_OUTPUT_CHARS = 512 * 1024;

/** 从本机可见模型中择优挑选最低成本极速模型（对齐当前 agy CLI 合法模型族与思考等级） */
export function selectCheapestFastCliModel(
  quota: QuotaSnapshot | null,
  effort: AutoTitleEffort = 'low'
): string {
  const models = quota?.models ?? [];
  const available = models
    .filter((m) => m.state !== 'exhausted')
    .map((m) => `${m.modelId} ${m.label}`.toLowerCase());
  // 排除编排器组合项，防止 gemini-pro-orchestrator-argon 在个人套餐下误命中独立模型 gemini-4-argon
  const standalone = available.filter((s) => !s.includes('orchestrator'));

  if (standalone.some((s) => s.includes('hydrogen'))) {
    return resolveCliModelAndEffort('gemini-4-hydrogen', effort).cliModel;
  }
  if (standalone.some((s) => s.includes('helium'))) {
    return resolveCliModelAndEffort('gemini-helium', effort).cliModel;
  }
  if (standalone.some((s) => s.includes('argon'))) {
    return resolveCliModelAndEffort('gemini-4-argon', effort).cliModel;
  }
  if (standalone.some((s) => s.includes('sonnet'))) {
    return resolveCliModelAndEffort('claude-sonnet-5-5', effort).cliModel;
  }
  if (standalone.some((s) => s.includes('gpt-oss') || s.includes('120b'))) {
    return resolveCliModelAndEffort('gpt-oss-120b', effort).cliModel;
  }
  if (standalone.some((s) => s.includes('carbon'))) {
    return resolveCliModelAndEffort('gemini-4-carbon', effort).cliModel;
  }
  if (standalone.some((s) => s.includes('neon'))) {
    return resolveCliModelAndEffort('gemini-4-neon', effort).cliModel;
  }
  if (standalone.some((s) => s.includes('opus'))) {
    return resolveCliModelAndEffort('claude-opus-5-5', effort).cliModel;
  }
  return resolveCliModelAndEffort('gemini-4-hydrogen', effort).cliModel;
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
      .map((g) => {
        const b = g.primaryBucket;
        if (typeof b?.remainingPercent === 'number' && Number.isFinite(b.remainingPercent)) {
          return `${g.displayName}:${Math.round(b.remainingPercent)}%`;
        }
        if (typeof b?.remainingAmount === 'number' && Number.isFinite(b.remainingAmount)) {
          return `${g.displayName}:剩余${b.remainingAmount}${b.amountUnit ? ` ${b.amountUnit}` : ''}`;
        }
        return `${g.displayName}:暂不可用`;
      })
      .join(' / ');
    lines.push(`当前额度余量：${qStr}`);
  }

  return lines.join('\n');
}

/** 本地无网络/CLI 兜底快报，保证宠物永远秒回不冷场 */
export function buildLocalFallbackReply(input: MascotAskInput): { reply: string; partnerReply?: string } {
  const loc = input.locale;
  const persona = SPECIES_PERSONA[input.species] || SPECIES_PERSONA['prism-sprite'];
  const pName = pickLocaleText(loc, persona.name, persona.enName);
  if (input.kind === 'session_summary') {
    if (!input.session) {
      return {
        reply: pickLocaleText(loc, '全新空白对话已就绪！上下文 0%，思路轻盈，随时可以开干 ✦', 'Fresh blank session ready! 0% context — crisp mind, ready to go ✦'),
        partnerReply: input.duo ? pickLocaleText(loc, '我已经准备好陪跑啦~', "I'm ready to pair up~") : undefined
      };
    }
    const s = input.session;
    const tp = input.taskProgress;
    const stepTxt = tp && tp.totalSteps > 0
      ? pickLocaleText(loc, '，任务已完成 {done}/{total} 步', ', {done}/{total} steps done', undefined, { done: tp.completedSteps, total: tp.totalSteps })
      : '';
    const warn = s.contextUsagePercent >= 78
      ? pickLocaleText(loc, '，上下文偏高建议点一下压缩', ' — context is high, consider compacting soon')
      : pickLocaleText(loc, '，水位很健康', ' — healthy headroom');
    return {
      reply: pickLocaleText(
        loc,
        '当前用 {model} 聊了 {turns} 轮{steps}；上下文 {pct}%（缓存命中 {hit}%）{warn}。',
        'Using {model} for {turns} turn(s){steps}; context {pct}% (cache hit {hit}%){warn}.',
        undefined,
        { model: s.modelName, turns: s.generationCount, steps: stepTxt, pct: s.contextUsagePercent, hit: s.cacheHitRate, warn }
      ),
      partnerReply: input.duo
        ? s.contextUsagePercent >= 78
          ? pickLocaleText(loc, '压缩一下立刻轻装上阵！', 'Compact once to travel light!')
          : pickLocaleText(loc, '节奏超稳，继续冲！', 'Steady pace, keep shipping!')
        : undefined
    };
  }

  if (input.kind === 'today_brief') {
    const t = input.todayUsage;
    if (!t || t.totalRequests === 0) {
      return {
        reply: pickLocaleText(loc, '今天还没有模型调用记录呢，发第一条消息后我来帮你实时统计！', 'No model requests yet today — send your first message and I will track live stats!'),
        partnerReply: input.duo ? pickLocaleText(loc, '今日首胜等你开启~', 'Waiting for your first win today~') : undefined
      };
    }
    let qMin: number | null = null;
    let minCountBucket: { remainingAmount: number; amountUnit?: string } | null = null;
    for (const g of input.quota?.groups ?? []) {
      const b = g.primaryBucket;
      if (!b) continue;
      const p = b.remainingPercent;
      if (typeof p === 'number' && Number.isFinite(p) && (qMin === null || p < qMin)) {
        qMin = p;
      }
      const amt = b.remainingAmount;
      if (typeof amt === 'number' && Number.isFinite(amt)) {
        if (!minCountBucket || amt < minCountBucket.remainingAmount) {
          minCountBucket = { remainingAmount: amt, amountUnit: b.amountUnit };
        }
      }
    }
    const countUnitSuffix = minCountBucket?.amountUnit ? ` ${minCountBucket.amountUnit}` : '';
    const quotaTail =
      minCountBucket && minCountBucket.remainingAmount <= 0 && (qMin === null || qMin > 0)
        ? pickLocaleText(loc, '，存在计数配额池已耗尽（剩余 0{unit}）。', '; a counted quota pool is exhausted (0{unit} left).', undefined, { unit: countUnitSuffix })
        : qMin !== null
          ? pickLocaleText(loc, '，最低额度池剩 {q}%。', '; lowest quota pool at {q}%.', undefined, { q: Math.round(qMin) })
          : minCountBucket
            ? pickLocaleText(loc, '，当前计数配额剩余 {n}{unit}。', '; counted quota has {n}{unit} remaining.', undefined, { n: minCountBucket.remainingAmount, unit: countUnitSuffix })
            : pickLocaleText(loc, '，额度信息暂不可用。', '; quota info unavailable.');
    return {
      reply: pickLocaleText(
        loc,
        '今日已调用 {req} 次，消耗 {tok} Token，缓存命中 {hit}% 帮你省下 ${saved}{quotaTail}',
        '{req} requests today using {tok} tokens; {hit}% cache hit saved ${saved}{quotaTail}',
        undefined,
        { req: t.totalRequests, tok: fmtTok(t.totalTokens), hit: t.overallCacheHitRate, saved: t.estimatedCacheSavedUsd.toFixed(2), quotaTail }
      ),
      partnerReply: input.duo
        ? t.overallCacheHitRate >= 75
          ? pickLocaleText(loc, '这缓存命中率太漂亮了！', 'That cache hit rate is awesome!')
          : pickLocaleText(loc, '记得喝口水休息下眼~', 'Remember to hydrate & rest your eyes~')
        : undefined
    };
  }

  if (input.kind === 'custom' && input.question) {
    const snap = input.session
      ? pickLocaleText(loc, '当前上下文 {pct}%，缓存 {hit}%', 'context {pct}%, cache hit {hit}%', undefined, { pct: input.session.contextUsagePercent, hit: input.session.cacheHitRate })
      : pickLocaleText(loc, '当前为空白新对话', 'blank new session');
    return {
      reply: pickLocaleText(loc, '{name}收到你的消息啦！暂未连通轻量模型，先附上速览：{snap}。', '{name} got your message! Lightweight model offline, quick snapshot: {snap}.', undefined, { name: pName, snap }),
      partnerReply: input.duo ? pickLocaleText(loc, '有需要随时再点我汇总~', 'Tap me anytime for another brief~') : undefined
    };
  }

  const tail = input.session
    ? pickLocaleText(loc, '这轮节奏很稳，上下文才 {pct}%。', 'Steady rhythm — context is only at {pct}%.', undefined, { pct: input.session.contextUsagePercent })
    : pickLocaleText(loc, '新对话清爽开局，一起高效推进吧 ✦', "Fresh session — let's build something great ✦");
  return {
    reply: pickLocaleText(loc, '{name}一直在输入框上方陪着你！{tail}', '{name} is right here above your composer! {tail}', undefined, { name: pName, tail }),
    partnerReply: input.duo ? pickLocaleText(loc, '双倍元气加持中！', 'Double energy boost active!') : undefined
  };
}

function buildPromptText(input: MascotAskInput, isWarmMultiTurn = false): string {
  const persona = SPECIES_PERSONA[input.species] || SPECIES_PERSONA['prism-sprite'];
  const ctx = buildCompactContext(input);
  const enMode = isEnglishLocale(input.locale);

  if (enMode) {
    let taskLine = '';
    if (input.kind === 'session_summary') {
      taskLine = 'Summarize current session progress, context health, and one actionable tip in 2 concise English sentences (under 45 words).';
    } else if (input.kind === 'today_brief') {
      taskLine = "Report today's usage, cache savings, and remaining quota in 2 concise English sentences plus a quick pacing/eye-care tip (under 45 words).";
    } else if (input.kind === 'cheer') {
      taskLine = 'Send 1 playful, warm sentence in English cheering on the developer based on current work state (under 25 words).';
    } else {
      taskLine = `The developer says: "${(input.question || '').trim().slice(0, 220)}". Reply concisely and naturally in English in character using the live stats above (under 55 words).`;
    }

    const squadCount = Math.max(input.roster?.length ?? 0, input.duo ? 2 : 1);
    const partnerNames = (input.roster ?? [])
      .slice(1)
      .map((sp) => SPECIES_PERSONA[sp]?.enName)
      .filter(Boolean);
    const duoRule =
      squadCount >= 2
        ? `There are ${squadCount} pets on stage${partnerNames.length ? ` (buddies: ${partnerNames.join(', ')})` : ''}. Put your reply directly on line 1 (no prefix), then add a second line starting strictly with "Partner: " with a short 1-sentence buddy riff (under 14 words).`
        : 'Output 1 plain English paragraph with no prefix labels.';

    return [
      `You are Antigravity desktop pet "${persona.enName}". Persona: ${persona.enStyle}.`,
      'Reply in plain natural English only. Never output JSON, Markdown code blocks, or extra formatting.',
      isWarmMultiTurn ? 'Ignore older Q&A stats and answer strictly from the latest [LIVE READ-ONLY STATS] below.' : '',
      duoRule,
      '',
      '[LIVE READ-ONLY STATS]',
      ctx,
      '',
      '[TASK]',
      taskLine
    ]
      .filter((line, idx) => line !== '' || idx === 4 || idx === 7)
      .join('\n');
  }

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
      ? `当前同台共有 ${squadCount} 只宠物${partnerNames.length ? `（伙伴：${partnerNames.join('、')}）` : ''}。请第 1 行直接写你的中文回复（不要加“主宠：”前缀），另起一行严格以「伙伴：」开头写 1 句伙伴简短接梗（不超过 22 字）。`
      : '请直接输出 1 段纯中文回复，不要加任何前缀标签。';

  return [
    `你是 Antigravity 桌面宠物「${persona.name}」，性格：${persona.style}。`,
    '直接输出纯中文自然语言，严禁输出 JSON、Markdown 代码块或多余格式符号。',
    isWarmMultiTurn ? '若此前有历史问答，请忽略旧数据，仅依据本轮最新【实时只读状态】作答，不要复述前文。' : '',
    duoRule,
    '',
    '【实时只读状态】',
    ctx,
    '',
    '【本次要求】',
    taskLine
  ]
    .filter((line, idx) => line !== '' || idx === 4 || idx === 7)
    .join('\n');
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
  if (typeof rec.reply === 'string') {
    const cleanReply = stripLeakedThoughtTags(rec.reply, true).trim();
    if (!cleanReply) return null;
    const cleanPartner =
      typeof rec.partnerReply === 'string'
        ? stripLeakedThoughtTags(rec.partnerReply, true).trim() || undefined
        : undefined;
    return unwrapNestedReplyFields(cleanReply, cleanPartner);
  }
  return null;
}

function parseReplyTextBlock(rawText: string): { reply: string; partnerReply?: string } | null {
  const cleaned = stripLeakedThoughtTags(rawText, true)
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

const PARTNER_LINE_SEP_RE = /(?:\r?\n)+\s*(?:\*{0,2})(?:伙伴|Partner|Buddy)(?:\*{0,2})\s*[：:]\s*/i;
const PARTIAL_PARTNER_TAIL_RE = /(?:\r?\n)+\s*(?:\*{1,2}|\*{0,2}(?:伙(?:伴(?:\*{0,2})?)?|Partn?e?r?(?:\*{0,2})?))$/i;
const LEAD_PREFIX_RE = /^\s*(?:\*{0,2})(?:主宠|回复|Pet|Reply)(?:\*{0,2})\s*[：:]\s*/i;
const PARTIAL_FENCE_ONLY_RE = /^\s*`{1,3}(?:json|text|markdown)?\s*$/i;

/**
 * 解析流式累积文本为主宠回复与可选伙伴接梗：
 * - 在流式未完成时自动隐藏半截「\n伙伴」分隔尾巴与未闭合 JSON，杜绝界面闪烁穿帮；
 * - 兼容模型偶发返回 JSON 或代码块格式的自动清洗解包。
 */
export function parseMascotStreamText(
  rawText: string,
  duo: boolean,
  isFinal = false
): { reply: string; partnerReply?: string } {
  const withoutThought = stripLeakedThoughtTags(rawText, isFinal);
  if (!isFinal && PARTIAL_FENCE_ONLY_RE.test(withoutThought)) {
    return { reply: '' };
  }
  const cleaned = withoutThought
    .replace(/^\s*```(?:json|text|markdown)?\s*/i, '')
    .replace(/\s*```\s*$/, '');
  const trimmedStart = cleaned.trimStart();
  if (!trimmedStart) return { reply: '' };

  if (trimmedStart.startsWith('{')) {
    const parsedObj = parseReplyTextBlock(trimmedStart);
    if (parsedObj?.reply) {
      return {
        reply: parsedObj.reply,
        partnerReply: duo ? parsedObj.partnerReply : undefined
      };
    }
    if (!isFinal) return { reply: '' };
  }

  if (duo) {
    const match = PARTNER_LINE_SEP_RE.exec(cleaned);
    if (match && typeof match.index === 'number') {
      const leadRaw = cleaned.slice(0, match.index).replace(LEAD_PREFIX_RE, '').trim();
      const partnerRaw = cleaned.slice(match.index + match[0].length).replace(/\s+$/g, '').trimStart();
      return {
        reply: leadRaw,
        partnerReply: partnerRaw || undefined
      };
    }
    const safeLead = !isFinal ? cleaned.replace(PARTIAL_PARTNER_TAIL_RE, '') : cleaned;
    return { reply: safeLead.replace(LEAD_PREFIX_RE, '').trim() };
  }

  return { reply: cleaned.replace(LEAD_PREFIX_RE, '').trim() };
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

function summarizeShortErrorTag(reason: string, locale?: string): string {
  const lower = reason.toLowerCase();
  if (lower.includes('invalid model') || lower.includes('unsupported model')) {
    return pickLocaleText(locale, '模型参数不兼容', 'incompatible model');
  }
  if (
    lower.includes('model_not_found') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('capacity') ||
    /\b503\b/.test(lower)
  ) {
    return pickLocaleText(locale, '模型暂不可用或过载', 'model unavailable / overloaded');
  }
  if (
    lower.includes('x509') ||
    lower.includes('certificate') ||
    lower.includes('self-signed') ||
    lower.includes('unable_to_verify_leaf_signature') ||
    /\b(?:tls|ssl|cert_[a-z_]+)\b/.test(lower)
  ) {
    return pickLocaleText(locale, '网络证书校验失败', 'TLS certificate error');
  }
  if (lower.includes('auth') || lower.includes('login') || lower.includes('unauthorized')) return pickLocaleText(locale, '未登录或凭据失效', 'not signed in');
  if (lower.includes('quota') || lower.includes('exhausted') || lower.includes('rate')) return pickLocaleText(locale, '额度不足或限流', 'quota / rate limit');
  if (lower.includes('timeout')) return pickLocaleText(locale, '响应超时', 'timeout');
  return pickLocaleText(locale, '本地兜底', 'local fallback');
}

const WARM_SESSION_IDLE_TTL_MS = 10 * 60_000;
const WARM_SESSION_MAX_TURNS = 12;
const WARM_SESSION_INIT_TIMEOUT_MS = 22_000;

const MASCOT_ISOLATED_ENV_KEYS = new Set([
  'antigravity_conversation_id',
  'antigravity_trajectory_id',
  'antigravity_project_id',
  'antigravity_app_data_dir',
  'antigravity_ls_address',
  'antigravity_csrf_token',
  'prism_notify_error'
]);
const MAX_WARM_LINE_BUF_CHARS = 512 * 1024;

function buildMascotChildEnv(): NodeJS.ProcessEnv {
  const childEnv: NodeJS.ProcessEnv = { ...process.env };
  for (const key of Object.keys(childEnv)) {
    if (MASCOT_ISOLATED_ENV_KEYS.has(key.toLowerCase())) delete childEnv[key];
  }
  childEnv.PRISM_MASCOT_WORKER = '1';
  return childEnv;
}

interface WarmTurnContext {
  input: MascotAskInput;
  cliModel: string;
  startMs: number;
  streamText: string;
  lastEmittedReply: string;
  lastEmittedPartner: string;
  timer: ReturnType<typeof setTimeout>;
  resolve: (res: MascotAskResult) => void;
}

/**
 * 零 Token 预热常驻流式 agy Worker（官方 --input-format stream-json --output-format stream-json）：
 * - 启动后不发送任何用户消息，仅完成 CLI 初始化与工具装载（0 Token 消耗），消除每次提问 ~5s 冷启动；
 * - 后续多轮复用同一会话进程，天然命中 ~30K Prompt Cache，首字响应显著提速，且收到每块 text_delta 零延迟直推。
 */
class MascotWarmSession {
  readonly sessionKey: string;
  readonly cliModel: string;
  readonly effectiveEffort: AutoTitleEffort;
  private readonly child: ChildProcessWithoutNullStreams;
  private readonly scratchCwd: string;
  private ready = false;
  private closed = false;
  private turnsCompleted = 0;
  private lineBuf = '';
  private stderrTail = '';
  private activeTurn: WarmTurnContext | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private initTimer: ReturnType<typeof setTimeout> | null = null;
  private killTimer: ReturnType<typeof setTimeout> | null = null;
  private initWaiters: Array<{ resolve: () => void; reject: (err: Error) => void }> = [];

  constructor(agyInv: ResolvedAgyInvocation, cliModel: string, effectiveEffort: AutoTitleEffort) {
    this.cliModel = cliModel;
    this.effectiveEffort = effectiveEffort;
    this.sessionKey = `${cliModel}::${effectiveEffort}`;
    this.scratchCwd = mkdtempSync(join(tmpdir(), 'agy-prism-mascot-warm-'));

    try {
      this.child = spawn(
        agyInv.command,
        buildIsolatedWorkerAgyArgs(agyInv, [
          '--input-format', 'stream-json',
          '--output-format', 'stream-json',
          '--model', cliModel,
          '--effort', effectiveEffort,
          '--disable-slash-commands',
          '--sandbox'
        ]),
        {
          cwd: this.scratchCwd,
          env: buildMascotChildEnv(),
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true
        }
      );
    } catch (err) {
      this.cleanupCwd();
      throw err;
    }

    this.initTimer = setTimeout(() => {
      if (!this.ready && !this.closed) {
        this.dispose('warm session init timeout');
      }
    }, WARM_SESSION_INIT_TIMEOUT_MS);
    this.initTimer.unref?.();

    this.child.stdout.setEncoding('utf8');
    this.child.stdout.on('data', (chunk: string) => {
      if (this.closed) return;
      this.lineBuf += chunk;
      let nl = this.lineBuf.indexOf('\n');
      while (nl !== -1) {
        const line = this.lineBuf.slice(0, nl);
        this.lineBuf = this.lineBuf.slice(nl + 1);
        this.handleLine(line);
        nl = this.lineBuf.indexOf('\n');
      }
      if (this.lineBuf.length > MAX_WARM_LINE_BUF_CHARS) {
        this.lineBuf = this.lineBuf.slice(-MAX_WARM_LINE_BUF_CHARS);
      }
    });

    this.child.stderr.setEncoding('utf8');
    this.child.stderr.on('data', (chunk: string) => {
      this.stderrTail = `${this.stderrTail}${chunk}`.slice(-600);
    });

    this.child.stdin.on('error', (err: NodeJS.ErrnoException) => {
      // EPIPE 说明常驻 Worker 已提前退出，交由 close 事件收口，防止未捕获流错误击穿 Sidecar。
      if (err.code === 'EPIPE') return;
      this.dispose(err.message);
    });

    this.child.on('error', (err) => {
      this.clearKillTimer();
      this.dispose(err.message);
      this.cleanupCwd();
    });

    this.child.on('close', (code) => {
      this.clearKillTimer();
      this.dispose(typeof code === 'number' && code !== 0 ? `agy warm worker exit ${code}` : 'agy warm worker closed');
      // Windows 必须在进程退出释放 cwd 句柄后再删除临时目录，且不受 this.closed 短路拦截
      this.cleanupCwd();
    });

    this.touchIdleTimer();
  }

  private clearKillTimer(): void {
    if (this.killTimer) {
      clearTimeout(this.killTimer);
      this.killTimer = null;
    }
  }

  private cleanupCwd(): void {
    try {
      rmSync(this.scratchCwd, { recursive: true, force: true });
    } catch {
      // 忽略临时目录清理异常
    }
  }

  public isUsableFor(sessionKey: string): boolean {
    return (
      !this.closed &&
      this.sessionKey === sessionKey &&
      !this.activeTurn &&
      this.turnsCompleted < WARM_SESSION_MAX_TURNS
    );
  }

  public isAliveFor(sessionKey: string): boolean {
    return !this.closed && this.sessionKey === sessionKey && this.turnsCompleted < WARM_SESSION_MAX_TURNS;
  }

  public isBusy(): boolean {
    return Boolean(this.activeTurn);
  }

  public touchIdleTimer(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    if (this.closed) return;
    this.idleTimer = setTimeout(() => {
      if (!this.activeTurn) {
        this.dispose('idle ttl reached');
      }
    }, WARM_SESSION_IDLE_TTL_MS);
    this.idleTimer.unref?.();
  }

  private waitUntilReady(): Promise<void> {
    if (this.ready) return Promise.resolve();
    if (this.closed) return Promise.reject(new Error('warm session closed'));
    return new Promise((resolve, reject) => {
      this.initWaiters.push({ resolve, reject });
    });
  }

  private handleLine(rawLine: string): void {
    const line = rawLine.trim();
    if (!line || !line.startsWith('{')) return;
    try {
      const ev = JSON.parse(line) as Record<string, unknown>;
      if (ev.event === 'init') {
        this.ready = true;
        if (this.initTimer) {
          clearTimeout(this.initTimer);
          this.initTimer = null;
        }
        const waiters = this.initWaiters.splice(0, this.initWaiters.length);
        for (const w of waiters) w.resolve();
        this.touchIdleTimer();
        return;
      }

      const turn = this.activeTurn;
      if (!turn) return;

      if (ev.event === 'step_update' && ev.step_update && typeof ev.step_update === 'object') {
        const su = ev.step_update as Record<string, unknown>;
        if (su.step_type === 'agent_response' && typeof su.text_delta === 'string' && su.text_delta.length > 0) {
          turn.streamText += su.text_delta;
          if (turn.input.onStreamChunk) {
            const snap = parseMascotStreamText(turn.streamText, turn.input.duo, false);
            const nextReply = snap.reply;
            const nextPartner = snap.partnerReply || '';
            if (nextReply && (nextReply !== turn.lastEmittedReply || nextPartner !== turn.lastEmittedPartner)) {
              turn.lastEmittedReply = nextReply;
              turn.lastEmittedPartner = nextPartner;
              turn.input.onStreamChunk({
                reply: nextReply,
                partnerReply: nextPartner || undefined,
                modelUsed: turn.cliModel
              });
            }
          }
        }
        return;
      }

      if (ev.event === 'result' && ev.result && typeof ev.result === 'object') {
        const resObj = ev.result as Record<string, unknown>;
        this.activeTurn = null;
        clearTimeout(turn.timer);
        this.turnsCompleted += 1;
        this.touchIdleTimer();

        if (resObj.status === 'ERROR') {
          const errMsg =
            typeof resObj.error === 'string' && resObj.error.trim()
              ? resObj.error.trim()
              : this.stderrTail.trim() || 'agy stream error';
          const fb = buildLocalFallbackReply(turn.input);
          // 发生错误后销毁受损会话，避免后续轮次继承异常状态
          this.dispose(errMsg);
          turn.resolve({
            ok: true,
            reply: fb.reply,
            partnerReply: fb.partnerReply,
            modelUsed: `${turn.cliModel} (${summarizeShortErrorTag(errMsg, turn.input.locale)})`,
            usedFallback: true,
            errorReason: errMsg,
            durationMs: Date.now() - turn.startMs
          });
          return;
        }

        const finalRaw =
          typeof resObj.response === 'string' && resObj.response.trim() ? resObj.response : turn.streamText;
        const parsed = finalRaw.trim() ? parseMascotStreamText(finalRaw, turn.input.duo, true) : { reply: '' };
        if (parsed.reply) {
          turn.resolve({
            ok: true,
            reply: parsed.reply,
            partnerReply: turn.input.duo && parsed.partnerReply ? parsed.partnerReply : undefined,
            modelUsed: turn.cliModel,
            usedFallback: false,
            durationMs: Date.now() - turn.startMs
          });
          if (this.turnsCompleted >= WARM_SESSION_MAX_TURNS) {
            this.dispose('max warm turns reached');
          }
          return;
        }

        const fb = buildLocalFallbackReply(turn.input);
        turn.resolve({
          ok: true,
          reply: fb.reply,
          partnerReply: fb.partnerReply,
          modelUsed: `${turn.cliModel} (${pickLocaleText(turn.input.locale, '本地兜底', 'local fallback')})`,
          usedFallback: true,
          errorReason: 'empty stream reply',
          durationMs: Date.now() - turn.startMs
        });
      }
    } catch {
      // 忽略非 JSON 日志行
    }
  }

  public async runTurn(input: MascotAskInput, timeoutSec: number): Promise<MascotAskResult> {
    const startMs = Date.now();
    await this.waitUntilReady();
    if (this.closed || this.activeTurn) {
      throw new Error('warm session unavailable');
    }

    const promptText = buildPromptText(input, this.turnsCompleted > 0);
    const hardTimeoutMs = (timeoutSec + 8) * 1000;
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }

    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this.activeTurn?.timer !== timer) return;
        const timedOutTurn = this.activeTurn;
        this.activeTurn = null;
        this.dispose(`warm turn timeout (${timeoutSec}s)`);
        const partial = timedOutTurn.streamText.trim()
          ? parseMascotStreamText(timedOutTurn.streamText, input.duo, true)
          : { reply: '' };
        if (partial.reply) {
          resolve({
            ok: true,
            reply: partial.reply,
            partnerReply: input.duo && partial.partnerReply ? partial.partnerReply : undefined,
            modelUsed: `${this.cliModel} (${pickLocaleText(input.locale, '已截断', 'truncated')})`,
            usedFallback: false,
            durationMs: Date.now() - startMs
          });
          return;
        }
        const fb = buildLocalFallbackReply(input);
        resolve({
          ok: true,
          reply: fb.reply,
          partnerReply: fb.partnerReply,
          modelUsed: `${this.cliModel} (${pickLocaleText(input.locale, '超时转本地快报', 'timeout fallback')})`,
          usedFallback: true,
          errorReason: `agy CLI timeout (${timeoutSec}s)`,
          durationMs: Date.now() - startMs
        });
      }, hardTimeoutMs);

      this.activeTurn = {
        input,
        cliModel: this.cliModel,
        startMs,
        streamText: '',
        lastEmittedReply: '',
        lastEmittedPartner: '',
        timer,
        resolve
      };

      try {
        const line = `${JSON.stringify({ event: 'user', message: { content: promptText } })}\n`;
        this.child.stdin.write(line, 'utf8');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.dispose(msg);
      }
    });
  }

  public dispose(reason = 'disposed'): void {
    if (this.closed) return;
    this.closed = true;
    if (activeWarmSession === this) {
      activeWarmSession = null;
    }
    if (this.initTimer) {
      clearTimeout(this.initTimer);
      this.initTimer = null;
    }
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    const waiters = this.initWaiters.splice(0, this.initWaiters.length);
    for (const w of waiters) w.reject(new Error(reason));

    if (this.activeTurn) {
      const turn = this.activeTurn;
      this.activeTurn = null;
      clearTimeout(turn.timer);
      const partial = turn.streamText.trim()
        ? parseMascotStreamText(turn.streamText, turn.input.duo, true)
        : { reply: '' };
      if (partial.reply) {
        turn.resolve({
          ok: true,
          reply: partial.reply,
          partnerReply: turn.input.duo && partial.partnerReply ? partial.partnerReply : undefined,
          modelUsed: turn.cliModel,
          usedFallback: false,
          durationMs: Date.now() - turn.startMs
        });
      } else {
        const fb = buildLocalFallbackReply(turn.input);
        turn.resolve({
          ok: true,
          reply: fb.reply,
          partnerReply: fb.partnerReply,
          modelUsed: `${turn.cliModel} (${summarizeShortErrorTag(reason, turn.input.locale)})`,
          usedFallback: true,
          errorReason: reason,
          durationMs: Date.now() - turn.startMs
        });
      }
    }

    try {
      this.child.stdin.end();
    } catch {
      // 忽略
    }
    try {
      this.child.kill('SIGTERM');
    } catch {
      // 忽略
    }
    if (!this.killTimer && this.child.exitCode === null) {
      this.killTimer = setTimeout(() => {
        this.killTimer = null;
        try {
          this.child.kill('SIGKILL');
        } catch {
          // 忽略已退出进程
        }
      }, 1500);
      this.killTimer.unref?.();
    }
    if (process.platform !== 'win32') {
      this.cleanupCwd();
    }
  }
}

let activeWarmSession: MascotWarmSession | null = null;
let warmExitHookRegistered = false;
let warmProbeSeq = 0;

function ensureWarmExitHook(): void {
  if (warmExitHookRegistered) return;
  warmExitHookRegistered = true;
  process.once('exit', () => {
    activeWarmSession?.dispose('process exit');
  });
}

/**
 * 零 Token 后台预热宠物常驻流式 agy Worker：
 * 仅完成 CLI 初始化与工具加载，不发送任何用户消息（0 Token 费用），让用户点发问时跳过 ~5 秒冷启动；
 * 探测过程全异步执行，避免冷启动或未安装 CLI 时阻塞 Sidecar 主事件循环。
 */
export function warmupMascotSession(options?: {
  model?: string;
  effort?: AutoTitleEffort;
  quota?: QuotaSnapshot | null;
}): boolean {
  const { cliModel, effectiveEffort } = resolveMascotCliModel(
    options?.model,
    options?.effort,
    options?.quota ?? null
  );
  const key = `${cliModel}::${effectiveEffort}`;
  if (activeWarmSession?.isAliveFor(key)) {
    activeWarmSession.touchIdleTimer();
    return true;
  }
  const seq = ++warmProbeSeq;
  void resolveAgyCliInvocationAsync()
    .then((agyInv) => {
      if (!agyInv || seq !== warmProbeSeq) return;
      if (activeWarmSession?.isAliveFor(key)) {
        activeWarmSession.touchIdleTimer();
        return;
      }
      if (activeWarmSession && !activeWarmSession.isBusy()) {
        activeWarmSession.dispose('model or effort changed');
      }
      if (!activeWarmSession) {
        ensureWarmExitHook();
        try {
          activeWarmSession = new MascotWarmSession(agyInv, cliModel, effectiveEffort);
        } catch {
          // 忽略后台预热进程启动异常，问答时再走兜底路径
        }
      }
    })
    .catch(() => {
      // 忽略后台异步探测异常
    });
  return true;
}

/** 优雅关闭并清理宠物常驻流式 Worker 与其临时工作目录 */
export function disposeMascotWarmSession(): void {
  warmProbeSeq++;
  activeWarmSession?.dispose('explicit dispose');
}

/** 独立一次性 stream-json 兜底执行（当常驻进程忙碌或异常断开时自动降级调用） */
function runOneShotStreamQuery(
  agyInv: ResolvedAgyInvocation,
  cliModel: string,
  effectiveEffort: AutoTitleEffort,
  input: MascotAskInput,
  startMs: number
): Promise<MascotAskResult> {
  const scratchCwd = mkdtempSync(join(tmpdir(), 'agy-prism-mascot-'));
  const promptText = buildPromptText(input, false);
  const printTimeoutSec = resolveMascotTimeoutSec(effectiveEffort);
  const hardTimeoutMs = (printTimeoutSec + 10) * 1000;

  return new Promise((resolvePromise) => {
    let stdout = '';
    let stderr = '';
    let lineBuf = '';
    let streamText = '';
    let lastEmittedReply = '';
    let lastEmittedPartner = '';
    let finalResultObj: Record<string, unknown> | null = null;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let killTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanupCwd = () => {
      try {
        rmSync(scratchCwd, { recursive: true, force: true });
      } catch {
        // 忽略清理异常
      }
    };

    const finish = (res: MascotAskResult, shouldCleanNow = true) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      if (shouldCleanNow) cleanupCwd();
      resolvePromise(res);
    };

    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn(
        agyInv.command,
        buildIsolatedWorkerAgyArgs(agyInv, [
          '--input-format', 'text',
          '--output-format', 'stream-json',
          '--model', cliModel,
          '--effort', effectiveEffort,
          '--disable-slash-commands',
          '--sandbox',
          '--print-timeout', `${printTimeoutSec}s`
        ]),
        {
          cwd: scratchCwd,
          env: buildMascotChildEnv(),
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true
        }
      );
    } catch (err) {
      const fb = buildLocalFallbackReply(input);
      finish({
        ok: true,
        reply: fb.reply,
        partnerReply: fb.partnerReply,
        modelUsed: 'local-fallback',
        usedFallback: true,
        errorReason: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - startMs
      });
      return;
    }

    const handleNdjsonLine = (rawLine: string) => {
      const line = rawLine.trim();
      if (!line || !line.startsWith('{')) return;
      try {
        const ev = JSON.parse(line) as Record<string, unknown>;
        if (ev.event === 'step_update' && ev.step_update && typeof ev.step_update === 'object') {
          const su = ev.step_update as Record<string, unknown>;
          if (su.step_type === 'agent_response' && typeof su.text_delta === 'string' && su.text_delta.length > 0) {
            if (settled) return;
            if (streamText.length < MAX_ONESHOT_OUTPUT_CHARS) {
              streamText += su.text_delta.slice(0, MAX_ONESHOT_OUTPUT_CHARS - streamText.length);
            }
            if (input.onStreamChunk) {
              const snap = parseMascotStreamText(streamText, input.duo, false);
              const nextReply = snap.reply;
              const nextPartner = snap.partnerReply || '';
              if (
                nextReply &&
                (nextReply !== lastEmittedReply || nextPartner !== lastEmittedPartner)
              ) {
                lastEmittedReply = nextReply;
                lastEmittedPartner = nextPartner;
                input.onStreamChunk({
                  reply: nextReply,
                  partnerReply: nextPartner || undefined,
                  modelUsed: cliModel
                });
              }
            }
          }
        } else if (ev.event === 'result' && ev.result && typeof ev.result === 'object') {
          finalResultObj = ev.result as Record<string, unknown>;
        }
      } catch {
        // 忽略非 JSON 日志行
      }
    };

    timer = setTimeout(() => {
      try {
        child.stdout.destroy();
      } catch {
        // 忽略
      }
      try {
        child.kill('SIGTERM');
      } catch {
        // 忽略
      }
      if (!killTimer) {
        killTimer = setTimeout(() => {
          killTimer = null;
          try { child.kill('SIGKILL'); } catch { /* 忽略已退出进程 */ }
        }, 1500);
        killTimer.unref?.();
      }
      const fb = buildLocalFallbackReply(input);
      finish({
        ok: true,
        reply: fb.reply,
        partnerReply: fb.partnerReply,
        modelUsed: `${cliModel} (${pickLocaleText(input.locale, '超时转本地快报', 'timeout fallback')})`,
        usedFallback: true,
        errorReason: `agy CLI timeout (${printTimeoutSec}s)`,
        durationMs: Date.now() - startMs
      }, process.platform !== 'win32');
    }, hardTimeoutMs);

    child.stdin.on('error', (err: NodeJS.ErrnoException) => {
      // EPIPE 说明子进程已提前退出，交由 close 事件统一收口，防止未捕获异常打挂进程。
      if (err.code === 'EPIPE') return;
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

    child.stdout.setEncoding('utf8');
    child.stdout.on('error', () => { /* 超时销毁 stdout 读端时忽略流错误 */ });
    child.stdout.on('data', (chunk: string) => {
      if (settled) return;
      if (stdout.length < MAX_ONESHOT_OUTPUT_CHARS) {
        stdout += chunk.slice(0, MAX_ONESHOT_OUTPUT_CHARS - stdout.length);
      }
      lineBuf += chunk;
      let nl = lineBuf.indexOf('\n');
      while (nl !== -1) {
        const line = lineBuf.slice(0, nl);
        lineBuf = lineBuf.slice(nl + 1);
        handleNdjsonLine(line);
        nl = lineBuf.indexOf('\n');
      }
      if (lineBuf.length > MAX_ONESHOT_OUTPUT_CHARS) {
        lineBuf = lineBuf.slice(-MAX_ONESHOT_OUTPUT_CHARS);
      }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      if (stderr.length < 32 * 1024) {
        stderr += chunk.slice(0, 32 * 1024 - stderr.length);
      }
    });
    child.on('error', (err) => {
      if (killTimer) {
        clearTimeout(killTimer);
        killTimer = null;
      }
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
      if (killTimer) {
        clearTimeout(killTimer);
        killTimer = null;
      }
      cleanupCwd();
      if (settled) return;
      if (lineBuf.trim()) handleNdjsonLine(lineBuf);

      if (finalResultObj && finalResultObj.status === 'ERROR') {
        const errMsg = typeof finalResultObj.error === 'string' && finalResultObj.error.trim()
          ? finalResultObj.error.trim()
          : extractCliErrorReason(stdout, stderr, code);
        const fb = buildLocalFallbackReply(input);
        finish({
          ok: true,
          reply: fb.reply,
          partnerReply: fb.partnerReply,
          modelUsed: `${cliModel} (${summarizeShortErrorTag(errMsg, input.locale)})`,
          usedFallback: true,
          errorReason: errMsg,
          durationMs: Date.now() - startMs
        });
        return;
      }

      const finalRawText =
        finalResultObj && typeof finalResultObj.response === 'string' && finalResultObj.response.trim()
          ? finalResultObj.response
          : streamText;

      if (finalRawText.trim()) {
        const parsedStream = parseMascotStreamText(finalRawText, input.duo, true);
        if (parsedStream.reply) {
          finish({
            ok: true,
            reply: parsedStream.reply,
            partnerReply: input.duo && parsedStream.partnerReply ? parsedStream.partnerReply : undefined,
            modelUsed: cliModel,
            usedFallback: false,
            durationMs: Date.now() - startMs
          });
          return;
        }
      }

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
      const shortTag = summarizeShortErrorTag(reason, input.locale);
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

/** 调用本机官方 agy CLI 所选模型完成宠物汇总或互动问答（优先复用零 Token 预热常驻流式 Worker，实时吐字） */
export async function runMascotQuickQuery(input: MascotAskInput): Promise<MascotAskResult> {
  const startMs = Date.now();
  // 主动提问递增预热序号，防止先前较慢的后台预热回调晚到后反杀新建会话
  warmProbeSeq++;
  const { cliModel, effectiveEffort } = resolveMascotCliModel(input.model, input.effort, input.quota);
  const agyInv = await resolveAgyCliInvocationAsync();

  if (!agyInv) {
    const fb = buildLocalFallbackReply(input);
    return {
      ok: true,
      reply: fb.reply,
      partnerReply: fb.partnerReply,
      modelUsed: `local-fallback (${pickLocaleText(input.locale, '未找到 agy CLI', 'agy CLI not found')})`,
      usedFallback: true,
      errorReason: 'agy CLI not found',
      durationMs: Date.now() - startMs
    };
  }

  const key = `${cliModel}::${effectiveEffort}`;
  const timeoutSec = resolveMascotTimeoutSec(effectiveEffort);

  // 若尚无常驻会话或旧常驻会话空闲且模型已切换，就地建立可复用常驻流式进程
  if (!activeWarmSession || (!activeWarmSession.isAliveFor(key) && !activeWarmSession.isBusy())) {
    if (activeWarmSession && !activeWarmSession.isBusy()) {
      activeWarmSession.dispose('recreate for target model');
    }
    if (!activeWarmSession) {
      ensureWarmExitHook();
      try {
        activeWarmSession = new MascotWarmSession(agyInv, cliModel, effectiveEffort);
      } catch {
        // 常驻进程构造失败时无缝回落单次流式或本地兜底，绝不让异常穿透
        activeWarmSession = null;
      }
    }
  }

  if (activeWarmSession?.isUsableFor(key)) {
    try {
      return await activeWarmSession.runTurn(input, timeoutSec);
    } catch {
      // 常驻进程 init 失败或瞬时断开时自动无缝回落单次流式调用
    }
  }

  return runOneShotStreamQuery(agyInv, cliModel, effectiveEffort, input, startMs);
}
