// 内置多语言元数据与预留扩展槽（零大词典，供 App UI / Node 服务端 / 完整注册表共享单一事实源）

import type { ReservedLocaleSlot } from './types.js';

export interface BuiltinLocaleMetaItem {
  code: string;
  name: string;
  nativeName: string;
  direction: 'ltr' | 'rtl';
  exactCount: number;
  patternCount: number;
}

/** 预留后续扩展语言入口元数据（未来只需新增 src/i18n/locales/<code>.ts 或投放 PLUGIN_DATA/locales/<code>.json 即可无缝启用） */
export const RESERVED_FUTURE_LOCALES: readonly ReservedLocaleSlot[] = [
  { code: 'ja', name: 'Japanese', nativeName: '日本語', status: 'planned' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', status: 'planned' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', status: 'planned' },
  { code: 'fr', name: 'French', nativeName: 'Français', status: 'planned' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', status: 'planned' }
];
