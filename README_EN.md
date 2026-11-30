<div align="center">
  <img src="./assets/logo.svg" width="96" height="96" alt="Agy Prism Suite Logo" />
  <h1>Agy Prism Suite</h1>
  <p><strong>A Compliant, Dual-Layer All-in-One Optical Prism Workbench &amp; Acceleration Suite for Google Antigravity</strong></p>
  <p><em>合规、双层解耦的 Google Antigravity 全能光学工作台与提速插件套件</em></p>

  <p>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-2dd4bf.svg?style=flat-square" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/Node.js-%3E%3D22.13.0-339933.svg?style=flat-square&logo=node.js&logoColor=white" alt="Node.js >= 22.13.0" />
    <img src="https://img.shields.io/badge/Antigravity-Official%20Plugin%20Spec-38bdf8.svg?style=flat-square" alt="Antigravity Official Plugin" />
    <img src="https://img.shields.io/badge/Compliance-Zero%20Binary%20Patch-10b981.svg?style=flat-square" alt="Zero Binary Patch" />
    <img src="https://img.shields.io/badge/Themes-21%20Light%20%26%20Dark-a78bfa.svg?style=flat-square" alt="21 Light & Dark Themes" />
    <img src="https://img.shields.io/badge/i18n-EN%20%7C%20简%20%7C%20繁%20%2B%20Custom-8b5cf6.svg?style=flat-square" alt="i18n" />
  </p>

  <p>
    <a href="./README.md">简体中文</a> · <strong>English</strong>
  </p>

  <p>
    <a href="#demo-video">Demo Video</a> ·
    <a href="#compliance">Compliance</a> ·
    <a href="#screenshots">Screenshots</a> ·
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

**Agy Prism Suite** is an independently built, dual-layer all-in-one productivity plugin suite for **Google Antigravity**. Operating strictly within Google Antigravity's official plugin boundaries, it unifies **5h/7d quota monitoring, 53-week read-only SQLite usage analytics, live TPS/TTFT speed diagnostics, 8 optical context visualizers, a 118-element Model Lab picker, an inline Codex Nebula thinking-effort slider inside the native model menu, cross-session search, 3-in-1 official Hooks, a managed 5-in-1 coding acceleration bridge, 21 light/dark & minimalist flat themes (10 light + 10 dark + Follow System), 8 interactive animated desktop mascots, extensible i18n, and cross-platform context menus** — all with **zero external runtime dependencies**.

> **中文简介**：**Agy Prism Suite** 是严格遵守 Google Antigravity 官方规则的双层解耦全能插件套件，涵盖 5h/7d 配额与 53 周用量统计、TPS/TTFT 速度诊断、8 种光学上下文可视化、118 格元素表选择器、原生内嵌四档星云思考等级滑块、三合一官方 Hooks、5 合 1 提速、21 套深浅与极简扁平主题（10 浅 + 10 暗 + 跟随系统）、8 种粒子特效互动萌宠与多语言汉化。完整中文文档见 [README.md](./README.md)。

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
> This project enforces a triple guarantee: **Original From-Scratch Implementation + Automated Static Compliance Gate + Official Strict Manifest Validation**.

