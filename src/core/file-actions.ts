// 跨平台本机文件操作与编辑器探测服务（macOS / Windows / Linux 净室原创实现）
// 安全边界：
// 1. 全程使用 execFile / spawn（传参数组或环境变量），严禁 shell 拼接防命令注入；
// 2. Windows 阻止通过默认应用直接执行高危脚本/可执行后缀（.exe/.bat/.cmd/.ps1/.vbs/.lnk/.msi/.reg/.jar）；
// 3. Windows 资源管理器定位启用 windowsVerbatimArguments，确保含空格/逗号路径精准选中目标文件。

import { execFile, spawn, spawnSync } from 'node:child_process';
import { existsSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, extname, join, posix, resolve } from 'node:path';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { mapCrossPlatformPath, type PlatformProbeEnv } from './platform-env.js';

export interface InstalledAppEntry {
  id: string;
  label: string;
  kind: 'editor' | 'terminal';
  execPath: string;
  cliPath?: string;
}

const WINDOWS_DANGEROUS_EXTS = new Set([
  '.exe', '.bat', '.cmd', '.com', '.ps1', '.ps2', '.psm1', '.vbs', '.vbe',
  '.js', '.jse', '.wsf', '.wsh', '.msi', '.msp', '.msix', '.appx', '.msc',
  '.lnk', '.scr', '.pif', '.reg', '.hta', '.cpl', '.jar', '.jnlp', '.sct',
  '.appref-ms', '.library-ms', '.url', '.chm', '.scf', '.iso', '.img', '.vhd', '.vhdx'
]);

const POSIX_DANGEROUS_EXTS = new Set([
  '.app', '.command', '.workflow', '.pkg', '.dmg', '.scpt', '.scptd', '.applescript',
  '.action', '.tool', '.terminal', '.inetloc', '.webloc', '.jar',
  '.sh', '.bash', '.zsh', '.csh', '.ksh', '.desktop', '.appimage', '.run'
]);

function hasPosixDangerousExt(targetPath: string): string | null {
  const stripped = targetPath.replace(/\/+$/, '');
  const ext = extname(stripped).toLowerCase();
  return POSIX_DANGEROUS_EXTS.has(ext) ? ext : null;
}

