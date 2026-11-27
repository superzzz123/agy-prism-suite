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