| Compliance Dimension | Enforced Boundaries & Implementation | Automated Check |
| :--- | :--- | :--- |
| **Zero Host Binary / ASAR Patching** | Never unpacks, patches, or repacks `app.asar`; never applies binary patches (`.gopclntab` / `embed.FS`) or macOS `codesign --force`. All core capabilities integrate via official `plugin.json`, `mcp_config.json`, `hooks.json`, `rules/AGENTS.md`, and MCP Apps APIs. | `npm run test:compliance` |
| **Zero Credential Access & Private Cloud Calls** | Never reads or modifies OS Keychain or `state.vscdb` OAuth tokens; never contacts private cloud endpoints like `cloudcode-pa.googleapis.com` or `v1internal:`. Quota polling connects solely to the local read-only `LanguageServerService`. | `npm run test:compliance` |
| **Zero Outbound Payload Tampering** | Never intercepts or alters `SendUserCascadeMessage` payloads or `checkpointConfig` fields. Background auto-titling and mascot quick Q&A run strictly through the official sandboxed `agy` CLI. | `npm run test:compliance` |
| **Read-Only Storage & Secret Redaction** | Usage and speed analytics read local databases strictly read-only via Node.js built-in `node:sqlite`. The `PreInvocation` compaction-rehydration hook enforces workspace allowlists, symlink blocking, and automatic Bearer / API Key / JWT redaction. | Unit Tests + Static Scan |
| **Dual-Layer Decoupling (Layer 2 Off by Default)** | The optional desktop UI layer (Layer 2 Sidecar) is **disabled by default**, physically isolated in Shadow DOM, and creates no wrapper `.app`. Gentle relaunch includes a loop-breaker fuse; disabling or running `npm run cdp:remove` leaves zero residue and zero impact on Layer 1. | `npm run validate` |
| **Permissive MIT & Transparent Manual Sync** | All core modules are written independently from scratch under **MIT License**, with automated static scans blocking GPL-3.0 contamination. No silent background telemetry or forced auto-updates; upstream sync is strictly manual. | `tests/compliance-gate.test.mjs` |

---

<a id="screenshots"></a>

## 📸 Screenshots (Full-Scene · Fully Sanitized Demo Data)

> All previews below are captured from real rendered UI components using completely sanitized open-source demo data. Hero views automatically adapt to your GitHub light/dark theme. See [docs/VIDEO_STORYBOARD_FLOW.md](./docs/VIDEO_STORYBOARD_FLOW.md) for the matching Google Flow (Veo) video storyboard & prompts.

### 1. Global Usage Analytics · Light & Dark Themes (5h/7d Quota + KPIs + 30-Day Trends + Speed + 53-Week Heatmap)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/dashboard-overview-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/dashboard-overview-light.png" />
  <img src="./docs/screenshots/dashboard-overview-dark.png" alt="Agy Prism Suite Global Usage Dashboard (Dark & Light Themes)" width="100%" />
</picture>

<p align="center">
  <sub>Auto-adapts to GitHub theme · Direct views: <a href="./docs/screenshots/dashboard-overview-dark.png">Eclipse Obsidian (Dark)</a> · <a href="./docs/screenshots/dashboard-overview-light.png">Glacier Quartz (Light)</a></sub>
</p>

### 2. Context / Speed / Usage · 3 Standalone Telemetry Popovers (Light & Dark Comparison)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/telemetry-popovers-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/telemetry-popovers-light.png" />
  <img src="./docs/screenshots/telemetry-popovers-dark.png" alt="3 Standalone Telemetry Popovers: Context, Speed, and Usage" width="100%" />
</picture>

<p align="center">
  <sub>100% Opaque Solid Surfaces · Shadow DOM Isolated · Direct views: <a href="./docs/screenshots/telemetry-popovers-dark.png">Dark Trio</a> · <a href="./docs/screenshots/telemetry-popovers-light.png">Light Trio</a></sub>
</p>

### 3. Periodic-Table Picker · Thinking-Effort Slider · Animated Mascots · Visualizers & Themes

| 118-Element Model Lab Picker (with Nebula Effort Slider & Flask) | Inline Native Menu · 4-Tier Codex Nebula Effort Slider (Dark & Light) |
| :---: | :---: |
| <img src="./docs/screenshots/model-lab-selector.png" alt="118-Element Model Lab Periodic Table & Effort Slider" width="100%" /> | <img src="./docs/screenshots/effort-selector-showcase.png" alt="Inline 4-Tier Codex Nebula Effort Slider in Dark and Light Themes" width="100%" /> |
| **8 Interactive Desktop Mascots · Fireworks / Orb Toss / Turbo Stream FX** | **8 Optical Context Visualizers & 21 Light/Dark & Flat Themes** |
| <img src="./docs/screenshots/mascot-fx-showcase.png" alt="8 Interactive Desktop Mascots with Real-Time Canvas Particle FX" width="100%" /> | <img src="./docs/screenshots/visualizers-and-themes.png" alt="8 Optical Context Visualizers and 10 Built-in Prism Themes" width="100%" /> |

