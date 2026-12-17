<div align="center">
  <img src="./assets/logo.svg" width="96" height="96" alt="Agy Prism Suite Logo" />
  <h1>Agy Prism Suite</h1>
  <p><strong>A Compliant, Dual-Layer All-in-One Optical Prism Workbench, Safety Guardrail &amp; Acceleration Suite for Google Antigravity</strong></p>
  <p><em>合规、双层解耦的 Google Antigravity 全能光学工作台、安全护栏与提速插件套件</em></p>

  <p>
    <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/Version-v0.5.3-0ea5e9.svg?style=flat-square" alt="Version: v0.5.3" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-2dd4bf.svg?style=flat-square" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13.0-339933.svg?style=flat-square&logo=node.js&logoColor=white" alt="Node.js >= 22.13.0" />
    <img src="https://img.shields.io/badge/Antigravity-Official%20Plugin%20Spec-38bdf8.svg?style=flat-square" alt="Antigravity Official Plugin" />
    <img src="https://img.shields.io/badge/Compliance-Zero%20Binary%20Patch-10b981.svg?style=flat-square" alt="Zero Binary Patch" />
    <img src="https://img.shields.io/badge/Themes-21%20Light%20%26%20Dark-a78bfa.svg?style=flat-square" alt="21 Light & Dark Themes" />
    <img src="https://img.shields.io/badge/i18n-EN%20%7C%20简%20%7C%20繁%20%2B%20Custom-8b5cf6.svg?style=flat-square" alt="i18n" />
  </p>

  <p>
    <a href="./README.md">简体中文</a> · <strong>English</strong> · <a href="./CHANGELOG.md">Changelog</a>
  </p>

  <p>
    <a href="#whats-new">What's New (v0.4.0)</a> ·
    <a href="#demo-video">Demo Video</a> ·
    <a href="#compliance">Compliance</a> ·
    <a href="#screenshots">20 Screenshots</a> ·
    <a href="#features">Features</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#quick-start">Quick Start</a> ·
    <a href="#development">Development</a> ·
    <a href="#contributing">Contributing</a> ·
    <a href="#acknowledgements">Acknowledgements</a> ·
    <a href="#license">License</a>
  </p>
</div>

---

## 🌐 Overview

**Agy Prism Suite (`v0.4.0`)** is an independently built, dual-layer all-in-one productivity plugin suite for **Google Antigravity**. Operating strictly within Google Antigravity's official plugin boundaries, it unifies **5h/7d quota monitoring, 53-week read-only SQLite usage analytics & Burn Audit diagnostics, live TPS/TTFT speed diagnostics, 9 optical context visualizers (including 3D Four-Point Star), a 118-element Model Lab picker, an inline Codex Nebula thinking-effort slider inside the native model menu, 4 standalone telemetry popovers (with Context X-Ray, per-model Cache TTL countdowns, dual-column session breakdown & Subagent attribution), 4-in-1 official Hooks (including deterministic `PreToolUse` safety guardrails & background auto-titling), managed `INK-Q/agy-fast v0.3.3` coding acceleration, the Phase 12 Workspace & Input Efficiency Suite, `<20ms` Antigravity CLI optical StatusLine HUD, full/sanitized config backup & safe storage cleaner, built-in dual-channel one-click self-updater, 21 light/dark & minimalist flat themes, 9 animated desktop mascots with real streaming quick chat, and extensible i18n** — all with **zero external runtime dependencies**.

> **中文简介**：**Agy Prism Suite（`v0.4.0`）** 是严格遵守 Google Antigravity 官方规则的双层解耦全能插件套件，涵盖 5h/7d 配额与 53 周用量统计、烧额体检大盘（Burn Audit）、9 种光学上下文可视化、118 格元素表选择器、原生内嵌四档星云思考滑块、四合一官方 Hooks（含 `PreToolUse` 安全闸门与自动命名）、`agy-fast v0.3.3` 5 合 1 提速、Phase 12 空间与输入效率套件、CLI `<20ms` 光学 HUD、双通道一键自更新、21 套深浅与极简扁平主题、9 种互动萌宠及多语言引擎。完整中文文档见 [README.md](./README.md)。

---

<a id="whats-new"></a>

## 🆕 What's New in v0.4.0 ([Full Changelog](./CHANGELOG.md))

Release `v0.4.0` brings together the complete **Phase 6 – Phase 12** engineering milestones plus a **built-in dual-channel updater & release pipeline**:

