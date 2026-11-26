import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

async function main() {
  const dataDir = join(homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-prism-suite');
  const settingsPath = join(dataDir, 'settings.json');
  if (existsSync(settingsPath)) {
    try {
      const cfg = JSON.parse(readFileSync(settingsPath, 'utf8'));
      if (cfg.layer2Cdp) cfg.layer2Cdp.enabled = false;
      writeFileSync(settingsPath, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
      console.log('[remove-cdp] 已关闭 settings.json 中的 layer2Cdp.enabled');
    } catch {
      // 忽略
    }
  }

  const portFile =
    process.platform === 'darwin'
      ? join(homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort')
      : join(homedir(), '.config', 'Antigravity', 'DevToolsActivePort');

  if (!existsSync(portFile)) {
    console.log('[remove-cdp] 未检测到活跃调试端口，无需清理页面节点。');
    return;
  }

  const port = Number.parseInt(readFileSync(portFile, 'utf8').split(/\r?\n/)[0] || '', 10);
  if (!Number.isInteger(port)) return;

  try {
    const resp = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2000) });
    if (!resp.ok) return;
    const targets = await resp.json();
    let cleaned = 0;
    for (const t of targets) {
      if (t.type !== 'page' || !t.webSocketDebuggerUrl) continue;
      await new Promise((resolve) => {
        const ws = new WebSocket(t.webSocketDebuggerUrl);
        ws.addEventListener('open', () => {
          ws.send(JSON.stringify({
            id: 1,
            method: 'Runtime.evaluate',
            params: { expression: 'window.__agyPrismLayer2Cleanup && window.__agyPrismLayer2Cleanup()', silent: true }
          }));
          cleaned++;
          setTimeout(() => { ws.close(); resolve(); }, 150);
        });
        ws.addEventListener('error', () => resolve());
      });
    }
    console.log(`[remove-cdp] 已无痕清理 ${cleaned} 个页面中的 Layer 2 注入节点。`);
  } catch {
    console.log('[remove-cdp] 端口未响应，已完成配置关闭。');
  }
}

void main();
