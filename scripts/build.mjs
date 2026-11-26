import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');

mkdirSync(distDir, { recursive: true });

async function main() {
  // 1. 构建零依赖 Stdio MCP Server、agy-fast 开关代理桥接、上游同步 CLI 与三合一官方 Hooks（Node ESM）
  const nodeTargets = [
    { entry: 'src/mcp/server.ts', out: 'mcp-server.mjs' },
    { entry: 'src/mcp/agy-fast-bridge.ts', out: 'agy-fast-bridge.mjs' },
    { entry: 'src/cli/sync-agy-fast.ts', out: 'sync-agy-fast.mjs' },
    { entry: 'src/hooks/session-start.ts', out: 'hook-session-start.mjs' },
    { entry: 'src/hooks/compact-rehydrate.ts', out: 'hook-compact-rehydrate.mjs' },
    { entry: 'src/hooks/auto-title.ts', out: 'hook-auto-title.mjs' },
    { entry: 'src/cdp-layer/sidecar.ts', out: 'cdp-sidecar.mjs' }
  ];

  for (const t of nodeTargets) {
    await build({
      entryPoints: [resolve(rootDir, t.entry)],
      outfile: resolve(distDir, t.out),
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node22',
      sourcemap: false,
      minify: false,
      external: ['node:sqlite'],
      banner: {
        js: '#!/usr/bin/env node\n'
      }
    });
  }

  // 2. 构建 Layer 2 净室宿主页客户端单文件 IIFE（供 cdp-sidecar 读取注入）
  await build({
    entryPoints: [resolve(rootDir, 'src/cdp-layer/injected-client.ts')],
    outfile: resolve(distDir, 'cdp-client.js'),
    bundle: true,
    platform: 'browser',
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
    format: 'esm',
    target: 'es2022',
    minify: true,
    sourcemap: false
  });

  const jsCode = uiResult.outputFiles[0].text;
  const cssCode = readFileSync(resolve(rootDir, 'src/app-ui/styles.css'), 'utf8');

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

  for (const file of ['mcp-server.mjs', 'agy-fast-bridge.mjs', 'sync-agy-fast.mjs', 'hook-session-start.mjs', 'hook-compact-rehydrate.mjs', 'hook-auto-title.mjs', 'cdp-sidecar.mjs', 'cdp-client.js', 'app.html']) {
    const size = (statSync(resolve(distDir, file)).size / 1024).toFixed(1);
    console.log(`[build] dist/${file.padEnd(28)} (${size} KB)`);
  }
}

main().catch((err) => {
  console.error('[build] failed:', err);
  process.exit(1);
});
