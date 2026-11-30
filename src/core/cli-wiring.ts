// Antigravity CLI (agy) StatusLine 安全接线管理（带时间戳 .bak 备份与一键无损回滚）

import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import type { CliStatusLineState } from '../shared/types.js';

export function resolveCliSettingsPath(cliDir?: string): string {
  return join(cliDir || join(homedir(), '.gemini', 'antigravity-cli'), 'settings.json');
}

function quoteShellArg(arg: string, platform: NodeJS.Platform = process.platform): string {
  if (platform === 'win32') {
    if (!arg) return '""';
    if (!/[\s"&|<>^%!()[\]{}=;,'`~]/.test(arg)) return arg;
    const escaped = arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1');
    return `"${escaped}"`;
  }
  if (!arg) return "''";
  if (/^[A-Za-z0-9_./:@%+=,-]+$/.test(arg)) return arg;
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

export function buildPrismStatusLineCommand(pluginRoot: string, dataDir: string): string {
  const scriptPath = resolve(pluginRoot, 'dist', 'cli-statusline.mjs');
  return `${quoteShellArg(process.execPath)} ${quoteShellArg(scriptPath)} --data-dir ${quoteShellArg(dataDir)}`;
}

function isPrismStatusLineCommand(cmd: string, pluginRoot: string): boolean {
  if (!cmd) return false;
  const normalizedScript = resolve(pluginRoot, 'dist', 'cli-statusline.mjs');
  return cmd.includes(normalizedScript) || /(?:^|[\s"'\\/])cli-statusline\.mjs(?:$|[\s"'])/.test(cmd);
}

export function readCliStatusLineState(
  pluginRoot: string,
  options?: { cliDir?: string }
): CliStatusLineState {
  const cliSettingsPath = resolveCliSettingsPath(options?.cliDir);
  const scriptPath = resolve(pluginRoot, 'dist', 'cli-statusline.mjs');
  const scriptReady = existsSync(scriptPath);
  const cliSettingsExists = existsSync(cliSettingsPath);
  let currentCommand = '';

  if (cliSettingsExists) {
    try {
      const parsed = JSON.parse(readFileSync(cliSettingsPath, 'utf8')) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        if (typeof parsed.statusLine === 'string') {
          currentCommand = parsed.statusLine;
        } else if (parsed.statusLine && typeof parsed.statusLine === 'object') {
          const sl = parsed.statusLine as Record<string, unknown>;
          if (typeof sl.command === 'string') currentCommand = sl.command;
        }
      }
    } catch {
      currentCommand = '';
    }
  }

  const wiredToPrism = isPrismStatusLineCommand(currentCommand, pluginRoot);
  return {
    cliSettingsPath,
    cliSettingsExists,
    wiredToPrism,
    currentCommand,
    scriptPath,
    scriptReady
  };
}

function resolveWriteTarget(cliSettingsPath: string): string {
  try {
    if (lstatSync(cliSettingsPath).isSymbolicLink()) {
      return realpathSync(cliSettingsPath);
    }
  } catch {
    // 非软链或尚不存在
  }
  return cliSettingsPath;
}

/**
 * 安全写入 ~/.gemini/antigravity-cli/settings.json（写入前必留时间戳 .bak 备份，不破坏其他任何已有配置）
 */
export function wireCliStatusLine(
  pluginRoot: string,
  dataDir: string,
  options?: { cliDir?: string; locale?: string }
): { ok: boolean; backupPath?: string; command: string; state: CliStatusLineState; message: string } {
  const loc = options?.locale;
  const cliSettingsPath = resolveCliSettingsPath(options?.cliDir);
  const scriptPath = resolve(pluginRoot, 'dist', 'cli-statusline.mjs');
  const command = buildPrismStatusLineCommand(pluginRoot, dataDir);

  if (!existsSync(scriptPath)) {
    return {
      ok: false,
      command,
      state: readCliStatusLineState(pluginRoot, options),
      message: pickLocaleText(loc, '未找到 dist/cli-statusline.mjs，请先执行 npm run build', 'dist/cli-statusline.mjs not found. Please run npm run build first.')
    };
  }

  let parsed: Record<string, unknown> = {};
  let backupPath: string | undefined;
  let tmp = '';
  try {
    const targetPath = resolveWriteTarget(cliSettingsPath);
    mkdirSync(dirname(targetPath), { recursive: true });

    if (existsSync(targetPath)) {
      try {
        const raw = JSON.parse(readFileSync(targetPath, 'utf8'));
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          return {
            ok: false,
            command,
            state: readCliStatusLineState(pluginRoot, options),
            message: pickLocaleText(loc, '现有 CLI settings.json 顶层须为 JSON 对象，已中止写入以防覆盖', 'Existing CLI settings.json must be a JSON object; aborted to prevent overwrite.')
          };
        }
        parsed = raw as Record<string, unknown>;
      } catch {
        return {
          ok: false,
          command,
          state: readCliStatusLineState(pluginRoot, options),
          message: pickLocaleText(loc, '现有 CLI settings.json 含语法错误，已中止写入以防覆盖', 'Existing CLI settings.json contains invalid JSON; aborted to prevent overwrite.')
        };
      }
      // 幂等检查：已是完全相同的配置时无需生成多余 .bak 备份与重写磁盘
      const existingSl = parsed.statusLine;
      if (
        existingSl &&
        typeof existingSl === 'object' &&
        !Array.isArray(existingSl) &&
        (existingSl as Record<string, unknown>).type === 'command' &&
        (existingSl as Record<string, unknown>).command === command
      ) {
        return {
          ok: true,
          command,
          state: readCliStatusLineState(pluginRoot, options),
          message: pickLocaleText(loc, 'agy CLI 状态栏已处于最新接入状态，无需重复写入', 'agy CLI status line is already wired with the latest command.')
        };
      }
      backupPath = `${targetPath}.prism-${Date.now()}.bak`;
      copyFileSync(targetPath, backupPath);
    }

    parsed.statusLine = { type: 'command', command };
    tmp = `${targetPath}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(parsed, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, targetPath);

    return {
      ok: true,
      backupPath,
      command,
      state: readCliStatusLineState(pluginRoot, options),
      message: backupPath
        ? pickLocaleText(loc, '已安全接入 agy CLI 状态栏（原配置已备份至 {path}）', 'Wired agy CLI status line (backup saved to {path}).', undefined, { path: backupPath })
        : pickLocaleText(loc, '已创建 CLI 配置并接入 Agy Prism 状态栏', 'Created CLI settings and wired Agy Prism status line.')
    };
  } catch (err) {
    return {
      ok: false,
      backupPath,
      command,
      state: readCliStatusLineState(pluginRoot, options),
      message: pickLocaleText(loc, '接入失败：{err}', 'Wiring failed: {err}', undefined, { err: err instanceof Error ? err.message : String(err) })
    };
  } finally {
    if (tmp) {
      try { rmSync(tmp, { force: true }); } catch { /* 忽略 */ }
    }
  }
}

/**
 * 精准移除 Prism 接入的 CLI statusLine 配置，100% 保留用户其他 CLI 设置
 */
export function unwireCliStatusLine(
  pluginRoot: string,
  options?: { cliDir?: string; locale?: string }
): { ok: boolean; state: CliStatusLineState; message: string } {
  const loc = options?.locale;
  const cliSettingsPath = resolveCliSettingsPath(options?.cliDir);
  if (!existsSync(cliSettingsPath)) {
    return {
      ok: true,
      state: readCliStatusLineState(pluginRoot, options),
      message: pickLocaleText(loc, 'CLI settings.json 不存在，无需卸载', 'CLI settings.json does not exist; nothing to remove.')
    };
  }

  let tmp = '';
  try {
    const targetPath = resolveWriteTarget(cliSettingsPath);
    const raw = JSON.parse(readFileSync(targetPath, 'utf8'));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return {
        ok: false,
        state: readCliStatusLineState(pluginRoot, options),
        message: pickLocaleText(loc, 'CLI settings.json 顶层须为 JSON 对象，未执行修改', 'CLI settings.json must be a JSON object; no changes made.')
      };
    }
    const parsed = raw as Record<string, unknown>;
    const current =
      typeof parsed.statusLine === 'string'
        ? parsed.statusLine
        : parsed.statusLine && typeof parsed.statusLine === 'object'
          ? String((parsed.statusLine as Record<string, unknown>).command || '')
          : '';
    if (!isPrismStatusLineCommand(current, pluginRoot)) {
      return {
        ok: true,
        state: readCliStatusLineState(pluginRoot, options),
        message: pickLocaleText(loc, '当前 statusLine 非 Prism 接入，未改动原配置', 'Current statusLine is not managed by Prism; kept unchanged.')
      };
    }

    copyFileSync(targetPath, `${targetPath}.prism-unwire-${Date.now()}.bak`);
    delete parsed.statusLine;
    tmp = `${targetPath}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(parsed, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    renameSync(tmp, targetPath);

    return {
      ok: true,
      state: readCliStatusLineState(pluginRoot, options),
      message: pickLocaleText(loc, '已无损移除 Agy Prism CLI 状态栏配置', 'Cleanly removed Agy Prism CLI status line configuration.')
    };
  } catch (err) {
    return {
      ok: false,
      state: readCliStatusLineState(pluginRoot, options),
      message: pickLocaleText(loc, '移除失败：{err}', 'Removal failed: {err}', undefined, { err: String(err) })
    };
  } finally {
    if (tmp) {
      try { rmSync(tmp, { force: true }); } catch { /* 忽略 */ }
    }
  }
}
