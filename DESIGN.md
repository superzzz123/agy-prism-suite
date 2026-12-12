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
- **Phase 6（v0.2.0）**：共享安全脱敏底座、分模型 Prompt Cache TTL 倒计时、Context X-Ray 污染度透视、10 秒本机烧额度零隐私 SVG 体检卡、Subagent/Swarm 递归归因与模型一致性核验、一键 Smart Handoff 交接包与脱敏会话 Markdown 导出、跨会话五态任务雷达与多通道异步提醒（音效 / OS 通知 / 7 渠道单向 Webhook）。
- **Phase 7（v0.3.0）**：官方 `PreToolUse` 确定性安全闸门与 `PreInvocation` 0-Token 死循环提醒（`metadata.user_markdown`）、Git Drift 漂移检测与被动行级 WAL 快照安全撤回、Antigravity CLI（`agy`）原生 `<20ms` 光学 StatusLine HUD 与备份接线、4 档一键场景预设、脱敏配置导出导入与多插件冲突 / Skills 基线诊断。
- **Phase 8（v0.4.0）**：会话休眠分组与批量归档 + ADG 净室只读工作区文件树与外部 IDE 行号直达（M8.1）、脱敏思考要点中文按需摘要与 Layer 2 工程手感打磨（IME 保护 / 窄窗纯图标降级 / 250ms Hover Intent / 紧凑排版与长工具块折叠，M8.2）、Remote SSH & WSL2（NAT / Mirrored）跨平台加固与全平台运行诊断矩阵（M8.3）。
- **Phase 13（v0.4.1+ / F1–F10）**：集中式宿主选择器真源（`host-selectors.ts`）；Antigravity v2.39 Fork 血缘解析与双轨去重、Git Worktree 自动归并主仓与孤儿清理、分区树五项增强与分支/旁白（`/btw`）谱系树、同源 Fork 多分支双口径对比与官方 `aux_pane` 侧边栏复用入口；OKLCH 5 阶光学表面梯队与 Smoked Obsidian 纯 CSS 精修层、预编译物理弹簧与径向切肤、`CSS.highlights` 五级水墨流式淡入、合规轻壁纸氛围层与 Ghost Transparency 幽灵透视调参、构建期 `:is()` 扁平化与零顶层 `:has()` 门禁、`DomBus` / Canvas 15s VRAM 回收、`routedModel` 灰路由微标、临界自动 `/compact` 守卫及草稿/分支微胶囊。

## UI 设计源工作流（ADG）

- 本仓库使用全局 **ADG**（`adg.config.mjs`，`requires: '>=0.17.17'`，零依赖 string-JSX 模式，不引入运行时前端框架依赖）。
- 工具链契约与资产规则遵循 [ADG design-toolkit](https://github.com/whzxc/agent-design-gallery/blob/main/docs/design-toolkit.md) 与 [ADG asset-rules](https://github.com/whzxc/agent-design-gallery/blob/main/docs/asset-rules.md)；界面文案遵循 Home UI 文案原则（保留承载状态/约束的信息，剔除装饰性标语与重复徽标）。
- **视觉方向**：光学棱镜净室工作台——`crystal` 浅色与 `obsidian` 暗色双主题由 `design/tokens.css` 单一驱动，高对比度发丝边框、克制强调色与充足留白。
- **支持形态与语言**：桌面全屏工作台主视口（`1160×780`），以简体中文（`zh-CN`）作为代表语言，双主题自动渲染。
- **实现映射**：所有生产态设置中心与全局总览组件、模块与 8 个页面表面均在 [design/implementation.json](design/implementation.json) 中绑定到 `src/app-ui/settings-controls.ts`、`src/app-ui/settings-view.ts`、`src/app-ui/usage-overview.ts` 与 `src/app-ui/styles.css`。
- **宿主品牌栏约定**：Antigravity 插件页顶部已内置 `Prism Suite` 图标与名称，工作台顶栏不重复渲染插件 Logo 与标题，全页签保持固定左右锚点与统一高度（`48px`）。

## 工作台导航与窄窗
主导航用左右键、Home、End 切换，单一 Tab 停靠点关联内容面板。设置分组在窄窗内横向滚动，重绘后将当前分组移入可见区。保留输入法选词、对话框焦点和减弱动态效果偏好。
