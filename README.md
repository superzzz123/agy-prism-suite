# Agy Prism Suite

合规、双层解耦的 Google Antigravity 个人全能整合插件（MIT License，净室实现）。

## 架构概览

- **Layer 1（严格官方核心层，零封号风险）**
  - 免修改客户端、免 CDP 的本地只读额度监控（`GetUserStatus` + `RetrieveUserQuotaSummary`，5h/7d 双窗口共享池 + 7 态状态机 + 消耗速率预测）
  - 只读 `node:sqlite` + Protobuf 上下文窗口拆解、TPS/TTFT、53 周活跃热力图与参考费用
  - 官方 **MCP App** 双入口（右侧 `aux_pane` 光学水瓶监控浮窗 + 左侧 `global` 5 页签全屏看板）
  - 跨会话全文搜索与官方 `ConversationService` 管理（置顶 / 星标 / 归档 / 重命名）
  - 统一配置中心（持久化于 `${PLUGIN_DATA}/settings.json`）
  - 完整托管上游 [`INK-Q/agy-fast`](https://github.com/INK-Q/agy-fast)（MIT 协议，隔离存放于 `vendor/agy-fast/`）：5 合 1 急加载 MCP 提速工具（`agy-prism-suite_fast`）、`SessionStart` 工作区启动快照、CLI 直调模式与离线加速基准测试；支持总开关 + 单工具独立开关 + 加载模式切换，并预留零冲突一键同步上游机制
- **Layer 2（可选解耦外观/交互层，Phase 4）**
  - 独立 Sidecar，仅在用户主动开启并带调试端口启动时挂载净室轻量光学皮肤、对话框内嵌监控胶囊、三个独立详单弹框、长按蓄能呼出 118 格 Model Lab 元素选择器与右键 `/btw`；关闭或失效时零影响 Layer 1。

## 常用命令

```bash
npm run build                  # esbuild 构建零依赖服务端、桥接器与单文件光学 MCP App HTML
npm run typecheck              # TypeScript 严格类型检查
npm test                       # 运行单元测试与合规红线静态门禁（含 vendor/ 扫描）
npm run validate               # 执行官方 agy plugin validate --strict .
npm run sync:agy-fast:check    # 只读检查上游 INK-Q/agy-fast 是否有新版本
npm run sync:agy-fast          # 拉取、冒烟校验并原子同步上游至 vendor/agy-fast/ 与 rules/AGENTS.md
npm run fast:benchmark -- analyze --local --recent 10  # 离线分析本地近期会话加速指标
npm run install:local          # 创建软链至 ~/.gemini/config/plugins/agy-prism-suite
npm run doctor                 # 诊断运行环境与本机只读 RPC 连通性
```