const BATCH_UNSAFE_RE = /[&|<>^%!`"\r\n]/;

function toPositiveInt(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : undefined;
}

function hasWindowsDangerousExt(targetPath: string): string | null {
  // 剥离 NTFS 尾点与空白，并拒绝盘符以外的 ADS 冒号流
  const stripped = targetPath.replace(/[. ]+$/, '');
  const withoutDrive = stripped.replace(/^[A-Za-z]:/, '');
  if (withoutDrive.includes(':')) return ':ads';
  const ext = extname(stripped).toLowerCase();
  return WINDOWS_DANGEROUS_EXTS.has(ext) ? ext : null;
}

let cachedApps: { ts: number; items: InstalledAppEntry[] } | null = null;

function findFirstExisting(paths: string[]): string | null {
  for (const p of paths) {
    if (p && existsSync(p)) return p;
  }
  return null;
}

/** 自动探测本机已安装的常见编辑器/IDE 与终端（结果缓存 60s） */
export function detectInstalledApps(force = false): InstalledAppEntry[] {
  const now = Date.now();
  if (!force && cachedApps && now - cachedApps.ts < 60_000) {
    return cachedApps.items;
  }

  const out: InstalledAppEntry[] = [];
  const home = homedir();

  if (process.platform === 'darwin') {
    const appRoots = ['/Applications', join(home, 'Applications')];
    const macSpecs: Array<{
      id: string;
      label: string;
      kind: 'editor' | 'terminal';
      bundle: string;
      cliRel?: string;
    }> = [
      { id: 'vscode', label: 'Visual Studio Code', kind: 'editor', bundle: 'Visual Studio Code.app', cliRel: 'Contents/Resources/app/bin/code' },
      { id: 'vscode-insiders', label: 'VS Code Insiders', kind: 'editor', bundle: 'Visual Studio Code - Insiders.app', cliRel: 'Contents/Resources/app/bin/code' },
      { id: 'cursor', label: 'Cursor', kind: 'editor', bundle: 'Cursor.app', cliRel: 'Contents/Resources/app/bin/cursor' },
      { id: 'windsurf', label: 'Windsurf', kind: 'editor', bundle: 'Windsurf.app', cliRel: 'Contents/Resources/app/bin/windsurf' },
      { id: 'trae', label: 'Trae', kind: 'editor', bundle: 'Trae.app', cliRel: 'Contents/Resources/app/bin/trae' },
      { id: 'zed', label: 'Zed', kind: 'editor', bundle: 'Zed.app', cliRel: 'Contents/MacOS/cli' },
      { id: 'sublime', label: 'Sublime Text', kind: 'editor', bundle: 'Sublime Text.app', cliRel: 'Contents/SharedSupport/bin/subl' },
      { id: 'idea', label: 'IntelliJ IDEA', kind: 'editor', bundle: 'IntelliJ IDEA.app', cliRel: 'Contents/MacOS/idea' },
      { id: 'webstorm', label: 'WebStorm', kind: 'editor', bundle: 'WebStorm.app', cliRel: 'Contents/MacOS/webstorm' },
      { id: 'pycharm', label: 'PyCharm', kind: 'editor', bundle: 'PyCharm.app', cliRel: 'Contents/MacOS/pycharm' },
      { id: 'goland', label: 'GoLand', kind: 'editor', bundle: 'GoLand.app', cliRel: 'Contents/MacOS/goland' },
      { id: 'xcode', label: 'Xcode', kind: 'editor', bundle: 'Xcode.app' },
      { id: 'iterm', label: 'iTerm', kind: 'terminal', bundle: 'iTerm.app' },
      { id: 'warp', label: 'Warp', kind: 'terminal', bundle: 'Warp.app' },
      { id: 'ghostty', label: 'Ghostty', kind: 'terminal', bundle: 'Ghostty.app' },
      { id: 'terminal', label: '终端 (Terminal)', kind: 'terminal', bundle: 'Utilities/Terminal.app' }
    ];

    for (const sp of macSpecs) {
      const candidates = sp.bundle.startsWith('Utilities/')
        ? [`/System/Applications/${sp.bundle}`, `/Applications/${sp.bundle}`]
        : appRoots.map((root) => join(root, sp.bundle));
      const appPath = findFirstExisting(candidates);
      if (!appPath) continue;
      const cliPath = sp.cliRel && existsSync(join(appPath, sp.cliRel)) ? join(appPath, sp.cliRel) : undefined;
      out.push({ id: sp.id, label: sp.label, kind: sp.kind, execPath: appPath, cliPath });
    }
  } else if (process.platform === 'win32') {
    const localApp = process.env.LOCALAPPDATA || join(home, 'AppData', 'Local');
    const progFiles = process.env.ProgramFiles || 'C:\\Program Files';
    const progFiles86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

    const winSpecs: Array<{ id: string; label: string; kind: 'editor' | 'terminal'; paths: string[] }> = [
      {
        id: 'vscode',
        label: 'Visual Studio Code',
        kind: 'editor',
        paths: [
          join(localApp, 'Programs', 'Microsoft VS Code', 'bin', 'code.cmd'),
          join(progFiles, 'Microsoft VS Code', 'bin', 'code.cmd')
        ]
      },
      {
        id: 'cursor',
        label: 'Cursor',
        kind: 'editor',
        paths: [join(localApp, 'Programs', 'cursor', 'resources', 'app', 'bin', 'cursor.cmd')]
      },
      {
        id: 'windsurf',
        label: 'Windsurf',
        kind: 'editor',
        paths: [join(localApp, 'Programs', 'Windsurf', 'bin', 'windsurf.cmd')]
      },
      {
        id: 'notepadpp',
        label: 'Notepad++',
        kind: 'editor',
        paths: [join(progFiles, 'Notepad++', 'notepad++.exe'), join(progFiles86, 'Notepad++', 'notepad++.exe')]
      },
      {
        id: 'sublime',
        label: 'Sublime Text',
        kind: 'editor',
        paths: [join(progFiles, 'Sublime Text', 'subl.exe'), join(progFiles, 'Sublime Text 3', 'subl.exe')]
      },
      {
        id: 'wt',
        label: 'Windows Terminal',
        kind: 'terminal',
        paths: [join(localApp, 'Microsoft', 'WindowsApps', 'wt.exe')]
      },
      {
        id: 'git-bash',
        label: 'Git Bash',
        kind: 'terminal',
        paths: [join(progFiles, 'Git', 'git-bash.exe')]
      }
    ];
    for (const sp of winSpecs) {
      const hit = findFirstExisting(sp.paths);
      if (hit) {
        out.push({ id: sp.id, label: sp.label, kind: sp.kind, execPath: hit, cliPath: hit });
      }
    }
  } else {
    const linuxSpecs: Array<{ id: string; label: string; kind: 'editor' | 'terminal'; paths: string[] }> = [
      { id: 'vscode', label: 'Visual Studio Code', kind: 'editor', paths: ['/usr/bin/code', '/usr/local/bin/code'] },
      { id: 'cursor', label: 'Cursor', kind: 'editor', paths: ['/usr/bin/cursor', '/usr/local/bin/cursor'] },
      { id: 'zed', label: 'Zed', kind: 'editor', paths: ['/usr/bin/zed', join(home, '.local/bin/zed')] }
    ];
    for (const sp of linuxSpecs) {
      const hit = findFirstExisting(sp.paths);
      if (hit) out.push({ id: sp.id, label: sp.label, kind: sp.kind, execPath: hit, cliPath: hit });
    }
  }

  cachedApps = { ts: now, items: out };
  return out;
}

/** 清洗从 data-uri / file:// / 路径文本解析出的本机路径与行号 */
export function normalizeLocalFilePath(rawPath: string, probe?: PlatformProbeEnv): { path: string; line?: number; col?: number } {
  if (rawPath.includes('\0')) return { path: rawPath };
  let s = rawPath.trim();
  let line: number | undefined;
  let col: number | undefined;

  // 提取常见 #L123-L145 / #L123C4 / #L123:4 / #123 锚点
  const hashIdx = s.lastIndexOf('#');
  if (hashIdx > 0) {
    const frag = s.slice(hashIdx + 1);
    const m = frag.match(/^L?(\d+)(?:(?:C|:)(\d+))?(?:-L?\d+)?$/i);
    if (m) {
      line = Number.parseInt(m[1], 10);
      if (m[2]) col = Number.parseInt(m[2], 10);
      s = s.slice(0, hashIdx);
    }
  }

  if (/^file:\/\//i.test(s)) {
    s = s.replace(/^file:\/\//i, '');
    try {
      s = decodeURIComponent(s);
    } catch {
      // 保留原字符串
    }
    if (/^localhost\//i.test(s)) {
      s = s.slice('localhost'.length);
    }
    // 兼容标准三斜杠 file:///C:/foo 与 Windows 双斜杠 file://C:/foo，防止把盘符误拼为 UNC 路径 \\C:\foo
    if (/^\/?[A-Za-z]:[\\/]/.test(s)) {
      s = s.replace(/^\//, '').replace(/\//g, '\\');
    } else if ((probe?.platform ?? process.platform) === 'win32' && !s.startsWith('/') && /^[^/\\]+\/[^/\\]+/.test(s)) {
      s = `\\\\${s.replace(/\//g, '\\')}`;
    } else if ((probe?.platform ?? process.platform) === 'win32' && s.startsWith('//')) {
      s = `\\\\${s.slice(2).replace(/\//g, '\\')}`;
    }
  }

  // 先保留既有锚点与 file URI 解析，再映射 WSL/SSH 路径；不把其他发行版 URI 误当成本地相对路径。
  s = mapCrossPlatformPath(s, probe);
  if (s.includes('\0') || s.startsWith('vscode-remote://')) return { path: s, line, col };

  // Windows 绝对盘符/UNC 路径直接保留，POSIX 绝对路径用 posix.normalize 保留跨平台形态，其余路径走本机 resolve
  const normalized =
    /^[A-Za-z]:[\\/]/.test(s) || s.startsWith('\\\\')
      ? s
      : s.startsWith('/')
        ? posix.normalize(s)
        : resolve(s);
  return { path: normalized, line, col };
}

