import type { AppLocalePack, PluginUiDictionary } from '../types.js';
import { buildPluginUi } from './plugin-ui-table.js';

// 插件文案为单一真源，同时供 MCP App 与完整宿主语言包复用。
export const PLUGIN_UI_ZH_TW: PluginUiDictionary = buildPluginUi(2);

export const APP_LOCALE_ZH_TW: AppLocalePack = {
  code: 'zh-TW',
  name: 'Traditional Chinese',
  nativeName: '繁體中文',
  direction: 'ltr',
  builtin: true,
  pluginUi: PLUGIN_UI_ZH_TW
};
