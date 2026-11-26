import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { callConversationServiceRpc } from './ls-client.js';
import { appendHookAudit } from '../shared/audit.js';
import { loadSettings } from '../shared/settings.js';

export interface ThreadTitleState {
  conversationId: string;
  locked: boolean;
  lastSeenTitle: string;
  pendingTitle?: string;
  lastFingerprint: string;
  lastUserTurns: number;
  updatedAtMs: number;
}

interface ConvResp {
  conversation?: {
    id?: string;
    metadata?: { projectId?: string; parentConversationId?: string };
    annotations?: { title?: string; archived?: boolean };
    state?: { summary?: string };
  };
}

interface ListConvResp {
  conversations?: Array<{
    id?: string;
    annotations?: { title?: string };
    state?: { summary?: string };
  }>;
}

const ALLOWED_EMOJIS = ['🎬', '🧩', '🔎', '📝', '📅', '🎨', '⚙️', '💬'];
const GREETING_REGEX = /^(hi|hello|hey|你好|您好|在吗|测试|test|ok|好的|收到|谢谢|thanks|👍|嗯)$/i;
const SENSITIVE_TITLE_REGEX = /(https?:\/\/|\/Users\/|\/home\/|C:\\|sk-[a-zA-Z0-9]|ghp_|AKIA|@[^\s]+\.)/i;

const TITLE_JSON_SCHEMA = JSON.stringify({
  type: 'object',
  properties: {
    title: { type: 'string' },
    action: { type: 'string', enum: ['set', 'keep'] }
  },
  required: ['title', 'action']
});

function threadStatePath(dataDir: string, cid: string): string {
  return join(dataDir, 'title-threads', `${cid}.json`);
}

export function loadThreadState(dataDir: string, cid: string): ThreadTitleState | null {
  const p = threadStatePath(dataDir, cid);
  try {
    if (!existsSync(p)) return null;
    return JSON.parse(readFileSync(p, 'utf8')) as ThreadTitleState;
  } catch {
    return null;
  }
}

