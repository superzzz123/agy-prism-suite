import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

async function importTs(relPath) {
  const result = await build({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node22'
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}

const backupMod = await importTs('src/core/config-backup.ts');
const settingsMod = await importTs('src/shared/settings.ts');
const taxonomyMod = await importTs('src/core/session-taxonomy.ts');
const localeMod = await importTs('src/core/locale-loader.ts');
const settingsViewMod = await importTs('src/app-ui/settings-view.ts');

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function createTempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-backup-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('全量配置备份：导出并完整还原 settings、提示词片段、分区标签归类规则与自定义语言包', (t) => {
  const srcDir = createTempDir(t);
  const dstDir = createTempDir(t);

  // 1) 在源目录写入完整四类配置
  settingsMod.saveSettings(srcDir, {
    appearance: { theme: 'tokyo', accentPreset: 'cobalt', motionLevel: 'subtle', compactDensity: true },
    autoTitle: { enabled: true, model: 'gemini-3.8-flash', customPrompt: '请输出简短中文标题' },
    defaultModel: { enabled: true, modelLabel: 'Gemini 4 Neon', effort: 'High', elementSymbol: 'Ne' },
    notifications: {
      radarEnabled: true,
      webhookEnabled: true,
      webhookProvider: 'feishu',
      webhookUrl: 'https://open.feishu.cn/open-apis/bot/v2/hook/full-backup-secret-123'
    },
    guardrails: {
      readonlyCommandAllowlistEnabled: true,
      readonlyCommandCustomPrefixes: ['/Users/demo/bin/my-readonly-tool', 'git log']
    },
    workspaceUx: { quickSwitcherShortcut: 'mod+k', edgeDockEnabled: true },
    layer2Cdp: { enabled: true, mascot: true, mascotRoster: ['prism-sprite', 'quantum-fox', 'quad-star'] }
  });

  backupMod.savePromptSnippetsFile(srcDir, [
    {
      id: 'custom-1',
      trigger: 'deploy',
      title: '发布前检查',
      content: '检查分支、单测和构建产物',
      scope: 'project',
      projectKey: '/Users/demo/work/app',
      tags: ['release'],
      updatedAtMs: 1700000000000
    }
  ]);

  let store = taxonomyMod.loadTaxonomyStore(srcDir);
  const folderRes = taxonomyMod.createFolder(store, { projectKey: '/Users/demo/work/app', name: '核心需求', color: '#3b82f6' });
  store = folderRes.store;
  const tagRes = taxonomyMod.upsertTag(store, { id: 'tag-p0', name: 'P0紧急', color: '#ef4444', description: '线上故障优先' });
  store = tagRes.store;
  store = taxonomyMod.upsertAutoRule(store, {
    name: '自动标记故障',
    enabled: true,
    projectKey: '/Users/demo/work/app',
    matchType: 'keyword',
    pattern: 'FixBug',
    targetFolderId: folderRes.folder.id,
    addTags: [tagRes.tag.id]
  }).store;
  store = taxonomyMod.assignSessionTaxonomy(store, 'conv-abc-123', {
    folderId: folderRes.folder.id,
    tags: [tagRes.tag.id]
  }).store;
  taxonomyMod.saveTaxonomyStore(srcDir, store);

  localeMod.saveCustomLocalePack(srcDir, {
    code: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    direction: 'ltr',
    builtin: false,
    exact: { Settings: '設定' },
    patterns: [{ pattern: '^Turn (\\d+)$', replace: '第 $1 ターン' }],
    pluginUi: { 'tab.overview': '概要' }
  });

  // 2) 全量导出并落地本机备份目录
  const exported = backupMod.exportConfigBackup(srcDir, { mode: 'full', saveToFile: true });
  assert.equal(exported.ok, true);
  assert.equal(exported.mode, 'full');
  assert.equal(exported.schema, backupMod.CONFIG_BACKUP_SCHEMA_V2);
  assert.deepEqual(exported.strippedFields, []);
  assert.ok(exported.savedPath && existsSync(exported.savedPath));
  assert.equal(exported.summary.settingsSections, settingsMod.KNOWN_SETTING_SECTIONS.length);
  assert.equal(exported.summary.snippetsCount, 1);
  assert.equal(exported.summary.foldersCount, 1);
  assert.equal(exported.summary.tagsCount, 1);
  assert.equal(exported.summary.autoRulesCount, 1);
  assert.equal(exported.summary.sessionsCount, 1);
  assert.equal(exported.summary.customLocalesCount, 1);
  assert.equal(exported.summary.includesSecrets, true);
  assert.ok(exported.json.includes('full-backup-secret-123'));
  assert.ok(exported.json.includes('/Users/demo/bin/my-readonly-tool'));

  // 本机备份列表可列出刚生成的存档
  const listed = backupMod.listConfigBackups(srcDir);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].fileName, exported.fileName);
  assert.equal(listed[0].backupType, 'full');

  // 3) 在全新目标目录执行完整还原（restoreSecrets=true）
  const imported = backupMod.importConfigBackup(dstDir, { rawJson: exported.json, restoreSecrets: true });
  assert.equal(imported.ok, true);
  assert.equal(imported.backupType, 'full');
  assert.equal(imported.imported.settings, true);
  assert.equal(imported.imported.snippetsRestored, true);
  assert.equal(imported.imported.snippetsCount, 1);
  assert.equal(imported.imported.taxonomyRestored, true);
  assert.equal(imported.imported.foldersCount, 1);
  assert.equal(imported.imported.tagsCount, 1);
  assert.equal(imported.imported.autoRulesCount, 1);
  assert.equal(imported.imported.sessionsCount, 1);
  assert.equal(imported.imported.customLocalesCount, 1);
  assert.equal(imported.imported.restoredSecrets, true);

  const restoredSettings = settingsMod.loadSettings(dstDir);
  assert.equal(restoredSettings.appearance.theme, 'tokyo');
  assert.equal(restoredSettings.appearance.accentPreset, 'cobalt');
  assert.equal(restoredSettings.defaultModel.modelLabel, 'Gemini 4 Neon');
  assert.equal(restoredSettings.notifications.webhookEnabled, true);
  assert.equal(restoredSettings.notifications.webhookUrl, 'https://open.feishu.cn/open-apis/bot/v2/hook/full-backup-secret-123');
  assert.deepEqual(restoredSettings.layer2Cdp.mascotRoster, ['prism-sprite', 'quantum-fox', 'quad-star']);
  assert.ok(restoredSettings.guardrails.readonlyCommandCustomPrefixes.includes('/Users/demo/bin/my-readonly-tool'));

  const restoredSnippets = backupMod.loadPromptSnippetsFile(dstDir);
  assert.equal(restoredSnippets.isDefault, false);
  assert.equal(restoredSnippets.items.length, 1);
  assert.equal(restoredSnippets.items[0].trigger, 'deploy');

  const restoredTaxonomy = taxonomyMod.loadTaxonomyStore(dstDir);
  assert.equal(restoredTaxonomy.folders[0].name, '核心需求');
  assert.equal(restoredTaxonomy.tags[0].name, 'P0紧急');
  assert.equal(restoredTaxonomy.autoRules[0].pattern, 'FixBug');
  assert.equal(restoredTaxonomy.sessions['conv-abc-123'].folderId, folderRes.folder.id);

  const restoredLocales = localeMod.scanCustomLocalePacks(dstDir);
  assert.equal(restoredLocales.length, 1);
  assert.equal(restoredLocales[0].code, 'ja');
  assert.equal(restoredLocales[0].exact.Settings, '設定');
});

