# Agy Prism Suite · 产品简介视频分镜与 Google Flow (Veo) 制作指南

> 本分镜稿专为 **Google Flow (Veo)** 影视级短视频生成工作流设计，并与最新的 9 张全脱敏 2× 高清展示图（`docs/screenshots/`）及 `am video` 交互式动画分镜预览一一对应。
> 全片 **7 幕 · 56 秒（每幕 8 秒）**，完整呈现：**合规红线 → 用量统计与深浅换肤 → 上下文/速度/用量三大独立弹框与 8 种光学可视化 → 118 格元素表选择器 & 四档星云思考等级滑块 → 8 宠实时粒子特效与效率引擎 → MIT 开源致谢收尾**。

---

## 0. 全局视觉与风格设定（Global Style Bible）

在 Google Flow 创建项目后，建议所有镜头统一遵循以下视觉规范，确保拼接后如一支发布会级产品影片：

- **画幅比例**：`16:9`（1080p / 4K，适配 GitHub README、YouTube、B 站与 X 平台）
- **核心色盘**：深石墨星蚀曜石底（`#0B0D12`）与通透冰川琉璃浅底（`#F4F7FC`）交替呼应 + 光学青（`#38BDF8` / `#2DD4BF`）+ 鸢尾紫（`#A78BFA`）+ 翠光（`#34D399`）
- **材质语言**：半透明光学晶体三棱镜、100% 清晰实底玻璃质感卡片、体积光束、细腻星河粒子与礼花星屑
- **配乐节奏**：现代极简电子氛围乐（Ambient Tech / Chill Synthwave，BPM 108–116）；第 3 幕暗切浅配清脆扫光音效，第 5 幕星云滑块拉满至 Extra High 配能量蓄力音，第 6 幕萌宠礼花配轻快星铃音效
- **视觉一致性锚点词（保留在每个 Flow Prompt 末尾）**：
  `obsidian dark studio backdrop, crisp optical glass refraction in cyan violet and emerald, minimalist Apple keynote product film aesthetic, smooth cinematic camera motion, 4k photorealistic UI motion graphics, no garbled text`

---

## 1. 七幕完整分镜表（总时长 56 秒）

### Scene 01 · 开场破题：一束白光，折射全能工作台（00:00 – 00:08）
- **展示核心**：品牌定调——Agy Prism Suite 将 Google Antigravity 开发者的全部刚需能力折射进一块合规光学棱镜。
- **Flow 推荐模式**：`Text to Video`（可上传 `assets/logo.svg` 导出的透明 PNG 作为参考元素 Ingredients）
- **中文配音旁白**：
  > 「写代码的时候，配额、速度、上下文、提速工具总是东一个西一个？Agy Prism Suite，把它们统统折射进一块光学棱镜里。」
- **屏幕双语字幕**：
  - 中文：`Agy Prism Suite · Google Antigravity 合规光学全能套件`
  - English：`Agy Prism Suite · Compliant All-in-One Optical Workbench`
- **Google Flow 英文 Prompt（直接复制）**：
  ```text
  A minimalist 3D translucent crystal triangular prism floating weightlessly in a sleek dark obsidian void. A sharp beam of pure white light enters from the left and refracts through the glass facets into three luminous ribbons of cyan, violet, and emerald light. Subtle dashed orbital ring slowly revolving around the prism, crisp volumetric rays, slow push-in dolly shot with gentle rotation. Obsidian dark studio backdrop, crisp optical glass refraction in cyan violet and emerald, minimalist Apple keynote product film aesthetic, smooth cinematic camera motion, 4k photorealistic motion graphics.
  ```

---

### Scene 02 · 合规底线：100% 跑在 Google 官方规则内（00:08 – 00:16）
- **展示核心**：打消安全与封号顾虑——零客户端本体/ASAR 修改、零账号凭据触碰、零私有云端直连、零出站请求篡改，Layer 1 / Layer 2 严格解耦。
- **Flow 推荐模式**：`Frames to Video` —— 将 [`docs/screenshots/compliance-diagnostics.png`](./screenshots/compliance-diagnostics.png) 设为**尾帧或参考图**
- **中文配音旁白**：
  > 「最关键的是：所有功能完全自主原创编写，严格跑在 Google 官方插件规则内——不改客户端本体、不碰账号凭据、不篡改请求，双层解耦随时一键无痕退出。」
