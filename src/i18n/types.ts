// 全局国际化（i18n）语言包标准接口（供内置语言包与外部 JSON 扩展语言包共用）

export interface LocalePatternRule {
  /** 正则表达式源字符串（匹配整段文本 ^...$，防止局部误伤） */
  pattern: string;
  flags?: string;
  /** 替换模板，支持 $1 / $2 捕获组 */
  replace: string;
}

/** 插件界面词典，保持开放字符串键以兼容外部语言包。 */
export type PluginUiDictionary = Record<string, string>;

/** MCP App 仅需插件文案与轻量元数据，避免携带宿主翻译词典。 */
export interface AppLocalePack {
  code: string;
  name: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
  builtin?: boolean;
  pluginUi: PluginUiDictionary;
  exactCount?: number;
  patternCount?: number;
}

export interface LocalePack {
  /** BCP-47 语言代码，例如 zh-CN / zh-TW / en / ja / ko */
  code: string;
  /** 英文或通用标识名 */
  name: string;
  /** 该语言原生显示名 */
  nativeName: string;
  /** 书写方向 */
  direction: 'ltr' | 'rtl';
  /** 是否为内置语言包 */
  builtin?: boolean;
  /**
   * 宿主 Antigravity UI 精确文本词典（英文原文 -> 目标译文）
   * 仅在整段文本完全匹配时替换，绝不做危险的子串替换
   */
  exact: Record<string, string>;
  /**
   * 宿主 Antigravity UI 动态结构化模板规则（例如 "N files changed"、"Worked for Xm"）
   */
  patterns: LocalePatternRule[];
  /**
   * Agy Prism Suite 插件自身界面文案表（key -> 译文，支持 {param} 占位符）
   */
  pluginUi: PluginUiDictionary;
}

export interface ReservedLocaleSlot {
  code: string;
  name: string;
  nativeName: string;
  status: 'planned';
}

export interface LocaleSummaryItem {
  code: string;
  name: string;
  nativeName: string;
  source: 'builtin' | 'custom';
  exactCount: number;
  patternCount: number;
}