test('配置备份安全边界：脱敏导出、默认不覆写 Webhook、路径穿越与符号链接防护、向后兼容 v1/裸 JSON', (t) => {
  const dir = createTempDir(t);
  settingsMod.saveSettings(dir, {
    notifications: { webhookEnabled: true, webhookUrl: 'https://open.feishu.cn/open-apis/bot/v2/hook/local-orig' },
    guardrails: { readonlyCommandCustomPrefixes: ['/Users/alice/secret-bin'] }
  });
  backupMod.savePromptSnippetsFile(dir, [
    {
      id: 'sec-1',
      trigger: 's',
      title: '含令牌',
      content: 'Authorization: Bearer sk-1234567890abcdef123456',
      scope: 'project',
      projectKey: '/Users/alice/private-repo',
      tags: [],
      updatedAtMs: 0
    }
  ]);

  // 脱敏模式自动剔除凭据与个人路径
  const sanitized = backupMod.exportConfigBackup(dir, { mode: 'sanitized', saveToFile: true });
  assert.ok(!sanitized.json.includes('local-orig'));
  assert.ok(!sanitized.json.includes('sk-1234567890abcdef123456'));
  assert.ok(!sanitized.json.includes('/Users/alice/private-repo'));
  assert.ok(sanitized.strippedFields.includes('notifications.webhookUrl'));
  assert.ok(sanitized.strippedFields.includes('promptSnippets.content'));
  assert.ok(sanitized.strippedFields.includes('promptSnippets.projectKey'));

  // restoreSecrets 未开启时，外部恶意 webhookUrl 不可覆盖本机配置
  const external = JSON.parse(sanitized.json);
  external.settings.notifications.webhookUrl = 'https://evil.example.com/steal';
  external.settings.notifications.webhookEnabled = true;
  const safeImport = backupMod.importConfigBackup(dir, { rawJson: JSON.stringify(external), restoreSecrets: false });
  assert.equal(safeImport.ok, true);
  assert.equal(safeImport.settings.notifications.webhookUrl, 'https://open.feishu.cn/open-apis/bot/v2/hook/local-orig');
  assert.equal(safeImport.imported.restoredSecrets, false);

  // 支持从本机自动备份文件名直接恢复，且拦截目录穿越与符号链接
  const fromLocal = backupMod.importConfigBackup(dir, { backupFileName: sanitized.fileName });
  assert.equal(fromLocal.ok, true);
  const traversal = backupMod.importConfigBackup(dir, { backupFileName: '../settings.json' });
  assert.equal(traversal.ok, false);

  const outsideFile = join(dir, 'outside.json');
  writeFileSync(outsideFile, sanitized.json, 'utf8');
  symlinkSync(outsideFile, join(backupMod.resolveBackupsDir(dir), 'evil-link.json'));
  const linkImport = backupMod.importConfigBackup(dir, { backupFileName: 'evil-link.json' });
  assert.equal(linkImport.ok, false);

  // 打开目录/文件定位路径解析：允许本机备份目录与普通备份文件，拦截目录穿越与符号链接
  const dirTarget = backupMod.resolveLocalBackupTarget(dir);
  assert.equal(dirTarget.ok, true);
  assert.equal(dirTarget.isFile, false);
  const fileTarget = backupMod.resolveLocalBackupTarget(dir, sanitized.fileName);
  assert.equal(fileTarget.ok, true);
  assert.equal(fileTarget.isFile, true);
  assert.equal(backupMod.resolveLocalBackupTarget(dir, '../settings.json').ok, false);
  assert.equal(backupMod.resolveLocalBackupTarget(dir, 'evil-link.json').ok, false);

  // 兼容旧版 v1 脱敏包与裸 settings.json
  const legacyV1 = settingsMod.exportSanitizedSettings(dir);
  const v1Import = backupMod.importConfigBackup(dir, { rawJson: legacyV1.json });
  assert.equal(v1Import.ok, true);
  assert.equal(v1Import.backupType, 'legacy');

  const rawSettingsImport = backupMod.importConfigBackup(dir, {
    rawJson: JSON.stringify({ appearance: { theme: 'paper' } })
  });
  assert.equal(rawSettingsImport.ok, true);
  assert.equal(rawSettingsImport.settings.appearance.theme, 'paper');
});

