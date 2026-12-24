// 轻量去 BOM、去注释与去尾逗号解析 JSONC（状态机保护字符串字面量，供 src/ 与 scripts/ 共用）

/**
 * 安全解析带 UTF-8 BOM、单行/多行注释与尾逗号的 JSONC 文本。
 * 严格跳过字符串字面量内部字符，避免误伤含 `//`、`/*` 或 `, }` 的合法字符串值。
 *
 * @param {string} raw
 * @returns {unknown}
 */
export function parseJsoncSafe(raw) {
  const input = typeof raw === 'string' && raw.startsWith('\uFEFF') ? raw.slice(1) : String(raw ?? '');
  let stripped = '';
  let inStr = false;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];
    if (inStr) {
      stripped += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      stripped += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < input.length && input[i] !== '\n') i++;
      stripped += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < input.length && !(input[i] === '*' && input[i + 1] === '/')) i++;
      i += 1;
      continue;
    }
    stripped += ch;
  }

  let out = '';
  inStr = false;
  escaped = false;
  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    if (inStr) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      out += ch;
      continue;
    }
    if (ch === ',') {
      let j = i + 1;
      while (j < stripped.length && /\s/.test(stripped[j])) j++;
      if (stripped[j] === '}' || stripped[j] === ']') continue;
    }
    out += ch;
  }
  return JSON.parse(out);
}
