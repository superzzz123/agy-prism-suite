#!/usr/bin/env node


// src/cdp-layer/sidecar.ts
import { randomBytes } from "node:crypto";
import { existsSync as existsSync6, mkdirSync as mkdirSync4, readFileSync as readFileSync5, renameSync as renameSync3, writeFileSync as writeFileSync4 } from "node:fs";
import { homedir as homedir4 } from "node:os";
import { dirname, join as join6, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// src/core/locale-loader.ts
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// src/i18n/locales/en.ts
var LOCALE_EN = {
  code: "en",
  name: "English",
  nativeName: "English",
  direction: "ltr",
  builtin: true,
  // 英文为 Antigravity 源语言，宿主文本保持原貌零改写
  exact: {},
  patterns: [],
  pluginUi: {
    "brand.subtitle": "Layer 1 Official Compliant Engine \xB7 Updated {time}",
    "topbar.theme": "Theme: {theme}",
    "topbar.refresh": "Refresh Quota",
    "topbar.refreshing": "Refreshing...",
    "tab.monitor": "Live Monitor",
    "tab.quota": "Model Lab & Quota",
    "tab.analytics": "Usage & Heatmap",
    "tab.search": "Session Search",
    "tab.hooks": "Compliance & Hooks",
    "tab.settings": "Settings & Toggles",
    "settings.appearance.title": "Optical Appearance & Motion",
    "settings.appearance.theme": "Visual Theme",
    "settings.appearance.theme.desc": "Clean-room optical themes persisted immediately",
    "settings.theme.obsidian": "Obsidian Dark",
    "settings.theme.crystal": "Daylight Crystal",
    "settings.theme.host": "Follow Host",
    "settings.i18n.title": "Global Localization & Multi-Language (i18n)",
    "settings.i18n.enabled": "Enable Global Localization",
    "settings.i18n.enabled.desc": "Reversible live UI translation without modifying client binaries; turn off to restore original text immediately",
    "settings.i18n.hostUi": "Translate Antigravity Host UI",
    "settings.i18n.hostUi.desc": "Safely localize sidebar, menus, toolbars, placeholders & tooltips while never touching code or chat content",
    "settings.i18n.pluginUi": "Sync Plugin Dashboard Language",
    "settings.i18n.pluginUi.desc": "Apply the selected language to Agy Prism Suite tabs, controls and labels",
    "settings.i18n.lang": "Display Language",
    "settings.i18n.lang.desc": "Switch Simplified Chinese, Traditional Chinese, English, or custom packs in PLUGIN_DATA/locales/",
    "settings.i18n.future": "Reserved Future Language Slots & Custom Pack Entry",
    "settings.i18n.exportBtn": "Export Custom Locale Template",
    "settings.layer1.title": "Layer 1 Official Module Toggles",
    "settings.autoTitle.title": "Auto-Title Engine (Model / Effort / Custom Prompt)",
    "settings.fastSuite.title": "agy-fast Acceleration Suite & Upstream Sync (MIT)",
    "settings.layer2.title": "Layer 2 Optional CDP Enhancements (Decoupled)"
  }
};

// src/i18n/locales/zh-CN.ts
var LOCALE_ZH_CN = {
  code: "zh-CN",
  name: "Simplified Chinese",
  nativeName: "\u7B80\u4F53\u4E2D\u6587",
  direction: "ltr",
  builtin: true,
  exact: {
    // 顶栏与导航
    "Overview": "\u6982\u89C8",
    "Projects": "\u9879\u76EE",
    "Project": "\u9879\u76EE",
    "Workspace": "\u5DE5\u4F5C\u533A",
    "Workspaces": "\u5DE5\u4F5C\u533A",
    "Inbox": "\u6536\u4EF6\u7BB1",
    "Automations": "\u81EA\u52A8\u5316",
    "Customizations": "\u81EA\u5B9A\u4E49",
    "Plugins": "\u63D2\u4EF6",
    "Plugin": "\u63D2\u4EF6",
    "Marketplace": "\u63D2\u4EF6\u5E02\u573A",
    "Installed": "\u5DF2\u5B89\u88C5",
    "Browse": "\u6D4F\u89C8",
    "Skills": "\u6280\u80FD",
    "Rules": "\u89C4\u5219",
    "Hooks": "\u94A9\u5B50",
    "Workflows": "\u5DE5\u4F5C\u6D41",
    "MCP Servers": "MCP \u670D\u52A1",
    "Settings": "\u8BBE\u7F6E",
    "Preferences": "\u504F\u597D\u8BBE\u7F6E",
    "Account": "\u8D26\u53F7",
    "Sign in": "\u767B\u5F55",
    "Sign out": "\u9000\u51FA\u767B\u5F55",
    "Help": "\u5E2E\u52A9",
    "Documentation": "\u6587\u6863",
    "Feedback": "\u53CD\u9988",
    "Changelog": "\u66F4\u65B0\u65E5\u5FD7",
    "About": "\u5173\u4E8E",
    // 侧栏与会话管理
    "New Conversation": "\u65B0\u5EFA\u5BF9\u8BDD",
    "New conversation": "\u65B0\u5EFA\u5BF9\u8BDD",
    "New Chat": "\u65B0\u5EFA\u5BF9\u8BDD",
    "New Conversation in Project": "\u5728\u9879\u76EE\u4E2D\u65B0\u5EFA\u5BF9\u8BDD",
    "New tab": "\u65B0\u5EFA\u6807\u7B7E\u9875",
    "New Tab": "\u65B0\u5EFA\u6807\u7B7E\u9875",
    "Create New Project": "\u521B\u5EFA\u65B0\u9879\u76EE",
    "Open Project": "\u6253\u5F00\u9879\u76EE",
    "Open Folder": "\u6253\u5F00\u6587\u4EF6\u5939",
    "Recent": "\u6700\u8FD1",
    "Pinned": "\u5DF2\u7F6E\u9876",
    "Starred": "\u5DF2\u661F\u6807",
    "Archived": "\u5DF2\u5F52\u6863",
    "All conversations": "\u5168\u90E8\u5BF9\u8BDD",
    "Search Conversations": "\u641C\u7D22\u5BF9\u8BDD",
    "Search conversations": "\u641C\u7D22\u5BF9\u8BDD",
    "Search conversations...": "\u641C\u7D22\u5BF9\u8BDD\u2026",
    "No conversations yet": "\u6682\u65E0\u5BF9\u8BDD",
    "No results found": "\u672A\u627E\u5230\u5339\u914D\u7ED3\u679C",
    "Conversation Log": "\u5BF9\u8BDD\u65E5\u5FD7",
    "Conversation turns": "\u5BF9\u8BDD\u8F6E\u6B21",
    "Load older messages": "\u52A0\u8F7D\u66F4\u65E9\u7684\u6D88\u606F",
    "Scroll to Bottom": "\u6EDA\u52A8\u5230\u5E95\u90E8",
    "Pin conversation": "\u7F6E\u9876\u5BF9\u8BDD",
    "Unpin conversation": "\u53D6\u6D88\u7F6E\u9876",
    "Star conversation": "\u661F\u6807\u5BF9\u8BDD",
    "Unstar conversation": "\u53D6\u6D88\u661F\u6807",
    "Archive conversation": "\u5F52\u6863\u5BF9\u8BDD",
    "Unarchive conversation": "\u53D6\u6D88\u5F52\u6863",
    "Delete conversation": "\u5220\u9664\u5BF9\u8BDD",
    "Rename conversation": "\u91CD\u547D\u540D\u5BF9\u8BDD",
    "Duplicate conversation": "\u590D\u5236\u5BF9\u8BDD",
    "Project options": "\u9879\u76EE\u9009\u9879",
    "Customize Sections": "\u81EA\u5B9A\u4E49\u5206\u533A",
    "Display Options": "\u663E\u793A\u9009\u9879",
    "Show or Hide Plugins": "\u663E\u793A\u6216\u9690\u85CF\u63D2\u4EF6",
    "Toggle Sidebar": "\u5207\u6362\u4FA7\u8FB9\u680F",
    "Toggle sidebar": "\u5207\u6362\u4FA7\u8FB9\u680F",
    "Toggle Side Panel": "\u5207\u6362\u53F3\u4FA7\u9762\u677F",
    "Toggle Overview Panel": "\u5207\u6362\u6982\u89C8\u9762\u677F",
    "Go Back": "\u540E\u9000",
    "Go Forward": "\u524D\u8FDB",
    // 对话工作区、面板与工具栏
    "Files": "\u6587\u4EF6",
    "Changes": "\u53D8\u66F4",
    "Terminal": "\u7EC8\u7AEF",
    "Search": "\u641C\u7D22",
    "Review": "\u5BA1\u67E5",
    "Diff": "\u5DEE\u5F02",
    "View Diff": "\u67E5\u770B\u5DEE\u5F02",
    "History": "\u5386\u53F2\u8BB0\u5F55",
    "Background Tasks": "\u540E\u53F0\u4EFB\u52A1",
    "Subagents": "\u5B50\u4EE3\u7406",
    "Artifacts": "\u4EA7\u7269",
    "Plan": "\u8BA1\u5212",
    "Planning": "\u89C4\u5212\u6A21\u5F0F",
    "Fast": "\u6781\u901F\u6A21\u5F0F",
    "Turbo": "\u52A0\u901F\u6A21\u5F0F",
    "Auto": "\u81EA\u52A8\u6A21\u5F0F",
    "Ask": "\u8BE2\u95EE\u6A21\u5F0F",
    "Agent": "\u667A\u80FD\u4F53",
    "Agents": "\u667A\u80FD\u4F53",
    "Swarm": "\u8702\u7FA4\u534F\u540C",
    "Browser": "\u6D4F\u89C8\u5668",
    "Editor": "\u7F16\u8F91\u5668",
    "Explorer": "\u8D44\u6E90\u7BA1\u7406\u5668",
    "Outline": "\u5927\u7EB2",
    "Timeline": "\u65F6\u95F4\u7EBF",
    "Problems": "\u95EE\u9898",
    "Output": "\u8F93\u51FA",
    "Console": "\u63A7\u5236\u53F0",
    "Debug": "\u8C03\u8BD5",
    // 对话状态与角色提示
    "You said": "\u4F60\u63D0\u95EE",
    "Agent said": "\u52A9\u624B\u56DE\u590D",
    "Agent working": "\u52A9\u624B\u5904\u7406\u4E2D",
    "Thinking": "\u601D\u8003\u4E2D",
    "Thinking...": "\u6B63\u5728\u601D\u8003\u2026",
    "Working": "\u5904\u7406\u4E2D",
    "Working...": "\u6B63\u5728\u5904\u7406\u2026",
    "Running": "\u8FD0\u884C\u4E2D",
    "Running...": "\u6B63\u5728\u8FD0\u884C\u2026",
    "In progress": "\u8FDB\u884C\u4E2D",
    "Not started": "\u672A\u5F00\u59CB",
    "Pending": "\u7B49\u5F85\u4E2D",
    "Queued": "\u6392\u961F\u4E2D",
    "Completed": "\u5DF2\u5B8C\u6210",
    "Done": "\u5B8C\u6210",
    "Failed": "\u5931\u8D25",
    "Error": "\u9519\u8BEF",
    "Warning": "\u8B66\u544A",
    "Cancelled": "\u5DF2\u53D6\u6D88",
    "Canceled": "\u5DF2\u53D6\u6D88",
    "Paused": "\u5DF2\u6682\u505C",
    "Waiting": "\u7B49\u5F85\u4E2D",
    "Idle": "\u7A7A\u95F2",
    "Ready": "\u5C31\u7EEA",
    "Connected": "\u5DF2\u8FDE\u63A5",
    "Disconnected": "\u5DF2\u65AD\u5F00",
    "Loading...": "\u52A0\u8F7D\u4E2D\u2026",
    "Saving...": "\u4FDD\u5B58\u4E2D\u2026",
    // 输入框与操作按钮
    "Ask anything": "\u8F93\u5165\u4EFB\u4F55\u95EE\u9898",
    "Ask anything...": "\u8F93\u5165\u4EFB\u4F55\u95EE\u9898\u2026",
    "Ask a follow-up...": "\u7EE7\u7EED\u8FFD\u95EE\u2026",
    "Type a message...": "\u8F93\u5165\u6D88\u606F\u2026",
    "Message Antigravity...": "\u7ED9 Antigravity \u53D1\u6D88\u606F\u2026",
    "Add context": "\u6DFB\u52A0\u4E0A\u4E0B\u6587",
    "Attach file": "\u9644\u52A0\u6587\u4EF6",
    "Upload image": "\u4E0A\u4F20\u56FE\u7247",
    "Record voice memo": "\u5F55\u5236\u8BED\u97F3\u5907\u5FD8",
    "Start Voice mode": "\u5F00\u542F\u8BED\u97F3\u6A21\u5F0F",
    "Send": "\u53D1\u9001",
    "Stop": "\u505C\u6B62",
    "Stop execution": "\u505C\u6B62\u6267\u884C",
    "Cancel": "\u53D6\u6D88",
    "Cancel (\u2303C)": "\u53D6\u6D88 (\u2303C)",
    "Confirm": "\u786E\u8BA4",
    "Continue": "\u7EE7\u7EED",
    "Proceed": "\u7EE7\u7EED\u6267\u884C",
    "Submit": "\u63D0\u4EA4",
    "Save": "\u4FDD\u5B58",
    "Apply": "\u5E94\u7528",
    "Reset": "\u91CD\u7F6E",
    "Restore": "\u6062\u590D",
    "Clear": "\u6E05\u7A7A",
    "Close": "\u5173\u95ED",
    "Open": "\u6253\u5F00",
    "Edit": "\u7F16\u8F91",
    "Delete": "\u5220\u9664",
    "Remove": "\u79FB\u9664",
    "Add": "\u6DFB\u52A0",
    "Create": "\u521B\u5EFA",
    "Update": "\u66F4\u65B0",
    "Refresh": "\u5237\u65B0",
    "Reload": "\u91CD\u65B0\u52A0\u8F7D",
    "Retry": "\u91CD\u8BD5",
    "Copy": "\u590D\u5236",
    "Copied": "\u5DF2\u590D\u5236",
    "Paste": "\u7C98\u8D34",
    "Download": "\u4E0B\u8F7D",
    "Export": "\u5BFC\u51FA",
    "Import": "\u5BFC\u5165",
    "Share": "\u5206\u4EAB",
    "Enable": "\u542F\u7528",
    "Disable": "\u505C\u7528",
    "Enabled": "\u5DF2\u542F\u7528",
    "Disabled": "\u5DF2\u505C\u7528",
    "Install": "\u5B89\u88C5",
    "Uninstall": "\u5378\u8F7D",
    "Accept": "\u63A5\u53D7",
    "Accept all": "\u5168\u90E8\u63A5\u53D7",
    "Accept All": "\u5168\u90E8\u63A5\u53D7",
    "Reject": "\u62D2\u7EDD",
    "Reject all": "\u5168\u90E8\u62D2\u7EDD",
    "Reject All": "\u5168\u90E8\u62D2\u7EDD",
    "Allow": "\u5141\u8BB8",
    "Always allow": "\u59CB\u7EC8\u5141\u8BB8",
    "Deny": "\u62D2\u7EDD",
    "Approve": "\u6279\u51C6",
    "Dismiss": "\u5FFD\u7565",
    "Skip": "\u8DF3\u8FC7",
    "Undo": "\u64A4\u9500",
    "Undo to this point": "\u56DE\u9000\u5230\u6B64\u6B65\u9AA4",
    "Redo": "\u91CD\u505A",
    "Expand": "\u5C55\u5F00",
    "Collapse": "\u6536\u8D77",
    "Show more": "\u5C55\u5F00\u66F4\u591A",
    "Show less": "\u6536\u8D77\u5185\u5BB9",
    "See all": "\u67E5\u770B\u5168\u90E8",
    "More actions": "\u66F4\u591A\u64CD\u4F5C",
    "More options": "\u66F4\u591A\u9009\u9879",
    "Good response": "\u8D5E\u4E00\u4E2A",
    "Bad response": "\u8E29\u4E00\u4E0B",
    "Fold code block": "\u6298\u53E0\u4EE3\u7801\u5757",
    "Unfold code block": "\u5C55\u5F00\u4EE3\u7801\u5757",
    "Add inline comment": "\u6DFB\u52A0\u884C\u5185\u8BC4\u8BBA",
    "Ran": "\u5DF2\u8FD0\u884C",
    "Read": "\u5DF2\u8BFB\u53D6",
    "Edited": "\u5DF2\u7F16\u8F91",
    "Created": "\u5DF2\u521B\u5EFA",
    "Deleted": "\u5DF2\u5220\u9664",
    "Searched": "\u5DF2\u641C\u7D22",
    // 模型与设置常用项
    "Model": "\u6A21\u578B",
    "Models": "\u6A21\u578B",
    "Select model": "\u9009\u62E9\u6A21\u578B",
    "Reasoning": "\u63A8\u7406",
    "Effort": "\u601D\u8003\u5F3A\u5EA6",
    "Low": "\u4F4E",
    "Medium": "\u4E2D",
    "High": "\u9AD8",
    "Extra High": "\u6781\u9AD8",
    "Theme": "\u4E3B\u9898",
    "Appearance": "\u5916\u89C2",
    "Light": "\u6D45\u8272",
    "Dark": "\u6DF1\u8272",
    "System": "\u8DDF\u968F\u7CFB\u7EDF",
    "General": "\u901A\u7528",
    "Permissions": "\u6743\u9650",
    "Security": "\u5B89\u5168",
    "Privacy": "\u9690\u79C1",
    "Notifications": "\u901A\u77E5",
    "Shortcuts": "\u5FEB\u6377\u952E",
    "Keyboard Shortcuts": "\u952E\u76D8\u5FEB\u6377\u952E",
    "Language": "\u8BED\u8A00",
    "Advanced": "\u9AD8\u7EA7",
    "Experimental": "\u5B9E\u9A8C\u6027\u529F\u80FD",
    "CLI Project": "CLI \u9879\u76EE",
    "Local": "\u672C\u5730",
    "Remote": "\u8FDC\u7A0B",
    "Default": "\u9ED8\u8BA4",
    "Custom": "\u81EA\u5B9A\u4E49",
    "None": "\u65E0",
    "On": "\u5F00",
    "Off": "\u5173",
    "Yes": "\u662F",
    "No": "\u5426",
    "OK": "\u786E\u5B9A",
    "Analyzed": "\u5DF2\u5206\u6790",
    "Executed": "\u5DF2\u6267\u884C",
    "Sidebar": "\u4FA7\u8FB9\u680F",
    "Breadcrumb": "\u9762\u5305\u5C51\u5BFC\u822A",
    "Response actions": "\u56DE\u590D\u64CD\u4F5C",
    "File Viewer": "\u6587\u4EF6\u67E5\u770B\u5668",
    "File Viewer header": "\u6587\u4EF6\u67E5\u770B\u5668\u9876\u680F",
    "File path breadcrumbs": "\u6587\u4EF6\u8DEF\u5F84\u5BFC\u822A"
  },
  patterns: [
    { pattern: "^See all \\((\\d+)\\)$", replace: "\u67E5\u770B\u5168\u90E8 ($1)" },
    { pattern: "^(\\d+) files? changed$", replace: "\u5DF2\u4FEE\u6539 $1 \u4E2A\u6587\u4EF6" },
    { pattern: "^Worked for (.+)$", replace: "\u5DF2\u8017\u65F6 $1" },
    { pattern: "^Thought for (.+)$", replace: "\u5DF2\u601D\u8003 $1" },
    { pattern: "^Turn (\\d+) of (\\d+)$", replace: "\u7B2C $1 / $2 \u8F6E" },
    { pattern: "^Plan, (\\d+) of (\\d+) steps done$", replace: "\u8BA1\u5212\u8FDB\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65" },
    { pattern: "^(\\d+)/(\\d+) steps\\. Show plan$", replace: "$1/$2 \u6B65 \xB7 \u67E5\u770B\u8BA1\u5212" },
    { pattern: "^(\\d+)/(\\d+) steps$", replace: "\u8FDB\u5EA6 $1/$2 \u6B65" },
    { pattern: "^(\\d+) lines? added, (\\d+) lines? removed$", replace: "\u65B0\u589E $1 \u884C\uFF0C\u5220\u9664 $2 \u884C" },
    { pattern: "^Load older messages, showing (\\d+) of (\\d+)$", replace: "\u52A0\u8F7D\u66F4\u65E9\u6D88\u606F\uFF08\u5F53\u524D\u663E\u793A $1 / $2\uFF09" },
    { pattern: "^Fold lines (\\d+)-(\\d+)$", replace: "\u6298\u53E0\u7B2C $1-$2 \u884C" },
    { pattern: "^Unfold lines (\\d+)-(\\d+)$", replace: "\u5C55\u5F00\u7B2C $1-$2 \u884C" },
    { pattern: "^Close (.+)$", replace: "\u5173\u95ED $1" },
    { pattern: "^Project: (.+)$", replace: "\u9879\u76EE\uFF1A$1" },
    { pattern: "^Conversation: (.+)$", replace: "\u5BF9\u8BDD\uFF1A$1" },
    { pattern: "^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$", replace: "\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1\uFF08\u5E94\u7528\u4E8E /btw \u4E0E\u4E0B\u4E00\u8F6E\u6D88\u606F\uFF09" },
    { pattern: "^Select model, current: (.+)$", replace: "\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1" },
    { pattern: "^(\\d+)s ago$", replace: "$1 \u79D2\u524D" },
    { pattern: "^(\\d+)m ago$", replace: "$1 \u5206\u949F\u524D" },
    { pattern: "^(\\d+)h ago$", replace: "$1 \u5C0F\u65F6\u524D" },
    { pattern: "^(\\d+)d ago$", replace: "$1 \u5929\u524D" },
    { pattern: "^Just now$", flags: "i", replace: "\u521A\u521A" },
    { pattern: "^(\\d+) results?$", replace: "$1 \u6761\u7ED3\u679C" },
    { pattern: "^(\\d+) items?$", replace: "$1 \u9879" },
    { pattern: "^(\\d+) errors?$", replace: "$1 \u4E2A\u9519\u8BEF" },
    { pattern: "^(\\d+) warnings?$", replace: "$1 \u4E2A\u8B66\u544A" }
  ],
  pluginUi: {
    "brand.subtitle": "Layer 1 \u5B98\u65B9\u5408\u89C4\u5F15\u64CE \xB7 \u66F4\u65B0\u4E8E {time}",
    "topbar.theme": "\u4E3B\u9898: {theme}",
    "topbar.refresh": "\u5237\u65B0\u989D\u5EA6",
    "topbar.refreshing": "\u5237\u65B0\u4E2D...",
    "tab.monitor": "\u5B9E\u65F6\u6D6E\u7A97",
    "tab.quota": "Model Lab \u4E0E\u989D\u5EA6",
    "tab.analytics": "\u7528\u91CF\u4E0E\u70ED\u529B\u56FE",
    "tab.search": "\u5168\u6587\u641C\u7D22\u7BA1\u7406",
    "tab.hooks": "\u5408\u89C4\u4E0E Hooks",
    "tab.settings": "\u8BBE\u7F6E\u603B\u5F00\u5173",
    "settings.appearance.title": "\u5149\u5B66\u5916\u89C2\u4E0E\u52A8\u6548\u8BBE\u7F6E",
    "settings.appearance.theme": "\u9762\u677F\u89C6\u89C9\u4E3B\u9898",
    "settings.appearance.theme.desc": "\u51C0\u5BA4\u81EA\u7ED8\u5149\u5B66\u4E3B\u9898\uFF0C\u652F\u6301\u5373\u65F6\u5207\u6362\u5E76\u6301\u4E45\u5316",
    "settings.theme.obsidian": "\u6697\u9ED1\u66DC\u77F3",
    "settings.theme.crystal": "\u65E5\u5149\u6C34\u6676",
    "settings.theme.host": "\u8DDF\u968F\u5BBF\u4E3B",
    "settings.i18n.title": "\u5168\u5C40\u6C49\u5316\u4E0E\u591A\u8BED\u8A00\u8BBE\u7F6E\uFF08i18n\uFF09",
    "settings.i18n.enabled": "\u542F\u7528\u5168\u5C40\u6C49\u5316\u4E0E\u591A\u8BED\u8A00\u5207\u6362",
    "settings.i18n.enabled.desc": "\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5B9E\u65F6\u7FFB\u8BD1\uFF08\u7EDD\u4E0D\u4FEE\u6539\u5BA2\u6237\u7AEF\u7A0B\u5E8F\u6587\u4EF6\uFF09\uFF1B\u5173\u95ED\u540E\u7ACB\u5373\u8FD8\u539F\u539F\u7248\u754C\u9762",
    "settings.i18n.hostUi": "\u6C49\u5316 Antigravity \u5BA2\u6237\u7AEF\u754C\u9762",
    "settings.i18n.hostUi.desc": "\u7CBE\u51C6\u7FFB\u8BD1\u4FA7\u8FB9\u680F\u3001\u83DC\u5355\u3001\u5DE5\u5177\u680F\u3001\u5360\u4F4D\u63D0\u793A\u4E0E\u6C14\u6CE1\uFF0C\u4E25\u683C\u8DF3\u8FC7\u4EE3\u7801\u533A\u4E0E\u804A\u5929\u6B63\u6587",
    "settings.i18n.pluginUi": "\u540C\u6B65\u5207\u6362\u63D2\u4EF6\u770B\u677F\u754C\u9762\u8BED\u8A00",
    "settings.i18n.pluginUi.desc": "\u8BA9 Agy Prism Suite \u770B\u677F\u9875\u7B7E\u4E0E\u8BBE\u7F6E\u9762\u677F\u540C\u6B65\u5207\u6362\u4E3A\u6240\u9009\u8BED\u8A00",
    "settings.i18n.lang": "\u5F53\u524D\u754C\u9762\u8BED\u8A00",
    "settings.i18n.lang.desc": "\u652F\u6301\u7B80\u4F53\u4E2D\u6587\u3001\u7E41\u4F53\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u5E76\u81EA\u52A8\u8BC6\u522B PLUGIN_DATA/locales/*.json \u6269\u5C55\u8BED\u8A00\u5305",
    "settings.i18n.future": "\u9884\u7559\u5176\u4ED6\u8BED\u8A00\u6269\u5C55\u5165\u53E3\u4E0E\u5916\u6302\u8BED\u8A00\u5305",
    "settings.i18n.exportBtn": "\u5BFC\u51FA\u81EA\u5B9A\u4E49\u8BED\u8A00\u5305\u6A21\u677F",
    "settings.layer1.title": "Layer 1 \u5B98\u65B9\u529F\u80FD\u603B\u5F00\u5173",
    "settings.autoTitle.title": "\u4F1A\u8BDD\u81EA\u52A8\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7EA7 / \u81EA\u5B9A\u4E49\u547D\u540D\u89C4\u5219\uFF09",
    "settings.fastSuite.title": "agy-fast \u52A0\u901F\u5F15\u64CE\u7EC6\u7C92\u5EA6\u5F00\u5173\u4E0E\u4E0A\u6E38\u540C\u6B65\uFF08INK-Q/agy-fast \xB7 MIT\uFF09",
    "settings.layer2.title": "Layer 2 \u53EF\u9009 CDP \u7F8E\u5316\u4E0E\u5FEB\u6377\u4EA4\u4E92\uFF08Phase 4 \u89E3\u8026\u5C42\uFF09"
  }
};

// src/i18n/locales/zh-TW.ts
var LOCALE_ZH_TW = {
  code: "zh-TW",
  name: "Traditional Chinese",
  nativeName: "\u7E41\u9AD4\u4E2D\u6587",
  direction: "ltr",
  builtin: true,
  exact: {
    // 頂欄與導覽
    "Overview": "\u7E3D\u89BD",
    "Projects": "\u5C08\u6848",
    "Project": "\u5C08\u6848",
    "Workspace": "\u5DE5\u4F5C\u5340",
    "Workspaces": "\u5DE5\u4F5C\u5340",
    "Inbox": "\u6536\u4EF6\u5323",
    "Automations": "\u81EA\u52D5\u5316",
    "Customizations": "\u81EA\u8A02\u9805\u76EE",
    "Plugins": "\u5916\u639B\u7A0B\u5F0F",
    "Plugin": "\u5916\u639B\u7A0B\u5F0F",
    "Marketplace": "\u5916\u639B\u5E02\u96C6",
    "Installed": "\u5DF2\u5B89\u88DD",
    "Browse": "\u700F\u89BD",
    "Skills": "\u6280\u80FD",
    "Rules": "\u898F\u5247",
    "Hooks": "\u639B\u9264",
    "Workflows": "\u5DE5\u4F5C\u6D41\u7A0B",
    "MCP Servers": "MCP \u670D\u52D9",
    "Settings": "\u8A2D\u5B9A",
    "Preferences": "\u504F\u597D\u8A2D\u5B9A",
    "Account": "\u5E33\u6236",
    "Sign in": "\u767B\u5165",
    "Sign out": "\u767B\u51FA",
    "Help": "\u8AAA\u660E",
    "Documentation": "\u6587\u4EF6",
    "Feedback": "\u610F\u898B\u56DE\u994B",
    "Changelog": "\u66F4\u65B0\u65E5\u8A8C",
    "About": "\u95DC\u65BC",
    // 側邊欄與對話管理
    "New Conversation": "\u65B0\u589E\u5C0D\u8A71",
    "New conversation": "\u65B0\u589E\u5C0D\u8A71",
    "New Chat": "\u65B0\u589E\u5C0D\u8A71",
    "New Conversation in Project": "\u5728\u5C08\u6848\u4E2D\u65B0\u589E\u5C0D\u8A71",
    "New tab": "\u65B0\u5206\u9801",
    "New Tab": "\u65B0\u5206\u9801",
    "Create New Project": "\u5EFA\u7ACB\u65B0\u5C08\u6848",
    "Open Project": "\u958B\u555F\u5C08\u6848",
    "Open Folder": "\u958B\u555F\u8CC7\u6599\u593E",
    "Recent": "\u6700\u8FD1\u4F7F\u7528",
    "Pinned": "\u5DF2\u91D8\u9078",
    "Starred": "\u5DF2\u52A0\u661F\u865F",
    "Archived": "\u5DF2\u5C01\u5B58",
    "All conversations": "\u6240\u6709\u5C0D\u8A71",
    "Search Conversations": "\u641C\u5C0B\u5C0D\u8A71",
    "Search conversations": "\u641C\u5C0B\u5C0D\u8A71",
    "Search conversations...": "\u641C\u5C0B\u5C0D\u8A71\u2026",
    "No conversations yet": "\u5C1A\u7121\u5C0D\u8A71\u7D00\u9304",
    "No results found": "\u627E\u4E0D\u5230\u7B26\u5408\u7684\u7D50\u679C",
    "Conversation Log": "\u5C0D\u8A71\u8A18\u9304",
    "Conversation turns": "\u5C0D\u8A71\u8F2A\u6B21",
    "Load older messages": "\u8F09\u5165\u8F03\u820A\u8A0A\u606F",
    "Scroll to Bottom": "\u6372\u52D5\u81F3\u5E95\u90E8",
    "Pin conversation": "\u91D8\u9078\u5C0D\u8A71",
    "Unpin conversation": "\u53D6\u6D88\u91D8\u9078",
    "Star conversation": "\u52A0\u4E0A\u661F\u865F",
    "Unstar conversation": "\u53D6\u6D88\u661F\u865F",
    "Archive conversation": "\u5C01\u5B58\u5C0D\u8A71",
    "Unarchive conversation": "\u53D6\u6D88\u5C01\u5B58",
    "Delete conversation": "\u522A\u9664\u5C0D\u8A71",
    "Rename conversation": "\u91CD\u65B0\u547D\u540D\u5C0D\u8A71",
    "Duplicate conversation": "\u8907\u88FD\u5C0D\u8A71",
    "Project options": "\u5C08\u6848\u9078\u9805",
    "Customize Sections": "\u81EA\u8A02\u5206\u5340",
    "Display Options": "\u986F\u793A\u9078\u9805",
    "Show or Hide Plugins": "\u986F\u793A\u6216\u96B1\u85CF\u5916\u639B",
    "Toggle Sidebar": "\u5207\u63DB\u5074\u908A\u6B04",
    "Toggle sidebar": "\u5207\u63DB\u5074\u908A\u6B04",
    "Toggle Side Panel": "\u5207\u63DB\u53F3\u5074\u9762\u677F",
    "Toggle Overview Panel": "\u5207\u63DB\u7E3D\u89BD\u9762\u677F",
    "Go Back": "\u8FD4\u56DE",
    "Go Forward": "\u524D\u9032",
    // 對話工作區、面板與工具列
    "Files": "\u6A94\u6848",
    "Changes": "\u8B8A\u66F4",
    "Terminal": "\u7D42\u7AEF\u6A5F",
    "Search": "\u641C\u5C0B",
    "Review": "\u6AA2\u95B1",
    "Diff": "\u5DEE\u7570\u6BD4\u8F03",
    "View Diff": "\u6AA2\u8996\u5DEE\u7570",
    "History": "\u6B77\u53F2\u7D00\u9304",
    "Background Tasks": "\u80CC\u666F\u5DE5\u4F5C",
    "Subagents": "\u5B50\u4EE3\u7406",
    "Artifacts": "\u7522\u51FA\u7269",
    "Plan": "\u8A08\u756B",
    "Planning": "\u898F\u5283\u6A21\u5F0F",
    "Fast": "\u6975\u901F\u6A21\u5F0F",
    "Turbo": "\u52A0\u901F\u6A21\u5F0F",
    "Auto": "\u81EA\u52D5\u6A21\u5F0F",
    "Ask": "\u8A62\u554F\u6A21\u5F0F",
    "Agent": "\u4EE3\u7406",
    "Agents": "\u4EE3\u7406",
    "Swarm": "\u8702\u7FA4\u5354\u4F5C",
    "Browser": "\u700F\u89BD\u5668",
    "Editor": "\u7DE8\u8F2F\u5668",
    "Explorer": "\u6A94\u6848\u7E3D\u7BA1",
    "Outline": "\u5927\u7DB1",
    "Timeline": "\u6642\u9593\u8EF8",
    "Problems": "\u554F\u984C",
    "Output": "\u8F38\u51FA",
    "Console": "\u4E3B\u63A7\u53F0",
    "Debug": "\u5075\u932F",
    // 對話狀態與角色提示
    "You said": "\u4F60\u7684\u63D0\u554F",
    "Agent said": "\u52A9\u624B\u56DE\u8986",
    "Agent working": "\u52A9\u624B\u8655\u7406\u4E2D",
    "Thinking": "\u601D\u8003\u4E2D",
    "Thinking...": "\u6B63\u5728\u601D\u8003\u2026",
    "Working": "\u8655\u7406\u4E2D",
    "Working...": "\u6B63\u5728\u8655\u7406\u2026",
    "Running": "\u57F7\u884C\u4E2D",
    "Running...": "\u6B63\u5728\u57F7\u884C\u2026",
    "In progress": "\u9032\u884C\u4E2D",
    "Not started": "\u5C1A\u672A\u958B\u59CB",
    "Pending": "\u7B49\u5F85\u4E2D",
    "Queued": "\u6392\u968A\u4E2D",
    "Completed": "\u5DF2\u5B8C\u6210",
    "Done": "\u5B8C\u6210",
    "Failed": "\u5931\u6557",
    "Error": "\u932F\u8AA4",
    "Warning": "\u8B66\u544A",
    "Cancelled": "\u5DF2\u53D6\u6D88",
    "Canceled": "\u5DF2\u53D6\u6D88",
    "Paused": "\u5DF2\u66AB\u505C",
    "Waiting": "\u7B49\u5F85\u4E2D",
    "Idle": "\u9592\u7F6E",
    "Ready": "\u5C31\u7DD2",
    "Connected": "\u5DF2\u9023\u7DDA",
    "Disconnected": "\u5DF2\u4E2D\u65B7\u9023\u7DDA",
    "Loading...": "\u8F09\u5165\u4E2D\u2026",
    "Saving...": "\u5132\u5B58\u4E2D\u2026",
    // 輸入框與操作按鈕
    "Ask anything": "\u8F38\u5165\u4EFB\u4F55\u554F\u984C",
    "Ask anything...": "\u8F38\u5165\u4EFB\u4F55\u554F\u984C\u2026",
    "Ask a follow-up...": "\u7E7C\u7E8C\u8FFD\u554F\u2026",
    "Type a message...": "\u8F38\u5165\u8A0A\u606F\u2026",
    "Message Antigravity...": "\u50B3\u9001\u8A0A\u606F\u7D66 Antigravity\u2026",
    "Add context": "\u52A0\u5165\u4E0A\u4E0B\u6587",
    "Attach file": "\u9644\u52A0\u6A94\u6848",
    "Upload image": "\u4E0A\u50B3\u5716\u7247",
    "Record voice memo": "\u9304\u88FD\u8A9E\u97F3\u5099\u5FD8",
    "Start Voice mode": "\u555F\u52D5\u8A9E\u97F3\u6A21\u5F0F",
    "Send": "\u50B3\u9001",
    "Stop": "\u505C\u6B62",
    "Stop execution": "\u505C\u6B62\u57F7\u884C",
    "Cancel": "\u53D6\u6D88",
    "Cancel (\u2303C)": "\u53D6\u6D88 (\u2303C)",
    "Confirm": "\u78BA\u8A8D",
    "Continue": "\u7E7C\u7E8C",
    "Proceed": "\u7E7C\u7E8C\u57F7\u884C",
    "Submit": "\u9001\u51FA",
    "Save": "\u5132\u5B58",
    "Apply": "\u5957\u7528",
    "Reset": "\u91CD\u8A2D",
    "Restore": "\u9084\u539F",
    "Clear": "\u6E05\u9664",
    "Close": "\u95DC\u9589",
    "Open": "\u958B\u555F",
    "Edit": "\u7DE8\u8F2F",
    "Delete": "\u522A\u9664",
    "Remove": "\u79FB\u9664",
    "Add": "\u65B0\u589E",
    "Create": "\u5EFA\u7ACB",
    "Update": "\u66F4\u65B0",
    "Refresh": "\u91CD\u65B0\u6574\u7406",
    "Reload": "\u91CD\u65B0\u8F09\u5165",
    "Retry": "\u91CD\u8A66",
    "Copy": "\u8907\u88FD",
    "Copied": "\u5DF2\u8907\u88FD",
    "Paste": "\u8CBC\u4E0A",
    "Download": "\u4E0B\u8F09",
    "Export": "\u532F\u51FA",
    "Import": "\u532F\u5165",
    "Share": "\u5206\u4EAB",
    "Enable": "\u555F\u7528",
    "Disable": "\u505C\u7528",
    "Enabled": "\u5DF2\u555F\u7528",
    "Disabled": "\u5DF2\u505C\u7528",
    "Install": "\u5B89\u88DD",
    "Uninstall": "\u89E3\u9664\u5B89\u88DD",
    "Accept": "\u63A5\u53D7",
    "Accept all": "\u5168\u90E8\u63A5\u53D7",
    "Accept All": "\u5168\u90E8\u63A5\u53D7",
    "Reject": "\u62D2\u7D55",
    "Reject all": "\u5168\u90E8\u62D2\u7D55",
    "Reject All": "\u5168\u90E8\u62D2\u7D55",
    "Allow": "\u5141\u8A31",
    "Always allow": "\u4E00\u5F8B\u5141\u8A31",
    "Deny": "\u62D2\u7D55",
    "Approve": "\u6838\u51C6",
    "Dismiss": "\u7565\u904E",
    "Skip": "\u7565\u904E",
    "Undo": "\u5FA9\u539F",
    "Undo to this point": "\u5FA9\u539F\u81F3\u6B64\u6B65\u9A5F",
    "Redo": "\u91CD\u505A",
    "Expand": "\u5C55\u958B",
    "Collapse": "\u647A\u758A",
    "Show more": "\u986F\u793A\u66F4\u591A",
    "Show less": "\u986F\u793A\u8F03\u5C11",
    "See all": "\u6AA2\u8996\u5168\u90E8",
    "More actions": "\u66F4\u591A\u52D5\u4F5C",
    "More options": "\u66F4\u591A\u9078\u9805",
    "Good response": "\u512A\u8CEA\u56DE\u8986",
    "Bad response": "\u4E0D\u4F73\u56DE\u8986",
    "Fold code block": "\u647A\u758A\u7A0B\u5F0F\u78BC\u5340\u584A",
    "Unfold code block": "\u5C55\u958B\u7A0B\u5F0F\u78BC\u5340\u584A",
    "Add inline comment": "\u65B0\u589E\u884C\u5167\u8A3B\u89E3",
    "Ran": "\u5DF2\u57F7\u884C",
    "Read": "\u5DF2\u8B80\u53D6",
    "Edited": "\u5DF2\u7DE8\u8F2F",
    "Created": "\u5DF2\u5EFA\u7ACB",
    "Deleted": "\u5DF2\u522A\u9664",
    "Searched": "\u5DF2\u641C\u5C0B",
    // 模型與設定常用項
    "Model": "\u6A21\u578B",
    "Models": "\u6A21\u578B",
    "Select model": "\u9078\u64C7\u6A21\u578B",
    "Reasoning": "\u63A8\u7406",
    "Effort": "\u601D\u8003\u5F37\u5EA6",
    "Low": "\u4F4E",
    "Medium": "\u4E2D",
    "High": "\u9AD8",
    "Extra High": "\u6975\u9AD8",
    "Theme": "\u4F48\u666F\u4E3B\u984C",
    "Appearance": "\u5916\u89C0",
    "Light": "\u6DFA\u8272",
    "Dark": "\u6DF1\u8272",
    "System": "\u8DDF\u96A8\u7CFB\u7D71",
    "General": "\u4E00\u822C",
    "Permissions": "\u6B0A\u9650",
    "Security": "\u5B89\u5168\u6027",
    "Privacy": "\u96B1\u79C1\u6B0A",
    "Notifications": "\u901A\u77E5",
    "Shortcuts": "\u5FEB\u6377\u9375",
    "Keyboard Shortcuts": "\u9375\u76E4\u5FEB\u6377\u9375",
    "Language": "\u8A9E\u8A00",
    "Advanced": "\u9032\u968E",
    "Experimental": "\u5BE6\u9A57\u6027\u529F\u80FD",
    "CLI Project": "CLI \u5C08\u6848",
    "Local": "\u672C\u6A5F",
    "Remote": "\u9060\u7AEF",
    "Default": "\u9810\u8A2D",
    "Custom": "\u81EA\u8A02",
    "None": "\u7121",
    "On": "\u958B",
    "Off": "\u95DC",
    "Yes": "\u662F",
    "No": "\u5426",
    "OK": "\u78BA\u5B9A",
    "Analyzed": "\u5DF2\u5206\u6790",
    "Executed": "\u5DF2\u57F7\u884C",
    "Sidebar": "\u5074\u908A\u6B04",
    "Breadcrumb": "\u9EB5\u5305\u5C51\u5C0E\u89BD",
    "Response actions": "\u56DE\u8986\u64CD\u4F5C",
    "File Viewer": "\u6A94\u6848\u6AA2\u8996\u5668",
    "File Viewer header": "\u6A94\u6848\u6AA2\u8996\u5668\u9802\u6B04",
    "File path breadcrumbs": "\u6A94\u6848\u8DEF\u5F91\u5C0E\u89BD"
  },
  patterns: [
    { pattern: "^See all \\((\\d+)\\)$", replace: "\u6AA2\u8996\u5168\u90E8 ($1)" },
    { pattern: "^(\\d+) files? changed$", replace: "\u5DF2\u8B8A\u66F4 $1 \u500B\u6A94\u6848" },
    { pattern: "^Worked for (.+)$", replace: "\u5DF2\u8017\u6642 $1" },
    { pattern: "^Thought for (.+)$", replace: "\u5DF2\u601D\u8003 $1" },
    { pattern: "^Turn (\\d+) of (\\d+)$", replace: "\u7B2C $1 / $2 \u8F2A" },
    { pattern: "^Plan, (\\d+) of (\\d+) steps done$", replace: "\u8A08\u756B\u9032\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65" },
    { pattern: "^(\\d+)/(\\d+) steps\\. Show plan$", replace: "$1/$2 \u6B65 \xB7 \u6AA2\u8996\u8A08\u756B" },
    { pattern: "^(\\d+)/(\\d+) steps$", replace: "\u9032\u5EA6 $1/$2 \u6B65" },
    { pattern: "^(\\d+) lines? added, (\\d+) lines? removed$", replace: "\u65B0\u589E $1 \u884C\uFF0C\u79FB\u9664 $2 \u884C" },
    { pattern: "^Load older messages, showing (\\d+) of (\\d+)$", replace: "\u8F09\u5165\u8F03\u820A\u8A0A\u606F\uFF08\u76EE\u524D\u986F\u793A $1 / $2\uFF09" },
    { pattern: "^Fold lines (\\d+)-(\\d+)$", replace: "\u647A\u758A\u7B2C $1-$2 \u884C" },
    { pattern: "^Unfold lines (\\d+)-(\\d+)$", replace: "\u5C55\u958B\u7B2C $1-$2 \u884C" },
    { pattern: "^Close (.+)$", replace: "\u95DC\u9589 $1" },
    { pattern: "^Project: (.+)$", replace: "\u5C08\u6848\uFF1A$1" },
    { pattern: "^Conversation: (.+)$", replace: "\u5C0D\u8A71\uFF1A$1" },
    { pattern: "^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$", replace: "\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1\uFF08\u5957\u7528\u65BC /btw \u8207\u4E0B\u4E00\u8F2A\u8A0A\u606F\uFF09" },
    { pattern: "^Select model, current: (.+)$", replace: "\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1" },
    { pattern: "^(\\d+)s ago$", replace: "$1 \u79D2\u524D" },
    { pattern: "^(\\d+)m ago$", replace: "$1 \u5206\u9418\u524D" },
    { pattern: "^(\\d+)h ago$", replace: "$1 \u5C0F\u6642\u524D" },
    { pattern: "^(\\d+)d ago$", replace: "$1 \u5929\u524D" },
    { pattern: "^Just now$", flags: "i", replace: "\u525B\u525B" },
    { pattern: "^(\\d+) results?$", replace: "$1 \u7B46\u7D50\u679C" },
    { pattern: "^(\\d+) items?$", replace: "$1 \u500B\u9805\u76EE" },
    { pattern: "^(\\d+) errors?$", replace: "$1 \u500B\u932F\u8AA4" },
    { pattern: "^(\\d+) warnings?$", replace: "$1 \u500B\u8B66\u544A" }
  ],
  pluginUi: {
    "brand.subtitle": "Layer 1 \u5B98\u65B9\u5408\u898F\u5F15\u64CE \xB7 \u66F4\u65B0\u65BC {time}",
    "topbar.theme": "\u4E3B\u984C: {theme}",
    "topbar.refresh": "\u91CD\u65B0\u6574\u7406\u984D\u5EA6",
    "topbar.refreshing": "\u66F4\u65B0\u4E2D...",
    "tab.monitor": "\u5373\u6642\u6D6E\u7A97",
    "tab.quota": "Model Lab \u8207\u984D\u5EA6",
    "tab.analytics": "\u7528\u91CF\u8207\u71B1\u529B\u5716",
    "tab.search": "\u5168\u6587\u641C\u5C0B\u7BA1\u7406",
    "tab.hooks": "\u5408\u898F\u8207 Hooks",
    "tab.settings": "\u8A2D\u5B9A\u7E3D\u958B\u95DC",
    "settings.appearance.title": "\u5149\u5B78\u5916\u89C0\u8207\u52D5\u6548\u8A2D\u5B9A",
    "settings.appearance.theme": "\u9762\u677F\u8996\u89BA\u4E3B\u984C",
    "settings.appearance.theme.desc": "\u6DE8\u5BA4\u81EA\u7E6A\u5149\u5B78\u4E3B\u984C\uFF0C\u652F\u63F4\u5373\u6642\u5207\u63DB\u4E26\u6301\u4E45\u5316",
    "settings.theme.obsidian": "\u6697\u9ED1\u66DC\u77F3",
    "settings.theme.crystal": "\u65E5\u5149\u6C34\u6676",
    "settings.theme.host": "\u8DDF\u96A8\u5BBF\u4E3B",
    "settings.i18n.title": "\u5168\u57DF\u6F22\u5316\u8207\u591A\u8A9E\u8A00\u8A2D\u5B9A\uFF08i18n\uFF09",
    "settings.i18n.enabled": "\u555F\u7528\u5168\u57DF\u6F22\u5316\u8207\u591A\u8A9E\u8A00\u5207\u63DB",
    "settings.i18n.enabled.desc": "\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5373\u6642\u7FFB\u8B6F\uFF08\u7D55\u4E0D\u4FEE\u6539\u7528\u6236\u7AEF\u7A0B\u5F0F\u6A94\u6848\uFF09\uFF1B\u95DC\u9589\u5F8C\u7ACB\u5373\u9084\u539F\u539F\u7248\u4ECB\u9762",
    "settings.i18n.hostUi": "\u6F22\u5316 Antigravity \u7528\u6236\u7AEF\u4ECB\u9762",
    "settings.i18n.hostUi.desc": "\u7CBE\u6E96\u7FFB\u8B6F\u5074\u908A\u6B04\u3001\u9078\u55AE\u3001\u5DE5\u5177\u5217\u3001\u9810\u7559\u6587\u5B57\u8207\u6C23\u6CE1\uFF0C\u56B4\u683C\u8DF3\u904E\u7A0B\u5F0F\u78BC\u8207\u5C0D\u8A71\u6B63\u6587",
    "settings.i18n.pluginUi": "\u540C\u6B65\u5207\u63DB\u5916\u639B\u770B\u677F\u4ECB\u9762\u8A9E\u8A00",
    "settings.i18n.pluginUi.desc": "\u8B93 Agy Prism Suite \u770B\u677F\u5206\u9801\u8207\u8A2D\u5B9A\u9762\u677F\u540C\u6B65\u5207\u63DB\u70BA\u6240\u9078\u8A9E\u8A00",
    "settings.i18n.lang": "\u76EE\u524D\u4ECB\u9762\u8A9E\u8A00",
    "settings.i18n.lang.desc": "\u652F\u63F4\u7C21\u9AD4\u4E2D\u6587\u3001\u7E41\u9AD4\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u4E26\u81EA\u52D5\u5075\u6E2C PLUGIN_DATA/locales/*.json \u64F4\u5145\u8A9E\u8A00\u5305",
    "settings.i18n.future": "\u9810\u7559\u5176\u4ED6\u8A9E\u8A00\u64F4\u5145\u5165\u53E3\u8207\u5916\u639B\u8A9E\u8A00\u5305",
    "settings.i18n.exportBtn": "\u532F\u51FA\u81EA\u8A02\u8A9E\u8A00\u5305\u7BC4\u672C",
    "settings.layer1.title": "Layer 1 \u5B98\u65B9\u529F\u80FD\u7E3D\u958B\u95DC",
    "settings.autoTitle.title": "\u5C0D\u8A71\u81EA\u52D5\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7D1A / \u81EA\u8A02\u547D\u540D\u898F\u5247\uFF09",
    "settings.fastSuite.title": "agy-fast \u52A0\u901F\u5F15\u64CE\u7D30\u7C92\u5EA6\u958B\u95DC\u8207\u4E0A\u6E38\u540C\u6B65\uFF08INK-Q/agy-fast \xB7 MIT\uFF09",
    "settings.layer2.title": "Layer 2 \u53EF\u9078 CDP \u7F8E\u5316\u8207\u5FEB\u6377\u4E92\u52D5\uFF08Phase 4 \u89E3\u8026\u5C64\uFF09"
  }
};

// src/i18n/registry.ts
var BUILTIN_LOCALE_PACKS = [
  LOCALE_ZH_CN,
  LOCALE_ZH_TW,
  LOCALE_EN
];
var packRegistry = new Map(
  BUILTIN_LOCALE_PACKS.map((p) => [p.code, p])
);

// src/core/locale-loader.ts
var LOCALE_CODE_RE = /^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{2,8})*$/;
function resolveLocalesDir(dataDir2) {
  return join(dataDir2, "locales");
}
function sanitizeStringRecord(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof k === "string" && typeof v === "string" && k.trim() && v.trim()) {
      out[k] = v;
    }
  }
  return out;
}
function sanitizePatternRules(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item;
    if (typeof obj.pattern !== "string" || typeof obj.replace !== "string") continue;
    const flags = typeof obj.flags === "string" ? obj.flags.replace(/[^gimsuy]/g, "") : void 0;
    try {
      new RegExp(obj.pattern, flags);
      out.push({ pattern: obj.pattern, flags, replace: obj.replace });
    } catch {
    }
  }
  return out;
}
function parseLocalePackFile(filePath) {
  try {
    const raw = JSON.parse(readFileSync(filePath, "utf8"));
    if (!raw || typeof raw !== "object") return null;
    const code = typeof raw.code === "string" ? raw.code.trim() : "";
    if (!code || !LOCALE_CODE_RE.test(code)) return null;
    const name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : code;
    const nativeName = typeof raw.nativeName === "string" && raw.nativeName.trim() ? raw.nativeName.trim() : name;
    const direction = raw.direction === "rtl" ? "rtl" : "ltr";
    return {
      code,
      name,
      nativeName,
      direction,
      builtin: false,
      exact: sanitizeStringRecord(raw.exact),
      patterns: sanitizePatternRules(raw.patterns),
      pluginUi: sanitizeStringRecord(raw.pluginUi)
    };
  } catch {
    return null;
  }
}
function scanCustomLocalePacks(dataDir2) {
  const dir = resolveLocalesDir(dataDir2);
  if (!existsSync(dir)) return [];
  const result = [];
  const seen = /* @__PURE__ */ new Set();
  try {
    const entries = readdirSync(dir).sort();
    for (const name of entries) {
      if (!name.endsWith(".json") || name.endsWith(".example.json")) continue;
      const pack = parseLocalePackFile(join(dir, name));
      if (!pack || seen.has(pack.code)) continue;
      seen.add(pack.code);
      result.push(pack);
    }
  } catch {
  }
  return result;
}
function loadActiveCustomLocalePack(dataDir2, localeCode) {
  const clean = (localeCode || "").trim();
  if (!clean) return null;
  const customPacks = scanCustomLocalePacks(dataDir2);
  const hit = customPacks.find((p) => p.code.toLowerCase() === clean.toLowerCase());
  if (!hit) return null;
  const builtinBase = BUILTIN_LOCALE_PACKS.find((b) => b.code.toLowerCase() === hit.code.toLowerCase());
  if (!builtinBase) return hit;
  return {
    ...builtinBase,
    name: hit.name || builtinBase.name,
    nativeName: hit.nativeName || builtinBase.nativeName,
    direction: hit.direction || builtinBase.direction,
    builtin: false,
    exact: { ...builtinBase.exact, ...hit.exact },
    patterns: [...hit.patterns, ...builtinBase.patterns],
    pluginUi: { ...builtinBase.pluginUi, ...hit.pluginUi }
  };
}

