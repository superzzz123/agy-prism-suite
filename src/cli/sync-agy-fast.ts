// CLI：一键检查或同步上游 INK-Q/agy-fast 至 vendor/agy-fast/ 并更新 rules/AGENTS.md
// 用法：
//   node dist/sync-agy-fast.mjs [--check] [--ref <tag|branch>] [--channel release|main] [--repo <url>] [--from-dir <dir>]

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkAgyFastUpstreamUpdate,
  readAgyFastUpstreamState,
  syncAgyFastUpstream
} from '../core/agy-fast-sync.js';
import type { FastUpstreamChannel } from '../shared/types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(__dirname, '..');

function parseArgs(argv: string[]) {
  let checkOnly = false;
  let ref: string | undefined;
  let repoUrl: string | undefined;
  let channel: FastUpstreamChannel | undefined;
  let fromDir: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') checkOnly = true;
    else if (a === '--ref' && argv[i + 1]) ref = argv[++i];
    else if (a.startsWith('--ref=')) ref = a.slice('--ref='.length);
    else if (a === '--repo' && argv[i + 1]) repoUrl = argv[++i];
    else if (a.startsWith('--repo=')) repoUrl = a.slice('--repo='.length);
    else if (a === '--channel' && argv[i + 1]) channel = argv[++i] === 'main' ? 'main' : 'release';
    else if (a.startsWith('--channel=')) channel = a.slice('--channel='.length) === 'main' ? 'main' : 'release';
    else if (a === '--from-dir' && argv[i + 1]) fromDir = argv[++i];
    else if (a.startsWith('--from-dir=')) fromDir = a.slice('--from-dir='.length);
    else if (a === '--help' || a === '-h') {
      console.log(
        [
          '用法: node dist/sync-agy-fast.mjs [选项]',
          '  --check                  仅检查上游最新版本，不修改本地文件',
          '  --channel release|main   同步通道（默认 release 稳定标签）',
          '  --ref <tag|branch>       指定同步的标签或分支（如 v0.3.2 或 main）',
          '  --repo <gitUrl>          指定自定义上游仓库或镜像地址',
          '  --from-dir <dir>         从本地已克隆目录离线同步（用于内网或测试）'
        ].join('\n')
      );
      process.exit(0);
    }
  }
  return { checkOnly, ref, repoUrl, channel, fromDir };
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.checkOnly) {
    const cur = readAgyFastUpstreamState(pluginRoot);
    const res = await checkAgyFastUpstreamUpdate(pluginRoot, {
      repoUrl: opts.repoUrl,
      channel: opts.channel,
      ref: opts.ref
    });
    if (!res.ok) {
      console.error(`[sync:agy-fast] 检查失败: ${res.error}`);
      process.exit(1);
    }
    console.log(
      `[sync:agy-fast] 本地版本: ${cur.version} (${cur.commit.slice(0, 7) || '-'}) | 上游最新: ${res.latestVersion} (${res.latestCommit.slice(0, 7) || '-'}) | ${res.hasUpdate ? '有可用更新' : '已是最新'}`
    );
    return;
  }

  console.log('[sync:agy-fast] 正在拉取并冒烟校验上游 INK-Q/agy-fast...');
  const res = await syncAgyFastUpstream(pluginRoot, {
    repoUrl: opts.repoUrl,
    channel: opts.channel,
    ref: opts.ref,
    fromDir: opts.fromDir
  });
  if (!res.ok) {
    console.error(`[sync:agy-fast] 同步失败: ${res.error}`);
    process.exit(1);
  }
  console.log(
    `[sync:agy-fast] 同步成功: ${res.previousVersion} -> ${res.newVersion} (${res.commit.slice(0, 7)}) | 校验通过工具: ${res.toolsVerified.join(', ')} | 规则已同步: ${res.rulesUpdated}`
  );
}

main().catch((err) => {
  console.error('[sync:agy-fast] 未预期异常:', err);
  process.exit(1);
});
