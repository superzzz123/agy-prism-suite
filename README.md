# Agy Prism Suite

合规、双层解耦的 Google Antigravity 个人全能整合插件（MIT License，净室实现）。

## 架构概览

- **Layer 1（严格官方核心层，零封号风险）**
  - 免修改客户端、免 CDP 的本地只读额度监控（`GetUserStatus` + `RetrieveUserQuotaSummary`，5h/7d 双窗口共享池 + 7 态状态机 + 消耗速率预测）
  - 只读 `node:sqlite` + Protobuf 上下文窗口拆解、TPS/TTFT、53 周活跃热力图与参考费用
  - 官方 **MCP App** 双入口（右侧 `aux_pane` 光学水瓶监控浮窗 + 左侧 `global` 5 页签全屏看板）
  - 跨会话全文搜索与官方 `ConversationService` 管理（置顶 / 星标 / 归档 / 重命名）
  - 统一配置中心（持久化于 `${PLUGIN_DATA}/settings.json`）
  - Phase 2/3 将在此骨架内叠加三合一官方 Hooks 与 5 合 1 编码提速 MCP 工具
- **Layer 2（可选解耦外观/交互层，Phase 4）**
  - 独立 Sidecar，仅在用户主动开启并带调试端口启动时挂载净室轻量光学皮肤、输入框物理水瓶、轻量像素桌宠、推理力度滑块与右键 `/btw`；关闭或失效时零影响 Layer 1。

## 常用命令

```bash
npm run build            # esbuild 构建零依赖服务端与单文件光学 MCP App HTML
npm run typecheck        # TypeScript 严格类型检查
npm test                 # 运行单元测试与合规红线静态门禁
npm run validate         # 执行官方 agy plugin validate --strict .
npm run install:local    # 创建软链至 ~/.gemini/config/plugins/agy-prism-suite
npm run doctor           # 诊断运行环境与本机只读 RPC 连通性
```
