# Agy Prism Suite 仓库开发、提交与发版约定

本文件约束 `agy-prism-suite` 仓库日常协作、更新日志维护与版本发布流程。

## 1. 强制更新内容维护（供「一键检查更新」展示）

- 每次提交面向用户的新增功能、交互优化或问题修复时，**必须同步在根目录 `CHANGELOG.md` 的 `## [Unreleased]` 区块下补充 1–3 条简明中文更新条目**（按 `### 新增` / `### 优化` / `### 修复` 分类）。
- 如需根据近期提交自动汇总草稿，可运行：
  ```bash
  npm run changelog:draft
  ```
- 校验 `CHANGELOG.md` 格式及待发布条目是否就绪：
  ```bash
  npm run changelog:check
  ```

## 2. 打包发布与版本同步流程

- 仅打包当前版本的纯运行时归档包（输出至 `release/`，不改版本号或 Git 状态）：
  ```bash
  npm run release:pack
  ```
- 正式发布新版本（自动校验 `[Unreleased]` 非空、同步 `package.json` / `plugin.json` / `src/app-ui/app.ts` 版本号、归档 `CHANGELOG.md`、重新构建、执行合规门禁与全量测试、生成 `.tar.gz` / `.zip` / `SHA256SUMS.txt` / `RELEASE_NOTES.md`）：
  ```bash
  npm run release -- 0.4.0 --tag
  # 确认无误后推送触发 GitHub Actions 自动生成 GitHub Release：
  git push origin HEAD && git push origin v0.4.0
  ```

## 3. 合规与构建铁律

- 严禁触碰 `tests/compliance-gate.test.mjs` 中的任何合规红线：零客户端本体修改、零凭据读写、零私有云端直连、零出站载荷篡改、零外部运行时 `dependencies`、禁止硬编码 `spawn/execFile('node', ...)`（必须用 `process.execPath`）。
- 自更新引擎严格遵循**用户显式点击触发**原则，严禁添加后台定时静默联网检查或静默覆写逻辑。
- 新增所有 `app_*` 内部 MCP 工具必须逐个声明 `_meta: { ui: { visibility: ['app'] } }`。
- 提交代码前务必运行 `npm run build`、`npm run test:compliance`、`npm test` 并保持 `dist/` 与源码同步。
