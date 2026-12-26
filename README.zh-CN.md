# git-sidecheck

**改了接口，是不是还漏了测试？** 从本地 Git 历史中找出经常一起改动的文件。每条提醒都能追溯到具体提交。

**[中文演示](https://huaflower2004.github.io/git-sidecheck/?lang=zh)** · [下载](https://github.com/HuaFlower2004/git-sidecheck/releases/latest) · [English](README.md) · [示例 JSON](examples/review.json) · [报告截图](docs/report.png)

![在模拟仓库中检查测试、接口定义、SDK 和文档](docs/tour.gif)

示例里，`checkout.ts` 最近修改了 12 次，其中 11 次同时更新了测试。这次测试文件已改动，却还没放进暂存区。接口定义、SDK 与文档也值得顺手确认。

## 快速试用

用 GitHub 文件页的 Download raw file 下载 [index.html](docs/index.html)，双击打开，切换中文。示例使用虚构历史。点击关联文件可以查看证据、勾选检查项并导出 Markdown 清单。

本地使用 Node.js 20 或更高版本和 Git。在仓库根目录运行，无需安装第三方依赖。

```sh
node cli.js --demo --backtest 20
node cli.js --repo ../your-repo --staged --html sidecheck.html
```

在本项目中执行 `npm install -g .` 后，确保 npm 的可执行目录在 PATH 中。在有提交记录的目标仓库中运行以下命令。

```sh
git sidecheck
git sidecheck --staged --html sidecheck.html
git sidecheck --base main --json
git sidecheck --file src/api.ts --file src/router.ts
git sidecheck --backtest 30 --top 3
```

| 模式 | 检查范围 | 用于分析的历史截止位置 |
| --- | --- | --- |
| 默认 | 与 HEAD 相比的已跟踪文件，含暂存和未暂存改动 | HEAD |
| `--staged` | 只检查暂存区，标记已修改但尚未暂存的关联文件 | HEAD |
| `--base REV` | 从共同祖先到 HEAD 的分支提交，不包括未提交改动 | 共同祖先 |
| `--file PATH` | 模拟改动指定的已跟踪文件，路径相对仓库根目录，可重复指定 | HEAD |

用 `--repo PATH` 选择仓库。输出路径相对调用命令时的当前目录。`--html FILE` 会写入或覆盖交互报告，`--json` 提供结构化输出。默认只提醒。使用 `--fail` 后，有建议时返回 `2`，正常返回 `0`，运行出错返回 `1`。

## 如何决定提醒哪些文件

1. 按 Git 日期顺序读取最近的非合并提交，默认 `--limit 500`。忽略空提交和修改文件数超过 `--max-files 20` 的提交。每次提交内文件名去重。
2. 对已改动的 A 和未改动的 B，计算共同提交次数 **AB**，默认至少 3 次（`--support 3`）。条件频率 **AB / A** 默认至少为 60%（`--confidence 60`）。
3. 把条件频率除以 B 在全部有效提交中的出现频率，得到提升度。提升度不超过 1 时不提醒，避免频繁改动的公共文件产生过多干扰。
4. 按 `(AB / A) × AB / (AB + 2) × (1 − 1 / 提升度)` 排序。同一候选文件仅保留最强关联。默认列出前 `--top 5` 项，每项最多附五条近期提交的短哈希。

百分比反映历史共现情况。是否要修改文件仍需人工判断。没有建议也不能保证改动完整。

## 在自己的仓库上验证

运行 `git sidecheck --backtest 30 --top 3`。从最近 30 次有效提交中跳过单文件提交和没有更早历史的提交。对剩余提交逐个隐藏一个文件，仅用更早的记录分析，再看前三条建议能否找回该文件。报告给出命中次数、总测试次数及产生建议的次数。回测不会用今天的文件名单筛选历史，只衡量找回旧文件的能力。

## 使用边界

- 读取 Git 路径和提交标识，不调用模型、不暂存文件、不安装钩子。请把输出报告保存在源文件以外的位置。
- HTML 与 JSON 包含仓库名、路径和提交短哈希，分享前请检查。勾选状态只保存在当前标签页，可导出 Markdown 保存进度。
- 不包含未跟踪文件。重命名按删除和新增处理。浅克隆、压缩提交和大规模重构会影响结果。推荐使用 UTF-8 路径和完整历史。

## 开发

运行 `npm test` 执行算法、命令行及临时仓库测试。修改 `src/` 后运行 `npm run build` 重新生成独立网页与示例 JSON。[贡献说明](CONTRIBUTING.md) · [MIT 许可证](LICENSE)