| Area | Highlights |
| :--- | :--- |
| **🔄 Built-In One-Click Updater & OSS Links** | Check for updates and upgrade directly from Settings across **Stable (GitHub Release, default)** and **Dev (`main` branch)** channels with inline release notes preview. Automatically selects safe Git fast-forward or SHA-256 verified atomic replacement; includes `npm run release` & GitHub Actions automated Release workflow. |
| **✦ 3D Four-Point Star Mascot & Visualizer** | Expands desktop mascots to **9 species** (adding the 3D amethyst `quad-star` sprite, up to 6 on-screen + 36 interactive scripts) with **zero-token pre-warmed real-time streaming chat**; expands optical context visualizers to **9 styles** (adding the 3D faceted `star` crystal); adds 10-preset breathing **Aurora composer edge waves** with custom color stops. |
| **🔥 Burn Audit & Dual-Track Context Redlines** | New **Burn Audit** dashboard on Overview: 4×/ACP risk checks, 5-tier context waterline buckets, Swarm/Subagent idle baseline scan, API vs. edit error separation, Top-5 heavy sessions & actionable cost-saving tips. Context Popover adds **200K absolute + 80% relative dual redlines**, 0-token long-loop cache warnings, **Context X-Ray**, and live per-model **Cache TTL** countdowns. |
| **🗂️ Phase 12 Workspace & Input Suite** | Shadow DOM isolated power-user workflow: **`⌘⇧K` Quick Switcher & Multi-Level Project Folder Tree** with 5-state pulse badges, **File Quick Look** (syntax highlight, symbol outline, Markdown/JSON, live Git Diff & IDE line jump), **Draft Vault** (secret redaction + auto-recovery), **Prompt Queue**, **Quote Tray**, and **`;;` Prompt Snippets**. |
| **🛡️ PreToolUse Gate, WAL Undo & CLI HUD** | Adds the 4th official Hook **`PreToolUse`** (sensitive file gate, dangerous command review, whole-file rewrite guard, read-only command allowlist & compaction anchors), passive line-level **WAL Undo** snapshots, multi-channel **Webhook notifications** (Feishu / WeCom / DingTalk / Slack / Discord), and one-click **`<20ms` Antigravity CLI StatusLine HUD**. |
| **🎛️ ADG Settings Center & Cross-Platform Hardening** | Rebuilt Settings Center with **8 sidebar sections, live `/` search, and 4 one-click Scene Presets** (*Observe / Eco / Focus / Prism*); adds full/sanitized config backup & local archive restore, Conflict Doctor & Skills footprint audit, safe 6-category Storage Cleaner, **`agy-fast v0.3.3`** sync, and full **macOS / Windows (`windowsHide: true`) / Linux / WSL2 / Remote SSH** hardening. |
| **🌿 Antigravity v2.39 Fork & Git Worktree Native Support** | Read-only Fork lineage parser with dual-track deduplication preventing double billing; Git Worktree auto-merging into main repo, side-by-side main-repo diffing & orphan Worktree audit/cleanup; Sidebar Folder Tree adds **indented Fork & `/btw` lineage sub-rows, auto-inherited folder/tags on new Forks, top-insert folders, expand/collapse all, official permanent deletion, `Ctrl/Shift` multi-select folder move, FIFO anti-jump ordering & one-click clear unread**; Dashboard adds **same-origin Fork multi-branch comparison (Net Own vs. Incl. Inherited)** and official **`aux_pane` side-pane reuse**; delta-aware Fork auto-naming & Worktree-safe post-compact path remapping. |
| **💎 OKLCH Optical Craft & Performance Motion Engine** | Introduces **5-tier OKLCH optical surfaces**, adaptive **Titanium Mono (`mono`)**, 3 concentric corner tiers, 4 ambient glow intensities & full host CSS token bridging; hot-swappable **Smoked Obsidian pure-CSS polish layer** (3 bubble styles incl. prism mask-cut rim, anti-double-frame, backlit keycap approve, static blue noise, zero host blur); pre-compiled physics springs (`linear(...)`) + radial `startViewTransition`, **5-stage `CSS.highlights` streaming ink fade**, compliant **Ambient Wallpaper layer (`Alt+Shift+V` peek) + Ghost Transparency live tuning**, `source-atop` mascot rim reflection, build-time `:is()` flattening & top-level `:has()` gate, `DomBus` / 15s Canvas VRAM reclamation, `routedModel` (`⚡`) badge, opt-in critical auto `/compact` guard, and cross-restart redacted draft recovery + composer branch pill. |

---

<a id="demo-video"></a>

### 🎬 Product Showcase Video (54s · 7-Scene Walkthrough)

https://github.com/user-attachments/assets/222dd29a-1db7-4c14-a524-e68b9ab105e9

<p align="center">
  <sub>Generated with Google Flow (Omni 1.2 Flash) from fully sanitized demo frames · Bilingual subtitles &amp; ambient audio · Storyboard &amp; prompts in <a href="./docs/VIDEO_STORYBOARD_FLOW.md">docs/VIDEO_STORYBOARD_FLOW.md</a></sub>
</p>

---

<a id="compliance"></a>

## 🛡️ Strict Compliance & Safety Boundaries

> [!IMPORTANT]
> **Every feature and modification operates strictly within Google Antigravity's official rules and extension boundaries.**
> This project enforces a quadruple guarantee: **Original From-Scratch Implementation + Automated Static Compliance Gate + 949 Automated Regression Tests + Official Strict Manifest Validation**.

| Compliance Dimension | Enforced Boundaries & Implementation | Automated Check |
| :--- | :--- | :--- |
| **Zero Host Binary / ASAR Patching** | Never unpacks, patches, or repacks `app.asar`; never applies binary patches (`.gopclntab` / `embed.FS`) or macOS `codesign --force`. All core capabilities integrate via official `plugin.json`, `mcp_config.json`, `hooks.json`, `rules/AGENTS.md`, and MCP Apps APIs. | `npm run test:compliance` |
| **Zero Credential Access & Private Cloud Calls** | Never reads or modifies OS Keychain or `state.vscdb` OAuth tokens; never contacts private cloud endpoints like `cloudcode-pa.googleapis.com` or `v1internal:`. Quota polling connects solely to the local read-only `LanguageServerService`. | `npm run test:compliance` |
| **Zero Outbound Payload Tampering** | Never intercepts or alters `SendUserCascadeMessage` payloads or `checkpointConfig` fields. Background auto-titling and mascot quick Q&A run strictly through the official sandboxed `agy` CLI. | `npm run test:compliance` |
| **Read-Only Storage & Secret Redaction** | Usage analytics and Burn Audit read local databases strictly read-only via Node.js built-in `node:sqlite`. Hooks, Draft Vault, sanitized backups, and Storage Cleaner enforce workspace path cages, allowlists, symlink blocking, and automatic secret redaction. | 949 Tests + Static Scan |
| **Dual-Layer Decoupling (Layer 2 Off by Default)** | The optional desktop UI layer (Layer 2 Sidecar) is **disabled by default**, physically isolated in Shadow DOM, and creates no wrapper `.app`. Gentle relaunch includes a loop-breaker fuse; disabling or running `npm run cdp:remove` leaves zero residue and zero impact on Layer 1. | `npm run validate` |
| **Permissive MIT & Explicit User-Triggered Updates** | All core modules are written independently from scratch under **MIT License**, with automated static scans blocking GPL-3.0 contamination. By default, only lightweight read-only version checks run every 6 hours (can be toggled off for zero network traffic); zero silent downloads or overwrites — all self-updates and upstream syncs are strictly user-initiated and SHA-256 verified. | `tests/compliance-gate.test.mjs` |

