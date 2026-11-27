// 跨平台本机文件操作与编辑器探测服务（macOS / Windows / Linux 净室原创实现）
// 安全边界：
// 1. 全程使用 execFile / spawn（传参数组或环境变量），严禁 shell 拼接防命令注入；
// 2. Windows 阻止通过默认应用直接执行高危脚本/可执行后缀（.exe/.bat/.cmd/.ps1/.vbs/.lnk/.msi/.reg/.jar）；
// 3. Windows 资源管理器定位启用 windowsVerbatimArguments，确保含空格/逗号路径精准选中目标文件。

import { execFile, spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, extname, join, posix, resolve } from 'node:path';

export interface InstalledAppEntry {
  id: string;
  label: string;
  kind: 'editor' | 'terminal';
  execPath: string;
  cliPath?: string;
}

const WINDOWS_DANGEROUS_EXTS = new Set([
  '.exe', '.bat', '.cmd', '.com', '.ps1', '.psm1', '.vbs', '.vbe',
  '.js', '.jse', '.wsf', '.wsh', '.msi', '.msp', '.lnk', '.scr',
  '.pif', '.reg', '.hta', '.cpl', '.jar', '.appref-ms'
]);

const BATCH_UNSAFE_RE = /[&|<>^%!`"\r\n]/;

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
export function normalizeLocalFilePath(rawPath: string): { path: string; line?: number; col?: number } {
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

  if (s.startsWith('file://')) {
    s = s.replace(/^file:\/\//i, '');
    try {
      s = decodeURIComponent(s);
    } catch {
      // 保留原字符串
    }
    // Windows 盘符路径 file:///C:/foo -> C:\foo
    if (/^\/[A-Za-z]:\//.test(s)) {
      s = s.slice(1).replace(/\//g, '\\');
    } else if (process.platform === 'win32' && s.startsWith('//')) {
      s = `\\\\${s.slice(2).replace(/\//g, '\\')}`;
    }
  }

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
    try {
      const child = spawn(bin, args, {
        detached: true,
        stdio: 'ignore',
        cwd: opts?.cwd,
        windowsVerbatimArguments: opts?.windowsVerbatimArguments,
        windowsHide: true
      });
      child.on('error', (err) => resolvePromise({ ok: false, error: err.message }));
      child.unref();
      resolvePromise({ ok: true });
    } catch (err) {
      resolvePromise({ ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  });
}

export interface FileActionRequest {
  filePath: string;
  action: 'default' | 'reveal' | 'open_with' | 'copy_file';
  appId?: string;
  line?: number;
  col?: number;
}

/** 执行跨平台本地文件动作：默认打开 / 在 Finder 或资源管理器中显示 / 指定编辑器或终端打开 / 复制文件对象 */
export async function executeLocalFileAction(req: FileActionRequest): Promise<{ ok: boolean; message: string }> {
  const parsed = normalizeLocalFilePath(req.filePath);
  const targetPath = parsed.path;
  const line = req.line ?? parsed.line;
  const col = req.col ?? parsed.col;

  if (!existsSync(targetPath)) {
    return { ok: false, message: `路径不存在：${targetPath}` };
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
            if (err) resolvePromise({ ok: false, message: `复制文件失败：${err.message}` });
            else resolvePromise({ ok: true, message: '已复制文件到剪贴板' });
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
            if (err) resolvePromise({ ok: false, message: `复制文件失败：${err.message}` });
            else resolvePromise({ ok: true, message: '已复制文件到剪贴板' });
          }
        );
      });
    }
    return { ok: false, message: '当前平台暂不支持复制文件对象，请使用复制路径' };
  }

  // 2. 在 Finder / 文件资源管理器中定位并选中
  if (req.action === 'reveal') {
    if (process.platform === 'darwin') {
      const r = await spawnDetached('open', ['-R', targetPath]);
      return r.ok ? { ok: true, message: '已在 Finder 中显示' } : { ok: false, message: r.error || '打开 Finder 失败' };
    }
    if (process.platform === 'win32') {
      const isDriveRoot = /^[A-Za-z]:\\?$/.test(targetPath);
      const args = isDriveRoot ? [targetPath] : [`/select,"${targetPath.replace(/"/g, '')}"`];
      const r = await spawnDetached('explorer.exe', args, { windowsVerbatimArguments: !isDriveRoot });
      return r.ok ? { ok: true, message: '已在资源管理器中显示' } : { ok: false, message: r.error || '打开资源管理器失败' };
    }
    const r = await spawnDetached('xdg-open', [folderDir]);
    return r.ok ? { ok: true, message: '已打开所在文件夹' } : { ok: false, message: r.error || '打开文件夹失败' };
  }

  // 3. 用默认应用打开（Windows 拦截高危可执行文件防误运行）
  if (req.action === 'default') {
    if (process.platform === 'win32' && !isDir) {
      const ext = extname(targetPath).toLowerCase();
      if (WINDOWS_DANGEROUS_EXTS.has(ext)) {
        return { ok: false, message: `安全拦截：禁止以默认方式直接运行 ${ext} 文件，请改用编辑器打开` };
      }
      const r = await spawnDetached('explorer.exe', [targetPath]);
      return r.ok ? { ok: true, message: '已用默认应用打开' } : { ok: false, message: r.error || '默认应用打开失败' };
    }
    if (process.platform === 'darwin') {
      const r = await spawnDetached('open', [targetPath]);
      return r.ok ? { ok: true, message: '已用默认应用打开' } : { ok: false, message: r.error || '默认应用打开失败' };
    }
    const r = await spawnDetached('xdg-open', [targetPath]);
    return r.ok ? { ok: true, message: '已用默认应用打开' } : { ok: false, message: r.error || '默认应用打开失败' };
  }

  // 4. 指定编辑器或终端打开（支持行号跳转）
  if (req.action === 'open_with' && req.appId) {
    const apps = detectInstalledApps();
    const app = apps.find((a) => a.id === req.appId);
    if (!app) return { ok: false, message: `未找到应用：${req.appId}` };

    if (app.kind === 'terminal') {
      if (process.platform === 'darwin') {
        const r = await spawnDetached('open', ['-a', app.execPath, folderDir]);
        return r.ok ? { ok: true, message: `已在 ${app.label} 中打开目录` } : { ok: false, message: r.error || '打开终端失败' };
      }
      if (process.platform === 'win32') {
        const args = app.id === 'wt' ? ['-d', folderDir] : [`--cd=${folderDir}`];
        const r = await spawnDetached(app.execPath, args);
        return r.ok ? { ok: true, message: `已在 ${app.label} 中打开目录` } : { ok: false, message: r.error || '打开终端失败' };
      }
      return { ok: false, message: '暂不支持在此平台拉起该终端' };
    }

    // 编辑器：优先走 CLI 以支持精准跳转到 #L<行>
    const lineTarget = line && !isDir ? `${targetPath}:${line}${col ? `:${col}` : ''}` : targetPath;
    if (app.cliPath) {
      if (process.platform === 'win32' && app.cliPath.toLowerCase().endsWith('.cmd')) {
        if (BATCH_UNSAFE_RE.test(targetPath)) {
          return { ok: false, message: '路径含特殊字符，无法通过批处理启动器打开' };
        }
        const args = line && !isDir ? ['/d', '/s', '/c', `"${app.cliPath}" -g "${lineTarget}"`] : ['/d', '/s', '/c', `"${app.cliPath}" "${targetPath}"`];
        const r = await spawnDetached('cmd.exe', args, { windowsVerbatimArguments: true });
        return r.ok ? { ok: true, message: `已用 ${app.label} 打开` } : { ok: false, message: r.error || '打开失败' };
      }

      if (['vscode', 'vscode-insiders', 'cursor', 'windsurf', 'trae'].includes(app.id)) {
        const args = line && !isDir ? ['-g', lineTarget] : [targetPath];
        const r = await spawnDetached(app.cliPath, args);
        return r.ok ? { ok: true, message: `已用 ${app.label} 打开` } : { ok: false, message: r.error || '打开失败' };
      }
      if (app.id === 'zed' || app.id === 'sublime') {
        const r = await spawnDetached(app.cliPath, [lineTarget]);
        return r.ok ? { ok: true, message: `已用 ${app.label} 打开` } : { ok: false, message: r.error || '打开失败' };
      }
      if (['idea', 'webstorm', 'pycharm', 'goland'].includes(app.id)) {
        const args = line && !isDir ? ['--line', String(line), targetPath] : [targetPath];
        const r = await spawnDetached(app.cliPath, args);
        return r.ok ? { ok: true, message: `已用 ${app.label} 打开` } : { ok: false, message: r.error || '打开失败' };
      }
    }

    if (process.platform === 'darwin') {
      const r = await spawnDetached('open', ['-a', app.execPath, targetPath]);
      return r.ok ? { ok: true, message: `已用 ${app.label} 打开` } : { ok: false, message: r.error || '打开失败' };
    }
    const r = await spawnDetached(app.execPath, [targetPath]);
    return r.ok ? { ok: true, message: `已用 ${app.label} 打开` } : { ok: false, message: r.error || '打开失败' };
  }

  return { ok: false, message: '不支持的文件操作' };
}
