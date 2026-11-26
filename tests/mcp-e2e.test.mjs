import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const serverBin = join(rootDir, 'dist', 'mcp-server.mjs');

class McpTestClient {
  constructor(dataDir) {
    this.proc = spawn('node', [serverBin, `--data-dir=${dataDir}`], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env }
    });
    this.nextId = 1;
    this.pending = new Map();
    this.buf = '';
    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (chunk) => {
      this.buf += chunk;
      let idx = this.buf.indexOf('\n');
      while (idx >= 0) {
        const line = this.buf.slice(0, idx).trim();
        this.buf = this.buf.slice(idx + 1);
        if (line) {
          const msg = JSON.parse(line);
          const waiter = this.pending.get(msg.id);
          if (waiter) {
            this.pending.delete(msg.id);
            waiter.resolve(msg);
          }
        }
        idx = this.buf.indexOf('\n');
      }
    });
  }

  request(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolvePromise, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout waiting for ${method}`));
      }, 10_000);
      this.pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          resolvePromise(msg);
        }
      });
      this.proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }

  close() {
    this.proc.stdin.end();
    this.proc.kill('SIGTERM');
  }
}

test('MCP Server 协议握手、UI 资源读取、额度与设置端到端测试', async () => {
  const tempDataDir = mkdtempSync(join(tmpdir(), 'agy-prism-test-'));
  const client = new McpTestClient(tempDataDir);

  try {
    // 1. initialize
    const init = await client.request('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test-harness', version: '1.0.0' }
    });
    assert.ok(init.result?.capabilities?.tools);
    assert.ok(init.result?.capabilities?.resources);

    // 2. tools/list 验证双官方入口 + app-only 可见性隔离
    const toolsResp = await client.request('tools/list');
    const tools = toolsResp.result?.tools || [];
    const monitorTool = tools.find((t) => t.name === 'open_prism_monitor');
    const dashTool = tools.find((t) => t.name === 'open_prism_dashboard');
    const appQuotaTool = tools.find((t) => t.name === 'app_get_quota');

    assert.equal(monitorTool?._meta?.ui?.resourceUri, 'ui://agy-prism-suite/app.html');
    assert.equal(monitorTool?._meta?.['com.google.antigravity/ui']?.entrypoints?.[0]?.type, 'aux_pane');
    assert.equal(dashTool?._meta?.['com.google.antigravity/ui']?.entrypoints?.[0]?.type, 'global');
    assert.deepEqual(appQuotaTool?._meta?.ui?.visibility, ['app']);

    // 3. resources/list & resources/read 验证单文件 MCP App HTML
    const resList = await client.request('resources/list');
    assert.equal(resList.result?.resources?.[0]?.mimeType, 'text/html;profile=mcp-app');
    const resRead = await client.request('resources/read', { uri: 'ui://agy-prism-suite/app.html' });
    const html = resRead.result?.contents?.[0]?.text || '';
    assert.ok(html.includes('<!DOCTYPE html>'));
    assert.ok(html.includes('Agy Prism Suite'));
    assert.ok(Buffer.byteLength(html, 'utf8') < 1_000_000, '单文件 HTML 应保持轻量（< 1 MB）');

    // 4. app_settings 持久化测试（隔离在临时目录）
    const updated = await client.request('tools/call', {
      name: 'app_settings',
      arguments: { action: 'update', patch: { appearance: { theme: 'crystal' } } }
    });
    assert.equal(updated.result?.structuredContent?.settings?.appearance?.theme, 'crystal');

    // 5. open_prism_dashboard 实机聚合调用测试
    const dash = await client.request('tools/call', {
      name: 'open_prism_dashboard',
      arguments: {}
    });
    const sc = dash.result?.structuredContent;
    assert.equal(sc?.mode, 'dashboard');
    assert.equal(sc?.settings?.appearance?.theme, 'crystal');
    assert.ok(Array.isArray(sc?.complianceChecks) && sc.complianceChecks.length >= 4);

    // 6. app_get_analytics 只读 SQLite 扫描测试
    const analytics = await client.request('tools/call', {
      name: 'app_get_analytics',
      arguments: { maxSessions: 30 }
    });
    assert.equal(analytics.result?.structuredContent?.heatmap?.length, 371);
  } finally {
    client.close();
    rmSync(tempDataDir, { recursive: true, force: true });
  }
});
