// 插件三语归一化、宿主原生语言探测与轻量文案选择工具（零外部依赖，App UI / CDP / Core 共用）

export type BuiltinPluginLocale = 'zh-CN' | 'zh-TW' | 'en';

let runtimeHostLocale: BuiltinPluginLocale | null = null;

function cleanRawLocaleToken(raw?: string | null): string {
  const cleaned = String(raw ?? '')
    .trim()
    .split(/[.@]/)[0]
    .replace(/_/g, '-')
    .trim();
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (lower === 'c' || lower === 'posix') return '';
  return cleaned;
}

/** 将任意 BCP-47 语言代码归一化为内置三语之一（zh-CN / zh-TW / en） */
export function normalizePluginLocale(code?: string | null): BuiltinPluginLocale {
  const lower = cleanRawLocaleToken(code).toLowerCase();
  if (!lower) return 'zh-CN';
  if (lower.startsWith('zh-tw') || lower.startsWith('zh-hk') || lower.startsWith('zh-mo') || lower.includes('hant')) {
    return 'zh-TW';
  }
  if (lower.startsWith('zh')) {
    return 'zh-CN';
  }
  return 'en';
}

/** 更新运行期记录的宿主原生语言（来自 MCP App hostContext.locale 或 Layer 2 document.documentElement.lang） */
export function setRuntimeHostLocale(code?: string | null): BuiltinPluginLocale {
  const clean = cleanRawLocaleToken(code);
  if (!clean) {
    runtimeHostLocale = null;
    return detectNativeHostLocale();
  }
  runtimeHostLocale = normalizePluginLocale(clean);
  return runtimeHostLocale;
}

/** 自动探测 Antigravity 宿主当前原生语言（优先显式参数 -> DOM lang -> 运行期同步值 -> 浏览器语言 -> ANTIGRAVITY_LOCALE -> zh-CN） */
export function detectNativeHostLocale(explicitLocale?: string | null): BuiltinPluginLocale {
  const explicit = cleanRawLocaleToken(explicitLocale);
  if (explicit) return normalizePluginLocale(explicit);
  if (typeof document !== 'undefined') {
    const domLang = cleanRawLocaleToken(
      document.documentElement?.getAttribute?.('lang') ||
      document.documentElement?.lang ||
      document.body?.getAttribute?.('lang') ||
      document.body?.lang
    );
    if (domLang) return normalizePluginLocale(domLang);
  }
  if (runtimeHostLocale) return runtimeHostLocale;
  if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
    const navLang = cleanRawLocaleToken(navigator.language || navigator.languages?.[0]);
    if (navLang) return normalizePluginLocale(navLang);
  }
  if (typeof process !== 'undefined' && process?.env) {
    const envLang = cleanRawLocaleToken(process.env.ANTIGRAVITY_LOCALE);
    if (envLang) return normalizePluginLocale(envLang);
  }
  return 'zh-CN';
}

/** 判断语言是否为英文系 */
export function isEnglishLocale(code?: string | null): boolean {
  return normalizePluginLocale(code) === 'en';
}

/** 解析当前插件自身界面的生效语言（直接跟随 Antigravity 宿主原生语言） */
export function resolvePluginUiLocale(hostLocale?: string | null): BuiltinPluginLocale {
  return detectNativeHostLocale(typeof hostLocale === 'string' ? hostLocale : undefined);
}

