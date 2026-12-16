import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

test('1. 空弹层防白块回归：实底与不透明规则跳过空壳/隐藏/过渡节点并透明化空补全占位', () => {
  const clientSrc = readFileSync(join(ROOT, 'src/cdp-layer/injected-client.ts'), 'utf8');

  assert.match(
    clientSrc,
    /const visiblePopupGuard =[\s\S]*:not\(:empty\):not\(\[hidden\]\):not\(\[aria-hidden="true"\]\):not\(\[data-closed\]\):not\(\[data-state="closed"\]\):not\(\[data-starting-style\]\):not\(\[data-ending-style\]\):not\(\[data-arrow\]\):not\(\[data-focus-guard\]\)/,
    '实底/不透明弹层守卫必须排除空节点、隐藏态、关闭态、入退场过渡、箭头与焦点守卫'
  );
  assert.match(
    clientSrc,
    /\[data-mention-menu\]\$\{visiblePopupGuard\}/,
    'data-mention-menu 仅在非空且可见时应用实底与 opacity:1'
  );
  assert.match(
    clientSrc,
    /\[data-testid="slash-command-menu"\]\$\{visiblePopupGuard\}/,
    'slash-command-menu 仅在非空且可见时应用实底与 opacity:1'
  );
  assert.match(
    clientSrc,
    /\[data-base-ui-portal\] \[data-side\]:not\(\[role="menu"\]\):not\(\[role="listbox"\]\):not\(\[role="dialog"\]\) > div:not\(\[role="tooltip"\]\)[\s\S]*\$\{genericPortalDivContentGuard\}/,
    'Base UI 宽泛子 div 必须限定包含真实交互内容且非 tooltip 外壳'
  );
  assert.match(
    clientSrc,
    /\[data-mention-menu\]:is\(:empty, :has\(> :only-child:empty\), :has\(> :only-child > :only-child:empty\)\)[\s\S]*background-color:\s*transparent\s*!important;[\s\S]*box-shadow:\s*none\s*!important;[\s\S]*pointer-events:\s*none\s*!important;/,
    '空斜杠/提及补全容器必须重置为透明无边框且不拦截指针事件，防止输入框光标下方出现白块'
  );
});
