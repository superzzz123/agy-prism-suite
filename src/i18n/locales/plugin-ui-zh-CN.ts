import type { AppLocalePack, PluginUiDictionary } from '../types.js';
import { buildPluginUi } from './plugin-ui-table.js';

// 插件文案为单一真源，同时供 MCP App 与完整宿主语言包复用。
export const PLUGIN_UI_ZH_CN: PluginUiDictionary = buildPluginUi(1);

export const APP_LOCALE_ZH_CN: AppLocalePack = {
  code: 'zh-CN',
  name: 'Simplified Chinese',
  nativeName: '简体中文',
  direction: 'ltr',
  builtin: true,
  pluginUi: PLUGIN_UI_ZH_CN
};
