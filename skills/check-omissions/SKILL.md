---
name: check-omissions
description: Check whether staged changes or a branch may have missed a test, schema, SDK or docs file using local Git history. 提交前检查漏改、漏暂存文件。
---

# git-sidecheck

Use `review_change` with the absolute path of the user's intended local Git repository. Select `staged` for an index review, `working` for tracked changes against HEAD or `branch` with the requested base. When the target is unclear, resolve the current repository before choosing a mode. Never change the index.

Name the strongest candidate paths and explain the co-change count, source path and example commits. Distinguish unstaged changes from untouched paths. Warn about sparse or shallow history. Historical association is advisory and cannot establish correctness.

Use `backtest_pairs` to compare retrieval with the historical frequency baseline. For a private HTML report, run `node "<root>/cli.js" --repo "<repo>" --staged --html "<new-report.html>"` only if the user asks for an artifact. It includes file names and abbreviated commit IDs.

The plugin root `<root>` is two directories above this SKILL.md. Resolve it from the installed skill path. The bundled CLI needs Node.js 20+. Use ordinary user-approved local commands when MCP is unavailable.
