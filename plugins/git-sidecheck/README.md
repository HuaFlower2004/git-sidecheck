# git-sidecheck for Codex and Claude Code

Check a staged diff, working tree or branch against co-change history in a local Git repository you select. Review missing companion paths with supporting commits and compare historical retrieval to a frequency baseline. The suggestions are advisory. Use a trusted checkout with enough history, Git and Node.js. The tools do not stage or edit files.

Choose one trusted Git root. Try a staged review and inspect the supporting commits before deciding whether to include another file. A shallow history can reduce coverage.

The plugin provides a skill, local MCP tools and a bundled CLI. Node.js 20 or newer must be available on PATH. There is no package installation step, no background hook and no account sign-in at startup.

Try asking “Review my staged changes for likely missing paths, with supporting commits.” in an enabled session. For Claude Code, use `/git-sidecheck:check-omissions`. In Codex, select the plugin skill from the skills menu.

Inspect a [recorded walkthrough](https://huaflower2004.github.io/git-sidecheck/walkthrough/) or open the static demo to try a synthetic example.

The tools work locally. Your host may send arguments and results to its service. Remove sensitive data before sharing inputs. [Support](https://huaflower2004.github.io/git-sidecheck/support/) · [Software terms](https://huaflower2004.github.io/git-sidecheck/terms/)

[Source and full documentation](https://github.com/HuaFlower2004/git-sidecheck) · [Offline studio](docs/index.html) · [Privacy](PRIVACY.md)

```text
/plugin install git-sidecheck --marketplace HuaFlower2004/git-sidecheck
```
