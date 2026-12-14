// 共享 <thought> 思考标签防御性剥离工具（纯字符串无 Node 依赖，供桌宠、自动命名、思考摘要共用）

const THOUGHT_BLOCK_RE = /<thought\b[^>]*>[\s\S]*?<\/thought>/gi;
const ORPHAN_CLOSE_THOUGHT_RE = /<\/thought>/gi;
const OPEN_THOUGHT_TAIL_RE = /<thought\b[^>]*>[\s\S]*$/i;
const LEADING_OPEN_THOUGHT_RE = /^(\s*(?:```(?:json|text|markdown)?\s*)?)<thought\b[^>]*>[\s\S]*$/i;
const PARTIAL_THOUGHT_TAG_TAIL_RE = /<(?:\/?(?:t(?:h(?:o(?:u(?:g(?:h(?:t(?:\b[^>]*)?)?)?)?)?)?)?)?)?$/i;

/**
 * 剥离模型或 CLI 偶发泄漏的 `<thought>` 思考内容：
 * - 流式态（`isFinal = false`）：移除所有完整 `<thought>...</thought>`、未闭合尾部思考块与半截标签尾巴，防止界面闪烁；
 * - 终态（`isFinal = true`）：移除完整思考块、孤立闭合标签，以及位于输出开头的未闭合截断思考块；
 *   若正文中间正常提及 `<thought>` 字样（无对应闭合标签且不在开头），予以保留不误截正文。
 */
export function stripLeakedThoughtTags(rawText: string, isFinal = true): string {
  if (!rawText) return '';
  let out = rawText.replace(THOUGHT_BLOCK_RE, '');
  out = out.replace(ORPHAN_CLOSE_THOUGHT_RE, '');
  if (!isFinal) {
    out = out.replace(OPEN_THOUGHT_TAIL_RE, '');
    out = out.replace(PARTIAL_THOUGHT_TAG_TAIL_RE, '');
  } else {
    out = out.replace(LEADING_OPEN_THOUGHT_RE, '$1');
  }
  return out;
}
