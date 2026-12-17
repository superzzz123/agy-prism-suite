// 共享运行时打包/安装目录过滤与 mcp_config.json 权限加固（供 scripts/install.mjs 与 scripts/release.mjs 共用）
import { chmodSync, lstatSync } from 'node:fs';
import { basename, resolve } from 'node:path';

/**
 * 校验运行时复制条目是否允许打包或安装：
 * - 放行根源目录自身（避免祖先路径包含 `.gemini` 误拦截）；
 * - 拒绝任何符号链接（防止解引用外部文件或悬空链接导致 cpSync 崩溃）；
 * - 排除隐藏点前缀条目（`.DS_Store`、`._*`、`.git` 等）、`__pycache__`、`*.pyc`、`*.tmp`；
 * - 发版模式（`excludeLocalRules: true`）额外排除个人本地覆写规则 `AGENTS.local.md`。
 */
export function shouldIncludeRuntimeEntry(rootSrc, srcPath, options = {}) {
  const resolvedRoot = resolve(rootSrc);
  const resolvedPath = resolve(srcPath);
  if (resolvedPath === resolvedRoot) return true;
  try {
    if (lstatSync(resolvedPath).isSymbolicLink()) return false;
  } catch {
    return false;
  }
  const name = basename(resolvedPath);
  if (!name || name.startsWith('.')) return false;
  if (name === '__pycache__' || name.endsWith('.pyc') || name.endsWith('.tmp')) return false;
  if (options.excludeLocalRules && name === 'AGENTS.local.md') return false;
  return true;
}

/** 对齐 CLI v1.5.29 本地凭据安全策略，将 mcp_config.json 权限收紧为 owner-only 0600（拒绝符号链接，Windows 安全忽略） */
export function enforceOwnerOnlyMode(filePath) {
  try {
    if (lstatSync(filePath).isSymbolicLink()) return;
    chmodSync(filePath, 0o600);
  } catch {
    // Windows 或文件不存在时安全忽略
  }
}
