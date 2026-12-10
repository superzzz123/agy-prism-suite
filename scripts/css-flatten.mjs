// 构建期 CSS 选择器扁平化与顶层 :has() 静态性能门禁
// 1. flattenTopLevelIsSelectors: 将简单的 :is(a, b) 复合选择器展平为逗号列表，降低 Blink 样式匹配开销；
// 2. auditTopLevelHasSelectors: 拦截顶级全局容器（html/body/main/aside/#root/#app/*）的高开销 :has() 规则。

const TOP_LEVEL_HAS_RE = /(?:^|[\s,}>+~])(?:html|body|main|aside|#root|#app|\*)\s*:has\s*\(/i;

function splitTopLevelComma(selectorList) {
  const parts = [];
  let depthParen = 0;
  let depthBracket = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < selectorList.length; i += 1) {
    const ch = selectorList[i];
    if (quote) {
      if (ch === '\\') {
        i += 1;
      } else if (ch === quote) {
        quote = '';
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '(') {
      depthParen += 1;
    } else if (ch === ')') {
      depthParen = Math.max(0, depthParen - 1);
    } else if (ch === '[') {
      depthBracket += 1;
    } else if (ch === ']') {
      depthBracket = Math.max(0, depthBracket - 1);
    } else if (ch === ',' && depthParen === 0 && depthBracket === 0) {
      parts.push(selectorList.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = selectorList.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function expandSingleSelectorWithIs(selector) {
  // 仅展开无嵌套括号的简单 :is(a, b) 列表，单条选择器最多展开至 24 条防组合爆炸
  const match = /:is\(\s*([^()]+?)\s*\)/.exec(selector);
  if (!match) return [selector];
  const innerParts = splitTopLevelComma(match[1]);
  if (innerParts.length === 0) return [selector];
  const prefix = selector.slice(0, match.index);
  const suffix = selector.slice(match.index + match[0].length);
  const expanded = [];
  for (const part of innerParts) {
    const combined = `${prefix}${part}${suffix}`;
    const nested = expandSingleSelectorWithIs(combined);
    for (const item of nested) {
      expanded.push(item);
      if (expanded.length > 24) return [selector];
    }
  }
  return expanded;
}

/**
 * 将 CSS 源码中简单的 `:is(a, b)` 选择器展平为等价逗号选择器列表，避免运行期嵌套匹配。
 */
export function flattenTopLevelIsSelectors(css) {
  if (typeof css !== 'string' || !css.includes(':is(')) {
    return { css: String(css ?? ''), flattenedRules: 0 };
  }
  let out = '';
  let i = 0;
  let flattenedRules = 0;
  let depth = 0;
  let selStart = 0;
  const len = css.length;

  while (i < len) {
    const ch = css[i];
    // 跳过注释
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      const next = end < 0 ? len : end + 2;
      if (depth > 0) {
        out += css.slice(i, next);
      } else {
        out += css.slice(selStart, next);
        selStart = next;
      }
      i = next;
      continue;
    }
    // 跳过引号字符串
    if (ch === '"' || ch === "'") {
      const q = ch;
      let j = i + 1;
      while (j < len) {
        if (css[j] === '\\') {
          j += 2;
        } else if (css[j] === q) {
          j += 1;
          break;
        } else {
          j += 1;
        }
      }
      if (depth > 0) out += css.slice(i, j);
      i = j;
      continue;
    }

    if (ch === '{') {
      if (depth === 0) {
        const header = css.slice(selStart, i);
        const trimmed = header.trim();
        // @media / @supports / @keyframes 等 at-rule 原样保留，不做选择展平（@media 内部规则在下一层）
        if (trimmed.startsWith('@')) {
          out += header + '{';
          depth = 1;
          // 对于 @media/@supports 需允许内部顶层选择器展开，但为保持实现极简零误伤仅处理真正顶层规则
          selStart = i + 1;
        } else if (header.includes(':is(')) {
          const leadWs = /^\s*/.exec(header)?.[0] ?? '';
          const parts = splitTopLevelComma(trimmed);
          const flattened = [];
          let changed = false;
          for (const p of parts) {
            const exp = expandSingleSelectorWithIs(p);
            if (exp.length !== 1 || exp[0] !== p) changed = true;
            flattened.push(...exp);
          }
          if (changed) flattenedRules += 1;
          out += `${leadWs}${flattened.join(', ')} {`;
          depth = 1;
          selStart = i + 1;
        } else {
          out += header + '{';
          depth = 1;
          selStart = i + 1;
        }
      } else {
        out += ch;
        depth += 1;
      }
      i += 1;
      continue;
    }

    if (ch === '}') {
      if (depth > 0) {
        out += ch;
        depth -= 1;
        if (depth === 0) selStart = i + 1;
      } else {
        out += css.slice(selStart, i + 1);
        selStart = i + 1;
      }
      i += 1;
      continue;
    }

    if (ch === ';' && depth === 0) {
      out += css.slice(selStart, i + 1);
      selStart = i + 1;
      i += 1;
      continue;
    }

    if (depth > 0) out += ch;
    i += 1;
  }

  if (depth === 0 && selStart < len) {
    out += css.slice(selStart);
  }
  return { css: out, flattenedRules };
}

/**
 * 扫描 CSS 中的高开销顶层全局容器 `:has()` 规则（如 `html:has(...)` / `body:has(...)` / `main:has(...)`）。
 */
export function auditTopLevelHasSelectors(css) {
  const violations = [];
  if (typeof css !== 'string' || !css.includes(':has(')) return violations;
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  const lines = stripped.split('\n');
  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    if (!line.includes(':has(')) continue;
    if (TOP_LEVEL_HAS_RE.test(line)) {
      violations.push({ line: idx + 1, snippet: line.trim().slice(0, 120) });
    }
  }
  return violations;
}
