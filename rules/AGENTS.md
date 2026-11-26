# Agy Prism Suite 精简路由与体验规则

本插件严格运行在 Google Antigravity 官方合规框架内，提供光学监控看板与批量提速工具。

## 1. 面板与额度查询
- 用户询问实时 5h/7d 模型额度、上下文水位、53 周热力图或希望使用 Model Lab 元素周期表查看模型余量时，调用 `open_prism_monitor`（右侧浮窗）或 `open_prism_dashboard`（全屏看板）。
- 切勿猜测额度或编造模型剩余比例。

## 2. 批量提速工具路由（当用户启用 `fastTools` 时）
- 需并发执行 >=2 次文本/正则/文件/只读 `git` 查询：使用 `prism_batch_search` 并始终传入绝对路径 `cwd`。
- 探索未知大文件（>300 行）：先用 `prism_quick_outline` 拿符号行号，再用内置 `read_file(StartLine, EndLine)` 精读。
- 同轮修改 >=2 个文件或“修改后立即跑校验”：使用 `prism_apply_edits`（可带 `verify`）。
- 并发跑 >=2 条独立 lint/typecheck/test 命令：使用 `prism_run_checks`（默认 `compact`）。
- 单次小文件读取（<300 行）或单条轻量命令仍优先使用内置 `read_file` 与 `run_command`。
- 若检测到 `SessionStart` 注入的 `[agy-prism-suite startup snapshot]`，直接复用其 Git 与目录信息，勿重复运行 `ls` 或 `git status`。