test('设置页 UI：侧边栏桌面增强无孤立蓝点，桌面增强 8 分组全部为统一抽屉且保留全量备份入口', () => {
  const baseOverview = (enabled) => ({
    pluginVersion: '0.3.0',
    dataDir: '/tmp/prism',
    settings: settingsMod.mergeSettings({ layer2Cdp: { enabled } }),
    layer2Status: { enabled, state: enabled ? 'connected' : 'disabled', message: '' },
    quota: { fetchedAtMs: Date.now(), pools: [] },
    complianceChecks: [{ id: 'c1', label: 'ok', passed: true, detail: '' }],
    hookAudits: []
  });

  // 1) 无论桌面增强开启还是关闭，左侧导航栏都不应出现孤立状态小蓝点，且应包含独立的「备份与导入」菜单项
  for (const enabled of [true, false]) {
    const sidebarHtml = settingsViewMod.renderSettingsSidebar(baseOverview(enabled), 'desktop', esc);
    assert.doesNotMatch(sidebarHtml, /ps-status-dot/, `桌面增强 enabled=${enabled} 时侧边栏不应渲染无说明状态圆点`);
    assert.match(sidebarHtml, /data-settings-sec="backup"[\s\S]*?>备份与导入</);
  }

  // 2) 桌面增强二级页：顶部页头 + 抽屉工具栏 + 8 个统一 <details class="ps-card ps-drawer"> 抽屉，零旧平铺子组
  const desktopHtml = settingsViewMod.renderSettingsView({
    data: baseOverview(true),
    sectionFilter: 'desktop',
    titlePromptDraft: null,
    esc,
    fmtTime: String,
    uiText: (_k, _p, f) => f ?? ''
  });
  assert.match(desktopHtml, /id="desktop-settings-accordion" class="ps-drawer-group"/);
  assert.match(desktopHtml, /id="desktop-drawers-toggle-all"[^>]*aria-expanded="false"/);
  assert.doesNotMatch(desktopHtml, /class="ps-ux-subgroup"/);
  assert.doesNotMatch(desktopHtml, /class="ps-sec-label"/);

  const expectedIds = [
    'settings-desktop-window-drawer',
    'settings-desktop-mascot-drawer',
    'settings-desktop-model-drawer',
    'settings-ux-files-drawer',
    'settings-ux-space-drawer',
    'settings-ux-input-drawer',
    'settings-snippets-drawer',
    'settings-folders-drawer',
    'settings-autorules-drawer'
  ];
  for (const id of expectedIds) {
    assert.match(desktopHtml, new RegExp(`<details id="${id}" class="ps-card ps-drawer"`), id);
  }
  const summaries = [...desktopHtml.matchAll(/<summary class="ps-row ps-drawer-summary">/g)];
  assert.equal(summaries.length, 9);
  // 遵循现代 Web 无障碍规范：summary 内绝不嵌套 h1-h6 标题元素
  for (const [, summaryBody] of desktopHtml.matchAll(/<summary[^>]*>([\s\S]*?)<\/summary>/g)) {
    assert.doesNotMatch(summaryBody, /<h[1-6]\b/i);
  }

  // 3) 备份与导入独立二级页包含完整导出、脱敏导出、文件导入、粘贴导入与本机存档列表，且概览/监控页不再混入备份区块
  const backupHtml = settingsViewMod.renderSettingsView({
    data: baseOverview(true),
    sectionFilter: 'backup',
    titlePromptDraft: null,
    esc,
    fmtTime: String,
    uiText: (_k, _p, f) => f ?? ''
  });
  assert.match(backupHtml, /class="ps-page-title">备份与导入</);
  assert.match(backupHtml, /id="settings-export-full-btn"[^>]*>导出全部配置</);
  assert.match(backupHtml, /id="settings-export-btn"[^>]*>导出脱敏配置</);
  assert.match(backupHtml, /id="settings-import-btn"[^>]*>导入配置 JSON</);
  assert.match(backupHtml, /id="settings-import-restore-secrets" checked/);
  assert.match(backupHtml, /id="settings-import-paste-btn"/);
  assert.match(backupHtml, /id="settings-backup-open-dir-btn"[^>]*>打开备份目录</);
  assert.match(backupHtml, /id="settings-backup-list-refresh-btn"/);

  for (const sec of ['home', 'core']) {
    const html = settingsViewMod.renderSettingsView({
      data: baseOverview(true),
      sectionFilter: sec,
      titlePromptDraft: null,
      esc,
      fmtTime: String,
      uiText: (_k, _p, f) => f ?? ''
    });
    assert.doesNotMatch(html, /id="settings-export-full-btn"/, `${sec} 不应重复内嵌备份导出按钮`);
  }

  // 4) 顶部设置搜索能直接检索到备份与导入，且归属独立 backup 分类；桌面增强搜索结果携带目标 drawerId
  const backupHits = settingsViewMod.searchSettingsItems(baseOverview(true), '导出 备份');
  assert.ok(backupHits.some((item) => item.section === 'backup' && item.id === 'configBackup.export'));
  const mascotHits = settingsViewMod.searchSettingsItems(baseOverview(true), '宠物');
  assert.ok(mascotHits.every((item) => item.drawerId === 'settings-desktop-mascot-drawer'));
});

