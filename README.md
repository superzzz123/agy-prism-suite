<div align="center">
  <img src="./assets/logo.svg" width="96" height="96" alt="Agy Prism Suite Logo" />
  <h1>Agy Prism Suite</h1>
  <p><strong>合规、双层解耦的 Google Antigravity 全能光学工作台与提速插件套件</strong></p>
  <p><em>A compliant, dual-layer all-in-one optical prism workbench, quota/speed/context monitor, Model Lab &amp; effort slider, workflow hooks, and coding acceleration suite for Google Antigravity.</em></p>

  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-2dd4bf.svg?style=flat-square" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13.0-339933.svg?style=flat-square&logo=node.js&logoColor=white" alt="Node.js >= 22.13.0" />
    <img src="https://img.shields.io/badge/Antigravity-Official%20Plugin%20Spec-38bdf8.svg?style=flat-square" alt="Antigravity Official Plugin" />
    <img src="https://img.shields.io/badge/Compliance-Zero%20Binary%20Patch-10b981.svg?style=flat-square" alt="Zero Binary Patch" />
    <img src="https://img.shields.io/badge/Themes-21%20Light%20%26%20Dark-a78bfa.svg?style=flat-square" alt="21 Light & Dark Themes" />
    <img src="https://img.shields.io/badge/i18n-简%20%7C%20繁%20%7C%20EN%20%2B%20Custom-8b5cf6.svg?style=flat-square" alt="i18n" />
  </p>

  <p>
    <strong>简体中文</strong> · <a href="./README_EN.md">English</a>
  </p>

  <p>
    <a href="#demo-video">演示视频</a> ·
    <a href="#compliance">合规边界</a> ·
    <a href="#screenshots">界面预览</a> ·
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

**中文简介**：**Agy Prism Suite** 是一款面向 **Google Antigravity** 的全能个人效率插件套件，采用**双层严格解耦架构（Layer 1 官方核心层 + Layer 2 可选桌面增强层）**。它在严格遵守 Google Antigravity 官方插件规范与合规边界的前提下，将 **5h / 7d 共享配额监控、53 周用量统计大盘、TPS / TTFT 速度诊断、8 种光学上下文可视化、118 格 Model Lab 元素表选择器、原生模型下拉内嵌 Codex 星云思考等级滑块、跨会话全文检索、三合一官方 Hooks、5 合 1 编码提速套件、21 套深浅与极简扁平视觉主题（10 浅 + 10 暗 + 跟随系统）、8 种实时粒子特效互动萌宠、全局多语言汉化与跨平台双区右键菜单**整合于一体，开箱即用且零外部运行时依赖。

> **English Summary**: **Agy Prism Suite** is a dual-layer all-in-one productivity plugin suite built independently from scratch for **Google Antigravity**. Operating strictly within Google's official plugin rules (zero binary/ASAR patching, zero credential access, zero private cloud calls, and zero outbound request tampering), it unifies 5h/7d quota & 53-week usage analytics, live TPS/TTFT speed diagnostics, 8 optical context visualizers, a 118-element **Model Lab** picker, an inline **Codex Nebula thinking-effort slider**, 3-in-1 official Hooks, a managed 5-in-1 `agy-fast` acceleration bridge, 21 light/dark & minimalist flat themes (10 light + 10 dark + Follow System), 8 interactive animated desktop mascots, extensible i18n, and cross-platform context menus. See [README_EN.md](./README_EN.md) for the full English documentation.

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
> 本项目坚持「完全自主原创编写 + 自动化合规红线门禁 + 官方严格清单校验」三重保障，绝不触碰任何可能导致账号风险或破坏客户端完整性的高危操作。