export function saveThreadState(dataDir: string, state: ThreadTitleState): void {
  const dir = join(dataDir, 'title-threads');
  mkdirSync(dir, { recursive: true });
  const p = threadStatePath(dataDir, state.conversationId);
  const tmp = `${p}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  renameSync(tmp, p);
}

function stripTags(text: string): string {
  return text
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, '')
    .replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/g, '')
    .replace(/<\/?USER_REQUEST>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTurns(transcriptPath: string): Array<{ role: 'user' | 'assistant'; text: string }> {
  if (!existsSync(transcriptPath)) return [];
  const turns: Array<{ role: 'user' | 'assistant'; text: string }> = [];
  try {
    const lines = readFileSync(transcriptPath, 'utf8').split('\n');
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const rec = JSON.parse(line) as Record<string, unknown>;
        const type = String(rec.type ?? '');
        if (type.includes('USER_INPUT')) {
          const t = stripTags(String(rec.content ?? rec.text ?? ''));
          if (t) turns.push({ role: 'user', text: t });
        } else if (type.includes('PLANNER_RESPONSE') && !rec.tool_calls) {
          const t = stripTags(String(rec.content ?? rec.text ?? ''));
          if (t) turns.push({ role: 'assistant', text: t });
        }
      } catch {
        // 忽略损坏行
      }
    }
  } catch {
    return [];
  }
  return turns;
}

export function validateTitleCandidate(raw: string): string | null {
  const title = raw.trim().replace(/\s+/g, ' ');
  if (title.length < 4 || title.length > 48) return null;
  if (SENSITIVE_TITLE_REGEX.test(title)) return null;
  const startsWithAllowed = ALLOWED_EMOJIS.some((e) => title.startsWith(`${e} `));
  if (!startsWithAllowed) return null;
  const pipeMatches = title.match(/｜/g) ?? [];
  if (pipeMatches.length !== 1) return null;
  const [, right] = title.split('｜');
  if (!right || right.trim().length < 2) return null;
  return title;
}

function findAgyBinary(): string | null {
  for (const cand of ['/opt/homebrew/bin/agy', '/usr/local/bin/agy', 'agy']) {
    try {
      execFileSync(cand, ['--version'], { timeout: 2500, stdio: 'ignore' });
      return cand;
    } catch {
      // 继续探测下一个候选
    }
  }
  return null;
}

function invokeAgyNamingModel(promptText: string): { title: string; action: 'set' | 'keep' } | null {
  const agyBin = findAgyBinary();
  if (!agyBin) return null;

  // 彻底剥离 6 个桌面端宿主环境变量并设 Worker 标志，杜绝递归与会话串扰
  const childEnv: NodeJS.ProcessEnv = { ...process.env, PRISM_TITLE_WORKER: '1' };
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

  const scratchCwd = mkdtempSync(join(tmpdir(), 'agy-prism-title-'));
  try {
    // 通过 stdin 管道传 Prompt，绝不经命令行参数暴露用户对话内容
    const stdout = execFileSync(
      agyBin,
      [
        '-p',
        '--input-format', 'text',
        '--output-format', 'json',
        '--json-schema', TITLE_JSON_SCHEMA,
        '--model', 'flash',
        '--effort', 'low',
        '--disable-slash-commands',
        '--sandbox',
        '--print-timeout', '35s'
      ],
      {
        cwd: scratchCwd,
        input: promptText,
        encoding: 'utf8',
        timeout: 42_000,
        env: childEnv,
        stdio: ['pipe', 'pipe', 'ignore']
      }
    );

    const envelope = JSON.parse(stdout) as { response?: string; result?: string };
    const body = String(envelope.response ?? envelope.result ?? stdout).trim();
    const jsonMatch = body.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]) as { title?: string; action?: string };
    if (typeof parsed.title !== 'string') return null;
    return {
      title: parsed.title,
      action: parsed.action === 'keep' ? 'keep' : 'set'
    };
  } catch {
    return null;
  } finally {
    rmSync(scratchCwd, { recursive: true, force: true });
  }
}

export async function runAutoTitleWorker(options: {
  dataDir: string;
  conversationId: string;
  transcriptPath?: string;
  previewOnly?: boolean;
  delayMs?: number;
}): Promise<{ ok: boolean; status: string; title?: string; error?: string }> {
  const { dataDir, conversationId, previewOnly = false, delayMs = 0 } = options;
  const settings = loadSettings(dataDir);
  if (!previewOnly && !settings.modules.autoTitle) {
    return { ok: true, status: 'disabled' };
  }

  if (delayMs > 0) {
    await new Promise((r) => setTimeout(r, delayMs));
  }

  const convRes = await callConversationServiceRpc<ConvResp>('GetConversation', { conversationId });
  if (!convRes.ok || !convRes.data?.conversation) {
    return { ok: false, status: 'rpc_unavailable', error: convRes.error };
  }
  const conv = convRes.data.conversation;
  if (conv.metadata?.parentConversationId || conv.annotations?.archived) {
    return { ok: true, status: 'skipped_meta' };
  }

  const currentTitle = (conv.annotations?.title || conv.state?.summary || '').trim();
  const prevState = loadThreadState(dataDir, conversationId);

  if (!previewOnly && prevState) {
    if (prevState.locked) {
      return { ok: true, status: 'locked', title: currentTitle };
    }
    if (
      prevState.lastSeenTitle &&
      currentTitle &&
      currentTitle !== prevState.lastSeenTitle &&
      currentTitle !== prevState.pendingTitle
    ) {
      saveThreadState(dataDir, { ...prevState, locked: true, lastSeenTitle: currentTitle, updatedAtMs: Date.now() });
      appendHookAudit(dataDir, {
        tsMs: Date.now(),
        hook: 'auto-title',
        conversationId,
        status: 'locked',
        summary: `检测到手动标题「${currentTitle}」，已自动锁定保护`
      });
      return { ok: true, status: 'auto_locked', title: currentTitle };
    }
  }

  const resolvedTranscript =
    options.transcriptPath ||
    join(homedir(), '.gemini', 'antigravity', 'brain', conversationId, '.system_generated', 'logs', 'transcript.jsonl');
  const turns = extractTurns(resolvedTranscript);
  const userTurns = turns.filter((t) => t.role === 'user');

  if (userTurns.length === 0) return { ok: true, status: 'empty_turns' };
  if (!previewOnly && userTurns.length === 1 && GREETING_REGEX.test(userTurns[0].text)) {
    return { ok: true, status: 'greeting_skipped' };
  }

  const digestInput = [
    userTurns[0].text.slice(0, 600),
    ...turns.slice(-6).map((t) => `${t.role}:${t.text.slice(0, 400)}`)
  ].join('\n');
  const fingerprint = createHash('sha256').update(digestInput).digest('hex').slice(0, 16);

  if (!previewOnly && prevState && (prevState.lastFingerprint === fingerprint || prevState.lastUserTurns === userTurns.length)) {
    return { ok: true, status: 'unchanged' };
  }

  const siblingTitles: string[] = [];
  const listRes = await callConversationServiceRpc<ListConvResp>('ListConversations', {
    pageSize: 50,
    ...(conv.metadata?.projectId ? { projectId: conv.metadata.projectId } : {})
  });
  for (const item of listRes.data?.conversations ?? []) {
    if (item.id && item.id !== conversationId) {
      const t = (item.annotations?.title || item.state?.summary || '').trim();
      if (t) siblingTitles.push(t);
    }
  }

  const prompt = [
    '你是 Antigravity 桌面端会话标题助手。请根据对话内容生成严格符合以下格式的简洁标题：',
    '格式：<emoji> <对象>｜<目标>',
    `规则：1) emoji 必须从 [${ALLOWED_EMOJIS.join(' ')}] 中任选其一，后跟 1 个空格；2) 必须含且仅含 1 个全角竖线「｜」；3) 总长度 8~36 字符，跟随用户语言；4) 禁止包含路径、URL、密钥或邮箱；5) 避免与同项目已有标题重复。`,
    `当前标题：${currentTitle || '(空)'}`,
    siblingTitles.length > 0 ? `同项目已有标题（避重）：${siblingTitles.slice(0, 12).join(' ; ')}` : '',
    `首轮目标：${userTurns[0].text.slice(0, 600)}`,
    `最近对话：\n${turns.slice(-5).map((t) => `${t.role}: ${t.text.slice(0, 400)}`).join('\n')}`,
    '只返回 JSON：{"action":"set","title":"<emoji> <对象>｜<目标>"}'
  ]
    .filter(Boolean)
    .join('\n');

  const generated = invokeAgyNamingModel(prompt);
  if (!generated) {
    appendHookAudit(dataDir, {
      tsMs: Date.now(),
      hook: 'auto-title',
      conversationId,
      status: 'error',
      summary: '调用本机 agy CLI 生成标题失败或超时'
    });
    return { ok: false, status: 'model_failed', error: 'agy CLI 调用失败' };
  }

  const validTitle = validateTitleCandidate(generated.title);
  if (!validTitle) {
    appendHookAudit(dataDir, {
      tsMs: Date.now(),
      hook: 'auto-title',
      conversationId,
      status: 'skipped',
      summary: `候选标题未通过格式校验：${generated.title.slice(0, 40)}`
    });
    return { ok: false, status: 'invalid_candidate', title: generated.title };
  }

  if (previewOnly) return { ok: true, status: 'preview', title: validTitle };

  saveThreadState(dataDir, {
    conversationId,
    locked: false,
    lastSeenTitle: currentTitle,
    pendingTitle: validTitle,
    lastFingerprint: fingerprint,
    lastUserTurns: userTurns.length,
    updatedAtMs: Date.now()
  });

  const upd = await callConversationServiceRpc<ConvResp>('UpdateConversation', {
    conversationId,
    annotations: { title: validTitle }
  });

  if (!upd.ok) {
    appendHookAudit(dataDir, {
      tsMs: Date.now(),
      hook: 'auto-title',
      conversationId,
      status: 'error',
      summary: `官方 UpdateConversation 写回失败：${upd.error || upd.status}`
    });
    return { ok: false, status: 'update_failed', error: upd.error };
  }

  saveThreadState(dataDir, {
    conversationId,
    locked: false,
    lastSeenTitle: validTitle,
    lastFingerprint: fingerprint,
    lastUserTurns: userTurns.length,
    updatedAtMs: Date.now()
  });

  appendHookAudit(dataDir, {
    tsMs: Date.now(),
    hook: 'auto-title',
    conversationId,
    status: 'applied',
    summary: `已自动更新标题：${validTitle}`
  });

  return { ok: true, status: 'applied', title: validTitle };
}
