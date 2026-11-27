# Agy Prism Suite · Agent 自动安装与维护指南（Agent Install Runbook）

> 本文档面向 **Google Antigravity** 及其他具备本地命令执行能力的 AI Agent，用于规范自动安装、升级与无痕卸载 **Agy Prism Suite** 的标准操作流程。
> *This runbook guides AI Agents (Antigravity or other local-command Agents) through safely installing, upgrading, and cleanly uninstalling Agy Prism Suite.*

---

## 1. 硬性安全边界（Mandatory Safety Rules）

Agent 在执行任何步骤前，必须严格遵守以下红线：

1. **绝不修改客户端本体**：严禁解包或改动 `app.asar`、客户端可执行文件或签名，全部通过官方插件目录加载。
2. **保留用户现有环境**：严禁删除、停用或覆盖用户的其他已安装插件、账户登录态、个人配置与历史聊天记录。
3. **不强制退出客户端**：严禁执行 `kill`、`pkill`、`osascript` 强制退出或重启正在运行的 Antigravity 客户端；如需重载或重启，在全部步骤完成后**仅提醒用户自行操作**。
4. **默认不开启 Layer 2**：安装完成后保持 Layer 2（可选桌面增强层）默认关闭状态，由用户自行在工作台「偏好设置」中按需开启。
5. **存在冲突先询问，不强行覆盖**：
   - 若目标仓库目录（默认 `~/agy-prism-suite`）已存在且有本地未提交改动，先询问用户决定；
   - 若 `~/.gemini/config/plugins/agy-prism-suite` 已存在且是**非软链普通目录**（`scripts/install.mjs` 会主动拒绝覆盖），先询问用户确认后再处理。

---

## 2. 前置环境核查（Prerequisites）

优先复用本机已有的 **Node.js**（或 Antigravity / 系统已配置运行环境），不要擅自覆盖或重装用户的全局 Node 工具链：

```bash
node -v        # 必须 >= v22.13.0（依赖内置 node:sqlite 与 node:test）
git --version  # 用于拉取仓库源码
agy --version  # 可选：用于官方插件严格校验（agy plugin validate）与后台自动命名
```

- 若 `node` 缺失或版本低于 `22.13.0`：请**立即暂停安装**，告知用户当前 Node 版本与推荐升级方式（如 `brew install node`、`nvm install 22` 或 `winget install OpenJS.NodeJS.LTS`），待用户确认升级后再继续。
- 若未检测到 `agy` CLI：可继续完成核心安装，但须在最终报告中注明跳过了 `agy plugin validate --strict .` 且后台自动命名/宠物问答依赖 `agy` CLI。

---

## 3. 标准安装步骤（Installation Steps）

### Step 1：获取仓库源码

默认克隆至 `~/agy-prism-suite`（如用户指定了其他目录，以用户指定目录为准）：

```bash
git clone https://github.com/superzzz123/agy-prism-suite.git ~/agy-prism-suite
cd ~/agy-prism-suite
```

> 若 `~/agy-prism-suite` 已存在：先运行 `git status --short`。若工作树干净，可执行 `git pull --ff-only`；若有未提交修改，暂停并询问用户。

### Step 2：安装开发依赖并构建

依赖仅用于 TypeScript 检查与 esbuild 打包，最终构建产物零外部运行时依赖：

```bash
npm install
npm run build
```

### Step 3：运行项目统一安装脚本

```bash
npm run install:local
```

- **macOS / Linux / Windows**：`scripts/install.mjs` 会自动建立软链（Windows 自动使用免管理员权限的 `junction`；若受限于环境权限无法建链，则自动降级为仅含运行时文件的**原子复制安装**），并在安装完成后尝试执行 `agy plugin enable agy-prism-suite` 及向运行中的 Antigravity Language Server 发送 `RefreshMcpServers` 热刷新。
- 如用户明确希望不依赖软链，可直接运行 `node scripts/install.mjs --copy`（先落盘至同盘 staging 临时目录校验后再原子切入，严禁直接用 `cp -R` / `Copy-Item -Recurse` 拷贝含 `node_modules` 的整仓目录，避免中途触发 Antigravity 目录监听导致 MCP 首次启动失败）。

