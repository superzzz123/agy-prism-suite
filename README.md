<div align="center">
  <img src="./assets/logo.svg" width="96" height="96" alt="Agy Prism Suite Logo" />
  <h1>Agy Prism Suite</h1>
  <p><strong>合规、双层解耦的 Google Antigravity 全能光学工作台、安全护栏与提速插件套件</strong></p>
  <p><em>A compliant, dual-layer all-in-one optical prism workbench, quota/burn/context telemetry suite, Phase 12 workspace &amp; input toolkit, workflow guardrails, and coding acceleration bridge for Google Antigravity.</em></p>

  <p>
    <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/Version-v0.8.0-0ea5e9.svg?style=flat-square" alt="Version: v0.8.0" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-2dd4bf.svg?style=flat-square" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13.0-339933.svg?style=flat-square&logo=node.js&logoColor=white" alt="Node.js >= 22.13.0" />
    <img src="https://img.shields.io/badge/Antigravity-Official%20Plugin%20Spec-38bdf8.svg?style=flat-square" alt="Antigravity Official Plugin" />
    <img src="https://img.shields.io/badge/Compliance-Zero%20Binary%20Patch-10b981.svg?style=flat-square" alt="Zero Binary Patch" />
    <img src="https://img.shields.io/badge/Themes-24%20Light%20%26%20Dark-a78bfa.svg?style=flat-square" alt="24 Light & Dark Themes" />
    <img src="https://img.shields.io/badge/i18n-简%20%7C%20繁%20%7C%20EN%20%2B%20Custom-8b5cf6.svg?style=flat-square" alt="i18n" />
  </p>

  <p>
    <strong>简体中文</strong> · <a href="./README_EN.md">English</a> · <a href="./CHANGELOG.md">完整更新日志</a>
  </p>

  <p>
    <a href="#whats-new">v0.4.0 升级亮点</a> ·
    <a href="#demo-video">演示视频</a> ·
    <a href="#compliance">合规边界</a> ·
    <a href="#screenshots">20 张全景截图</a> ·
    <a href="#features">核心功能</a> ·
    <a href="#architecture">架构设计</a> ·
    <a href="#quick-start">快速开始</a> ·
    <a href="#development">开发调试</a> ·
    <a href="#contributing">协作贡献</a> ·
    <a href="#acknowledgements">开源致谢</a> ·
    <a href="#license">协议声明</a>
  </p>
</div>

---

## 🌐 简介 / Overview

**中文简介**：**Agy Prism Suite** 是一款面向 **Google Antigravity** 的全能个人效率插件套件，采用**双层严格解耦架构（Layer 1 官方核心层 + Layer 2 可选桌面增强层）**。在严格遵守 Google Antigravity 官方插件规范与合规边界的前提下，套件将 **5h / 7d 共享配额监控、53 周用量统计与烧额体检大盘（Burn Audit）、TPS / TTFT 速度诊断、9 种光学上下文可视化（含 3D 紫水晶四芒星）、118 格 Model Lab 元素表选择器、原生模型下拉内嵌 Codex 星云思考等级滑块、四大独立遥测弹框（含 Context X-Ray、分模型 Cache TTL 倒计时、双栏拆解与 Subagent 归因）、四合一官方 Hooks（含 `PreToolUse` 安全闸门与 `Stop` 净室自动命名）、5 合 1 编码提速套件（托管 `INK-Q/agy-fast v0.3.3`）、Phase 12 空间与输入效率增强套件、Antigravity CLI `<20ms` 光学 StatusLine HUD、全量/脱敏配置备份与磁盘瘦身清理、内置双通道一键检查更新、21 套深浅与极简扁平主题、9 种互动萌宠伴侣（真流式快聊）与可扩展多语言引擎**整合于一体，开箱即用且**零外部运行时依赖**。

> **English Summary**: **Agy Prism Suite (`v0.4.0`)** is a dual-layer all-in-one productivity plugin suite built independently from scratch for **Google Antigravity**. Operating strictly within Google's official plugin boundaries (zero binary/ASAR patching, zero credential access, zero private cloud calls, zero outbound payload tampering), it unifies 5h/7d quota & 53-week usage analytics, a **Burn Audit** diagnostic dashboard, live TPS/TTFT diagnostics, **9 optical context visualizers** (including 3D Four-Point Star), a 118-element **Model Lab** picker, an inline **Codex Nebula effort slider**, 4 standalone telemetry popovers (Context X-Ray, per-model Cache TTL, dual-column session breakdown, Subagent attribution), 4-in-1 official Hooks (`SessionStart`, `PreInvocation`, `PreToolUse`, `Stop`), managed **`agy-fast v0.3.3`** acceleration, the **Phase 12 Workspace & Input Efficiency Suite**, `<20ms` **Antigravity CLI StatusLine HUD**, config backup & safe storage cleaner, built-in dual-channel one-click self-updater, 21 themes, **9 animated mascots** with real streaming chat, and extensible i18n. See [README_EN.md](./README_EN.md) for full English documentation.

---

<a id="whats-new"></a>

## 🆕 v0.4.0 重大升级亮点（[查看完整 CHANGELOG](./CHANGELOG.md)）

本次 `v0.4.0` 汇集了 **Phase 6 – Phase 12 全链路研发成果** 与 **内置一键更新/发版体系**：

