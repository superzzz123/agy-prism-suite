# Agy Prism Suite 架构设计说明

## 分层边界

1. **Layer 1（严格官方核心层）**
   - 仅使用 Antigravity 官方插件机制：`plugin.json`、`mcp_config.json`、MCP Apps (`ui://` + `com.google.antigravity/ui`)、`hooks.json`、`rules/AGENTS.md`、官方 `ConversationService` 以及本机只读 `LanguageServerService` 额度接口与只读本地数据库/日志。
   - 运行态配置、采样和缓存全部存放在官方 `${PLUGIN_DATA}` 目录。
2. **Layer 2（可选解耦增强层，Phase 4 落地）**
   - 独立放在 `sidecars/prism-ui/`，读取 `${PLUGIN_DATA}/settings.json` 的 `layer2Cdp` 开关。
   - 不修改客户端本体、不生成额外 `.app` 启动器；开启 `layer2Cdp.autoRelaunchCdp` 时仅对未带 `--remote-debugging-port` 的桌面主进程执行温和重启并附带防死循环熔断，绝不篡改出站推理请求。

## 分阶段路线

- **Phase 0**：工程脚手架、零依赖构建脚本、本地软链部署脚本、官方 `validate` 与合规红线静态门禁测试。
- **Phase 1（当前）**：Layer 1 只读数据引擎（额度 RPC + `node:sqlite` + 跨会话全文搜索 + 官方会话管理）+ 净室光学棱镜 MCP App（`aux_pane` + `global` 5 页签看板）。
- **Phase 2**：统一 `hooks.json` 落地后台自动命名（`Stop` + stdin 调 `agy` CLI + 官方 `ConversationService`）、压缩后恢复钩子（`PreInvocation`）与启动快照（`SessionStart`）。
- **Phase 3**：5 合 1 编码提速 MCP 工具与精简路由规则。
- **Phase 4**：Layer 2 可选净室 CDP 皮肤与快捷交互模块。
- **Phase 5**：停用旧插件全量实机验收并登记个人项目清单。