---

<a id="screenshots"></a>

## 📸 Full-Scene Screenshots (20 × 2× Retina · Fully Sanitized Demo Data)

> All **20** 2× Retina previews below are rendered directly from **`v0.4.0` production UI code** with completely sanitized open-source demo data. Hero dashboards and telemetry popovers automatically adapt to your GitHub light/dark theme.

### 1. Global Usage Analytics · Light & Dark Themes (5h/7d Quota + KPIs + 30-Day Trends + Speed + 53-Week Heatmap)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dashboard-overview-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/dashboard-overview-light.png" />
  <img src="./docs/screenshots/dashboard-overview-dark.png" alt="Agy Prism Suite Global Usage Dashboard (Dark & Light Themes)" width="100%" />
</picture>

<p align="center">
  <sub>Auto-adapts to GitHub theme · Direct views: <a href="./docs/screenshots/dashboard-overview-dark.png">Eclipse Obsidian (Dark)</a> · <a href="./docs/screenshots/dashboard-overview-light.png">Glacier Quartz (Light)</a></sub>
</p>

### 2. Burn Audit Diagnostic Dashboard (4× Check + 5-Tier Context Waterline Buckets + Top-5 Heavy Sessions & Tips)

<img src="./docs/screenshots/burn-audit-report.png" alt="Burn Audit Diagnostic Dashboard" width="100%" />

<p align="center">
  <sub>Read-only cross-session SQLite audit: pinpoints >200K cache reread share, separates real API errors from edit retries, checks 4× Custom Agent risk, and surfaces actionable cost-saving advice</sub>
</p>

### 3. Four Standalone Telemetry Popovers · Light & Dark Themes (Context + Speed + Usage Dual-Column + Tasks)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/telemetry-popovers-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/telemetry-popovers-light.png" />
  <img src="./docs/screenshots/telemetry-popovers-dark.png" alt="4 Standalone Telemetry Popovers: Context, Speed, Usage & Tasks" width="100%" />
</picture>

<p align="center">
  <sub>100% Opaque Solid Surfaces · Shadow DOM Isolated · Features Four-Point Star waterline, 200K redline, Context X-Ray, live Cache TTL countdown, dual-column session anatomy &amp; Subagent attribution · Direct views: <a href="./docs/screenshots/telemetry-popovers-dark.png">Dark Quad</a> · <a href="./docs/screenshots/telemetry-popovers-light.png">Light Quad</a></sub>
</p>

### 4. Model Lab · Inline Codex Effort Slider · 9 Animated Mascots & Aurora Waves · 9 Visualizers & 21 Themes

| 118-Element Model Lab Default Model Workbench (with Status Card & Flask) | Inline Native Menu · 4-Tier Codex Nebula Effort Slider & Hold-to-Lab |
| :---: | :---: |
| <img src="./docs/screenshots/model-lab-selector.png" alt="118-Element Model Lab Periodic Table & Default Model Workbench" width="100%" /> | <img src="./docs/screenshots/effort-selector-showcase.png" alt="Inline 4-Tier Codex Nebula Effort Slider and Long-Press Charge FX" width="100%" /> |
| **9 Interactive Desktop Mascots (incl. 3D Quad Star) · Streaming Chat · Aurora FX** | **9 Optical Context Visualizers (incl. 3D Star) & 21 Light/Dark/Flat Themes** |
| <img src="./docs/screenshots/mascot-fx-showcase.png" alt="9 Interactive Desktop Mascots, 6-Pet Fireworks Stage, Streaming Chat & Aurora Waves" width="100%" /> | <img src="./docs/screenshots/visualizers-and-themes.png" alt="9 Optical Context Visualizers and 21 Light, Dark & Minimalist Flat Themes" width="100%" /> |

### 5. Phase 12 Workspace & Input Efficiency Suite + Antigravity CLI `<20ms` Optical StatusLine HUD

| Workspace Suite: `⌘⇧K` Switcher · Folder Tree · File Quick Look & Diff · Menus | Input Efficiency Suite: Draft Vault · Quote Tray · `;;` Snippets · Prompt Queue |
| :---: | :---: |
| <img src="./docs/screenshots/workspace-ux-suite.png" alt="Phase 12 Workspace Navigation, Quick Look & Context Menus Suite" width="100%" /> | <img src="./docs/screenshots/input-efficiency-suite.png" alt="Phase 12 Input Efficiency Suite: Draft Vault, Quote Tray, Snippets & Queue" width="100%" /> |

<img src="./docs/screenshots/cli-statusline-hud.png" alt="Antigravity CLI Native 24-bit TrueColor Optical StatusLine HUD" width="100%" />

