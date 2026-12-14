#!/usr/bin/env node
// Agy Prism Suite 一键打包与正式发版脚本（纯 Node 22，零外部依赖）
// 功能：
// 1. --pack-only：构建（可选）并将运行时白名单文件打包为 .tar.gz + .zip + SHA256SUMS.txt + RELEASE_NOTES.md 输出至 release/；
// 2. 完整发版：校验 semver 与 CHANGELOG.md [Unreleased] 非空 -> 同步 package.json / plugin.json / app.ts 版本 -> 归档 CHANGELOG ->
//    执行 build + typecheck + test:compliance + test -> 生成运行时发布包与校验和 -> 可选 --tag / --push。

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  archiveUnreleasedSection,
  extractVersionNotes,
  normalizeVersion,
  validateChangelog
} from './changelog.mjs';
import { enforceOwnerOnlyMode, shouldIncludeRuntimeEntry } from './runtime-filter.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const defaultRootDir = resolve(__dirname, '..');

export const PLUGIN_NAME = 'agy-prism-suite';

export const RELEASE_RUNTIME_FILES = [
  'plugin.json',
  'mcp_config.json',
  'hooks.json',
  'package.json',
  'LICENSE',
  'README.md',
  'README_EN.md',
  'CHANGELOG.md'
];

export const RELEASE_RUNTIME_DIRS = ['assets', 'dist', 'rules', 'sidecars', 'vendor'];

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function atomicWrite(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, content, 'utf8');
  renameSync(tmp, filePath);
}

export function bumpSemver(currentVersion, spec) {
  const cleanSpec = String(spec || '').trim();
  const explicit = normalizeVersion(cleanSpec);
  if (explicit) return explicit;

  const base = normalizeVersion(currentVersion);
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(base);
  if (!m) throw new Error(`当前版本号格式无法递增：${currentVersion}`);
  const major = Number(m[1]);
  const minor = Number(m[2]);
  const patch = Number(m[3]);
  if (cleanSpec === 'major') return `${major + 1}.0.0`;
  if (cleanSpec === 'minor') return `${major}.${minor + 1}.0`;
  if (cleanSpec === 'patch') return `${major}.${minor}.${patch + 1}`;
  throw new Error(`无效的版本参数：${spec}（请传如 0.4.0，或 patch / minor / major）`);
}

