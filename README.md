# git-sidecheck

**Changed the handler. Forgot the test?** Ask your local Git history which files usually travel together. Get a short review list with the commits behind each suggestion.

**[Live demo](https://huaflower2004.github.io/git-sidecheck/)** · [Download](https://github.com/HuaFlower2004/git-sidecheck/releases/latest) · [简体中文](README.zh-CN.md) · [Example JSON](examples/review.json) · [Report screenshot](docs/report.png)

![Reviewing a test, schema, SDK and documentation in a synthetic Git history](docs/tour.gif)

In the demo, 11 of the 12 changes to `checkout.ts` also touched its test. The test is edited but unstaged. A missing schema or SDK update is worth a second look, too.

## Try it

Download [index.html](docs/index.html) with **Download raw file** and open it for a standalone demo with synthetic history. Click a file, inspect the evidence, mark it checked, and export a Markdown checklist.

With Node.js 20+ and Git, run the CLI from a checkout. No packages, account or model needed.

```sh
node cli.js --demo --backtest 20
node cli.js --repo ../your-repo --staged --html sidecheck.html
```

For the Git subcommand, run `npm install -g .` from this checkout. With the npm bin directory on PATH, use it inside any repository with at least one commit.

```sh
git sidecheck
git sidecheck --staged --html sidecheck.html
git sidecheck --base main --json
git sidecheck --file src/api.ts --file src/router.ts
git sidecheck --backtest 30 --top 3
```

| Mode | Change set | History ends at |
| --- | --- | --- |
| Default | Tracked staged and unstaged changes against HEAD | HEAD |
| `--staged` | Index only. Labels suggested paths with local unstaged edits. | HEAD |
| `--base REV` | Committed branch changes from the merge base to HEAD | Merge base |
| `--file PATH` | Simulate tracked paths relative to the repo root. Repeatable. | HEAD |

`--repo PATH` selects the repository. Output paths are relative to the caller's directory. `--html FILE` writes or replaces an interactive report. `--json` prints machine-readable results. `--fail` returns `2` if matches exist. Normal operation returns `0`, and errors return `1`. Start in advisory mode.

## How a file earns a suggestion

1. Read up to `--limit 500` non-merge commits in Git date order. Ignore empty commits and those touching more than `--max-files 20` paths. Deduplicate file names within a commit.
2. For a changed file A and another tracked file B, count joint changes **AB**. Require at least `--support 3`. Also require **AB / A** to reach `--confidence 60` percent.
3. Divide this conditional frequency by B's frequency across all eligible commits to get **lift**. Discard lift ≤ 1. This suppresses paths that already appear in almost every change.
4. Rank by `(AB / A) × AB / (AB + 2) × (1 − 1 / lift)`. Keep the strongest source per target and show up to `--top 5` targets, each with up to five recent commit IDs.

A percentage describes past co-occurrence. It does not imply a file must change. A missing suggestion is not a clean bill of health.

### Does it work on my repo?

Run `git sidecheck --backtest 30 --top 3`. In the most recent 30 eligible commits, skip single-file changes and commits without older history. For each remaining commit, hide one file at a time. Learn from older commits only, then check whether the hidden file makes the top three. The output counts hits, total trials, and trials with any suggestion. The holdout does not use today's tracked-file list. It measures historical retrieval, not future defect rates.

## Boundaries

- Uses Git paths and commit IDs. No model calls, no staging, no hook installation. Existing files are never rewritten by the review itself. Keep report output outside tracked source paths.
- The HTML and JSON include paths, a repo name, and abbreviated commit IDs. Check them before sharing. Browser checks last only for the current tab. Export Markdown to keep progress.
- Untracked files are excluded. Renames count as delete/add. Shallow clones, squashed histories and broad refactors can distort results. Use UTF-8 paths and a full clone for useful history.

## Development

Run `npm test` for core, CLI and temporary-repository tests. Edit `src/`, then run `npm run build` to regenerate the standalone demo and example JSON. [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)
