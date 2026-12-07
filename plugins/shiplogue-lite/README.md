# Shiplogue Lite

A directory-safe Shiplogue plugin for Claude Code.

![Shiplogue demo](https://raw.githubusercontent.com/Phenzic/shiplogue/main/docs/demo.gif)

This edition has **no command hooks and no local MCP server**. It uses the
`shiplogue` CLI through Claude Code's Bash tool:

```bash
npx -y @phenzic/shiplogue-agent@0.3.3 activity --json --repo .
npx -y @phenzic/shiplogue-agent@0.3.3 save --file /tmp/shiplogue-standup.md
```

Cloud sync is handled by the CLI when the user has already configured it:

```bash
npx -y @phenzic/shiplogue-agent@0.3.3 cloud sync --date YYYY-MM-DD
```

The CLI owns its own configuration; this plugin does not read it.

## What is different from the full plugin

- No automatic hook capture of Claude Code sessions/tools.
- No MCP tools or MCP prompt.
- Uses Bash and the local CLI instead.
- Activity comes from git and available IDE/extension prompt stores.

The full `shiplogue` plugin on the GitHub marketplace remains the recommended
version for users who want automatic agent capture and MCP tools.

## Install

```bash
claude plugin marketplace add Phenzic/shiplogue
claude plugin install shiplogue-lite@shiplogue
```

Then run:

```text
/shplogue-lite:daily
```

## Privacy

Privacy policy: https://shiplogue.dev/privacy