function spawnDetached(bin: string, args: string[], opts?: { windowsVerbatimArguments?: boolean; cwd?: string }): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolvePromise) => {
    let settled = false;
    const finish = (res: { ok: boolean; error?: string }) => {
      if (settled) return;
      settled = true;
      resolvePromise(res);
    };
    try {
      const child = spawn(bin, args, {
        detached: true,
        stdio: 'ignore',
        cwd: opts?.cwd,
        windowsVerbatimArguments: opts?.windowsVerbatimArguments,
        windowsHide: true
      });
      child.once('error', (err) => finish({ ok: false, error: err.message }));
      child.once('spawn', () => {
        child.unref();
        finish({ ok: true });
      });
    } catch (err) {
      finish({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });
}

export interface FileActionRequest {
  filePath: string;
  action: 'default' | 'reveal' | 'open_with' | 'copy_file';
  appId?: string;
  line?: number;
  col?: number;
  locale?: string;
}

/** 执行跨平台本地文件动作：默认打开 / 在 Finder 或资源管理器中显示 / 指定编辑器或终端打开 / 复制文件对象 */
export async function executeLocalFileAction(req: FileActionRequest): Promise<{ ok: boolean; message: string }> {
  const loc = req.locale;
  const parsed = normalizeLocalFilePath(req.filePath);
  const targetPath = parsed.path;
  const line = toPositiveInt(req.line) ?? toPositiveInt(parsed.line);
  const col = toPositiveInt(req.col) ?? toPositiveInt(parsed.col);

  if (!existsSync(targetPath)) {
    return { ok: false, message: pickLocaleText(loc, '路径不存在：{path}', 'Path does not exist: {path}', undefined, { path: targetPath }) };
  }

  let isDir = false;
  try {
    isDir = statSync(targetPath).isDirectory();
  } catch {
    // 忽略
  }
  const folderDir = isDir ? targetPath : dirname(targetPath);

  // 1. 复制真实文件实体到系统剪贴板
  if (req.action === 'copy_file') {
    if (process.platform === 'darwin') {
      return new Promise((resolvePromise) => {
        execFile(
          'osascript',
          ['-e', 'set the clipboard to POSIX file (system attribute "AGY_COPY_FILE_PATH")'],
          { env: { ...process.env, AGY_COPY_FILE_PATH: targetPath }, timeout: 5000 },
          (err) => {
            if (err) resolvePromise({ ok: false, message: pickLocaleText(loc, '复制文件失败：{err}', 'Failed to copy file: {err}', undefined, { err: err.message }) });
            else resolvePromise({ ok: true, message: pickLocaleText(loc, '已复制文件到剪贴板', 'File copied to clipboard') });
          }
        );
      });
    }
    if (process.platform === 'win32') {
      return new Promise((resolvePromise) => {
        execFile(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-Command', 'Set-Clipboard -LiteralPath $env:AGY_COPY_FILE_PATH'],
          { env: { ...process.env, AGY_COPY_FILE_PATH: targetPath }, windowsHide: true, timeout: 6000 },
          (err) => {
            if (err) resolvePromise({ ok: false, message: pickLocaleText(loc, '复制文件失败：{err}', 'Failed to copy file: {err}', undefined, { err: err.message }) });
            else resolvePromise({ ok: true, message: pickLocaleText(loc, '已复制文件到剪贴板', 'File copied to clipboard') });
          }
        );
      });
    }
    return { ok: false, message: pickLocaleText(loc, '当前平台暂不支持复制文件对象，请使用复制路径', 'Copying file objects is not supported on this platform; copy the path instead.') };
  }

  // 2. 在 Finder / 文件资源管理器中定位并选中
  if (req.action === 'reveal') {
    if (process.platform === 'darwin') {
      const r = await spawnDetached('open', ['-R', targetPath]);
      return r.ok
        ? { ok: true, message: pickLocaleText(loc, '已在 Finder 中显示', 'Revealed in Finder') }
        : { ok: false, message: r.error || pickLocaleText(loc, '打开 Finder 失败', 'Failed to open Finder') };
    }
    if (process.platform === 'win32') {
      const isDriveRoot = /^[A-Za-z]:\\?$/.test(targetPath);
      const args = isDriveRoot ? [targetPath] : [`/select,"${targetPath.replace(/"/g, '')}"`];
      const r = await spawnDetached('explorer.exe', args, { windowsVerbatimArguments: !isDriveRoot });
      return r.ok
        ? { ok: true, message: pickLocaleText(loc, '已在资源管理器中显示', 'Revealed in Explorer') }
        : { ok: false, message: r.error || pickLocaleText(loc, '打开资源管理器失败', 'Failed to open Explorer') };
    }
    const r = await spawnDetached('xdg-open', [folderDir]);
    return r.ok
      ? { ok: true, message: pickLocaleText(loc, '已打开所在文件夹', 'Opened containing folder') }
      : { ok: false, message: r.error || pickLocaleText(loc, '打开文件夹失败', 'Failed to open folder') };
  }

  // 3. 用默认应用打开（同时校验字面路径与 realpathSync 防软链伪装，并在 POSIX 拦截带 +x 可执行权限位的非目录文件）
  if (req.action === 'default') {
    let realTargetPath = targetPath;
    try {
      realTargetPath = realpathSync(targetPath);
    } catch {
      return { ok: false, message: pickLocaleText(loc, '路径不存在：{path}', 'Path does not exist: {path}', undefined, { path: targetPath }) };
    }
    let realStat: ReturnType<typeof statSync> | null = null;
    try {
      realStat = statSync(realTargetPath);
    } catch {
      realStat = null;
    }
    const realIsDir = realStat ? realStat.isDirectory() : isDir;
    if (process.platform === 'win32') {
      if (!realIsDir) {
        const danger = hasWindowsDangerousExt(targetPath) || hasWindowsDangerousExt(realTargetPath);
        if (danger) {
          return {
            ok: false,
            message: pickLocaleText(
              loc,
              '安全拦截：禁止以默认方式直接运行 {ext} 文件，请改用编辑器打开',
              'Security block: refusing to run {ext} file directly; open with an editor instead.',
              undefined,
              { ext: danger }
            )
          };
        }
      }
      const r = await spawnDetached('explorer.exe', [targetPath]);
      return r.ok
        ? { ok: true, message: pickLocaleText(loc, '已用默认应用打开', 'Opened with default app') }
        : { ok: false, message: r.error || pickLocaleText(loc, '默认应用打开失败', 'Failed to open with default app') };
    }
    const posixDanger = hasPosixDangerousExt(targetPath) || hasPosixDangerousExt(realTargetPath);
    if (posixDanger) {
      return {
        ok: false,
        message: pickLocaleText(
          loc,
          '安全拦截：禁止以默认方式直接运行 {ext} 文件，请改用编辑器或访达打开',
          'Security block: refusing to run {ext} file directly; open with an editor or Finder instead.',
          undefined,
          { ext: posixDanger }
        )
      };
    }
    if (!realIsDir && realStat && (realStat.mode & 0o111) !== 0) {
      return {
        ok: false,
        message: pickLocaleText(
          loc,
          '安全拦截：禁止以默认方式直接运行带可执行权限的文件，请改用编辑器打开',
          'Security block: refusing to run executable file directly; open with an editor instead.'
        )
      };
    }
    if (process.platform === 'darwin') {
      const r = await spawnDetached('open', [targetPath]);
      return r.ok
        ? { ok: true, message: pickLocaleText(loc, '已用默认应用打开', 'Opened with default app') }
        : { ok: false, message: r.error || pickLocaleText(loc, '默认应用打开失败', 'Failed to open with default app') };
    }
    const r = await spawnDetached('xdg-open', [targetPath]);
    return r.ok
      ? { ok: true, message: pickLocaleText(loc, '已用默认应用打开', 'Opened with default app') }
      : { ok: false, message: r.error || pickLocaleText(loc, '默认应用打开失败', 'Failed to open with default app') };
  }

  // 4. 指定编辑器或终端打开（支持行号跳转）
  if (req.action === 'open_with' && req.appId) {
    const apps = detectInstalledApps();
    const app = apps.find((a) => a.id === req.appId);
    if (!app) return { ok: false, message: pickLocaleText(loc, '未找到应用：{id}', 'App not found: {id}', undefined, { id: req.appId }) };

    const openedWithApp = pickLocaleText(loc, '已用 {app} 打开', 'Opened with {app}', undefined, { app: app.label });
    const openFailed = pickLocaleText(loc, '打开失败', 'Failed to open');

    if (app.kind === 'terminal') {
      const openedDir = pickLocaleText(loc, '已在 {app} 中打开目录', 'Opened directory in {app}', undefined, { app: app.label });
      const termFailed = pickLocaleText(loc, '打开终端失败', 'Failed to open terminal');
      if (process.platform === 'darwin') {
        const r = await spawnDetached('open', ['-a', app.execPath, folderDir]);
        return r.ok ? { ok: true, message: openedDir } : { ok: false, message: r.error || termFailed };
      }
      if (process.platform === 'win32') {
        const args = app.id === 'wt' ? ['-d', folderDir] : [`--cd=${folderDir}`];
        const r = await spawnDetached(app.execPath, args);
        return r.ok ? { ok: true, message: openedDir } : { ok: false, message: r.error || termFailed };
      }
      return { ok: false, message: pickLocaleText(loc, '暂不支持在此平台拉起该终端', 'Launching this terminal is not supported on this platform') };
    }

    // 编辑器：优先走 CLI 以支持精准跳转到 #L<行>
    const lineTarget = line && !isDir ? `${targetPath}:${line}${col ? `:${col}` : ''}` : targetPath;
    if (app.cliPath) {
      if (process.platform === 'win32' && app.cliPath.toLowerCase().endsWith('.cmd')) {
        if (
          BATCH_UNSAFE_RE.test(targetPath) ||
          BATCH_UNSAFE_RE.test(app.cliPath) ||
          targetPath.endsWith('\\') ||
          app.cliPath.endsWith('\\')
        ) {
          return { ok: false, message: pickLocaleText(loc, '路径含特殊字符，无法通过批处理启动器打开', 'Path contains unsafe characters for batch launcher') };
        }
        // cmd.exe /s /c 会剥离首尾一对引号，因此在最外层额外包裹一层双引号保护含空格的 cliPath 与目标路径
        const inner = line && !isDir ? `"${app.cliPath}" -g "${lineTarget}"` : `"${app.cliPath}" "${targetPath}"`;
        const args = ['/d', '/s', '/c', `"${inner}"`];
        const r = await spawnDetached('cmd.exe', args, { windowsVerbatimArguments: true });
        return r.ok ? { ok: true, message: openedWithApp } : { ok: false, message: r.error || openFailed };
      }

      if (['vscode', 'vscode-insiders', 'cursor', 'windsurf', 'trae'].includes(app.id)) {
        const args = line && !isDir ? ['-g', lineTarget] : [targetPath];
        const r = await spawnDetached(app.cliPath, args);
        return r.ok ? { ok: true, message: openedWithApp } : { ok: false, message: r.error || openFailed };
      }
      if (app.id === 'zed' || app.id === 'sublime') {
        const r = await spawnDetached(app.cliPath, [lineTarget]);
        return r.ok ? { ok: true, message: openedWithApp } : { ok: false, message: r.error || openFailed };
      }
      if (['idea', 'webstorm', 'pycharm', 'goland'].includes(app.id)) {
        const args = line && !isDir ? ['--line', String(line), targetPath] : [targetPath];
        const r = await spawnDetached(app.cliPath, args);
        return r.ok ? { ok: true, message: openedWithApp } : { ok: false, message: r.error || openFailed };
      }
    }

    if (process.platform === 'darwin') {
      const r = await spawnDetached('open', ['-a', app.execPath, targetPath]);
      return r.ok ? { ok: true, message: openedWithApp } : { ok: false, message: r.error || openFailed };
    }
    const r = await spawnDetached(app.execPath, [targetPath]);
    return r.ok ? { ok: true, message: openedWithApp } : { ok: false, message: r.error || openFailed };
  }

  return { ok: false, message: pickLocaleText(loc, '不支持的文件操作', 'Unsupported file action') };
}

/** 跨平台写入纯文本到系统剪贴板（用于受限 webview/iframe 内 navigator.clipboard 被拦截时的原生复制） */
export function copyTextToSystemClipboard(text: string, locale?: string): { ok: boolean; message: string } {
  if (typeof text !== 'string' || !text) {
    return { ok: false, message: pickLocaleText(locale, '复制内容不能为空', 'Clipboard content cannot be empty') };
  }
  if (Buffer.byteLength(text, 'utf8') > 2 * 1024 * 1024) {
    return { ok: false, message: pickLocaleText(locale, '复制内容超过 2 MB 上限', 'Clipboard content exceeds the 2 MB limit') };
  }
  const copiedMsg = pickLocaleText(locale, '已复制到系统剪贴板', 'Copied to system clipboard');
  if (process.platform === 'darwin') {
    const res = spawnSync('pbcopy', [], { input: text, encoding: 'utf8', timeout: 5000 });
    return !res.error && res.status === 0
      ? { ok: true, message: copiedMsg }
      : { ok: false, message: res.error?.message || pickLocaleText(locale, '调用 pbcopy 失败', 'Failed to invoke pbcopy') };
  }
  if (process.platform === 'win32') {
    const res = spawnSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '[Console]::InputEncoding = [Text.UTF8Encoding]::new($false); Set-Clipboard -Value ([Console]::In.ReadToEnd())'
      ],
      { input: text, encoding: 'utf8', windowsHide: true, timeout: 6000 }
    );
    return !res.error && res.status === 0
      ? { ok: true, message: copiedMsg }
      : { ok: false, message: res.error?.message || pickLocaleText(locale, '调用 Set-Clipboard 失败', 'Failed to invoke Set-Clipboard') };
  }
  for (const [cmd, args] of [
    ['wl-copy', []],
    ['xclip', ['-selection', 'clipboard']],
    ['xsel', ['--clipboard', '--input']]
  ] as const) {
    const res = spawnSync(cmd, args, { input: text, encoding: 'utf8', timeout: 5000 });
    if (!res.error && res.status === 0) {
      return { ok: true, message: copiedMsg };
    }
  }
  return { ok: false, message: pickLocaleText(locale, '当前系统未检测到可用的剪贴板工具（wl-copy / xclip / xsel）', 'No clipboard utility found (wl-copy / xclip / xsel)') };
}

