import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST_SERVER = join(ROOT, 'dist', 'mcp-server.mjs');

function startMcp(dataDir) {
  const proc = spawn(process.execPath, [DIST_SERVER, `--data-dir=${dataDir}`], {
    cwd: ROOT,
    stdio: ['pipe', 'pipe', 'pipe']
  });
  let buf = '';
  const pending = new Map();
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    buf += chunk;
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id && pending.has(msg.id)) {
        const { resolve } = pending.get(msg.id);
        pending.delete(msg.id);
        resolve(msg);
      }
    }
  });
  let seq = 1;
  const rpc = (method, params) =>
    new Promise((resolve, reject) => {
      const id = seq++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`RPC timeout: ${method}`));
      }, 8000);
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          resolve(msg);
        }
      });
      proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  const close = () => {
    proc.kill('SIGTERM');
  };
  return { rpc, close };
}

import { build as esbuild } from 'esbuild';

async function importTsModule(relPath) {
  const res = await esbuild({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  const b64 = Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

test('内置简/繁/英三语精确词典、动态模板与插件 UI 翻译全链路校验', async () => {
  const {
    BUILTIN_LOCALE_PACKS,
    RESERVED_FUTURE_LOCALES,
    getLocalePack,
    translateHostText,
    tPlugin
  } = await importTsModule('src/i18n/registry.ts');

  assert.deepEqual(
    BUILTIN_LOCALE_PACKS.map((p) => p.code),
    ['zh-CN', 'zh-TW', 'en']
  );
  assert.ok(RESERVED_FUTURE_LOCALES.some((s) => s.code === 'ja'));
  assert.ok(RESERVED_FUTURE_LOCALES.some((s) => s.code === 'ko'));

  const zhCN = getLocalePack('zh-CN');
  const zhTW = getLocalePack('zh-TW');
  const en = getLocalePack('en');

  // 1. 精确词条（含首尾空白保留）
  assert.equal(translateHostText('Automations', zhCN), '自动化');
  assert.equal(translateHostText('  Plugins  ', zhCN), '  插件  ');
  assert.equal(translateHostText('Automations', zhTW), '自動化');
  assert.equal(translateHostText('Settings', zhTW), '設定');
  assert.equal(translateHostText('Automations', en), 'Automations');

  // 2. 动态结构化模板
  assert.equal(translateHostText('15 files changed', zhCN), '已修改 15 个文件');
  assert.equal(translateHostText('15 files changed', zhTW), '已變更 15 個檔案');
  assert.equal(translateHostText('Worked for 12m', zhCN), '已耗时 12m');
  assert.equal(translateHostText('Worked for 12m', zhTW), '已耗時 12m');
  assert.equal(translateHostText('Turn 2 of 33', zhCN), '第 2 / 33 轮');
  assert.equal(translateHostText('Turn 2 of 33', zhTW), '第 2 / 33 輪');
  assert.equal(translateHostText('See all (21)', zhCN), '查看全部 (21)');
  assert.equal(translateHostText('10m ago', zhTW), '10 分鐘前');
  assert.equal(
    translateHostText('Select model, current: Gemini 4 Argon (High)', zhCN),
    '选择模型，当前：Gemini 4 Argon (High)'
  );
  assert.equal(
    translateHostText('3/6 steps. Show plan', zhCN),
    '3/6 步 · 查看计划'
  );
  assert.equal(
    translateHostText('3/6 steps. Show plan', zhTW),
    '3/6 步 · 檢視計畫'
  );

  // 3. 安全不误伤（小写目录名、代码变量、长正文）
  assert.equal(translateHostText('src', zhCN), 'src');
  assert.equal(translateHostText('tests', zhCN), 'tests');
  assert.equal(translateHostText('const settings = loadSettings();', zhCN), 'const settings = loadSettings();');

  // 4. 插件自身三语 UI 翻译与插值
  assert.equal(tPlugin('zh-CN', 'tab.settings'), '偏好设置');
  assert.equal(tPlugin('zh-TW', 'tab.settings'), '偏好設定');
  assert.equal(tPlugin('en', 'tab.settings'), 'Preferences');
  assert.equal(tPlugin('en', 'topbar.theme', { theme: 'crystal' }), 'Theme: crystal');
});

test('MCP 设置持久化、外挂 JSON 自定义语言包扫描与模板导出', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-prism-i18n-test-'));
  const mcp = startMcp(dir);
  try {
    const initRes = await mcp.rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0' }
    });
    assert.ok(initRes.result);

    // 1. 导出自定义语言包模板
    const expRes = await mcp.rpc('tools/call', {
      name: 'app_locale_control',
      arguments: { action: 'export_template' }
    });
    const expData = expRes.result?.structuredContent;
    assert.equal(expData?.ok, true);
    assert.ok(existsSync(expData.filePath));
    // .example.json 不应被自动加载为活跃语言
    assert.equal(expData.localizationInfo.available.length, 3);
    assert.ok(expData.localizationInfo.reservedFuture.some((s) => s.code === 'ja'));

    // 2. 放入真实外挂 ja.json，再重新扫描验证自动发现且 ja 退出 reservedFuture
    const tpl = JSON.parse(readFileSync(expData.filePath, 'utf8'));
    writeFileSync(join(expData.localesDir, 'ja.json'), JSON.stringify(tpl, null, 2), 'utf8');

    const listRes = await mcp.rpc('tools/call', {
      name: 'app_locale_control',
      arguments: { action: 'list' }
    });
    const listData = listRes.result?.structuredContent;
    assert.equal(listData.localizationInfo.available.length, 4);
    assert.ok(listData.localizationInfo.available.some((l) => l.code === 'ja' && l.source === 'custom'));
    assert.ok(!listData.localizationInfo.reservedFuture.some((s) => s.code === 'ja'));

    // 3. 切换语言到 zh-TW / en / ja 与关闭总开关并验证持久化
    const upd1 = await mcp.rpc('tools/call', {
      name: 'app_settings',
      arguments: { action: 'update', patch: { localization: { locale: 'ja', enabled: true } } }
    });
    const d1 = upd1.result?.structuredContent;
    assert.equal(d1.settings.localization.locale, 'ja');
    assert.equal(d1.activeCustomLocalePack?.code, 'ja');

    const upd2 = await mcp.rpc('tools/call', {
      name: 'app_settings',
      arguments: { action: 'update', patch: { localization: { locale: 'zh-TW', enabled: false } } }
    });
    const d2 = upd2.result?.structuredContent;
    assert.equal(d2.settings.localization.locale, 'zh-TW');
    assert.equal(d2.settings.localization.enabled, false);
    assert.equal(d2.activeCustomLocalePack, null);
  } finally {
    mcp.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('设置页全量截图词条（通用/应用/快捷键/通知/模型/浏览器/独立对话/侧栏）与引号空白归一化校验', async () => {
  const { getLocalePack, translateHostText } = await importTsModule('src/i18n/registry.ts');
  const zhCN = getLocalePack('zh-CN');
  const zhTW = getLocalePack('zh-TW');

  const cases = [
    // 通用页红框区域
    ['Knowledge Work', '知识工作', '知識工作'],
    ['Simplified interface for research, writing, and everyday tasks.', '面向研究、写作与日常任务的简洁界面。', '面向研究、寫作與日常任務的簡潔介面。'],
    ['Software Engineering', '软件工程', '軟體工程'],
    ['Full interface for coding, developer tools, and managing agents.', '面向编码、开发者工具与管理智能体的完整界面。', '面向程式開發、開發者工具與管理智慧體的完整介面。'],
    ['Keyboard shortcuts', '键盘快捷键', '鍵盤快捷鍵'],
    ['Voice mode', '语音模式', '語音模式'],
    ['The voice used in Voice mode. Powered by Gemini Live.', '语音模式所使用的音色，由 Gemini Live 驱动。', '語音模式所使用的音色，由 Gemini Live 驅動。'],
    ['Not set', '未设置', '未設定'],
    ['Change', '更改', '變更'],
    // 侧边栏与底部入口
    ['Show All', '显示全部', '顯示全部'],
    ['Show Less', '收起列表', '收合清單'],
    ['Not in Project', '未归属项目', '未歸屬專案'],
    ['Conversations', '对话', '對話'],
    ['Give Feedback', '提交反馈', '提供意見回饋'],
    // 应用程序页（含弯撇号归一化）
    ['Manage Antigravity app settings.', '管理 Antigravity 应用设置。', '管理 Antigravity 應用程式設定。'],
    ['Notification settings', '通知设置', '通知設定'],
    ['To modify notification settings, open your operating system\u2019s system preferences.', '若要修改通知设置，请打开操作系统的系统偏好设置。', '若要修改通知設定，請開啟作業系統的系統偏好設定。'],
    ['Open System Preferences', '打开系统偏好设置', '開啟系統偏好設定'],
    ['Version', '版本', '版本'],
    // 快捷键页
    ['Keyboard shortcuts for quick navigation and control.', '用于快速导航与操作的键盘快捷键。', '用於快速導覽與操作的鍵盤快捷鍵。'],
    ['Search shortcuts...', '搜索快捷键…', '搜尋快捷鍵…'],
    ['Select Previous Conversation', '切换到上一个对话', '切換至上一個對話'],
    ['Select Next Conversation', '切换到下一个对话', '切換至下一個對話'],
    // 模型与用量页（含弯撇号与长文案、动态配额倒计时）
    ['Models & Usage', '模型与用量', '模型與用量'],
    ['Your plan: Google AI Ultra', '当前订阅方案：Google AI Ultra', '目前訂閱方案：Google AI Ultra'],
    ['You are subscribed to the best Google AI plan.', '你已订阅最高级别的 Google AI 方案。', '你已訂閱最高等級的 Google AI 方案。'],
    [
      'When toggled on, Antigravity will use your AI credits to fulfill model requests once you\u2019re\n  out of model quota. Antigravity will always use your model quota first before using AI credits.',
      '开启后，当模型配额耗尽时，Antigravity 将使用你的 AI 积分继续处理模型请求。系统始终优先消耗模型配额，再使用 AI 积分。',
      '開啟後，當模型配額用盡時，Antigravity 將使用你的 AI 點數繼續處理模型請求。系統始終優先消耗模型配額，再使用 AI 點數。'
    ],
    [
      'Choose the models Orchestrator uses. A larger, smarter orchestrator model with a faster, cheaper executor gives high quality for fewer tokens.',
      '选择编排器使用的模型组合。使用更强大的编排主模型搭配更快、更低成本的执行子模型，能以更少 Token 获得高质量输出。',
      '選擇編排器使用的模型組合。使用更強大的編排主模型搭配更快、更低成本的執行子模型，能以更少 Token 獲得高品質輸出。'
    ],
    [
      'Plans the work, makes design decisions, and reviews the result. Pick a top-tier model. You can also pick one per conversation from the Orchestrator row in the model menu.',
      '负责规划任务、制定设计决策并审核结果，建议选择顶级模型。你也可以在模型菜单的编排器一栏中按对话单独指定。',
      '負責規劃任務、制定設計決策並審核結果，建議選擇頂級模型。你也可以在模型選單的編排器一欄中按對話單獨指定。'
    ],
    ['Gemini Models', 'Gemini 模型', 'Gemini 模型'],
    ['Weekly Limit Remaining', '每周剩余配额', '每週剩餘配額'],
    ['Five Hour Limit Remaining', '5 小时剩余配额', '5 小時剩餘配額'],
    [
      'You have used some of your weekly limit, it will fully refresh in 6 days, 4 hours.',
      '你已使用部分每周配额，将在 6 天 4 小时后完全重置。',
      '你已使用部分每週配額，將於 6 天 4 小時後完全重設。'
    ],
    [
      'You have used some of your 5-hour limit, it will fully refresh in 2 minutes.',
      '你已使用部分 5 小时配额，将在 2 分钟后完全重置。',
      '你已使用部分 5 小時配額，將於 2 分鐘後完全重設。'
    ],
    // 浏览器页
    ['Folder where files downloaded in the built-in browser are saved.', '内置浏览器下载文件的默认保存目录。', '內建瀏覽器下載檔案的預設儲存資料夾。'],
    ['Change...', '更改…', '變更…'],
    ['Clear visited URLs and autocomplete suggestions from the built-in browser.', '清除内置浏览器中已访问的网址记录与自动补全建议。', '清除內建瀏覽器中已造訪的網址紀錄與自動完成建議。'],
    [
      'Configure allowed and denied URLs for the browser subagent. It runs in the built-in browser, so no separate browser install is needed.',
      '配置浏览器子代理允许和禁止访问的网址规则。它在内置浏览器中运行，无需额外安装独立浏览器。',
      '設定瀏覽器子代理允許與禁止存取的網址規則。它於內建瀏覽器執行，無須額外安裝獨立瀏覽器。'
    ],
    // 独立对话页
    ['Settings for conversations outside of projects.', '不属于任何项目的独立对话设置。', '不屬於任何專案的獨立對話設定。'],
    [
      'The breakdown below shows token usage from customizations like rules, skills, and MCP. If a budget is exceeded, large rules are demoted to path pointers and large customizations are excluded automatically.',
      '下方明细展示了规则、技能与 MCP 等自定义项的 Token 占用。若超出预算，较大的规则会降级为路径引用，较大的自定义项将被自动排除。',
      '下方明細顯示規則、技能與 MCP 等自訂項目的 Token 用量。若超出預算，較大的規則會降級為路徑指標，較大的自訂項目將自動排除。'
    ],
    ['Other Customizations', '其他自定义项', '其他自訂項目'],
    ['Mcp Tools', 'MCP 工具', 'MCP 工具'],
    ['Show 78 breakdowns', '查看 78 项明细', '檢視 78 項明細'],
    ['Global', '全局', '全域'],
    ['Plugin: chrome-devtools-plugin', '插件：chrome-devtools-plugin', '外掛：chrome-devtools-plugin']
  ];

  for (const [src, expCn, expTw] of cases) {
    assert.equal(translateHostText(src, zhCN), expCn, `zh-CN 翻译不匹配: ${src}`);
    assert.equal(translateHostText(src, zhTW), expTw, `zh-TW 翻译不匹配: ${src}`);
  }
});

test('HostDomTranslator 分片续扫大子树不漏翻、React 多文本节点无损翻译与 100% 还原', async () => {
  const { HostDomTranslator } = await importTsModule('src/cdp-layer/dom-i18n.ts');
  const { getLocalePack } = await importTsModule('src/i18n/registry.ts');
  const zhCN = getLocalePack('zh-CN');
  const zhTW = getLocalePack('zh-TW');

  function makeEl(tag, attrs = {}) {
    const attrMap = new Map(Object.entries(attrs));
    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      isConnected: true,
      parentElement: null,
      childNodes: [],
      matches(sel) {
        if (sel.includes('code') && el.tagName === 'CODE') return true;
        if (sel.includes('role="dialog"') && attrMap.get('role') === 'dialog') return true;
        return false;
      },
      closest(sel) {
        let cur = el;
        while (cur) {
          if (cur.matches(sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      contains(target) {
        let cur = target;
        while (cur) {
          if (cur === el) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      hasAttribute(k) {
        return attrMap.has(k);
      },
      getAttribute(k) {
        return attrMap.get(k) ?? null;
      },
      setAttribute(k, v) {
        attrMap.set(k, String(v));
      },
      removeAttribute(k) {
        attrMap.delete(k);
      }
    };
    return el;
  }

  function makeText(val) {
    return {
      nodeType: 3,
      nodeValue: val,
      isConnected: true,
      parentElement: null
    };
  }

  function append(parent, child) {
    child.parentElement = parent;
    parent.childNodes.push(child);
    return child;
  }

  const prevDoc = globalThis.document;
  const prevMO = globalThis.MutationObserver;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;

  let observerCb = null;
  let takeRecordsCalls = 0;

  try {
    const body = makeEl('body');
    const dialog = append(body, makeEl('div', { role: 'dialog' }));

    // 模拟 1500+ 个占位节点超过单次 450/1200 预算，尾部放置延迟标签页节点验证分片续扫绝不丢弃
    for (let i = 0; i < 800; i++) {
      const row = append(dialog, makeEl('div'));
      append(row, makeText(`item-${i}`));
    }

    const tailAppTitle = makeText('Application');
    append(append(dialog, makeEl('h2')), tailAppTitle);
    const tailNotif = makeText('Enable notifications for agent');
    append(append(dialog, makeEl('div')), tailNotif);
    const searchInput = append(dialog, makeEl('input', { placeholder: 'Search shortcuts...' }));

    // 模拟 React 插值生成的多相邻 Text 子节点元素（绝不删节点，原地更新且可逆）
    const breakdownsBtn = append(dialog, makeEl('button'));
    const b0 = append(breakdownsBtn, makeText('Show '));
    const b1 = append(breakdownsBtn, makeText('78'));
    const b2 = append(breakdownsBtn, makeText(' breakdowns'));

    // 代码节点绝不误伤
    const codeEl = append(dialog, makeEl('code'));
    const codeText = append(codeEl, makeText('Application'));

    globalThis.document = {
      body,
      hidden: false,
      addEventListener() {},
      removeEventListener() {}
    };
    globalThis.MutationObserver = class MockMutationObserver {
      constructor(cb) {
        observerCb = cb;
      }
      observe() {}
      disconnect() {}
      takeRecords() {
        takeRecordsCalls++;
        return [];
      }
    };
    globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 5);
    globalThis.cancelAnimationFrame = (id) => clearTimeout(id);

    const translator = new HostDomTranslator();
    translator.apply(zhCN);

    // 等待分片续扫完成全部 1600+ 节点
    await new Promise((r) => setTimeout(r, 80));

    assert.equal(tailAppTitle.nodeValue, '应用程序', '超出首片预算的尾部 Application 节点必须续扫完成');
    assert.equal(tailNotif.nodeValue, '开启智能体系统通知', '超出首片预算的尾部通知文案必须续扫完成');
    assert.equal(searchInput.getAttribute('placeholder'), '搜索快捷键…', 'placeholder 属性必须翻译');
    assert.equal(breakdownsBtn.childNodes.length, 3, '多文本节点翻译不得删除 React 持有的 Text 节点');
    assert.equal(`${b0.nodeValue}${b1.nodeValue}${b2.nodeValue}`, '查看 78 项明细');
    assert.equal(codeText.nodeValue, 'Application', 'code 标签内文本绝不能被误翻译');
    assert.ok(takeRecordsCalls > 0, '必须调用 observer.takeRecords() 抑制自身写入回流');

    // 模拟宿主 React 仅更新中间数字 Text 节点（78 -> 12）并触发 characterData
    b1.nodeValue = '12';
    observerCb?.([{ type: 'characterData', target: b1, addedNodes: [], removedNodes: [] }]);
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(`${b0.nodeValue}${b1.nodeValue}${b2.nodeValue}`, '查看 12 项明细');

    // 切换语言到 zh-TW
    translator.apply(zhTW);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(tailAppTitle.nodeValue, '應用程式');
    assert.equal(`${b0.nodeValue}${b1.nodeValue}${b2.nodeValue}`, '檢視 12 項明細');

    // 关闭汉化：100% 无损还原全部节点（包含多文本节点的 3 个独立 Text 原文）
    translator.apply(null);
    assert.equal(tailAppTitle.nodeValue, 'Application');
    assert.equal(tailNotif.nodeValue, 'Enable notifications for agent');
    assert.equal(searchInput.getAttribute('placeholder'), 'Search shortcuts...');
    assert.equal(b0.nodeValue, 'Show ');
    assert.equal(b1.nodeValue, '12');
    assert.equal(b2.nodeValue, ' breakdowns');
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
    if (prevMO === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = prevMO;
    if (prevRaf === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = prevRaf;
    if (prevCancelRaf === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test('HostDomTranslator 跳过侧栏分区树等插件 Shadow DOM 与微标，不误翻且不触发多余刷新', async () => {
  const { HostDomTranslator } = await importTsModule('src/cdp-layer/dom-i18n.ts');
  const { getLocalePack } = await importTsModule('src/i18n/registry.ts');
  const zhCN = getLocalePack('zh-CN');

  function makeEl(tag, attrs = {}) {
    const attrMap = new Map(Object.entries(attrs));
    const el = {
      nodeType: 1,
      tagName: tag.toUpperCase(),
      id: attrs.id || '',
      isConnected: true,
      parentElement: null,
      childNodes: [],
      shadowRoot: null,
      matches(sel) {
        if (sel.includes('[id^="agy-prism-l2-"]') && (attrMap.get('id') || '').startsWith('agy-prism-l2-')) return true;
        if (sel.includes('#agy-prism-l2-hold-hint-host') && attrMap.get('id') === 'agy-prism-l2-hold-hint-host') return true;
        if (sel.includes('[data-agy-prism-sidebar-badge]') && attrMap.has('data-agy-prism-sidebar-badge')) return true;
        if (sel.includes('[data-agy-prism-fold-btn]') && attrMap.has('data-agy-prism-fold-btn')) return true;
        return false;
      },
      closest(sel) {
        let cur = el;
        while (cur) {
          if (cur.matches(sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      contains(target) {
        let cur = target;
        while (cur) {
          if (cur === el) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      hasAttribute(k) { return attrMap.has(k); },
      getAttribute(k) { return attrMap.get(k) ?? null; },
      setAttribute(k, v) { attrMap.set(k, String(v)); },
      removeAttribute(k) { attrMap.delete(k); }
    };
    return el;
  }

  function makeText(val) {
    return { nodeType: 3, nodeValue: val, isConnected: true, parentElement: null };
  }

  function append(parent, child) {
    child.parentElement = parent;
    parent.childNodes.push(child);
    return child;
  }

  const prevDoc = globalThis.document;
  const prevMO = globalThis.MutationObserver;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;

  let observerCb = null;
  let flushTimers = 0;
  const origSetTimeout = globalThis.setTimeout;

  try {
    const body = makeEl('body');
    const hostTitle = makeText('Application');
    append(append(body, makeEl('h2')), hostTitle);

    // 侧栏分区树 Shadow Host（open shadowRoot）内包含与宿主词典重名的英文项目名/按钮
    const sidebarTreeHost = append(body, makeEl('div', { id: 'agy-prism-l2-sidebar-tree' }));
    const shadowTreeTitle = makeText('Application');
    const shadowBtn = makeEl('button', { title: 'Settings' });
    append(shadowBtn, shadowTreeTitle);
    sidebarTreeHost.shadowRoot = { childNodes: [shadowBtn] };

    // 原生侧栏中插入的插件微标、长代码块折叠按钮与模型长按提示宿主
    const badge = append(body, makeEl('span', { 'data-agy-prism-sidebar-badge': '1', title: 'Settings' }));
    const badgeText = makeText('Settings');
    append(badge, badgeText);
    const foldBtn = append(body, makeEl('button', { 'data-agy-prism-fold-btn': '1', title: 'Settings' }));
    const foldText = makeText('Settings');
    append(foldBtn, foldText);
    const holdHintHost = append(body, makeEl('div', { id: 'agy-prism-l2-hold-hint-host', title: 'Settings' }));
    const holdHintText = makeText('Settings');
    append(holdHintHost, holdHintText);

    globalThis.document = { body, hidden: false, addEventListener() {}, removeEventListener() {} };
    globalThis.MutationObserver = class MockMutationObserver {
      constructor(cb) { observerCb = cb; }
      observe() {}
      disconnect() {}
      takeRecords() { return []; }
    };
    globalThis.requestAnimationFrame = (fn) => origSetTimeout(fn, 5);
    globalThis.cancelAnimationFrame = (id) => clearTimeout(id);

    const translator = new HostDomTranslator();
    translator.apply(zhCN);

    assert.equal(hostTitle.nodeValue, '应用程序', '宿主普通标题应正常翻译');
    assert.equal(shadowTreeTitle.nodeValue, 'Application', '绝不能穿透扫描或误翻侧栏分区树 Shadow DOM');
    assert.equal(shadowBtn.getAttribute('title'), 'Settings', '插件 Shadow DOM 内部属性不得被改写');
    assert.equal(badgeText.nodeValue, 'Settings', '插件侧栏微标文本不得被改写');
    assert.equal(badge.getAttribute('title'), 'Settings', '插件侧栏微标属性不得被改写');
    assert.equal(foldText.nodeValue, 'Settings', '插件代码折叠按钮文本不得被改写');
    assert.equal(holdHintText.nodeValue, 'Settings', '插件模型长按提示宿主文本不得被改写');

    // 验证插件节点自身变更不会触发无意义的 flush 调度
    globalThis.setTimeout = (...args) => { flushTimers++; return origSetTimeout(...args); };
    observerCb?.([
      { type: 'childList', target: body, addedNodes: [sidebarTreeHost, badge], removedNodes: [] },
      { type: 'attributes', target: sidebarTreeHost, addedNodes: [], removedNodes: [] }
    ]);
    assert.equal(flushTimers, 0, '插件自有节点变更不应唤醒 DOM 翻译器刷新定时器');

    translator.destroy();
  } finally {
    globalThis.setTimeout = origSetTimeout;
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
    if (prevMO === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = prevMO;
    if (prevRaf === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = prevRaf;
    if (prevCancelRaf === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = prevCancelRaf;
  }
});

test('MCP App 英文模式无中文残留、全 8 个设置页/总览/Fast 面板与英文搜索回归', async () => {
  const { renderSettingsView, searchSettingsItems } = await importTsModule('src/app-ui/settings-view.ts');
  const { renderUsageOverviewSection } = await importTsModule('src/app-ui/usage-overview.ts');
  const { renderFastActionPanelContent } = await importTsModule('src/app-ui/fast-benchmark-view.ts');
  const { tPlugin } = await importTsModule('src/i18n/app-registry.ts');
  const { DEFAULT_SETTINGS } = await importTsModule('src/shared/settings.ts');
  const { diagnosePlatformRuntime } = await importTsModule('src/core/platform-env.ts');

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const uiTextEn = (key, params = {}, fallback = '') => tPlugin('en', key, params) || fallback || key;
  const uiTextTw = (key, params = {}, fallback = '') => tPlugin('zh-TW', key, params) || fallback || key;

  const platformEnvEn = diagnosePlatformRuntime({
    platform: 'darwin',
    arch: 'arm64',
    env: {},
    homeDir: '/Users/tester',
    procVersion: 'Darwin',
    resolvConf: '',
    wslConfig: '',
    nodeVersion: '22.13.0',
    sqliteAvailable: true,
    existsSync: () => true,
    readFileSync: () => '9222\n/devtools/browser/id\n',
    readdirSync: () => [],
    locale: 'en'
  });

  const baseDataEn = {
    pluginVersion: '0.3.0',
    settings: {
      ...DEFAULT_SETTINGS,
      localization: {
        enabled: true,
        locale: 'en',
        translateHost: true,
        translatePluginUi: true
      }
    },
    quota: {
      fetchedAtMs: Date.now(),
      source: 'daemon_file',
      lsVersion: '1.0.0',
      endpointHost: '127.0.0.1',
      state: 'healthy',
      account: { name: 'Tester', emailMasked: 't***@example.com', tier: 'pro', planName: 'Pro' },
      groups: [
        {
          groupId: 'gemini',
          displayName: 'Gemini',
          description: 'Gemini quota pool',
          state: 'healthy',
          primaryBucket: {
            bucketKey: 'gemini-5h',
            label: '5h Window',
            shortLabel: '5h',
            windowType: '5h',
            remainingFraction: 0.85,
            remainingPercent: 85,
            resetTime: null,
            resetAtMs: Date.now() + 3600_000,
            state: 'healthy'
          },
          buckets: [
            {
              bucketKey: 'gemini-5h',
              label: '5h Window',
              shortLabel: '5h',
              windowType: '5h',
              remainingFraction: 0.85,
              remainingPercent: 85,
              resetTime: null,
              resetAtMs: Date.now() + 3600_000,
              state: 'healthy'
            }
          ]
        }
      ],
      models: [],
      nextResetAtMs: Date.now() + 3600_000
    },
    layer2Status: {
      state: 'connected',
      port: 9222,
      attachedTabs: 1,
      updatedAtMs: Date.now(),
      message: 'Connected to Antigravity'
    },
    complianceChecks: [
      { id: 'c1', label: 'Read-only LS', status: 'pass', detail: 'Verified' }
    ],
    hookAudits: [],
    conflictDoctor: {
      generatedAtMs: Date.now(),
      installedPluginsCount: 2,
      skillFootprint: { globalCount: 5, workspaceCount: 2, totalCount: 7, totalChars: 12000 },
      cliHudState: { installed: true, scriptExists: true, settingsPath: '~/.gemini/settings.json', statusLineCommand: 'node cli-statusline.mjs' },
      conflicts: [],
      platformEnv: platformEnvEn
    },
    localizationInfo: {
      localesDir: '/Users/tester/.gemini/antigravity/prism-suite/locales',
      available: [
        { code: 'zh-CN', label: '简体中文', source: 'builtin' },
        { code: 'zh-TW', label: '繁體中文', source: 'builtin' },
        { code: 'en', label: 'English', source: 'builtin' }
      ],
      reservedFuture: [{ code: 'ja', label: '日本語' }, { code: 'ko', label: '한국어' }]
    },
    pluginUpdateState: {
      currentVersion: '0.3.0',
      currentCommit: 'abcdef1234567',
      channel: 'release',
      installMode: 'git-link',
      repoUrl: 'https://github.com/superzzz123/agy-prism-suite'
    }
  };

  // 允许在英文界面中出现的语言自称（如语言切换按钮与未来语言占位符）
  const stripAllowedAutonyms = (html) =>
    html
      .replace(/简体中文|繁體中文|日本語|한국어/g, '')
      .replace(/<style[\s\S]*?<\/style>/g, '');

  const pages = ['home', 'appearance', 'desktop', 'autotitle', 'fast', 'core', 'backup', 'diagnostics'];
  for (const page of pages) {
    const html = renderSettingsView({
      data: baseDataEn,
      sectionFilter: page,
      titlePromptDraft: null,
      esc,
      fmtTime: () => '14:20',
      uiText: uiTextEn
    });
    const cleaned = stripAllowedAutonyms(html);
    const leaked = cleaned.match(/[\u4e00-\u9fff]+/g) || [];
    assert.deepEqual(leaked, [], `设置页 [${page}] 在英文模式下不应残留中文: ${leaked.slice(0, 8).join(', ')}`);
  }

  // 桌面增强 5 个展开抽屉也须全英文
  for (const drawerId of ['mascot', 'aurora', 'taxonomy', 'snippets', 'sidebar']) {
    const html = renderSettingsView({
      data: baseDataEn,
      sectionFilter: 'desktop',
      openDesktopDrawerId: drawerId,
      titlePromptDraft: null,
      esc,
      fmtTime: () => '14:20',
      uiText: uiTextEn
    });
    const cleaned = stripAllowedAutonyms(html);
    const leaked = cleaned.match(/[\u4e00-\u9fff]+/g) || [];
    assert.deepEqual(leaked, [], `桌面增强抽屉 [${drawerId}] 在英文模式下不应残留中文: ${leaked.slice(0, 8).join(', ')}`);
  }

  // 英文搜索关键词命中率与返回标题校验
  for (const kw of ['theme', 'follow system', 'pet', 'backup', 'conflict', 'aurora', 'update', 'export']) {
    const hits = searchSettingsItems(baseDataEn, kw, { uiText: uiTextEn });
    assert.ok(hits.length > 0, `英文搜索关键词 "${kw}" 应至少命中 1 条设置项`);
    for (const item of hits) {
      assert.equal(/[\u4e00-\u9fff]/.test(item.title), false, `英文搜索结果标题不应含中文: ${item.title}`);
    }
  }

  // 总览页与 Fast 基准面板在英文模式下无残余汉字
  const overviewHtml = renderUsageOverviewSection({
    quota: baseDataEn.quota,
    rich: null,
    bundle: null,
    analytics: null,
    activeSessionFallbackTps: null,
    activeSessionFallbackTtft: null,
    loadingAnalytics: false,
    state: {
      range: '7d',
      chartMetric: 'tokens',
      chartType: 'bar',
      selectedSeries: null,
      speedSortKey: 'tps',
      speedSortDir: 'desc',
      heatMetric: 'tokens',
      activityTab: 'requests',
      logQuery: ''
    },
    esc,
    locale: 'en'
  });
  assert.deepEqual(overviewHtml.match(/[\u4e00-\u9fff]+/g) || [], [], '总览视图在英文模式下不应残留中文');
  assert.match(overviewHtml, /7 Days|Today|Quota|Heatmap/i);

  const fastPanelHtml = renderFastActionPanelContent(
    {
      action: 'benchmark',
      title: 'Benchmark complete',
      text: 'OK',
      running: false,
      triggerId: 'fast-bench-btn',
      status: 'ok',
      generatedAtMs: Date.now()
    },
    esc,
    () => '14:20',
    'en'
  );
  assert.deepEqual(fastPanelHtml.match(/[\u4e00-\u9fff]+/g) || [], [], 'Fast 操作面板在英文模式下不应残留中文');

  // 繁体中文模式校验
  const dataTw = {
    ...baseDataEn,
    settings: {
      ...DEFAULT_SETTINGS,
      localization: { enabled: true, locale: 'zh-TW', translateHost: true, translatePluginUi: true }
    }
  };
  const twAppearance = renderSettingsView({
    data: dataTw,
    sectionFilter: 'appearance',
    titlePromptDraft: null,
    esc,
    fmtTime: () => '14:20',
    uiText: uiTextTw
  });
  assert.match(twAppearance, /外觀與語言/);
  assert.match(twAppearance, /暗色主題/);
});

test('CDP Layer 2 共享运行时 setCdpLocale 三语热切换（侧栏/弹框/长按提示/宠物/引用托盘）与跳过规则回归', async (t) => {
  // 通过单一内存 bundle 复现真实 injected-client.js 的模块共享状态
  const bundled = await esbuild({
    stdin: {
      contents: `
        export * as cdpI18n from './src/i18n/cdp-i18n.ts';
        export * as sidebar from './src/cdp-layer/sidebar-switcher.ts';
        export * as popover from './src/cdp-layer/popover-views.ts';
        export * as holdHint from './src/cdp-layer/model-hold-hint.ts';
        export * as mascot from './src/cdp-layer/prism-mascot.ts';
        export * as quoteTray from './src/cdp-layer/quote-tray.ts';
        export { HostDomTranslator } from './src/cdp-layer/dom-i18n.ts';
        export { getLocalePack } from './src/i18n/registry.ts';
      `,
      resolveDir: ROOT,
      loader: 'ts'
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node22'
  });
  const mod = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text, 'utf8').toString('base64')}`);
  t.after(() => mod.cdpI18n.setCdpLocale('zh-CN', null));

  const now = new Date('2026-11-30T15:00:00+08:00').getTime();
  const basePopState = {
    isDark: true,
    themeMode: 'aurora',
    session: {
      conversationId: 'conv-1',
      title: 'English localization regression',
      source: 'desktop',
      lastModifiedMs: now - 30_000,
      stepCount: 8,
      compactionCount: 0,
      modelName: 'Gemini 4 Argon',
      plannerModelName: 'Gemini 4 Argon',
      executionModelName: 'Gemini 4 Argon',
      contextUsedTokens: 28000,
      contextMaxTokens: 200000,
      contextUsagePercent: 14,
      categories: [
        { key: 'system', label: 'System', tokens: 8000, percent: 4 },
        { key: 'conversation', label: 'Conversation', tokens: 20000, percent: 10 }
      ],
      recentTurns: [],
      allTurns: [],
      totalInputTokens: 24000,
      totalCacheReadTokens: 18000,
      totalOutputTokens: 3200,
      totalThinkingTokens: 600,
      cacheHitRate: 0.75,
      avgTtftMs: 510,
      streamingTps: 62.5,
      peakTps: 78.2,
      generationCount: 4,
      subagentCount: 1,
      estimatedCostUsd: 0.12,
      lastRequestAtMs: now - 30_000
    },
    taskProgress: {
      conversationId: 'conv-1',
      source: 'steps',
      phase: 'running_tool',
      headline: 'Editing files',
      subline: 'Updating i18n keys',
      totalSteps: 4,
      completedSteps: 2,
      percent: 50,
      toolCallCount: 6,
      errorCount: 0,
      startedAtMs: now - 12_000,
      updatedAtMs: now,
      elapsedMs: 12_000,
      items: [
        { title: 'Audit strings', status: 'done' },
        { title: 'Update components', status: 'in_progress' }
      ],
      recentTimeline: [
        { id: 't1', toolName: 'edit_file', label: 'Edit file', detail: 'settings-view.ts', status: 'running', durationMs: 120, timestampMs: now }
      ]
    },
    quotaGroups: [
      {
        groupId: 'gemini',
        displayName: 'Gemini',
        description: 'Gemini quota pool',
        state: 'healthy',
        primaryBucket: {
          bucketKey: 'gemini-5h',
          label: '5h Window',
          shortLabel: '5h',
          windowType: '5h',
          remainingFraction: 0.82,
          remainingPercent: 82,
          resetTime: null,
          resetAtMs: now + 3600_000,
          state: 'healthy'
        },
        buckets: [
          {
            bucketKey: 'gemini-5h',
            label: '5h Window',
            shortLabel: '5h',
            windowType: '5h',
            remainingFraction: 0.82,
            remainingPercent: 82,
            resetTime: null,
            resetAtMs: now + 3600_000,
            state: 'healthy'
          }
        ]
      }
    ],
    quotaState: 'healthy',
    modelLabel: 'Gemini 4 Argon',
    vizStyle: 'flask',
    subTrack: 'comp',
    trendMode: 'total',
    speedChart: 'line',
    heatmapMetric: 'tokens',
    usageFilter: 'all',
    usageView: 'requests',
    compactNotice: '',
    nowMs: now
  };

  // 1. 切换到英文
  mod.cdpI18n.setCdpLocale('en', null);
  assert.equal(mod.sidebar.resolveFiveStateBadge('running').label, 'Running');
  assert.equal(mod.sidebar.resolveFiveStateBadge('unread_done').label, 'Unread Done');
  assert.equal(mod.sidebar.resolveSessionStatusVisual('unread_done').shortLabel, 'Unread');
  assert.equal(mod.sidebar.resolveSessionStatusVisual('idle').shortLabel, 'Read');
  const twoDaysEn = mod.sidebar.formatSessionTimeDisplay(now - 2 * 86400_000, now);
  assert.equal(twoDaysEn.text, '2d ago');
  assert.equal(twoDaysEn.bucket, 'week');

  for (const kind of ['context', 'speed', 'usage', 'task']) {
    const html = mod.popover.renderPopoverBodyHtml({ ...basePopState, kind });
    const leaked = html.match(/[\u4e00-\u9fff]+/g) || [];
    assert.deepEqual(leaked, [], `CDP 弹框 [${kind}] 在英文模式下不应残留中文: ${leaked.slice(0, 8).join(', ')}`);
  }

  assert.equal(mod.holdHint.resolveHoldHintText('Select model', 'en'), 'Hold for Element Lab');
  const milestoneEn = mod.mascot.deriveProgressMilestone(null, {
    phase: 'running_tool',
    headline: 'Editing app.ts',
    toolName: 'edit_file',
    totalSteps: 4,
    completedSteps: 2,
    percent: 50
  });
  assert.ok(milestoneEn);
  assert.equal(/[\u4e00-\u9fff]/.test(milestoneEn.label), false, `宠物里程碑在英文模式不应含中文: ${milestoneEn.label}`);

  const store = new mod.quoteTray.QuoteTrayStore();
  const chip = store.addChip({ kind: 'code', content: 'const x = 1;', sourcePath: 'src/a.ts' });
  assert.ok(chip);
  assert.equal(/[\u4e00-\u9fff]/.test(chip.label), false, `引用托盘标签在英文模式不应含中文: ${chip.label}`);

  // 2. 切换到繁体中文与切回简体中文
  mod.cdpI18n.setCdpLocale('zh-TW', null);
  assert.equal(mod.sidebar.resolveFiveStateBadge('running').label, '執行中');
  assert.equal(mod.sidebar.resolveSessionStatusVisual('unread_done').shortLabel, '未讀');
  assert.equal(mod.sidebar.formatSessionTimeDisplay(now - 2 * 86400_000, now).text, '2天前');

  mod.cdpI18n.setCdpLocale('zh-CN', null);
  assert.equal(mod.sidebar.resolveFiveStateBadge('running').label, '运行中');
  assert.equal(mod.sidebar.resolveSessionStatusVisual('unread_done').shortLabel, '未读');
  assert.equal(mod.sidebar.formatSessionTimeDisplay(now - 2 * 86400_000, now).text, '2天前');
});

test('Core 后端模块英文输出与默认中文兼容回归', async () => {
  const { diagnosePlatformRuntime } = await importTsModule('src/core/platform-env.ts');
  const { evaluatePollutionTier, computeCacheTtlStatus } = await importTsModule('src/core/context-xray.ts');
  const { buildLocalFallbackReply } = await importTsModule('src/core/mascot-assistant.ts');
  const { buildWebhookRequest } = await importTsModule('src/core/notifier.ts');
  const { formatManualLaunchCommand } = await importTsModule('src/cdp-layer/host-relauncher.ts');

  const baseProbe = {
    platform: 'linux',
    arch: 'x64',
    env: { WSL_DISTRO_NAME: 'Ubuntu' },
    homeDir: '/home/tester',
    procVersion: 'Microsoft WSL2',
    resolvConf: 'nameserver 172.24.0.1',
    wslConfig: '',
    nodeVersion: '22.13.0',
    sqliteAvailable: false,
    existsSync: () => false,
    readFileSync: () => '',
    readdirSync: () => []
  };

  // 1. 跨平台诊断
  const diagEn = diagnosePlatformRuntime({ ...baseProbe, locale: 'en' });
  assert.deepEqual(JSON.stringify(diagEn).match(/[\u4e00-\u9fff]+/g) || [], [], 'diagnosePlatformRuntime(en) 不应含中文');
  const diagZh = diagnosePlatformRuntime(baseProbe);
  assert.match(diagZh.cdpProbe.guidance, /Windows|开启/);

  // 2. Context X-Ray
  const pollEn = evaluatePollutionTier(6, 2, 'en');
  assert.equal(/[\u4e00-\u9fff]/.test(`${pollEn.label} ${pollEn.hint}`), false);
  const ttlEn = computeCacheTtlStatus({
    modelName: 'Claude 4 Sonnet',
    lastActivityAtMs: Date.now() - 40_000,
    nowMs: Date.now(),
    latestCacheHitRatio: 0.1,
    prevModelName: 'Gemini 4 Argon',
    locale: 'en'
  });
  assert.equal(/[\u4e00-\u9fff]/.test(ttlEn.reason || ''), false);

  // 3. 宠物离线兜底回复
  const mascotEn = buildLocalFallbackReply({
    species: 'prism-sprite',
    partnerSpecies: 'quantum-fox',
    question: 'What is our status?',
    locale: 'en'
  });
  assert.equal(/[\u4e00-\u9fff]/.test(`${mascotEn.reply} ${mascotEn.partnerReply || ''}`), false);
  const mascotZh = buildLocalFallbackReply({
    species: 'prism-sprite',
    question: '现在进度如何？'
  });
  assert.match(mascotZh.reply, /[\u4e00-\u9fff]/);

  // 4. 多通道 Webhook 通知
  const whEn = buildWebhookRequest('feishu', 'https://open.feishu.cn/open-apis/bot/v2/hook/test', {
    kind: 'done',
    title: 'Build completed',
    body: 'All tests passed',
    modelName: 'Gemini 4',
    durationText: '12s',
    deepLink: 'antigravity://conv/1',
    locale: 'en'
  });
  assert.equal(/[\u4e00-\u9fff]/.test(whEn.body), false);
  assert.match(whEn.body, /Model:/);
  assert.match(whEn.body, /Duration:/);
  assert.match(whEn.body, /Deep Link:/);

  // 5. 手动启动引导文案
  const cmdEn = formatManualLaunchCommand('linux', undefined, { WSL_DISTRO_NAME: 'Ubuntu' }, 'en');
  assert.equal(/[\u4e00-\u9fff]/.test(cmdEn), false);
});
