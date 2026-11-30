import test from 'node:test';
import assert from 'node:assert/strict';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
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
    const st = lstatSync(full);
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) {
      walkFiles(full, out);
    } else if (st.isFile() && ALLOWED_EXTS.has(extname(entry))) {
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

test('Phase 6/7 安全边界静态门禁：Webhook 仅单向脱敏、WAL 路径牢笼、PreToolUse 防自锁与禁通配 matcher', () => {
  const notifierSrc = readFileSync(join(rootDir, 'src/core/notifier.ts'), 'utf8');
  assert.ok(notifierSrc.includes('isAllowedWebhookUrl'), 'notifier 必须校验 Webhook URL 白名单协议');
  assert.ok(notifierSrc.includes('redactSecrets'), 'notifier 必须强制脱敏摘要');

  const walSrc = readFileSync(join(rootDir, 'src/core/wal-undo.ts'), 'utf8');
  assert.ok(walSrc.includes('isInsideAuthorizedRoots'), 'WAL 引擎必须具备工作区根路径边界检验');
  assert.ok(walSrc.includes('isSymbolicLink'), 'WAL 引擎必须拦截符号链接逃逸');

  const hooksCfg = JSON.parse(readFileSync(join(rootDir, 'hooks.json'), 'utf8'));
  const guardHook = hooksCfg['prism-pre-tool-guard'];
  assert.equal(guardHook?.enabled, false, 'PreToolUse 护栏在 hooks.json 中默认必须关闭，避免零配置干扰');
  const matchers = (guardHook?.PreToolUse ?? []).map((g) => String(g.matcher || ''));
  assert.ok(matchers.every((m) => m && m !== '*'), 'PreToolUse 严禁使用通配 matcher "*" 拦截系统内部工具');

  const guardSrc = readFileSync(join(rootDir, 'src/hooks/pre-tool-guard.ts'), 'utf8');
  assert.ok(!guardSrc.includes("stdout.write('{}\\n')"), 'PreToolUse 必须始终返回必填 decision，禁止输出空对象触发 fail-closed 自锁');
  assert.ok(
    guardSrc.includes("isKnownSafeFileTool(toolName) && !isCommandTool(toolName) ? 'allow' : 'ask'"),
    '命令工具、空名或未知工具未命中高危规则时须返回 ask 尊重宿主审批缓存'
  );
  // 合规红线 5：全仓扫描 src/ 与 scripts/ 禁止硬编码 spawn/execFile('node', ...)
  const codeFiles = ['src', 'scripts'].flatMap((d) => walkFiles(join(rootDir, d)));
  const hardcodedNodeHits = [];
  for (const file of codeFiles) {
    const rel = relative(rootDir, file);
    const text = readFileSync(file, 'utf8');
    if (/\b(?:spawn|spawnSync|execFile|execFileSync|execFileAsync)\(\s*['"]node['"]/.test(text)) {
      hardcodedNodeHits.push(rel);
    }
  }
  assert.deepEqual(hardcodedNodeHits, [], `禁止硬编码 spawn/execFile("node")，必须使用 process.execPath: ${hardcodedNodeHits.join(', ')}`);

  // 合规红线 6：零外部运行时依赖
  const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
  assert.equal(Object.keys(pkg.dependencies ?? {}).length, 0, 'package.json 不得引入外部运行时 dependencies');

  // 所有 app_* MCP 工具必须逐个声明 _meta.ui.visibility: ['app']，防止泄漏给模型上下文
  const mcpServerSrc = readFileSync(join(rootDir, 'src/mcp/server.ts'), 'utf8');
  const toolsStart = mcpServerSrc.indexOf('const TOOLS: McpToolDefinition[] = [');
  const toolsEnd = mcpServerSrc.indexOf('];', toolsStart);
  assert.ok(toolsStart >= 0 && toolsEnd > toolsStart, '应定位到 src/mcp/server.ts 中的 TOOLS 声明数组');
  const toolsBlock = mcpServerSrc.slice(toolsStart, toolsEnd);
  const appToolMatches = [...toolsBlock.matchAll(/name:\s*'(app_[a-z0-9_]+)'/g)];
  assert.ok(appToolMatches.length >= 14, `应扫描到全部 app_* 工具声明，当前仅 ${appToolMatches.length}`);
  const missingVisibility = [];
  for (let i = 0; i < appToolMatches.length; i++) {
    const startIdx = appToolMatches[i].index;
    const endIdx = i + 1 < appToolMatches.length ? appToolMatches[i + 1].index : toolsBlock.length;
    const snippet = toolsBlock.slice(startIdx, endIdx);
    if (!snippet.includes("_meta: { ui: { visibility: ['app'] } }")) {
      missingVisibility.push(appToolMatches[i][1]);
    }
  }
  assert.deepEqual(missingVisibility, [], `以下 app_* 工具缺少 _meta.ui.visibility = ['app']: ${missingVisibility.join(', ')}`);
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


test('Phase 9–12 安全边界静态门禁：存储白名单、命令审查、引用隔离与宿主布局保护', () => {
  const source = (path) => readFileSync(join(rootDir, path), 'utf8');
  const cleaner = source('src/core/cache-cleaner.ts');
  for (const required of ['validateTarget', 'candidates', 'isSymbolicLink', 'assertNoLinks', 'vscdb', 'keychain', 'activeConversationIds']) {
    assert.ok(cleaner.includes(required), '存储清理必须保留保护：' + required);
  }

  const allowlist = source('src/core/readonly-cmd-allowlist.ts');
  for (const required of ['hasShellMetaOrInjection', 'isSensitiveFilePath', 'requiresForceAsk: true']) {
    assert.ok(allowlist.includes(required), '只读白名单必须保留检查：' + required);
  }

  const quote = source('src/cdp-layer/quote-tray.ts');
  assert.doesNotMatch(quote, /SendUserCascadeMessage|sendUserCascadeMessage|\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b/,
    '引用托盘只能构建本地引用，禁止修改出站消息或接管网络');

  for (const path of ['src/cdp-layer/dom-turbo.ts', 'src/cdp-layer/sidebar-switcher.ts']) {
    let text;
    try { text = source(path); } catch (error) { if (error.code === 'ENOENT') continue; throw error; }
    for (const match of text.matchAll(/\bimport\s+(?:type\s+)?[\s\S]*?\bfrom\s*['"]([^'"]+)['"]/g)) {
      assert.ok(match[1].startsWith('.') || match[1].startsWith('node:'), path + ' 禁止外部运行时依赖：' + match[1]);
    }
    assert.match(text, /\bdispose\s*\(\s*\)/, path + ' 必须提供 dispose 清理能力');

    // 插件自身浮层允许定位；仅检查作用于宿主全局容器的 CSS 与直接样式赋值。
    for (const match of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = match[1].trim();
      if (!/(?:^|[,\s>+~])(?:html|body|main|aside|#root|#app)(?=[\s.#[:>+~,*]|$)/i.test(selector)) continue;
      assert.doesNotMatch(match[2], /(?:^|;)\s*(?:position|transform|z-index)\s*:/i, path + ' 禁止破坏宿主定位：' + selector);
      for (const blur of match[2].matchAll(/(?:-webkit-)?backdrop-filter\s*:\s*([^;}]+)/gi)) {
        assert.match(blur[1].trim(), /^none(?:\s*!important)?$/i, path + ' 禁止开启宿主模糊层');
      }
    }
    const hostRefs = ['document\\.body', 'document\\.documentElement'];
    for (const match of text.matchAll(/\b(?:const|let)\s+(\w+)\s*=\s*(?:this\.)?(?:doc|document)\??\.(?:body|documentElement|querySelector(?:<[^>]+>)?\s*\(\s*['"](?:body|main|aside|#root|#app)['"]\s*\))/g)) {
      hostRefs.push(match[1]);
    }
    const refs = '(?:' + hostRefs.join('|') + '|(?:document|this\\.doc)\\.querySelector\\([\'"](?:body|main|aside|#root|#app)[\'"]\\))';
    assert.doesNotMatch(text, new RegExp(refs + '\\??\\.style\\.(?:position|transform|zIndex|backdropFilter)\\s*=', 'g'),
      path + ' 禁止直接覆盖宿主布局');
    assert.doesNotMatch(text, new RegExp(refs + '\\??\\.style\\.(?:cssText\\s*=|setProperty\\s*\\()[^;\\n]*(?:position|transform|z-index|backdrop-filter)', 'g'),
      path + ' 禁止通过文本样式覆盖宿主布局');
  }
});
