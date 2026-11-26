import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');

mkdirSync(distDir, { recursive: true });

async function main() {
  // 1. 构建零依赖 Stdio MCP Server（Node ESM）
  await build({
    entryPoints: [resolve(rootDir, 'src/mcp/server.ts')],
    outfile: resolve(distDir, 'mcp-server.mjs'),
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

  // 2. 构建净室光学棱镜 MCP App 前端并内联为单文件 HTML（满足默认 CSP）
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

  const serverSize = (statSync(resolve(distDir, 'mcp-server.mjs')).size / 1024).toFixed(1);
  const htmlSize = (statSync(htmlOut).size / 1024).toFixed(1);
  console.log(`[build] dist/mcp-server.mjs (${serverSize} KB)`);
  console.log(`[build] dist/app.html       (${htmlSize} KB)`);
}

main().catch((err) => {
  console.error('[build] failed:', err);
  process.exit(1);
});
