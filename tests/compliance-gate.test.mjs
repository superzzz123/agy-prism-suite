import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

const SCAN_DIRS = ['src', 'scripts', 'vendor'];
const ALLOWED_EXTS = new Set(['.ts', '.js', '.mjs', '.cjs', '.css', '.html', '.json']);

// 绝对禁止触碰的 Google 合规红线与许可风险特征
const FORBIDDEN_PATTERNS = [
  { name: '禁止修改客户端 app.asar', regex: /app\.asar|asar-engine|patch-asar/i },
  { name: '禁止直连云端私有 cloudcode-pa 接口', regex: /cloudcode-pa\.googleapis\.com|v1internal:/i },
  { name: '禁止读取或覆盖系统 Keychain / state.vscdb OAuth 凭据', regex: /find-generic-password|add-generic-password|state\.vscdb|jetski-standalone-oauth-token/i },
  { name: '禁止篡改 SendUserCascadeMessage 出站载荷', regex: /SendUserCascadeMessage|sendUserCascadeMessage|checkpointConfig\.maxTokenLimit/i },
  { name: '禁止二进制补丁或 macOS 重签', regex: /\.gopclntab|codesign\s+--force|embed\.FS/i },
  { name: '禁止混入 GPL-3.0 协议源码', regex: /GNU General Public License|GPL-3\.0-only|__agPrismMetricsCall/i }
];

function walkFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walkFiles(full, out);
    } else if (ALLOWED_EXTS.has(extname(entry))) {
      out.push(full);
    }
  }
  return out;
}

test('合规红线静态门禁：src/、scripts/ 与 vendor/ 零高危违规与零 GPL 残留', () => {
  const files = SCAN_DIRS.flatMap((d) => {
    const abs = join(rootDir, d);
    try {
      return walkFiles(abs);
    } catch {
      return [];
    }
  });

  assert.ok(files.length > 0, '应扫描到至少一个源码文件');

  const violations = [];
  for (const file of files) {
    const rel = relative(rootDir, file);
    const content = readFileSync(file, 'utf8');
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.regex.test(content)) {
        violations.push(`${rel} 命中红线 [${rule.name}]`);
      }
    }
  }

  assert.deepEqual(violations, [], `发现合规红线违规：\n${violations.join('\n')}`);
});

test('plugin.json 仅包含官方白名单顶层字段', () => {
  const allowedKeys = new Set([
    '$schema',
    'name',
    'displayName',
    'version',
    'description',
    'logo',
    'suggestedPrompts',
    'author',
    'homepage',
    'repository',
    'disabled'
  ]);
  const manifest = JSON.parse(readFileSync(join(rootDir, 'plugin.json'), 'utf8'));
  const unknownKeys = Object.keys(manifest).filter((k) => !allowedKeys.has(k));
  assert.deepEqual(unknownKeys, [], `plugin.json 存在未知顶层字段: ${unknownKeys.join(', ')}`);
  assert.equal(manifest.name, 'agy-prism-suite');
});