/** 插值替换 {key} 占位符 */
export function formatLocaleTemplate(tpl: string, params?: Record<string, string | number>): string {
  if (!params) return tpl;
  let out = tpl;
  for (const [k, v] of Object.entries(params)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

const S2T_PHRASES: ReadonlyArray<readonly [string, string]> = [
  ['默认', '預設'], ['设置', '設定'], ['配置', '設定'], ['文件', '檔案'], ['信息', '資訊'], ['数据', '資料'],
  ['自定义', '自訂'], ['缓存', '快取'], ['保存', '儲存'], ['加载', '載入'], ['导出', '匯出'], ['导入', '匯入'],
  ['刷新', '重新整理'], ['项目', '專案'], ['会话', '對話'], ['剪贴板', '剪貼簿'], ['粘贴', '貼上'], ['只读', '唯讀'],
  ['后台', '背景'], ['网络', '網路'], ['内存', '記憶體'], ['状态栏', '狀態列'], ['侧边栏', '側邊欄'], ['工具栏', '工具列'],
  ['快捷键', '快速鍵'], ['鼠标', '滑鼠'], ['光标', '游標'], ['拖拽', '拖曳'], ['点击', '點擊'], ['打开', '開啟'],
  ['应用', '套用'], ['搜索', '搜尋'], ['代码', '程式碼'], ['字符', '字元'], ['审计', '稽核'], ['队列', '佇列'],
  ['插件', '外掛'], ['支持', '支援'], ['当前', '目前'], ['链接', '連結'], ['窗口', '視窗'], ['模板', '範本'],
  ['查看', '檢視'], ['访问', '存取'], ['列表', '清單'], ['撤回', '復原'], ['恢复', '還原'], ['菜单', '選單'],
  ['地址', '位址'], ['运行', '執行'], ['记录', '紀錄'], ['生成', '產生'], ['导航', '導覽'], ['实时', '即時'],
  ['空闲', '閒置'], ['匹配', '比對'], ['扩展', '擴充'], ['兼容', '相容'], ['卡死', '卡住'],
  ['瘦身', '清理'], ['激活', '啟用'], ['卸载', '解除安裝'], ['浏览器', '瀏覽器'], ['服务器', '伺服器']
];

const S2T_SIMP =
  '与动时话启选对换关预强标点请题区开无务击宠机败暂规备项间闭测发试并输设极额态个条览键连则级计后过读录周档错扫总状词仅断简编统检稳异择辑续语复样志确长数内调将护执诊准图写缀误阈监于热译显验余脱冲轮顺组边类压缩删触随详制汇记剂险称节报参跃学轻温进单为钩现占费细筛滤释签拽气历侧属盘观径棱镜灵荐绪懒浅双叠凭据布环线趋势结处划议达锚适围树层顶号浏韵欧纯书悬鸢钴蓝云猫战静体涟紧凑肤钮钉损弹该盖码变谱专装栏问隐响远账认视协页贴烟雾载赖独绍实';
const S2T_TRAD =
  '與動時話啟選對換關預強標點請題區開無務擊寵機敗暫規備項間閉測發試並輸設極額態個條覽鍵連則級計後過讀錄週檔錯掃總狀詞僅斷簡編統檢穩異擇輯續語複樣誌確長數內調將護執診準圖寫綴誤閾監於熱譯顯驗餘脫衝輪順組邊類壓縮刪觸隨詳製彙記劑險稱節報參躍學輕溫進單為鉤現佔費細篩濾釋籤曳氣歷側屬碟觀徑稜鏡靈薦緒懶淺雙疊憑據佈環線趨勢結處劃議達錨適圍樹層頂號瀏韻歐純書懸鳶鈷藍雲貓戰靜體漣緊湊膚鈕釘損彈該蓋碼變譜專裝欄問隱響遠帳認視協頁貼煙霧載賴獨紹實';

let s2tCharMap: Map<string, string> | null = null;
const S2T_CACHE_LIMIT = 1024;
const s2tCache = new Map<string, string>();

/** 轻量级简体转繁体中文（先替换高频 UI 词组，再执行单字映射，带上限缓存） */
export function toTraditionalZh(input: string): string {
  if (!input || !/[\u4e00-\u9fff]/.test(input)) return input;
  const cached = s2tCache.get(input);
  if (cached !== undefined) return cached;
  let out = input;
  for (const [s, t] of S2T_PHRASES) {
    if (out.includes(s)) out = out.replaceAll(s, t);
  }
  if (!s2tCharMap) {
    s2tCharMap = new Map();
    const n = Math.min(S2T_SIMP.length, S2T_TRAD.length);
    for (let i = 0; i < n; i++) s2tCharMap.set(S2T_SIMP[i], S2T_TRAD[i]);
  }
  let res = '';
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    res += s2tCharMap.get(ch) ?? ch;
  }
  if (s2tCache.size >= S2T_CACHE_LIMIT) {
    s2tCache.clear();
  }
  s2tCache.set(input, res);
  return res;
}

/** 按归一化三语选择对应文案并执行可选插值（惰性简转繁：仅 zh-TW 分支触发转换） */
export function pickLocaleText(
  locale: string | null | undefined,
  zhCn: string,
  enOrZhTw: string,
  en?: string,
  params?: Record<string, string | number>
): string {
  const norm = normalizePluginLocale(locale);
  let raw: string;
  if (norm === 'en') {
    raw = en !== undefined ? en : enOrZhTw;
  } else if (norm === 'zh-TW') {
    raw = en !== undefined ? enOrZhTw : toTraditionalZh(zhCn);
  } else {
    raw = zhCn;
  }
  return formatLocaleTemplate(raw, params);
}