| 合规维度 | 本项目坚守的红线与实现方式 | 自动化校验 |
| :--- | :--- | :--- |
| **零客户端本体修改** | 严禁解包、修改或重打包 `app.asar`，严禁二进制补丁（`.gopclntab` / `embed.FS`）或 macOS `codesign --force` 重签。全部核心能力 100% 通过官方 `plugin.json`、`mcp_config.json`、`hooks.json`、`rules/AGENTS.md` 与 MCP Apps 标准接入。 | `npm run test:compliance` |
| **零凭据触碰与零私有外联** | 严禁读取或覆盖系统 Keychain、`state.vscdb` OAuth Token 等敏感凭据；严禁直连 `cloudcode-pa.googleapis.com`、`v1internal:` 等非公开云端私有接口。配额监控仅连接本机只读 `LanguageServerService` 接口。 | `npm run test:compliance` |
| **零出站推理载荷篡改** | 绝不拦截、注入或篡改 `SendUserCascadeMessage` 等出站模型请求及 `checkpointConfig` 参数。自动命名与宠物问答均通过官方 `agy` CLI 沙盒执行。 | `npm run test:compliance` |
| **本地数据严格只读与脱敏** | 历史用量、速度统计与热力图均通过 Node.js 原生 `node:sqlite` 以只读方式解析；`PreInvocation` 压缩恢复钩子内置工作区白名单、符号链接防护与 Bearer / API Key / JWT 自动脱敏。 | 单元测试 + 静态扫描 |
| **双层解耦，Layer 2 默认关闭** | 桌面增强层（Layer 2 Sidecar）默认关闭，全部组件运行于 Shadow DOM 物理隔离层，不生成额外 `.app` 启动器；自动温和重启内置防死循环熔断器，关闭或运行 `npm run cdp:remove` 后零残留且零影响 Layer 1。 | `npm run validate` |
| **MIT 宽松协议与手动可控更新** | 本项目核心代码全部从零独立原创实现，采用最宽松的 **MIT License**，静态门禁自动拦截 GPL-3.0 协议源码混入；无后台静默联网或强制自动更新，上游同步需手动触发。 | `tests/compliance-gate.test.mjs` |

---

<a id="screenshots"></a>

## 📸 界面预览（全场景 · 全脱敏演示数据）

> 以下全部预览图均基于真实渲染界面与完全脱敏的开源演示数据生成；首屏大盘与三大弹框均支持 **GitHub 深/浅色模式自动切换预览**。配套的 Google Flow (Veo) 简介视频分镜脚本见 [docs/VIDEO_STORYBOARD_FLOW.md](./docs/VIDEO_STORYBOARD_FLOW.md)。

### 1. 全局用量统计大盘 · 深/浅双主题自适应（5h/7d 配额 + KPI + 30 天趋势 + 速度表 + 53 周热力图）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dashboard-overview-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/dashboard-overview-light.png" />
  <img src="./docs/screenshots/dashboard-overview-dark.png" alt="Agy Prism Suite 全局用量统计工作台（星蚀曜石暗色 / 冰川琉璃浅色）" width="100%" />
</picture>

<p align="center">
  <sub>随 GitHub 深/浅色自动切换 · 单独对比：<a href="./docs/screenshots/dashboard-overview-dark.png">星蚀曜石（暗色）</a> · <a href="./docs/screenshots/dashboard-overview-light.png">冰川琉璃（浅色）</a></sub>
</p>

### 2. 上下文 / 速度统计 / 用量统计 · 三大独立遥测弹框（深/浅双主题对比）

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/telemetry-popovers-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/telemetry-popovers-light.png" />
  <img src="./docs/screenshots/telemetry-popovers-dark.png" alt="三大独立遥测弹框全景：上下文、速度统计、用量与配额" width="100%" />
</picture>

<p align="center">
  <sub>100% 实底不透明 · Shadow DOM 物理隔离 · 单独对比：<a href="./docs/screenshots/telemetry-popovers-dark.png">暗色三联视图</a> · <a href="./docs/screenshots/telemetry-popovers-light.png">浅色三联视图</a></sub>
</p>

### 3. 元素表选择器 · 思考等级选择器 · 桌面萌宠特效 · 视觉与主题图鉴

| 118 格 Model Lab 元素表选择器（含星云思考滑块与烧瓶） | 原生模型菜单内嵌 · 四档 Codex 星云思考等级选择器（深/浅双主题） |
| :---: | :---: |
| <img src="./docs/screenshots/model-lab-selector.png" alt="118 格 Model Lab 元素周期表与思考滑块" width="100%" /> | <img src="./docs/screenshots/effort-selector-showcase.png" alt="原生模型菜单内嵌四档 Codex 星云思考等级选择器" width="100%" /> |
| **8 种桌面互动萌宠 · 烟花/抛光球/光速冲浪/缓存暴击特效** | **8 种实时光学上下文可视化 & 21 套深浅与极简扁平主题** |
| <img src="./docs/screenshots/mascot-fx-showcase.png" alt="8 种桌面互动萌宠实时 Canvas 粒子特效与联动菜单" width="100%" /> | <img src="./docs/screenshots/visualizers-and-themes.png" alt="8 种实时光学上下文可视化样式与 10 套光学视觉主题" width="100%" /> |

<details>
<summary>🛡️ 展开查看「5 项 Google 合规红线自检与运行诊断」及「偏好设置 · 萌宠阵容配置」截图</summary>
<br />

