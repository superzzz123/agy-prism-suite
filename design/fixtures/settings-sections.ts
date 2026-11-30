export interface ThemeCardFixture {
  id: string;
  name: string;
  scheme: 'light' | 'dark' | 'auto';
  canvasBg: string;
  surfaceBg: string;
  accentBg: string;
  splitRightCanvasBg?: string;
  splitRightAccentBg?: string;
}

export interface AccentOptionFixture {
  id: string;
  label: string;
  dotCls: string;
  multiDot?: boolean;
}

export interface ToggleGridItemFixture {
  id: string;
  label: string;
  meta: string;
  checked: boolean;
}

export interface MascotFixture {
  id: string;
  name: string;
  icon: string;
  dotCls: string;
  role?: string;
  selected?: boolean;
}

export interface ComplianceCheckFixture {
  id: string;
  label: string;
  detail: string;
  passed: boolean;
}

export interface HookAuditFixture {
  time: string;
  hook: string;
  status: 'applied' | 'kept' | 'skipped' | 'error';
  summary: string;
}

export const LIGHT_THEMES: readonly ThemeCardFixture[] = [
  { id: 'crystal', name: '冰川琉璃', scheme: 'light', canvasBg: 'bg-[#f4f7fc]', surfaceBg: 'bg-[#ffffff]', accentBg: 'bg-[#0d9488]' },
  { id: 'paper', name: '暖纸书卷', scheme: 'light', canvasBg: 'bg-[#faf7f0]', surfaceBg: 'bg-[#efe7d6]', accentBg: 'bg-[#24837b]' },
  { id: 'latte', name: '拿铁柔雾', scheme: 'light', canvasBg: 'bg-[#eff1f5]', surfaceBg: 'bg-[#dce0e8]', accentBg: 'bg-[#1e66f5]' },
  { id: 'dawn', name: '玫瑰晨曦', scheme: 'light', canvasBg: 'bg-[#faf4ed]', surfaceBg: 'bg-[#f2e9e1]', accentBg: 'bg-[#b4637a]' },
  { id: 'sage', name: '青岚竹韵', scheme: 'light', canvasBg: 'bg-[#f2f6ee]', surfaceBg: 'bg-[#e2ecdc]', accentBg: 'bg-[#2d8659]' },
  { id: 'github-light', name: '简白原典', scheme: 'light', canvasBg: 'bg-[#f6f8fa]', surfaceBg: 'bg-[#ffffff]', accentBg: 'bg-[#0969da]' },
  { id: 'snow', name: '北欧雪原', scheme: 'light', canvasBg: 'bg-[#e5e9f0]', surfaceBg: 'bg-[#f8fafc]', accentBg: 'bg-[#43658c]' },
  { id: 'solarized-light', name: '日光暖沙', scheme: 'light', canvasBg: 'bg-[#fdf6e3]', surfaceBg: 'bg-[#eee8d5]', accentBg: 'bg-[#16689e]' },
  { id: 'stone-light', name: '暖石素雅', scheme: 'light', canvasBg: 'bg-[#f5f4f0]', surfaceBg: 'bg-[#ffffff]', accentBg: 'bg-[#b34a27]' },
  { id: 'mono-light', name: '素白极简', scheme: 'light', canvasBg: 'bg-[#fafafa]', surfaceBg: 'bg-[#ffffff]', accentBg: 'bg-[#18181b]' },
];

