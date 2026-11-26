import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function main() {
  console.log('=== Agy Prism Suite Doctor ===');
  console.log(`Node.js: ${process.version}`);

  // 1. 检查 node:sqlite
  try {
    const mod = await import('node:sqlite');
    console.log(`node:sqlite: OK (${typeof mod.DatabaseSync})`);
  } catch (err) {
    console.log(`node:sqlite: MISSING (${String(err)})`);
  }

  // 2. 检查 agy CLI
  try {
    const out = execFileSync('agy', ['--version'], { encoding: 'utf8', timeout: 4000 }).trim();
    console.log(`agy CLI: OK (${out || 'available'})`);
  } catch {
    console.log('agy CLI: NOT FOUND in PATH (Phase 2 自动命名依赖 agy)');
  }

  // 3. 检查构建产物
  const serverPath = join(rootDir, 'dist', 'mcp-server.mjs');
  const htmlPath = join(rootDir, 'dist', 'app.html');
  console.log(`dist/mcp-server.mjs: ${existsSync(serverPath) ? 'OK' : 'MISSING'}`);
  console.log(`dist/app.html:       ${existsSync(htmlPath) ? 'OK' : 'MISSING'}`);

  // 4. 检查软链部署
  const linkPath = join(homedir(), '.gemini', 'config', 'plugins', 'agy-prism-suite');
  console.log(`Plugin link:         ${existsSync(linkPath) ? `OK (${linkPath})` : 'NOT LINKED'}`);

  // 5. 检查本机 Language Server 只读接口连通性
  const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (lsAddr && csrf) {
    try {
      const resp = await fetch(
        `http://${lsAddr}/exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Connect-Protocol-Version': '1',
            'x-codeium-csrf-token': csrf
          },
          body: '{}',
          signal: AbortSignal.timeout(4000)
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        const groups = data?.response?.groups?.length ?? 0;
        console.log(`Local LS RPC (env):  OK (${groups} quota groups)`);
      } else {
        console.log(`Local LS RPC (env):  HTTP ${resp.status}`);
      }
    } catch (err) {
      console.log(`Local LS RPC (env):  FAILED (${String(err)})`);
    }
  } else {
    const daemonDir = join(homedir(), '.gemini', 'antigravity', 'daemon');
    console.log(`Local LS RPC (env):  env unset (fallback daemon dir exists=${existsSync(daemonDir)})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
