export interface NavItemFixture {
  id: string;
  label: string;
  icon: string;
  badge?: string;
  dot?: 'ok' | 'muted';
  dividerBefore?: boolean;
}

export interface ModuleEntryFixture {
  id: string;
  icon: string;
  title: string;
  summary: string;
  enabled: boolean;
  showSwitch?: boolean;
  statusLabel?: string;
  tone?: 'ok' | 'muted';
}

export interface SettingsHomeFixture {
  version: string;
  syncedAt: string;
  activeThemeLabel: string;
  activeAccentLabel: string;
  activePreset: 'full' | 'focus' | 'eco';
  profileSummary: string;
  layer2Connected: boolean;
  layer2Summary: string;
  diagnosticsSummary: string;
  locale: 'zh-CN' | 'zh-TW' | 'en';
  motionLevel: 'full' | 'subtle' | 'off';
  mascotEnabled: boolean;
  mascotSummary: string;
  quotaThreshold: '10%' | '20%' | '30%' | '40%';
  navItems: NavItemFixture[];
  modules: ModuleEntryFixture[];
}

export const MODE_OPTIONS = [
  { id: 'full', label: '全效' },
  { id: 'focus', label: '专注' },
  { id: 'eco', label: '省电' },
] as const;

export const LOCALE_OPTIONS = [
  { id: 'zh-CN', label: '简体中文' },
  { id: 'zh-TW', label: '繁體中文' },
  { id: 'en', label: 'English' },
] as const;

export const MOTION_OPTIONS = [
  { id: 'full', label: '全效' },
  { id: 'subtle', label: '轻量' },
  { id: 'off', label: '关闭' },
] as const;

export const QUOTA_THRESHOLD_OPTIONS = [
  { id: '10%', label: '10%' },
  { id: '20%', label: '20%' },
  { id: '30%', label: '30%' },
  { id: '40%', label: '40%' },
] as const;

export const WORKBENCH_TABS = [
  { id: 'overview', label: '全局总览' },
  { id: 'quota', label: '默认模型' },
  { id: 'settings', label: '偏好设置' },
] as const;

export const SETTINGS_HOME_DEFAULT: SettingsHomeFixture = {
  version: 'v0.1.0',
  syncedAt: '00:42',
  activeThemeLabel: '跟随系统',
  activeAccentLabel: '光学青',
  activePreset: 'full',
  profileSummary: '桌面增强已连接 · 动效全效 · 1 只宠物',
  layer2Connected: true,
  layer2Summary: '已连接 · 1 个窗口',
  diagnosticsSummary: '合规 5/5 · agy-fast v0.3.2',
  locale: 'zh-CN',
  motionLevel: 'full',
  mascotEnabled: true,
  mascotSummary: '棱镜光灵 (1/3)',
  quotaThreshold: '20%',
  navItems: [
    { id: 'home', label: '概览', icon: 'sliders-horizontal' },
    { id: 'appearance', label: '外观与语言', icon: 'palette', dividerBefore: true },
    { id: 'desktop', label: '桌面增强', icon: 'monitor', dot: 'ok' },
    { id: 'autotitle', label: '自动命名', icon: 'tag' },
    { id: 'fast', label: '代码加速', icon: 'zap' },
    { id: 'core', label: '监控与数据', icon: 'activity' },
    { id: 'diagnostics', label: '运行诊断', icon: 'shield-check', badge: '5/5', dividerBefore: true },
  ],
  modules: [
    {
      id: 'desktop',
      icon: 'monitor',
      title: '桌面增强',
      summary: '客户端换肤 · 弹框 · 思考条 · 右键',
      enabled: true,
      showSwitch: false,
      statusLabel: '8/9 项',
      tone: 'ok',
    },
    {
      id: 'autotitle',
      icon: 'tag',
      title: '自动命名',
      summary: 'gemini-3.8-flash · low · 默认规则',
      enabled: true,
      showSwitch: true,
    },
    {
      id: 'fast',
      icon: 'zap',
      title: '代码加速',
      summary: '5/5 工具 · 急加载 · v0.3.2',
      enabled: true,
      showSwitch: true,
    },
    {
      id: 'core',
      icon: 'activity',
      title: '监控与数据',
      summary: '额度监控 · 用量统计 · 压缩续接',
      enabled: true,
      showSwitch: true,
    },
  ],
};

export const SETTINGS_HOME_LAYER2_OFF: SettingsHomeFixture = {
  ...SETTINGS_HOME_DEFAULT,
  activePreset: 'eco',
  profileSummary: '仅启用核心层 · 桌面增强未开启',
  layer2Connected: false,
  layer2Summary: '未开启 · 启用客户端换肤、弹框与宠物',
  motionLevel: 'off',
  mascotEnabled: false,
  mascotSummary: '需先开启桌面增强',
  navItems: SETTINGS_HOME_DEFAULT.navItems.map((item) =>
    item.id === 'desktop' ? { ...item, dot: 'muted' } : item,
  ),
  modules: SETTINGS_HOME_DEFAULT.modules.map((mod) =>
    mod.id === 'desktop'
      ? {
          ...mod,
          summary: '未开启 · 客户端换肤、弹框、思考条与右键',
          enabled: false,
          showSwitch: false,
          statusLabel: '未开启',
          tone: 'muted',
        }
      : mod,
  ),
};
