# git-sidecheck plugin

[Codex setup](https://huaflower2004.github.io/git-sidecheck/?install=codex) · [Claude Code setup](https://huaflower2004.github.io/git-sidecheck/?install=claude) · [中文安装说明](https://huaflower2004.github.io/git-sidecheck/?lang=zh&install=codex) · [Privacy](PRIVACY.md)

The GitHub repository is its own marketplace. Adding it registers the source for this plugin. It does not install other tools in the collection. This is a self-hosted community distribution. Listings in the vendors' public directories require separate submission and review.

## Prerequisites

- Install Git, Node.js 20 or newer and a plugin-enabled client. Check `node --version` and `git --version` in your terminal. Use `codex plugin --help` or `claude plugin --help` to confirm that your client provides the commands below. Older clients may need an update.
- Use a trusted workspace and review the [server](agent/server.mjs), [tool implementations](agent/tools.mjs) and [skill](skills/check-omissions/SKILL.md). No lifecycle hooks, scheduled jobs or token helpers are installed.
- A local Node process serves `review_change` · `backtest_pairs`. It runs over standard input and output. It also exposes a static HTML workspace and a short guide as read-only resources. The app has no runtime packages. No source compilation is needed.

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

Recent Claude Code versions also support the single command below in a chat.

```text
/plugin install git-sidecheck --marketplace HuaFlower2004/git-sidecheck
```

## Verify or update

Open a new session after installation. Check the command picker for `git-sidecheck:check-omissions`. Try asking “Review my staged changes for likely missing paths, with supporting commits.” The installer recognizes the skill and the server named `git-sidecheck-tools`. The MCP process bounds incoming messages to 2 MiB and individual tool results to 192 KiB. Use the local CLI on larger inputs.

```sh
codex plugin list --marketplace odk-git-sidecheck
claude plugin details git-sidecheck@odk-git-sidecheck
```

To refresh an existing source, use `codex plugin marketplace upgrade odk-git-sidecheck` or `claude plugin marketplace update odk-git-sidecheck`. For Claude Code, run `claude plugin update git-sidecheck@odk-git-sidecheck` and start a new session. Verify the installed version before use.

## Install from a downloaded marketplace

Download [git-sidecheck-plugin-0.3.0.zip](https://github.com/HuaFlower2004/git-sidecheck/releases/download/v0.3.0/git-sidecheck-plugin-0.3.0.zip). Verify the release SHA-256 manifest and unzip it. Keep the two hidden marketplace directories and the complete plugins directory intact. From the folder containing the extracted directory, use either command pair below.

```sh
codex plugin marketplace add ./git-sidecheck-plugin
codex plugin add git-sidecheck@odk-git-sidecheck
```

```sh
claude plugin marketplace add ./git-sidecheck-plugin
claude plugin install git-sidecheck@odk-git-sidecheck
```

The extracted directory must remain available for local marketplace updates. Do not register both the Git and extracted versions with the same client at once. For a temporary Claude Code launch you can point `--plugin-dir` at `./git-sidecheck-plugin/plugins/git-sidecheck`.

## Remove the plugin

```sh
codex plugin remove git-sidecheck@odk-git-sidecheck
codex plugin marketplace remove odk-git-sidecheck
```

```sh
claude plugin uninstall git-sidecheck@odk-git-sidecheck
claude plugin marketplace remove odk-git-sidecheck
```

Removing an installation leaves files you exported on disk. The host's trust prompts and organization policies still apply. If a server is unavailable, first verify Node is on the host's PATH and restart the client. Avoid sharing credentials, logs containing prompts or account data in an issue.

## Build and audit

Edit `src/`, `skills/` and `agent/` in the repository root. Run `npm run build` followed by `npm run plugin:check` and `npm test`. `plugins/git-sidecheck` is a generated, allowlisted copy. Never edit it directly. Use `claude plugin validate plugins/git-sidecheck --strict --profile directory` for the directory checks exposed by Claude Code. A successful local check does not confer directory approval.

[OpenAI plugin packaging](https://developers.openai.com/plugins/build/plugins) · [Claude Code marketplaces](https://code.claude.com/docs/en/plugins/create-marketplace) · [MCP tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)

## 中文速查

安装前确认已安装 Git、Node.js 20 以上版本及支持插件命令的客户端。上方每组命令只需选择所用客户端执行。在线方式从当前 GitHub 仓库添加独立市场。离线方式解压插件包后，在包含 `git-sidecheck-plugin` 文件夹的目录运行本地安装命令，保留隐藏目录。重新打开会话即可选择 `git-sidecheck:check-omissions`。只使用一种市场来源。安装后客户端可启动本机只读服务，组织策略与工作区信任检查仍生效。

在指定的可信本地 Git 仓库检查遗漏，或在历史提交上回测。插件不会暂存或改写文件。 这是开发者维护的独立市场，官方公共目录需平台另行审核。