/** 同步更新 package.json、plugin.json 与 src/app-ui/app.ts 中的版本号 */
export function syncVersionFiles(rootDir, nextVersion) {
  const norm = normalizeVersion(nextVersion);
  if (!norm) throw new Error(`非法版本号：${nextVersion}`);

  const pkgPath = join(rootDir, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  pkg.version = norm;
  atomicWrite(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);

  const manifestPath = join(rootDir, 'plugin.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.version = norm;
  atomicWrite(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const appTsPath = join(rootDir, 'src', 'app-ui', 'app.ts');
  if (existsSync(appTsPath)) {
    const appSrc = readFileSync(appTsPath, 'utf8');
    const appVerRe = /(new App\(\{\s*name:\s*'Agy Prism Suite',\s*version:\s*')([^']+)('\s*\})/;
    if (!appVerRe.test(appSrc)) {
      throw new Error('未在 src/app-ui/app.ts 中匹配到 App 版本声明，已中止版本同步');
    }
    const updatedApp = appSrc.replace(appVerRe, `$1${norm}$3`);
    if (updatedApp !== appSrc) {
      atomicWrite(appTsPath, updatedApp);
    }
  }
}

function tryCreateZipArchive(stageParentDir, folderName, zipOutPath) {
  if (process.platform === 'win32') {
    execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `Compress-Archive -Path '${join(stageParentDir, folderName).replace(/'/g, "''")}' -DestinationPath '${zipOutPath.replace(/'/g, "''")}' -Force`
      ],
      { stdio: 'pipe', timeout: 60_000 }
    );
    return true;
  }
  try {
    execFileSync('zip', ['-qr', zipOutPath, folderName], {
      cwd: stageParentDir,
      stdio: 'pipe',
      timeout: 60_000
    });
    return true;
  } catch {
    return false;
  }
}

/** 仅打包纯运行时白名单文件为 .tar.gz、.zip、SHA256SUMS.txt 与 RELEASE_NOTES.md */
export function packRuntimeRelease({ rootDir = defaultRootDir, outDir = join(rootDir, 'release'), version } = {}) {
  const manifest = JSON.parse(readFileSync(join(rootDir, 'plugin.json'), 'utf8'));
  const targetVer = normalizeVersion(version || manifest.version);
  if (!targetVer) throw new Error('无法解析待打包版本号');

  if (!existsSync(join(rootDir, 'dist', 'mcp-server.mjs')) || !existsSync(join(rootDir, 'dist', 'app.html'))) {
    throw new Error('缺少 dist 核心构建产物，请先运行 npm run build。');
  }

  mkdirSync(outDir, { recursive: true });
  const stageRoot = mkdtempSync(join(tmpdir(), 'agy-prism-pack-'));
  const folderName = `${PLUGIN_NAME}-v${targetVer}`;
  const bundleDir = join(stageRoot, folderName);

  try {
    mkdirSync(bundleDir, { recursive: true });
    for (const relFile of RELEASE_RUNTIME_FILES) {
      const src = join(rootDir, relFile);
      if (existsSync(src)) {
        const dst = join(bundleDir, relFile);
        cpSync(src, dst);
        if (relFile === 'mcp_config.json') enforceOwnerOnlyMode(dst);
      }
    }
    for (const relDir of RELEASE_RUNTIME_DIRS) {
      const src = join(rootDir, relDir);
      if (existsSync(src)) {
        cpSync(src, join(bundleDir, relDir), {
          recursive: true,
          filter: (srcPath) => shouldIncludeRuntimeEntry(src, srcPath, { excludeLocalRules: true })
        });
      }
    }

    const tarName = `${PLUGIN_NAME}-v${targetVer}-runtime.tar.gz`;
    const tarPath = join(outDir, tarName);
    execFileSync('tar', ['-czf', tarPath, '-C', stageRoot, folderName], {
      stdio: 'pipe',
      timeout: 60_000,
      env: { ...process.env, COPYFILE_DISABLE: '1' }
    });

    const archives = [tarPath];
    const zipName = `${PLUGIN_NAME}-v${targetVer}-runtime.zip`;
    const zipPath = join(outDir, zipName);
    if (existsSync(zipPath)) rmSync(zipPath, { force: true });
    if (tryCreateZipArchive(stageRoot, folderName, zipPath) && existsSync(zipPath)) {
      archives.push(zipPath);
    }

    const checksumLines = archives.map((filePath) => `${sha256File(filePath)}  ${basename(filePath)}`);
    const checksumPath = join(outDir, 'SHA256SUMS.txt');
    atomicWrite(checksumPath, `${checksumLines.join('\n')}\n`);

    // 同步提取当前版本的更新说明至 release/RELEASE_NOTES.md
    let notesBody = '';
    const changelogPath = join(rootDir, 'CHANGELOG.md');
    if (existsSync(changelogPath)) {
      const md = readFileSync(changelogPath, 'utf8');
      notesBody = extractVersionNotes(md, targetVer) || extractVersionNotes(md, 'Unreleased');
    }
    const notesPath = join(outDir, 'RELEASE_NOTES.md');
    const releaseNotesDoc = [
      `## Agy Prism Suite v${targetVer}`,
      '',
      notesBody || '- 本次版本发布包含最新构建产物，详见仓库提交记录。',
      '',
      '### 运行时包快速安装 / 更新',
      '- 已安装用户：打开工作台「偏好设置 → 版本更新与开源项目」，点击「检查更新 → 一键更新」。',
      `- 离线安装：下载 \`${tarName}\`（或 \`.zip\`），核对 \`SHA256SUMS.txt\` 后解压至 \`~/.gemini/config/plugins/${PLUGIN_NAME}\` 并重启 Antigravity。`
    ].join('\n');
    atomicWrite(notesPath, `${releaseNotesDoc}\n`);

    return {
      version: targetVer,
      outDir,
      tarPath,
      zipPath: archives.includes(zipPath) ? zipPath : null,
      checksumPath,
      notesPath,
      sizesKb: Object.fromEntries(
        archives.map((p) => [basename(p), Number((statSync(p).size / 1024).toFixed(1))])
      )
    };
  } finally {
    rmSync(stageRoot, { recursive: true, force: true });
  }
}

export function parseReleaseArgs(argv) {
  let packOnly = false;
  let dryRun = false;
  let createTag = false;
  let pushTag = false;
  let allowDirty = false;
  let skipTests = false;
  let skipBuild = false;
  let versionSpec = '';
  let outDir = '';
  let rootDir = '';

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--pack-only') packOnly = true;
    else if (arg === '--dry-run') dryRun = true;
    else if (arg === '--tag') createTag = true;
    else if (arg === '--push') {
      createTag = true;
      pushTag = true;
    } else if (arg === '--allow-dirty') allowDirty = true;
    else if (arg === '--skip-tests') skipTests = true;
    else if (arg === '--skip-build') skipBuild = true;
    else if (arg === '--out-dir' && argv[i + 1]) outDir = resolve(argv[++i]);
    else if (arg === '--root-dir' && argv[i + 1]) rootDir = resolve(argv[++i]);
    else if (arg === '--version' && argv[i + 1]) versionSpec = argv[++i];
    else if (!arg.startsWith('-') && !versionSpec) versionSpec = arg;
  }

  return { packOnly, dryRun, createTag, pushTag, allowDirty, skipTests, skipBuild, versionSpec, outDir, rootDir };
}

function runNodeScript(scriptPath, args, cwd) {
  execFileSync(process.execPath, [scriptPath, ...args], {
    cwd,
    stdio: 'inherit'
  });
}

function runCli() {
  const opts = parseReleaseArgs(process.argv.slice(2));
  const rootDir = opts.rootDir || defaultRootDir;
  const outDir = opts.outDir || join(rootDir, 'release');
  const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));

  if (opts.packOnly) {
    if (!opts.skipBuild) {
      console.log('[release] 正在构建 dist 产物...');
      runNodeScript(join(rootDir, 'scripts', 'build.mjs'), [], rootDir);
    }
    const packed = packRuntimeRelease({ rootDir, outDir, version: opts.versionSpec || pkg.version });
    console.log(`[release] 运行时发布包已生成至：${packed.outDir}`);
    for (const [name, kb] of Object.entries(packed.sizesKb)) {
      console.log(`  - ${name} (${kb} KB)`);
    }
    console.log(`  - SHA256SUMS.txt`);
    console.log(`  - RELEASE_NOTES.md`);
    return;
  }

  if (!opts.versionSpec) {
    console.error('用法：');
    console.error('  npm run release:pack                       # 仅构建并打包当前版本运行时归档到 release/');
    console.error('  npm run release -- <0.4.0|patch|minor>     # 升版本号、归档 CHANGELOG、校验测试并打包');
    console.error('  可选参数：--dry-run | --tag | --push | --allow-dirty | --skip-tests');
    process.exit(1);
  }

  const nextVersion = bumpSemver(pkg.version, opts.versionSpec);
  const tagName = `v${nextVersion}`;

  if (!opts.allowDirty) {
    const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: rootDir, encoding: 'utf8' }).trim();
    if (dirty) {
      throw new Error('工作树存在未提交改动，请先提交或暂存（如需跳过检查请加 --allow-dirty）。');
    }
  }

  const changelogPath = join(rootDir, 'CHANGELOG.md');
  if (!existsSync(changelogPath)) {
    throw new Error('未找到 CHANGELOG.md，无法执行正式发版。');
  }
  const changelogRaw = readFileSync(changelogPath, 'utf8');
  const clCheck = validateChangelog(changelogRaw, { requireUnreleased: true });
  if (!clCheck.ok) {
    throw new Error(`CHANGELOG 校验未通过：\n${clCheck.errors.join('\n')}`);
  }

  console.log(`[release] 准备发布版本：v${pkg.version} → ${tagName}（包含 ${clCheck.unreleasedCount} 条待发布更新）`);
  if (opts.dryRun) {
    console.log('[release] --dry-run 模式：前置校验全部通过，未修改任何文件或 Git 标签。');
    return;
  }

  // 1. 归档 CHANGELOG 并同步版本号
  const archived = archiveUnreleasedSection(changelogRaw, nextVersion);
  atomicWrite(changelogPath, archived.markdown);
  syncVersionFiles(rootDir, nextVersion);
  console.log(`[release] 已同步版本号至 package.json / plugin.json / app.ts 并归档 CHANGELOG.md`);

  // 2. 构建 dist 产物与 build-meta.json
  runNodeScript(join(rootDir, 'scripts', 'build.mjs'), [], rootDir);

  // 3. 执行类型检查、合规门禁与全量单测
  if (!opts.skipTests) {
    console.log('[release] 正在运行类型检查与全量测试（含合规门禁）...');
    const tscBin = join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc');
    if (existsSync(tscBin)) {
      execFileSync(process.execPath, [tscBin, '--noEmit'], { cwd: rootDir, stdio: 'inherit' });
    }
    const testFiles = readdirSync(join(rootDir, 'tests'))
      .filter((name) => name.endsWith('.test.mjs'))
      .sort()
      .map((name) => join('tests', name));
    execFileSync(process.execPath, ['--test', ...testFiles], { cwd: rootDir, stdio: 'inherit' });
  }

  // 4. 打包运行时发布归档
  const packed = packRuntimeRelease({ rootDir, outDir, version: nextVersion });
  console.log(`[release] 运行时发布包生成完成（${packed.outDir}）：`);
  for (const [name, kb] of Object.entries(packed.sizesKb)) {
    console.log(`  - ${name} (${kb} KB)`);
  }

  if (opts.createTag) {
    execFileSync('git', ['add', 'package.json', 'plugin.json', 'CHANGELOG.md', 'src/app-ui/app.ts', 'dist'], {
      cwd: rootDir,
      stdio: 'inherit'
    });
    execFileSync('git', ['commit', '-m', `chore(release): ${tagName}`], { cwd: rootDir, stdio: 'inherit' });
    execFileSync('git', ['tag', '-a', tagName, '-m', `Release ${tagName}`], { cwd: rootDir, stdio: 'inherit' });
    console.log(`[release] 已创建发布提交与标签 ${tagName}`);
    if (opts.pushTag) {
      execFileSync('git', ['push', 'origin', 'HEAD'], { cwd: rootDir, stdio: 'inherit' });
      execFileSync('git', ['push', 'origin', tagName], { cwd: rootDir, stdio: 'inherit' });
      console.log(`[release] 已推送代码与标签 ${tagName}，GitHub Actions 将自动发布 Release。`);
    } else {
      console.log(`[release] 下一步：执行 \`git push origin HEAD && git push origin ${tagName}\` 触发 GitHub Actions 自动发布 Release。`);
    }
  } else {
    console.log('\n[release] 后续发布命令建议：');
    console.log(`  git add package.json plugin.json CHANGELOG.md src/app-ui/app.ts dist`);
    console.log(`  git commit -m "chore(release): ${tagName}"`);
    console.log(`  git tag -a ${tagName} -m "Release ${tagName}"`);
    console.log(`  git push origin HEAD && git push origin ${tagName}`);
  }
}

function isExecutedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  try {
    runCli();
  } catch (err) {
    console.error(`[release] 失败：${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
