// 一键智能交接包（Smart Handoff）与会话完整 Markdown 导出引擎
// 严格只读本地 transcript.jsonl / transcript_full.jsonl，强制脱敏凭据；支持离线瞬时生成与可选官方 agy Flash 浓缩

import { execFile } from 'node:child_process';
import { existsSync, lstatSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, relative } from 'node:path';
import { promisify } from 'node:util';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { isSafeConversationId, isSensitiveFilePath, readFileTailUtf8, redactSecrets, stripSystemNoise, trimUtf8 } from '../shared/security-utils.js';
import type {
  SessionExportMarkdownResult,
  SmartHandoffResult
} from '../shared/types.js';
import { TaskProgressService } from './task-progress.js';
import { summarizeThoughtText } from './thought-summary.js';

const execFileAsync = promisify(execFile);

interface RawTranscriptLine {
  step_index?: number;
  source?: string;
  type?: string;
  status?: string;
  created_at?: string;
  content?: string;
  text?: string;
  tool_calls?: Array<{ name?: string; args?: Record<string, unknown> }>;
}

export interface HandoffExportOptions {
  brainRoot?: string;
  cliBrainRoot?: string;
  source?: 'desktop' | 'cli';
  workspaceDir?: string;
  title?: string;
  useFlashRefine?: boolean;
  locale?: string;
}

function resolveTranscriptFile(
  conversationId: string,
  options?: { brainRoot?: string; cliBrainRoot?: string; source?: 'desktop' | 'cli'; preferFull?: boolean }
): string {
  if (!isSafeConversationId(conversationId)) return '';
  const home = homedir();
  const desktopRoot = options?.brainRoot || join(home, '.gemini', 'antigravity', 'brain');
  const cliRoot = options?.cliBrainRoot || join(home, '.gemini', 'antigravity-cli', 'brain');
  const roots = options?.source === 'cli' ? [cliRoot, desktopRoot] : [desktopRoot, cliRoot];
  const names = options?.preferFull ? ['transcript_full.jsonl', 'transcript.jsonl'] : ['transcript.jsonl', 'transcript_full.jsonl'];

  for (const r of roots) {
    for (const name of names) {
      const p = join(r, conversationId, '.system_generated', 'logs', name);
      if (existsSync(p)) {
        try {
          if (!lstatSync(p).isSymbolicLink()) return p;
        } catch {
          // 忽略不可访问文件
        }
      }
    }
  }
  return '';
}

function readParsedLines(filePath: string, maxBytes = 10_000_000): RawTranscriptLine[] {
  const tail = readFileTailUtf8(filePath, maxBytes);
  if (!tail || !tail.content) return [];
  const out: RawTranscriptLine[] = [];
  for (const line of tail.content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      out.push(JSON.parse(trimmed) as RawTranscriptLine);
    } catch {
      // 忽略损坏行
    }
  }
  return out;
}

async function readGitSnapshotSafe(workspaceDir?: string): Promise<{ branch: string; statusShort: string; diffStat: string } | null> {
  const dir = (workspaceDir || '').trim();
  if (!dir || !existsSync(dir)) return null;
  const runGit = (args: string[]) =>
    execFileAsync('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', ...args], {
      cwd: dir,
      timeout: 2500,
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }
    })
      .then((r) => r.stdout.trim())
      .catch(() => '');
  const [branch, statusOut, diffOut] = await Promise.all([
    runGit(['rev-parse', '--abbrev-ref', 'HEAD']),
    runGit(['status', '--short']),
    runGit(['diff', '--stat'])
  ]);
  if (!branch && !statusOut && !diffOut) return null;
  return {
    branch: branch || 'HEAD',
    statusShort: statusOut.split('\n').filter(Boolean).slice(0, 20).join('\n'),
    diffStat: diffOut.split('\n').filter(Boolean).slice(0, 15).join('\n')
  };
}

