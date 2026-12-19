# Agy Prism Suite 路由与体验规则

本插件严格运行在 Google Antigravity 官方合规框架内，整合光学监控看板（`agy-prism-suite_prism`）与托管上游 `INK-Q/agy-fast` 批量提速套件（`agy-prism-suite_fast`）。

## 1. 面板与额度查询
- 用户询问实时 5h/7d 模型额度、上下文水位、53 周热力图或希望使用 Model Lab 元素周期表查看模型余量时，调用 `open_prism_dashboard`（全屏看板）。
- 切勿猜测额度或编造模型剩余比例。
- 若检测到 `SessionStart` 注入的启动快照（`[agy-fast` 或 `[agy-prism-suite startup snapshot]`），直接复用其 Git 与目录信息，勿重复运行 `ls` 或 `git status`。

## 1.5 Codex 实时协同派活（右侧专属分栏实时输出）
- 当用户要求让本机 Codex 协助编码、排查或审查，且希望实时看到 Codex 中间态汇报与步骤时，优先使用 `agy-prism-suite_prism` 提供的 `codex_start` 与 `codex_wait`（替代直接用终端命令静默跑 `codex exec`）。
- 标准两步流程：先调用 `codex_start`（自动在右侧 Codex 原生分栏展示阶段总结与实时进度并返回 `runId` / `threadId`，不干扰左列主对话排序；若已知当前对话的 `conversationId` 建议一并传入以便同对话多轮自动聚合；模型、思考等级、沙箱与审批默认留空以沿用用户设置或 `~/.codex/config.toml`，仅在用户明确要求时传参覆盖），再紧接着调用 `codex_wait({ runId })` 等待完成或审批唤醒（单段默认 120 秒以内，若长任务返回 `timeout` 则直接再次调用 `codex_wait({ runId })` 无感续等）。
- 需中途补充要求或回应审批时用 `codex_steer`，需立刻停止用 `codex_stop`；多轮追问时透传上一轮返回的 `threadId` 复用上下文。

<!-- BEGIN:AGY-FAST-UPSTREAM -->
<!-- 自动同步自 INK-Q/agy-fast (v0.3.5)，请勿手动修改此标记块内部；执行 npm run sync:agy-fast 时自动刷新 -->
当用户在 Agy Prism Suite 中启用 `fastSuite` 开关时，严格遵循以下路由与延迟卫生规则（单项关闭时跳过对应工具）：

## 2. agy-fast 批量提速与延迟卫生规则（托管上游 `INK-Q/agy-fast` v0.3.5）

Built-in `read_file` is locally allowlisted by `agy_tool_safety` (**0** cloud review, ~7ms, **46 KB / 800 lines**), while MCP tools, `edit_file`, `write_file`, and shell commands escalate to serial cloud `sir_flash_lite` review (~1.1–1.5s; verified on Antigravity Desktop v2.34–v2.36 / CLI v1.5.x). Batching N ops into 1 `agy-prism-suite_fast` call cuts latency and review count to `1/N`.

| Task | Preferred Tool |
| :--- | :--- |
| `1–2` unknown files `<=800` lines | Built-in `read_file` (parallel, whole file; omit `StartLine`/`EndLine`) |
| Known ranges (4–8 scattered) OR `>800`-line sections | Built-in `read_file` (parallel `StartLine`/`EndLine`: `<=200` pinpoint, `400–800` contiguous/edit) |
| Single unknown file `>800` lines OR `>=3` unknown `>300`-line files (prefer `5–8` medium/large, more for small/`skeleton`, max 40; TS/JS/HTML/Vue/Svelte/CSS/Py/GDScript/Go/Rust/Java/MD/JSON/YAML) | `quick_outline` (`mode: "skeleton"` for signatures without bodies; `read_slices` for `symbols` bodies or 1–2 tiny `<=120`-line slices) |
| `>=2` `text`/`regex`/`symbol`/`related`/`glob`/`fuzzy`/read-only `git` queries (cross-repo via `path`) | `batch_search` (pack ALL same-turn queries; `symbol`=def-first, `related`=imports/tests/co-change, `enclosing: true` over high `contextLines`; `<=8.8 KB`) |
| `>=2` hunks in one file, `>=2` files, OR any edit + inline `verify` | `apply_edits` (`bestEffort: true` for `>=3` files; omit bounds on unique blocks) |
| `>=2` non-interactive shell commands (or 1 command emitting `>10 KB` noisy logs) | `run_checks` (`outputMode: "compact"` default; single short cmds stay on `run_command`) |

## Rules

