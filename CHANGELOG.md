# git-sidecheck release notes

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
