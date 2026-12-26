# git-sidecheck privacy information

HuaFlower2004 maintains this MIT-licensed developer tool. This notice covers the local plugin, its optional standalone CLI and the browser demo. Last updated 26 December 2026.

## What runs on your device

Enabling the plugin lets the host start a local Node.js server over standard input and output. It has no HTTP listener, analytics, automatic startup hook or remote model client. The MCP server does not open personal data files at startup.

The tool reads Git metadata in the local repository you designate. File names and history can identify people or internal products. Review results can contain paths and abbreviated commit IDs. The backtest reports aggregate statistics. Tools do not stage files or install Git hooks.

## Who can receive the data

The MCP server does not send inputs or results to the maintainer. Your assistant can send tool arguments, results and chat history to its service according to your client and workspace settings. Use the standalone CLI with local files for sensitive material and omit credentials from inputs.

The MCP tools use local Git queries and do not fetch remotes. Choose trusted repositories and a trusted Git configuration. Use the standalone CLI when repository paths must stay on your computer.

The hosted pages and downloads use GitHub. GitHub may process network identifiers and request logs under its [privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). The static demo processes example data in the browser. Opening a support issue shares what you post publicly.

## Retention and control

The MCP tools keep no persistent query log. Request data is processed in memory and is released when the process ends. Host conversation history, local client logs and third-party services follow their own retention settings. The browser may store your theme until you clear site data.

The analysis does not create a history database. Remove any HTML report you explicitly exported from its chosen location. Your source repository stays under your control.

Disable or uninstall the plugin through the host to remove its tools. Uninstalling does not delete files you saved separately. For privacy questions, use [project support](https://github.com/HuaFlower2004/git-sidecheck/issues) without sharing private details. Share a synthetic repository with invented paths and history. Remove organization names, local account paths, commit IDs and company code.