| 5 项 Google 合规自检与三合一 Hook 审计日志 | 偏好设置 · 桌面增强与 8 宠阵容配置 |
| :---: | :---: |
| <img src="./docs/screenshots/compliance-diagnostics.png" alt="安全合规红线自检与运行诊断" width="100%" /> | <img src="./docs/screenshots/settings-center.png" alt="偏好设置与 8 种桌面互动萌宠配置" width="100%" /> |

</details>

---

<a id="features"></a>

## ✨ 核心功能详解

### 一、Layer 1：严格官方核心层（默认启用，零风险）

#### 1. 实时配额监控 & 多维用量统计大盘（MCP App）
通过官方全局入口 `open_prism_dashboard` 打开单文件自包含光学工作台（满足默认 CSP，零外部运行时依赖），无需修改客户端即可掌控全部资源指标：

- **5h / 7d 双窗口共享配额池**：连接本机只读 `GetUserStatus` / `RetrieveUserQuotaSummary` 接口，支持 7 态配额状态机（宽裕 / 偏低 / 耗尽 / 无权限 / 过期 / 异常 / 未知）、精确重置倒计时、每小时消耗速率与预计耗尽时间预测。
- **5 格一体高密度 KPI 条**：按**今日 / 近 7 天 / 近 30 天 / 全部**时间范围实时汇总总 Token、总请求数、参考费用、Prompt 缓存命中率（含缓存节省金额估算）与平均流式输出速度（TPS）。
- **多维交互式趋势图表**：支持**堆叠柱状图 / 折线图**切换，可按 **Token / 费用 / 请求 / 速度 / 流量** 5 种指标观察变化，并按**模型、模型+供应商、供应商、桌面端/CLI 来源**自由拆分筛选。
- **模型速度诊断表 & 53 周无空白热力图**：可按 TPS、峰值 TPS、首字延迟（TTFT）与请求数排序对比各模型真实性能；热力图智能裁剪前置空白周，支持按 Tokens / 请求 / 费用三维度切换，并附带高密度请求明细检索表。

#### 2. 118 格 Model Lab 元素表选择器（全局默认模型实验台）
- 实时同步 Antigravity 宿主全部可用模型列表，将不同模型家族精准映射到 118 格标准化学元素周期表（完整包含主族、过渡金属及镧系/锕系元素）。
- 底部无缝集成 **Codex Ultra 风格星云流光思考等级滑块** 与实时物理硼硅烧瓶：选定模型元素与思考强度（Low / Medium / High / Extra High）后，触发涟漪、抛物线液滴、蒸汽微澜与不稳定过载彩蛋动画，一键保存为**全局新建空白对话默认模型与思考档位**。

#### 3. 跨会话全文检索与官方会话管理（会话中心）
- 直接扫描本地 `transcript.jsonl` 实现毫秒级跨会话全文关键词检索，高亮定位命中轮次与上下文摘要。
- 对接官方 `ConversationService`：支持一键**置顶、星标、归档、重命名**，并支持为单个会话单独开启/关闭「自动标题锁」、实时预览或应用 AI 生成标题。

#### 4. 三合一官方 Hooks 自动化工作流（`hooks.json`）
- **`SessionStart`（工作区启动快照）**：新建或进入对话时自动采集当前工作区 Git 分支、变更摘要、近期提交记录与两层目录结构，显著减少 Agent 冷启动摸索轮次。
- **`PreInvocation`（压缩后安全记忆恢复）**：检测到上下文执行 `/compact` 压缩后，自动从工作区恢复近期活跃文件摘要；全程执行绝对路径校验、高危目录/扩展名屏蔽、符号链接阻断以及 Bearer / API Key / JWT 凭据脱敏。
- **`Stop`（完全自主实现的后台会话自动命名引擎）**：
  - 对话停止后在后台异步运行、零卡顿阻塞，通过官方 `agy` CLI + `ConversationService` 写回清晰精准的标题；
  - 支持自由指定命名模型与 4 档思考强度（`low` / `medium` / `high` / `xhigh`），支持编写**完全自定义的命名规则提示词（Custom Prompt）**；
  - 内置**手动改名自动锁定保护**（绝不覆盖你亲手改过的标题）、单会话原子文件锁、写回前二次竞态校验、同项目兄弟会话标题自动避重以及独立调用统计账本。

