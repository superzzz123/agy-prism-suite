// 插件自身界面三语词典接口（自动跟随 Antigravity 原生语言）

export type PluginUiDictionary = Record<string, string>;

export interface AppLocalePack {
  code: string;
  name: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
  builtin?: boolean;
  pluginUi: PluginUiDictionary;
}