| 升级维度 | 核心新增与优化内容 |
| :--- | :--- |
| **🔄 内置一键检查更新与开源直达** | 设置首页与侧栏新增「一键检查更新与一键更新」：支持 **正式版（GitHub Release，默认）** 与 **开发版（`main` 分支）** 双通道切换、跨版本更新日志预览，按 Git 软链 / 复制安装 / 运行时包自动选择安全快进或 SHA-256 同盘原子替换；配套本地发版脚本（`npm run release`）与 GitHub Actions 自动发 Release 工作流。 |
| **✦ 3D 四芒星灵 & 9 种可视化** | 桌面萌宠阵容扩充至 **9 种**（新增 3D 紫水晶 `quad-star` 四芒星灵，最多 6 宠同台 + 36 种剧本）；宠物快聊升级为 **零 Token 常驻预热 + 真流式实时输出**；光学上下文可视化扩充至 **9 种**（新增 3D 刻面 `star` 四芒星晶）；新增输入框极光波浪（Aurora）10 套呼吸流光与自定义色标编辑器。 |
| **🔥 烧额体检与双轨上下文红线** | 总览页新增 **烧额体检诊断大盘（Burn Audit）**：自动执行 4×/ACP 风险核验、5 档水位消耗分桶、Swarm/子代理空载基线扫描、真假报错归因与 Top 5 高耗会话分析；上下文弹框升级 **200K 绝对红线 + 80% 比例红线**、0-Token 长循环缓存重读预警、**Context X-Ray 污染透视**与 **分模型 Cache TTL 秒级原地倒计时**；用量弹框升级左右双栏本会话拆解与 **Subagent 归因**。 |
| **🗂️ Phase 12 空间与输入效率套件** | 推出 Shadow DOM 物理隔离的空间与输入效率套件：**`⌘⇧K` 对话快捷切换与多级分区标签树（五态脉冲灯）**、**文件快览浮窗（源码高亮 / Markdown / JSON / Git Diff / 行号直达外部 IDE）**、**草稿保险箱（跨会话保护+密钥自动脱敏）**、**提示词发送队列**、**划词引用托盘** 与 **`;;` 常用片段联想库**。 |
| **🛡️ 安全闸门、WAL 撤回与 CLI HUD** | 接入第四大官方 Hook **`PreToolUse` 确定性安全闸门**（敏感路径拦截、高危命令审查、整文件重写防呆、只读命令白名单与压缩锚点规则）；新增被动行级 **WAL 快照撤回**、多通道 Webhook 异步提醒（飞书/企微/钉钉/Slack/Discord）以及 **`<20ms` Antigravity CLI 原生光学 StatusLine HUD** 一键接线。 |
| **🎛️ ADG 净室设置中心与跨平台加固** | 全面重构为 **8 大侧栏模块 + `/` 实时全局搜索 + 4 档一键场景预设（Observe / Eco / Focus / Prism）**；新增全量/脱敏配置备份与本机历史存档恢复、多插件冲突与 Skills 基线扫描、6 类磁盘安全清理面板；同步上游 `INK-Q/agy-fast` 至 **`v0.3.3`**；全面加固 **macOS / Windows / Linux / WSL2 / Remote SSH** 探测与 Windows 后台子进程控制台静默（全链路 `windowsHide: true`）。 |
| **🌿 Antigravity v2.39 Fork / Worktree 全链路原生适配** | 底层只读解析 Fork 血缘与双轨去重防双倍计费；Git Worktree 自动归并主仓、路径对比与孤儿 Worktree 安全清理；侧栏分区树支持 **分支谱系树缩进折叠、`/btw` 子行、新建 Fork 自动继承分区标签、新增分区首位、全展/全折、官方永久删除、`Ctrl/Shift` 多选调分区、FIFO 防跳动排序与一键清除已读**；工作台新增 **同源 Fork 多分支双口径（净增 vs 含继承）对比视图** 与官方 **`aux_pane` 侧边栏复用入口**；Fork 增量命名与 Worktree 压缩路径安全重映射。 |
| **💎 OKLCH 光学视觉与性能微动效体系** | 升级 **OKLCH 5 阶光学表面梯队**、亮暗自适应 **银钛单色 (`mono`)**、3 档同心圆角阶梯、4 档光学氛围强度与全宿主变量桥接；新增独立热切的 **Smoked Obsidian 纯 CSS 组件精修层**（3 档气泡含棱镜镂空细边、去双框、键帽背光、静态蓝噪纹、零全局模糊）；内置 **预编译物理弹簧 `linear(...)` + `startViewTransition` 径向切肤、`CSS.highlights` 五级水墨流式淡入、合规轻壁纸氛围层（`Alt+Shift+V` 鉴赏）+ Ghost Transparency 幽灵透视调参、桌宠 `source-atop` 环境反光**、构建期 `:is()` 扁平化与零顶层 `:has()` 门禁、`DomBus` / 15s Canvas VRAM 回收、`routedModel` 灰路由微标（`⚡`）、临界自动 `/compact` 守卫及跨重启草稿保护/分支微胶囊。 |

---

<a id="demo-video"></a>

### 🎬 产品简介视频（54 秒 · 7 幕全场景预览）

https://github.com/user-attachments/assets/222dd29a-1db7-4c14-a524-e68b9ab105e9

<p align="center">
  <sub>由 Google Flow（Omni 1.2 Flash）基于全脱敏演示界面生成并合成 · 含 7 幕中英双语字幕与轻电子氛围音 · 完整分镜与 Prompt 见 <a href="./docs/VIDEO_STORYBOARD_FLOW.md">docs/VIDEO_STORYBOARD_FLOW.md</a></sub>
</p>

---

<a id="compliance"></a>

## 🛡️ 严格合规与安全边界

> [!IMPORTANT]
> **所有功能与改动均严格限定在 Google Antigravity 官方允许的规则与边界范围内。**
> 本项目坚持「完全自主原创编写 + 自动化合规红线静态门禁 + 949 项自动化回归测试 + 官方严格清单校验」四重保障，绝不触碰任何可能导致账号风险或破坏客户端完整性的高危操作。

| 合规维度 | 本项目坚守的红线与实现方式 | 自动化校验 |
| :--- | :--- | :--- |
| **零客户端本体修改** | 严禁解包、修改或重打包 `app.asar`，严禁二进制补丁（`.gopclntab` / `embed.FS`）或 macOS `codesign --force` 重签。全部核心能力 100% 通过官方 `plugin.json`、`mcp_config.json`、`hooks.json`、`rules/AGENTS.md` 与 MCP Apps 标准接入。 | `npm run test:compliance` |
| **零凭据触碰与零私有外联** | 严禁读取或覆盖系统 Keychain、`state.vscdb` OAuth Token 等敏感凭据；严禁直连 `cloudcode-pa.googleapis.com`、`v1internal:` 等非公开云端私有接口。配额监控仅连接本机只读 `LanguageServerService` 接口。 | `npm run test:compliance` |
| **零出站推理载荷篡改** | 绝不拦截、注入或篡改 `SendUserCascadeMessage` 等出站模型请求及 `checkpointConfig` 参数。自动命名与宠物问答均通过官方 `agy` CLI 沙盒执行。 | `npm run test:compliance` |
| **本地数据严格只读与脱敏** | 历史用量、速度统计、热力图与烧额体检均通过 Node.js 原生 `node:sqlite` 只读解析；`PreInvocation`、`PreToolUse`、草稿保险箱、配置脱敏导出与磁盘清理均内置路径牢笼、白名单、符号链接防护与密钥自动脱敏。 | 949 项测试 + 静态扫描 |
| **双层解耦，Layer 2 默认关闭** | 桌面增强层（Layer 2 Sidecar）默认关闭，全部组件运行于 Shadow DOM 物理隔离层，不生成额外 `.app` 启动器；自动温和重启内置防死循环熔断器，关闭或运行 `npm run cdp:remove` 后零残留且零影响 Layer 1。 | `npm run validate` |
| **MIT 宽松协议与用户显式触发更新** | 本项目核心代码全部从零独立原创实现，采用 **MIT License**，静态门禁自动拦截 GPL-3.0 协议源码混入；默认仅每 6 小时轻量只读检测远端版本号并可在设置中一键关闭零联网，绝不静默下载或覆盖文件，所有自更新与上游同步均须用户显式点击触发且强制核验 SHA-256。 | `tests/compliance-gate.test.mjs` |

---

<a id="screenshots"></a>

## 📸 全场景界面预览（20 张 2× Retina 高清实拍 · 全脱敏演示数据）

> 以下全部 **20 张** 2× Retina 高清预览图均基于 **`v0.4.0` 真实代码渲染** 与完全脱敏的开源演示数据生成；总览大盘与四大遥测弹框支持 **GitHub 深/浅色模式自动切换预览**。

### 1. 全局用量统计大盘 · 深/浅双主题自适应（5h/7d 配额 + 5 格 KPI + 30 天趋势 + 速度榜 + 53 周热力图）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dashboard-overview-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/dashboard-overview-light.png" />
  <img src="./docs/screenshots/dashboard-overview-dark.png" alt="Agy Prism Suite 全局用量统计工作台（星蚀曜石暗色 / 冰川琉璃浅色）" width="100%" />
</picture>

<p align="center">
  <sub>随 GitHub 深/浅色自动切换 · 单独对比：<a href="./docs/screenshots/dashboard-overview-dark.png">星蚀曜石（暗色）</a> · <a href="./docs/screenshots/dashboard-overview-light.png">冰川琉璃（浅色）</a></sub>
</p>

### 2. 烧额体检诊断大盘（Burn Audit · 4× 核验 + 5 档水位分桶 + Swarm/子代理归因 + Top 5 会话与省额建议）

<img src="./docs/screenshots/burn-audit-report.png" alt="烧额体检诊断大盘 Burn Audit" width="100%" />

<p align="center">
  <sub>纯本地只读 SQLite 跨会话诊断：识别 200K+ 高水位缓存重读占比、区分网络真报错与工具编辑报错、扫描非预期 Custom Agent 4× 放大风险并给出可落地降本建议</sub>
</p>