export const DARK_THEMES: readonly ThemeCardFixture[] = [
  { id: 'obsidian', name: '星蚀曜石', scheme: 'dark', canvasBg: 'bg-[#0b0d12]', surfaceBg: 'bg-[#1a1e28]', accentBg: 'bg-[#2dd4bf]' },
  { id: 'pine', name: '松烟墨韵', scheme: 'dark', canvasBg: 'bg-[#11100e]', surfaceBg: 'bg-[#26211a]', accentBg: 'bg-[#f59e0b]' },
  { id: 'aurora', name: '极光幻境', scheme: 'dark', canvasBg: 'bg-[#070b16]', surfaceBg: 'bg-[#151e34]', accentBg: 'bg-[#38bdf8]' },
  { id: 'nord', name: '北欧极夜', scheme: 'dark', canvasBg: 'bg-[#242933]', surfaceBg: 'bg-[#3b4252]', accentBg: 'bg-[#88c0d0]' },
  { id: 'mocha', name: '摩卡夜幕', scheme: 'dark', canvasBg: 'bg-[#181825]', surfaceBg: 'bg-[#1e1e2e]', accentBg: 'bg-[#cba6f7]' },
  { id: 'rose-pine', name: '玫瑰月夜', scheme: 'dark', canvasBg: 'bg-[#191724]', surfaceBg: 'bg-[#1f1d2e]', accentBg: 'bg-[#ebbcba]' },
  { id: 'tokyo', name: '东京夜色', scheme: 'dark', canvasBg: 'bg-[#16161e]', surfaceBg: 'bg-[#1a1b26]', accentBg: 'bg-[#7aa2f7]' },
  { id: 'one-dark', name: '原子暗夜', scheme: 'dark', canvasBg: 'bg-[#21252b]', surfaceBg: 'bg-[#282c34]', accentBg: 'bg-[#61afef]' },
  { id: 'github-dark', name: '简黑原典', scheme: 'dark', canvasBg: 'bg-[#0d1117]', surfaceBg: 'bg-[#161b22]', accentBg: 'bg-[#58a6ff]' },
  { id: 'mono-dark', name: '纯墨极简', scheme: 'dark', canvasBg: 'bg-[#09090b]', surfaceBg: 'bg-[#18181b]', accentBg: 'bg-[#d4d4d8]' },
];

export const AUTO_THEME: ThemeCardFixture = {
  id: 'host',
  name: '跟随系统',
  scheme: 'auto',
  canvasBg: 'bg-[#0b0d12]',
  surfaceBg: 'bg-[#1a1e28]',
  accentBg: 'bg-[#2dd4bf]',
  splitRightCanvasBg: 'bg-[#f4f7fc]',
  splitRightAccentBg: 'bg-[#0d9488]',
};

export const DARK_AND_AUTO_THEMES: readonly ThemeCardFixture[] = [...DARK_THEMES, AUTO_THEME];

export const ACCENT_OPTIONS: readonly AccentOptionFixture[] = [
  { id: 'prism', label: '光学青', dotCls: 'bg-[#2dd4bf]' },
  { id: 'iris', label: '鸢尾紫', dotCls: 'bg-[#8b5cf6]' },
  { id: 'amber', label: '琥珀金', dotCls: 'bg-[#f59e0b]' },
  { id: 'cobalt', label: '钴海蓝', dotCls: 'bg-[#3b82f6]' },
  { id: 'model', label: '随模型', dotCls: 'bg-[#38bdf8]', multiDot: true },
];

export const RESERVED_LOCALES = ['ja', 'ko', 'de', 'fr', 'es'] as const;

export const DESKTOP_SUBFEATURES: readonly ToggleGridItemFixture[] = [
  { id: 'autoRelaunchCdp', label: '自动温和重启', meta: '无调试端口时自动桥接并防循环', checked: true },
  { id: 'theme', label: '全客户端换肤', meta: '同步 21 套主题与光学边框特效', checked: true },
  { id: 'vial', label: '对话统计胶囊', meta: '上下文、流式速度与分析弹框', checked: true },
  { id: 'taskProgress', label: '实时任务进度', meta: '步骤清单、阶段与计时胶囊', checked: true },
  { id: 'effortSlider', label: '元素周期表切换', meta: '长按模型按钮呼出', checked: true },
  { id: 'contextMenuBtw', label: '双区右键菜单', meta: '列表管理、划词 /btw，Shift+右键原生', checked: true },
  { id: 'unreadBadge', label: '后台完成提醒', meta: '窗口标题显示 (N) 未读计数', checked: true },
  { id: 'codeFold', label: '长代码块折叠', meta: '超过 36 行自动附带折叠按钮', checked: false },
];

