import type { AppLocalePack, PluginUiDictionary } from '../types.js';
import { buildPluginUi } from './plugin-ui-table.js';

// 插件文案为单一真源，同时供 MCP App 与完整宿主语言包复用。
export const PLUGIN_UI_EN: PluginUiDictionary = buildPluginUi(3);

export const APP_LOCALE_EN: AppLocalePack = {
  code: 'en',
  name: 'English',
  nativeName: 'English',
  direction: 'ltr',
  builtin: true,
  pluginUi: PLUGIN_UI_EN
};