### 3. 四大独立遥测弹框全景 · 深/浅双主题自适应（上下文 + 速度 + 用量双栏解剖台 + 任务进度）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/telemetry-popovers-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/telemetry-popovers-light.png" />
  <img src="./docs/screenshots/telemetry-popovers-dark.png" alt="四大独立遥测弹框全景：上下文、速度统计、用量与双栏拆解、任务进度" width="100%" />
</picture>

<p align="center">
  <sub>100% 实底不透明 · Shadow DOM 物理隔离 · 集成四芒星实时水位、200K 红线警告、Context X-Ray、分模型 Cache TTL 秒级倒计时、双栏本会话拆解与 Subagent 归因 · 单独对比：<a href="./docs/screenshots/telemetry-popovers-dark.png">暗色四联视图</a> · <a href="./docs/screenshots/telemetry-popovers-light.png">浅色四联视图</a></sub>
</p>

### 4. 模型实验台 · 原生菜单思考滑块 · 9 宠与极光流光 · 9 种可视化与 21 套主题全景

| 118 格 Model Lab 元素表默认模型实验台（含默认模型卡与烧瓶） | 原生模型下拉内嵌 Codex 星云思考滑块 + 融合悬停与长按聚能 |
| :---: | :---: |
| <img src="./docs/screenshots/model-lab-selector.png" alt="118 格 Model Lab 元素周期表与新建对话默认模型实验台" width="100%" /> | <img src="./docs/screenshots/effort-selector-showcase.png" alt="原生模型菜单内嵌四档 Codex 星云思考等级滑块与长按聚能" width="100%" /> |
| **9 种桌面互动萌宠（含 3D 四芒星灵）· 6 宠同台 · 真流式快聊 · 极光流光** | **9 种实时光学上下文可视化（含四芒星晶）& 21 套深浅/扁平主题** |
| <img src="./docs/screenshots/mascot-fx-showcase.png" alt="9 种桌面互动萌宠、6 宠同台烟花、真流式快聊与输入框极光波浪" width="100%" /> | <img src="./docs/screenshots/visualizers-and-themes.png" alt="9 种实时光学上下文可视化样式与 21 套深浅/扁平主题矩阵" width="100%" /> |

### 5. Phase 12 空间与输入效率套件 & Antigravity CLI `<20ms` 光学 StatusLine HUD

| 空间与工作区套件：⌘⇧K 对话切换 · 分区树 · 文件快览 Diff · 双区右键 | 输入效率四件套：草稿保险箱 · 划词引用托盘 · `;;` 片段联想 · 发送队列 |
| :---: | :---: |
| <img src="./docs/screenshots/workspace-ux-suite.png" alt="Phase 12 空间与工作区增强套件全景" width="100%" /> | <img src="./docs/screenshots/input-efficiency-suite.png" alt="Phase 12 输入效率四件套全景" width="100%" /> |

<img src="./docs/screenshots/cli-statusline-hud.png" alt="Antigravity CLI 原生 24-bit 真彩色光学 StatusLine HUD 终端实拍" width="100%" />

<p align="center">
  <sub>Antigravity CLI（<code>agy</code>）原生 <code>&lt;20ms</code> 光学 StatusLine HUD：展示标准光学青蓝、200K 琥珀警戒、≥80% 珊瑚玫红高危及 Compact / ASCII 兼容模式</sub>
</p>

### 6. 全新 ADG 净室偏好设置中心全景（8 大模块 · 实时 `/` 搜索 · 一键更新 · 备份与合规诊断）

| ① 设置首页：状态总览 · 4 档场景预设 · 模块网格 · v0.4.0 一键检查更新 | ② 外观与语言：极光幻境主题 · 21 套色卡 · 极光呼吸流光 · 外挂语言包 |
| :---: | :---: |
| <img src="./docs/screenshots/settings-center.png" alt="设置首页：四档场景预设、模块网格与一键检查更新" width="100%" /> | <img src="./docs/screenshots/settings-appearance-aurora.png" alt="外观与语言设置：极光幻境主题与 21 套深浅色卡矩阵" width="100%" /> |
| **③ 桌面增强统一抽屉：9 宠编队与快聊 · 空间分区导航 · 输入增强** | **④ 净室自动命名引擎：独立模型与 4 档思考 · 6 套预置规则 · 统计账本** |
| <img src="./docs/screenshots/settings-desktop-drawers.png" alt="桌面增强统一抽屉：9 宠编队与空间输入增强" width="100%" /> | <img src="./docs/screenshots/settings-autotitle.png" alt="净室自动命名引擎配置页与风格示例预览" width="100%" /> |
| **⑤ `agy-fast v0.3.3` 5 合 1 提速套件：6/6 工具开关与可视化基准大盘** | **⑥ 配置备份与恢复：全量/脱敏一键导出 · 粘贴导入 · 本机历史存档列表** |
| <img src="./docs/screenshots/settings-fast-benchmark.png" alt="agy-fast 编码提速套件开关与可视化基准对比大盘" width="100%" /> | <img src="./docs/screenshots/settings-backup-storage.png" alt="全量/脱敏配置备份导出与本机历史存档一键恢复" width="100%" /> |
| **⑦ 核心工作流与安全护栏：`PreToolUse` 闸门 · 双轨红线 · WAL · CLI HUD** | **⑧ 合规红线与运行诊断：5 项红线 · 插件冲突 · 跨平台 · 磁盘清理 · 日志** |
| <img src="./docs/screenshots/settings-core-guardrails.png" alt="核心工作流、安全护栏、只读白名单、Webhook 与 CLI HUD 配置" width="100%" /> | <img src="./docs/screenshots/compliance-diagnostics.png" alt="5 项 Google 合规红线自检、插件冲突诊断、跨平台探测与磁盘安全清理" width="100%" /> |

---

<a id="features"></a>

## ✨ 核心功能详解

### 一、Layer 1：严格官方核心层（默认启用，零风险）

#### 1. 实时配额监控、多维用量统计与烧额体检大盘（MCP App）
通过官方全局入口 `open_prism_dashboard` 打开单文件自包含光学工作台（满足默认 CSP，零外部运行时依赖）：

- **5h / 7d 双窗口共享配额池（先 5h 后 7d）**：连接本机只读 `GetUserStatus` / `RetrieveUserQuotaSummary` 接口，支持 7 态配额状态机（宽裕 / 偏低 / 耗尽 / 无权限 / 过期 / 异常 / 未知）、精确重置倒计时、每小时消耗速率与预计耗尽时间预测。
- **5 格一体高密度 KPI 条 + 多维交互趋势图**：按 **今日 / 近 7 天 / 近 30 天 / 全部** 汇总总 Token、总请求数、参考费用、Prompt 缓存命中率（含缓存节省估算）与平均流式输出速度（TPS）；支持堆叠柱状/折线切换与按模型、供应商、桌面端/CLI 自由拆分。
- **烧额体检诊断大盘（Burn Audit）**：一键展开深度本地审计，覆盖 4×/ACP 风险核验、5 档单步上下文水位分桶、主对话/子代理/Swarm/后台 CLI 来源拆分、思考等级分布、网络真报错 vs 工具编辑报错分离、Top 5 高耗会话榜单与可执行降本建议。
- **模型速度诊断表 & 53 周无空白热力图**：按 TPS、峰值 TPS、TTFT 与请求数排序对比各模型真实性能；热力图智能裁剪前置空白周，支持按 Tokens / 请求 / 费用三维度切换并附带高密度请求明细检索表。

#### 2. 118 格 Model Lab 元素表选择器（全局默认模型实验台）
- 实时同步 Antigravity 宿主全部可用模型列表，将不同模型家族映射到 118 格标准化学元素周期表（完整包含主族、过渡金属及镧系/锕系元素）。
- 顶部集成全宽棱镜「新建对话默认模型与思考强度」状态卡，底部无缝衔接 **Codex Ultra 风格星云流光思考等级滑块** 与实时物理硼硅烧瓶，一键保存为全局新建空白对话默认模型与思考档位。