### Step 4：核对版本并执行诊断与合规校验

```bash
node -p "'v' + require('./package.json').version"
npm run doctor
npm run test:compliance
npm run validate    # 若本机已安装 agy CLI
```

> 重点关注 `npm run doctor` 输出中的 **`Plugin in LS`** 与 **`MCP Servers: prism=..., sidebarEntry=Prism Suite (OK)`**。如果 `sidebarEntry` 显示 `MISSING` 或 `prism=NOT_LOADED`，说明运行中的 Antigravity 尚未拉起新增 MCP 服务，须在回报清单中明确提醒用户重启一次 Antigravity。

---

## 4. 自动升级流程（Upgrade）

当用户要求升级已安装的 Agy Prism Suite 时：

1. 进入仓库目录（默认 `~/agy-prism-suite`），先执行 `git status --short` 确认无未保存本地修改（若有，先询问用户）。
2. 执行拉取、重新构建、安装更新与校验：
   ```bash
   git pull --ff-only
   npm install
   npm run build
   npm run install:local
   npm run test:compliance
   npm run validate
   ```
3. `npm run install:local` 会自动识别既有软链或原子复制安装并原地安全刷新，无需手动手工覆盖目录。
4. 向用户汇报升级前后版本号与校验结果，并提醒在 Antigravity 中重载或重启以加载最新 MCP 服务进程。

---

## 5. 无痕卸载流程（Clean Uninstall）

当用户要求卸载时：

1. 先执行项目自带的 Layer 2 无痕清理脚本（即使未开启也可安全执行）：
   ```bash
   cd ~/agy-prism-suite && npm run cdp:remove
   ```
2. 仅删除插件软链或目录：
   - macOS / Linux：`rm -rf ~/.gemini/config/plugins/agy-prism-suite`
   - Windows (PowerShell)：`Remove-Item -Recurse -Force "$env:USERPROFILE\.gemini\config\plugins\agy-prism-suite"`
3. **默认保留用户配置与历史数据目录** `~/.gemini/antigravity/plugin_data/agy-prism-suite`（以及源码目录 `~/agy-prism-suite`），仅在用户明确要求彻底清空时再删除。

---

## 6. 安装完成后回报清单（Required Summary to User）

Agent 完成操作后，必须向用户简洁汇报以下 5 项信息：

1. **安装结果与版本号**：当前安装的 `agy-prism-suite` 版本（来自 `package.json` / `plugin.json`）、本地源码路径与插件挂载路径（软链或复制）。
2. **环境与校验状态**：Node.js 版本、`npm run doctor`、`npm run test:compliance` 及 `npm run validate` 结果。
3. **旧插件重叠提醒**：若 `install:local` 检测到 `oil-agy-title`、`agy-powertools`、`agy-fast` 或 `obsidian-prism`，仅列出提示供用户在 **Customizations / Plugins** 页面自行决定是否关闭，**不得擅自停用或删除**。
4. **启用与按需开启提示**：提醒用户在 **Customizations / Plugins** 确认启用 **Agy Prism Suite**；如需启用 Layer 2 桌面增强（遥测弹框、思考滑块、主题换肤、萌宠与全局汉化），可在工作台「偏好设置 → 桌面增强与宠物」自行开启。
5. **重启 / 重载提醒**：明确告知用户——首次安装新增 MCP App 全局入口时，即使后台已刷新，已打开窗口的左侧栏也可能尚未立刻渲染出 **`Prism Suite`**（偏好设置入口）；**如未看到入口，请在方便时重启一次 Antigravity**（或在 **Customizations → Installed** 将插件开关切一次关→开 / 在 **MCP Servers** 重启 `agy-prism-suite_prism`），同时要求 Antigravity 桌面端版本为 `v2.34.0+`。