// src/core/quota-service.ts
import { existsSync as existsSync3, mkdirSync as mkdirSync2, readFileSync as readFileSync3, renameSync, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join3 } from "node:path";

// src/core/ls-client.ts
import { existsSync as existsSync2, readdirSync as readdirSync2, readFileSync as readFileSync2, statSync } from "node:fs";
import { homedir } from "node:os";
import { join as join2 } from "node:path";
function isPidAlive(pid) {
  if (!pid || !Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = err?.code;
    return code === "EPERM";
  }
}
function discoverLsEndpoints(appDataDir) {
  const results = [];
  const seenHosts = /* @__PURE__ */ new Set();
  const envAddr = process.env.ANTIGRAVITY_LS_ADDRESS?.trim();
  const envCsrf = process.env.ANTIGRAVITY_CSRF_TOKEN?.trim();
  if (envAddr && envCsrf) {
    const cleanAddr = envAddr.replace(/^https?:\/\//i, "");
    seenHosts.add(cleanAddr);
    results.push({
      baseUrl: `http://${cleanAddr}`,
      endpointHost: cleanAddr,
      csrfToken: envCsrf,
      source: "env",
      lsVersion: process.env.ANTIGRAVITY_LS_VERSION?.trim() || "unknown"
    });
  }
  const baseDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join2(homedir(), ".gemini", "antigravity");
  const daemonDir = join2(baseDir, "daemon");
  if (!existsSync2(daemonDir)) return results;
  try {
    const entries = readdirSync2(daemonDir).filter((name) => /^hub_\d+\.json$/.test(name)).map((name) => {
      const fullPath = join2(daemonDir, name);
      let mtimeMs = 0;
      try {
        mtimeMs = statSync(fullPath).mtimeMs;
      } catch {
        mtimeMs = 0;
      }
      return { fullPath, mtimeMs };
    }).sort((a, b) => b.mtimeMs - a.mtimeMs);
    for (const item of entries) {
      try {
        const parsed = JSON.parse(readFileSync2(item.fullPath, "utf8"));
        if (!parsed.csrfToken || !parsed.httpPort) continue;
        if (!isPidAlive(parsed.pid)) continue;
        const host = `127.0.0.1:${parsed.httpPort}`;
        if (seenHosts.has(host)) continue;
        seenHosts.add(host);
        results.push({
          baseUrl: `http://${host}`,
          endpointHost: host,
          csrfToken: parsed.csrfToken,
          source: "daemon_file",
          lsVersion: parsed.lsVersion || "unknown"
        });
      } catch {
      }
    }
  } catch {
  }
  return results;
}
async function postConnectJson(endpoint, servicePath, csrfHeaderName, body, timeoutMs = 5e3) {
  const url = `${endpoint.baseUrl}/${servicePath}`;
  try {
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Connect-Protocol-Version": "1",
        [csrfHeaderName]: endpoint.csrfToken
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
    const text = await resp.text();
    if (!resp.ok) {
      return {
        ok: false,
        status: resp.status,
        error: text.slice(0, 300) || `HTTP ${resp.status}`,
        endpoint
      };
    }
    const parsed = text.trim() ? JSON.parse(text) : {};
    return { ok: true, status: resp.status, data: parsed, endpoint };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : String(err),
      endpoint
    };
  }
}
async function callLanguageServerRpc(method, body = {}, timeoutMs = 5e3) {
  const endpoints = discoverLsEndpoints();
  if (endpoints.length === 0) {
    return { ok: false, status: 0, error: "\u672A\u53D1\u73B0\u8FD0\u884C\u4E2D\u7684\u672C\u5730 Antigravity Language Server" };
  }
  let lastResult = { ok: false, status: 0, error: "\u8C03\u7528\u5931\u8D25" };
  for (const ep of endpoints) {
    const res = await postConnectJson(
      ep,
      `exa.language_server_pb.LanguageServerService/${method}`,
      "x-codeium-csrf-token",
      body,
      timeoutMs
    );
    if (res.ok) return res;
    lastResult = res;
    if (res.status !== 0 && res.status !== 401 && res.status !== 403) {
      return res;
    }
  }
  return lastResult;
}

