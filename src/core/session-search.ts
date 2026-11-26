import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { SearchHit, SessionListItem } from '../shared/types.js';
import { callConversationServiceRpc } from './ls-client.js';

interface OfficialConversation {
  id?: string;
  metadata?: {
    createTime?: string;
    projectId?: string;
    parentConversationId?: string;
  };
  annotations?: {
    title?: string;
    pinned?: boolean;
    starred?: boolean;
    archived?: boolean;
  };
  state?: {
    summary?: string;
    updateTime?: string;
  };
}

interface ListConversationsResp {
  conversations?: OfficialConversation[];
}

interface UpdateConversationResp {
  conversation?: OfficialConversation;
}

function stripSystemTags(text: string): string {
  return text
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, ' ')
    .replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/g, ' ')
    .replace(/<\/?USER_REQUEST>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSnippet(text: string, queryLower: string): string | null {
  const idx = text.toLowerCase().indexOf(queryLower);
  if (idx < 0) return null;
  const start = Math.max(0, idx - 48);
  const end = Math.min(text.length, idx + queryLower.length + 96);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end)}${suffix}`;
}

export class SessionSearchService {
  private readonly appDataDir: string;

  constructor(appDataDir?: string) {
    this.appDataDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), '.gemini', 'antigravity');
  }

  async listSessions(options?: { includeArchived?: boolean; pageSize?: number }): Promise<SessionListItem[]> {
    const res = await callConversationServiceRpc<ListConversationsResp>('ListConversations', {
      pageSize: Math.min(100, Math.max(10, options?.pageSize ?? 60)),
      includeArchived: Boolean(options?.includeArchived)
    });

    if (!res.ok || !res.data?.conversations) {
      return [];
    }

    return res.data.conversations.map((c) => {
      const updateMs = Date.parse(c.state?.updateTime || c.metadata?.createTime || '');
      return {
        conversationId: c.id || '',
        title: c.annotations?.title || c.state?.summary || (c.id ? `${c.id.slice(0, 8)}...` : '未命名对话'),
        preview: c.state?.summary || '',
        lastModifiedMs: Number.isFinite(updateMs) ? updateMs : 0,
        stepCount: 0,
        workspace: c.metadata?.projectId || '',
        pinned: Boolean(c.annotations?.pinned),
        starred: Boolean(c.annotations?.starred),
        archived: Boolean(c.annotations?.archived),
        isSubagent: Boolean(c.metadata?.parentConversationId)
      };
    });
  }

  async searchSessions(
    query: string,
    options?: { includeArchived?: boolean; limit?: number }
  ): Promise<{ sessions: SessionListItem[]; hits: SearchHit[] }> {
    const sessions = await this.listSessions({
      includeArchived: options?.includeArchived,
      pageSize: 80
    });

    const trimmed = query.trim();
    if (!trimmed) {
      return { sessions, hits: [] };
    }

    const qLower = trimmed.toLowerCase();
    const limit = Math.min(80, Math.max(5, options?.limit ?? 40));
    const hits: SearchHit[] = [];

    for (const sess of sessions) {
      if (hits.length >= limit) break;

      // 1. 先检查标题命中
      if (sess.title.toLowerCase().includes(qLower)) {
        hits.push({
          conversationId: sess.conversationId,
          title: sess.title,
          lastModifiedMs: sess.lastModifiedMs,
          role: 'title',
          turnIndex: 0,
          snippet: sess.title,
          pinned: sess.pinned,
          starred: sess.starred,
          archived: sess.archived
        });
      }

      // 2. 只读扫描 transcript.jsonl 正文
      const transcriptPath = join(
        this.appDataDir,
        'brain',
        sess.conversationId,
        '.system_generated',
        'logs',
        'transcript.jsonl'
      );
      if (!existsSync(transcriptPath)) continue;

      try {
        const raw = readFileSync(transcriptPath, 'utf8');
        if (!raw.toLowerCase().includes(qLower)) continue;

        const lines = raw.split('\n');
        let turnIndex = 0;
        let sessionHitCount = 0;
        for (const line of lines) {
          if (!line.trim() || !line.toLowerCase().includes(qLower)) continue;
          try {
            const rec = JSON.parse(line) as Record<string, unknown>;
            const type = String(rec.type ?? '');
            let role: 'user' | 'assistant' | null = null;
            let content = '';

            if (type.includes('USER_INPUT')) {
              turnIndex++;
              role = 'user';
              content = stripSystemTags(String(rec.content ?? rec.text ?? JSON.stringify(rec.user_input ?? '')));
            } else if (type.includes('PLANNER_RESPONSE') || type.includes('RESPONSE')) {
              role = 'assistant';
              content = stripSystemTags(String(rec.content ?? rec.text ?? JSON.stringify(rec.response ?? '')));
            } else {
              // 兜底匹配工具或输出片段
              role = 'assistant';
              content = stripSystemTags(line.slice(0, 1200));
            }

            const snippet = extractSnippet(content, qLower);
            if (snippet && role) {
              hits.push({
                conversationId: sess.conversationId,
                title: sess.title,
                lastModifiedMs: sess.lastModifiedMs,
                role,
                turnIndex,
                snippet,
                pinned: sess.pinned,
                starred: sess.starred,
                archived: sess.archived
              });
              sessionHitCount++;
              if (sessionHitCount >= 3 || hits.length >= limit) break;
            }
          } catch {
            // 忽略单行解析异常
          }
        }
      } catch {
        // 忽略单个无法读取的日志
      }
    }

    return { sessions, hits };
  }

  async updateSessionAnnotations(
    conversationId: string,
    annotations: {
      title?: string;
      pinned?: boolean;
      starred?: boolean;
      archived?: boolean;
    }
  ): Promise<{ ok: boolean; error?: string; conversation?: OfficialConversation }> {
    const cleanId = conversationId.trim();
    if (!cleanId) return { ok: false, error: 'conversationId 不能为空' };

    const payload: Record<string, unknown> = {};
    if (typeof annotations.title === 'string' && annotations.title.trim()) {
      payload.title = annotations.title.trim();
    }
    if (typeof annotations.pinned === 'boolean') payload.pinned = annotations.pinned;
    if (typeof annotations.starred === 'boolean') payload.starred = annotations.starred;
    if (typeof annotations.archived === 'boolean') payload.archived = annotations.archived;

    if (Object.keys(payload).length === 0) {
      return { ok: false, error: '未提供需要更新的字段' };
    }

    const res = await callConversationServiceRpc<UpdateConversationResp>('UpdateConversation', {
      conversationId: cleanId,
      annotations: payload
    });
    if (!res.ok) {
      return { ok: false, error: res.error || `HTTP ${res.status}` };
    }
    return { ok: true, conversation: res.data?.conversation };
  }
}
