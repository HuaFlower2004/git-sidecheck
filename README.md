# git-sidecheck

**Changed the handler. Forgot the test?** Ask your local Git history which files usually travel together. Get a short review list with the commits behind each suggestion.

**[Live demo](https://huaflower2004.github.io/git-sidecheck/)** · [Download](https://github.com/HuaFlower2004/git-sidecheck/releases/latest) · [简体中文](README.zh-CN.md) · [Example JSON](examples/review.json) · [Report screenshot](docs/report.png)

**[Install for Codex](https://huaflower2004.github.io/git-sidecheck/?lang=en&install=codex)** · **[Install for Claude Code](https://huaflower2004.github.io/git-sidecheck/?lang=en&install=claude)** · [Plugin ZIP](https://github.com/HuaFlower2004/git-sidecheck/releases/download/v0.3.1/git-sidecheck-plugin-0.3.1.zip) · [Privacy](PRIVACY.md) · [Walkthrough and reproducible cases](https://huaflower2004.github.io/git-sidecheck/walkthrough/)

![Reviewing a test, schema, SDK and documentation in a synthetic Git history](docs/tour.gif)

### Use with a coding assistant

This repository is an independent marketplace for one plugin. Use a plugin-enabled client with Git and Node.js 20+ on PATH. Review the source, then run only the two commands for your client. The host may start the bundled read-only MCP process. No extra npm install is needed.

#### Codex CLI

```sh
codex plugin marketplace add https://github.com/HuaFlower2004/git-sidecheck.git
codex plugin add git-sidecheck@odk-git-sidecheck
```

#### Claude Code

```sh
claude plugin marketplace add https://github.com/HuaFlower2004/git-sidecheck.git
claude plugin install git-sidecheck@odk-git-sidecheck
```

Start a new chat and try the matching command.

```text
Codex   $git-sidecheck:check-omissions Review my staged changes for likely missing paths, with supporting commits.
Claude  /git-sidecheck:check-omissions Review my staged changes for likely missing paths, with supporting commits.
```

Review an explicitly chosen, trusted local Git repository or run a time-split backtest. The plugin never stages or edits files. Available tools include `review_change` · `backtest_pairs`.

[Setup, offline install and removal](PLUGIN.md) · [Release notes](CHANGELOG.md)

Press `Ctrl+K` or `⌘K` for quick actions. Navigate related paths with the arrow keys, press X to mark an item and track review progress in the checklist. Light and dark themes are available. The host may send tool arguments and replies to its service. Remove sensitive data first.

## Track renames and calibrate on your history

```sh
git sidecheck --staged --follow-renames --half-life 200 --min-lower 20 --backtest 50
git sidecheck --base main --config sidecheck.json --markdown
```

Start from [sidecheck.json](examples/sidecheck.json). Policy is loaded only with `--config`. Flags override the file. Ignore patterns are repo-relative, case-sensitive and support `?`, `*` and whole-component `**`. They do not run shell commands.

| Control | Behavior |
| --- | --- |
| `--follow-renames` | Use [first-parent history](https://git-scm.com/docs/git-log) with 85% rename similarity. Traverse merges and pure renames for identity only. Creating a new path cuts its link to earlier occupants. |
| `--half-life 200` | After 200 eligible commits, an observation has half weight. Zero preserves uniform scoring. Frequency and lift thresholds use the weighted counts. Support stays a raw count. |
| `--min-lift 1.25` | Require a path to appear together at least 1.25 times as often as expected from its frequency. Values at or below independence never qualify. |
| `--min-lower 20` | Require the lower end of the raw [95% Wilson interval](https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm) to reach 20%. This is a small-sample filter. Repeated edits are not independent experiments. |
| `--markdown` | Write the checklist to stdout, suitable for a private CI step summary. |

The HTML shows the strongest source plus up to three other links per candidate. Filter the checklist by path, unstaged status or open checks. The rolling benchmark rebuilds name mappings separately for each historical split. Compare top-K hits and mean reciprocal rank (MRR) with recommending the most frequently changed paths. Cold starts are hidden files absent from that split's older data. Neither baseline uses later commits.

**For integrators** — [Typed API example](scripts/api-example.mts) · [Release notes](CHANGELOG.md). Core tests use `npm test`. In a source checkout, run `npm ci --ignore-scripts` to install pinned development tools. Run `npm run test:types` and `npm run test:browser` to check the public types and offline UI. Browser tests require Chrome.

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
- Untracked files are excluded. By default, renames count as delete/add. Enable --follow-renames for lineage tracking. Shallow clones, squashed histories and broad refactors can distort results. Use UTF-8 paths and a full clone for useful history.

## Development

Run `npm test` for core, CLI and temporary-repository tests. Edit `src/`, then run `npm run build` to regenerate the standalone demo and example JSON. [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)