<p align="center">
  <sub>Antigravity CLI (<code>agy</code>) native <code>&lt;20ms</code> optical StatusLine HUD showing healthy cyan, 200K amber warning, ≥80% coral alert, plus Compact and ASCII compatibility modes</sub>
</p>

### 6. Rebuilt ADG Settings Center Gallery (All 8 Sections · Live `/` Search · Updater · Backup · Diagnostics)

| ① Settings Home: Status Strip · 4 Scene Presets · Module Grid · v0.4.0 Updater | ② Appearance & i18n: Aurora Theme · 21 Theme Swatches · Breathing Waves |
| :---: | :---: |
| <img src="./docs/screenshots/settings-center.png" alt="Settings Home: Scene Presets, Modules & v0.4.0 One-Click Updater" width="100%" /> | <img src="./docs/screenshots/settings-appearance-aurora.png" alt="Appearance Settings: Aurora Theme, 21 Swatches & i18n Packs" width="100%" /> |
| **③ Desktop Drawers: 9-Pet Roster & Chat · Space Navigation · Input Suite** | **④ Clean-Room Auto-Title Engine: Model/Effort · 6 Presets · Live Previews** |
| <img src="./docs/screenshots/settings-desktop-drawers.png" alt="Desktop Enhancement Unified Drawers: 9 Mascots, Space & Input Suites" width="100%" /> | <img src="./docs/screenshots/settings-autotitle.png" alt="Clean-Room Auto-Title Engine Settings & Style Previews" width="100%" /> |
| **⑤ `agy-fast v0.3.3` 5-in-1 Acceleration: 6/6 Toggles & Benchmark Dashboard** | **⑥ Config Backup & Restore: Full/Sanitized Export · Local Archives List** |
| <img src="./docs/screenshots/settings-fast-benchmark.png" alt="agy-fast Acceleration Toggles and Visual Benchmark Dashboard" width="100%" /> | <img src="./docs/screenshots/settings-backup-storage.png" alt="Config Backup Export, Paste Import & Local Archive Restoration" width="100%" /> |
| **⑦ Core Workflow & Guardrails: `PreToolUse` Gate · Redlines · WAL · CLI HUD** | **⑧ Compliance & Diagnostics: 5 Redlines · Conflicts · Platform · Storage Cleaner** |
| <img src="./docs/screenshots/settings-core-guardrails.png" alt="Core Workflow, Safety Guardrails, Allowlist, Webhooks & CLI HUD" width="100%" /> | <img src="./docs/screenshots/compliance-diagnostics.png" alt="5-Point Compliance Self-Check, Conflict Doctor, Platform & Storage Cleaner" width="100%" /> |

---

<a id="features"></a>

## ✨ Detailed Features

### 1. Layer 1: Strict Official Core Layer (Enabled by Default, Zero Risk)

#### 📊 Quota Monitoring, Multi-Dimensional Usage & Burn Audit Dashboard (MCP App)
Launched via the official global entrypoint `open_prism_dashboard` as a single-file self-contained optical workbench (CSP-compliant, zero runtime dependencies):

- **5h / 7d Dual-Window Quota Monitor (5h First, 7d Second)**: Polls local read-only `GetUserStatus` / `RetrieveUserQuotaSummary` RPCs with a 7-state quota state machine, live reset countdowns, hourly burn rate, and exhaustion ETA projections.
- **5-in-1 High-Density KPI Strip & Interactive Trends**: Summarizes Total Tokens, Requests, Estimated Cost, Prompt Cache Hit Rate (with estimated cache savings), and Avg Streaming TPS across **Today / 7d / 30d / All**, with stacked bar/line trends broken down by Model, Provider, and Desktop vs. CLI.
- **Burn Audit Diagnostic Dashboard**: One-click read-only local audit inspecting 4×/ACP amplification risk, 5-tier context waterline token share, Main / Subagent / Swarm / CLI source breakdown, thinking-effort distribution, real API error vs. tool-edit separation, Top-5 heaviest sessions, and concrete optimization tips.
- **Sortable Model Speed Diagnostics & Gapless 53-Week Heatmap**: Compare Avg TPS, Peak TPS, TTFT, and cache hit rates per model alongside a trimmed gapless 53-week heatmap and searchable request logs.

#### 🧪 118-Element Model Lab Picker (Default Model Workbench)
- Syncs live host model lists onto a full 118-element Periodic Table (including Lanthanides & Actinides), paired with a full-width Default Model status card, upgraded **Codex Nebula effort slider**, live animated borosilicate flask waves, and an overload easter egg to persist your preferred default model & effort for every new blank chat.

#### 🪝 4-in-1 Official Hooks & Deterministic Safety Guardrails (`hooks.json`)
- **`SessionStart` (Workspace Snapshot)**: Injects git branch/status, recent commits, and a two-level directory tree at session start to cut cold-start exploration turns.
- **`PreInvocation` (Post-Compaction Rehydration & 0-Token Loop Guard)**: Restores relevant workspace file summaries and custom **compaction anchor rules** after `/compact` with workspace allowlists, symlink checks, and automatic secret redaction; also detects 0-token long-loop cache reread storms and retry storms.
- **`PreToolUse` (Deterministic Safety Gate & Passive WAL Undo)**:
  - Guards sensitive file access, dangerous shell commands, large reads, and whole-file rewrites (configurable line threshold);
  - Supports customizable **Read-Only Command Allowlist** presets (`git_read`, `fs_read`, `test_check`) plus custom prefixes;
  - Captures lightweight line-level **WAL Snapshots** inside a path cage before edits for diff inspection and safe rollback.
