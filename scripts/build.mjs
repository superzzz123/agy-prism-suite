import { execFileSync } from 'node:child_process';
import { build, transform } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditTopLevelHasSelectors, flattenTopLevelIsSelectors } from './css-flatten.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');

mkdirSync(distDir, { recursive: true });

async function main() {
  // 1. 并发构建全部 Node 产物（MCP Server、代理桥接、CLI、Hooks 与 Sidecar）
  const nodeTargets = [
    { entry: 'src/mcp/server.ts', out: 'mcp-server.mjs' },
    { entry: 'src/mcp/agy-fast-bridge.ts', out: 'agy-fast-bridge.mjs' },
    { entry: 'src/cli/sync-agy-fast.ts', out: 'sync-agy-fast.mjs' },
    { entry: 'src/hooks/session-start.ts', out: 'hook-session-start.mjs' },
    { entry: 'src/hooks/compact-rehydrate.ts', out: 'hook-compact-rehydrate.mjs' },
    { entry: 'src/hooks/auto-title.ts', out: 'hook-auto-title.mjs' },
    { entry: 'src/cdp-layer/sidecar.ts', out: 'cdp-sidecar.mjs' }
  ];

  const nodeBuildPromise = Promise.all(
    nodeTargets.map((t) =>
      build({
        entryPoints: [resolve(rootDir, t.entry)],
        outfile: resolve(distDir, t.out),
        bundle: true,
        platform: 'node',
        format: 'esm',
        target: 'node22',
        charset: 'utf8',
        sourcemap: false,
        minify: true,
        external: ['node:sqlite'],
        banner: {
          js: '#!/usr/bin/env node\n'
        }
      })
    )
  );

  // 2. 构建 Layer 2 净室宿主页客户端单文件 IIFE（供 cdp-sidecar 读取注入）
  await build({
    entryPoints: [resolve(rootDir, 'src/cdp-layer/injected-client.ts')],
    outfile: resolve(distDir, 'cdp-client.js'),
    bundle: true,
    platform: 'browser',
    charset: 'utf8',
    format: 'iife',
    target: 'es2022',
    minify: true,
    sourcemap: false
  });

  // 3. 构建净室光学棱镜 MCP App 前端并内联为单文件 HTML（满足默认 CSP）
  const uiResult = await build({
    entryPoints: [resolve(rootDir, 'src/app-ui/app.ts')],
    bundle: true,
    write: false,
    platform: 'browser',
    charset: 'utf8',
    format: 'esm',
    target: 'es2022',
    minify: true,
    sourcemap: false
  });

  const cssRaw = readFileSync(resolve(rootDir, 'src/app-ui/styles.css'), 'utf8');
  const hasViolations = auditTopLevelHasSelectors(cssRaw);
  if (hasViolations.length > 0) {
    throw new Error(
      `[build] 检测到高开销顶层 :has() 选择器 (${hasViolations.length} 处): ` +
        hasViolations.map((v) => `L${v.line}: ${v.snippet}`).join(' | ')
    );
  }
  const { css: cssFlattened, flattenedRules } = flattenTopLevelIsSelectors(cssRaw);
  const [, cssResult] = await Promise.all([
    nodeBuildPromise,
    transform(cssFlattened, { loader: 'css', minify: true })
  ]);
  if (flattenedRules > 0) {
    console.log(`[build] css-flatten: flattened ${flattenedRules} top-level :is() rule(s), 0 top-level :has() violations`);
  }

  const jsCode = uiResult.outputFiles[0].text;
  const cssCode = cssResult.code;

  // 防止脚本内联中出现 </script> 意外闭合标签
  const safeJs = jsCode.replace(/<\/script>/gi, '<\\/script>');
  const safeCss = cssCode.replace(/<\/style>/gi, '<\\/style>');

  const html = `<!DOCTYPE html>
<html lang="zh-CN" data-prism-theme="obsidian">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <title>Agy Prism Suite</title>
  <style>${safeCss}</style>
</head>
<body>
  <div id="app" class="prism-root"></div>
  <script type="module">${safeJs}</script>
</body>
</html>
`;

  const htmlOut = resolve(distDir, 'app.html');
  writeFileSync(htmlOut, html, 'utf8');

  // 4. 写入轻量构建元信息，供无 .git 目录的运行时包安装识别本地版本与提交
  let buildVersion = '0.3.0';
  try {
    const manifest = JSON.parse(readFileSync(resolve(rootDir, 'plugin.json'), 'utf8'));
    if (manifest?.version) buildVersion = String(manifest.version).trim();
  } catch {
    // 忽略读取异常
  }
  let buildCommit = '';
  try {
    buildCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
  } catch {
    buildCommit = '';
  }
  writeFileSync(
    resolve(distDir, 'build-meta.json'),
    `${JSON.stringify({ version: buildVersion, commit: buildCommit, builtAt: new Date().toISOString() }, null, 2)}\n`,
    'utf8'
  );

  for (const file of [
    ...nodeTargets.map((t) => t.out),
    'cdp-client.js',
    'app.html',
    'build-meta.json'
  ]) {
    const size = (statSync(resolve(distDir, file)).size / 1024).toFixed(1);
    console.log(`[build] dist/${file.padEnd(28)} (${size} KB)`);
  }
}

main().catch((err) => {
  console.error('[build] failed:', err);
  process.exit(1);
});