/** 校验待打开的外部项目链接仅指向白名单 GitHub 仓库路径，防止任意协议、非默认端口、控制符或开放跳转 */
export function isAllowedRepoExternalUrl(rawUrl: string, repoBaseUrl = 'https://github.com/superzzz123/agy-prism-suite'): boolean {
  if (typeof rawUrl !== 'string' || /[\x00-\x1f\x7f\\]/.test(rawUrl)) return false;
  try {
    const target = new URL(rawUrl.trim());
    const base = new URL(repoBaseUrl.trim().replace(/\/+$/, '').replace(/\.git$/i, ''));
    if (target.protocol !== 'https:' || base.protocol !== 'https:') return false;
    if (target.hostname.toLowerCase() !== base.hostname.toLowerCase()) return false;
    if (target.port !== base.port) return false;
    if (target.username || target.password) return false;
    const basePath = base.pathname.replace(/\/+$/, '').toLowerCase();
    const targetPath = target.pathname.replace(/\/+$/, '').toLowerCase();
    return targetPath === basePath || targetPath.startsWith(`${basePath}/`);
  } catch {
    return false;
  }
}

/** 跨平台调用系统默认浏览器打开经过白名单校验的 HTTPS 链接（严禁 shell 拼接，并透传规范化 URL） */
export async function openExternalUrl(
  rawUrl: string,
  repoBaseUrl = 'https://github.com/superzzz123/agy-prism-suite',
  locale?: string
): Promise<{ ok: boolean; message: string; url?: string }> {
  const cleaned = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!isAllowedRepoExternalUrl(cleaned, repoBaseUrl)) {
    return { ok: false, message: pickLocaleText(locale, '安全拦截：仅允许打开当前项目官方 GitHub 仓库链接', 'Security block: only official GitHub repository links are allowed') };
  }
  const normalizedUrl = new URL(cleaned).toString();
  const okMsg = pickLocaleText(locale, '已在浏览器中打开链接', 'Opened link in browser');
  const failMsg = pickLocaleText(locale, '打开浏览器失败', 'Failed to open browser');
  if (process.platform === 'darwin') {
    const r = await spawnDetached('open', [normalizedUrl]);
    return r.ok ? { ok: true, message: okMsg, url: normalizedUrl } : { ok: false, message: r.error || failMsg };
  }
  if (process.platform === 'win32') {
    // 使用 rundll32 url.dll 直接拉起默认浏览器，避免 cmd.exe /c start 带来的元字符注入风险
    const r = await spawnDetached('rundll32.exe', ['url.dll,FileProtocolHandler', normalizedUrl]);
    return r.ok ? { ok: true, message: okMsg, url: normalizedUrl } : { ok: false, message: r.error || failMsg };
  }
  const r = await spawnDetached('xdg-open', [normalizedUrl]);
  return r.ok ? { ok: true, message: okMsg, url: normalizedUrl } : { ok: false, message: r.error || failMsg };
}
