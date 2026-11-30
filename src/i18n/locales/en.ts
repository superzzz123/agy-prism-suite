import type { LocalePack } from '../types.js';
import { PLUGIN_UI_EN } from './plugin-ui-en.js';

export const LOCALE_EN: LocalePack = {
  code: 'en',
  name: 'English',
  nativeName: 'English',
  direction: 'ltr',
  builtin: true,
  // 英文为 Antigravity 源语言，宿主文本保持原貌零改写
  exact: {},
  patterns: [],
  pluginUi: PLUGIN_UI_EN
};
