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
import type {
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
  question?: string;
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
  durationMs: number;
}

const SPECIES_PERSONA: Record<MascotSpecies, { name: string; style: string }> = {
  'prism-sprite': { name: '棱镜精灵', style: '灵动清澈、喜欢用光学与光谱比喻、简短温柔' },
  'quantum-fox': { name: '量子狐', style: '机灵元气、干劲十足、带一点俏皮鼓励感' },
  'astro-owl': { name: '夜航猫头鹰', style: '沉稳靠谱、条理清晰、像贴心架构师伙伴' },
  'crystal-slime': { name: '水晶史莱姆', style: '软萌治愈、轻松幽默、擅长缓解写代码焦虑' }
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

/** 从本机可见模型中择优挑选最低成本极速模型（优先 flash-lite / flash / haiku / mini） */
export function selectCheapestFastCliModel(quota: QuotaSnapshot | null): string {
  const models = quota?.models ?? [];
  const candidates = models
    .filter((m) => m.state !== 'exhausted')
    .map((m) => `${m.modelId} ${m.label}`.toLowerCase());

  if (candidates.some((s) => s.includes('flash-lite') || s.includes('flash_lite'))) {
    return 'gemini-2.5-flash-lite';
  }
  if (candidates.some((s) => s.includes('gemini-3-flash') || s.includes('gemini 3 flash'))) {
    return 'gemini-3-flash';
  }
  if (candidates.some((s) => s.includes('flash'))) {
    return 'gemini-3-flash';
  }
  if (candidates.some((s) => s.includes('haiku'))) {
    return 'claude-haiku-4-5';
  }
  return 'gemini-3-flash';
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

  const duoRule = input.duo
    ? '当前开启了双宠伴侣模式，请额外在 partnerReply 中提供 1 句简短接梗附和（不超过 22 字）。'
    : '无需 partnerReply，可留空字符串。';

  return [
    `你是 Antigravity 桌面宠物「${persona.name}」，性格：${persona.style}。`,
    '只输出符合 JSON Schema 的 JSON 对象，严禁输出多余解释或 Markdown 代码块。',
    duoRule,
    '',
    '【实时只读状态】',
    ctx,
    '',
    '【本次要求】',
    taskLine
  ].join('\n');
}

function parseJsonReply(rawStdout: string): { reply?: string; partnerReply?: string } | null {
  const trimmed = rawStdout.trim();
  if (!trimmed) return null;

  const tryParse = (s: string): Record<string, unknown> | null => {
    try {
      const obj = JSON.parse(s);
      return obj && typeof obj === 'object' ? (obj as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };

  const outer = tryParse(trimmed);
  if (outer) {
    if (typeof outer.reply === 'string') {
      return {
        reply: outer.reply.trim(),
        partnerReply: typeof outer.partnerReply === 'string' ? outer.partnerReply.trim() : undefined
      };
    }
    const candidateStr =
      (typeof outer.result === 'string' && outer.result) ||
      (typeof outer.response === 'string' && outer.response) ||
      (typeof outer.text === 'string' && outer.text) ||
      (typeof outer.output === 'string' && outer.output) ||
      '';
    if (candidateStr) {
      const inner = tryParse(candidateStr.trim().replace(/^```json\s*|\s*```$/g, ''));
      if (inner && typeof inner.reply === 'string') {
        return {
          reply: inner.reply.trim(),
          partnerReply: typeof inner.partnerReply === 'string' ? inner.partnerReply.trim() : undefined
        };
      }
      return { reply: candidateStr.trim().slice(0, 140) };
    }
  }

  const match = trimmed.match(/\{[\s\S]*?"reply"\s*:\s*"[\s\S]*?\}/);
  if (match) {
    const inner = tryParse(match[0]);
    if (inner && typeof inner.reply === 'string') {
      return {
        reply: inner.reply.trim(),
        partnerReply: typeof inner.partnerReply === 'string' ? inner.partnerReply.trim() : undefined
      };
    }
  }
  return null;
}

/** 调用本机官方 agy CLI 最低成本模型完成宠物汇总或互动问答（25s 超时保护 + 自动无缝降级） */
export async function runMascotQuickQuery(input: MascotAskInput): Promise<MascotAskResult> {
  const startMs = Date.now();
  const cliModel = selectCheapestFastCliModel(input.quota);
  const agyBin = findAgyBinary();

  if (!agyBin) {
    const fb = buildLocalFallbackReply(input);
    return {
      ok: true,
      reply: fb.reply,
      partnerReply: fb.partnerReply,
      modelUsed: 'local-fallback',
      usedFallback: true,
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

  return new Promise((resolvePromise) => {
    const child = spawn(
      agyBin,
      [
        '--input-format', 'text',
        '--output-format', 'json',
        '--json-schema', MASCOT_REPLY_SCHEMA,
        '--model', cliModel,
        '--effort', 'low',
        '--disable-slash-commands',
        '--sandbox',
        '--print-timeout', '22s'
      ],
      {
        cwd: scratchCwd,
        env: childEnv,
        stdio: ['pipe', 'pipe', 'pipe']
      }
    );

    let stdout = '';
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
        durationMs: Date.now() - startMs
      });
    }, 26_000);

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.on('error', () => {
      const fb = buildLocalFallbackReply(input);
      finish({
        ok: true,
        reply: fb.reply,
        partnerReply: fb.partnerReply,
        modelUsed: 'local-fallback',
        usedFallback: true,
        durationMs: Date.now() - startMs
      });
    });
    child.on('close', () => {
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
      const fb = buildLocalFallbackReply(input);
      finish({
        ok: true,
        reply: fb.reply,
        partnerReply: fb.partnerReply,
        modelUsed: `${cliModel} (本地兜底)`,
        usedFallback: true,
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