<details>
<summary>🛡️ Expand: 5-Point Google Compliance Self-Check & Mascot Settings</summary>
<br />

| 5-Point Compliance Self-Check & Hook Audit Trail | Settings Center · Desktop Enhancements & 8 Mascots |
| :---: | :---: |
| <img src="./docs/screenshots/compliance-diagnostics.png" alt="Compliance Diagnostics and Hook Audit Trail" width="100%" /> | <img src="./docs/screenshots/settings-center.png" alt="Settings Center and 8 Mascots Roster" width="100%" /> |

</details>

---

<a id="features"></a>

## ✨ Detailed Features

### 1. Layer 1: Strict Official Core Layer (Enabled by Default, Zero Risk)

#### 📊 Quota Monitoring & Multi-Dimensional Usage Dashboard (MCP App)
Launched via the official global entrypoint `open_prism_dashboard` as a single-file self-contained optical workbench (CSP-compliant, zero runtime dependencies):

- **5h / 7d Dual-Window Quota Monitor**: Polls local read-only `GetUserStatus` / `RetrieveUserQuotaSummary` RPCs with a 7-state quota state machine, live reset countdowns, hourly burn rate, and exhaustion ETA projections.
- **5-in-1 High-Density KPI Strip**: Summarizes Total Tokens, Requests, Estimated Cost, Prompt Cache Hit Rate (with estimated cache savings), and Avg Streaming TPS across **Today / 7d / 30d / All** windows.
- **Interactive Stacked Bar & Line Trends**: Switch between **Tokens, Cost, Requests, Speed, and Flow**, and break down by **Model, Model+Provider, Provider, or Desktop vs. CLI**.
- **Sortable Model Speed Diagnostics & Gapless 53-Week Heatmap**: Compare Avg TPS, Peak TPS, TTFT, and cache hit rates per model; explore a trimmed gapless 53-week heatmap across Tokens / Requests / Cost plus searchable request logs.

#### 🧪 118-Element Model Lab Picker (Default Model Workbench)
- Syncs live host model lists onto a full 118-element Periodic Table (including Lanthanides & Actinides), mapping model families and thinking-effort levels (`Low` / `Medium` / `High` / `Extra High`).
- Integrates the upgraded **Codex Nebula effort slider**, live animated borosilicate flask waves, parabolic droplets, and an overload easter egg to persist your preferred default model & effort for every new conversation.

#### 🔎 Cross-Session Full-Text Search & Official Session Management
- Searches local `transcript.jsonl` files across conversations with highlighted contextual snippets.
- Connects to official `ConversationService` to **pin, star, archive, rename**, toggle per-thread auto-title lock, and preview/apply AI-generated titles.

#### 🪝 3-in-1 Official Hooks (`hooks.json`)
- **`SessionStart` (Workspace Snapshot)**: Injects git branch/status, recent commits, and a two-level directory tree at session start to cut cold-start exploration turns.
- **`PreInvocation` (Post-Compaction Rehydration)**: Automatically restores relevant workspace file summaries after `/compact`, guarded by workspace allowlists, symlink checks, and Bearer / API Key / JWT redaction.
- **`Stop` (Original Background Auto-Title Engine)**:
  - Runs non-blocking in the background via official `agy` CLI + `ConversationService`;
  - Configurable model, 4 thinking effort levels (`low` / `medium` / `high` / `xhigh`), and **custom prompt rules**;
  - Includes **manual-rename auto-lock protection**, per-thread atomic file locking, pre-write race detection, sibling title deduplication, and standalone usage metrics.