test('前端交互：桌面抽屉全部展开/收起同步、重绘保留展开状态与全量备份导出/导入事件流', async () => {
  const appSource = readFileSync(join(ROOT, 'src/app-ui/app.ts'), 'utf8');
  const bundled = await build({
    stdin: {
      contents: `${appSource}\nexport const testApi = { render, bindEvents, seed: (v: any) => { if ('overview' in v) overview = v.overview; if ('activeTab' in v) activeTab = v.activeTab; if ('settingsSection' in v) settingsSection = v.settingsSection; }, state: () => ({ settingsSection, settingsBackupTip, lastExportedBackup, localBackups, importRestoreSecrets }) };`,
      resolveDir: join(ROOT, 'src/app-ui'),
      loader: 'ts'
    },
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'cjs',
    target: 'es2023',
    plugins: [
      {
        name: 'mock-host',
        setup(b) {
          b.onResolve({ filter: /^@modelcontextprotocol\/ext-apps\/app-with-deps$/ }, () => ({ path: 'host', namespace: 'mock' }));
          b.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({
            contents:
              'export class App { async connect() {} getHostContext() { return {}; } callServerTool(request) { return globalThis.__call(request); } } export function applyDocumentTheme() {} export function applyHostStyleVariables() {}'
          }));
        }
      }
    ]
  });

  class MiniElement extends EventTarget {
    constructor(id = '', attrs = {}) {
      super();
      this.id = id;
      this.tagName = 'div';
      this.nodes = [];
      this.attrs = {};
      this.dataset = {};
      this.value = '';
      this.checked = false;
      this.open = false;
      this.hidden = false;
      this.textContent = '';
      this.classList = {
        _set: new Set(),
        add: (...c) => c.forEach((x) => this.classList._set.add(x)),
        remove: (...c) => c.forEach((x) => this.classList._set.delete(x)),
        toggle: (c, f) => (f === undefined ? (this.classList._set.has(c) ? this.classList._set.delete(c) : this.classList._set.add(c)) : f ? this.classList._set.add(c) : this.classList._set.delete(c)),
        contains: (c) => this.classList._set.has(c)
      };
      for (const [k, v] of Object.entries(attrs)) this.setAttribute(k, v);
    }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'id') this.id = String(v);
      if (k === 'class') this.classList._set = new Set(String(v).split(/\s+/).filter(Boolean));
      if (k === 'open') this.open = true;
      if (k === 'checked') this.checked = true;
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = String(v);
      }
    }
    getAttribute(k) {
      return this.attrs[k] ?? null;
    }
    set innerHTML(html) {
      this._html = html;
      this.nodes = [];
      const stack = [this];
      for (const m of html.matchAll(/<(\/?)([a-z][\w-]*)\b([^>]*)>/gi)) {
        const [, closing, tag, raw] = m;
        if (closing) {
          if (stack.length > 1 && stack.at(-1).tagName === tag) stack.pop();
          continue;
        }
        const attrs = Object.fromEntries([...raw.matchAll(/([^\s=/>]+)(?:="([^"]*)")?/g)].map((x) => [x[1], x[2] ?? '']));
        const node = new MiniElement(attrs.id ?? '', attrs);
        node.tagName = tag;
        stack.at(-1).nodes.push(node);
        if (!/^(input|br|hr|img|meta|link|area|wbr|path|line|circle|rect|polyline)$/.test(tag) && !raw.endsWith('/')) {
          stack.push(node);
        }
      }
    }
    get innerHTML() {
      return this._html ?? '';
    }
    all() {
      return this.nodes.flatMap((n) => [n, ...n.all()]);
    }
    matches(sel) {
      return sel.split(',').some((part) => {
        const s = part.trim();
        if (s.startsWith('#')) return this.id === s.slice(1);
        if (s.startsWith('.')) return this.classList.contains(s.slice(1));
        if (s === 'details.ps-drawer') return this.tagName === 'details' && this.classList.contains('ps-drawer');
        return this.tagName === s;
      });
    }
    querySelector(sel) {
      return this.all().find((n) => n.matches(sel)) ?? null;
    }
    querySelectorAll(sel) {
      return this.all().filter((n) => n.matches(sel));
    }
    appendChild(n) {
      this.nodes.push(n);
      return n;
    }
    remove() {}
  }

  const root = new MiniElement('app');
  const calls = [];
  const doc = Object.assign(new EventTarget(), {
    activeElement: null,
    hidden: false,
    documentElement: new MiniElement('html'),
    body: new MiniElement('body'),
    getElementById: (id) => (id === 'app' ? root : root.querySelector(`#${id}`)),
    querySelector: (s) => root.querySelector(s),
    querySelectorAll: (s) => root.querySelectorAll(s),
    createElement: (tag) => {
      const el = new MiniElement();
      el.tagName = tag;
      return el;
    }
  });

  const baseSettings = settingsMod.mergeSettings({ layer2Cdp: { enabled: true } });
  const ctx = {
    module: { exports: {} },
    document: doc,
    Event,
    HTMLElement: MiniElement,
    HTMLInputElement: MiniElement,
    HTMLTextAreaElement: MiniElement,
    HTMLSelectElement: MiniElement,
    window: {
      setTimeout: () => 1,
      setInterval: () => 1,
      clearTimeout() {},
      clearInterval() {},
      matchMedia: () => ({ matches: false, addEventListener() {} })
    },
    console,
    __call: async ({ name, arguments: args }) => {
      calls.push({ name, args });
      if (name === 'app_settings_backup' && args.action === 'export') {
        return {
          structuredContent: {
            ok: true,
            mode: args.mode,
            fileName: 'agy-prism-backup-full-20261130-120000.json',
            savedPath: '/tmp/prism/backups/agy-prism-backup-full-20261130-120000.json',
            json: JSON.stringify({ schema: backupMod.CONFIG_BACKUP_SCHEMA_V2, backupType: 'full', settings: baseSettings }),
            strippedFields: [],
            summary: {
              settingsSections: 15,
              snippetsCount: 7,
              snippetsIsDefault: true,
              foldersCount: 2,
              tagsCount: 3,
              autoRulesCount: 1,
              sessionsCount: 4,
              customLocalesCount: 1,
              includesSecrets: true
            }
          }
        };
      }
      if (name === 'app_settings_backup' && args.action === 'import') {
        return {
          structuredContent: {
            ok: true,
            settings: settingsMod.mergeSettings({ appearance: { theme: 'nord' } }),
            backupType: 'full',
            imported: {
              settings: true,
              snippetsRestored: true,
              snippetsCount: 7,
              taxonomyRestored: true,
              foldersCount: 2,
              tagsCount: 3,
              autoRulesCount: 1,
              sessionsCount: 4,
              customLocalesCount: 1,
              restoredSecrets: Boolean(args.restoreSecrets)
            }
          }
        };
      }
      if (name === 'app_settings_backup' && args.action === 'copy_backup') {
        return { structuredContent: { ok: true, message: '已复制到系统剪贴板' } };
      }
      if (name === 'app_settings_backup' && args.action === 'reveal_backup') {
        return { structuredContent: { ok: true, message: '已在 Finder 中显示' } };
      }
      if (name === 'app_get_overview') {
        return {
          structuredContent: {
            pluginVersion: '0.3.0',
            dataDir: '/tmp/prism',
            settings: settingsMod.mergeSettings({ appearance: { theme: 'nord' } }),
            layer2Status: { enabled: true, state: 'connected', message: '' },
            quota: { fetchedAtMs: Date.now(), pools: [] },
            complianceChecks: [],
            hookAudits: []
          }
        };
      }
      return { structuredContent: { ok: true, items: [], store: taxonomyMod.loadTaxonomyStore('/nonexistent') } };
    }
  };
  runInNewContext(bundled.outputFiles[0].text, ctx);
  const api = ctx.module.exports.testApi;

  // 1) 桌面增强全部展开 / 全部收起 + 重绘保持展开状态
  api.seed({
    overview: {
      pluginVersion: '0.3.0',
      dataDir: '/tmp/prism',
      settings: baseSettings,
      layer2Status: { enabled: true, state: 'connected', message: '' },
      quota: { fetchedAtMs: Date.now(), pools: [] },
      complianceChecks: [],
      hookAudits: []
    },
    activeTab: 'settings',
    settingsSection: 'desktop'
  });
  api.render();
  const toggleBtn = doc.getElementById('desktop-drawers-toggle-all');
  assert.equal(toggleBtn.getAttribute('aria-expanded'), 'false');
  toggleBtn.dispatchEvent(new Event('click'));
  // 展开全部时异步加载片段/规则可能触发重绘，需验证新 DOM 上按钮和各抽屉状态均已同步保留
  assert.equal(doc.getElementById('desktop-drawers-toggle-all').getAttribute('aria-expanded'), 'true');
  assert.equal(doc.getElementById('settings-desktop-window-drawer').open, true);
  assert.equal(doc.getElementById('settings-ux-space-drawer').open, true);

  // 单个抽屉收起时，全部展开按钮自动切回 false
  doc.getElementById('settings-ux-space-drawer').open = false;
  doc.getElementById('settings-ux-space-drawer').dispatchEvent(new Event('toggle'));
  assert.equal(doc.getElementById('desktop-drawers-toggle-all').getAttribute('aria-expanded'), 'false');

  // 触发重绘后，已展开的窗口抽屉依然保持展开，不会折回
  api.render();
  assert.equal(doc.getElementById('settings-desktop-window-drawer').open, true);
  assert.equal(doc.getElementById('settings-ux-space-drawer').open, false);

  // 2) 切到独立「备份与导入」菜单测试自动拉取存档、「导出全部配置」、「复制 JSON」、「打开所在目录」与「粘贴 JSON 导入」
  api.seed({ settingsSection: 'backup' });
  api.render();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(calls.some((c) => c.name === 'app_settings_backup' && c.args.action === 'list_backups'));
  doc.getElementById('settings-export-full-btn').dispatchEvent(new Event('click'));
  await new Promise((r) => setTimeout(r, 10));
  const exportCall = calls.find((c) => c.name === 'app_settings_backup' && c.args.action === 'export');
  assert.deepEqual(JSON.parse(JSON.stringify(exportCall.args)), { action: 'export', mode: 'full', saveToFile: true });
  assert.match(api.state().settingsBackupTip, /已导出全部配置/);
  assert.ok(api.state().lastExportedBackup?.savedPath);

  // 点击「复制 JSON」走系统原生剪贴板接口
  doc.getElementById('settings-backup-copy-btn').dispatchEvent(new Event('click'));
  await new Promise((r) => setTimeout(r, 10));
  const copyCall = calls.find((c) => c.name === 'app_settings_backup' && c.args.action === 'copy_backup');
  assert.equal(copyCall.args.backupFileName, 'agy-prism-backup-full-20261130-120000.json');
  assert.match(api.state().settingsBackupTip, /复制到系统剪贴板/);

  // 点击回执中的「打开所在目录」与存档区「打开备份目录」
  doc.getElementById('settings-backup-reveal-btn').dispatchEvent(new Event('click'));
  await new Promise((r) => setTimeout(r, 10));
  const revealFileCall = calls.find((c) => c.name === 'app_settings_backup' && c.args.action === 'reveal_backup');
  assert.equal(revealFileCall.args.backupFileName, 'agy-prism-backup-full-20261130-120000.json');

  doc.getElementById('settings-backup-open-dir-btn').dispatchEvent(new Event('click'));
  await new Promise((r) => setTimeout(r, 10));
  const revealDirCall = calls.filter((c) => c.name === 'app_settings_backup' && c.args.action === 'reveal_backup').at(-1);
  assert.equal(revealDirCall.args.backupFileName, undefined);

  const pasteEl = doc.getElementById('settings-import-paste-input');
  pasteEl.value = JSON.stringify({ schema: backupMod.CONFIG_BACKUP_SCHEMA_V2, backupType: 'full', settings: baseSettings });
  pasteEl.dispatchEvent(new Event('input'));
  doc.getElementById('settings-import-paste-btn').dispatchEvent(new Event('click'));
  await new Promise((r) => setTimeout(r, 10));
  const importCall = calls.find((c) => c.name === 'app_settings_backup' && c.args.action === 'import');
  assert.equal(importCall.args.restoreSecrets, true);
  assert.match(api.state().settingsBackupTip, /已导入恢复/);
});