export const MASCOT_ROSTER: readonly MascotFixture[] = [
  { id: 'prism-sprite', name: '棱镜光灵', icon: 'sparkles', dotCls: 'bg-[#38bdf8]', role: '1 主宠', selected: true },
  { id: 'quantum-fox', name: '量子星狐', icon: 'flame', dotCls: 'bg-[#f97316]' },
  { id: 'astro-owl', name: '星云猫头鹰', icon: 'moon', dotCls: 'bg-[#6366f1]' },
  { id: 'crystal-slime', name: '琉璃水滴灵', icon: 'droplet', dotCls: 'bg-[#14b8a6]' },
  { id: 'nebula-cat', name: '星云小猫', icon: 'cat', dotCls: 'bg-[#a855f7]' },
  { id: 'cyber-shiba', name: '赛博柴犬', icon: 'dog', dotCls: 'bg-[#f59e0b]' },
  { id: 'aurora-dragon', name: '极光幼龙', icon: 'feather', dotCls: 'bg-[#10b981]' },
  { id: 'star-bunny', name: '星糖月兔', icon: 'rabbit', dotCls: 'bg-[#ec4899]' },
  { id: 'quad-star', name: '四芒星灵', icon: 'four-point-star', dotCls: 'bg-[#60a5fa]' },
];

export const EFFORT_OPTIONS = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Med' },
  { id: 'high', label: 'High' },
  { id: 'xhigh', label: 'XHigh', disabled: true },
] as const;

export const FAST_TOOLS: readonly ToggleGridItemFixture[] = [
  { id: 'sessionSnapshot', label: '启动快照注入', meta: '新会话注入 Git 与目录摘要', checked: true },
  { id: 'batchSearch', label: 'batch_search', meta: '并发 20 条文本、正则与只读 Git', checked: true },
  { id: 'applyEdits', label: 'apply_edits', meta: '单次 50 文件原子编辑与验证', checked: true },
  { id: 'quickOutline', label: 'quick_outline', meta: '15 种语言符号行号大纲', checked: true },
  { id: 'readSlices', label: 'read_slices', meta: '精准行区间切片防上下文膨胀', checked: true },
  { id: 'runChecks', label: 'run_checks', meta: '并发校验并智能折叠通过日志', checked: true },
];

export const FAST_LOADING_OPTIONS = [
  { id: 'eager', label: '急加载' },
  { id: 'lazy', label: '按需懒加载' },
] as const;

export const FAST_EDITS_OPTIONS = [
  { id: 'auto', label: '自动' },
  { id: 'array', label: '数组' },
  { id: 'string', label: '字符串' },
] as const;

export const FAST_CHANNEL_OPTIONS = [
  { id: 'release', label: '稳定版本' },
  { id: 'main', label: '开发主干' },
] as const;

export const CORE_MONITOR_ITEMS: readonly ToggleGridItemFixture[] = [
  { id: 'quotaMonitor', label: '实时模型额度监控', meta: '5 小时与 7 天双窗口余量及重置倒计时', checked: true },
  { id: 'usageDashboard', label: '全局用量与热力图', meta: '聚合桌面与 CLI 历史，生成 53 周热力图', checked: true },
  { id: 'compactRehydrate', label: '压缩后自动续接', meta: '长对话触发压缩后恢复核心上下文', checked: true },
];

export const COMPLIANCE_CHECKS: readonly ComplianceCheckFixture[] = [
  { id: 'no-binary-patch', label: '零客户端程序修改', detail: '仅通过官方插件接口运行，不改动应用本体', passed: true },
  { id: 'local-readonly-rpc', label: '本机只读配额连接', detail: '已连接本机服务 (v1.5.18)，仅只读查询', passed: true },
  { id: 'no-oauth-cloud', label: '零凭据触碰与零外联', detail: '不读取账号凭据，不篡改推理请求', passed: true },
  { id: 'readonly-storage', label: '本地会话只读索引', detail: 'node:sqlite 只读索引就绪', passed: true },
  { id: 'open-mit-safe', label: '手动可控上游更新', detail: '无后台静默联网或强制自动同步', passed: true },
];

export const HOOK_AUDITS: readonly HookAuditFixture[] = [
  { time: '11/27 00:42', hook: 'Stop', status: 'applied', summary: '自动重命名：🎨 APS 设置中心｜ADG 改版设计' },
  { time: '11/27 00:38', hook: 'PreInvocation', status: 'applied', summary: '压缩后注入 9 条关键上下文摘要' },
  { time: '11/27 00:25', hook: 'SessionStart', status: 'applied', summary: '注入 agy-prism-suite Git 状态与目录快照' },
  { time: '11/26 23:54', hook: 'Stop', status: 'kept', summary: '标题符合主线规范，保持原样' },
  { time: '11/26 23:18', hook: 'Stop', status: 'skipped', summary: '用户已手动重命名，命中锁定保护' },
];
