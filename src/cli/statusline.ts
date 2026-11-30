// Antigravity CLI (agy) 原生毫秒级光学 StatusLine HUD
// 纯 Node 标准库零外部依赖，直接消费 stdin JSON + PLUGIN_DATA/quota-latest.json，单次渲染目标 <20ms

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadSettings, resolveDataDir } from '../shared/settings.js';
import type { CliHudStyle } from '../shared/types.js';

interface CliStatusLineStdin {
  model?: string | { id?: string; name?: string; display_name?: string };
  context_window?: {
    used_tokens?: number;
    max_tokens?: number;
    used_percentage?: number;
    current_usage?: {
      input_tokens?: number;
      cache_read_input_tokens?: number;
      output_tokens?: number;
    };
  };
  quota?: {
    five_hour_remaining_percent?: number;
    weekly_remaining_percent?: number;
  };
  sandbox?: boolean | string;
  tps?: number;
}

interface CachedQuotaLatest {
  fetchedAtMs?: number;
  groups?: Array<{
    displayName?: string;
    buckets?: Array<{ window?: string; remainingPercent?: number }>;
  }>;
}

const ANSI = {
  reset: '\x1b[0m',
  cyan: '\x1b[38;2;56;189;248m',
  indigo: '\x1b[38;2;129;140;248m',
  green: '\x1b[38;2;16;185;129m',
  amber: '\x1b[38;2;245;158;11m',
  rose: '\x1b[38;2;244;63;94m',
  dim: '\x1b[38;2;148;163;184m',
  bold: '\x1b[1m'
};

function readStdinSafe(): string {
  try {
    if (process.stdin.isTTY) return '';
    return readFileSync(0, 'utf8').trim();
  } catch {
    return '';
  }
}

function fmtK(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(Math.round(n));
}

function readCachedQuota(dataDir: string): { h5: number | null; wk: number | null } {
  const filePath = join(dataDir, 'quota-latest.json');
  if (!existsSync(filePath)) return { h5: null, wk: null };
  try {
    const raw = JSON.parse(readFileSync(filePath, 'utf8')) as CachedQuotaLatest;
    if (!raw.fetchedAtMs || Date.now() - raw.fetchedAtMs > 60 * 60 * 1000) return { h5: null, wk: null };
    let min5h: number | null = null;
    let minWk: number | null = null;
    for (const g of raw.groups ?? []) {
      for (const b of g.buckets ?? []) {
        if (typeof b.remainingPercent !== 'number') continue;
        if (b.window === '5h') {
          min5h = min5h === null ? b.remainingPercent : Math.min(min5h, b.remainingPercent);
        } else if (b.window === 'weekly') {
          minWk = minWk === null ? b.remainingPercent : Math.min(minWk, b.remainingPercent);
        }
      }
    }
    return { h5: min5h, wk: minWk };
  } catch {
    return { h5: null, wk: null };
  }
}

function buildContextBar(pct: number, ascii: boolean): string {
  const slots = 8;
  const filled = Math.max(0, Math.min(slots, Math.round((pct / 100) * slots)));
  if (ascii) {
    return `[${'#'.repeat(filled)}${'-'.repeat(slots - filled)}]`;
  }
  return `${'█'.repeat(filled)}${'░'.repeat(slots - filled)}`;
}

function clampPercent(v: unknown): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function resolveModelTtlSec(modelName: string): number {
  const lower = modelName.toLowerCase();
  if (lower.includes('carbon')) return 90;
  if (lower.includes('opus')) return 120;
  return 180;
}