// src/core/quota-service.ts
var CACHE_TTL_MS = 15e3;
var STALE_THRESHOLD_MS = 18e4;
var MAX_SAMPLES = 240;
function maskEmail(email) {
  if (!email) return "";
  const [user, domain] = email.split("@");
  if (!user || !domain) return "";
  if (user.length <= 2) return `${user[0] ?? "*"}***@${domain}`;
  return `${user.slice(0, 2)}***@${domain}`;
}
function parseIsoMs(iso) {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}
function classifyFraction(fraction, lowThresholdPct) {
  if (fraction === null || !Number.isFinite(fraction)) return "unknown";
  if (fraction <= 1e-4) return "exhausted";
  if (fraction * 100 <= lowThresholdPct) return "low";
  return "available";
}
function loadSamples(filePath) {
  try {
    if (!existsSync3(filePath)) return [];
    const parsed = JSON.parse(readFileSync3(filePath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function saveSamples(dataDir2, samples) {
  try {
    mkdirSync2(dataDir2, { recursive: true });
    const filePath = join3(dataDir2, "quota-samples.json");
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    writeFileSync2(tmpPath, JSON.stringify(samples.slice(-MAX_SAMPLES)), { encoding: "utf8", mode: 384 });
    renameSync(tmpPath, filePath);
  } catch {
  }
}
function computePaceAndEta(samples, bucketId, resetTime, currentPct, nowMs) {
  if (!resetTime) return { pacePercentPerHour: null, etaExhaustedMs: null };
  const matching = samples.filter((s) => s.bucketId === bucketId && s.resetTime === resetTime && nowMs - s.tsMs >= 6e4).sort((a, b) => a.tsMs - b.tsMs);
  if (matching.length === 0) return { pacePercentPerHour: null, etaExhaustedMs: null };
  const baseline = matching[0];
  const deltaPct = baseline.remainingPercent - currentPct;
  const elapsedHours = (nowMs - baseline.tsMs) / 36e5;
  if (deltaPct <= 0.05 || elapsedHours <= 0.02) {
    return { pacePercentPerHour: null, etaExhaustedMs: null };
  }
  const pace = Number((deltaPct / elapsedHours).toFixed(2));
  const etaHours = currentPct > 0 && pace > 0 ? currentPct / pace : 0;
  const etaExhaustedMs = etaHours > 0 && etaHours < 168 ? Math.round(nowMs + etaHours * 36e5) : null;
  return { pacePercentPerHour: pace, etaExhaustedMs };
}
var QuotaService = class {
  constructor(dataDir2) {
    this.dataDir = dataDir2;
  }
  lastSnapshot = null;
  inFlight = null;
  async getQuota(options) {
    const force = Boolean(options?.forceRefresh);
    const lowThreshold = options?.lowThresholdPercent ?? 20;
    const nowMs = Date.now();
    if (!force && this.lastSnapshot && nowMs - this.lastSnapshot.fetchedAtMs < CACHE_TTL_MS) {
      return this.lastSnapshot;
    }
    if (this.inFlight) {
      return this.inFlight;
    }
    this.inFlight = this.fetchFresh(lowThreshold).then((snap) => {
      if (snap.state !== "error" && snap.state !== "unknown") {
        this.lastSnapshot = snap;
      } else if (this.lastSnapshot && Date.now() - this.lastSnapshot.fetchedAtMs > STALE_THRESHOLD_MS) {
        this.lastSnapshot = { ...this.lastSnapshot, state: "stale", errorMessage: snap.errorMessage };
        return this.lastSnapshot;
      }
      return snap;
    }).finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }
  async fetchFresh(lowThresholdPct) {
    const nowMs = Date.now();
    const [statusRes, summaryRes] = await Promise.all([
      callLanguageServerRpc("GetUserStatus", {}),
      callLanguageServerRpc("RetrieveUserQuotaSummary", {})
    ]);
    const endpoint = summaryRes.endpoint || statusRes.endpoint;
    if (!statusRes.ok && !summaryRes.ok) {
      const authFailed = statusRes.status === 401 || statusRes.status === 403 || summaryRes.status === 401 || summaryRes.status === 403;
      return {
        fetchedAtMs: nowMs,
        source: endpoint ? endpoint.source : "unavailable",
        lsVersion: endpoint?.lsVersion || "unknown",
        endpointHost: endpoint?.endpointHost || "",
        state: authFailed ? "no_permission" : "error",
        errorMessage: summaryRes.error || statusRes.error || "\u65E0\u6CD5\u8FDE\u63A5\u672C\u673A Language Server",
        account: { name: "", emailMasked: "", tier: "", planName: "" },
        groups: [],
        models: [],
        nextResetAtMs: null
      };
    }
    const userStatus = statusRes.data?.userStatus;
    const rawModels = userStatus?.cascadeModelConfigData?.clientModelConfigs ?? [];
    const models = rawModels.map((m) => {
      const frac = typeof m.quotaInfo?.remainingFraction === "number" ? Math.max(0, Math.min(1, m.quotaInfo.remainingFraction)) : null;
      const resetTime = m.quotaInfo?.resetTime ?? null;
      const resetAtMs = parseIsoMs(resetTime ?? void 0);
      return {
        modelId: m.modelId || m.modelOrAlias?.model || m.label || "unknown",
        label: m.label || m.modelId || "Unknown Model",
        tagTitle: m.tagTitle || "",
        remainingFraction: frac,
        remainingPercent: frac === null ? null : Number((frac * 100).toFixed(1)),
        resetTime,
        resetAtMs,
        state: classifyFraction(frac, lowThresholdPct)
      };
    });
    const samplesPath = join3(this.dataDir, "quota-samples.json");
    const samples = loadSamples(samplesPath);
    let samplesDirty = false;
    const rawGroups = summaryRes.data?.response?.groups ?? [];
    let nextResetAtMs = null;
    const groups = rawGroups.map((g, idx) => {
      const buckets = (g.buckets ?? []).map((b, bIdx) => {
        const bucketId = b.bucketId || `group-${idx}-bucket-${bIdx}`;
        const frac = typeof b.remainingFraction === "number" ? Math.max(0, Math.min(1, b.remainingFraction)) : 1;
        const pct = Number((frac * 100).toFixed(1));
        const resetTime = b.resetTime ?? null;
        const resetAtMs = parseIsoMs(resetTime ?? void 0);
        if (resetAtMs && resetAtMs > nowMs) {
          if (nextResetAtMs === null || resetAtMs < nextResetAtMs) {
            nextResetAtMs = resetAtMs;
          }
        }
        const { pacePercentPerHour, etaExhaustedMs } = computePaceAndEta(
          samples,
          bucketId,
          resetTime,
          pct,
          nowMs
        );
        if (resetTime) {
          const prev = [...samples].reverse().find((s) => s.bucketId === bucketId && s.resetTime === resetTime);
          if (!prev || Math.abs(prev.remainingPercent - pct) >= 0.1 || nowMs - prev.tsMs >= 3e5) {
            samples.push({ bucketId, resetTime, tsMs: nowMs, remainingPercent: pct });
            samplesDirty = true;
          }
        }
        return {
          bucketId,
          displayName: b.displayName || bucketId,
          description: b.description || "",
          window: b.window || "unknown",
          remainingFraction: frac,
          remainingPercent: pct,
          resetTime,
          resetAtMs,
          pacePercentPerHour,
          etaExhaustedMs,
          state: classifyFraction(frac, lowThresholdPct)
        };
      });
      const sorted = [...buckets].sort((a, b) => {
        if (a.remainingFraction !== b.remainingFraction) {
          return a.remainingFraction - b.remainingFraction;
        }
        if (a.window === "5h" && b.window !== "5h") return -1;
        if (b.window === "5h" && a.window !== "5h") return 1;
        return 0;
      });
      const primaryBucket = sorted[0] ?? null;
      return {
        groupId: `group-${idx}`,
        displayName: g.displayName || `Model Pool ${idx + 1}`,
        description: g.description || "",
        buckets,
        primaryBucket,
        state: primaryBucket ? primaryBucket.state : "unknown"
      };
    });
    if (samplesDirty) {
      saveSamples(this.dataDir, samples);
    }
    let overallState = "unknown";
    const allStates = groups.map((g) => g.state).filter((s) => s !== "unknown");
    if (allStates.includes("exhausted")) overallState = "exhausted";
    else if (allStates.includes("low")) overallState = "low";
    else if (allStates.includes("available")) overallState = "available";
    else if (models.length > 0) overallState = "available";
    return {
      fetchedAtMs: nowMs,
      source: endpoint ? endpoint.source : "unavailable",
      lsVersion: endpoint?.lsVersion || "unknown",
      endpointHost: endpoint?.endpointHost || "",
      state: overallState,
      account: {
        name: userStatus?.name || "",
        emailMasked: maskEmail(userStatus?.email),
        tier: userStatus?.userTier?.name || userStatus?.userTier?.id || "",
        planName: userStatus?.planStatus?.planInfo?.planName || ""
      },
      groups,
      models,
      nextResetAtMs
    };
  }
};

// src/core/sqlite-analytics.ts
import { existsSync as existsSync4, readdirSync as readdirSync3, statSync as statSync2 } from "node:fs";
import { createRequire } from "node:module";
import { homedir as homedir2 } from "node:os";
import { basename, join as join4 } from "node:path";

// src/core/protobuf.ts
function readVarint(bytes, start) {
  let result = 0n;
  let shift = 0n;
  let offset = start;
  while (offset < bytes.length && shift <= 63n) {
    const byte = bytes[offset++];
    result |= BigInt(byte & 127) << shift;
    if ((byte & 128) === 0) break;
    shift += 7n;
  }
  const num = result > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(result);
  return { value: num, next: offset };
}
function decodeFields(bytes) {
  const map = /* @__PURE__ */ new Map();
  if (!bytes || bytes.length === 0) return map;
  let offset = 0;
  while (offset < bytes.length) {
    const tagRes = readVarint(bytes, offset);
    offset = tagRes.next;
    const fieldNumber = tagRes.value >>> 3;
    const wireType = tagRes.value & 7;
    if (fieldNumber <= 0) break;
    let value;
    if (wireType === 0) {
      const v = readVarint(bytes, offset);
      offset = v.next;
      value = v.value;
    } else if (wireType === 1) {
      if (offset + 8 > bytes.length) break;
      value = bytes.subarray(offset, offset + 8);
      offset += 8;
    } else if (wireType === 2) {
      const lenRes = readVarint(bytes, offset);
      offset = lenRes.next;
      const end = offset + lenRes.value;
      if (end > bytes.length) break;
      value = bytes.subarray(offset, end);
      offset = end;
    } else if (wireType === 5) {
      if (offset + 4 > bytes.length) break;
      value = bytes.subarray(offset, offset + 4);
      offset += 4;
    } else {
      break;
    }
    const list = map.get(fieldNumber);
    if (list) list.push(value);
    else map.set(fieldNumber, [value]);
  }
  return map;
}
function firstNumber(map, field, fallback = 0) {
  const list = map.get(field);
  if (!list || list.length === 0) return fallback;
  const v = list[0];
  return typeof v === "number" ? v : fallback;
}
function firstBytes(map, field) {
  const list = map.get(field);
  if (!list || list.length === 0) return null;
  const v = list[0];
  return v instanceof Uint8Array ? v : null;
}
function nestedFields(map, field) {
  return decodeFields(firstBytes(map, field));
}
var utf8Decoder = new TextDecoder("utf-8", { fatal: false });
function firstString(map, field) {
  const raw = firstBytes(map, field);
  return raw ? utf8Decoder.decode(raw) : "";
}
function decodeDurationMs(bytes) {
  if (!bytes || bytes.length === 0) return null;
  const f = decodeFields(bytes);
  const seconds = firstNumber(f, 1, 0);
  const nanos = firstNumber(f, 2, 0);
  const ms = seconds * 1e3 + nanos / 1e6;
  return Number.isFinite(ms) && ms > 0 ? Math.round(ms) : null;
}

// src/core/sqlite-analytics.ts
var DatabaseSyncClass = null;
try {
  const mod = process.getBuiltinModule?.("node:sqlite");
  if (mod?.DatabaseSync) {
    DatabaseSyncClass = mod.DatabaseSync;
  } else {
    const req = createRequire(import.meta.url);
    DatabaseSyncClass = req("node:sqlite").DatabaseSync;
  }
} catch {
  DatabaseSyncClass = null;
}
var STATIC_MODEL_PRICING = [
  { match: /flash[-_\s]?lite/i, inputPerM: 0.1, cacheReadPerM: 0.01, outputPerM: 0.4 },
  { match: /flash|argon/i, inputPerM: 0.3, cacheReadPerM: 0.03, outputPerM: 2.5 },
  { match: /pro|neon|ultra/i, inputPerM: 1.25, cacheReadPerM: 0.125, outputPerM: 10 },
  { match: /opus/i, inputPerM: 15, cacheReadPerM: 1.5, outputPerM: 75 },
  { match: /sonnet/i, inputPerM: 3, cacheReadPerM: 0.3, outputPerM: 15 },
  { match: /haiku/i, inputPerM: 0.8, cacheReadPerM: 0.08, outputPerM: 4 },
  { match: /gpt-5|o3|o4/i, inputPerM: 2.5, cacheReadPerM: 0.25, outputPerM: 10 }
];
function estimateCostUsd(modelName, inputTokens, cacheReadTokens, outputTokens) {
  const tier = STATIC_MODEL_PRICING.find((p) => p.match.test(modelName)) ?? {
    inputPerM: 1.25,
    cacheReadPerM: 0.125,
    outputPerM: 10
  };
  return (inputTokens * tier.inputPerM + cacheReadTokens * tier.cacheReadPerM + outputTokens * tier.outputPerM) / 1e6;
}
function decodeTimestampMs(raw) {
  if (!raw || raw.length === 0) return null;
  const f = decodeFields(raw);
  const sec = firstNumber(f, 1, 0);
  if (sec <= 1e9) return null;
  const nanos = firstNumber(f, 2, 0);
  return Math.round(sec * 1e3 + nanos / 1e6);
}
function decodeStepIndices(rawList) {
  if (!rawList || rawList.length === 0) return [];
  const out = [];
  for (const item of rawList) {
    if (typeof item === "number" && Number.isInteger(item) && item >= 0) {
      out.push(item);
    } else if (item instanceof Uint8Array) {
      let pos = 0;
      while (pos < item.length) {
        let v = 0;
        let shift = 0;
        while (pos < item.length) {
          const b = item[pos++];
          v |= (b & 127) << shift;
          if ((b & 128) === 0) break;
          shift += 7;
        }
        if (v >= 0) out.push(v);
      }
    }
  }
  return out;
}
function decodeGenerationBlob(raw) {
  const gen = decodeFields(raw);
  const stepIndices = decodeStepIndices(gen.get(2));
  const chat = nestedFields(gen, 1);
  const plannerConfig = nestedFields(gen, 3);
  const planExecute = nestedFields(plannerConfig, 60);
  const usage = nestedFields(chat, 4);
  const start = nestedFields(chat, 9);
  const ctx = nestedFields(start, 10);
  const breakdown = nestedFields(ctx, 3);
  const modelEnum = firstNumber(chat, 3, 0);
  const execModelEnum = firstNumber(planExecute, 1, 0);
  const role = execModelEnum ? modelEnum === execModelEnum ? "execution" : "planner" : "";
  const maxTokens = firstNumber(ctx, 4, 0);
  const usedTokens = firstNumber(ctx, 1, 0);
  const rawGroups = breakdown.get(1) ?? [];
  const categories = rawGroups.filter((v) => v instanceof Uint8Array).map((groupBytes, idx) => {
    const group = decodeFields(groupBytes);
    const children = (group.get(5) ?? []).filter((v) => v instanceof Uint8Array).map((childBytes) => {
      const child = decodeFields(childBytes);
      return {
        label: firstString(child, 1) || "Item",
        tokens: firstNumber(child, 3, 0)
      };
    });
    return {
      key: `cat-${idx}`,
      label: firstString(group, 1) || `Segment ${idx + 1}`,
      tokens: firstNumber(group, 4, 0),
      children
    };
  });
  const ttftMs = decodeDurationMs(firstBytes(chat, 11));
  const streamingMs = decodeDurationMs(firstBytes(chat, 12));
  const durationMs = ttftMs !== null || streamingMs !== null ? Math.round((ttftMs ?? 0) + (streamingMs ?? 0)) : null;
  return {
    stepIndices,
    timestampMs: null,
    status: "ok",
    modelName: firstString(chat, 21) || firstString(chat, 19) || "Unknown",
    role,
    inputTokens: firstNumber(usage, 2, 0),
    cacheReadTokens: firstNumber(usage, 5, 0),
    outputTokens: firstNumber(usage, 3, 0),
    thinkingTokens: firstNumber(usage, 9, 0),
    responseTokens: firstNumber(usage, 10, 0),
    ttftMs,
    streamingMs,
    durationMs,
    context: maxTokens > 0 ? { usedTokens, maxTokens, categories } : null
  };
}
var SqliteAnalyticsService = class {
  dbCache = /* @__PURE__ */ new Map();
  desktopDir;
  cliDir;
  constructor(appDataDir) {
    const home = homedir2();
    this.desktopDir = appDataDir || process.env.ANTIGRAVITY_APP_DATA_DIR || join4(home, ".gemini", "antigravity");
    this.cliDir = join4(home, ".gemini", "antigravity-cli");
  }
  isSqliteAvailable() {
    return DatabaseSyncClass !== null;
  }
  readSummariesMap() {
    const map = /* @__PURE__ */ new Map();
    if (!DatabaseSyncClass) return map;
    const dbPath = join4(this.desktopDir, "conversation_summaries.db");
    if (!existsSync4(dbPath)) return map;
    let db = null;
    try {
      db = new DatabaseSyncClass(dbPath, { readOnly: true });
      db.exec("PRAGMA query_only=ON; PRAGMA busy_timeout=1000;");
      const rows = db.prepare(
        "SELECT conversation_id, title, last_modified_time, step_count, parent_conversation_id FROM conversation_summaries"
      ).all();
      for (const r of rows) {
        const cid = String(r.conversation_id ?? "");
        if (!cid) continue;
        const t = Date.parse(String(r.last_modified_time ?? ""));
        map.set(cid, {
          conversationId: cid,
          title: String(r.title ?? ""),
          lastModifiedMs: Number.isFinite(t) ? t : 0,
          stepCount: Number(r.step_count ?? 0),
          parentConversationId: String(r.parent_conversation_id ?? "")
        });
      }
    } catch {
    } finally {
      db?.close();
    }
    return map;
  }
  readConversationDb(filePath) {
    if (!DatabaseSyncClass || !existsSync4(filePath)) return null;
    let stamp = "";
    let fallbackMtime = 0;
    try {
      const mainSt = statSync2(filePath);
      fallbackMtime = mainSt.mtimeMs;
      let walPart = "";
      try {
        const walSt = statSync2(`${filePath}-wal`);
        walPart = `${walSt.mtimeMs}:${walSt.size}`;
        if (walSt.mtimeMs > fallbackMtime) fallbackMtime = walSt.mtimeMs;
      } catch {
        walPart = "none";
      }
      stamp = `${mainSt.mtimeMs}:${mainSt.size}|${walPart}`;
    } catch {
      return null;
    }
    const cached = this.dbCache.get(filePath);
    if (cached && cached.stamp === stamp) {
      return cached;
    }
    let db = null;
    try {
      db = new DatabaseSyncClass(filePath, { readOnly: true });
      db.exec("PRAGMA query_only=ON; PRAGMA busy_timeout=1000;");
      const generations = [];
      try {
        for (const row of db.prepare("SELECT data FROM gen_metadata ORDER BY idx").all()) {
          if (row.data instanceof Uint8Array) {
            try {
              generations.push(decodeGenerationBlob(row.data));
            } catch {
            }
          }
        }
      } catch {
      }
      let compactionCount = 0;
      let stepCount = 0;
      const stepTimeMap = /* @__PURE__ */ new Map();
      try {
        const cols = db.prepare("PRAGMA table_info(steps)").all();
        const colNames = new Set(cols.map((c) => String(c.name ?? "")));
        const hasStepType = colNames.has("step_type");
        const hasMetadata = colNames.has("metadata");
        const hasStatus = colNames.has("status");
        const selectCols = [
          "idx",
          hasStepType ? "step_type" : "0 AS step_type",
          hasStatus ? "status" : "0 AS status",
          hasMetadata ? "metadata" : "NULL AS metadata"
        ].join(", ");
        const rows = db.prepare(`SELECT ${selectCols} FROM steps`).all();
        stepCount = rows.length;
        for (const r of rows) {
          if (hasStepType && Number(r.step_type) === 23) compactionCount++;
          const idx = Number(r.idx);
          if (hasMetadata && r.metadata instanceof Uint8Array && r.metadata.length > 0) {
            try {
              const sm = decodeFields(r.metadata);
              const createdMs = decodeTimestampMs(firstBytes(sm, 1));
              const completedMs = decodeTimestampMs(firstBytes(sm, 7));
              stepTimeMap.set(idx, { createdMs, completedMs, status: Number(r.status ?? 0) });
            } catch {
            }
          }
        }
      } catch {
      }
      for (const g of generations) {
        let bestTs = null;
        let bestEnd = null;
        let hasErr = false;
        for (const sIdx of g.stepIndices) {
          const info = stepTimeMap.get(sIdx);
          if (!info) continue;
          if (info.createdMs && (bestTs === null || info.createdMs < bestTs)) {
            bestTs = info.createdMs;
          }
          if (info.completedMs && (bestEnd === null || info.completedMs > bestEnd)) {
            bestEnd = info.completedMs;
          }
          if (info.status === 4 || info.status === 5) hasErr = true;
        }
        if (bestTs !== null) {
          g.timestampMs = bestTs;
          if (g.durationMs === null && bestEnd !== null && bestEnd >= bestTs) {
            g.durationMs = bestEnd - bestTs;
          }
        }
        if (hasErr) g.status = "error";
      }
      const parsed = {
        stamp,
        generations,
        compactionCount,
        stepCount,
        lastTimestampMs: fallbackMtime
      };
      this.dbCache.set(filePath, parsed);
      if (this.dbCache.size > 500) {
        const firstKey = this.dbCache.keys().next().value;
        if (firstKey) this.dbCache.delete(firstKey);
      }
      return parsed;
    } catch {
      return null;
    } finally {
      db?.close();
    }
  }
  buildSessionMetrics(conversationId, source, parsed, summary, subagentCount = 0) {
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let ttftSum = 0;
    let ttftCount = 0;
    let streamTokSum = 0;
    let streamMsSum = 0;
    let peakTps = 0;
    let costUsd = 0;
    let latestModel = "Unknown";
    let plannerModel = "";
    let execModel = "";
    let latestContext = null;
    const allTurns = [];
    let prevUsed = 0;
    for (let i = 0; i < parsed.generations.length; i++) {
      const g = parsed.generations[i];
      totalInput += g.inputTokens;
      totalCache += g.cacheReadTokens;
      totalOutput += g.outputTokens;
      totalThinking += g.thinkingTokens;
      const turnCost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
      costUsd += turnCost;
      if (g.modelName && g.modelName !== "Unknown") latestModel = g.modelName;
      if (g.role === "planner" && g.modelName) plannerModel = g.modelName;
      if (g.role === "execution" && g.modelName) execModel = g.modelName;
      if (g.context) latestContext = g.context;
      if (g.ttftMs && g.ttftMs > 0) {
        ttftSum += g.ttftMs;
        ttftCount++;
      }
      let turnTps = null;
      if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
        streamTokSum += g.outputTokens;
        streamMsSum += g.streamingMs;
        const tps = g.outputTokens / (g.streamingMs / 1e3);
        turnTps = Number(tps.toFixed(1));
        if (tps > peakTps) peakTps = tps;
      }
      const curUsed = g.context?.usedTokens ?? g.inputTokens + g.cacheReadTokens;
      const turnPrompt = g.inputTokens + g.cacheReadTokens;
      const turnCacheHit = turnPrompt > 0 ? Number((g.cacheReadTokens / turnPrompt * 100).toFixed(2)) : 0;
      allTurns.push({
        idx: i + 1,
        timestampMs: g.timestampMs,
        usedTokens: curUsed,
        deltaTokens: i === 0 ? curUsed : curUsed - prevUsed,
        inputTokens: g.inputTokens,
        cacheReadTokens: g.cacheReadTokens,
        outputTokens: g.outputTokens,
        thinkingTokens: g.thinkingTokens,
        cacheHitRate: turnCacheHit,
        costUsd: Number(turnCost.toFixed(4)),
        tps: turnTps,
        ttftMs: g.ttftMs,
        streamingMs: g.streamingMs,
        durationMs: g.durationMs,
        modelName: g.modelName,
        status: g.status
      });
      prevUsed = curUsed;
    }
    const endFallback = summary?.lastModifiedMs || parsed.lastTimestampMs || Date.now();
    for (let i = 0; i < allTurns.length; i++) {
      if (allTurns[i].timestampMs && allTurns[i].timestampMs > 0) continue;
      const prevTs = i > 0 ? allTurns[i - 1].timestampMs : null;
      let nextTs = null;
      for (let j = i + 1; j < allTurns.length; j++) {
        if (allTurns[j].timestampMs && allTurns[j].timestampMs > 0) {
          nextTs = allTurns[j].timestampMs;
          break;
        }
      }
      if (prevTs && nextTs) {
        allTurns[i].timestampMs = Math.round((prevTs + nextTs) / 2);
      } else if (prevTs) {
        allTurns[i].timestampMs = prevTs + 15e3;
      } else if (nextTs) {
        allTurns[i].timestampMs = Math.max(1, nextTs - 15e3);
      } else {
        allTurns[i].timestampMs = endFallback - (allTurns.length - 1 - i) * 3e4;
      }
    }
    const totalPrompt = totalInput + totalCache;
    const cacheHitRate = totalPrompt > 0 ? Number((totalCache / totalPrompt * 100).toFixed(1)) : 0;
    const used = latestContext?.usedTokens ?? 0;
    const max = latestContext?.maxTokens ?? 0;
    const usagePct = max > 0 ? Number(Math.min(100, used / max * 100).toFixed(1)) : 0;
    const categories = (latestContext?.categories ?? []).map((c) => ({
      key: c.key,
      label: c.label,
      tokens: c.tokens,
      percent: max > 0 ? Number((c.tokens / max * 100).toFixed(1)) : 0,
      children: c.children
    }));
    return {
      conversationId,
      title: summary?.title || `${conversationId.slice(0, 8)}...`,
      source,
      lastModifiedMs: summary?.lastModifiedMs || parsed.lastTimestampMs,
      stepCount: summary?.stepCount || parsed.stepCount,
      compactionCount: parsed.compactionCount,
      modelName: latestModel,
      plannerModelName: plannerModel,
      executionModelName: execModel,
      contextUsedTokens: used,
      contextMaxTokens: max,
      contextUsagePercent: usagePct,
      categories,
      recentTurns: allTurns.slice(-18),
      allTurns: allTurns.slice(-300),
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      cacheHitRate,
      avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
      streamingTps: streamMsSum > 0 ? Number((streamTokSum / (streamMsSum / 1e3)).toFixed(1)) : null,
      peakTps: peakTps > 0 ? Number(peakTps.toFixed(1)) : null,
      generationCount: parsed.generations.length,
      subagentCount,
      estimatedCostUsd: Number(costUsd.toFixed(4))
    };
  }
  listDbFiles(dir, source) {
    const convDir = join4(dir, "conversations");
    if (!existsSync4(convDir)) return [];
    try {
      return readdirSync3(convDir).filter((f) => f.endsWith(".db")).map((f) => {
        const filePath = join4(convDir, f);
        let mtimeMs = 0;
        try {
          mtimeMs = statSync2(filePath).mtimeMs;
          try {
            const walMtime = statSync2(`${filePath}-wal`).mtimeMs;
            if (walMtime > mtimeMs) mtimeMs = walMtime;
          } catch {
          }
        } catch {
          mtimeMs = 0;
        }
        return {
          conversationId: basename(f, ".db"),
          filePath,
          source,
          mtimeMs
        };
      }).sort((a, b) => b.mtimeMs - a.mtimeMs);
    } catch {
      return [];
    }
  }
  getActiveSessionMetrics(preferredConversationId) {
    const summaries = this.readSummariesMap();
    const subagentCounts = /* @__PURE__ */ new Map();
    for (const s of summaries.values()) {
      if (s.parentConversationId) {
        subagentCounts.set(s.parentConversationId, (subagentCounts.get(s.parentConversationId) ?? 0) + 1);
      }
    }
    const targetId = preferredConversationId?.trim() || process.env.ANTIGRAVITY_CONVERSATION_ID?.trim();
    if (targetId) {
      const desktopFile = join4(this.desktopDir, "conversations", `${targetId}.db`);
      if (existsSync4(desktopFile)) {
        const parsed2 = this.readConversationDb(desktopFile);
        if (parsed2) {
          return this.buildSessionMetrics(
            targetId,
            "desktop",
            parsed2,
            summaries.get(targetId),
            subagentCounts.get(targetId) ?? 0
          );
        }
      }
      const cliFile = join4(this.cliDir, "conversations", `${targetId}.db`);
      if (existsSync4(cliFile)) {
        const parsed2 = this.readConversationDb(cliFile);
        if (parsed2) {
          return this.buildSessionMetrics(targetId, "cli", parsed2, summaries.get(targetId), 0);
        }
      }
    }
    const desktopFiles = this.listDbFiles(this.desktopDir, "desktop");
    const chosen = desktopFiles.find((f) => !summaries.get(f.conversationId)?.parentConversationId) || desktopFiles[0] || this.listDbFiles(this.cliDir, "cli")[0];
    if (!chosen) return null;
    const parsed = this.readConversationDb(chosen.filePath);
    if (!parsed) return null;
    return this.buildSessionMetrics(
      chosen.conversationId,
      chosen.source,
      parsed,
      summaries.get(chosen.conversationId),
      subagentCounts.get(chosen.conversationId) ?? 0
    );
  }
  getCumulativeTotals(maxSessions = 500) {
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, "desktop"),
      ...this.listDbFiles(this.cliDir, "cli")
    ].sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, maxSessions);
    let totalTokens = 0;
    let scannedSessions = 0;
    let totalCostUsd = 0;
    for (const file of allFiles) {
      const parsed = this.readConversationDb(file.filePath);
      if (!parsed) continue;
      scannedSessions++;
      for (const g of parsed.generations) {
        totalTokens += g.inputTokens + g.cacheReadTokens + g.outputTokens;
        totalCostUsd += estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
      }
    }
    return {
      totalTokens,
      scannedSessions,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3))
    };
  }
  getDetailedUsageBundle(maxSessions = 260, maxRequests = 120) {
    const summaries = this.readSummariesMap();
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, "desktop"),
      ...this.listDbFiles(this.cliDir, "cli")
    ].sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, maxSessions);
    const today = /* @__PURE__ */ new Date();
    today.setHours(0, 0, 0, 0);
    const dayMap = /* @__PURE__ */ new Map();
    const dayKeys = [];
    for (let i = 370; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 864e5);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      dayKeys.push(key);
      dayMap.set(key, { tokens: 0, requests: 0, costUsd: 0 });
    }
    let scannedSessions = 0;
    let totalRequests = 0;
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let totalCostUsd = 0;
    let desktopRequests = 0;
    let desktopTokens = 0;
    let cliRequests = 0;
    let cliTokens = 0;
    const allReqs = [];
    for (const file of allFiles) {
      const parsed = this.readConversationDb(file.filePath);
      if (!parsed) continue;
      scannedSessions++;
      const summary = summaries.get(file.conversationId);
      const fallbackMs = summary?.lastModifiedMs || parsed.lastTimestampMs || file.mtimeMs;
      const convTitle = summary?.title || `${file.conversationId.slice(0, 8)}...`;
      for (let i = 0; i < parsed.generations.length; i++) {
        const g = parsed.generations[i];
        const reqTokens = g.inputTokens + g.cacheReadTokens + g.outputTokens;
        if (reqTokens <= 0) continue;
        totalRequests++;
        totalInput += g.inputTokens;
        totalCache += g.cacheReadTokens;
        totalOutput += g.outputTokens;
        totalThinking += g.thinkingTokens;
        const cost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
        totalCostUsd += cost;
        if (file.source === "desktop") {
          desktopRequests++;
          desktopTokens += reqTokens;
        } else {
          cliRequests++;
          cliTokens += reqTokens;
        }
        const tsMs = g.timestampMs ?? Math.max(0, fallbackMs - (parsed.generations.length - 1 - i) * 15e3);
        const d = new Date(tsMs);
        const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const bucket = dayMap.get(dateKey);
        if (bucket) {
          bucket.tokens += reqTokens;
          bucket.requests += 1;
          bucket.costUsd += cost;
        }
        const promptSum = g.inputTokens + g.cacheReadTokens;
        const cacheHitRate = promptSum > 0 ? Number((g.cacheReadTokens / promptSum * 100).toFixed(2)) : 0;
        const tps = g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20 ? Number((g.outputTokens / (g.streamingMs / 1e3)).toFixed(1)) : null;
        allReqs.push({
          timestampMs: tsMs,
          conversationId: file.conversationId,
          conversationTitle: convTitle,
          source: file.source,
          modelName: g.modelName || "Unknown",
          inputTokens: g.inputTokens,
          cacheReadTokens: g.cacheReadTokens,
          totalInputTokens: promptSum,
          outputTokens: g.outputTokens,
          thinkingTokens: g.thinkingTokens,
          cacheHitRate,
          costUsd: Number(cost.toFixed(4)),
          ttftMs: g.ttftMs,
          streamingMs: g.streamingMs,
          durationMs: g.durationMs,
          tps,
          status: g.status
        });
      }
    }
    const nonZeroTokens = dayKeys.map((k) => dayMap.get(k)?.tokens ?? 0).filter((n) => n > 0).sort((a, b) => a - b);
    const p25 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.25)] ?? 1;
    const p50 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.5)] ?? 1;
    const p80 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.8)] ?? 1;
    const heatmap = dayKeys.map((date) => {
      const b = dayMap.get(date) ?? { tokens: 0, requests: 0, costUsd: 0 };
      let level = 0;
      if (b.tokens > 0) {
        if (b.tokens >= p80) level = 4;
        else if (b.tokens >= p50) level = 3;
        else if (b.tokens >= p25) level = 2;
        else level = 1;
      }
      return {
        date,
        tokens: b.tokens,
        requests: b.requests,
        costUsd: Number(b.costUsd.toFixed(4)),
        level
      };
    });
    allReqs.sort((a, b) => b.timestampMs - a.timestampMs);
    const totalPrompt = totalInput + totalCache;
    return {
      generatedAtMs: Date.now(),
      scannedSessions,
      totalRequests,
      totalTokens: totalInput + totalCache + totalOutput,
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      overallCacheHitRate: totalPrompt > 0 ? Number((totalCache / totalPrompt * 100).toFixed(2)) : 0,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3)),
      desktopRequests,
      desktopTokens,
      cliRequests,
      cliTokens,
      heatmap,
      recentRequests: allReqs.slice(0, maxRequests)
    };
  }
  getUsageAnalytics(maxSessions = 160) {
    const summaries = this.readSummariesMap();
    const allFiles = [
      ...this.listDbFiles(this.desktopDir, "desktop"),
      ...this.listDbFiles(this.cliDir, "cli")
    ].sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, maxSessions);
    const modelAgg = /* @__PURE__ */ new Map();
    const today = /* @__PURE__ */ new Date();
    today.setHours(0, 0, 0, 0);
    const dayMap = /* @__PURE__ */ new Map();
    const dayKeys = [];
    for (let i = 370; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 864e5);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      dayKeys.push(key);
      dayMap.set(key, { tokens: 0, requests: 0 });
    }
    let desktopSessions = 0;
    let cliSessions = 0;
    let totalRequests = 0;
    let totalInput = 0;
    let totalCache = 0;
    let totalOutput = 0;
    let totalThinking = 0;
    let ttftSum = 0;
    let ttftCount = 0;
    let streamTokSum = 0;
    let streamMsSum = 0;
    let totalCostUsd = 0;
    const recentSessions = [];
    for (const file of allFiles) {
      const parsed = this.readConversationDb(file.filePath);
      if (!parsed) continue;
      if (file.source === "desktop") desktopSessions++;
      else cliSessions++;
      const summary = summaries.get(file.conversationId);
      const sessionMs = summary?.lastModifiedMs || parsed.lastTimestampMs || file.mtimeMs;
      const d = new Date(sessionMs);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const dayBucket = dayMap.get(dateKey);
      let sessionTokens = 0;
      let latestCtxPct = 0;
      let latestModel = "Unknown";
      for (const g of parsed.generations) {
        totalRequests++;
        totalInput += g.inputTokens;
        totalCache += g.cacheReadTokens;
        totalOutput += g.outputTokens;
        totalThinking += g.thinkingTokens;
        const reqTokens = g.inputTokens + g.cacheReadTokens + g.outputTokens;
        sessionTokens += reqTokens;
        const cost = estimateCostUsd(g.modelName, g.inputTokens, g.cacheReadTokens, g.outputTokens);
        totalCostUsd += cost;
        if (g.modelName && g.modelName !== "Unknown") latestModel = g.modelName;
        if (g.context && g.context.maxTokens > 0) {
          latestCtxPct = Number(Math.min(100, g.context.usedTokens / g.context.maxTokens * 100).toFixed(1));
        }
        if (g.ttftMs && g.ttftMs > 0) {
          ttftSum += g.ttftMs;
          ttftCount++;
        }
        if (g.streamingMs && g.streamingMs >= 500 && g.outputTokens >= 20) {
          streamTokSum += g.outputTokens;
          streamMsSum += g.streamingMs;
        }
        if (dayBucket) {
          dayBucket.tokens += reqTokens;
          dayBucket.requests += 1;
        }
        const key = g.modelName || "Unknown";
        const row = modelAgg.get(key) ?? {
          requests: 0,
          inputTokens: 0,
          cacheReadTokens: 0,
          outputTokens: 0,
          thinkingTokens: 0,
          costUsd: 0
        };
        row.requests++;
        row.inputTokens += g.inputTokens;
        row.cacheReadTokens += g.cacheReadTokens;
        row.outputTokens += g.outputTokens;
        row.thinkingTokens += g.thinkingTokens;
        row.costUsd += cost;
        modelAgg.set(key, row);
      }
      if (recentSessions.length < 25 && !summary?.parentConversationId) {
        recentSessions.push({
          conversationId: file.conversationId,
          title: summary?.title || `${file.conversationId.slice(0, 8)}...`,
          source: file.source,
          lastModifiedMs: sessionMs,
          contextUsagePercent: latestCtxPct,
          totalTokens: sessionTokens,
          modelName: latestModel
        });
      }
    }
    const nonZeroTokens = dayKeys.map((k) => dayMap.get(k)?.tokens ?? 0).filter((n) => n > 0).sort((a, b) => a - b);
    const p25 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.25)] ?? 1;
    const p50 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.5)] ?? 1;
    const p80 = nonZeroTokens[Math.floor(nonZeroTokens.length * 0.8)] ?? 1;
    const heatmap = dayKeys.map((date) => {
      const b = dayMap.get(date) ?? { tokens: 0, requests: 0 };
      let level = 0;
      if (b.tokens > 0) {
        if (b.tokens >= p80) level = 4;
        else if (b.tokens >= p50) level = 3;
        else if (b.tokens >= p25) level = 2;
        else level = 1;
      }
      return { date, tokens: b.tokens, requests: b.requests, level };
    });
    const models = [...modelAgg.entries()].map(([modelName, agg]) => {
      const prompt = agg.inputTokens + agg.cacheReadTokens;
      return {
        modelName,
        requests: agg.requests,
        inputTokens: agg.inputTokens,
        cacheReadTokens: agg.cacheReadTokens,
        outputTokens: agg.outputTokens,
        thinkingTokens: agg.thinkingTokens,
        cacheHitRate: prompt > 0 ? Number((agg.cacheReadTokens / prompt * 100).toFixed(1)) : 0,
        estimatedCostUsd: Number(agg.costUsd.toFixed(4))
      };
    }).sort((a, b) => b.inputTokens + b.cacheReadTokens + b.outputTokens - (a.inputTokens + a.cacheReadTokens + a.outputTokens));
    const totalPrompt = totalInput + totalCache;
    return {
      generatedAtMs: Date.now(),
      scannedSessions: desktopSessions + cliSessions,
      desktopSessions,
      cliSessions,
      totalRequests,
      totalTokens: totalInput + totalCache + totalOutput,
      totalInputTokens: totalInput,
      totalCacheReadTokens: totalCache,
      totalOutputTokens: totalOutput,
      totalThinkingTokens: totalThinking,
      overallCacheHitRate: totalPrompt > 0 ? Number((totalCache / totalPrompt * 100).toFixed(1)) : 0,
      avgStreamingTps: streamMsSum > 0 ? Number((streamTokSum / (streamMsSum / 1e3)).toFixed(1)) : null,
      avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
      estimatedTotalCostUsd: Number(totalCostUsd.toFixed(3)),
      heatmap,
      models,
      recentSessions
    };
  }
};