- **`Stop` (Clean-Room Background Auto-Title Engine & Multi-Channel Notifications)**:
  - Runs non-blocking in the background (`windowsHide: true` on Windows) via official `agy` CLI + `ConversationService`, featuring configurable model, 4 thinking effort levels, **6 built-in style presets**, **custom prompts**, manual-rename auto-lock protection, sibling deduplication, and standalone usage metrics;
  - Dispatches OS notifications, sound alerts, and one-way redacted **Webhooks** (Feishu, WeCom, DingTalk, Slack, Discord, generic) on completion, errors, approval waits, stalls, or low quota.

#### ⚡ 5-in-1 Coding Acceleration Suite (Managed Upstream `INK-Q/agy-fast v0.3.3`)
- Bundles [`INK-Q/agy-fast`](https://github.com/INK-Q/agy-fast) (MIT) cleanly isolated under `vendor/agy-fast/` as an eager-loaded MCP server `agy-prism-suite_fast`: `batch_search`, `apply_edits`, `quick_outline`, `read_slices`, and `run_checks`.
- Includes master & per-tool toggles (6/6), `eager` / `lazy` loading mode switch, an in-app **visual acceleration benchmark dashboard** (cache ring, time breakdown, tool distribution, health diagnostics, with-vs-without table), and conflict-free manual atomic sync (`npm run sync:agy-fast:check` / `npm run sync:agy-fast`).

#### 📟 `<20ms` Antigravity CLI Optical StatusLine HUD
- Pure Node standard-library implementation (`dist/cli-statusline.mjs`) consuming CLI stdin JSON and local `quota-latest.json` in `<20ms`, supporting `prism` (24-bit TrueColor), `compact`, and `ascii` modes with one-click wiring in Settings.

#### 🎛️ ADG Settings Center, Self-Updater, Config Backup, Storage Cleaner & Localization
- **8 Sidebar Sections + Live `/` Search + 4 Scene Presets** (*Observe / Eco / Focus / Prism*).
- **Built-In One-Click Updater**: Explicit user-triggered dual-channel (`release` / `main`) check with inline changelog preview, automatic Git fast-forward vs. SHA-256 atomic runtime archive swap, plus direct GitHub repository/Releases/Issues links.
- **Full / Sanitized Config Backup & Local Archive Restore**: Export and restore settings, snippets, folder taxonomy rules, and custom locale packs (sanitized mode strips webhooks/secrets).
- **Conflict Doctor, Platform Diagnostics & Safe Storage Cleaner**: Detects overlapping plugins, audits Skills & idle subagent token baselines, diagnoses macOS / Windows / Linux / WSL2 / Remote SSH environments, and safely cleans 6 whitelisted cache categories.
- **Extensible Localization Engine**: Built-in **Simplified Chinese (`zh-CN`)**, **Traditional Chinese (`zh-TW`)**, and **English (`en`)** packs plus zero-compile external JSON locale packs (`${PLUGIN_DATA}/locales/<code>.json`, reserved slots for `ja`, `ko`, `de`, `fr`, `es`).

---

### 2. Layer 2: Optional Decoupled Desktop Enhancement Layer (Off by Default, Shadow DOM Isolated)

Opt-in via **Settings → Desktop & Mascots** (or via a Scene Preset) and powered by an isolated Sidecar (`sidecars/prism-ui/`), with **zero host binary changes**, **no wrapper `.app`**, and **100% opaque solid surfaces** on every popover and menu:

- **4 Standalone Telemetry Popovers (Context / Speed / Usage / Tasks)**:
  - **Context Popover**: **9 continuously animated optical visualizers** (*Brand Prism*, *Glass Vial*, *Liquid Orb*, *Crystal Grid*, *Precision Gauge*, *Spectrum Bars*, *Concentric Rings*, *Refraction Hourglass*, and new **3D Four-Point Star**), unified 3-tier waterline palette, **200K / 80% dual redlines**, **Context X-Ray** pollution breakdown, live per-model **Prompt Cache TTL** countdown, interactive per-turn area chart, safe native `/compact` trigger, and **Smart Handoff** exporter.
  - **Speed Popover**: Avg/Peak TPS, TTFT, text vs. thinking ratio bar, smooth gradient line/bar trend chart, and per-turn speed diagnostic table.
  - **Usage Popover**: 5h/7d quota header + reset countdown, 53-week heatmap, cache-hit filter cards, request log, and new **dual-column session breakdown with Subagent attribution** & model consistency verification.
  - **Task Popover**: Live step progress checklist, active subagent count, and tool execution timeline.
- **Inline Codex Nebula Effort Slider & Long-Press Model Lab**:
  - Embeds a sleek 40px **Codex thinking-effort slider** above `View Usage` inside Antigravity's native model menu (`Low / Medium / High / Extra High`, 16 drifting nebula stars, speed-scaling aurora streams, flicker-free keep-alive).
  - Seamlessly fuses long-press guidance into the native `Select Model ⌘/` tooltip; holding the model button (≥300ms grace period) fills the button with prism energy and opens the 100% opaque 118-element Model Lab without triggering the native menu.
- **9 Interactive Desktop Mascots, Real-Time Streaming Chat & Aurora Composer Waves**:
  - **9 original species** (up to 6 on-screen): *Prism Sprite*, *Quantum Fox*, *Astro Owl*, *Crystal Slime*, *Nebula Cat*, *Cyber Shiba*, *Aurora Dragon*, *Star Bunny*, and new **3D Amethyst Quad Star (`quad-star`)**.
  - **Progress-Synced Performances & 36 Scripts**: Tool-specific particles, 50% halfway jump, 80% sprint, 100% multi-color prism fireworks, ≥75 tok/s turbo surfing, ≥85% emerald cache-hit boost, error comfort hugs, awake-guard during active runs, 36 solo/multi-pet scripts, and click-through anti-obstruction docking.
  - **Zero-Token Pre-Warmed Streaming Quick Chat**: Opens with a warm sandboxed `agy` CLI worker for instant real-time token streaming of session summaries, daily usage briefs, or free Q&A.
  - **Aurora Composer Edge Waves**: Smooth perimeter-hugging breathing aurora waves around the active chat composer with 10 presets & custom multi-stop color editor, TPS-reactive speed, and clean lifecycle handling during pauses/tool gaps.
- **Phase 12 Workspace & Input Efficiency Suite + 21 Themes & Cross-Platform Menus**:
  - **Workspace Navigation**: `⌘⇧K` cross-project Quick Switcher, 5-state sidebar pulse badges, nested project folders & auto-taxonomy rules, plus **File Quick Look** floating modal (multi-tab syntax highlight, outline, Markdown/JSON preview, live Git Diff, Shift+line quoting & external IDE line jump).
  - **Input Efficiency Four-Pack**: **Draft Vault** (cross-thread recovery + secret redaction), **Quote Tray** (multi-snippet line/token chips), **`;;` Prompt Snippets** (fuzzy lookup + dynamic placeholders), and **Prompt Queue** (queue, reorder & dispatch prompts while tasks run).
  - **21 Full-Client Light, Dark & Minimalist Flat Themes**: Balanced **10 light + 10 dark + Follow System** palette with 5 accents, 3 motion levels, DOM Turbo anti-scroll-jump engine, safe `execFile` cross-platform file & chat context menus (`/btw`, code review, auto-title, title lock), and top-center non-blocking grouped Toasts.

---

<a id="architecture"></a>

## 🏗️ Architecture & Project Layout

```mermaid
flowchart LR
  subgraph Host["Google Antigravity Official Host & CLI"]
    UI["Global Entry / Chat Window / Native Model Menu"]
    CLI["Antigravity CLI (agy) StatusLine"]
    LS["Local Read-Only LanguageServer RPC"]
    CS["Official ConversationService"]
    DB[("Local Read-Only SQLite / Transcripts")]
  end

  subgraph L1["Layer 1 · Strict Official Core (Default On)"]
    MCP["dist/mcp-server.mjs<br/>MCP App Workbench + Burn Audit / Backup / Self-Updater"]
    FAST["dist/agy-fast-bridge.mjs<br/>Managed agy-fast v0.3.3 5-in-1 Tools"]
    HOOKS["4-in-1 Official Hooks<br/>SessionStart / PreInvocation / PreToolUse / Stop"]
    HUD["dist/cli-statusline.mjs<br/><20ms Optical CLI StatusLine HUD"]
    DATA[("${PLUGIN_DATA}<br/>settings / backups / wal / locales / audit")]
  end

  subgraph L2["Layer 2 · Optional Decoupled UI (Default Off)"]
    SC["sidecars/prism-ui<br/>dist/cdp-sidecar.mjs"]
    INJ["Shadow DOM Isolated Client<br/>4 Popovers / Effort Slider / Model Lab / 9 Mascots / Aurora / Phase 12 / 21 Themes"]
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
  SC -.Opt-in.-> INJ
  SC <--> DATA
  SC --> LS
  SC --> DB
```

---

<a id="quick-start"></a>

## 🚀 Installation & Quick Start

### Prerequisites
- **Google Antigravity** desktop app **`v2.34.0+`** (required for MCP Apps interactive views & global sidebar entry; plus optional `agy` CLI for manifest validation, auto-enable, background auto-titling, mascot streaming chat, and CLI StatusLine HUD)
- **Node.js `>= 22.13.0`** (uses built-in `node:sqlite` and `node:test`, zero native addons; verify with `node -v`)

---

### Option 1: Send to an Agent for Auto-Install (Recommended)

Send the message below directly to **Antigravity** or any Agent that can run local commands:

```text
Please help me install Agy Prism Suite: https://github.com/superzzz123/agy-prism-suite. Read README_EN.md and docs/INSTALL_AGENT.md first, use the project's unified install script, and prefer an existing Node.js (>= 22.13.0) or Antigravity runtime. Keep all other plugins, account settings, and chat history intact, do not modify the client bundle, and do not force-quit the running client. Verify the installed version, run diagnostics and compliance checks, report the results, and remind me at the end if a reload or restart is needed.
```

See the full step-by-step runbook in [Agent Install Guide](./docs/INSTALL_AGENT.md) (including upgrade and clean uninstall instructions).

<details>
<summary>🔄 More One-Line Agent Prompts (Auto-Upgrade / Clean Uninstall)</summary>

**Auto-Upgrade:**
```text
Please upgrade my installed Agy Prism Suite following docs/INSTALL_AGENT.md: check git status, pull, rebuild, and run compliance validation without force-quitting Antigravity, then report the new version and whether a reload is needed.
```

**Clean Uninstall:**
```text
Please uninstall Agy Prism Suite following docs/INSTALL_AGENT.md: clean up any Layer 2 nodes first, remove the plugin link, keep my other plugins and saved settings intact, and do not force-quit Antigravity.
```

</details>

---

### Option 2: Manual Installation (Step-by-Step CLI)

#### 1. Clone & Build

```bash
# Clone and install dev dependencies (TypeScript & esbuild only; zero runtime deps)
git clone https://github.com/superzzz123/agy-prism-suite.git ~/agy-prism-suite
cd ~/agy-prism-suite
npm install
npm run build
```

#### 2. Install into Antigravity's Plugins Directory

- **Option 2A (Recommended on macOS / Linux / Windows) — Unified Installer**
  Creates a symlink (automatically using an admin-free `junction` on Windows, or falling back to atomic copy if symlink permissions are restricted), enables the plugin via `agy` when available, and triggers a live MCP refresh on a running Antigravity instance:
  ```bash
  npm run install:local
  ```
  > Keeps your checkout linked so future in-app one-click updates or `git pull && npm run build` take effect immediately; refuses to overwrite an unknown non-symlink directory.

- **Option 2B (Standalone Copy, No Symlink) — Atomic Copy Install**
  Stages only runtime-required files into a temporary folder, verifies `dist/` artifacts, and atomically swaps them in (excluding `node_modules/` and large screenshots to avoid partial-copy MCP startup races):
  ```bash
  node scripts/install.mjs --copy
  ```

- **Option 2C (No Clone / No `npm install`) — Runtime Release Archive**
  Download `agy-prism-suite-vX.Y.Z-runtime.tar.gz` (or `.zip`) from [GitHub Releases](https://github.com/superzzz123/agy-prism-suite/releases), verify `SHA256SUMS.txt`, extract to `~/.gemini/config/plugins/agy-prism-suite`, and restart Antigravity.

#### 3. Verify Environment & Compliance (Recommended)

```bash
npm run doctor            # Check Node.js, node:sqlite, agy CLI, build artifacts, mount state, local LS & Prism Suite sidebar entry
npm run test:compliance   # Run static compliance red-line gate
npm run validate          # Run official `agy plugin validate --strict .`
```

#### 4. Enable in Antigravity
1. Open **Customizations / Plugins** in Antigravity and confirm **`Agy Prism Suite`** is enabled.
2. **First-Install Note**: The left-sidebar **`Prism Suite`** entry (which hosts **Settings / Preferences**) is registered dynamically by the `agy-prism-suite_prism` MCP App server. If **`Prism Suite`** does not appear in the sidebar right after your first install, **restart Antigravity once** (or toggle the plugin Off → On in **Customizations → Installed**, or click **Restart** on `agy-prism-suite_prism` in **MCP Servers**).
3. If you previously installed overlapping plugins (`oil-agy-title`, `agy-powertools`, `agy-fast`, `obsidian-prism`), use **Diagnostics → Conflict Doctor** to review overlaps.
4. Open **`Prism Suite`** from the left sidebar to use all Layer 1 features immediately. To enable optional Layer 2 popovers, inline Codex effort slider, Phase 12 Workspace/Input suite, 21 themes, 9 mascots, or host localization, choose a **Scene Preset** on Settings Home or toggle modules in **Settings → Desktop & Mascots**.

---

### Upgrading & Uninstalling

- **Built-In One-Click Upgrade (Recommended)**: Open **`Prism Suite → Settings → Updates & Open Source`**, choose Stable (`release`) or Dev (`main`), click **Check for Updates** to preview release notes, and click **Update Now**.
- **Manual CLI Upgrade (Symlink Install)**:
  ```bash
  cd ~/agy-prism-suite
  git pull && npm install && npm run build && npm run validate
  ```
- **Disable & Clean Layer 2 Only (Keep Layer 1 Intact)**:
  ```bash
  cd ~/agy-prism-suite
  npm run cdp:remove
  ```
- **Complete Uninstall**:
  ```bash
  # 1. Disable Layer 2 and remove any active injected DOM nodes
  cd ~/agy-prism-suite && npm run cdp:remove
  # 2. Remove the plugin symlink or copied directory
  rm -rf ~/.gemini/config/plugins/agy-prism-suite
  # 3. (Optional) Remove persisted settings and local cache
  # rm -rf ~/.gemini/antigravity/plugin_data/agy-prism-suite
  ```

---

<a id="development"></a>

## 🛠️ Development & Debugging

### Script Reference

| Command | Description |
| :--- | :--- |
| `npm run build` | Bundle zero-dependency MCP server, bridge, 4-in-1 hooks, CLI HUD, sidecar, Layer 2 IIFE, and single-file `dist/app.html` |
| `npm run typecheck` | Run strict TypeScript checking (`tsc --noEmit`) |
| `npm test` | Run all 949 Node built-in unit, integration, and compliance tests |
| `npm run test:compliance` | Run the static compliance red-line gate across `src/`, `scripts/`, `vendor/`, and `plugin.json` |
| `npm run validate` | Run official `agy plugin validate --strict .` |
| `npm run install:local` | Create/update local symlink to `~/.gemini/config/plugins/agy-prism-suite` |
| `npm run doctor` | Diagnose Node version, `node:sqlite`, `agy` CLI, build artifacts, symlink, and local RPC |
| `npm run cdp:remove` | Disable Layer 2 in settings and cleanly remove injected DOM nodes from active windows |
| `npm run sync:agy-fast:check` | Read-only check for newer upstream `INK-Q/agy-fast` releases |
| `npm run sync:agy-fast` | Fetch, smoke-test, and atomically sync upstream into `vendor/agy-fast/` & `rules/AGENTS.md` |
| `npm run fast:benchmark -- analyze --local --recent 10` | Offline acceleration benchmark on your recent 10 sessions |
| `npm run changelog:check` | Validate `CHANGELOG.md` structure and `[Unreleased]` update entries |
| `npm run changelog:draft` | Generate categorized release-note drafts from recent Git commits |
| `npm run release:pack` | Pack runtime-only archives (`.tar.gz`, `.zip`, `SHA256SUMS.txt`, `RELEASE_NOTES.md`) into `release/` |
| `npm run release -- <version>` | Bump version across manifests, archive `CHANGELOG.md`, build, test, and pack release artifacts (pushing a `v*.*.*` tag triggers GitHub Actions Release) |

### Debugging Tips

- **Fast Edit-Test Loop**: Because `install:local` links directly to your working tree, run `npm run typecheck && npm run build && npm test` after changes and reload the plugin/workbench in Antigravity.
- **Runtime Data & Logs (`${PLUGIN_DATA}`)**: Located by default at `~/.gemini/antigravity/plugin_data/agy-prism-suite/`:
  - `settings.json` / `backups/` / `wal/` / `locales/` — persisted configuration, archives, WAL snapshots, and custom language packs
  - `hook-audit.jsonl` / `auto-title-stats.json` — Hook execution trail & auto-title ledger
  - `layer2-status.json` / `cdp-relaunch-guard.json` / `cdp-relaunch.log` — Layer 2 connection state & relaunch fuse logs
- **Local Hook & CLI HUD Testing**: Pipe a mock JSON payload directly into any built entry, e.g.:
  ```bash
  echo '{"cwd":"."}' | node ./dist/hook-session-start.mjs
  echo '{"model":"Gemini 4 Neon","context_window":{"used_tokens":108000,"max_tokens":256000,"used_percentage":42}}' | node ./dist/cli-statusline.mjs
  ```
- **Manual Debug Port Launch (macOS example)**:
  ```bash
  open -n -a "Antigravity" --args --remote-debugging-port=0
  ```

---

<a id="contributing"></a>

## 🤝 Contributing

Contributions are warmly welcome! Whether you want to add new language packs (`ja`, `ko`, `de`, `fr`, `es`), craft new optical themes, visualizations, or mascot scripts, improve Windows/Linux/WSL2 support, or fix bugs:

1. Fork this repository and create a descriptive branch (`feat/...` or `fix/...`).
2. Read [DESIGN.md](./DESIGN.md), [docs/RELEASE_GUIDE.md](./docs/RELEASE_GUIDE.md), and `tests/compliance-gate.test.mjs` to understand our Layer 1 / Layer 2 decoupling boundaries.
3. Keep runtime dependencies at zero, add matching `node:test` coverage, and log user-facing changes under `## [Unreleased]` in `CHANGELOG.md`.
4. Ensure the full verification gate passes before opening a Pull Request:
   ```bash
   npm run typecheck && npm run build && npm test && npm run validate && npm run changelog:check
   ```

**Non-Negotiable Compliance Rules for PRs**:
- No `app.asar` patching, binary patching, or code re-signing.
- No reading OS Keychain / `state.vscdb` OAuth tokens or calling private cloud APIs.
- No tampering with outbound model inference payloads.
- No GPL / AGPL or MIT-incompatible code.

---

<a id="acknowledgements"></a>

## 🙏 Acknowledgements & Inspiration

**Agy Prism Suite** stands on the shoulders of the vibrant Antigravity open-source community. We sincerely thank the authors and contributors of the following projects whose ideas and engineering craft inspired this suite (in no particular order):

| Project | Inspired Concepts & Appreciation | Integration Approach |
| :--- | :--- | :--- |
| **[oil-oil/oil-agy-title](https://github.com/oil-oil/oil-agy-title)** | Inspired the non-blocking `Stop`-hook auto-titling workflow, manual-rename protection, and sibling deduplication behind our independently written configurable auto-title engine. | Independently written from scratch |
| **[WhiteBr1ck/agy-powertools](https://github.com/WhiteBr1ck/agy-powertools)** | Inspired the desktop power-user toolkit ergonomics — inline composer telemetry capsules, cross-platform file & chat context menus, and slash-command productivity shortcuts. | Independently written from scratch |
| **[INK-Q/agy-fast](https://github.com/INK-Q/agy-fast)** | Powers the managed 5-in-1 eager MCP coding acceleration toolset (`batch_search`, `apply_edits`, `quick_outline`, `read_slices`, `run_checks`), `SessionStart` snapshots, and latency-hygiene benchmarks. | Vendored under MIT in `vendor/agy-fast/` (currently `v0.3.3`) with original `LICENSE` preserved & manual atomic sync |
| **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** | Inspired the optical prism visual aesthetic, glass fluid-vial telemetry concept, and periodic-table interaction design behind our optical themes, 9 context visualizers, and 118-element Model Lab. | Independently written from scratch |
| **[elviscjn-cjn/antigravity-context-viewer](https://github.com/elviscjn-cjn/antigravity-context-viewer)** | Inspired the transparent local context-window inspection paradigm — breaking down token composition, cache hit rates, TPS/TTFT latency, and per-turn trends via read-only local storage. | Independently written from scratch |

> Huge thanks to all upstream authors! Please consider starring their original repositories if you find their work helpful.

---

<a id="license"></a>

## 📄 License & Legal Notice

### MIT License

This project is released under the **[MIT License](./LICENSE)** — one of the most permissive open-source licenses available. You are free to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software subject to including the copyright and permission notice.

### Affiliation & Rights Communication

- **Independent Community Project**: Agy Prism Suite is an independent open-source project and is not affiliated with, endorsed by, or sponsored by Google LLC or the official Antigravity team. All trademarks belong to their respective owners.
- **Contact for Copyright or Compliance Concerns**: All original modules are written independently from scratch within official platform rules (no external source code copied), and vendored MIT components retain their original license notices. **If you are an author of any referenced project, a rights holder, or an official platform representative and believe anything in this repository raises copyright, attribution, or compliance concerns, please reach out anytime via GitHub Issues / Discussions or the maintainer's profile.** We deeply respect every creator's work and platform policies, and will promptly respond to adjust, credit, or remove any concerned material.