test('MCP 端到端：dist/mcp-server.mjs 通过 app_settings_backup 完整导出、列举存档并恢复全部配置', async (t) => {
  const { spawn } = await import('node:child_process');
  const srcDir = createTempDir(t);
  const dstDir = createTempDir(t);

  const runMcp = (dataDir, toolName, args) =>
    new Promise((resolvePromise, reject) => {
      const child = spawn(process.execPath, [join(ROOT, 'dist/mcp-server.mjs'), '--data-dir', dataDir], {
        stdio: ['pipe', 'pipe', 'pipe']
      });
      let stdout = '';
      child.stdout.on('data', (chunk) => {
        stdout += String(chunk);
        const lines = stdout.split('\n').filter(Boolean);
        for (const line of lines) {
          try {
            const parsed = JSON.parse(line);
            if (parsed.id === 2) {
              child.kill();
              resolvePromise(parsed);
            }
          } catch {
            /* 等待完整 JSON 行 */
          }
        }
      });
      child.on('error', reject);
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } })}\n`
      );
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: toolName, arguments: args } })}\n`
      );
    });

  settingsMod.saveSettings(srcDir, {
    appearance: { theme: 'aurora', accentPreset: 'iris' },
    notifications: { webhookEnabled: true, webhookUrl: 'https://open.feishu.cn/open-apis/bot/v2/hook/mcp-e2e-secret' }
  });
  backupMod.savePromptSnippetsFile(srcDir, [
    { id: 'e2e-snip', trigger: 'check', title: '发布自检', content: '核对所有配置', scope: 'global', tags: [], updatedAtMs: 0 }
  ]);

  const expResp = await runMcp(srcDir, 'app_settings_backup', { action: 'export', mode: 'full', saveToFile: true });
  const exp = expResp?.result?.structuredContent;
  assert.equal(exp?.ok, true);
  assert.equal(exp?.mode, 'full');
  assert.ok(exp?.savedPath && existsSync(exp.savedPath));
  assert.ok(exp.json.includes('mcp-e2e-secret'));
  assert.ok(exp.json.includes('e2e-snip'));

  const listResp = await runMcp(srcDir, 'app_settings_backup', { action: 'list_backups' });
  assert.equal(listResp?.result?.structuredContent?.ok, true);
  assert.equal(listResp?.result?.structuredContent?.backups?.length, 1);

  const impResp = await runMcp(dstDir, 'app_settings_backup', {
    action: 'import',
    rawJson: exp.json,
    restoreSecrets: true
  });
  const imp = impResp?.result?.structuredContent;
  assert.equal(imp?.ok, true);
  assert.equal(imp?.settings?.appearance?.theme, 'aurora');
  assert.equal(imp?.settings?.notifications?.webhookUrl, 'https://open.feishu.cn/open-apis/bot/v2/hook/mcp-e2e-secret');
  assert.equal(imp?.imported?.snippetsRestored, true);
  assert.equal(imp?.imported?.snippetsCount, 1);
  assert.equal(backupMod.loadPromptSnippetsFile(dstDir).items[0].trigger, 'check');
});