export function renderCliStatusLine(
  input: CliStatusLineStdin,
  options: {
    dataDir: string;
    style: CliHudStyle;
    showQuota: boolean;
    showCacheTtl?: boolean;
    showContext: boolean;
    showTps: boolean;
  }
): string {
  const safeInput: CliStatusLineStdin = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const ascii = options.style === 'ascii';
  const useColor = options.style === 'prism';
  const paint = (color: string, text: string) => (useColor ? `${color}${text}${ANSI.reset}` : text);

  const rawModelVal =
    typeof safeInput.model === 'string'
      ? safeInput.model
      : safeInput.model && typeof safeInput.model === 'object'
        ? safeInput.model.display_name || safeInput.model.name || safeInput.model.id || 'Antigravity'
        : 'Antigravity';
  const shortModel = String(rawModelVal || 'Antigravity').replace(/^models\//i, '').slice(0, 26);

  const cw = safeInput.context_window && typeof safeInput.context_window === 'object' ? safeInput.context_window : undefined;
  const usedRaw =
    typeof cw?.used_tokens === 'number' && Number.isFinite(cw.used_tokens)
      ? cw.used_tokens
      : (Number.isFinite(cw?.current_usage?.input_tokens) ? cw!.current_usage!.input_tokens! : 0) +
        (Number.isFinite(cw?.current_usage?.cache_read_input_tokens) ? cw!.current_usage!.cache_read_input_tokens! : 0);
  const used = Math.max(0, usedRaw);
  const max = typeof cw?.max_tokens === 'number' && Number.isFinite(cw.max_tokens) && cw.max_tokens > 0 ? cw.max_tokens : 0;
  const pct =
    clampPercent(cw?.used_percentage) ??
    (max > 0 ? Math.max(0, Math.min(100, Math.round((used / max) * 100))) : 0);

  const segments: string[] = [];
  segments.push(paint(ANSI.cyan + ANSI.bold, ascii ? `[Prism] ${shortModel}` : `◆ ${shortModel}`));

  if (options.showContext && (max > 0 || used > 0)) {
    const ctxColor = pct >= 80 ? ANSI.rose : pct >= 60 ? ANSI.amber : ANSI.green;
    const bar = buildContextBar(pct, ascii);
    const label = max > 0 ? `${bar} ${pct}% (${fmtK(used)}/${fmtK(max)})` : `CTX ${fmtK(used)}`;
    segments.push(paint(ctxColor, label));
  }

  if (options.showCacheTtl) {
    const cacheRead = Number.isFinite(cw?.current_usage?.cache_read_input_tokens)
      ? Math.max(0, cw!.current_usage!.cache_read_input_tokens!)
      : 0;
    const ttlSec = resolveModelTtlSec(shortModel);
    if (cacheRead > 0 || used > 0) {
      const ttlLabel = ascii ? `TTL:${ttlSec}s` : `⚡TTL ${ttlSec}s`;
      segments.push(paint(cacheRead > 0 ? ANSI.green : ANSI.dim, ttlLabel));
    }
  }

  if (options.showQuota) {
    const inH5 = clampPercent(safeInput.quota?.five_hour_remaining_percent);
    const inWk = clampPercent(safeInput.quota?.weekly_remaining_percent);
    const cached = inH5 !== null && inWk !== null ? { h5: inH5, wk: inWk } : readCachedQuota(options.dataDir);
    const h5 = inH5 ?? clampPercent(cached.h5);
    const wk = inWk ?? clampPercent(cached.wk);
    if (h5 !== null || wk !== null) {
      const qParts = [h5 !== null ? `5h:${h5}%` : '', wk !== null ? `7d:${wk}%` : ''].filter(Boolean).join(' ');
      const tight = Math.min(h5 ?? 100, wk ?? 100);
      const qColor = tight <= 15 ? ANSI.rose : tight <= 35 ? ANSI.amber : ANSI.indigo;
      segments.push(paint(qColor, qParts));
    }
  }

  if (options.showTps && typeof safeInput.tps === 'number' && Number.isFinite(safeInput.tps) && safeInput.tps > 0) {
    segments.push(paint(ANSI.dim, `${safeInput.tps.toFixed(1)}t/s`));
  }

  if (safeInput.sandbox === false || safeInput.sandbox === 'off') {
    segments.push(paint(ANSI.amber, ascii ? 'SANDBOX:OFF' : '⚠ Sandbox:OFF'));
  }

  const sep = paint(ANSI.dim, ascii ? ' | ' : ' │ ');
  return segments.join(sep);
}

function normalizeStyle(raw: string): CliHudStyle | '' {
  return raw === 'prism' || raw === 'minimal' || raw === 'ascii' ? raw : '';
}

function main(): void {
  const argv = process.argv.slice(2);
  let explicitDataDir = '';
  let styleOverride: CliHudStyle | '' = '';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--data-dir=')) explicitDataDir = argv[i].slice('--data-dir='.length);
    else if (argv[i] === '--data-dir' && argv[i + 1]) explicitDataDir = argv[++i];
    else if (argv[i].startsWith('--style=')) styleOverride = normalizeStyle(argv[i].slice('--style='.length));
    else if (argv[i] === '--style' && argv[i + 1]) styleOverride = normalizeStyle(argv[++i]);
  }

  const dataDir = resolveDataDir(explicitDataDir || undefined);
  const settings = loadSettings(dataDir);
  const raw = readStdinSafe();
  let parsed: CliStatusLineStdin = {};
  if (raw) {
    try {
      const val = JSON.parse(raw);
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        parsed = val as CliStatusLineStdin;
      }
    } catch {
      parsed = {};
    }
  }

  const line = renderCliStatusLine(parsed, {
    dataDir,
    style: styleOverride || settings.cliHud.style,
    showQuota: settings.cliHud.showQuota,
    showCacheTtl: settings.cliHud.showCacheTtl,
    showContext: settings.cliHud.showContext,
    showTps: settings.cliHud.showTps
  });
  process.stdout.write(`${line}\n`);
}

try {
  main();
} catch {
  const isAscii = process.argv.some((a) => a === 'ascii' || a === '--style=ascii');
  process.stdout.write(isAscii ? '[Prism] Agy Prism\n' : '◆ Agy Prism\n');
}