- **屏幕双语字幕**：
  - 中文：`严格遵守 Google 官方规则 · 零本体修改 · 零凭据触碰 · 双层解耦`
  - English：`100% Within Google Official Rules · Zero Binary Patch · Dual-Layer Decoupled`
- **Google Flow 英文 Prompt（直接复制）**：
  ```text
  Smooth macro camera glide across a floating dark glass compliance dashboard UI suspended in obsidian space. Five glowing emerald verification badges illuminate sequentially like precision optical lenses locking into place, guarded by a sleek translucent prism energy barrier cleanly separating two architectural layers. Clean shallow depth of field, gentle parallax drift from left to right. Obsidian dark studio backdrop, crisp optical glass refraction in cyan violet and emerald, minimalist Apple keynote product film aesthetic, smooth cinematic camera motion, 4k photorealistic UI motion graphics, no garbled text.
  ```

---

### Scene 03 · 用量统计大盘 & 深浅双主题无缝换肤（00:16 – 00:24）
- **展示核心**：5h / 7d 共享配额双窗口、5 格 KPI、30 天堆叠趋势图、模型速度汇总与 53 周热力图，并展示**暗色星蚀曜石 → 浅色冰川琉璃**的一键流光换肤转场。
- **Flow 推荐模式**：`Frames to Video` —— **首帧**：[`docs/screenshots/dashboard-overview-dark.png`](./screenshots/dashboard-overview-dark.png) → **尾帧**：[`docs/screenshots/dashboard-overview-light.png`](./screenshots/dashboard-overview-light.png)
- **中文配音旁白**：
  > 「打开全局工作台，五小时与七天配额、三十天消耗趋势、五十三周热力图一目了然，还能在十套护眼深浅光学主题间丝滑切换。」
- **屏幕双语字幕**：
  - 中文：`5h/7d 只读配额 · 53 周热力图 · 10 套深浅光学主题自由切换`
  - English：`5h/7d Read-Only Quota · 53-Week Heatmap · 10 Light & Dark Themes`
- **Google Flow 英文 Prompt（直接复制）**：
  ```text
  Sleek angled cinematic camera sweep over a high-density analytics dashboard floating in mid-air. Luminous stacked bar charts and a 53-week activity heatmap gently illuminate, then a clean diagonal refractive prism light wave wipes across the interface, seamlessly transforming the dark obsidian UI into a bright, airy glacier quartz light theme. Crisp reflections, refined depth of field, minimalist Apple keynote product film aesthetic, smooth cinematic camera motion, 4k photorealistic UI motion graphics, no garbled text.
  ```

---

### Scene 04 · 上下文 · 速度统计 · 用量：三大独立遥测弹框与 8 种光学可视化（00:24 – 00:32）
- **展示核心**：聊天窗口右侧胶囊按需呼出的三大独立弹框——① **上下文弹框**（品牌三棱镜液面 + 8 种实时光学可视化 + 面积折线图 + 80% 安全 `/compact` 压缩）② **速度统计弹框**（流式 TPS / 首字 TTFT 平滑折线趋势图）③ **用量与配额弹框**（深/浅双主题 100% 实底不透明）。
- **Flow 推荐模式**：`Frames to Video` —— **首帧**：[`docs/screenshots/telemetry-popovers-dark.png`](./screenshots/telemetry-popovers-dark.png) → **尾帧**：[`docs/screenshots/telemetry-popovers-light.png`](./screenshots/telemetry-popovers-light.png)（也可叠加 [`docs/screenshots/visualizers-and-themes.png`](./screenshots/visualizers-and-themes.png) 作为参考素材）
- **中文配音旁白**：
  > 「聊天时随手点开三个独立弹框：上下文自带八种光学液面与面积走势、速度面板紧盯吐字速率和首字延迟、用量面板直观展示缓存命中与每轮明细。」
