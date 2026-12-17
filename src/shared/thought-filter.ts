// 共享 <thought> 思考标签防御性剥离工具（纯字符串无 Node 依赖，供桌宠、自动命名、思考摘要共用）

const OPEN_THOUGHT_AT_RE = /^<thought(?:\s[^>]*)?>/i;
const CLOSE_THOUGHT_AT_RE = /^<\/thought\s*>/i;
const LEADING_FENCE_ONLY_RE = /^\s*(?:```(?:json|text|markdown)?\s*)?$/i;
const PARTIAL_THOUGHT_TAG_TAIL_RE = /<(?:\/?(?:t(?:h(?:o(?:u(?:g(?:h(?:t(?:\b[^>]*)?)?)?)?)?)?)?)?)?$/i;

/**
 * 剥离模型或 CLI 偶发泄漏的 `<thought>` 思考内容：
 * - 使用标签深度扫描器防嵌套 `<thought>` 泄漏，支持 `</thought >` 尾空格闭合；
 * - 保护正文中的行内反引号与非开头围栏代码块内的 `<thought>` 示例不被误删；
 * - 流式态（`isFinal = false`）：移除完整思考块、未闭合尾部思考块与半截标签尾巴，防止界面闪烁；
 * - 终态（`isFinal = true`）：移除完整思考块、孤立闭合标签及输出开头的未闭合截断思考块；
 *   正文中间单独提及 `<thought>`（无闭合且不在开头）予以保留不误截正文。
 */
export function stripLeakedThoughtTags(rawText: string, isFinal = true): string {
  if (!rawText) return '';
  let out = '';
  let i = 0;
  let depth = 0;
  let openStartRaw = -1;
  const len = rawText.length;

  while (i < len) {
    if (depth === 0) {
      // 1. 保护正文非开头处的围栏代码块（开头 ```json 紧跟 <thought> 泄漏的包装仍走剥离）
      if (rawText.startsWith('```', i)) {
        const lineEnd = rawText.indexOf('\n', i);
        const fenceInfo = lineEnd >= 0 ? rawText.slice(i + 3, lineEnd).trim() : '';
        const afterOpeningLine = lineEnd >= 0 ? lineEnd + 1 : len;
        const isLeadingWrapperFence =
          out.trim().length === 0 && /^(?:json|text|markdown)?$/i.test(fenceInfo);
        if (!isLeadingWrapperFence && lineEnd >= 0) {
          const closeIdx = rawText.indexOf('```', afterOpeningLine);
          if (closeIdx >= 0) {
            out += rawText.slice(i, closeIdx + 3);
            i = closeIdx + 3;
            continue;
          }
        }
      }

      // 2. 保护闭合的行内代码片段（如 `<thought>示例</thought>`）
      if (rawText[i] === '`' && !rawText.startsWith('```', i)) {
        let tickCount = 0;
        while (i + tickCount < len && rawText[i + tickCount] === '`') tickCount++;
        const closeTicks = '`'.repeat(tickCount);
        const closeIdx = rawText.indexOf(closeTicks, i + tickCount);
        if (closeIdx >= 0) {
          out += rawText.slice(i, closeIdx + tickCount);
          i = closeIdx + tickCount;
          continue;
        }
      }
    }

    if (rawText[i] === '<') {
      const slice = rawText.slice(i);
      const openMatch = OPEN_THOUGHT_AT_RE.exec(slice);
      if (openMatch) {
        if (depth === 0) openStartRaw = i;
        depth += 1;
        i += openMatch[0].length;
        continue;
      }
      const closeMatch = CLOSE_THOUGHT_AT_RE.exec(slice);
      if (closeMatch) {
        if (depth > 0) {
          depth -= 1;
          if (depth === 0) openStartRaw = -1;
        }
        i += closeMatch[0].length;
        continue;
      }
    }

    if (depth === 0) {
      out += rawText[i];
    }
    i += 1;
  }

  if (depth > 0 && openStartRaw >= 0) {
    if (isFinal && !LEADING_FENCE_ONLY_RE.test(out)) {
      // 终态且不在开头：正文中间提及的未闭合 <thought> 字样，保留后续正文（仍剥离其中孤立闭合标签）
      out += rawText.slice(openStartRaw).replace(/<\/thought\s*>/gi, '');
    }
    return out;
  }

  if (!isFinal) {
    out = out.replace(PARTIAL_THOUGHT_TAG_TAIL_RE, '');
  }
  return out;
}
