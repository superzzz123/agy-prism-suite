import type { LocalePack } from '../types.js';
import { HOST_LOCALE_ZH_TW } from './host-zh-TW.js';
import { PLUGIN_UI_ZH_TW } from './plugin-ui-zh-TW.js';

export const LOCALE_ZH_TW: LocalePack = {
  ...HOST_LOCALE_ZH_TW,
  pluginUi: PLUGIN_UI_ZH_TW
};