- **屏幕双语字幕**：
  - 中文：`三大独立遥测弹框：上下文 8 种光学液面 · 速度 TPS/TTFT · 用量明细`
  - English：`3 Standalone Popovers: 8 Optical Context Visuals · TPS/TTFT Speed · Usage`
- **Google Flow 英文 Prompt（直接复制）**：
  ```text
  Cinematic lateral camera dolly gliding smoothly past three crisp floating opaque telemetry UI popovers arranged side by side. On the left, a glowing crystal prism liquid gauge gently sloshes inside a context monitor with a luminous area chart; in the center, a vibrant teal-to-violet speed curve pulses smoothly; on the right, a minute-level heatmap glows neatly. Halfway through, ambient light brightens smoothly to reveal the crisp light-mode glacier glass finish. Minimalist Apple keynote product film aesthetic, smooth cinematic camera motion, 4k photorealistic UI motion graphics, no garbled text.
  ```

---

### Scene 05 · 118 格元素表选择器 & 原生内嵌 Codex 四档星云思考滑块（00:32 – 00:40）
- **展示核心**：最具仪式感的模型与思考强度操控体验——完整 118 格 Model Lab 元素周期表 + 硼硅烧瓶反应，以及全新嵌入原生模型下拉菜单底部的 **Codex 四档星云流光思考等级滑块**（Low → Medium → High → Extra High 逐档星河加速）。
- **Flow 推荐模式**：`Frames to Video` —— **首帧**：[`docs/screenshots/model-lab-selector.png`](./screenshots/model-lab-selector.png) → **尾帧**：[`docs/screenshots/effort-selector-showcase.png`](./screenshots/effort-selector-showcase.png)
- **中文配音旁白**：
  > 「切模型和调思考深度也可以极具手感：长按呼出一百一十八格元素周期表，原生模型菜单底部还无缝嵌入了四档星云流光思考滑块，拉到极高档瞬间点亮星河。」
- **屏幕双语字幕**：
  - 中文：`118 格 Model Lab 元素表选择器 · 原生菜单内嵌四档星云思考滑块`
  - English：`118-Element Model Lab Picker · Inline 4-Tier Codex Nebula Effort Slider`
- **Google Flow 英文 Prompt（直接复制）**：
  ```text
  Dynamic macro push-in over a glowing 118-element periodic table UI panel where luminous cyan and violet tiles ripple in response to selection, with a sleek borosilicate glass flask bubbling gently at the bottom left. The camera glides seamlessly into a close-up of a sleek horizontal thinking-effort slider bar embedded inside a solid model dropdown menu; as the glowing white thumb slides right from Low to Extra High, swirling cyan-to-violet aurora streams and tiny stardust particles visibly accelerate inside the luminous track. Obsidian dark studio backdrop, minimalist Apple keynote product film aesthetic, 4k photorealistic UI motion graphics, no garbled text.
  ```

---

### Scene 06 · 8 种互动萌宠实时粒子特效 + 底层效率三件套（00:40 – 00:48）
- **展示核心**：8 只萌宠最多 3 只同屏互动（完成任务放棱镜礼花烟花、高速流式冲浪、双宠抛接荧光星光球、压缩释放薄荷净化泡泡、官方 Flash 小模型快捷问答），叠加底层三合一官方 Hooks、5 合 1 编码提速与全局多语言/双区右键。
- **Flow 推荐模式**：`Frames to Video` —— 将 [`docs/screenshots/mascot-fx-showcase.png`](./screenshots/mascot-fx-showcase.png) 设为**首帧 / 主参考图**
- **中文配音旁白**：
  > 「八只桌面萌宠最多三只同屏陪你写代码，任务完成自动绽放棱镜烟花，还能抛光球、总结进度；底层更有五合一提速工具、自动起名和全局多语言为你护航。」
- **屏幕双语字幕**：
  - 中文：`8 宠实时烟花与流式特效 · 5 合 1 编码提速 · 三合一 Hooks · 全局多语言`
  - English：`8 Animated Mascots with Fireworks & Stream FX · 5-in-1 Fast Suite · Hooks · i18n`
