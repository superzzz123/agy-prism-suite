/**
 * 全仓历史 Bug 与隐式不变量确定性属性测试（Property-Based Tests）
 *
 * 设计原则：
 * - 零外部依赖：内置 Mulberry32 确定性 PRNG，支持 `PROP_SEED=<uint32>` 复现任意失败种子；
 * - 单次多入口 esbuild 内存打包，毫秒级高频抽样覆盖 14 大历史缺陷类别与核心隐式不变量；
 * - 任一随机样本触发反例时自动打印 seed、迭代号与最小化样本快照，便于直接回归锁定。
 */

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const DEFAULT_SEED = Number.parseInt(process.env.PROP_SEED || '', 10) || 0x20261210;

/** 确定性 Mulberry32 伪随机数生成器 */
function createRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    bool(p = 0.5) {
      return next() < p;
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    shuffle(arr) {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
    string(alphabet, minLen, maxLen) {
      const len = minLen + Math.floor(next() * (maxLen - minLen + 1));
      let out = '';
      for (let i = 0; i < len; i++) out += alphabet[Math.floor(next() * alphabet.length)];
      return out;
    }
  };
}

/** 属性断言执行器：在指定随机种子下重复执行，失败时精准报告反例上下文 */
function forAll(label, iterations, gen, predicate, seedOffset = 0) {
  const seed = (DEFAULT_SEED + seedOffset) >>> 0;
  const rng = createRng(seed);
  for (let i = 0; i < iterations; i++) {
    const sample = gen(rng, i);
    try {
      predicate(sample, i);
    } catch (err) {
      const preview = (() => {
        try {
          return JSON.stringify(sample, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v));
        } catch {
          return String(sample);
        }
      })();
      const msg = err instanceof Error ? err.message : String(err);
      assert.fail(`[PBT 失败] ${label} (seed=${seed}, iter=${i})\n反例输入: ${preview.slice(0, 600)}\n断言详情: ${msg}`);
    }
  }
}

/** 构造单个 POSIX ustar TAR 头部与数据块（用于纯内存 TAR 模糊测试） */
function buildTarHeader({
  name = 'file.txt',
  prefix = '',
  size = 0,
  typeFlag = '0',
  magic = 'ustar\0',
  version = '00',
  badChecksum = false
}) {
  const header = Buffer.alloc(512, 0);
  header.write(name.slice(0, 100), 0, 'utf8');
  header.write('0000644\0', 100, 'ascii');
  header.write('0000000\0', 108, 'ascii');
  header.write('0000000\0', 116, 'ascii');
  header.write(`${size.toString(8).padStart(11, '0')}\0`, 124, 'ascii');
  header.write(`${Math.floor(Date.now() / 1000).toString(8).padStart(11, '0')}\0`, 136, 'ascii');
  header.fill(0x20, 148, 156);
  header[156] = typeFlag.charCodeAt(0);
  header.write(magic, 257, 'ascii');
  header.write(version, 263, 'ascii');
  if (prefix) header.write(prefix.slice(0, 155), 345, 'utf8');
  let sum = 0;
  for (let i = 0; i < 512; i++) sum += header[i];
  if (badChecksum) sum ^= 0x55;
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'ascii');
  return header;
}

function buildTarEntry(opts, dataBuf = Buffer.alloc(0)) {
  const payload = Buffer.isBuffer(dataBuf) ? dataBuf : Buffer.from(String(dataBuf), 'utf8');
  const size = opts.size ?? payload.length;
  const header = buildTarHeader({ ...opts, size });
  const padLen = (512 - (payload.length % 512)) % 512;
  return Buffer.concat([header, payload, Buffer.alloc(padLen, 0)]);
}

function buildPaxRecord(key, value) {
  const body = ` ${key}=${value}\n`;
  let len = Buffer.byteLength(body, 'utf8') + 1;
  while (true) {
    const candidate = `${len}${body}`;
    const actual = Buffer.byteLength(candidate, 'utf8');
    if (actual === len) return Buffer.from(candidate, 'utf8');
    len = actual;
  }
}