#### ⚡ 5-in-1 Coding Acceleration Suite (Managed Upstream `INK-Q/agy-fast`)
- Bundles [`INK-Q/agy-fast`](https://github.com/INK-Q/agy-fast) (MIT) cleanly isolated under `vendor/agy-fast/` as an eager-loaded MCP server `agy-prism-suite_fast`: `batch_search`, `apply_edits`, `quick_outline`, `read_slices`, and `run_checks`.
- Includes master & per-tool toggles, `eager` / `lazy` loading mode switch, an in-app **visual acceleration benchmark dashboard** (`fast:benchmark`), and conflict-free manual atomic sync (`npm run sync:agy-fast:check` / `npm run sync:agy-fast`).

#### 🌍 Extensible Global Localization Engine
- Built-in **Simplified Chinese (`zh-CN`)**, **Traditional Chinese (`zh-TW`)**, and **English (`en`)** packs covering both the plugin workbench and Antigravity host UI.
- Uses exact-match & controlled pattern rules that preserve whitespace, never corrupt code blocks or user prose, and support 100% lossless restore.
- **Zero-compile custom locale packs**: export a JSON template in Settings and drop `<locale>.json` into `${PLUGIN_DATA}/locales/` (reserved slots ready for `ja`, `ko`, `de`, `fr`, `es`).

---

### 2. Layer 2: Optional Decoupled Desktop Enhancement Layer (Off by Default, Shadow DOM Isolated)

Opt-in via **Settings → Desktop & Mascots** and powered by an isolated Sidecar (`sidecars/prism-ui/`), with **zero host binary changes**, **no wrapper `.app`**, and **100% opaque solid surfaces** on every popover and menu:

- **3 Standalone Telemetry Popovers + Task Progress Popover**:
  - **Context Popover**: **8 continuously animated optical visualizers** (*Brand Prism* default, *Glass Vial*, *Liquid Orb*, *Crystal Grid*, *Precision Gauge*, *Spectrum Bars*, *Concentric Rings*, *Refraction Hourglass*) sharing a unified 3-tier waterline palette (`<60%` cyan · `60–79%` amber · `≥80%` coral), dual composition/cache tracks, interactive per-turn area line chart with 80% threshold line, and a safe native `/compact` trigger at ≥80% that clicks the real menu pill and immediately recalculates context.
  - **Speed Popover**: Avg/Peak TPS, TTFT, text vs. thinking ratio bar, smooth gradient line/bar trend chart, and per-turn speed diagnostic table.
  - **Usage Popover**: 5h/7d quota header + reset countdown, session minute-level heatmap, cache-hit filter cards (≥80% vs. <80%), and request status log.
  - **Task Popover**: Live step progress checklist and tool execution timeline.
- **Inline Codex Nebula Thinking-Effort Slider & Long-Press Model Lab**:
  - **Inline Native Menu Effort Slider**: Accurately detects Antigravity's native model picker menu and embeds a sleek 40px **Codex thinking-effort slider** above `View Usage`. Supports drag, node click, and keyboard arrows across `Low / Medium / High / Extra High` with **16 drifting nebula stars, aurora gradients, and speed-scaling energy streams** (`2.6× → 1.85× → 1.3× → 0.92×`), plus pointer capture and flicker-free menu keep-alive.
  - **Long-Press Model Lab**: Long-press the composer model selector (with ≥300ms click grace period to prevent false triggers) to summon the 100% opaque 118-element periodic table right over the chat window.
- **8 Interactive Desktop Mascots & Live Canvas Particle FX (Up to 6 On-Screen)**:
  - *Prism Sprite*, *Quantum Fox*, *Astro Owl*, *Crystal Slime*, *Nebula Cat*, *Cyber Shiba*, *Aurora Dragon*, and *Star Bunny* — full dark & light theme support with width-adaptive docking.
  - **Progress-Synced Performances**: Tool-specific particles (`</>` code, search, terminal, subagent), 50% halfway petal jump, 80% lightning sprint, 100% **multi-color prism fireworks celebration**, ≥75 tok/s turbo stream surfing, ≥85% emerald cache-hit boost, post-compaction mint cleansing bubbles, error comfort hugs, and awake-guard during active runs.
  - **Social Scripts, Petting & Low-Cost Flash Q&A**: 36 interactive solo & multi-pet scripts with live stage props (boop, full-squad orb relay, hot potato, chase train, conga line, orbit dance, glowing tug-of-war, domino hop, group photo flash, meteor wish, acrobatics, hide-and-peek, code review LGTM, 3s standup, bug hunt, disco party, rainbow bridge, fishing koi, spotlight solo, campfire story, quantum portals, kite flying, laser chase, trampoline, pyramid cheer, musical chairs, paper plane, tai chi, etc.), petting/typing resonance, right-click menu to feed, dock left/right, pause animations (`prefers-reduced-motion` aware), or invoke sandboxed `agy` Flash quick Q&A for session summaries and daily usage briefs. Click-through canvas automatically lifts above `Queued Messages`.
- **21 Full-Client Light, Dark & Minimalist Flat Themes, Cursor FX & Cross-Platform Context Menus**:
  - Balanced **10 light + 10 dark + Follow System** palette: 10 light themes (*Glacier Quartz*, *Flexoki Paper*, *Catppuccin Latte*, *Rosé Pine Dawn*, *Everforest Sage*, *GitHub Light*, *Nord Snow*, *Solarized Light*, *Warm Stone*, *Minimal White*), 10 dark themes (*Eclipse Obsidian*, *Smoky Pine*, *Aurora Borealis*, *Nord Polar Night*, *Catppuccin Mocha*, *Rosé Pine*, *Tokyo Night*, *One Dark*, *GitHub Dark*, *Minimal Ink*), and *Follow System* — including glow-free flat minimalist themes, plus 5 accent presets, 3 motion levels, starlight cursor trails, click ripples, and horizon glow.
  - **Cross-Platform File & Chat Context Menus**: Auto-detects installed editors/terminals across macOS, Windows, and Linux via safe `execFile` argument arrays (zero shell injection, Windows dangerous-extension guard); chat menu adds `/btw` side follow-ups, code review/folding, slash command quick-fills, and conversation actions.

---

<a id="architecture"></a>

## 🏗️ Architecture & Project Layout

```mermaid
flowchart LR
  subgraph Host["Google Antigravity Official Host"]
    UI["Global Entry / Chat Window / Native Model Menu"]
    LS["Local Read-Only LanguageServer RPC"]
    CS["Official ConversationService"]
    DB[("Local Read-Only SQLite / Transcripts")]
  end

  subgraph L1["Layer 1 · Strict Official Core (Default On)"]
    MCP["dist/mcp-server.mjs<br/>MCP App Workbench + Analytics"]
    FAST["dist/agy-fast-bridge.mjs<br/>Managed agy-fast 5-in-1 Tools"]
    HOOKS["3-in-1 Official Hooks<br/>SessionStart / PreInvocation / Stop"]
    DATA[("${PLUGIN_DATA}<br/>settings.json / locales / audit")]
  end

  subgraph L2["Layer 2 · Optional Decoupled UI (Default Off)"]
    SC["sidecars/prism-ui<br/>dist/cdp-sidecar.mjs"]
    INJ["Shadow DOM Isolated Client<br/>Popovers / Effort Slider / Model Lab / 8 Mascots / Themes / Menus / i18n"]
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
  SC -.Opt-in.-> INJ
  SC <--> DATA
  SC --> LS
  SC --> DB
```

---

<a id="quick-start"></a>

## 🚀 Installation & Quick Start

### Prerequisites
- **Google Antigravity** desktop app **`v2.34.0+`** (required for MCP Apps interactive views & global sidebar entry; plus optional `agy` CLI for manifest validation, auto-enable, background auto-titling, and mascot quick Q&A)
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
  > Keeps your checkout linked so future `git pull && npm run build` updates take effect immediately; refuses to overwrite an unknown non-symlink directory.

- **Option 2B (Standalone Copy, No Symlink) — Atomic Copy Install**
  Stages only runtime-required files into a temporary folder, verifies `dist/` artifacts, and atomically swaps them in (excluding `node_modules/` and large screenshots to avoid partial-copy MCP startup races):
  ```bash
  node scripts/install.mjs --copy
  ```

#### 3. Verify Environment & Compliance (Recommended)

```bash
npm run doctor            # Check Node.js, node:sqlite, agy CLI, build artifacts, mount state, local LS & Prism Suite sidebar entry
npm run test:compliance   # Run static compliance red-line gate
npm run validate          # Run official `agy plugin validate --strict .`
```

#### 4. Enable in Antigravity
1. Open **Customizations / Plugins** in Antigravity and confirm **`Agy Prism Suite`** is enabled.
2. **First-Install Note**: The left-sidebar **`Prism Suite`** entry (which hosts **Settings / Preferences**) is registered dynamically by the `agy-prism-suite_prism` MCP App server. If **`Prism Suite`** does not appear in the sidebar right after your first install, **restart Antigravity once** (or toggle the plugin Off → On in **Customizations → Installed**, or click **Restart** on `agy-prism-suite_prism` in **MCP Servers**).
3. If you previously installed overlapping plugins (`oil-agy-title`, `agy-powertools`, `agy-fast`, `obsidian-prism`), disable overlapping ones as needed.
4. Open **`Prism Suite`** from the left sidebar to use all Layer 1 features immediately. To enable the optional Layer 2 telemetry popovers, inline Codex effort slider, 21 themes, 8 mascots, or host localization, toggle them on in **Settings → Desktop & Mascots**.

---

### Upgrading & Uninstalling

- **Upgrade (Symlink Install)**:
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
| `npm run build` | Bundle zero-dependency MCP server, bridge, hooks, sidecar, Layer 2 IIFE, and single-file `dist/app.html` |
| `npm run typecheck` | Run strict TypeScript checking (`tsc --noEmit`) |
| `npm test` | Run all Node built-in unit, integration, and compliance tests |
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
  - `settings.json` — persisted plugin configuration
  - `hook-audit.jsonl` / `auto-title-stats.json` — Hook execution trail & auto-title ledger
  - `layer2-status.json` / `cdp-relaunch-guard.json` / `cdp-relaunch.log` — Layer 2 connection state & relaunch fuse logs
- **Local Hook Testing**: Pipe a mock JSON payload directly into any built hook, e.g.:
  ```bash
  echo '{"cwd":"."}' | node ./dist/hook-session-start.mjs
  ```
- **Manual Debug Port Launch (macOS example)**:
  ```bash
  open -n -a "Antigravity" --args --remote-debugging-port=0
  ```

---

<a id="contributing"></a>

## 🤝 Contributing

Contributions are warmly welcome! Whether you want to add new language packs (`ja`, `ko`, `de`, `fr`, `es`), craft new optical themes, visualizations, or mascot scripts, improve Windows/Linux editor detection, or fix bugs:

1. Fork this repository and create a descriptive branch (`feat/...` or `fix/...`).
2. Read [DESIGN.md](./DESIGN.md) and `tests/compliance-gate.test.mjs` to understand our Layer 1 / Layer 2 decoupling boundaries.
3. Keep runtime dependencies at zero and add matching `node:test` coverage for new behavior.
4. Ensure the full verification gate passes before opening a Pull Request:
   ```bash
   npm run typecheck && npm run build && npm test && npm run validate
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
| **[INK-Q/agy-fast](https://github.com/INK-Q/agy-fast)** | Powers the managed 5-in-1 eager MCP coding acceleration toolset (`batch_search`, `apply_edits`, `quick_outline`, `read_slices`, `run_checks`), `SessionStart` snapshots, and latency-hygiene benchmarks. | Vendored under MIT in `vendor/agy-fast/` with original `LICENSE` preserved & manual atomic sync |
| **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** | Inspired the optical prism visual aesthetic, glass fluid-vial telemetry concept, and periodic-table interaction design behind our 10 optical themes, 8 context visualizers, and 118-element Model Lab. | Independently written from scratch |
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
