import { existsSync, lstatSync, mkdirSync, readlinkSync, symlinkSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const pluginsDir = join(homedir(), '.gemini', 'config', 'plugins');
const targetLink = join(pluginsDir, 'agy-prism-suite');

const CONFLICT_PLUGINS = [
  'oil-agy-title',
  'agy-powertools',
  'agy-fast',
  'obsidian-prism'
];

function main() {
  const distServer = join(rootDir, 'dist', 'mcp-server.mjs');
  const distHtml = join(rootDir, 'dist', 'app.html');
  if (!existsSync(distServer) || !existsSync(distHtml)) {
    console.error('[install] 请先运行 `npm run build` 生成 dist 产物。');
    process.exit(1);
  }

  mkdirSync(pluginsDir, { recursive: true });

  if (existsSync(targetLink)) {
    const st = lstatSync(targetLink);
    if (st.isSymbolicLink()) {
      const current = readlinkSync(targetLink);
      if (resolve(dirname(targetLink), current) === rootDir) {
        console.log(`[install] 软链已存在且指向当前仓库：${targetLink} -> ${rootDir}`);
      } else {
        unlinkSync(targetLink);
        symlinkSync(rootDir, targetLink);
        console.log(`[install] 已更新软链：${targetLink} -> ${rootDir}`);
      }
    } else {
      console.error(`[install] 目标路径已存在非软链目录，拒绝覆盖：${targetLink}`);
      process.exit(1);
    }
  } else {
    symlinkSync(rootDir, targetLink);
    console.log(`[install] 已创建软链：${targetLink} -> ${rootDir}`);
  }

  const foundConflicts = CONFLICT_PLUGINS.filter((name) => existsSync(join(pluginsDir, name)));
  if (foundConflicts.length > 0) {
    console.log('\n[提示] 检测到以下已安装旧插件，实机切换阶段建议在 Antigravity Customizations 页面按需关闭，避免同功能重叠：');
    for (const name of foundConflicts) {
      console.log(`  - ${name}`);
    }
  }
  console.log('\n[install] 完成。可在 Antigravity Customizations 页面查看或管理 agy-prism-suite。');
}

main();