#### 5. 5 合 1 编码提速套件（托管上游 `INK-Q/agy-fast`）
- 以 MIT 协议隔离托管 [`INK-Q/agy-fast`](https://github.com/INK-Q/agy-fast) 于 `vendor/agy-fast/`，注册急加载 MCP 服务 `agy-prism-suite_fast`：
  - `batch_search`：单次调用并发执行多目录文本 / 正则 / Glob / 模糊 / 只读 Git 查询；
  - `apply_edits`：多文件原子级补丁编辑，支持 `bestEffort` 与单回合命令校验闭环；
  - `quick_outline`：大文件符号与章节行号大纲速览，告别盲目全量读文件；
  - `read_slices`：批量大纲 + 精准行区间片段提取；
  - `run_checks`：多条独立非交互式检查命令并发执行（支持紧凑/全量输出模式）。
- 偏好设置提供**总开关 + 5 个工具独立开关 + 急加载（Eager）/ 懒加载（Lazy）模式切换**；内置**可视化提速基准大盘**（一键分析近期会话提速收益与缓存失效率归因），并支持零冲突手动检查与原子同步上游版本（`npm run sync:agy-fast:check` / `npm run sync:agy-fast`）。

#### 6. 可扩展全局多语言引擎
- 内置 **简体中文（`zh-CN`）**、**繁體中文（`zh-TW`）**、**English（`en`）** 完整词典，覆盖插件工作台及 Antigravity 宿主设置页、导航栏、菜单与对话提示。
- 仅执行精确全匹配与受控整段模板替换，完整保留原始缩进与空白，绝不误伤代码块与用户正文，关闭后 100% 无损还原。
- **零编译外挂语言包**：在偏好设置一键导出标准 JSON 模板，编辑后投放至 `${PLUGIN_DATA}/locales/<code>.json` 即可扩展任意新语言（已预留 `ja` / `ko` / `de` / `fr` / `es` 扩展槽）。

---

### 二、Layer 2：可选解耦桌面增强层（默认关闭，Shadow DOM 物理隔离）

在工作台「偏好设置 → 桌面增强与宠物」中按需开启，由独立 Sidecar（`sidecars/prism-ui/`）驱动，**绝不修改客户端本体、绝不生成额外 `.app` 启动器**，所有悬浮弹框采用 **100% 实底不透明配色** 确保文字锐利清晰：

#### 1. 三大独立遥测弹框（上下文 / 速度统计 / 用量统计）+ 任务进度弹框
在聊天输入框模型选择按钮右侧嵌入纤巧扁平遥测胶囊，点击对应指标即展开专属弹框（支持顶栏单行一键切换）：
- **上下文光学弹框**：
  - 提供 **8 种持续微动效光学可视化样式**（品牌三棱镜默认态、光学试管、流体水球、晶格矩阵、精密仪表、光谱阶梯、同心双环、折光沙漏），共享统一三段水位调色盘（`<60%` 光学青蓝 · `60–79%` 琥珀警戒 · `≥80%` 珊瑚玫红）；
  - 包含系统/代码/工具/对话四段构成条、缓存命中双轨条、**交互式每轮上下文面积折线图**（带 80% 警戒虚线与单轮增量标注）；
  - 水位 ≥ 80% 自动浮现**一键原生 `/compact` 安全压缩按钮**（精准触发原生菜单生成 Pill，未生成时绝不误发纯文本；压缩完成后立即重算水位，下轮对话自动精准校准）。
- **速度统计弹框**：实时追踪平均流式吐字速度（TPS）、峰值速度、首字延迟（TTFT）、正文/思考输出比例、**平滑渐变折线 / 柱状趋势图**及逐轮速度明细表。
- **用量与配额弹框**：顶部常驻 5h / 7d 共享配额进度条与重置倒计时，下方集成会话时段分钟级热力图、高缓存命中（≥80%）/ 低命中筛选卡与请求状态明细表。
- **任务进度弹框**：实时解析会话步骤清单与工具调用时间线，直观掌握多步任务完成率与耗时。

#### 2. 原生模型下拉内嵌「Codex 星云思考等级选择器」& 长按 Model Lab 切模
- **原生菜单内嵌思考等级条**：多重特征精准识别 Antigravity 原生模型选择主弹框，在其底部 `View Usage` 分割线上方无缝嵌入 **40px 纤巧 Codex 思考等级拖动条**。
  - 支持鼠标拖动滑块、点击 4 档圆点节点、点击档位标签循环或键盘方向键即时切换 `Low` / `Medium` / `High` / `Extra High`；
  - 内置 **16 颗星河漂流粒子 + 极光流纹 + 脉冲光晕**，粒子流速与光晕强度随思考等级阶梯递增（`2.6× → 1.85× → 1.3× → 0.92×`）；
  - 内置指针捕获与菜单零闪烁保活机制，切档过程中下拉框稳如磐石绝不误关，并自动尊重系统 `prefers-reduced-motion` 无障碍偏好。
- **长按召唤悬浮元素周期表**：在输入框**长按模型选择按钮**（内置 ≥300ms 单击宽限防误判 + 整框填充蓄能特效，单击展开原生菜单零干扰），蓄满后立即呼出 Shadow DOM 隔离、100% 实底不透明的 **118 格 Model Lab 元素选择器**，实时切换当前会话模型与思考等级。

#### 3. 8 种桌面互动萌宠伴侣 & 实时 Canvas 粒子演出特效
- **8 只原创萌宠自由组队**：支持单宠 / 多宠 / 最多 **6 只同屏**自适应停靠（棱镜光灵、量子星狐、星云猫头鹰、琉璃水滴灵、星云小猫、赛博柴犬、极光幼龙、星糖月兔），深浅主题全适配。
- **对话进度与遥测实时联动特效**：
  - **步骤推进与工具分类粒子**：自动识别编辑代码（`</>`）、检索、命令执行与子代理调用，触发差异化跳跃与粒子；
  - **里程碑演出**：过半（50%）花瓣跃起欢呼、冲刺（≥80%）闪电助威、100% 完成绽放**多色棱镜礼花烟花盛典**；
  - **速度与缓存反馈**：流式 ≥75 tok/s 触发光速冲浪徽章、缓存命中 ≥85% 触发翡翠缓存暴击、压缩释放触发薄荷净化泡泡、上下文 ≥80% 预警、异常报错时触发受惊抖动与伙伴贴贴爱心安慰；任务运行期间自动保持清醒防睡眠。
- **趣味互动 & 低成本官方 Flash 问答**：支持顺毛抚摸撒娇、输入框打字节律共鸣、**36 种原创互动剧本**（含 13+ 种专属动态舞台道具：贴贴充电、能量球接力、烫手火球、老鹰捉小鸡、康加舞火车、编花篮圆舞曲、光绳拔河、多米诺撞击、全家福闪光合影、流星雨许愿、杂技大风车、躲猫猫、代码评审 LGTM、极速站会、围剿野生 Bug、霓虹蹦迪灯球、彩虹拱桥、星海钓鱼锦鲤、聚光灯独舞、星夜篝火、量子传送门、放风筝、追红激光点、弹簧床连跳、叠罗汉、抢椅子、纸飞机、太极操等）；右键宠物可投喂星糖/咖啡、左右停靠避让、随时暂停/恢复动效，或通过官方 `agy` CLI 沙盒调用低成本 Flash 小模型总结当前会话进度、播报今日用量额度或打开小聊窗自由提问。
- **物理防遮挡**：画布点击穿透，遇到 `Queued Messages` 卡片自动抬升，绝不挡住底层按钮。

#### 4. 21 套全客户端深浅与扁平主题、光标特效 & 原生双区右键菜单
- **21 套视觉主题（10 浅 + 10 暗 + 1 跟随系统）**：明暗严格对称，涵盖光学、经典高口碑配色（GitHub Primer、Catppuccin、Rosé Pine、Nord、Tokyo Night、One Dark、Solarized、Flexoki、Everforest）以及多套零光晕、配色精简的扁平极简主题（含纯黑白灰单色风与暖石素雅风）；搭配 5 种强调色（光学青 / 鸢尾紫 / 琥珀金 / 钴海蓝 / 随模型）、3 档动效强度（灵动全效 / 克制轻量 / 静态省电）、鼠标光尘拖尾、点击涟漪与地平线状态光晕。
- **跨平台文件右键菜单**：自动探测本机已安装 IDE / 编辑器与终端（macOS / Windows / Linux 覆盖 VS Code、Cursor、Windsurf、Trae、Zed、JetBrains 全家桶、Sublime、iTerm、Warp、Ghostty 等），全程使用 `execFile` 参数数组调用杜绝命令注入，Windows 自动拦截高危可执行后缀。
- **对话与代码区右键菜单 + 防遮挡 Toast**：支持 `/btw` 侧边追问、代码块一键审查/优化/折叠、快速填入 `/plan` `/learn` `/grill-me`、原生会话置顶/星标/AI 起名/标题锁/归档，以及顶部居中避让顶栏与输入框的同组升级 Toast 通知。
- **无感连接与防死循环温和重启**：开启「自动温和重启」时仅对未带 `--remote-debugging-port` 的桌面主进程执行温和重启，内置同 PID 冷却、最小间隔与 3 分钟滑窗熔断保护；随时执行 `npm run cdp:remove` 即可一键无痕卸载。

<details>
<summary>🎨 展开查看全部 21 套视觉主题与 8 种桌面萌宠明细</summary>

#### 21 套深浅视觉主题（10 浅色 + 10 暗色 + 1 自适应）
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
| `host` | 跟随系统 | Follow System | 自适应当前主界面明暗 |

#### 8 种桌面互动萌宠（支持 1~6 只自由组合阵容）
- `prism-sprite` **棱镜光灵**：折射微光谱的悬浮小晶体
- `quantum-fox` **量子星狐**：尾带流光星尘的灵动小狐
- `astro-owl` **星云猫头鹰**：陪你熬夜写代码的守夜伙伴
- `crystal-slime` **琉璃水滴灵**：Q 弹晃动的高光果冻精灵
- `nebula-cat` **星云小猫**：戴星环铃铛的优雅软萌猫
- `cyber-shiba` **赛博柴犬**：戴霓虹领结摇尾加油的阿柴
- `aurora-dragon` **极光幼龙**：展翼折射北极光的小飞龙
- `star-bunny` **星糖月兔**：长耳轻晃治愈陪伴的月兔

</details>

---

<a id="architecture"></a>

## 🏗️ 架构与目录结构

```mermaid
flowchart LR
  subgraph Host["Google Antigravity 官方宿主"]
    UI["全局入口 / 聊天窗口 / 原生模型菜单"]
    LS["本机只读 LanguageServer RPC"]
    CS["官方 ConversationService"]
    DB[("本地只读 SQLite / Transcript")]
  end

  subgraph L1["Layer 1 · 严格官方核心层（默认启用）"]
    MCP["dist/mcp-server.mjs<br/>MCP App 工作台 + 只读分析服务"]
    FAST["dist/agy-fast-bridge.mjs<br/>托管 agy-fast 5合1 急加载工具"]
    HOOKS["三合一官方 Hooks<br/>SessionStart / PreInvocation / Stop"]
    DATA[("${PLUGIN_DATA}<br/>settings.json / locales / audit")]
  end

  subgraph L2["Layer 2 · 可选解耦增强层（默认关闭）"]
    SC["sidecars/prism-ui<br/>dist/cdp-sidecar.mjs"]
    INJ["Shadow DOM 隔离客户端<br/>三大弹框 / 思考条 / Model Lab / 8 萌宠 / 主题 / 右键 / 汉化"]
  end

  UI <--> MCP
  UI <--> FAST
  UI --> HOOKS
  MCP --> LS
  MCP --> CS
  MCP --> DB
  MCP <--> DATA
  HOOKS --> CS
  HOOKS <--> DATA
  SC -.按需开启.-> INJ
  SC <--> DATA
  SC --> LS
  SC --> DB
```

<details>
<summary>📂 展开完整项目目录结构</summary>

```text
agy-prism-suite/
├── plugin.json                    # Antigravity 官方插件清单（严格白名单字段）
├── mcp_config.json                # MCP Servers 注册配置（prism + fast 急加载）
├── hooks.json                     # 三合一官方 Hooks 配置（SessionStart / PreInvocation / Stop）
├── assets/logo.svg                # 自适应深浅主题三棱镜品牌图标
├── docs/
│   ├── screenshots/               # 全脱敏 2× 高清功能与双主题展示图
│   ├── INSTALL_AGENT.md           # Agent 自动安装、升级与无痕卸载执行指南
│   └── VIDEO_STORYBOARD_FLOW.md   # Google Flow (Veo) 简介视频分镜脚本与 Prompt
├── rules/AGENTS.md                # 插件规则与上游 agy-fast 同步标记块
├── sidecars/prism-ui/sidecar.json # Layer 2 可选桌面体验增强 Sidecar 声明
├── vendor/agy-fast/               # MIT 协议隔离托管的 INK-Q/agy-fast 上游产物与元数据
├── scripts/
│   ├── build.mjs                  # esbuild 零运行时依赖构建（Node ESM + 单文件 HTML + IIFE）
│   ├── install.mjs                # 本地软链部署至 ~/.gemini/config/plugins/agy-prism-suite
│   ├── doctor.mjs                 # 运行环境、node:sqlite、agy CLI 与本机 RPC 连通性诊断
│   └── remove-cdp.mjs             # 一键关闭并无痕清理页面中所有 Layer 2 注入节点
├── src/
│   ├── app-ui/                    # MCP App 前端工作台（总览、Model Lab、8 种可视化、基准大盘、设置页）
│   ├── core/                      # 核心只读服务（配额、SQLite/Protobuf 分析、全文搜索、自动命名、宠物问答、跨平台文件操作、语言包加载）
│   ├── hooks/                     # 三合一官方 Hooks 入口实现
│   ├── i18n/                      # 可扩展多语言注册表与内置简/繁/英词典
│   ├── mcp/                       # MCP 协议服务端、agy-fast 开关代理桥接与工具定义
│   ├── cdp-layer/                 # Layer 2 解耦 Sidecar、Shadow DOM 客户端、三大弹框、Codex 思考条、特效、8 萌宠、双区右键、温和重启器
│   ├── cli/                       # 上游 agy-fast 原子同步 CLI
│   └── shared/                    # 公共类型、设置校验、21 套主题定义、118 元素目录、审计账本
└── tests/                         # Node 原生测试套件（合规红线门禁、端到端 MCP、多语言、自动命名与全链路回归）
```

</details>

---

<a id="quick-start"></a>

## 🚀 安装与使用指南

### 环境要求
- **Google Antigravity** 桌面端 **`v2.34.0+`**（支持 MCP Apps 交互视图与左侧栏全局入口；以及可选 `agy` CLI，用于插件校验、自动启用、后台自动命名与宠物问答）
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
  > 软链模式下后续 `git pull && npm run build` 即可直接更新；如目标位置已有非本脚本管理的普通目录，脚本会安全拒绝覆盖。

- **方式 2B（需要独立副本、不保留软链依赖时）—— 原子复制安装**
  仅拷贝运行时必需文件到临时目录校验完成后再原子切入插件目录（排除 `node_modules/` 与截图，避免 `cp -R` / `Copy-Item` 中途被 Antigravity 监听器读到半成品导致 MCP 启动失败）：
  ```bash
  node scripts/install.mjs --copy
  ```

#### 3. 运行诊断与合规校验（推荐）

```bash
npm run doctor            # 检查 Node、node:sqlite、agy CLI、构建产物、挂载状态、LS 连通性与 Prism Suite 入口注册态
npm run test:compliance   # 运行合规红线静态门禁
npm run validate          # 执行官方 agy plugin validate --strict .
```

#### 4. 在 Antigravity 中启用与使用
1. 打开 Antigravity 的 **Customizations / Plugins** 页面，确认 **`Agy Prism Suite`** 已启用。
2. **首次安装重要提示**：左侧栏 **`Prism Suite`**（含「偏好设置」入口）属于 MCP App 全局入口，需由运行中的 MCP 服务握手注册后才会显示。若首次安装完成后当前窗口左侧栏未立即出现 **`Prism Suite`**，**重启一次 Antigravity 即可显示**（也可在 **Customizations → Installed** 将本插件开关切一次关→开，或在 **MCP Servers** 中对 `agy-prism-suite_prism` 点一次 **Restart**）。
3. 如曾安装同类旧插件（如 `oil-agy-title`、`agy-powertools`、`agy-fast`、`obsidian-prism`），建议按需停用以避免功能重叠触发。
4. 在左侧栏打开 **`Prism Suite`** 即可使用 Layer 1 全部功能；如需启用三大独立遥测弹框、原生菜单内嵌思考滑块、21 套换肤、8 萌宠伴侣或全局汉化，请在工作台 **「偏好设置 → 桌面增强与宠物」** 中按需开启。

---

### 升级与卸载

- **升级（软链安装模式）**：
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
| `npm run build` | 使用 esbuild 构建零依赖 MCP Server、桥接器、三合一 Hooks、Sidecar、Layer 2 IIFE 与单文件 `dist/app.html` |
| `npm run typecheck` | 执行严格模式 TypeScript 类型检查（`tsc --noEmit`） |
| `npm test` | 运行全部 Node 原生单元测试、集成测试与合规红线门禁 |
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
   - 运行态配置与审计文件位于 `~/.gemini/antigravity/plugin_data/agy-prism-suite/`（即 `${PLUGIN_DATA}`），包含 `settings.json`、`hook-audit.jsonl` 与 `auto-title-stats.json`。
3. **调试三合一 Hooks**：可直接通过 stdin 管道喂入 JSON Payload 本地复现，例如：
   ```bash
   echo '{"cwd":"."}' | node ./dist/hook-session-start.mjs
   ```
4. **调试 Layer 2 弹框、思考条与萌宠**：
   - 如需手动带调试端口启动 Antigravity（macOS 示例）：
     ```bash
     open -n -a "Antigravity" --args --remote-debugging-port=0
     ```
   - 连接状态与温和重启熔断日志位于 `${PLUGIN_DATA}/layer2-status.json`、`cdp-relaunch-guard.json` 与 `cdp-relaunch.log`；回归测试运行 `node --test tests/v2-upgrade.test.mjs`。
5. **调试自定义外挂语言包**：在「偏好设置 → 界面语言」导出标准模板并投放至 `${PLUGIN_DATA}/locales/<locale>.json`，零编译即时加载，测试命令见 `node --test tests/localization.test.mjs`。

---

<a id="contributing"></a>

## 🤝 协作开发与贡献指南

非常欢迎社区开发者共同参与 **Agy Prism Suite** 的功能共建、问题反馈与体验打磨！

### 欢迎贡献的方向
- 🌍 **多语言生态**：为 `ja` / `ko` / `de` / `fr` / `es` 等预留语言贡献高质量词典，或持续完善中英文词条覆盖。
- 🎨 **主题、可视化与萌宠**：设计新的光学视觉主题、上下文可视化微动效样式、更多萌宠形象或互动剧本。
- 💻 **跨平台增强**：完善 Windows / Linux 下的编辑器、终端自动探测与窗口交互体验。
- 🐛 **缺陷修复与测试**：补充 `node:test` 回归用例、优化只读 SQLite 解析性能或完善文档示例。

### 参与协作流程

1. **Fork 本仓库**，基于 `main` 创建清晰命名的特性或修复分支（如 `feat/locale-ja`、`fix/win-context-menu`）。
2. **了解分层约定**：动手前建议先阅读 [DESIGN.md](./DESIGN.md) 与 `tests/compliance-gate.test.mjs`，坚守 Layer 1 / Layer 2 解耦边界。
3. **编写代码与配套测试**：保持零外部运行时依赖；新增配置项须在 `src/shared/settings.ts` 中提供默认值与向后兼容校验；面向用户的变更同步在根目录 [`CHANGELOG.md`](./CHANGELOG.md) 的 `## [Unreleased]` 区块登记 1–3 条更新说明，便于「一键检查更新」展示（发版流程详见 [`docs/RELEASE_GUIDE.md`](./docs/RELEASE_GUIDE.md)）。
4. **提交 PR 前必须通过完整门禁**：
   ```bash
   npm run typecheck && npm run build && npm test && npm run validate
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
| **[INK-Q/agy-fast](https://github.com/INK-Q/agy-fast)** | 深度集成其优秀的 5 合 1 急加载编码提速 MCP 工具集（`batch_search`、`apply_edits`、`quick_outline`、`read_slices`、`run_checks`）、`SessionStart` 工作区启动快照与延迟卫生基准体系。 | MIT 协议隔离托管于 `vendor/agy-fast/`，完整保留原 `LICENSE` 并支持手动原子同步 |
| **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** | 借鉴其极具美感的光学棱镜视觉美学（Obsidian Prism）、玻璃流体水位与元素周期表创意交互灵感，启发了本项目的 10 套光学主题、8 种上下文可视化与 118 格 Model Lab。 | 从零独立原创编写 |
| **[elviscjn-cjn/antigravity-context-viewer](https://github.com/elviscjn-cjn/antigravity-context-viewer)** | 借鉴其本地上下文窗口透明化查看器思路——对上下文 Token 构成、缓存命中率、TPS / TTFT 速度分布与多轮会话趋势的剖析方式，启发了本项目的只读 `node:sqlite` + Protobuf 分析引擎与三大遥测弹框。 | 从零独立原创编写 |

> 再次向以上所有开源项目的作者与贡献者致敬！如果这些项目也为你带来启发，欢迎前往原仓库点亮 Star 支持原作者。

---

<a id="license"></a>

## 📄 开源协议与权益声明

### MIT License（最宽松开源协议）

本项目采用 **[MIT License](./LICENSE)** 开源——这是最宽松、对个人与商业使用均高度友好的开源协议。在保留版权声明与许可声明的前提下，您可以自由地使用、复制、修改、合并、发布、分发乃至再授权本项目。

### 独立性与侵权沟通声明

- **非官方声明**：本项目为独立的个人开源社区项目，与 Google LLC 或 Antigravity 官方团队无任何隶属、赞助或背书关系；文中提及的商标与产品名称均归各自权利方所有。
- **合规与版权沟通**：本项目所有原创模块均在 Google 官方规则范围内从零独立编写（无任何外部源码复制），托管的第三方 MIT 组件完整保留原版权与许可文件。**如果您是上述借鉴项目的原作者、任何第三方权利人或官方团队，认为本项目中的任何代码、设计元素、图标、文案或功能存在版权、商标或合规疑虑，请随时通过本仓库的 GitHub Issues / Discussions 或维护者主页与我们联系沟通。** 我们高度尊重每一位创作者的知识产权与平台规则，收到反馈后将第一时间核实并积极配合修改、致谢补充或移除相关内容。