#### 3. 四合一官方 Hooks 自动化工作流与安全护栏（`hooks.json`）
- **`SessionStart`（工作区启动快照）**：新建或进入对话时自动采集当前工作区 Git 分支、变更摘要、近期提交与两层目录结构，显著减少 Agent 冷启动探索轮次。
- **`PreInvocation`（压缩后安全记忆恢复 + 0-Token 长循环预警）**：检测到 `/compact` 压缩后自动恢复活跃文件摘要与用户自定义「压缩红线锚点」，内置路径白名单、符号链接阻断与凭据自动脱敏；同时在无损零额外 Token 下监测长循环缓存重读与重试风暴并及时提示。
- **`PreToolUse`（确定性安全闸门 + 被动行级 WAL 快照）**：
  - 针对敏感文件路径读取/修改、高危终端命令、超大单文件读取与整文件重写（可配行上限）提供确定性安全拦截与提示；
  - 支持「只读命令安全白名单」（预设 Git/FS/测试只读组合 + 自定义前缀）；
  - 修改文件前自动写入受路径牢笼保护的轻量 WAL 行级快照，支持查看 Diff 与安全撤回。
- **`Stop`（完全自主实现的后台会话自动命名引擎 + 多通道异步提醒）**：
  - 对话停止后在后台异步无阻塞运行（Windows 全链路 `windowsHide: true` 零黑窗），支持独立命名模型、4 档思考强度（`low` / `medium` / `high` / `xhigh`）、**6 套预置命名风格规则**与**完全自定义提示词**，内置手动改名自动锁定、并发文件锁、同项目兄弟会话去重与独立账本；
  - 支持任务完成、报错、等待审批、卡顿或低配额时发送系统通知、提示音及单向脱敏 **Webhook 提醒（飞书 / 企业微信 / 钉钉 / Slack / Discord / 通用）**。