/** 轻量 DOM 节点用于宿主选择器与拓扑属性测试 */
function createDomNode({ tag = 'DIV', testid = '', className = '', attrs = {}, rect = { left: 10, top: 10, width: 320, height: 48, right: 330, bottom: 58 }, textContent = '' } = {}) {
  const attrMap = new Map(Object.entries(attrs));
  if (testid) attrMap.set('data-testid', testid);
  const node = {
    tagName: tag,
    className,
    textContent,
    parentElement: null,
    children: [],
    getBoundingClientRect: () => rect,
    getAttribute: (k) => attrMap.get(k) ?? null,
    hasAttribute: (k) => attrMap.has(k),
    append(...kids) {
      for (const kid of kids) {
        kid.parentElement = node;
        node.children.push(kid);
      }
      return node;
    },
    matches(selector) {
      return selector.split(',').some((part) => {
        const s = part.trim();
        if (!s) return false;
        if (s.startsWith('.')) return className.split(/\s+/).includes(s.slice(1));
        const mTagAttr = /^([a-z]+)\[([^=\]]+)="([^"]+)"\]$/i.exec(s);
        if (mTagAttr) return tag.toLowerCase() === mTagAttr[1].toLowerCase() && attrMap.get(mTagAttr[2]) === mTagAttr[3];
        const mTest = /^\[data-testid="([^"]+)"\]$/.exec(s);
        if (mTest) return testid === mTest[1];
        const mCls = /^\[class\*="([^"]+)"\]$/.exec(s);
        if (mCls) return className.includes(mCls[1]);
        const mAttrEq = /^\[([^=\]]+)="([^"]+)"\]$/.exec(s);
        if (mAttrEq) return attrMap.get(mAttrEq[1]) === mAttrEq[2];
        const mAttr = /^\[([^=\]]+)\]$/.exec(s);
        if (mAttr) return attrMap.has(mAttr[1]);
        return tag.toLowerCase() === s.toLowerCase();
      });
    },
    closest(selector) {
      let cur = node;
      while (cur) {
        if (cur.matches(selector)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelectorAll(selector) {
      const out = [];
      const walk = (n) => {
        for (const ch of n.children) {
          if (ch.matches(selector)) out.push(ch);
          walk(ch);
        }
      };
      walk(node);
      return out;
    },
    querySelector(selector) {
      return node.querySelectorAll(selector)[0] ?? null;
    }
  };
  return node;
}

let bundleDir = '';
const M = {};

before(async () => {
  bundleDir = mkdtempSync(join(tmpdir(), 'agy-prism-pbt-'));
  const entryPoints = {
    pathKey: join(ROOT, 'src/shared/path-key.ts'),
    security: join(ROOT, 'src/shared/security-utils.ts'),
    settings: join(ROOT, 'src/shared/settings.ts'),
    auroraPreset: join(ROOT, 'src/shared/aurora-preset-core.ts'),
    resolver: join(ROOT, 'src/core/taxonomy-project-resolver.ts'),
    taxonomy: join(ROOT, 'src/core/session-taxonomy.ts'),
    selfUpdate: join(ROOT, 'src/core/self-update.ts'),
    fileActions: join(ROOT, 'src/core/file-actions.ts'),
    configBackup: join(ROOT, 'src/core/config-backup.ts'),
    localeLoader: join(ROOT, 'src/core/locale-loader.ts'),
    quota: join(ROOT, 'src/core/quota-service.ts'),
    contextXray: join(ROOT, 'src/core/context-xray.ts'),
    taskProgress: join(ROOT, 'src/core/task-progress.ts'),
    subagentGraph: join(ROOT, 'src/core/subagent-graph.ts'),
    autoTitle: join(ROOT, 'src/core/auto-title-service.ts'),
    sessionSearch: join(ROOT, 'src/core/session-search.ts'),
    lsClient: join(ROOT, 'src/core/ls-client.ts'),
    protobuf: join(ROOT, 'src/core/protobuf.ts'),
    fastTools: join(ROOT, 'src/mcp/fast-tools.ts'),
    protocol: join(ROOT, 'src/mcp/protocol.ts'),
    hostSelectors: join(ROOT, 'src/cdp-layer/host-selectors.ts'),
    hostToast: join(ROOT, 'src/cdp-layer/host-toast.ts'),
    hostRelauncher: join(ROOT, 'src/cdp-layer/host-relauncher.ts'),
    executionState: join(ROOT, 'src/cdp-layer/execution-state.ts'),
    sidebarSwitcher: join(ROOT, 'src/cdp-layer/sidebar-switcher.ts'),
    modelHoldGuard: join(ROOT, 'src/cdp-layer/model-hold-guard.ts'),
    uxPolish: join(ROOT, 'src/cdp-layer/ux-polish.ts'),
    prismFx: join(ROOT, 'src/cdp-layer/prism-fx.ts'),
    prismMascot: join(ROOT, 'src/cdp-layer/prism-mascot.ts'),
    popoverViews: join(ROOT, 'src/cdp-layer/popover-views.ts'),
    pathHover: join(ROOT, 'src/cdp-layer/path-hover-preview.ts'),
    hooksAutoTitle: join(ROOT, 'src/hooks/auto-title.ts')
  };
  await build({
    entryPoints,
    outdir: bundleDir,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    outExtension: { '.js': '.mjs' }
  });
  await Promise.all(
    Object.keys(entryPoints).map(async (key) => {
      M[key] = await import(pathToFileURL(join(bundleDir, `${key}.mjs`)).href);
    })
  );
  M.agyCliProbe = await import(pathToFileURL(join(ROOT, 'src/shared/agy-cli-probe.mjs')).href);
  M.platformProbe = await import(pathToFileURL(join(ROOT, 'src/shared/platform-probe.mjs')).href);
});

after(() => {
  if (bundleDir) rmSync(bundleDir, { recursive: true, force: true });
});

/* =========================================================================
 * 1. 路径键与 UUID 归一化（幂等性、等价折叠、大小写隔离、UNC 边界）
 * ========================================================================= */
test('PBT-01 路径键归一化：严格幂等、尾空格/纯空格 UNC 一致性、POSIX 大小写隔离与前后端别名同口径', () => {
  const { normalizeWorkspacePathKey, normalizeUuidProjectKey, resolveCanonicalAliasFromMap } = M.pathKey;

  // 显式锁定已发现的幂等性与 legacy UNC 反例
  const knownEdgeCases = [
    '/a/b /',
    '/a/b ',
    'file:///home/dev/app%20',
    'file:///C:/app%20',
    '\\\\host\\   \\',
    '\\\\host\\share\\sub \\',
    'unc://host/   ',
    '//Users/Alice/App',
    '//Users/alice/app',
    'file://server/share/a/../b',
    'file://server/share/..',
    'file://server',
    'file:///home/dev/repo#frag',
    'team\\web'
  ];
  for (const input of knownEdgeCases) {
    const once = normalizeWorkspacePathKey(input);
    const twice = normalizeWorkspacePathKey(once);
    assert.equal(twice, once, `normalizeWorkspacePathKey 非幂等: input=${JSON.stringify(input)}, once=${JSON.stringify(once)}, twice=${JSON.stringify(twice)}`);
  }
  assert.equal(normalizeWorkspacePathKey('\\\\host\\   \\'), '', '纯空格 UNC share 必须拒绝返回空串');

  // 随机路径生成器：250 轮覆盖 POSIX / Windows / UNC / file:// / 尾空格 / 重复分隔符 / . / ..
  const segPool = ['Users', 'Alice', 'alice', 'Work', 'App ', '  ', 'repo-1', '.', '..', 'a b', '中文目录'];
  forAll(
    'normalizeWorkspacePathKey 严格幂等',
    250,
    (rng) => {
      const kind = rng.int(0, 5);
      const count = rng.int(1, 5);
      const segs = Array.from({ length: count }, () => rng.pick(segPool));
      const padL = rng.bool(0.3) ? '  ' : '';
      const padR = rng.bool(0.3) ? '  ' : '';
      if (kind === 0) return `${padL}/${segs.join('/')}${rng.bool(0.4) ? '/' : ''}${padR}`;
      if (kind === 1) return `${padL}//${segs.join('/')}${rng.bool(0.4) ? '/' : ''}${padR}`;
      if (kind === 2) return `${padL}${rng.pick(['C:', 'c:', 'D:'])}\\${segs.join('\\')}${rng.bool(0.4) ? '\\' : ''}${padR}`;
      if (kind === 3) return `${padL}\\\\${rng.pick(['Server', 'nas-01', 'host'])}\\${segs.join('\\')}${rng.bool(0.4) ? '\\' : ''}${padR}`;
      if (kind === 4) return `${padL}unc://${rng.pick(['Server', 'host'])}/${segs.join('/')}${padR}`;
      return `${padL}file:///${segs.map((s) => encodeURIComponent(s)).join('/')}${padR}`;
    },
    (input) => {
      const once = normalizeWorkspacePathKey(input);
      assert.equal(normalizeWorkspacePathKey(once), once, 'f(f(x)) 必须等于 f(x)');
      if (once) {
        assert.equal(once.trim(), once, '规范化输出绝不能带首尾空白');
      }
    },
    101
  );

  // POSIX 区分大小写不变量
  forAll(
    'POSIX 路径严格区分大小写且不转为 unc://',
    100,
    (rng) => {
      const name = rng.string('abcdefghijklmnopqrstuvwxyz', 3, 8);
      return { upper: `//Users/${name.toUpperCase()}/Repo`, lower: `//Users/${name}/Repo` };
    },
    ({ upper, lower }) => {
      const k1 = normalizeWorkspacePathKey(upper);
      const k2 = normalizeWorkspacePathKey(lower);
      assert.ok(!k1.startsWith('unc://') && !k2.startsWith('unc://'));
      assert.notEqual(k1, k2);
    },
    102
  );

  // UUID 幂等小写 + 前端别名表支持 legacy UNC 兼容查询
  const uuid = '11111111-2222-3333-4444-555555555555';
  assert.equal(normalizeUuidProjectKey(uuid.toUpperCase()), uuid);
  assert.equal(
    resolveCanonicalAliasFromMap('//server/share/app', { 'unc://server/share/app': uuid }),
    uuid,
    '前端 resolveCanonicalAliasFromMap 应与服务端一致兼容历史 //server/share 键查询 unc:// 别名'
  );
  // 环状别名表必终止
  assert.equal(typeof resolveCanonicalAliasFromMap('/a', { '/a': '/b', '/b': '/a' }), 'string');
});

/* =========================================================================
 * 2. 多项目等价键隔离（POSIX 大小写不折叠、不跨平台桥接、共享目录阻断）
 * ========================================================================= */
test('PBT-02 项目解析器隔离：POSIX 双斜杠大小写不串项目、不跨平台桥接、大写 conversationId 不绕过校验', () => {
  const { collectEquivalentProjectKeysForAction, resolveUniqueProjectUuidForPath, normalizeTaxonomyProjectArgs } = M.resolver;
  const emptyIndex = { projectLabels: {}, projectAliases: {}, pathToProjectIds: new Map() };

  // 反例 A：//Users/Alice/App 与 //Users/alice/app 绝不能被归入同一等价键集合
  const storeCase = {
    version: 1,
    updatedAtMs: 1,
    folders: [
      { id: 'fA', name: 'A', projectKey: '//Users/Alice/App', parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1 },
      { id: 'fB', name: 'B', projectKey: '//Users/alice/app', parentId: null, sortOrder: 1, createdAtMs: 1, updatedAtMs: 1 }
    ],
    tags: [],
    sessions: {},
    autoRules: [],
    orderMap: {}
  };
  const eqCase = collectEquivalentProjectKeysForAction({ action: 'move_folder', folderId: 'fA' }, storeCase, emptyIndex);
  assert.ok(!eqCase.includes('//Users/alice/app'), `POSIX 大小写不同路径不得被合并进等价集: ${JSON.stringify(eqCase)}`);

  // 反例 B：//server/share/app 不得同时桥接 /server/share/app 与 unc://server/share/app
  const storeBridge = {
    ...storeCase,
    folders: [
      { id: 'fP', name: 'P', projectKey: '/server/share/app', parentId: null, sortOrder: 0, createdAtMs: 1, updatedAtMs: 1 },
      { id: 'fL', name: 'L', projectKey: '//server/share/app', parentId: null, sortOrder: 1, createdAtMs: 1, updatedAtMs: 1 },
      { id: 'fU', name: 'U', projectKey: 'unc://server/share/app', parentId: null, sortOrder: 2, createdAtMs: 1, updatedAtMs: 1 }
    ]
  };
  const eqBridge = collectEquivalentProjectKeysForAction({ action: 'move_folder', folderId: 'fL' }, storeBridge, emptyIndex);
  assert.ok(!(eqBridge.includes('/server/share/app') && eqBridge.includes('unc://server/share/app')), `不得把 POSIX /server/share/app 与 Windows unc://server/share/app 桥接在同一等价集: ${JSON.stringify(eqBridge)}`);

  // 反例 C：多项目共享目录时绝不回退 projectAliases
  const sharedIndex = {
    projectAliases: { '/shared/repo': 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' },
    pathToProjectIds: new Map([['/shared/repo', new Set(['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'])]])
  };
  assert.equal(resolveUniqueProjectUuidForPath('/shared/repo', sharedIndex), '');

  // 反例 D：normalizeTaxonomyProjectArgs 对大写 conversationId 不得绕过真实归属强校验
  const realPid = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const foreignPid = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const cid = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const summaries = new Map([[cid, { projectId: realPid, projectLabel: 'Real', workspacePaths: ['/work/real'] }]]);
  const index = {
    projectLabels: { [realPid]: 'Real', [foreignPid]: 'Foreign' },
    projectAliases: { '/work/real': realPid },
    pathToProjectIds: new Map([['/work/real', new Set([realPid])]])
  };
  const normAssign = normalizeTaxonomyProjectArgs(
    { action: 'assign', folderId: 'fA', conversationId: cid.toUpperCase(), projectKey: foreignPid },
    storeCase,
    index,
    summaries
  );
  assert.equal(normAssign.projectKey, realPid, '大写 conversationId 不得绕过真实会话项目强校验');
});

/* =========================================================================
 * 3. 分区树状态机 PBT + ReDoS 五类绕过拦截 + 原型污染免疫
 * ========================================================================= */
test('PBT-03 分区树状态机与 ReDoS 防护：森林无环、顺序一致、大写 UUID 规则命中与五类 ReDoS 全拦截', () => {
  const {
    createFolder,
    moveFolder,
    reorderFolders,
    deleteFolder,
    assignSessionTaxonomy,
    reorderSessionsInFolder,
    upsertAutoRule,
    evaluateAutoRules,
    normalizeTaxonomyStore
  } = M.taxonomy;

  // 已核实的 ReDoS 绕过（含 P0-6 括号隔离、串联分支分组、`|` 重置与变长区间绕过）必须全部被拒
  const evilRegexes = [
    '(a+){020}b',
    '(a+){0,020}b',
    'a+a+a+b',
    `${'(a|a)?'.repeat(16)}b`,
    `${'a{1,4096}'.repeat(5)}b`,
    `${'a?'.repeat(30)}${'a'.repeat(30)}`,
    '(.+)+',
    '(a|aa)+$',
    '(a+)\\1',
    `${'(.+)'.repeat(12)}b`,
    `${'(?:.+)'.repeat(6)}b`,
    `${'(a|aa)'.repeat(24)}b`,
    `${'(a|aa)'.repeat(4)}b`,
    `${'((.+)|x)'.repeat(4)}b`,
    `${'(a?)'.repeat(16)}${'a'.repeat(16)}`,
    `${'((a|a)?)'.repeat(6)}b`,
    `${'(a{1,3})'.repeat(6)}b`,
    `${'('.repeat(20)}a${')'.repeat(20)}`
  ];
  const emptyStore = normalizeTaxonomyStore(null);
  for (const pattern of evilRegexes) {
    assert.throws(
      () => upsertAutoRule(emptyStore, { name: 'r', enabled: true, matchType: 'regex', pattern, addTags: [] }),
      /正则/,
      `ReDoS 正则必须被拦截: ${pattern}`
    );
  }
  // 合法安全正则（含真实语言包常用模式与固定/轻量变长区间）仍须放行
  for (const safe of [
    '^BUG-[0-9]+',
    '^(fix|bug)?[-:]\\d+',
    '^feat\\([a-z]+\\):',
    '^Turn (\\d+) of (\\d+)$',
    '^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$',
    '^v\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}$',
    '^\\d{4}-\\d{2}-\\d{2}$'
  ]) {
    assert.doesNotThrow(() => upsertAutoRule(emptyStore, { name: 'ok', enabled: true, matchType: 'regex', pattern: safe, addTags: [] }), `安全正则不应误杀: ${safe}`);
  }

  // 反例：连续两次 reorderSessionsInFolder(store, '', ...) 后 sortOrder 必须与 orderMap[''] 严格一致无重复
  let ordStore = emptyStore;
  ordStore = reorderSessionsInFolder(ordStore, '', ['c1', 'c2']);
  ordStore = reorderSessionsInFolder(ordStore, '', ['c3', 'c4']);
  assert.deepEqual(ordStore.orderMap[''], ['c3', 'c4', 'c1', 'c2']);
  const orders = ordStore.orderMap[''].map((id) => ordStore.sessions[id].sortOrder);
  assert.deepEqual(orders, [0, 1, 2, 3], 'orderMap 顺序必须与各 session.sortOrder 严格一一对应');

  // 反例：assignSessionTaxonomy 新建条目必须保留 tags 数组
  const assigned = assignSessionTaxonomy(emptyStore, 'conv-new', { folderId: null }).store;
  assert.ok(Array.isArray(assigned.sessions['conv-new'].tags), '新建 session 覆盖必须初始化 tags 数组');

  // 反例：evaluateAutoRules 必须归一化大写 UUID projectKey
  const pid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const ruleStore = upsertAutoRule(emptyStore, {
    name: 'bug',
    enabled: true,
    projectKey: pid,
    matchType: 'keyword',
    pattern: 'FixBug',
    addTags: ['t1']
  }).store;
  assert.equal(evaluateAutoRules('FixBug #1', pid.toUpperCase(), ruleStore).matchedRuleIds.length, 1, '大写 UUID 应命中规范化后的项目规则');

  // 随机操作序列 Stateful Model-Based PBT（120 步）
  const projects = ['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '/Users/dev/App'];
  const sessions = ['s1', 's2', 's3', 's4', 's5'];
  forAll(
    '分区树随机操作序列不变量',
    30,
    (rng) => Array.from({ length: 18 }, () => ({
      op: rng.pick(['create', 'move', 'reorder', 'delete', 'assign', 'reorderSess']),
      proj: rng.pick(projects),
      sess: rng.pick(sessions),
      idxA: rng.int(0, 10),
      idxB: rng.int(0, 10)
    })),
    (ops) => {
      let st = normalizeTaxonomyStore(null);
      for (const step of ops) {
        try {
          if (step.op === 'create') {
            const sameProj = st.folders.filter((f) => f.projectKey === step.proj);
            const parent = sameProj.length > 0 && step.idxA % 2 === 0 ? sameProj[step.idxA % sameProj.length].id : null;
            st = createFolder(st, { projectKey: step.proj, name: `F-${step.idxA}`, parentId: parent }).store;
          } else if (step.op === 'move' && st.folders.length >= 2) {
            const f = st.folders[step.idxA % st.folders.length];
            const target = step.idxB % 3 === 0 ? null : st.folders[step.idxB % st.folders.length].id;
            st = moveFolder(st, f.id, target).store;
          } else if (step.op === 'reorder') {
            const roots = st.folders.filter((f) => f.projectKey === step.proj && !f.parentId);
            if (roots.length >= 2) {
              st = reorderFolders(st, step.proj, null, [roots[roots.length - 1].id]);
            }
          } else if (step.op === 'delete' && st.folders.length > 0) {
            st = deleteFolder(st, st.folders[step.idxA % st.folders.length].id).store;
          } else if (step.op === 'assign') {
            const f = st.folders.length > 0 && step.idxA % 2 === 0 ? st.folders[step.idxA % st.folders.length] : null;
            st = assignSessionTaxonomy(st, step.sess, { folderId: f ? f.id : null, projectKey: f ? f.projectKey : step.proj }).store;
          } else if (step.op === 'reorderSess') {
            st = reorderSessionsInFolder(st, '', [step.sess]);
          }
        } catch {
          // 合法拒绝（如跨项目/成环/超深）后原 st 不变
        }
        // 核验全局树不变量：无环、父子同项目、深度有界
        const byId = new Map(st.folders.map((f) => [f.id, f]));
        for (const f of st.folders) {
          const seen = new Set([f.id]);
          let cur = f.parentId;
          let depth = 0;
          while (cur) {
            assert.ok(!seen.has(cur), '分区树出现环');
            seen.add(cur);
            const p = byId.get(cur);
            assert.ok(p, '分区树出现悬空 parentId');
            assert.equal(p.projectKey, f.projectKey, '父子分区 projectKey 必须一致');
            cur = p.parentId;
            depth += 1;
            assert.ok(depth <= 32, '分区树深度超上限');
          }
        }
      }
    },
    301
  );

  // 原型污染免疫
  const dirty = JSON.parse('{"version":1,"sessions":{"__proto__":{"folderId":"x"},"constructor":{"folderId":"y"},"ok":{"folderId":null}},"orderMap":{"__proto__":["a"],"prototype":["b"]}}');
  const cleaned = normalizeTaxonomyStore(dirty);
  assert.equal(({}).folderId, undefined);
  assert.equal(Object.hasOwn(cleaned.sessions, '__proto__'), false);
  assert.equal(Object.hasOwn(cleaned.sessions, 'constructor'), false);
  assert.equal(Object.hasOwn(cleaned.orderMap, 'prototype'), false);
});

/* =========================================================================
 * 4. 纯 Node TAR.GZ 解压安全、URL 白名单与 Semver 严格弱序
 * ========================================================================= */
test('PBT-04 自更新 TAR.GZ 安全、URL 端口/凭据校验与 Semver 全序性', () => {
  const { inspectTarGzBufferBeforeExtract, isSafeUpdateUrl, compareSemver, parseGitHubReleasesAtom } = M.selfUpdate;

  // 合法随机归档（含多字节 UTF-8 PAX 路径 + 0 字节目录）必须 100% 通过
  forAll(
    '合法 TAR.GZ 归档完备通过',
    40,
    (rng) => {
      const dirName = `pkg-${rng.string('abcdef0123456789', 3, 6)}`;
      const fileName = rng.bool(0.5) ? `${dirName}/文件-${rng.int(1, 99)}.txt` : `${dirName}/src/mod_${rng.int(1, 99)}.js`;
      const content = Buffer.from(rng.string('hello世界0123456789\n', 0, 120), 'utf8');
      const usePax = Buffer.byteLength(fileName, 'utf8') > 20 || rng.bool(0.5);
      const chunks = [buildTarEntry({ name: `${dirName}/`, typeFlag: '5', size: 0 })];
      if (usePax) {
        const paxData = buildPaxRecord('path', fileName);
        chunks.push(buildTarEntry({ name: 'PaxHeader/f', typeFlag: 'x' }, paxData));
        chunks.push(buildTarEntry({ name: 'placeholder.txt', typeFlag: '0' }, content));
      } else {
        chunks.push(buildTarEntry({ name: fileName, typeFlag: '0' }, content));
      }
      chunks.push(Buffer.alloc(1024, 0));
      return gzipSync(Buffer.concat(chunks));
    },
    (gz) => {
      assert.doesNotThrow(() => inspectTarGzBufferBeforeExtract(gz));
    },
    401
  );

  // 对抗变异：全部必须抛安全拦截异常
  const validFile = buildTarEntry({ name: 'plugin.json', typeFlag: '0' }, Buffer.from('{}'));
  const eof2 = Buffer.alloc(1024, 0);
  const adversarialCases = [
    ['根目录占位带非零载荷', Buffer.concat([buildTarEntry({ name: '.', typeFlag: '0' }, Buffer.alloc(512, 0x41)), validFile, eof2])],
    ['反斜杠尾目录被当普通文件', Buffer.concat([buildTarEntry({ name: 'dist\\', typeFlag: '0' }, Buffer.from('x')), eof2])],
    ['尾部小于512字节非零垃圾', Buffer.concat([validFile, Buffer.from('HIDDEN_TAIL_DATA')])],
    ['单零块后隐藏非零条目', Buffer.concat([validFile, Buffer.alloc(512, 0), buildTarEntry({ name: 'evil.js', typeFlag: '0' }, Buffer.from('1')), eof2])],
    ['目录携带非零体积', Buffer.concat([buildTarEntry({ name: 'dir/', typeFlag: '5' }, Buffer.from('abc')), eof2])],
    ['软链接条目', Buffer.concat([buildTarEntry({ name: 'link', typeFlag: '2' }), validFile, eof2])],
    ['硬链接条目', Buffer.concat([buildTarEntry({ name: 'hard', typeFlag: '1' }), validFile, eof2])],
    ['路径穿越', Buffer.concat([buildTarEntry({ name: 'a/../../etc/passwd', typeFlag: '0' }, Buffer.from('x')), eof2])],
    ['ustar prefix 绝对路径', Buffer.concat([buildTarEntry({ name: 'evil', prefix: '/etc', magic: 'ustar\0', typeFlag: '0' }, Buffer.from('x')), eof2])],
    ['oldgnu 绝对路径', Buffer.concat([buildTarEntry({ name: '/etc/evil', magic: 'ustar  \0', typeFlag: '0' }, Buffer.from('x')), eof2])],
    ['校验和篡改', Buffer.concat([buildTarEntry({ name: 'ok.txt', typeFlag: '0', badChecksum: true }, Buffer.from('x')), eof2])],
    ['Windows 保留设备名', Buffer.concat([buildTarEntry({ name: 'sub/CON.txt', typeFlag: '0' }, Buffer.from('x')), eof2])],
    ['超过上限的元头洪泛', Buffer.concat([...Array.from({ length: 5005 }, () => buildTarEntry({ name: 'Pax/x', typeFlag: 'x' }, Buffer.alloc(0))), validFile, eof2])]
  ];
  for (const [label, tarBuf] of adversarialCases) {
    assert.throws(
      () => inspectTarGzBufferBeforeExtract(gzipSync(tarBuf)),
      /安全拦截|压缩包/,
      `TAR 对抗样本未被拦截: ${label}`
    );
  }

  // isSafeUpdateUrl 必须拦截非默认端口与嵌入式凭据
  assert.equal(isSafeUpdateUrl('https://github.com/superzzz123/agy-prism-suite/releases/download/v0.4.1/pkg.tar.gz'), true);
  assert.equal(isSafeUpdateUrl('https://github.com:8443/superzzz123/agy-prism-suite/releases/download/v0.4.1/pkg.tar.gz'), false);
  assert.equal(isSafeUpdateUrl('https://user:pass@github.com/superzzz123/agy-prism-suite/releases/download/v0.4.1/pkg.tar.gz'), false);

  // Semver 严格弱序（反自反、反对称、传递性）
  forAll(
    'compareSemver 严格弱序',
    150,
    (rng) => {
      const mk = () => `${rng.bool(0.3) ? 'v' : ''}${rng.int(0, 5)}.${rng.int(0, 9)}.${rng.int(0, 15)}`;
      return [mk(), mk(), mk()];
    },
    ([a, b, c]) => {
      assert.equal(compareSemver(a, a), 0);
      assert.equal(Math.sign(compareSemver(a, b)) + Math.sign(compareSemver(b, a)), 0);
      if (compareSemver(a, b) <= 0 && compareSemver(b, c) <= 0) {
        assert.ok(compareSemver(a, c) <= 0);
      }
    },
    402
  );

  // Atom 预发布过滤
  const atomXml = `<feed><entry><title>v0.5.0-beta.1</title><link href="https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.5.0-beta.1"/><content>beta</content></entry><entry><title>v0.4.2</title><link href="https://github.com/superzzz123/agy-prism-suite/releases/tag/v0.4.2"/><content>stable</content></entry></feed>`;
  const parsed = parseGitHubReleasesAtom(atomXml);
  assert.ok(parsed.every((e) => !/-(?:alpha|beta|rc|canary)/i.test(e.tagName)));
});

/* =========================================================================
 * 5. 只读 Git 白名单防 PARSE_OPT_OPTARG 注入与路径牢笼
 * ========================================================================= */
test('PBT-05 fast-tools：拦截可选参数 Git 标志走私、悬空软链越界，放行 ..foo.ts 与有界 fitUtf8', async (t) => {
  const { validateReadonlyGitArgs, handleBatchSearch, handleQuickOutline, handleRunChecks } = M.fastTools;

  // 实测 P0 反例：PARSE_OPT_OPTARG 空格消费走私必须 100% 拦截
  const smugglingCmds = [
    'log -n 1 --pretty --output=/tmp/pwn.txt --format=format:pwn',
    'show --pretty --output=/tmp/pwn.txt --format=format:pwn HEAD',
    'blame --abbrev --contents=/etc/passwd package.json',
    'log -n 1 --pretty --ext-diff',
    'show --pretty --ext-diff HEAD',
    'log -n 1 --pretty --textconv',
    'diff --word-diff --output=/tmp/x',
    'log --since --output=/tmp/x',
    'branch --contains --delete main',
    'tag --points-at -d v0.1.0',
    'grep -O vim foo',
    'log --output=/tmp/x',
    'status -- :(top)../etc/passwd',
    'show HEAD:../secret.txt'
  ];
  for (const cmd of smugglingCmds) {
    assert.equal(validateReadonlyGitArgs(cmd).ok, false, `必须拦截危险 git 参数走私: ${cmd}`);
  }

  // 合法只读参数（含等号形式 --pretty=oneline / --format=%h / --abbrev=8）必须通过
  const safeCmds = [
    'status --short -b',
    'log -n 5 --oneline --format=%h',
    'log --pretty=short --since=2026-01-01',
    'show --stat --pretty=medium HEAD',
    'diff --stat --word-diff=plain HEAD~1',
    'blame -L 1,20 --abbrev=8 src/index.ts',
    'branch -a --sort=-committerdate',
    'grep -n -e foo -- src/index.ts'
  ];
  for (const cmd of safeCmds) {
    assert.equal(validateReadonlyGitArgs(cmd).ok, true, `合法只读 git 命令不应被误杀: ${cmd}`);
  }

  // 随机对抗生成：在白名单子命令中随机注入黑名单选项
  const badFlags = ['--output=/tmp/x', '--contents=/etc/passwd', '--ext-diff', '--textconv', '--exec=sh', '-D', '--delete', '--force'];
  const optArgFlags = ['--pretty', '--abbrev', '--word-diff', '--format', '--date', '--contains', '--points-at'];
  forAll(
    '随机 Git 可选值标志走私零漏放',
    120,
    (rng) => `${rng.pick(['log', 'show', 'diff', 'blame', 'branch', 'tag'])} ${rng.pick(optArgFlags)} ${rng.pick(badFlags)}`,
    (cmd) => {
      assert.equal(validateReadonlyGitArgs(cmd).ok, false, `随机走私命令被漏放: ${cmd}`);
    },
    501
  );

  // 工作区路径牢笼：合法 `..foo.ts` 放行，悬空软链指向外部被拦截，畸形入参不抛未捕获异常
  const ws = mkdtempSync(join(tmpdir(), 'agy-prism-fast-pbt-'));
  const outside = join(tmpdir(), `agy-prism-outside-missing-${Date.now()}`);
  t.after(() => rmSync(ws, { recursive: true, force: true }));
  writeFileSync(join(ws, '..foo.ts'), 'export const ok = 1;\n', 'utf8');
  symlinkSync(outside, join(ws, 'dangling-escape'));

  const outlineOk = handleQuickOutline({ cwd: ws, paths: ['..foo.ts'] });
  assert.ok(!outlineOk.content[0].text.includes('安全拦截'), `合法双点前缀文件 ..foo.ts 不应被误判越界: ${outlineOk.content[0].text}`);

  const outlineDangling = handleQuickOutline({ cwd: ws, paths: ['dangling-escape'] });
  assert.match(outlineDangling.content[0].text, /安全拦截|符号链接/, '指向外部的悬空软链必须被路径牢笼拦截');

  const badBatch = await handleBatchSearch({ cwd: ws, queries: [null, { type: 'text' }] });
  assert.ok(badBatch.content[0].text.length > 0, '畸形 queries 项不应抛未捕获异常');

  const badChecks = await handleRunChecks({ cwd: ws, commands: [null, {}] });
  assert.equal(badChecks.isError, true, '畸形 commands 项应返回结构化错误而非抛未捕获异常');
});

/* =========================================================================
 * 6. Webhook SSRF、敏感文件、trimUtf8 与外部仓库链接白名单
 * ========================================================================= */
test('PBT-06 安全工具与外链：Webhook SSRF 全拦截且不误杀 fcm/fd 域名、trimUtf8 保界无孤立代理、外链锁端口去控制符', () => {
  const { isAllowedWebhookUrl, trimUtf8, isSensitiveFilePath } = M.security;
  const { isAllowedRepoExternalUrl } = M.fileActions;

  // 必须拦截的 SSRF 绕过地址
  const blockedUrls = [
    'https://localhost./hook',
    'https://sub.localhost./hook',
    'https://printer.local./hook',
    'https://[fe90::1]/hook',
    'https://[febf::1]/hook',
    'https://[::127.0.0.1]/hook',
    'https://[64:ff9b::169.254.169.254]/hook',
    'https://[2002:7f00:0001::1]/hook',
    'https://[ff02::1]/hook',
    'https://[fc00::1]/hook',
    'https://[fd12:3456::1]/hook',
    'https://198.18.0.1/hook',
    'https://224.0.0.1/hook',
    'https://169.254.169.254/latest/meta-data'
  ];
  for (const url of blockedUrls) {
    assert.equal(isAllowedWebhookUrl(url), false, `SSRF 地址未被拦截: ${url}`);
  }

  // 不得误杀 fc/fd 开头的合法公网域名
  for (const okUrl of ['https://fcm.googleapis.com/fcm/send', 'https://fdic.gov/webhook', 'https://open.feishu.cn/open-apis/bot/v2/hook/abc']) {
    assert.equal(isAllowedWebhookUrl(okUrl), true, `合法公网域名不应被误杀: ${okUrl}`);
  }

  // 外链白名单必须拦截非默认端口、控制符与反斜杠
  assert.equal(isAllowedRepoExternalUrl('https://github.com:8443/superzzz123/agy-prism-suite'), false);
  assert.equal(isAllowedRepoExternalUrl('https://github.com/superzzz123/agy-prism-suite\r\n/issues'), false);
  assert.equal(isAllowedRepoExternalUrl('https://github.com\\superzzz123/agy-prism-suite'), false);
  assert.equal(isAllowedRepoExternalUrl('https://github.com/superzzz123/agy-prism-suite/issues'), true);

  // 敏感文件边界
  assert.equal(isSensitiveFilePath('/w/keystore.p12').sensitive, true);
  assert.equal(isSensitiveFilePath('/w/cert.pem.').sensitive, true);
  assert.equal(isSensitiveFilePath('/w/.envrc').sensitive, true);

  // trimUtf8 随机 CJK + emoji 保界且不切碎 UTF-16 代理对
  const chars = ['a', '中', '文', '🚀', '✨', '`', '\n', 'Ω'];
  const loneSurrogateRe = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
  forAll(
    'trimUtf8 保字节上界且无孤立代理对',
    120,
    (rng) => ({
      text: Array.from({ length: rng.int(5, 160) }, () => rng.pick(chars)).join(''),
      maxBytes: rng.int(24, 240)
    }),
    ({ text, maxBytes }) => {
      const out = trimUtf8(text, maxBytes);
      assert.ok(Buffer.byteLength(out, 'utf8') <= maxBytes, `超字节上界: actual=${Buffer.byteLength(out, 'utf8')}, max=${maxBytes}`);
      assert.equal(loneSurrogateRe.test(out), false, '不得切碎 UTF-16 代理对');
    },
    601
  );
});

/* =========================================================================
 * 7. 设置规范化幂等、TTL 键防污染、备份脱敏与语言包 ReDoS 防护
 * ========================================================================= */
test('PBT-07 配置与语言包：mergeSettings 幂等、TTL 拒危险键、脱敏清本机路径、语言包防 ReDoS 与超长 code', (t) => {
  const { mergeSettings, normalizeMascotRoster, ALL_MASCOT_SPECIES, saveSettings } = M.settings;
  const { exportConfigBackup } = M.configBackup;
  const { createFolder, saveTaxonomyStore, loadTaxonomyStore } = M.taxonomy;
  const { sanitizeCustomLocalePack } = M.localeLoader;

  // mergeSettings 幂等性 + 官方仓库锁定 + TTL 防原型键
  forAll(
    'mergeSettings 严格幂等且锁定更新源',
    80,
    (rng) => ({
      appearance: { theme: rng.pick(['obsidian', 'paper', 'snow', 'invalid-theme']) },
      telemetry: { cacheTtlOverridesSec: JSON.parse('{"constructor":120,"prototype":90,"gemini":180,"opus":99999}') },
      updates: { repoUrl: rng.pick(['https://evil.test/repo', 'file:///tmp/x', 'https://github.com/superzzz123/agy-prism-suite']) },
      fastSuite: { upstreamRepo: rng.pick(['file:///tmp/evil', 'http://evil.test/fast.git']) },
      layer2Cdp: { mascotRoster: Array.from({ length: rng.int(0, 12) }, () => rng.pick([...ALL_MASCOT_SPECIES, 'unknown-pet'])) }
    }),
    (raw) => {
      const once = mergeSettings(raw);
      const twice = mergeSettings(once);
      assert.deepEqual(twice, once, 'mergeSettings 必须严格幂等');
      assert.equal(once.updates.repoUrl, 'https://github.com/superzzz123/agy-prism-suite');
      assert.equal(once.fastSuite.upstreamRepo, 'https://github.com/INK-Q/agy-fast.git');
      assert.equal(Object.hasOwn(once.telemetry.cacheTtlOverridesSec, 'constructor'), false);
      assert.equal(Object.hasOwn(once.telemetry.cacheTtlOverridesSec, 'prototype'), false);
      const roster = normalizeMascotRoster(raw.layer2Cdp.mascotRoster, 'prism-sprite', false);
      assert.ok(roster.length >= 1 && roster.length <= 6);
      assert.equal(new Set(roster).size, roster.length);
    },
    701
  );

  // sanitized 导出必须脱敏本机路径型 projectKey
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-san-pbt-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  saveSettings(dir, { notifications: { webhookUrl: 'https://open.feishu.cn/open-apis/bot/v2/hook/secret999', webhookEnabled: true } });
  const st0 = loadTaxonomyStore(dir);
  const st1 = createFolder(st0, { projectKey: '/Users/wangrong/secret-corp/app', name: '核心' }).store;
  saveTaxonomyStore(dir, st1);
  const exp = exportConfigBackup(dir, { mode: 'sanitized', saveToFile: false });
  assert.ok(!exp.json.includes('/Users/wangrong/secret-corp'), '脱敏导出不得泄露本机绝对路径');
  assert.ok(!exp.json.includes('secret999'), '脱敏导出不得泄露 Webhook 密钥');

  // sanitizeCustomLocalePack：拦截 ReDoS、超长 code 与 Windows 保留文件名
  assert.equal(sanitizeCustomLocalePack({ code: 'aa-'.repeat(100) + 'aa', exact: {} }), null, '超长 locale code 必须拒绝');
  assert.equal(sanitizeCustomLocalePack({ code: 'con', exact: {} }), null, 'Windows 保留名 con 必须拒绝');
  const pack = sanitizeCustomLocalePack({
    code: 'ja',
    patterns: [
      { pattern: '(a+){020}b', replace: 'x' },
      { pattern: '^Turn (\\d+)$', replace: '第 $1 ターン' }
    ]
  });
  assert.ok(pack);
  assert.equal(pack.patterns.length, 1, '语言包 ReDoS 正则条目必须被过滤，安全条目保留');
});

/* =========================================================================
 * 8. 宿主选择器 DOM 拓扑（aux-pane-split 永不误排除、零尺寸口径一致、Toast 避让）
 * ========================================================================= */
test('PBT-08 宿主 DOM 拓扑：aux-pane-split 内主输入框永不误杀、次级面板必排除、零尺寸口径一致与主题类可逆', () => {
  const { buildHostSelector, hasNativeComposerIndicator, detectForkedBannerBottom, probeHostCompatSnapshot } = M.hostSelectors;
  const { computeHostToastAnchor } = M.hostToast;
  const { syncHostBodyThemeClass } = M.prismFx;

  const sidePanelSel = buildHostSelector('sideQuestionPanel');
  assert.doesNotMatch(sidePanelSel, /aux-pane-split/);

  // 100 棵随机嵌套 DOM 树：主输入框处于 aux-pane-split 中任意深度
  forAll(
    '随机 DOM 树中 aux-pane-split 内主输入框永不误排除',
    100,
    (rng) => ({
      mainDepth: rng.int(1, 5),
      sideKind: rng.pick(['side-question-panel', 'focus-scope', 'subagent-tab-conversation']),
      zeroW: rng.bool(0.5),
      zeroH: rng.bool(0.5)
    }),
    ({ mainDepth, sideKind, zeroW, zeroH }) => {
      const root = createDomNode({ tag: 'BODY' });
      const auxSplit = createDomNode({ testid: 'aux-pane-split' });
      let cur = createDomNode({ testid: 'conversation-view' });
      auxSplit.append(cur);
      for (let d = 0; d < mainDepth; d++) {
        const wrap = createDomNode({ className: `wrap-${d}` });
        cur.append(wrap);
        cur = wrap;
      }
      const mainComposer = createDomNode({ className: 'surface-composer-card' });
      const mainTrigger = createDomNode({ tag: 'BUTTON', testid: 'model-selector-trigger' });
      mainComposer.append(mainTrigger);
      cur.append(mainComposer);

      const sideWrap =
        sideKind === 'focus-scope'
          ? createDomNode({ attrs: { 'data-side-panel-focus-scope': 'true' } })
          : createDomNode({ testid: sideKind });
      const sideTrigger = createDomNode({ tag: 'BUTTON', testid: 'model-selector-trigger' });
      sideWrap.append(sideTrigger);
      auxSplit.append(sideWrap);

      // 零宽或零高原生指示器：hasNativeComposerIndicator 与 probeHostCompatSnapshot 必须口径一致
      const ind = createDomNode({
        testid: 'context-usage-indicator',
        rect: { left: 0, top: 0, width: zeroW ? 0 : 40, height: zeroH ? 0 : 20, right: zeroW ? 0 : 40, bottom: zeroH ? 0 : 20 }
      });
      mainComposer.append(ind);
      root.append(auxSplit);

      assert.equal(mainTrigger.closest(sidePanelSel), null, 'aux-pane-split 内主输入框 trigger 绝不能被排除');
      assert.ok(sideTrigger.closest(sidePanelSel) !== null, `次级面板 (${sideKind}) trigger 必须被排除`);
      assert.equal(
        hasNativeComposerIndicator(mainComposer),
        probeHostCompatSnapshot(root).hasNativeContextIndicator,
        'hasNativeComposerIndicator 与 probeHostCompatSnapshot 对零宽高元素判定必须一致'
      );
    },
    801
  );

  // 异常高/离屏 forked-from 横幅不得强返 76
  const body = createDomNode({ tag: 'BODY' });
  body.append(createDomNode({ testid: 'forked-from-banner', rect: { left: 0, top: 400, width: 500, height: 80, right: 500, bottom: 480 } }));
  assert.equal(detectForkedBannerBottom(body), null, '越界/离屏 forked-from-banner 不得误返 76');

  // Toast 锚点有界
  forAll(
    'computeHostToastAnchor 坐标有限且在顶部安全区',
    80,
    (rng) => ({
      headerBottom: rng.int(0, 200),
      viewportWidth: rng.int(360, 2560),
      composerRect: { left: 100, right: 800, top: 600, bottom: 700, width: 700, height: 100 }
    }),
    (args) => {
      const a = computeHostToastAnchor(args);
      assert.ok(Number.isFinite(a.top) && a.top >= 44 && a.top <= 136);
      assert.ok(Number.isFinite(a.left) && Number.isFinite(a.maxWidth) && a.maxWidth > 0);
    },
    802
  );

  // syncHostBodyThemeClass 严格可逆
  const makeClassList = (init) => {
    const s = new Set(init);
    return {
      contains: (c) => s.has(c),
      add: (...cs) => cs.forEach((c) => s.add(c)),
      remove: (...cs) => cs.forEach((c) => s.delete(c)),
      toggle: (c, force) => {
        const next = force ?? !s.has(c);
        if (next) s.add(c);
        else s.delete(c);
        return next;
      },
      snapshot: () => [...s].sort()
    };
  };
  forAll(
    'syncHostBodyThemeClass 严格可逆',
    40,
    (rng) => ({
      htmlInit: rng.bool(0.5) ? ['dark'] : [],
      bodyInit: rng.bool(0.5) ? ['dark', 'custom'] : ['custom'],
      theme: rng.pick(['obsidian', 'paper', 'snow', 'tokyo']),
      enabled: rng.bool(0.8)
    }),
    ({ htmlInit, bodyInit, theme, enabled }) => {
      const attrs = new Map();
      const prevDoc = globalThis.document;
      globalThis.document = {
        documentElement: {
          classList: makeClassList(htmlInit),
          style: { colorScheme: '' },
          getAttribute: (k) => attrs.get(k) ?? null,
          setAttribute: (k, v) => attrs.set(k, String(v)),
          removeAttribute: (k) => attrs.delete(k)
        },
        body: { classList: makeClassList(bodyInit) }
      };
      try {
        const restore = syncHostBodyThemeClass(theme, enabled);
        restore();
        assert.deepEqual(globalThis.document.documentElement.classList.snapshot(), [...htmlInit].sort());
        assert.deepEqual(globalThis.document.body.classList.snapshot(), [...bodyInit].sort());
        assert.equal(globalThis.document.documentElement.style.colorScheme, '');
      } finally {
        if (prevDoc === undefined) delete globalThis.document;
        else globalThis.document = prevDoc;
      }
    },
    803
  );
});

/* =========================================================================
 * 9. 执行态状态机不变量（防卡死、新对话隔离、余晖互斥）
 * ========================================================================= */
test('PBT-09 执行态状态机：error 不被残留子代理卡死 running、新对话不被残留按钮误判、状态与极光严格自洽', () => {
  const { resolveEffectiveExecutionState } = M.executionState;

  // 显式锁定已发现反例 1：tp.phase === 'error' + 残留活跃子代理不得卡死 running
  const errWithStaleSubagent = resolveEffectiveExecutionState({
    currentConversationId: 'c1',
    payloadConversationId: 'c1',
    isNewChat: false,
    host: { hasCancelButton: false, fiberIsRunning: false, conversationId: 'c1' },
    serverRunState: 'RUN_STATE_IDLE',
    taskProgress: { phase: 'error', activeSubagentCount: 1 },
    activeSubagentCount: 1,
    previousRunning: true,
    pendingEndTransition: false
  });
  assert.equal(errWithStaleSubagent.isRunning, false, '主会话已进入 error 时不得被残留活跃子代理拉回 running');
  assert.equal(errWithStaleSubagent.phase, 'error');

  // 显式锁定已发现反例 2：空白新对话页有残留停止按钮不得进入 running
  const blankNewChat = resolveEffectiveExecutionState({
    currentConversationId: '',
    payloadConversationId: '',
    isNewChat: true,
    host: { hasCancelButton: true, fiberIsRunning: null, conversationId: '' },
    serverRunState: null,
    taskProgress: null,
    activeSubagentCount: 0,
    previousRunning: false,
    pendingEndTransition: false
  });
  assert.equal(blankNewChat.isRunning, false, '空白新对话页不应因残留停止按钮误判为运行态');

  // 200 轮笛卡尔随机状态机不变量校验
  const phases = ['idle', 'thinking', 'running_tool', 'waiting_subagent', 'paused', 'completed', 'error', null];
  const runStates = ['RUN_STATE_RUNNING', 'RUN_STATE_IDLE', 'RUN_STATE_CANCELLING', null];
  forAll(
    'resolveEffectiveExecutionState 笛卡尔不变量',
    200,
    (rng) => {
      const cids = ['', 'c1', 'c2'];
      const phase = rng.pick(phases);
      return {
        currentConversationId: rng.pick(cids),
        payloadConversationId: rng.pick(cids),
        isNewChat: rng.bool(0.25),
        host: {
          hasCancelButton: rng.bool(0.35),
          fiberIsRunning: rng.pick([true, false, null]),
          conversationId: rng.pick(cids)
        },
        serverRunState: rng.pick(runStates),
        taskProgress: phase ? { phase, activeSubagentCount: rng.int(0, 2) } : null,
        activeSubagentCount: rng.int(0, 2),
        previousRunning: rng.bool(0.4),
        pendingEndTransition: rng.bool(0.3)
      };
    },
    (input) => {
      const res = resolveEffectiveExecutionState(input);
      if (res.isRunning) {
        assert.equal(res.auroraState, 'working');
        assert.equal(res.didJustComplete || res.didJustError || res.didJustPause, false);
      }
      if (!res.isRunning && res.phase === 'paused') {
        assert.equal(res.auroraState, 'idle', '暂停态绝不燃起极光');
      }
      if (!input.previousRunning && !input.pendingEndTransition) {
        assert.equal(res.didJustComplete || res.didJustError || res.didJustPause, false, '非边沿不得触发结束事件');
      }
      if (input.isNewChat) {
        assert.equal(res.isRunning, false, '空白新对话页绝不进入 running');
      }
    },
    901
  );
});

/* =========================================================================
 * 10. CDP 重启熔断守卫、进程树防环与 PowerShell 弯引号防护
 * ========================================================================= */
test('PBT-10 host-relauncher：熔断器抗 NaN 与时钟回拨、工作区含 language_server 不误漏主进程、弯单引号转义', () => {
  const {
    evaluateRelaunchGuard,
    isProcessDescendantOf,
    detectMacDesktopHost,
    buildWindowsRelaunchPowerShellScript,
    buildWindowsDetachedTriggerScript
  } = M.hostRelauncher;

  const baseGuard = {
    lastAttemptAtMs: 1_000_000,
    lastBarePid: 1001,
    windowStartMs: 1_000_000,
    attemptsInWindow: 2,
    lastTargetApp: '/Applications/Antigravity.app',
    lastResult: 'triggered',
    lastMessage: ''
  };

  // 反例：NaN nowMs 不得绕过熔断
  assert.equal(evaluateRelaunchGuard(baseGuard, 1002, Number.NaN).allow, false, 'nowMs=NaN 绝不可放行重启');
  // 反例：时钟回拨且 attemptsInWindow 已达上限时必须触发 loop_breaker 而非卡在 min_gap_cooldown
  const skewDecision = evaluateRelaunchGuard(baseGuard, 1002, 500_000);
  assert.equal(skewDecision.allow, false);
  assert.equal(skewDecision.reason, 'loop_breaker', '时钟回拨且窗内尝试已满上限时应上报 loop_breaker');

  // 反例：工作区参数路径含 language_server 不得漏检主进程
  const detected = detectMacDesktopHost([
    { pid: 777, ppid: 1, command: '/Applications/Antigravity.app/Contents/MacOS/Antigravity /Users/dev/language_server_demo' }
  ]);
  assert.equal(detected.state, 'bare', '主进程命令行参数包含 language_server 目录名时不得误判为 none');

  // 反例：PowerShell 弯单引号转义
  const psScript = buildWindowsRelaunchPowerShellScript("C:\\Users\\O\u2019Connor\\cfg.json");
  assert.ok(!psScript.includes("O\u2019Connor") || psScript.includes("O\u2019\u2019Connor") || !psScript.includes('\u2019'), 'Windows PowerShell 脚本必须防御 Unicode 弯单引号闭合');
  assert.match(buildWindowsDetachedTriggerScript(), /\\u2018|\\u2019|2018|2019/, 'Windows 触发脚本须拦截或转义 Unicode 弯单引号');

  // 随机含环进程树必有限步终止
  forAll(
    'isProcessDescendantOf 含环图必终止',
    100,
    (rng) => {
      const n = rng.int(2, 12);
      const entries = Array.from({ length: n }, (_, idx) => ({ pid: idx + 2, ppid: rng.int(1, n + 1), command: 'p' }));
      return { entries, child: rng.int(2, n + 1), ancestor: rng.int(2, n + 1) };
    },
    ({ entries, child, ancestor }) => {
      assert.equal(typeof isProcessDescendantOf(entries, child, ancestor), 'boolean');
    },
    1001
  );
});

/* =========================================================================
 * 11. 配额窗口、Context X-Ray、Task Progress 与 Subagent Graph 数值边界
 * ========================================================================= */
test('PBT-11 配额/遥测/进度/子代理：周窗不翻转、无 NaN/Infinity 穿透、Markdown 叶子不跨节不计代码块', () => {
  const { resolveQuotaWindowKind, computeWeeklyPaceBenchmark } = M.quota;
  const { computeCacheTtlStatus, buildContextXrayReport } = M.contextXray;
  const { parseMarkdownChecklistLeaves } = M.taskProgress;
  const { collectActiveSubagentCandidates } = M.subagentGraph;

  const now = 1_750_000_000_000;
  // 反例：周窗进入最后 12h 时，带显式 Weekly fallbackText 不得翻转为 5h
  assert.equal(resolveQuotaWindowKind(undefined, now + 6 * 3_600_000, now, 'Weekly Quota'), 'weekly');
  assert.equal(resolveQuotaWindowKind(undefined, now + 15 * 3_600_000, now, ''), 'weekly');
  assert.equal(resolveQuotaWindowKind(undefined, now + 3 * 3_600_000, now, ''), '5h');

  // computeWeeklyPaceBenchmark 无 NaN/Infinity 穿透
  forAll(
    'computeWeeklyPaceBenchmark 有限有界',
    120,
    (rng) => ({
      kind: rng.pick(['weekly', '5h', 'unknown']),
      pct: rng.pick([0, 50, 100, -10, 150, Number.NaN, Number.POSITIVE_INFINITY]),
      resetAtMs: rng.pick([null, Number.NaN, now - 1000, now + rng.int(1000, 8 * 86_400_000)]),
      nowMs: rng.pick([now, Number.NaN, Number.POSITIVE_INFINITY])
    }),
    ({ kind, pct, resetAtMs, nowMs }) => {
      const r = computeWeeklyPaceBenchmark(kind, pct, resetAtMs, nowMs);
      if (r.weeklyPaceExpectedPercent !== null) {
        assert.ok(Number.isFinite(r.weeklyPaceExpectedPercent) && r.weeklyPaceExpectedPercent >= 0 && r.weeklyPaceExpectedPercent <= 100);
      }
      if (r.weeklyPaceDeltaPercent !== null) {
        assert.ok(Number.isFinite(r.weeklyPaceDeltaPercent));
      }
    },
    1101
  );

  // computeCacheTtlStatus 拒绝 Infinity/NaN override 与非有限时间
  const ttlRes = computeCacheTtlStatus({
    modelName: 'claude-opus',
    turns: [],
    lastRequestAtMs: now - 10_000,
    overridesSec: { opus: Number.POSITIVE_INFINITY },
    nowMs: Number.NaN
  });
  assert.ok(Number.isFinite(ttlRes.ttlSec), 'ttlSec 不得为 Infinity/NaN');
  assert.ok(ttlRes.remainingSec === null || Number.isFinite(ttlRes.remainingSec), 'remainingSec 不得为 NaN/Infinity');

  // buildContextXrayReport：负 token / NaN maxTokens 仍保持 usagePercent ∈ [0, 100] 且有限
  const xrayNeg = buildContextXrayReport({
    session: {
      conversationId: 'c1',
      modelName: 'gemini-4',
      contextUsedTokens: -5000,
      contextMaxTokens: 200000,
      contextUsagePercent: -2.5,
      turns: [],
      categories: []
    }
  });
  assert.ok(Number.isFinite(xrayNeg.usagePercent) && xrayNeg.usagePercent >= 0 && xrayNeg.usagePercent <= 100);
  const xrayNaN = buildContextXrayReport({
    session: {
      conversationId: 'c2',
      modelName: 'gemini-4',
      contextUsedTokens: 10000,
      contextMaxTokens: Number.NaN,
      contextUsagePercent: 999,
      turns: [],
      categories: []
    }
  });
  assert.ok(Number.isFinite(xrayNaN.observedCeilingTokens) && xrayNaN.observedCeilingTokens > 0);
  assert.ok(Number.isFinite(xrayNaN.usagePercent) && xrayNaN.usagePercent >= 0 && xrayNaN.usagePercent <= 100);

  // parseMarkdownChecklistLeaves：不跨章节吞任务、不计 fenced code block 内复选框
  const md = '## Phase 1\n- [x] Task A\n\n## Phase 2\n  - [ ] Task B\n```md\n- [ ] Fake Code Block Task\n```';
  const leaves = parseMarkdownChecklistLeaves(md);
  assert.deepEqual(
    leaves.map((l) => l.title),
    ['Task A', 'Task B'],
    '跨章节缩进变化不得吞掉上一节任务，且不得计入围栏代码块内的复选框'
  );

  // collectActiveSubagentCandidates：maxCandidates=NaN 不得坍塌为空数组
  const summaries = new Map([
    ['root', { conversationId: 'root', lastModifiedMs: now, notFullyIdle: true, killed: false }],
    ['sub1', { conversationId: 'sub1', parentConversationId: 'root', runStatus: 'CASCADE_RUN_STATUS_RUNNING', lastModifiedMs: now, killed: false }]
  ]);
  const cands = collectActiveSubagentCandidates(summaries, { maxCandidates: Number.NaN, nowMs: now });
  assert.ok(cands.length >= 1, 'maxCandidates=NaN 应回退默认值而非返回空数组');
});

/* =========================================================================
 * 12. 自动标题敏感词边界、会话分组守恒与侧栏未知状态容错
 * ========================================================================= */
test('PBT-12 自动标题/会话分组/侧栏状态：不误杀 task-progress、拦 D:\\ 路径、未知 state 不崩且分组计数守恒', () => {
  const { validateTitleCandidate } = M.autoTitle;
  const { groupSessionsByLifecycle } = M.sessionSearch;
  const { resolveSessionStatusVisual } = M.sidebarSwitcher;

  // 反例：正常技术词含 sk- 子串不应误杀，真实 sk- 令牌与非 C: 盘路径必须拦截
  assert.ok(validateTitleCandidate('排查 task-progress 状态异常'), '不应误杀 task-progress');
  assert.ok(validateTitleCandidate('优化 disk-cleanup 定时任务'), '不应误杀 disk-cleanup');
  assert.ok(validateTitleCandidate('Flask-Admin 权限配置'), '不应误杀 Flask-Admin');
  assert.equal(validateTitleCandidate('密钥 sk-abc123456 泄露'), null, '独立 sk- 密钥必须拦截');
  assert.equal(validateTitleCandidate('重构 D:\\secret\\prod 模块'), null, '非 C 盘 Windows 路径必须拦截');

  // 反例：groupSessionsByLifecycle 首条空 workspace 不得锁死 byProject.workspace
  const pid = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const grouped = groupSessionsByLifecycle([
    { conversationId: 'c1', title: 'A', projectId: pid, workspace: '', archived: false, pinned: false, lastModifiedMs: Date.now() },
    { conversationId: 'c2', title: 'B', projectId: pid, workspace: 'MyApp', archived: false, pinned: false, lastModifiedMs: Date.now() - 1000 }
  ]);
  assert.equal(grouped.counts.active + grouped.counts.dormant + grouped.counts.archived, grouped.counts.total);
  assert.equal(grouped.byProject[0].workspace, 'MyApp', '同项目后续会话携带真实 workspace 时不应被首条空值锁死');

  // 反例：resolveSessionStatusVisual 遇到未知/畸形 state 不得返回 undefined shortLabel 或未钳制注入串
  for (const badState of ['paused', 'unknown_v99', '"><script>alert(1)</script>', '']) {
    const vis = resolveSessionStatusVisual(badState);
    assert.equal(typeof vis.shortLabel, 'string', `未知 state=${badState} 的 shortLabel 必须为字符串`);
    assert.ok(vis.shortLabel.length > 0);
    assert.equal(typeof vis.label, 'string');
    assert.ok(['running', 'waiting_input', 'waiting_approval', 'unread_done', 'idle', 'error', 'stalled'].includes(vis.state));
  }
});

/* =========================================================================
 * 13. 长按状态机、IME 解绑、宠物舞台几何、极光周期、缓存倒计时与 Protobuf 模糊测试
 * ========================================================================= */
test('PBT-13 状态机/几何/极光/倒计时/Protobuf/CLI 探针随机属性不变量', () => {
  const { ModelHoldGuard } = M.modelHoldGuard;
  const { ImeCompositionGuard } = M.uxPolish;
  const { computeMascotStageLayout } = M.prismMascot;
  const { evalAuroraWaveCrest, computeAuroraSpeedRate } = M.prismFx;
  const { computeCacheTtlCountdown } = M.popoverViews;
  const { decodeFields } = M.protobuf;
  const { resolveWindowsCmdShim } = M.agyCliProbe;
  const { isEphemeralCommitMessageSession, isDesktopPath } = M.hooksAutoTitle;

  // ModelHoldGuard：短按绝不触发，多指/移出绝不永久锁 click
  forAll(
    'ModelHoldGuard 无误触无死锁',
    80,
    (rng) => ({
      holdMs: rng.int(1, 70),
      moveDx: rng.int(-30, 30),
      moveDy: rng.int(-30, 30)
    }),
    ({ holdMs, moveDx, moveDy }) => {
      const g = new ModelHoldGuard({ visualDelayMs: 90, triggerMs: 420 });
      const rect = { left: 100, top: 100, right: 220, bottom: 132 };
      const down = g.onPointerDown({
        isEnabled: true,
        isBypassed: false,
        isModelLabOpen: false,
        isInModelLab: false,
        isModelTrigger: true,
        isNativeMenuOpen: false,
        isImeComposing: false,
        button: 0,
        hasModifier: false,
        isPrimary: true,
        pointerId: 1,
        clientX: 150,
        clientY: 115,
        triggerRect: rect,
        now: 1000
      });
      assert.equal(down.action, 'start_hold');
      g.onPointerMove({ pointerId: 1, clientX: 150 + moveDx, clientY: 115 + moveDy, now: 1000 + Math.floor(holdMs / 2) });
      const up = g.onPointerUp({ pointerId: 1, now: 1000 + holdMs });
      assert.equal(up.swallow, false, '短按绝不可吞掉单击');
      assert.equal(g.isPressing(), false);
      assert.equal(g.isTriggeredHeld(), false);
    },
    1301
  );

  // ImeCompositionGuard 在 Node 22 EventTarget 上解绑彻底
  const target = new EventTarget();
  const guard = new ImeCompositionGuard();
  const detach = guard.attach(target);
  target.dispatchEvent(new Event('compositionstart'));
  assert.equal(guard.isComposing(), true);
  detach();
  assert.equal(guard.isComposing(), false);
  target.dispatchEvent(new Event('compositionstart'));
  assert.equal(guard.isComposing(), false, 'detach 后不得再响应 compositionstart');

  // 宠物舞台几何有界
  forAll(
    'computeMascotStageLayout 舞台与槽位几何有界',
    120,
    (rng) => ({ rosterSize: rng.int(-3, 15), availW: rng.int(160, 2600) }),
    ({ rosterSize, availW }) => {
      const layout = computeMascotStageLayout(rosterSize, availW);
      assert.ok(layout.slots.length >= 1 && layout.slots.length <= 6);
      assert.ok(layout.stageW <= availW + 0.01);
      for (const s of layout.slots) {
        assert.ok(Number.isFinite(s.x) && s.x >= 20 && s.x <= layout.stageW - 20);
        assert.ok(Number.isFinite(s.scale) && s.scale >= 0.55 && s.scale <= 1.15);
      }
    },
    1302
  );

  // 极光周期与速度单调
  forAll(
    'evalAuroraWaveCrest 无缝周期 & computeAuroraSpeedRate 单调有界',
    100,
    (rng) => ({ u: rng.next(), p: rng.next() * 10, t1: rng.next() * 200, t2: rng.next() * 200 }),
    ({ u, p, t1, t2 }) => {
      assert.ok(Math.abs(evalAuroraWaveCrest(u, p) - evalAuroraWaveCrest(u + 1, p)) < 1e-12);
      const lo = Math.min(t1, t2);
      const hi = Math.max(t1, t2);
      const rLo = computeAuroraSpeedRate(lo);
      const rHi = computeAuroraSpeedRate(hi);
      assert.ok(rLo >= 0.2 && rHi <= 5 && rLo <= rHi + 1e-12);
    },
    1303
  );
  assert.equal(computeAuroraSpeedRate(Number.NaN), 1);
  assert.equal(computeAuroraSpeedRate(Number.POSITIVE_INFINITY), 1);

  // 缓存倒计时随 nowMs 单调非增且有界
  forAll(
    'computeCacheTtlCountdown 单调有界',
    80,
    (rng) => {
      const last = 1_700_000_000_000;
      const d1 = rng.int(0, 600_000);
      const d2 = d1 + rng.int(0, 600_000);
      return { last, ttlSec: rng.int(30, 900), now1: last + d1, now2: last + d2 };
    },
    ({ last, ttlSec, now1, now2 }) => {
      const ttlObj = { modelFamily: 'gemini', ttlSec, lastRequestAtMs: last, remainingSec: ttlSec, state: 'warm' };
      const a = computeCacheTtlCountdown(ttlObj, now1);
      const b = computeCacheTtlCountdown(ttlObj, now2);
      assert.ok(a && b);
      assert.ok(a.remainingSec >= 0 && a.remainingSec <= ttlSec);
      assert.ok(b.remainingSec >= 0 && b.remainingSec <= ttlSec);
      assert.ok(a.remainingSec >= b.remainingSec, '倒计时必须随时间推进单调非增');
    },
    1304
  );

  // Protobuf 随机畸形字节流必终止不崩溃
  forAll(
    'decodeFields 抗随机畸形字节流',
    120,
    (rng) => Buffer.from(Array.from({ length: rng.int(0, 64) }, () => rng.int(0, 255))),
    (buf) => {
      const fields = decodeFields(buf);
      assert.ok(fields instanceof Map);
    },
    1305
  );

  // Windows shim 永不将裸解释器作为 command 返回
  const shim = resolveWindowsCmdShim('@echo off\r\n"node.exe" "%~dp0\\..\\agy\\cli.js" %*\r\n', 'C:\\bin\\agy.cmd', () => true);
  assert.ok(!shim || !/node\.exe$/i.test(shim.command) || shim.prefixArgs.length > 0);

  // Stop Hook 临时会话识别与桌面路径段精确
  assert.equal(isEphemeralCommitMessageSession({ trajectoryType: 23 }), true);
  assert.equal(isEphemeralCommitMessageSession({ trajectoryType: ' COMMIT_MESSAGE ' }), true);
  assert.equal(
    isDesktopPath({ transcriptPath: '/Users/dev/.gemini/antigravity/conversations/antigravity-cli-demo/transcript.jsonl' }),
    true
  );
  assert.equal(
    isDesktopPath({ transcriptPath: '/Users/dev/.gemini/antigravity-cli/brain/c1/transcript.jsonl' }),
    false
  );
});

/* =========================================================================
 * 14. MCP Stdio 帧解析器（随机分片 + 重复头恢复同步）与 LS 回环端点端口校验
 * ========================================================================= */
test('PBT-14 MCP 帧解析器随机分片与异常头同步 + LS 回环端点端口 0 拦截', () => {
  // 需配合薄导出 createStdioFrameParser 与 normalizeLoopbackLsEndpoint
  assert.equal(typeof M.protocol.createStdioFrameParser, 'function', 'protocol.ts 应导出纯帧解析器 createStdioFrameParser');
  assert.equal(typeof M.lsClient.normalizeLoopbackLsEndpoint, 'function', 'ls-client.ts 应导出 normalizeLoopbackLsEndpoint');

  // LS 回环端点端口校验：拒绝 :0 与公网地址，放行合法回环
  assert.equal(M.lsClient.normalizeLoopbackLsEndpoint('http://127.0.0.1:0'), null, '端口 0 必须拒绝');
  assert.equal(M.lsClient.normalizeLoopbackLsEndpoint('https://evil.example:443'), null, '非回环地址必须拒绝');
  assert.ok(M.lsClient.normalizeLoopbackLsEndpoint('http://127.0.0.1:54321'));
  assert.ok(M.lsClient.normalizeLoopbackLsEndpoint('http://[::1]:54321'));

  // 重复 Content-Length 走私头之后紧跟合法帧，必须精准恢复同步不吞下一帧
  const received = [];
  const parser = M.protocol.createStdioFrameParser((req) => received.push(req));
  const goodBody = JSON.stringify({ jsonrpc: '2.0', id: 42, method: 'ping' });
  const badAndGood = Buffer.from(
    `Content-Length: 10\r\nContent-Length: 10\r\n\r\n{"a":1234}Content-Length: ${Buffer.byteLength(goodBody, 'utf8')}\r\n\r\n${goodBody}`,
    'utf8'
  );
  parser.push(badAndGood);
  assert.equal(received.length, 1, '重复 Content-Length 异常帧后的合法帧绝不能被吞掉');
  assert.equal(received[0].id, 42);

  // 随机 1..19 字节任意分片：混合多条合法 Content-Length 帧 + null 帧，全部合法帧必须按原序完整还原
  forAll(
    'createStdioFrameParser 随机任意分片无损还原',
    80,
    (rng) => {
      const count = rng.int(1, 6);
      const ids = [];
      const parts = [];
      for (let i = 0; i < count; i++) {
        if (rng.bool(0.2)) {
          parts.push(Buffer.from('Content-Length: 4\r\n\r\nnull', 'utf8'));
        }
        const id = i + 1;
        ids.push(id);
        const body = JSON.stringify({ jsonrpc: '2.0', id, method: 'ping', params: { txt: rng.string('abc中文🚀', 0, 20) } });
        parts.push(Buffer.from(`Content-Length: ${Buffer.byteLength(body, 'utf8')}\r\n\r\n${body}`, 'utf8'));
      }
      const stream = Buffer.concat(parts);
      const chunks = [];
      for (let off = 0; off < stream.length; ) {
        const step = rng.int(1, 19);
        chunks.push(stream.subarray(off, off + step));
        off += step;
      }
      return { ids, chunks };
    },
    ({ ids, chunks }) => {
      const got = [];
      const p = M.protocol.createStdioFrameParser((req) => got.push(req.id));
      for (const ch of chunks) p.push(ch);
      assert.deepEqual(got, ids);
    },
    1401
  );
});
