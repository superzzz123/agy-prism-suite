import type { LocalePack } from '../types.js';
import { HOST_LOCALE_ZH_CN } from './host-zh-CN.js';
import { PLUGIN_UI_ZH_CN } from './plugin-ui-zh-CN.js';

export const LOCALE_ZH_CN: LocalePack = {
  ...HOST_LOCALE_ZH_CN,
  pluginUi: PLUGIN_UI_ZH_CN
};
