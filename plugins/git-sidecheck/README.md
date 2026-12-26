# git-sidecheck for Codex and Claude Code

Spot files missing from a change using co-change patterns in local Git history.

The plugin provides a skill, local MCP tools and a bundled CLI. Node.js 20 or newer must be available on PATH. There is no package installation step, no background hook and no account sign-in at startup.

Try asking “Review my staged changes for likely missing paths, with supporting commits.” in an enabled session. For Claude Code, use `/git-sidecheck:check-omissions`. In Codex, select the plugin skill from the skills menu.

Run `node cli.js --demo` inside this folder to see a synthetic result.

[Source and full documentation](https://github.com/HuaFlower2004/git-sidecheck) · [Offline studio](docs/index.html) · [Privacy](PRIVACY.md)

```text
/plugin install git-sidecheck --marketplace HuaFlower2004/git-sidecheck
```