/**
 * 离线生成自包含 Smart Handoff 交接 Prompt（可在爆窗、重度污染或会话卡死时一键无缝接力）
 */
export async function buildSmartHandoff(
  conversationId: string,
  options?: HandoffExportOptions
): Promise<SmartHandoffResult> {
  const loc = options?.locale;
  const cid = (conversationId || '').trim();
  const title = options?.title?.trim() || cid.slice(0, 12);
  if (!cid || !isSafeConversationId(cid)) {
    return {
      ok: false,
      conversationId: '',
      title: '',
      mode: 'offline',
      generatedAtMs: Date.now(),
      prompt: '',
      stats: { userTurns: 0, modifiedFiles: 0, pendingSteps: 0, compactions: 0, bytes: 0 },
      error: cid ? pickLocaleText(loc, '非法的 conversationId', 'Invalid conversationId') : pickLocaleText(loc, '缺少 conversationId', 'Missing conversationId')
    };
  }

  const transcriptPath = resolveTranscriptFile(cid, {
    brainRoot: options?.brainRoot,
    cliBrainRoot: options?.cliBrainRoot,
    source: options?.source,
    preferFull: true
  });
  if (!transcriptPath) {
    return {
      ok: false,
      conversationId: cid,
      title,
      mode: 'offline',
      generatedAtMs: Date.now(),
      prompt: '',
      stats: { userTurns: 0, modifiedFiles: 0, pendingSteps: 0, compactions: 0, bytes: 0 },
      error: pickLocaleText(loc, '未找到本地会话轨迹文件（transcript.jsonl）', 'Local session transcript not found (transcript.jsonl)')
    };
  }

  const records = readParsedLines(transcriptPath);
  const userPrompts: string[] = [];
  const assistantSummaries: string[] = [];
  const modifiedFiles = new Set<string>();
  const recentCommands: string[] = [];
  const recentErrors: string[] = [];
  let compactions = 0;

  for (const rec of records) {
    const type = String(rec.type ?? '');
    if (type.includes('CHECKPOINT')) {
      compactions++;
      continue;
    }
    if (rec.source === 'USER' || type.includes('USER_INPUT')) {
      const cleaned = redactSecrets(stripSystemNoise(String(rec.content ?? rec.text ?? '')));
      if (cleaned) userPrompts.push(cleaned);
    } else if (type.includes('PLANNER_RESPONSE') || rec.source === 'ASSISTANT') {
      const cleaned = redactSecrets(String(rec.content ?? rec.text ?? '').trim());
      if (cleaned) assistantSummaries.push(cleaned);
    }
    if (type === 'ERROR_MESSAGE' || rec.status === 'ERROR') {
      const errTxt = redactSecrets(String(rec.content ?? '')).trim();
      if (errTxt) recentErrors.push(errTxt.slice(0, 220));
    }
    if (Array.isArray(rec.tool_calls)) {
      for (const call of rec.tool_calls) {
        const name = String(call.name || '');
        const args = call.args && typeof call.args === 'object' ? call.args : {};
        if (name.includes('edit') || name.includes('write') || name.includes('apply_edits')) {
          if (typeof args.Path === 'string' && args.Path.trim()) modifiedFiles.add(args.Path.trim());
          if (typeof args.path === 'string' && args.path.trim()) modifiedFiles.add(args.path.trim());
          if (Array.isArray(args.edits)) {
            for (const e of args.edits) {
              if (e && typeof e === 'object' && typeof (e as Record<string, unknown>).path === 'string') {
                modifiedFiles.add(String((e as Record<string, unknown>).path));
              }
            }
          }
        }
        if (name === 'run_command' && typeof args.CommandLine === 'string') {
          recentCommands.push(redactSecrets(args.CommandLine.trim().split('\n')[0]).slice(0, 140));
        }
      }
    }
  }

  const tpRoot =
    options?.source === 'cli'
      ? options?.cliBrainRoot || join(homedir(), '.gemini', 'antigravity-cli', 'brain')
      : options?.brainRoot;
  const tp = new TaskProgressService(tpRoot).getTaskProgress(cid, { locale: loc });
  const pendingSteps = (tp?.items ?? []).filter((s) => s.status !== 'done' && s.status !== 'skipped');
  const doneSteps = (tp?.items ?? []).filter((s) => s.status === 'done');
  const gitSnap = await readGitSnapshotSafe(options?.workspaceDir);

  const sections: string[] = [
    pickLocaleText(loc, '# 会话接力交接包（Smart Handoff）', '# Session Smart Handoff'),
    pickLocaleText(
      loc,
      '请基于以下来自上一会话「{title}」的精炼状态无缝续接工作，先快速确认现状再直接推进未完成项（无需重复通读无关历史）：',
      'Continue seamlessly from the previous session "{title}" using the distilled state below. Quickly verify current status and proceed directly with pending items:',
      undefined,
      { title: redactSecrets(title) }
    ),
    ''
  ];

  const colon = pickLocaleText(loc, '：', ': ');

  // 1. 原始目标与最新要求（去重避免 2-3 条指令时重复输出初始目标）
  if (userPrompts.length > 0) {
    sections.push(pickLocaleText(loc, '## 1. 核心目标与近期指令', '## 1. Core Goal & Recent Prompts'));
    sections.push(`- **${pickLocaleText(loc, '初始目标', 'Initial Goal')}**${colon}${userPrompts[0].slice(0, 500)}`);
    if (userPrompts.length > 1) {
      const recent = userPrompts.slice(1).slice(-3).map((p, i) => `  ${i + 1}. ${p.slice(0, 320)}`);
      sections.push(`- **${pickLocaleText(loc, '最近指令', 'Recent Prompts')}**${colon.trimEnd()}\n${recent.join('\n')}`);
    }
    sections.push('');
  }

  // 2. 当前进度清单
  if (doneSteps.length > 0 || pendingSteps.length > 0) {
    sections.push(pickLocaleText(loc, '## 2. 任务进度快照', '## 2. Task Progress Snapshot'));
    if (doneSteps.length > 0) {
      sections.push(`- **${pickLocaleText(loc, '已完成（{n}）', 'Completed ({n})', undefined, { n: doneSteps.length })}**${colon}${doneSteps.map((s) => s.title).join(pickLocaleText(loc, '；', '; '))}`);
    }
    if (pendingSteps.length > 0) {
      sections.push(`- **${pickLocaleText(loc, '待继续（{n}）', 'Pending ({n})', undefined, { n: pendingSteps.length })}**${colon.trimEnd()}\n${pendingSteps.map((s) => `  - [${s.status === 'in_progress' ? '/' : ' '}] ${s.title}`).join('\n')}`);
    }
    sections.push('');
  }

  // 3. 已改动文件与工作区 Git 状态（过滤敏感文件、归一化路径去重并脱敏绝对路径为相对/短路径）
  const rawMods = Array.from(modifiedFiles).filter((f) => !isSensitiveFilePath(f).sensitive);
  const formatSafeModPath = (filePath: string): string => {
    const cleaned = filePath.replace(/\\/g, '/').trim();
    const ws = (options?.workspaceDir || '').replace(/\\/g, '/').trim();
    if (ws) {
      const rel = relative(ws, cleaned).replace(/\\/g, '/');
      if (rel && !rel.startsWith('..')) return `\`${rel}\``;
    }
    const segs = cleaned.split('/').filter(Boolean);
    return `\`${segs.length <= 2 ? basename(cleaned) : segs.slice(-2).join('/')}\``;
  };
  const modList = Array.from(new Set(rawMods.map(formatSafeModPath)));
  if (modList.length > 0 || gitSnap) {
    sections.push(pickLocaleText(loc, '## 3. 代码变更与工作区状态', '## 3. Code Changes & Workspace State'));
    if (gitSnap) {
      sections.push(`- **${pickLocaleText(loc, 'Git 分支', 'Git Branch')}**${colon}\`${gitSnap.branch}\``);
      if (gitSnap.statusShort) {
        sections.push(`- **${pickLocaleText(loc, '工作树变更', 'Working Tree')}**${colon.trimEnd()}\n\`\`\`text\n${gitSnap.statusShort}\n\`\`\``);
      }
      if (gitSnap.diffStat) {
        sections.push(`- **${pickLocaleText(loc, 'Diff 统计', 'Diff Stat')}**${colon.trimEnd()}\n\`\`\`text\n${gitSnap.diffStat}\n\`\`\``);
      }
    }
    if (modList.length > 0) {
      sections.push(`- **${pickLocaleText(loc, '会话触碰修改文件（{n}）', 'Modified Files ({n})', undefined, { n: modList.length })}**${colon}${modList.slice(-15).join(pickLocaleText(loc, '、', ', '))}`);
    }
    sections.push('');
  }

  // 4. 最近进展与报错线索
  if (assistantSummaries.length > 0 || recentCommands.length > 0 || recentErrors.length > 0) {
    sections.push(pickLocaleText(loc, '## 4. 最近执行摘要与避坑线索', '## 4. Recent Summary & Pitfalls'));
    if (assistantSummaries.length > 0) {
      sections.push(`- **${pickLocaleText(loc, '上一轮最终回复摘要', 'Last Assistant Summary')}**${colon.trimEnd()}\n> ${assistantSummaries[assistantSummaries.length - 1].slice(0, 600).replace(/\n/g, '\n> ')}`);
    }
    if (recentCommands.length > 0) {
      sections.push(`- **${pickLocaleText(loc, '近期执行命令', 'Recent Commands')}**${colon.trimEnd()}\n${recentCommands.slice(-5).map((c) => `  - \`${c}\``).join('\n')}`);
    }
    if (recentErrors.length > 0) {
      sections.push(`- **${pickLocaleText(loc, '近期异常记录', 'Recent Errors')}**${colon.trimEnd()}\n${recentErrors.slice(-3).map((e) => `  - ${e}`).join('\n')}`);
    }
    sections.push('');
  }

  let mode: SmartHandoffResult['mode'] = 'offline';
  let finalText = sections.join('\n');
  if (options?.useFlashRefine && finalText.length >= 20) {
    try {
      const refined = await summarizeThoughtText(finalText, { mode: 'flash', timeoutSec: 18, locale: loc });
      if (refined.ok && refined.mode === 'flash') {
        mode = 'flash';
        const refinedHeader = [
          pickLocaleText(loc, '## 0. Flash 精炼摘要', '## 0. Flash Distilled Summary'),
          `- **${pickLocaleText(loc, '核心结论', 'Key Takeaway')}**${colon}${refined.headline}`,
          ...refined.bullets.map((b) => `- ${b}`),
          `- **${pickLocaleText(loc, '下一步建议', 'Next Steps')}**${colon}${refined.conclusion}`,
          ''
        ].join('\n');
        finalText = `${refinedHeader}\n${finalText}`;
      }
    } catch {
      // Flash 不可用时静默回退离线交接包
    }
  }

  const prompt = trimUtf8(redactSecrets(finalText), 18_000);
  return {
    ok: true,
    conversationId: cid,
    title,
    mode,
    generatedAtMs: Date.now(),
    prompt,
    stats: {
      userTurns: userPrompts.length,
      modifiedFiles: modList.length,
      pendingSteps: pendingSteps.length,
      compactions,
      bytes: Buffer.byteLength(prompt, 'utf8')
    }
  };
}

/**
 * 导出整段或截至指定轮次的干净脱敏会话 Markdown
 */
export function exportSessionMarkdown(
  conversationId: string,
  options?: HandoffExportOptions & { upToTurn?: number | null; includeTools?: boolean }
): SessionExportMarkdownResult {
  const loc = options?.locale;
  const cid = (conversationId || '').trim();
  const title = options?.title?.trim() || cid.slice(0, 12);
  const upToTurn = typeof options?.upToTurn === 'number' && options.upToTurn > 0 ? Math.floor(options.upToTurn) : null;
  const includeTools = options?.includeTools !== false;

  if (!cid || !isSafeConversationId(cid)) {
    return {
      ok: false,
      conversationId: '',
      title: '',
      generatedAtMs: Date.now(),
      turnCount: 0,
      upToTurn,
      redacted: true,
      markdown: '',
      error: cid ? pickLocaleText(loc, '非法的 conversationId', 'Invalid conversationId') : pickLocaleText(loc, '缺少 conversationId', 'Missing conversationId')
    };
  }

  const transcriptPath = resolveTranscriptFile(cid, {
    brainRoot: options?.brainRoot,
    cliBrainRoot: options?.cliBrainRoot,
    source: options?.source,
    preferFull: true
  });
  if (!transcriptPath) {
    return {
      ok: false,
      conversationId: cid,
      title,
      generatedAtMs: Date.now(),
      turnCount: 0,
      upToTurn,
      redacted: true,
      markdown: '',
      error: pickLocaleText(loc, '未找到本地会话轨迹文件（transcript.jsonl）', 'Local session transcript not found (transcript.jsonl)')
    };
  }

  const records = readParsedLines(transcriptPath);
  const out: string[] = [
    `# ${redactSecrets(title)}`,
    '',
    pickLocaleText(
      loc,
      '> 导出自 Agy Prism Suite · 脱敏保护已开启 · {ts} UTC',
      '> Exported by Agy Prism Suite · Redaction enabled · {ts} UTC',
      undefined,
      { ts: new Date().toISOString().slice(0, 19).replace('T', ' ') }
    ),
    ''
  ];

  let turnCount = 0;
  for (const rec of records) {
    const type = String(rec.type ?? '');
    if (rec.source === 'USER' || type.includes('USER_INPUT')) {
      const text = redactSecrets(stripSystemNoise(String(rec.content ?? rec.text ?? '')));
      if (!text) continue;
      if (upToTurn !== null && turnCount >= upToTurn) break;
      turnCount++;
      out.push(`---`, '', `## Turn ${turnCount} · User`, '', text, '');
    } else if (type.includes('PLANNER_RESPONSE') || rec.source === 'ASSISTANT') {
      if (turnCount === 0) continue;
      if (upToTurn !== null && turnCount > upToTurn) break;
      const text = redactSecrets(String(rec.content ?? rec.text ?? '').trim());
      const calls = includeTools && Array.isArray(rec.tool_calls) ? rec.tool_calls : [];
      if (!text && calls.length === 0) continue;
      out.push(`### Assistant`, '');
      if (text) out.push(text, '');
      if (calls.length > 0) {
        out.push(`<details><summary>${pickLocaleText(loc, '工具调用明细（{n} 项）', 'Tool calls ({n})', undefined, { n: calls.length })}</summary>`, '');
        for (const c of calls) {
          const name = String(c.name || 'tool').replace(/`/g, "'");
          const argPreview = redactSecrets(JSON.stringify(c.args ?? {}))
            .replace(/<\/details>/gi, '&lt;/details&gt;')
            .replace(/`/g, "'")
            .slice(0, 400);
          out.push(`- \`${name}\`: \`${argPreview}\``);
        }
        out.push('', '</details>', '');
      }
    } else if (type.includes('CHECKPOINT')) {
      out.push(`> **[Context Compaction Checkpoint]** ${pickLocaleText(loc, '上下文已在此处执行原生压缩', 'Native context compaction occurred here')}`, '');
    }
  }

  const markdown = trimUtf8(out.join('\n'), 260_000);
  return {
    ok: true,
    conversationId: cid,
    title,
    generatedAtMs: Date.now(),
    turnCount,
    upToTurn,
    redacted: true,
    markdown
  };
}