#### 4. 5 合 1 编码提速套件（托管上游 `INK-Q/agy-fast v0.3.5`）
- 以 MIT 协议隔离托管 [`INK-Q/agy-fast`](https://github.com/INK-Q/agy-fast) 于 `vendor/agy-fast/`，注册急加载 MCP 服务 `agy-prism-suite_fast`：`batch_search`、`apply_edits`、`quick_outline`、`read_slices`、`run_checks`。
- 偏好设置提供**总开关 + 6 项独立开关（5 工具 + 启动快照）+ 急/懒加载切换 + 编辑格式兼容策略**；内置多维**可视化提速基准大盘**（缓存命中环、耗时拆解、工具分布、健康诊断、开启前后效果对比表）与手动原子上游同步链路（`npm run sync:agy-fast:check` / `npm run sync:agy-fast`）。

#### 5. Antigravity CLI `<20ms` 原生光学 StatusLine HUD
- 零外部依赖纯 Node 标准库实现（`dist/cli-statusline.mjs`），直接消费 CLI stdin JSON 与本地 `quota-latest.json`，单次渲染 `<20ms`。
- 支持 `prism`（24-bit TrueColor 三段色阶）、`compact`（紧凑窄终端）与 `ascii`（经典终端/SSH 兼容）三种样式，可在「偏好设置 → 核心工作流」一键安全接线或解绑。

#### 6. ADG 净室偏好设置中心、一键自更新、配置备份、存储清理与冲突诊断
- **8 大设置模块 + `/` 实时搜索 + 4 档场景一键预设**：支持 *纯净观测 Observe*、*极致省流 Eco*、*专注编码 Focus*、*全效棱镜 Prism* 四档场景秒切，精准收敛配置复杂度。
- **内置一键检查更新与开源仓库入口**：支持 **正式版（GitHub Release，默认）** 与 **开发版（`main` 分支）** 双通道手动触发检查，直接展示本次/跨版本更新要点；自动区分 Git 软链（脏工作树保护 + 快进拉取）、Git 复制与运行时归档包（强制 SHA-256 校验 + 同盘原子替换），零后台静默联网。
- **全量 / 脱敏配置备份与本机历史存档恢复**：支持一键打包全部设置、提示词片段、分区标签归类规则与自定义语言包（脱敏模式自动剔除 Webhook 等私密项），支持本机自动存档列表浏览与一键无损恢复。
- **多插件冲突诊断、跨平台探测与安全磁盘清理**：自动检测同类插件 Hook/MCP/CDP 重叠、统计全局/工作区 Skills 与闲置插件子代理基线占用、精准诊断 macOS / Windows / Linux / WSL2（Mirrored & NAT）/ Remote SSH 运行环境，并提供白名单保护的 6 类可回收磁盘缓存安全扫描与清理。
- **可扩展全局多语言引擎**：内置 **简体中文（`zh-CN`）**、**繁體中文（`zh-TW`）**、**English（`en`）** 完整词典，支持一键导出 JSON 模板实现零编译外挂新语言包（预留 `ja` / `ko` / `de` / `fr` / `es` 扩展槽）。

---

### 二、Layer 2：可选解耦桌面增强层（默认关闭，Shadow DOM 物理隔离）

在工作台「偏好设置 → 桌面增强与宠物」中按需开启，由独立 Sidecar（`sidecars/prism-ui/`）驱动，**绝不修改客户端本体、绝不生成额外 `.app` 启动器**，所有悬浮弹框采用 **100% 实底不透明配色** 确保文字锐利清晰：

#### 1. 四大独立遥测弹框（上下文 / 速度 / 用量 / 任务）
在聊天输入框模型选择按钮右侧嵌入纤巧扁平遥测胶囊，点击对应指标展开专属弹框（顶栏单行一键切换）：
- **上下文光学弹框**：
  - 提供 **9 种持续微动效光学可视化样式**（品牌三棱镜默认态、光学试管、流体水球、晶格矩阵、精密仪表、光谱阶梯、同心双环、折光沙漏、**3D 四芒星晶**），共享统一三段水位调色盘（`<60%` 光学青蓝 · `60–79%` 琥珀警戒 · `≥80%` 珊瑚玫红）；
  - 集成 **双轨红线（200K 绝对红线 + 80% 比例红线）**、**Context X-Ray 污染透视**（已加载 Skills、工具字节分布、最重步骤与高频文件）、**分模型 Prompt Cache TTL 原地秒级倒计时** 与每轮面积趋势图；
  - 触达红线自动亮出**一键原生 `/compact` 安全压缩按钮**与 **Smart Handoff 交接包导出**，压缩完成立即重算水位并在下轮对话无缝校准。
- **速度统计弹框**：实时追踪平均流式吐字速度（TPS）、峰值速度、首字延迟（TTFT）、正文/思考输出比例、平滑渐变折线/柱状趋势图及逐轮速度明细表。
- **用量与配额弹框**：顶部常驻先 5h 后 7d 共享配额进度条与重置倒计时，下方集成 53 周热力图、高/低缓存命中筛选卡、请求日志表，以及全新**左右双栏本会话拆解与 Subagent 归因视图**（含主会话模型一致性检测）。
- **任务进度弹框**：实时解析会话步骤清单、子代理运行态与工具调用时间线，直观掌握多步任务完成率与耗时。

#### 2. 原生模型下拉内嵌「Codex 星云思考等级滑块」& 长按 Model Lab 切模
- **原生菜单内嵌思考等级条**：多重特征精准识别 Antigravity 原生模型选择主弹框，在其底部 `View Usage` 分割线上方无缝嵌入 **40px 纤巧 Codex 思考等级拖动条**，内置 16 颗星河漂流粒子 + 极光流纹 + 阶梯流速光晕（`Low` / `Medium` / `High` / `Extra High`）与指针捕获零闪烁保活机制。
- **融合悬停提示 & 长按聚能召唤元素表**：悬停模型按钮时无缝融合原生 `选择模型 ⌘/` 气泡提示；长按模型按钮（内置 ≥300ms 单击防误判宽限 + 整框流光蓄能，移除冗余胶囊且防误弹原生菜单），蓄满即弹出 100% 实底不透明的 **118 格 Model Lab 元素选择器**。

#### 3. 9 种桌面互动萌宠伴侣、真流式快聊 & 输入框极光波浪流光
- **9 只原创萌宠自由组队（最多 6 只同屏）**：*棱镜光灵*、*量子星狐*、*星云猫头鹰*、*琉璃水滴灵*、*星云小猫*、*赛博柴犬*、*极光幼龙*、*星糖月兔*、以及全新 **3D 紫水晶四芒星灵（`quad-star`）**，深浅主题全适配且物理点击穿透防遮挡。
- **对话进度联动 & 36 种原创剧本**：随步骤推进、工具分类（`</>` 代码/检索/命令/子代理）、过半/冲刺/100% 里程碑（多色棱镜礼花盛典）、光速冲浪（≥75 tok/s）、翡翠缓存暴击（≥85%）与报错安抚实时演出；内置 36 种互动剧本与 13+ 舞台道具。
- **零 Token 常驻预热 · 宠物真流式快聊**：打开小聊窗时零 Token 预热常驻流式 Worker，通过官方 `agy` CLI 沙盒调用可配置的轻量模型实时逐字流式输出会话进度总结、今日配额快报或自由互动问答。
- **输入框极光波浪（Aurora）呼吸流光**：在任务执行期间为聊天输入框（或对话底沿）呈现平滑绕框极光波浪，支持 **10 套预设/跟随/自定义多色标配色**、呼吸周期起伏、随 TPS 动态调节流速，以及工具思考间隙防闪烁与暂停态自动收起。

#### 4. Phase 12 空间与工作区增强 + 输入效率四件套 + 21 套主题与双区右键
- **空间与导航增强**：`⌘⇧K` 跨项目对话快捷切换器、侧栏五态脉冲状态灯（运行中 / 待确认 / 卡顿 / 完成 / 休眠）、多级项目分区文件夹与自动归类规则；**文件快览浮窗（Quick Look）** 支持多标签、源码语法高亮、符号大纲、Markdown/JSON 渲染、实时 Git Diff 与行号一键直达外部 IDE（支持 Shift+点行号直接引用）。
- **输入效率四件套**：
  - **草稿保险箱**：切换对话自动保存未发送输入并自动脱敏常见密钥，随时一键恢复；
  - **划词引用托盘**：选中代码或日志自动收集带行号与 Token 估算的引用胶囊，一键插入输入框；
  - **`;;` 常用片段库**：输入 `;;` 触发实时模糊联想，支持全局/项目级作用域与 `{{file}}` 等动态占位符；
  - **提示词发送队列**：长任务跑动期间随时排队编排多条后续指令，支持调序、编辑与安全确认/空闲连发。
- **24 套深浅、扁平与元素主题 & 跨平台双区右键**：11 浅 + 12 暗 + 跟随系统（含多套零光晕极简扁平主题与致敬 `OrangeOrcaDraws/gemini-chan-theme` 的三套元素配色，并支持一键导出官方原生 `/theme` 插件）、5 档强调色、3 档动效、鼠标光尘拖尾、DOM Turbo 防滚动跳动优化、跨平台安全文件/对话双区右键菜单（全程 `execFile` 参数数组）与顶部居中防遮挡同组升级 Toast。

<details>
<summary>🎨 展开查看全部 24 套视觉主题、9 种上下文可视化与 9 种桌面萌宠明细</summary>

#### 24 套深浅视觉主题（11 浅色 + 12 暗色 + 1 自适应）
| 主题 ID | 中文名 | English Name | 色系风格 |
| :--- | :--- | :--- | :--- |
| `crystal` | 冰川琉璃 | Glacier Quartz | 浅色 · 通透冷白冰蓝 |
| `paper` | 暖纸书卷 | Flexoki Paper | 浅色 · 米白羊皮纸护眼 |
| `latte` | 拿铁柔雾 | Catppuccin Latte | 浅色 · 柔和奶油粉彩蓝紫 |
| `dawn` | 玫瑰晨曦 | Rosé Pine Dawn | 浅色 · 低饱和柔粉暮紫 |
| `sage` | 青岚竹韵 | Everforest Sage | 浅色 · 清雅淡青森系护眼 |
| `github-light` | 简白原典 | GitHub Light | 浅色 · 扁平 · GitHub Primer 净白经典蓝 |
| `snow` | 北欧雪原 | Nord Snow | 浅色 · 扁平 · Nord 冰灰低眩光 |
| `solarized-light` | 日光暖沙 | Solarized Light | 浅色 · 扁平 · Solarized 科学护眼暖沙 |
| `stone-light` | 暖石素雅 | Warm Stone | 浅色 · 扁平 · 温润暖石白与克制暖陶 |
| `mono-light` | 素白极简 | Minimal White | 浅色 · 扁平 · 纯净黑白灰单色极简 |
| `gemini-helium` | 双子氦雾 | Gemini Helium | 浅色 · `02 He` 清透晨雾灰与极光蓝 |
| `obsidian` | 星蚀曜石 | Eclipse Obsidian | 暗色 · 冷石墨旗舰暗色（默认） |
| `pine` | 松烟墨韵 | Smoky Pine | 暗色 · 低蓝光暖炭护眼 |
| `aurora` | 极光幻境 | Aurora Borealis | 暗色 · 深蓝夜幕流动光带 |
| `nord` | 北欧极夜 | Nord Polar Night | 暗色 · 经典冰霜雾蓝低疲劳 |
| `mocha` | 摩卡夜幕 | Catppuccin Mocha | 暗色 · 人气温润紫灰炭底 |
| `rose-pine` | 玫瑰月夜 | Rosé Pine | 暗色 · 深暮紫炭与低饱和玫瑰金 |
| `tokyo` | 东京夜色 | Tokyo Night | 暗色 · 经典深蓝靛沉稳配色 |
| `one-dark` | 原子暗夜 | One Dark | 暗色 · 扁平 · One Dark 中灰耐看经典 |
| `github-dark` | 简黑原典 | GitHub Dark | 暗色 · 扁平 · GitHub Primer 深墨蓝 |
| `mono-dark` | 纯墨极简 | Minimal Ink | 暗色 · 扁平 · 纯净黑白灰单色极简 |
| `gemini-carbon` | 双子碳墨 | Gemini Carbon | 暗色 · `06 C` 低眩光深炭灰与暖金钴蓝 |
| `gemini-neon` | 双子霓虹 | Gemini Neon | 暗色 · `10 Ne` 深靛炭灰与珊瑚霓虹紫 |
| `host` | 跟随系统 | Follow System | 自适应当前主界面明暗 |

#### 9 种实时光学上下文可视化
- `prism` **品牌三棱镜** · `vial` **光学试管** · `orb` **流体水球** · `grid` **晶格矩阵** · `gauge` **精密仪表** · `bars` **光谱阶梯** · `rings` **同心双环** · `hourglass` **折光沙漏** · `star` **四芒星晶（NEW · 3D 刻面光学折射）**

#### 9 种桌面互动萌宠（支持 1~6 只自由组合阵容）
- `prism-sprite` **棱镜光灵**：折射微光谱的悬浮小晶体
- `quantum-fox` **量子星狐**：尾带流光星尘的灵动小狐
- `astro-owl` **星云猫头鹰**：陪你熬夜写代码的守夜伙伴
- `crystal-slime` **琉璃水滴灵**：Q 弹晃动的高光果冻精灵
- `nebula-cat` **星云小猫**：戴星环铃铛的优雅软萌猫
- `cyber-shiba` **赛博柴犬**：戴霓虹领结摇尾加油的阿柴
- `aurora-dragon` **极光幼龙**：展翼折射北极光的小飞龙
- `star-bunny` **星糖月兔**：长耳轻晃治愈陪伴的月兔
- `quad-star` **四芒星灵（NEW）**：3D 紫水晶星芒精灵，璀璨灵动、思维敏锐

</details>

---

<a id="architecture"></a>

## 🏗️ 架构与目录结构

```mermaid
flowchart LR
  subgraph Host["Google Antigravity 官方宿主 & CLI"]
    UI["全局入口 / 聊天窗口 / 原生模型菜单"]
    CLI["Antigravity CLI (agy) StatusLine"]
    LS["本机只读 LanguageServer RPC"]
    CS["官方 ConversationService"]
    DB[("本地只读 SQLite / Transcript")]
  end

  subgraph L1["Layer 1 · 严格官方核心层（默认启用）"]
    MCP["dist/mcp-server.mjs<br/>MCP App 工作台 + Burn Audit / 诊断 / 备份 / 自更新"]
    FAST["dist/agy-fast-bridge.mjs<br/>托管 agy-fast v0.3.5 5合1 急加载工具"]
    HOOKS["四合一官方 Hooks<br/>SessionStart / PreInvocation / PreToolUse / Stop"]
    HUD["dist/cli-statusline.mjs<br/><20ms 光学 CLI StatusLine HUD"]
    DATA[("${PLUGIN_DATA}<br/>settings / backups / wal / locales / audit")]
  end

  subgraph L2["Layer 2 · 可选解耦增强层（默认关闭）"]
    SC["sidecars/prism-ui<br/>dist/cdp-sidecar.mjs"]
    INJ["Shadow DOM 隔离客户端<br/>四大弹框 / 思考条 / Model Lab / 9 萌宠 / 极光 / Phase 12 套件 / 21 主题"]
  end

  UI <--> MCP
  UI <--> FAST
  UI --> HOOKS
  CLI --> HUD
  MCP --> LS
  MCP --> CS
  MCP --> DB
  MCP <--> DATA
  HOOKS --> CS
  HOOKS <--> DATA
  HUD --> DATA
  SC -.按需开启.-> INJ
  SC <--> DATA
  SC --> LS
  SC --> DB
```

<details>
<summary>📂 展开完整项目目录结构</summary>

```text
agy-prism-suite/
├── plugin.json                    # Antigravity 官方插件清单（严格白名单字段，v0.8.0）
├── mcp_config.json                # MCP Servers 注册配置（prism + fast 急加载）
├── hooks.json                     # 四合一官方 Hooks 配置（SessionStart / PreInvocation / PreToolUse / Stop）
├── CHANGELOG.md                   # 版本更新日志单一事实源（供一键检查更新与 GitHub Releases 消费）
├── assets/logo.svg                # 自适应深浅主题三棱镜品牌图标
├── .github/workflows/release.yml  # 推 Tag 自动测试、打包运行时归档并发布 GitHub Release
├── docs/
│   ├── screenshots/               # 20 张全脱敏 2× Retina 高清全景展示图
│   ├── INSTALL_AGENT.md           # Agent 自动安装、升级与无痕卸载执行指南
│   ├── RELEASE_GUIDE.md           # 仓库开发、Changelog 维护与打包发版规范
│   └── VIDEO_STORYBOARD_FLOW.md   # Google Flow (Veo) 简介视频分镜脚本与 Prompt
├── rules/AGENTS.md                # 插件规则与上游 agy-fast 同步标记块
├── sidecars/prism-ui/sidecar.json # Layer 2 可选桌面体验增强 Sidecar 声明
├── vendor/agy-fast/               # MIT 协议隔离托管的 INK-Q/agy-fast v0.4.0 上游产物与元数据
├── scripts/
│   ├── build.mjs                  # esbuild 零运行时依赖构建（Node ESM + 单文件 HTML + IIFE + build-meta）
│   ├── install.mjs                # 跨平台统一安装脚本（软链/junction/原子复制 + 热刷新）
│   ├── doctor.mjs                 # 运行环境、node:sqlite、agy CLI 与本机 RPC 连通性诊断
│   ├── changelog.mjs              # CHANGELOG 校验、提交草稿生成与发版归档工具
│   ├── release.mjs                # 版本同步、测试门禁与纯运行时归档（tar.gz / zip / SHA256）打包脚本
│   └── remove-cdp.mjs             # 一键关闭并无痕清理页面中所有 Layer 2 注入节点
├── src/
│   ├── app-ui/                    # MCP App 前端工作台（总览、烧额体检、Model Lab、9 种可视化、基准大盘、ADG 设置中心）
│   ├── core/                      # 核心服务（配额、SQLite/Protobuf、Burn Audit、X-Ray、Subagent 归因、自动命名、宠物流式问答、WAL 撤回、配置备份、存储清理、冲突诊断、自更新、跨平台环境探测）
│   ├── hooks/                     # 四合一官方 Hooks 入口实现（含 PreToolUse 确定性安全闸门）
│   ├── i18n/                      # 可扩展多语言注册表与内置简/繁/英词典拆分构建
│   ├── mcp/                       # MCP 协议服务端、agy-fast 开关代理桥接与工具定义
│   ├── cdp-layer/                 # Layer 2 解耦 Sidecar、Shadow DOM 客户端、五大弹框（含多仓库与分支切换）、Codex 思考条、极光与特效、9 萌宠、Phase 12 空间/输入套件、双区右键、温和重启器
│   ├── cli/                       # 上游 agy-fast 原子同步 CLI & <20ms 原生光学 StatusLine HUD
│   └── shared/                    # 公共类型、设置校验、24 套主题目录、极光预设、场景预设、118 元素目录、安全与跨平台工具
└── tests/                         # 949 项 Node 原生测试套件（合规红线门禁、Phase 6–12、自更新、发版、多语言与全链路回归）
```

</details>

---

<a id="quick-start"></a>

## 🚀 安装与使用指南

### 环境要求
- **Google Antigravity** 桌面端 **`v2.34.0+`**（支持 MCP Apps 交互视图与左侧栏全局入口；以及可选 `agy` CLI，用于插件校验、自动启用、后台自动命名、宠物快聊与 CLI StatusLine HUD）
- **Node.js `>= 22.13.0`**（原生内置 `node:sqlite` 与 `node:test`，无需编译 C++ 扩展；可通过 `node -v` 核对）

---

### 方式一：发给 Agent 自动安装（推荐）

把下面这段话直接发给 **Antigravity** 或其他可执行本地命令的 Agent：

```text
请帮我安装 Agy Prism Suite：https://github.com/superzzz123/agy-prism-suite 。先阅读 README.md 和 docs/INSTALL_AGENT.md，使用项目提供的统一安装脚本，优先使用已有 Node.js（>= 22.13.0）或 Antigravity 已有运行环境。保留其他插件、账户设置和聊天记录，不修改客户端本体，也不要强制退出当前客户端。安装后核对版本、运行诊断与合规校验并告诉我结果；需要重载或重启时最后提醒我。
```

详细步骤见 [Agent 安装指南](./docs/INSTALL_AGENT.md)（同时涵盖自动升级与无痕卸载指引）。

<details>
<summary>🔄 更多一句话 Agent 提示词（自动升级 / 无痕卸载）</summary>

**自动升级：**
```text
请帮我升级已安装的 Agy Prism Suite，按 docs/INSTALL_AGENT.md 中的升级步骤核查状态、拉取构建并完成合规校验，不要强制退出当前客户端；完成后告诉我新版本并提醒是否需要重载。
```

**无痕卸载：**
```text
请帮我卸载 Agy Prism Suite，按 docs/INSTALL_AGENT.md 中的无痕卸载步骤先清理 Layer 2 注入节点再移除插件链接，默认保留我的配置数据和其余插件，不要强制退出当前客户端。
```

</details>

---

### 方式二：手动安装（命令行分步操作）

#### 1. 克隆仓库并构建产物

```bash
# 克隆仓库并安装开发依赖（仅用于 TypeScript 检查与 esbuild 打包，运行时零外部依赖）
git clone https://github.com/superzzz123/agy-prism-suite.git ~/agy-prism-suite
cd ~/agy-prism-suite
npm install
npm run build
```

#### 2. 安装到 Antigravity 插件目录

- **方式 2A（推荐，macOS / Linux / Windows 通用）—— 统一安装脚本**
  自动创建软链（Windows 自动使用免管理员权限的 `junction`；若权限受限则自动降级为原子复制），并自动尝试通过 `agy` 启用插件与向运行中的 Antigravity 触发 MCP 热刷新：
  ```bash
  npm run install:local
  ```
  > 软链模式下后续直接在工作台点击「一键检查更新」或 `git pull && npm run build` 即可更新；如目标位置已有非本脚本管理的普通目录，脚本会安全拒绝覆盖。

- **方式 2B（需要独立副本、不保留软链依赖时）—— 原子复制安装**
  仅拷贝运行时必需文件到临时目录校验完成后再原子切入插件目录（排除 `node_modules/` 与截图，避免中途被 Antigravity 监听器读到半成品）：
  ```bash
  node scripts/install.mjs --copy
  ```

- **方式 2C（免克隆、免 `npm install`）—— GitHub Releases 纯运行时归档包**
  前往 [GitHub Releases](https://github.com/superzzz123/agy-prism-suite/releases) 下载对应版本的 `agy-prism-suite-vX.Y.Z-runtime.tar.gz`（或 `.zip`），核对 `SHA256SUMS.txt` 后解压至 `~/.gemini/config/plugins/agy-prism-suite` 并重启 Antigravity 即可使用。

#### 3. 运行诊断与合规校验（推荐）

```bash
npm run doctor            # 检查 Node、node:sqlite、agy CLI、构建产物、挂载状态、LS 连通性与 Prism Suite 入口注册态
npm run test:compliance   # 运行合规红线静态门禁
npm run validate          # 执行官方 agy plugin validate --strict .
```

#### 4. 在 Antigravity 中启用与使用
1. 打开 Antigravity 的 **Customizations / Plugins** 页面，确认 **`Agy Prism Suite`** 已启用。
2. **首次安装重要提示**：左侧栏 **`Prism Suite`**（含「偏好设置」入口）属于 MCP App 全局入口，需由运行中的 MCP 服务握手注册后才会显示。若首次安装完成后当前窗口左侧栏未立即出现 **`Prism Suite`**，**重启一次 Antigravity 即可显示**（也可在 **Customizations → Installed** 将本插件开关切一次关→开，或在 **MCP Servers** 中对 `agy-prism-suite_prism` 点一次 **Restart**）。
3. 如曾安装同类旧插件（如 `oil-agy-title`、`agy-powertools`、`agy-fast`、`obsidian-prism`），建议按需停用，或在「合规与诊断」页运行多插件冲突扫描查看建议。
4. 在左侧栏打开 **`Prism Suite`** 即可使用 Layer 1 全部功能；如需启用四大独立遥测弹框、原生菜单内嵌思考滑块、Phase 12 空间/输入效率套件、21 套换肤、9 萌宠伴侣或全局汉化，可在设置首页选择 **场景预设** 或前往 **「偏好设置 → 桌面增强与宠物」** 按需开启。

---

### 升级与卸载

- **工作台内置一键升级（推荐）**：打开 **`Prism Suite → 偏好设置 → 版本更新与开源项目`**，选择正式版（Release）或开发版（`main`）通道，点击 **「检查更新」** 预览更新内容后点击 **「一键更新」** 即可完成安全升级与热刷新。
- **命令行手动升级（软链安装模式）**：
  ```bash
  cd ~/agy-prism-suite
  git pull && npm install && npm run build && npm run validate
  ```
- **仅退出 Layer 2 桌面增强（保留 Layer 1）**：
  ```bash
  cd ~/agy-prism-suite
  npm run cdp:remove
  ```
- **完全卸载插件**：
  ```bash
  # 1. 先清理 Layer 2 开关与活跃页面节点
  cd ~/agy-prism-suite && npm run cdp:remove
  # 2. 移除插件软链或目录
  rm -rf ~/.gemini/config/plugins/agy-prism-suite
  # 3.（可选）彻底删除持久化设置与本地缓存
  # rm -rf ~/.gemini/antigravity/plugin_data/agy-prism-suite
  ```

---

<a id="development"></a>

## 🛠️ 开发与调试指南

### 常用命令速查

| 命令 | 说明 |
| :--- | :--- |
| `npm run build` | 使用 esbuild 构建零依赖 MCP Server、桥接器、四合一 Hooks、CLI HUD、Sidecar、Layer 2 IIFE 与单文件 `dist/app.html` |
| `npm run typecheck` | 执行严格模式 TypeScript 类型检查（`tsc --noEmit`） |
| `npm test` | 运行全部 949 项 Node 原生单元测试、集成测试与合规红线门禁 |
| `npm run test:compliance` | 单独运行合规红线静态扫描（覆盖 `src/`、`scripts/`、`vendor/` 与 `plugin.json` 字段白名单） |
| `npm run validate` | 执行官方 `agy plugin validate --strict .` 插件清单严格验证 |
| `npm run install:local` | 将当前源码仓库软链至 `~/.gemini/config/plugins/agy-prism-suite`（改动后只需 `npm run build`） |
| `npm run doctor` | 诊断 Node 版本、`node:sqlite`、`agy` CLI、构建产物、软链及本机只读 RPC 连通性 |
| `npm run cdp:remove` | 一键关闭 Layer 2 开关并无痕清理活跃窗口内的注入节点 |
| `npm run sync:agy-fast:check` | 只读检查上游 `INK-Q/agy-fast` 是否有新版本 |
| `npm run sync:agy-fast` | 拉取、冒烟校验并原子同步上游至 `vendor/agy-fast/` 与 `rules/AGENTS.md` |
| `npm run fast:benchmark -- analyze --local --recent 10` | 离线分析本地近期 10 个会话的编码加速收益 |
| `npm run changelog:check` | 校验根目录 `CHANGELOG.md` 结构及待发布（`[Unreleased]`）更新条目 |
| `npm run changelog:draft` | 按近期 Git 提交自动生成分类更新说明草稿（可加 `--write` 追加至 `[Unreleased]`） |
| `npm run release:pack` | 仅打包当前版本的纯运行时归档（`.tar.gz` / `.zip` / `SHA256SUMS.txt` / `RELEASE_NOTES.md`）至 `release/` |
| `npm run release -- <版本号>` | 一键同步版本号、归档 `CHANGELOG.md`、执行构建/测试并打包发布（加 `--tag` 自动打标签，推标签即触发 GitHub Actions 自动发 Release） |

### 分层调试技巧

1. **标准改码验证闭环**：修改 `src/` 后运行 `npm run typecheck && npm run build && npm test`。由于 `install:local` 采用软链接，构建后重载插件或刷新工作台即生效。
2. **调试 Layer 1 MCP Server 与工作台 UI**：
   - 协议端到端测试：`node --test tests/mcp-e2e.test.mjs`。
   - 运行态配置、存档与审计文件位于 `~/.gemini/antigravity/plugin_data/agy-prism-suite/`（即 `${PLUGIN_DATA}`），包含 `settings.json`、`backups/`、`wal/`、`locales/`、`hook-audit.jsonl` 与 `auto-title-stats.json`。
3. **调试四合一 Hooks 与 CLI StatusLine HUD**：可直接通过 stdin 管道喂入 JSON Payload 本地复现，例如：
   ```bash
   echo '{"cwd":"."}' | node ./dist/hook-session-start.mjs
   echo '{"model":"Gemini 4 Neon","context_window":{"used_tokens":108000,"max_tokens":256000,"used_percentage":42}}' | node ./dist/cli-statusline.mjs
   ```
4. **调试 Layer 2 弹框、思考条、Phase 12 套件与萌宠**：
   - 如需手动带调试端口启动 Antigravity（macOS 示例）：
     ```bash
     open -n -a "Antigravity" --args --remote-debugging-port=0
     ```
   - 连接状态与温和重启熔断日志位于 `${PLUGIN_DATA}/layer2-status.json`、`cdp-relaunch-guard.json` 与 `cdp-relaunch.log`；回归测试运行 `node --test tests/v2-upgrade.test.mjs tests/phase12-*.test.mjs`。
5. **调试自定义外挂语言包**：在「偏好设置 → 外观与语言」导出标准模板并投放至 `${PLUGIN_DATA}/locales/<locale>.json`，零编译即时加载，测试命令见 `node --test tests/localization.test.mjs`。

---

<a id="contributing"></a>

## 🤝 协作开发与贡献指南

非常欢迎社区开发者共同参与 **Agy Prism Suite** 的功能共建、问题反馈与体验打磨！

### 欢迎贡献的方向
- 🌍 **多语言生态**：为 `ja` / `ko` / `de` / `fr` / `es` 等预留语言贡献高质量词典，或持续完善中英文词条覆盖。
- 🎨 **主题、可视化与萌宠**：设计新的光学视觉主题、上下文可视化微动效样式、更多萌宠形象或互动剧本。
- 💻 **跨平台增强**：完善 Windows / Linux / WSL2 / Remote SSH 下的编辑器、终端自动探测与窗口交互体验。
- 🐛 **缺陷修复与测试**：补充 `node:test` 回归用例、优化只读 SQLite 解析性能或完善文档示例。

### 参与协作流程

1. **Fork 本仓库**，基于 `main` 创建清晰命名的特性或修复分支（如 `feat/locale-ja`、`fix/win-context-menu`）。
2. **了解分层约定**：动手前建议先阅读 [DESIGN.md](./DESIGN.md) 与 `tests/compliance-gate.test.mjs`，坚守 Layer 1 / Layer 2 解耦边界。
3. **编写代码与配套测试**：保持零外部运行时依赖；新增配置项须在 `src/shared/settings.ts` 中提供默认值与向后兼容校验；面向用户的变更同步在根目录 [`CHANGELOG.md`](./CHANGELOG.md) 的 `## [Unreleased]` 区块登记 1–3 条更新说明，便于「一键检查更新」展示（发版流程详见 [`docs/RELEASE_GUIDE.md`](./docs/RELEASE_GUIDE.md)）。
4. **提交 PR 前必须通过完整门禁**：
   ```bash
   npm run typecheck && npm run build && npm test && npm run validate && npm run changelog:check
   ```
5. **发起 Pull Request**：清晰描述改动背景、影响层级（Layer 1 / Layer 2）与测试验证结果，界面类改动建议附带脱敏截图。

### 贡献者合规红线（PR 必检）
- ❌ 严禁任何修改客户端 `app.asar`、二进制打补丁或重签的代码；
- ❌ 严禁读取系统 Keychain / `state.vscdb` OAuth 凭据或直连非公开云端接口；
- ❌ 严禁拦截或篡改出站模型请求载荷；
- ❌ 严禁混入 GPL / AGPL 等与 MIT 协议不兼容的第三方源码。

---

<a id="acknowledgements"></a>

## 🙏 灵感借鉴与开源致谢

**Agy Prism Suite** 的成长离不开 Antigravity 开源社区众多优秀创作者的探索与启发。以下项目为本套件的产品构思、交互美学或底层效率工具提供了宝贵思路，特此致以最诚挚的感谢（排名不分先后）：

| 开源项目 | 借鉴的设计思路与致谢说明 | 集成 / 实现方式 |
| :--- | :--- | :--- |
| **[oil-oil/oil-agy-title](https://github.com/oil-oil/oil-agy-title)** | 借鉴其基于 `Stop` Hook 的后台无阻塞会话自动命名理念、手动重命名保护与兄弟会话去重思路，启发了本项目从零独立编写的可配置多模型/思考等级/自定义 Prompt 自动命名引擎。 | 从零独立原创编写 |
| **[WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools)** | 借鉴其 Antigravity 桌面生产力工具箱理念，包括输入框内嵌监控胶囊、跨平台文件与对话右键菜单及快捷交互体验，启发了本项目 Shadow DOM 隔离的 Layer 2 增强层。 | 从零独立原创编写 |
| **[INK-Q/agy-fast](https://github.com/INK-Q/agy-fast)** | 深度集成其优秀的 5 合 1 急加载编码提速 MCP 工具集（`batch_search`、`apply_edits`、`quick_outline`、`read_slices`、`run_checks`）、`SessionStart` 工作区启动快照与延迟卫生基准体系。 | MIT 协议隔离托管于 `vendor/agy-fast/`（当前 `v0.3.3`），完整保留原 `LICENSE` 并支持手动原子同步 |
| **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** | 借鉴其极具美感的光学棱镜视觉美学（Obsidian Prism）、玻璃流体水位与元素周期表创意交互灵感，启发了本项目的光学主题、9 种上下文可视化与 118 格 Model Lab。 | 从零独立原创编写 |
| **[elviscjn-cjn/antigravity-context-viewer](https://github.com/elviscjn-cjn/antigravity-context-viewer)** | 借鉴其本地上下文窗口透明化查看器思路——对上下文 Token 构成、缓存命中率、TPS / TTFT 速度分布与多轮会话趋势的剖析方式，启发了本项目的只读 `node:sqlite` + Protobuf 分析引擎与四大遥测弹框。 | 从零独立原创编写 |

> 再次向以上所有开源项目的作者与贡献者致敬！如果这些项目也为你带来启发，欢迎前往原仓库点亮 Star 支持原作者。

---

<a id="license"></a>

## 📄 开源协议与权益声明

### MIT License（最宽松开源协议）

本项目采用 **[MIT License](./LICENSE)** 开源——这是最宽松、对个人与商业使用均高度友好的开源协议。在保留版权声明与许可声明的前提下，您可以自由地使用、复制、修改、合并、发布、分发乃至再授权本项目。

### 独立性与侵权沟通声明

- **非官方声明**：本项目为独立的个人开源社区项目，与 Google LLC 或 Antigravity 官方团队无任何隶属、赞助或背书关系；文中提及的商标与产品名称均归各自权利方所有。
- **合规与版权沟通**：本项目所有原创模块均在 Google 官方规则范围内从零独立编写（无任何外部源码复制），托管的第三方 MIT 组件完整保留原版权与许可文件。**如果您是上述借鉴项目的原作者、任何第三方权利人或官方团队，认为本项目中的任何代码、设计元素、图标、文案或功能存在版权、商标或合规疑虑，请随时通过本仓库的 GitHub Issues / Discussions 或维护者主页与我们联系沟通。** 我们高度尊重每一位创作者的知识产权与平台规则，收到反馈后将第一时间核实并积极配合修改、致谢补充或移除相关内容。
