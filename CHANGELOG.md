# 更新日志（Changelog）

本文件记录 **Agy Prism Suite** 的每次重要功能新增、体验优化与问题修复，同时作为设置页「一键检查更新」及 GitHub Releases 的更新说明单一事实源。

> **维护约定**：后续每次提交面向用户的新功能、交互优化或 Bug 修复时，请在下方 `## [Unreleased]` 对应分类中追加 1–3 条简明说明（也可运行 `npm run changelog:draft` 从最近提交生成草稿）；正式发版运行 `npm run release -- <版本号>` 时会自动将本区块归档为正式版本章节。

## [Unreleased]

### 新增
- 设置页新增「一键检查更新与一键更新」功能：支持正式版（GitHub Release，默认）与开发版（`main` 分支）双通道切换，检查时直接展示本次更新内容，并按 Git 软链 / 复制安装 / 运行时包形态自动选择安全快进或同盘原子替换。
- 设置左侧栏底部与设置首页新增 GitHub 开源仓库直达链接（含主页、Releases 更新历史、Issues 反馈与一键复制链接）。
- 新增本地打包发布脚本（`npm run release` / `npm run release:pack`）、Changelog 校验与草稿生成工具（`npm run changelog:check` / `npm run changelog:draft`）以及 GitHub Actions 推 Tag 自动发版工作流（`.github/workflows/release.yml`）。

### 优化
- `src/mcp/server.ts` 运行时版本改为动态读取 `plugin.json`，并在构建阶段自动写入 `dist/build-meta.json`，确保无 `.git` 目录的运行时包安装也能精准比对版本与提交。
- 补齐 `plugin.json` 与 `package.json` 的官方 `homepage`、`repository` 元信息。

## [0.3.0] - 2026-11-30

### 新增
- 官方 `PreToolUse` 确定性安全闸门与 `PreInvocation` 零 Token 死循环预警。
- Git 漂移检测、被动行级 WAL 快照安全撤回与只读工作区文件树及外部 IDE 行号直达。
- Antigravity CLI 原生 `<20ms` 光学 StatusLine HUD 接线与四档一键场景预设。
- 全量/脱敏配置备份导出与本机存档恢复、多插件冲突与 Skills 基线占用诊断。
- 空间与工作区增强套件（文件快览、对话快捷切换、分区标签树、草稿保险箱、提示词队列、划词引用与 `;;` 常用片段）。
- 桌面宠物上限升级至 6 只并扩充 36 种互动剧本，宠物快聊升级为真流式实时输出与零 Token 常驻预热。
- 输入框极光波浪传播动效与 21 套深浅与极简扁平主题。

### 优化
- 按 ADG 工作流重构全局总览工作台与偏好设置中心，新增设置实时搜索、双主题发丝边框与固定高度顶栏。
- 加固 Remote SSH 与 WSL2 跨平台探测与路径映射，支持 Windows CDP 自动温和重启。
- 调整配额总览窗口展示顺序为先 5 小时后 7 天，稳定执行状态与暂停态识别。

### 修复
- 修复模型长按防误触与悬停提示冲突，修复连续触发元素选择器时的状态残留与裁切遮挡。
- 加固首次安装热刷新、原子复制安装与侧栏入口诊断，全仓统一改用 `process.execPath`。

## [0.2.0] - 2026-11-27

### 新增
- 托管集成上游 `INK-Q/agy-fast` 5 合 1 编码提速套件，提供独立工具开关、急/懒加载模式切换、提速基准大盘与零冲突手动同步链路。
- 净室重构后台会话自动命名引擎，支持模型/思考等级独立切换、多种预置与自定义规则及手动改名自动锁定。
- 落地内置简/繁/英三语及零编译外挂 JSON 语言包引擎。
- 新增分模型 Prompt Cache TTL 倒计时、Context X-Ray 污染透视、Subagent 归因、Smart Handoff 交接包与多通道异步提醒。

## [0.1.0] - 2026-11-26

### 新增
- 落地 Agy Prism Suite 双层解耦架构（Layer 1 官方核心层 + Layer 2 可选桌面增强层）。
- 推出 5h/7d 共享配额监控、53 周用量统计热力图、118 格 Model Lab 元素周期表与 8 种实时光学上下文可视化。
- 建立合规红线静态门禁测试（`npm run test:compliance`）与官方插件清单校验（`npm run validate`）。