- **Google Flow 英文 Prompt（直接复制）**：
  ```text
  Playful yet refined motion graphics showcase in an obsidian glass workspace. Adorable minimalist glowing holographic mini-mascots — a crystal prism sprite, a glowing star-fox, and a tiny aurora dragon — bounce happily along a clean dark glass composer bar as tiny multicolored prism fireworks and shimmering starlight sparks burst gently above them, while another pair playfully tosses a glowing cyan light orb across the frame. Sleek translucent efficiency badges orbit softly in the background. Minimalist Apple keynote product film aesthetic, smooth lively animation, 4k photorealistic UI motion graphics, no garbled text.
  ```

---

### Scene 07 · 开源致谢收尾：MIT 最宽松协议 · 致敬社区 · 欢迎 Star（00:48 – 00:56）
- **展示核心**：强调最宽松 MIT License、向 5 个启发本项目的开源社区仓库致谢，优雅收敛回品牌三棱镜定格。
- **Flow 推荐模式**：`Text to Video`（搭配 `assets/logo.svg` 作为结尾定格元素）
- **中文配音旁白**：
  > 「Agy Prism Suite 采用最宽松的 MIT 协议完全开源，诚挚致谢启发我们的五位社区项目作者。现在就安装体验，开启你的光学工作台吧！」
- **屏幕双语字幕**：
  - 中文：`Agy Prism Suite · MIT License 开源 · 致谢社区 · 欢迎 Star & PR`
  - English：`Agy Prism Suite · MIT License · Thanks to the Open-Source Community`
- **Google Flow 英文 Prompt（直接复制）**：
  ```text
  Slow graceful pull-back shot as floating dark and light glass UI panels fold effortlessly and converge back into a single radiant translucent crystal triangular prism centered in deep obsidian space. Three crisp spectrum beams of cyan, violet, and emerald shimmer softly outward from the prism, leaving an iconic calm halo glow with generous clean negative space below for end-screen title cards. Obsidian dark studio backdrop, minimalist Apple keynote product film outro aesthetic, ultra-smooth cinematic finish, 4k.
  ```

---

## 2. Google Flow 实操导入与合成清单

| 幕次 | 建议上传至 Flow 的脱敏参考素材（位于 `docs/screenshots/`） | 推荐模式 |
| :---: | :--- | :--- |
| Scene 01 | `assets/logo.svg`（导出透明 PNG） | `Text to Video` / `Ingredients` |
| Scene 02 | `compliance-diagnostics.png` | `Frames to Video`（尾帧） |
| Scene 03 | 首帧 `dashboard-overview-dark.png` → 尾帧 `dashboard-overview-light.png` | `Frames to Video`（暗→浅流光转场） |
| Scene 04 | 首帧 `telemetry-popovers-dark.png` → 尾帧 `telemetry-popovers-light.png`（可选附图 `visualizers-and-themes.png`） | `Frames to Video`（三大弹框暗→浅） |
| Scene 05 | 首帧 `model-lab-selector.png` → 尾帧 `effort-selector-showcase.png` | `Frames to Video`（周期表→思考滑块） |
| Scene 06 | `mascot-fx-showcase.png`（可选附图 `settings-center.png`） | `Frames to Video`（萌宠特效舞台） |
| Scene 07 | `assets/logo.svg`（导出透明 PNG） | `Text to Video`（品牌定格） |

### 后期成片与嵌入 README 小贴士
1. 在 Flow Scenebuilder（或剪映 / CapCut）将 7 段 8 秒镜头以 `0.3s` 叠化（Cross Dissolve）顺接；
2. 叠加对应幕次的中英双语字幕与配音旁白（背景轻电子乐压在 `-18 dB` 左右）；
3. 导出 1080p MP4（控制体积 `< 10MB`），拖入 GitHub 仓库任意 Issue 编辑框获取永久托管链接 `https://github.com/user-attachments/assets/...`，再粘到 `README.md` 与 `README_EN.md` 顶部即可在 GitHub 原生播放。
