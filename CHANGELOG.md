# git-sidecheck release notes

## 0.3.1

Run `node scripts/walkthrough.mjs` in a checkout to replay five local MCP calls and three unsupported-operation checks on synthetic data. [Watch and inspect the examples](https://huaflower2004.github.io/git-sidecheck/walkthrough/). This release adds clearer installation fallback guidance, support and software terms links, and local data retention details. The server exposes the same tools as 0.3.0.

新增可离线复现的 MCP 示例、操作边界检查和带字幕的视频，补齐支持入口、使用许可、数据保留说明与独立技能安装指引。

## 0.3.0

Install the plugin from this repository in Codex or Claude Code. The package includes a dedicated skill, 2 read-only local MCP tools and a CLI fallback. [Installation guide](PLUGIN.md)

Navigate related paths with the arrow keys, press X to mark an item and track review progress in the checklist. Switch color schemes, search commands with Ctrl+K or ⌘K, and copy the installation steps from the interface.

### 中文更新

新增双客户端独立插件市场、只读 MCP 工具、安装面板、深浅主题和快捷操作。新增关联路径高亮、方向键浏览、X 键勾选和清单进度显示。

## 0.2.0

Follow file moves, discount stale history and compare time-split retrieval with a file-popularity baseline. Export review evidence as Markdown.

Opt-in rename tracking follows first-parent history. The JSON report is now version 2. Existing summary fields remain. New fields include confidence bounds, alternate sources, weighted evidence and skipped row counts. Explicit policy files cannot run commands.

### Inspect the example policy

```sh
node cli.js --demo --config examples/sidecheck.json --backtest 30 --markdown
```

Reports contain paths and abbreviated commit IDs. Review them before adding a summary to a public workflow. No hooks are installed and no working tree edits are made by analysis.

The Node.js 20+ CLI and browser app have no runtime packages. Type declarations and an [executable TypeScript example](scripts/api-example.mts) cover the public surface. CI runs unit and integration tests on Windows and Linux and checks the generated page in headless Chrome.

### 中文更新

支持重命名追踪、时间衰减、Wilson 区间、可配置的忽略规则、Markdown 清单以及与高频基线对比的历史回测。

[中文文档](README.zh-CN.md) · [English](README.md)