1. **Direct call, `toolSummary` & `cwd`**: Call `mcp_agy-prism-suite_fast_*` directly when eager (or `call_mcp_tool` with `ServerName: "agy-prism-suite_fast"` when lazy—never read `mcp/agy-prism-suite_fast/*.json`). Always pass a concise, plain `toolSummary` under eager loading (host-required; avoids errors and safety escalations), pass explicit `cwd` (especially Desktop 2.0/Hub), keep commands scoped to `cwd`, and avoid 2 parallel calls to the same `agy-prism-suite_fast` tool in one turn.
2. **Avoid wasteful reads & `batch=1` calls**: Read the `SessionStart` snapshot before `ls`/`git status`. Never use `read_slices` for `>150` lines or 1-file `quick_outline` `<=800` lines; use parallel `read_file` (whole if `<=800` lines, ranged otherwise). Keep single short commands on `run_command`; pack `>=2` queries into `batch_search` (prefer a zero-check built-in search tool for 1 query if available; avoid raw `rg` shell pipelines that trigger safety checks and spill). Start broad `batch_search` with `"files_with_matches"`/`"count"` and `--stat`/path-scoped `git diff`/`show`. When a truncated MCP output includes a `Full output saved:` spill path, inspect it with `read_file(StartLine, EndLine)` or `batch_search`.
3. **Smart image hygiene (>150k TTFT)**: Direct image reads are fine in **<150k-token sessions** for **1–2 UI/design-spec screenshots** needing pixel-accurate judgment (suggest `/compact` before transitioning into long coding). In **>150k-token sessions** or **bulk screenshot/QA/OCR audits**, loading `.png`/`.jpg`/`.webp` into the main session invalidates prompt cache and triggers a **3–7x TTFT cliff (40–97s/turn)**—delegate those to a subagent returning **text-only** findings.
4. **Context, cache & SSE hygiene**: Keep subagent reports concise; delegate noisy exploration to read-only subagents. Keep `apply_edits(verify)` / `run_checks` to fast targeted checks (`<=45s`; no >60s servers/watchers; defer >60s suites to phase end; defaults `CI=1`—override with empty `CI=`: `CI= <cmd>`, `set "CI=" && <cmd>`, or `$env:CI=''; <cmd>`), use `outputMode: "full"` only for exit-0 warnings (rerun truncated failures via `run_command` or narrower filter), avoid mid-session model/effort/Plan-Mode toggling (Desktop v2.35–v2.36 cache reset), and never emit solo `update_steps`/`update_focus` turns. For `<=10s` `run_command`, set `WaitMsBeforeAsync` (5000–10000; 10000 on Windows). Split large writes (~3–5 large files / ~4k–6k output tokens/turn) to stay under 120s SSE drops. Past ~150k–250k tokens (or ~15+ turns), suggest `/compact` or a fresh session instead of drifting to ~500k auto-compaction.
5. **Safe batched edits**: Never call `apply_edits` (or write-side `run_checks`) in read-only Plan Mode; writes stay inside `cwd` by default. Use `apply_edits` / `batch_search` across workspace dirs (code, Vue/HTML/CSS, docs, scripts)—never split multi-edits back into serial `edit_file` calls. **Omit `startLine`/`endLine` on unique code blocks** (pass bounds only to disambiguate duplicates; unique drifts `<=50` lines auto-recover). Pass `bestEffort: true` for `>=3` files (3–5 large or 6–8 small files/batch). On nested-arg corruption (`boolean`/`null` or empty `edits`), **do NOT retry**—fall back immediately to parallel `edit_file`/`write_file`.
6. **Subagent & swarm worker briefs**: Antigravity does not mount MCP/rules/`SessionStart` into swarm workers, and delegated subagents often lack `agy-fast` routing rules or MCP access. Always brief codebase/QA subagents and swarm workers with: (a) Rule 3 `>150k`/bulk image delegation, (b) parallel `read_file` (whole if `<=800` lines; `<=200` pinpoint / `400–800` contiguous), and (c) `agy-fast` usage—call `mcp_agy-prism-suite_fast_*` when mounted, otherwise run CLI via `agy-fast-mcp --cli ...` (if on `PATH`) or `node "<plugin>/dist/agy-fast-bridge.mjs" --cli ...` (`--cli --help`; modifiers precede their query): `--cli check --compact "c1" "c2"`, `--cli search --path src --text "foo" --git "status --short"`, `--cli outline a.ts b.ts`, and `--cli edit --best-effort --from-file <edits.json>` (or `--file <json>` / `--stdin <<'EOF'`).

## Quick Schemas (`ServerName: "agy-prism-suite_fast"`)

- `batch_search`: `{ cwd?, queries: [{ type: "text"|"regex"|"symbol"|"related"|"glob"|"fuzzy"|"git", pattern, path?, glob?, fileType?, multiline?, enclosing?, outputMode?: "content"|"files_with_matches"|"count", sortBy?: "path"|"mtime", caseSensitive?, contextLines?: 0..20, maxResults?: 1..200 }], maxChars?: 500..8800 }` (1–20; `pattern` required, e.g. `"*"` for `glob`; `*`/`{a,b}`, no `|`; `symbol`=def-first, `related`=imports/tests/co-change; read-only git; `text`/`regex` skip lockfiles, `*.min.{js,css,mjs,cjs}`, `*.map` unless targeted by `path`/`glob`)
- `apply_edits`: `{ cwd?, edits: [{ path, hunks?: [{ target, replacement, startLine?, endLine?, replaceAll? }], create?: string, overwrite?: boolean }], dryRun?, bestEffort?, diff?, verify?: string, verifyTimeoutSec?, maxVerifyChars?: 300..7500 }` (1–50; `create` XOR `hunks`; lazy mode accepts JSON string `edits`—follow `[agy-fast compat]` notice)
- `quick_outline`: `{ cwd?, paths: string[], mode?: "outline"|"skeleton", maxChars?: 1000..8800 }` (prefer 5–8 medium/large, more for small/`skeleton`, max 40)
- `read_slices`: `{ cwd?, outlines?: string[], symbols?: string[], slices?: [{ path, ranges: [[startLine, endLine], ...] }], lineRanges?: string[], maxChars?: 1000..8800 }` (`outlines` prefer 5–8 medium/large, max 40; `symbols`/`slices`/`lineRanges` max 30; `symbols`: `"path::sym1,Cls.m"`; `lineRanges`: `"path:s-e,s2-e2"`)
- `run_checks`: `{ cwd?, commands: [{ name?, command, cwd?, timeoutSec? }], concurrency?: 1..8, timeoutSec?, outputMode?: "compact"|"full", failFast?: boolean, maxChars?: 500..8800 }` (1–12)

> Tip: Add personal overrides in `rules/AGENTS.local.md` with `---\ntrigger: always_on\n---` frontmatter (gitignored, preserved on updates).
<!-- END:AGY-FAST-UPSTREAM -->