// src/shared/settings.ts
import { existsSync as existsSync5, mkdirSync as mkdirSync3, readFileSync as readFileSync4, renameSync as renameSync2, writeFileSync as writeFileSync3 } from "node:fs";
import { homedir as homedir3 } from "node:os";
import { join as join5 } from "node:path";
var DEFAULT_AGY_FAST_REPO = "https://github.com/INK-Q/agy-fast.git";
var DEFAULT_AUTO_TITLE_MODEL = "gemini-3.8-flash";
var DEFAULT_SETTINGS = {
  version: 1,
  appearance: {
    theme: "obsidian",
    vialAnimation: true,
    compactDensity: false
  },
  modules: {
    quotaMonitor: true,
    usageDashboard: true,
    autoTitle: true,
    fastTools: true,
    sessionSearch: true,
    compactRehydrate: true
  },
  autoTitle: {
    enabled: true,
    model: DEFAULT_AUTO_TITLE_MODEL,
    effort: "low",
    respectManualRename: true,
    avoidSiblingDuplicate: true,
    customPrompt: ""
  },
  fastSuite: {
    enabled: true,
    sessionSnapshot: true,
    toolLoading: "eager",
    editsFormat: "auto",
    upstreamRepo: DEFAULT_AGY_FAST_REPO,
    upstreamChannel: "release",
    tools: {
      batchSearch: true,
      applyEdits: true,
      quickOutline: true,
      readSlices: true,
      runChecks: true
    }
  },
  localization: {
    enabled: true,
    locale: "zh-CN",
    translateHostUi: true,
    translatePluginUi: true
  },
  quota: {
    foregroundIntervalSec: 60,
    backgroundIntervalSec: 180,
    lowThresholdPercent: 20
  },
  layer2Cdp: {
    enabled: false,
    theme: true,
    vial: true,
    mascot: true,
    effortSlider: true,
    contextMenuBtw: true
  }
};
function resolveDataDir(explicitDir) {
  const fromArg = explicitDir?.trim();
  if (fromArg && !fromArg.includes("${PLUGIN_DATA}")) {
    return fromArg;
  }
  const fromEnv = process.env.PLUGIN_DATA?.trim();
  if (fromEnv && !fromEnv.includes("${PLUGIN_DATA}")) {
    return fromEnv;
  }
  return join5(homedir3(), ".gemini", "antigravity", "plugin_data", "agy-prism-suite");
}
function clampInt(val, fallback, min, max) {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}
function normalizeTheme(val) {
  if (val === "obsidian" || val === "crystal" || val === "host") return val;
  return DEFAULT_SETTINGS.appearance.theme;
}
function normalizeToolLoading(val) {
  return val === "lazy" ? "lazy" : "eager";
}
function normalizeEditsFormat(val) {
  if (val === "array" || val === "string" || val === "auto") return val;
  return "auto";
}
function normalizeChannel(val) {
  return val === "main" ? "main" : "release";
}
function normalizeRepoUrl(val) {
  if (typeof val === "string" && /^(https?:\/\/|git@|file:\/\/)/.test(val.trim())) {
    return val.trim();
  }
  return DEFAULT_AGY_FAST_REPO;
}
function normalizeAutoTitleEffort(val) {
  if (val === "low" || val === "medium" || val === "high" || val === "xhigh") return val;
  return "low";
}
function normalizeAutoTitleModel(val) {
  if (typeof val === "string") {
    const cleaned = val.trim().slice(0, 120);
    if (cleaned && /^[a-zA-Z0-9._:/-]+$/.test(cleaned)) return cleaned;
  }
  return DEFAULT_AUTO_TITLE_MODEL;
}
function normalizeCustomPrompt(val) {
  if (typeof val !== "string") return "";
  return val.slice(0, 8e3);
}
function normalizeLocaleCode(val) {
  if (typeof val === "string") {
    const cleaned = val.trim().slice(0, 24);
    if (/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{2,8})*$/.test(cleaned)) {
      return cleaned;
    }
  }
  return DEFAULT_SETTINGS.localization.locale;
}
function mergeSettings(raw) {
  const obj = raw && typeof raw === "object" ? raw : {};
  const app = obj.appearance && typeof obj.appearance === "object" ? obj.appearance : {};
  const mod = obj.modules && typeof obj.modules === "object" ? obj.modules : {};
  const atRaw = obj.autoTitle && typeof obj.autoTitle === "object" ? obj.autoTitle : {};
  const fsRaw = obj.fastSuite && typeof obj.fastSuite === "object" ? obj.fastSuite : {};
  const fsToolsRaw = fsRaw.tools && typeof fsRaw.tools === "object" ? fsRaw.tools : {};
  const locRaw = obj.localization && typeof obj.localization === "object" ? obj.localization : {};
  const q = obj.quota && typeof obj.quota === "object" ? obj.quota : {};
  const l2 = obj.layer2Cdp && typeof obj.layer2Cdp === "object" ? obj.layer2Cdp : {};
  const hasModFast = typeof mod.fastTools === "boolean";
  const hasSuiteEnabled = typeof fsRaw.enabled === "boolean";
  const fastEnabled = hasSuiteEnabled ? fsRaw.enabled : hasModFast ? mod.fastTools : DEFAULT_SETTINGS.modules.fastTools;
  const hasModTitle = typeof mod.autoTitle === "boolean";
  const hasAutoTitleEnabled = typeof atRaw.enabled === "boolean";
  const autoTitleEnabled = hasAutoTitleEnabled ? atRaw.enabled : hasModTitle ? mod.autoTitle : DEFAULT_SETTINGS.modules.autoTitle;
  return {
    version: 1,
    appearance: {
      theme: normalizeTheme(app.theme),
      vialAnimation: typeof app.vialAnimation === "boolean" ? app.vialAnimation : DEFAULT_SETTINGS.appearance.vialAnimation,
      compactDensity: typeof app.compactDensity === "boolean" ? app.compactDensity : DEFAULT_SETTINGS.appearance.compactDensity
    },
    modules: {
      quotaMonitor: typeof mod.quotaMonitor === "boolean" ? mod.quotaMonitor : DEFAULT_SETTINGS.modules.quotaMonitor,
      usageDashboard: typeof mod.usageDashboard === "boolean" ? mod.usageDashboard : DEFAULT_SETTINGS.modules.usageDashboard,
      autoTitle: autoTitleEnabled,
      fastTools: fastEnabled,
      sessionSearch: typeof mod.sessionSearch === "boolean" ? mod.sessionSearch : DEFAULT_SETTINGS.modules.sessionSearch,
      compactRehydrate: typeof mod.compactRehydrate === "boolean" ? mod.compactRehydrate : DEFAULT_SETTINGS.modules.compactRehydrate
    },
    autoTitle: {
      enabled: autoTitleEnabled,
      model: normalizeAutoTitleModel(atRaw.model),
      effort: normalizeAutoTitleEffort(atRaw.effort),
      respectManualRename: typeof atRaw.respectManualRename === "boolean" ? atRaw.respectManualRename : DEFAULT_SETTINGS.autoTitle.respectManualRename,
      avoidSiblingDuplicate: typeof atRaw.avoidSiblingDuplicate === "boolean" ? atRaw.avoidSiblingDuplicate : DEFAULT_SETTINGS.autoTitle.avoidSiblingDuplicate,
      customPrompt: normalizeCustomPrompt(atRaw.customPrompt)
    },
    fastSuite: {
      enabled: fastEnabled,
      sessionSnapshot: typeof fsRaw.sessionSnapshot === "boolean" ? fsRaw.sessionSnapshot : DEFAULT_SETTINGS.fastSuite.sessionSnapshot,
      toolLoading: normalizeToolLoading(fsRaw.toolLoading),
      editsFormat: normalizeEditsFormat(fsRaw.editsFormat),
      upstreamRepo: normalizeRepoUrl(fsRaw.upstreamRepo),
      upstreamChannel: normalizeChannel(fsRaw.upstreamChannel),
      tools: {
        batchSearch: typeof fsToolsRaw.batchSearch === "boolean" ? fsToolsRaw.batchSearch : DEFAULT_SETTINGS.fastSuite.tools.batchSearch,
        applyEdits: typeof fsToolsRaw.applyEdits === "boolean" ? fsToolsRaw.applyEdits : DEFAULT_SETTINGS.fastSuite.tools.applyEdits,
        quickOutline: typeof fsToolsRaw.quickOutline === "boolean" ? fsToolsRaw.quickOutline : DEFAULT_SETTINGS.fastSuite.tools.quickOutline,
        readSlices: typeof fsToolsRaw.readSlices === "boolean" ? fsToolsRaw.readSlices : DEFAULT_SETTINGS.fastSuite.tools.readSlices,
        runChecks: typeof fsToolsRaw.runChecks === "boolean" ? fsToolsRaw.runChecks : DEFAULT_SETTINGS.fastSuite.tools.runChecks
      }
    },
    localization: {
      enabled: typeof locRaw.enabled === "boolean" ? locRaw.enabled : DEFAULT_SETTINGS.localization.enabled,
      locale: normalizeLocaleCode(locRaw.locale),
      translateHostUi: typeof locRaw.translateHostUi === "boolean" ? locRaw.translateHostUi : DEFAULT_SETTINGS.localization.translateHostUi,
      translatePluginUi: typeof locRaw.translatePluginUi === "boolean" ? locRaw.translatePluginUi : DEFAULT_SETTINGS.localization.translatePluginUi
    },
    quota: {
      foregroundIntervalSec: clampInt(q.foregroundIntervalSec, DEFAULT_SETTINGS.quota.foregroundIntervalSec, 30, 300),
      backgroundIntervalSec: clampInt(q.backgroundIntervalSec, DEFAULT_SETTINGS.quota.backgroundIntervalSec, 60, 600),
      lowThresholdPercent: clampInt(q.lowThresholdPercent, DEFAULT_SETTINGS.quota.lowThresholdPercent, 5, 50)
    },
    layer2Cdp: {
      enabled: typeof l2.enabled === "boolean" ? l2.enabled : DEFAULT_SETTINGS.layer2Cdp.enabled,
      theme: typeof l2.theme === "boolean" ? l2.theme : DEFAULT_SETTINGS.layer2Cdp.theme,
      vial: typeof l2.vial === "boolean" ? l2.vial : DEFAULT_SETTINGS.layer2Cdp.vial,
      mascot: typeof l2.mascot === "boolean" ? l2.mascot : DEFAULT_SETTINGS.layer2Cdp.mascot,
      effortSlider: typeof l2.effortSlider === "boolean" ? l2.effortSlider : DEFAULT_SETTINGS.layer2Cdp.effortSlider,
      contextMenuBtw: typeof l2.contextMenuBtw === "boolean" ? l2.contextMenuBtw : DEFAULT_SETTINGS.layer2Cdp.contextMenuBtw
    }
  };
}
function loadSettings(dataDir2) {
  const filePath = join5(dataDir2, "settings.json");
  try {
    if (!existsSync5(filePath)) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(readFileSync4(filePath, "utf8"));
    return mergeSettings(parsed);
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

// src/cdp-layer/sidecar.ts
var __dirname = dirname(fileURLToPath(import.meta.url));
var dataDir = resolveDataDir();
var quotaService = new QuotaService(dataDir);
var analyticsService = new SqliteAnalyticsService();
var activeSessions = /* @__PURE__ */ new Map();
var lastSettingsFingerprint = "";
function resolveClientBundlePath() {
  const adjacent = resolve(__dirname, "cdp-client.js");
  if (existsSync6(adjacent)) return adjacent;
  return resolve(__dirname, "../../dist/cdp-client.js");
}
function buildInjectSource(settings, docGen) {
  const customLocalePack = settings.localization.enabled ? loadActiveCustomLocalePack(dataDir, settings.localization.locale) : null;
  const bootConfig = JSON.stringify({
    docGen,
    themeMode: settings.appearance.theme,
    vialAnimation: settings.appearance.vialAnimation,
    flags: settings.layer2Cdp,
    localization: settings.localization,
    customLocalePack
  });
  const bundleCode = readFileSync5(resolveClientBundlePath(), "utf8");
  return `window.__AGY_PRISM_L2_CONFIG__ = ${bootConfig};
${bundleCode}`;
}
function writeStatus(state, message, enabled) {
  try {
    mkdirSync4(dataDir, { recursive: true });
    const filePath = join6(dataDir, "layer2-status.json");
    const payload = {
      enabled,
      state,
      message,
      launchCommand: 'open -n -a "Antigravity" --args --remote-debugging-port=0',
      updatedAtMs: Date.now()
    };
    const tmp = `${filePath}.${process.pid}.tmp`;
    writeFileSync4(tmp, `${JSON.stringify(payload, null, 2)}
`, { encoding: "utf8", mode: 384 });
    renameSync3(tmp, filePath);
  } catch {
  }
}
function resolveDevToolsPortFile() {
  const fromEnv = process.env.AGY_BROWSER_ACTIVE_PORT_FILE?.trim();
  if (fromEnv && existsSync6(fromEnv)) return fromEnv;
  if (process.platform === "darwin") {
    return join6(homedir4(), "Library", "Application Support", "Antigravity", "DevToolsActivePort");
  }
  if (process.platform === "win32") {
    return join6(process.env.APPDATA || join6(homedir4(), "AppData", "Roaming"), "Antigravity", "DevToolsActivePort");
  }
  return join6(process.env.XDG_CONFIG_HOME || join6(homedir4(), ".config"), "Antigravity", "DevToolsActivePort");
}
function readDebugPort() {
  const p = resolveDevToolsPortFile();
  if (!existsSync6(p)) return null;
  try {
    const firstLine = readFileSync5(p, "utf8").split(/\r?\n/)[0]?.trim() || "";
    const port = Number.parseInt(firstLine, 10);
    return Number.isInteger(port) && port > 0 && port < 65536 ? port : null;
  } catch {
    return null;
  }
}
async function listHubTargets(port) {
  try {
    const resp = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2500) });
    if (!resp.ok) return [];
    const items = await resp.json();
    return items.filter(
      (t) => t.type === "page" && Boolean(t.webSocketDebuggerUrl) && !t.url.startsWith("devtools://") && !t.url.startsWith("plugin://") && !t.url.startsWith("vscode-webview://") && !t.url.startsWith("data:")
    );
  } catch {
    return [];
  }
}
function attachTarget(target, settings) {
  if (!target.webSocketDebuggerUrl || activeSessions.has(target.id)) return;
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  const docGen = randomBytes(12).toString("hex");
  let msgId = 1;
  let mainFrameId = "";
  let mainContextId = null;
  let addScriptReqId = -1;
  let scriptIdentifier = "";
  const send = (method, params = {}) => {
    if (ws.readyState !== WebSocket.OPEN) return -1;
    const id = msgId++;
    ws.send(JSON.stringify({ id, method, params }));
    return id;
  };
  const pushTelemetryToPage = async (forceRefresh = false, conversationId) => {
    const [quota, session] = await Promise.all([
      quotaService.getQuota({ forceRefresh, lowThresholdPercent: settings.quota.lowThresholdPercent }),
      Promise.resolve(analyticsService.getActiveSessionMetrics(conversationId))
    ]);
    const payload = JSON.stringify({
      fetchedAtMs: quota.fetchedAtMs,
      quotaState: quota.state,
      groups: quota.groups,
      models: quota.models,
      session
    });
    send("Runtime.evaluate", {
      expression: `window.__agyPrismLayer2PushTelemetry && window.__agyPrismLayer2PushTelemetry(${payload})`,
      silent: true
    });
  };
  const cleanup = () => {
    try {
      if (scriptIdentifier) {
        send("Page.removeScriptToEvaluateOnNewDocument", { identifier: scriptIdentifier });
      }
      send("Runtime.evaluate", {
        expression: "window.__agyPrismLayer2Cleanup && window.__agyPrismLayer2Cleanup()",
        silent: true
      });
    } catch {
    }
    setTimeout(() => {
      try {
        ws.close();
      } catch {
      }
    }, 80);
    activeSessions.delete(target.id);
  };
  ws.addEventListener("open", () => {
    activeSessions.set(target.id, { ws, docGen, mainContextId: null, cleanup });
    send("Page.enable");
    send("Runtime.enable");
    send("Page.getFrameTree");
    send("Runtime.addBinding", { name: "__agyPrismLayer2Bridge" });
    const script = buildInjectSource(settings, docGen);
    addScriptReqId = send("Page.addScriptToEvaluateOnNewDocument", { source: script });
    send("Runtime.evaluate", { expression: script, silent: true });
    writeStatus("connected", `\u5DF2\u8FDE\u63A5 ${activeSessions.size} \u4E2A Antigravity \u7A97\u53E3`, true);
  });
  ws.addEventListener("message", (event) => {
    try {
      const msg = JSON.parse(String(event.data));
      if (msg.id && msg.id === addScriptReqId && msg.result?.identifier) {
        scriptIdentifier = msg.result.identifier;
      }
      if (msg.result?.frameTree?.frame?.id) {
        mainFrameId = msg.result.frameTree.frame.id;
      }
      if (msg.method === "Runtime.executionContextCreated") {
        const ctx = msg.params?.context;
        if (ctx?.id && ctx.auxData?.isDefault && (!mainFrameId || ctx.auxData.frameId === mainFrameId)) {
          mainContextId = ctx.id;
          const entry = activeSessions.get(target.id);
          if (entry) entry.mainContextId = ctx.id;
        }
      }
      if (msg.method === "Runtime.bindingCalled" && msg.params?.name === "__agyPrismLayer2Bridge") {
        const ctxId = Number(msg.params.executionContextId);
        if (mainContextId !== null && ctxId !== mainContextId) return;
        const body = JSON.parse(String(msg.params.payload || "{}"));
        if (body.docGen !== docGen) return;
        if (body.type === "pull_metrics") {
          void pushTelemetryToPage(Boolean(body.forceRefresh), body.conversationId);
        }
      }
    } catch {
    }
  });
  ws.addEventListener("close", () => activeSessions.delete(target.id));
  ws.addEventListener("error", () => activeSessions.delete(target.id));
}
function detachAll() {
  for (const s of [...activeSessions.values()]) {
    s.cleanup();
  }
}
async function pollLoop() {
  const settings = loadSettings(dataDir);
  if (!settings.layer2Cdp.enabled) {
    if (activeSessions.size > 0) detachAll();
    writeStatus("disabled", "Layer 2 \u5DF2\u5173\u95ED\uFF0C\u5F53\u524D\u96F6 CDP \u8FDE\u63A5\uFF0C\u4EC5\u8FD0\u884C\u7EAF\u5B98\u65B9 Layer 1\u3002", false);
    return;
  }
  const activeCustomPack = settings.localization.enabled ? loadActiveCustomLocalePack(dataDir, settings.localization.locale) : null;
  const fp = JSON.stringify({
    appearance: settings.appearance,
    l2: settings.layer2Cdp,
    localization: settings.localization,
    customPackTag: activeCustomPack ? `${activeCustomPack.code}:${Object.keys(activeCustomPack.exact).length}:${activeCustomPack.patterns.length}` : ""
  });
  if (lastSettingsFingerprint && lastSettingsFingerprint !== fp && activeSessions.size > 0) {
    detachAll();
  }
  lastSettingsFingerprint = fp;
  const port = readDebugPort();
  if (!port) {
    writeStatus("waiting_cdp_port", "\u672A\u53D1\u73B0 DevToolsActivePort\uFF08\u7EDD\u4E0D\u9759\u9ED8\u5F3A\u6740\u5BBF\u4E3B\uFF0C\u8BF7\u6309\u6307\u5F15\u5E26\u8C03\u8BD5\u7AEF\u53E3\u542F\u52A8\uFF09", true);
    return;
  }
  const targets = await listHubTargets(port);
  if (targets.length === 0) {
    writeStatus("waiting_cdp_port", `\u5DF2\u53D1\u73B0\u7AEF\u53E3 ${port}\uFF0C\u7B49\u5F85 Antigravity \u4E3B\u7A97\u53E3\u5C31\u7EEA`, true);
    return;
  }
  for (const t of targets) {
    attachTarget(t, settings);
  }
}
function gracefulExit() {
  detachAll();
  setTimeout(() => process.exit(0), 140);
}
process.on("SIGTERM", gracefulExit);
process.on("SIGINT", gracefulExit);
void pollLoop();
setInterval(() => {
  void pollLoop();
}, 6e3);
