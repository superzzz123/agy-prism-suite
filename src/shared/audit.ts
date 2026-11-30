import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

export interface HookAuditEntry {
  tsMs: number;
  hook: 'session-start' | 'compact-rehydrate' | 'auto-title' | 'radar-notify' | 'pre-tool-guard';
  conversationId: string;
  status: 'applied' | 'skipped' | 'locked' | 'error';
  summary: string;
  detail?: string;
}

const MAX_AUDIT_BYTES = 256 * 1024;

export function appendHookAudit(dataDir: string, entry: HookAuditEntry): void {
  try {
    mkdirSync(dataDir, { recursive: true });
    const filePath = join(dataDir, 'hooks-audit.jsonl');
    if (existsSync(filePath) && statSync(filePath).size >= MAX_AUDIT_BYTES) {
      renameSync(filePath, join(dataDir, 'hooks-audit.previous.jsonl'));
    }
    appendFileSync(filePath, `${JSON.stringify(entry)}\n`, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // 审计日志失败不影响主流程
  }
}

export function readRecentHookAudits(dataDir: string, limit = 30): HookAuditEntry[] {
  const filePath = join(dataDir, 'hooks-audit.jsonl');
  if (!existsSync(filePath)) return [];
  try {
    const lines = readFileSync(filePath, 'utf8')
      .split('\n')
      .filter((l) => l.trim().length > 0);
    const tail = lines.slice(-limit).reverse();
    const out: HookAuditEntry[] = [];
    for (const line of tail) {
      try {
        out.push(JSON.parse(line) as HookAuditEntry);
      } catch {
        // 忽略损坏行
      }
    }
    return out;
  } catch {
    return [];
  }
}
