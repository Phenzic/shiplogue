# @phenzic/shiplogue-agent

**Agent-native stand-up worker for AI coding agents.**

Captures coding activity from hooks, MCP sessions, and CLI events, then makes it
available to Claude Code, Cursor Agent, Codex, and other agents to draft your
daily stand-up. Local by default. Cloud sync optional.

> This is the agent/CLI side of Shiplogue. The VS Code/Cursor extension is at
> [github.com/Phenzic/shiplogue/tree/main/extension](https://github.com/Phenzic/shiplogue/tree/main/extension).

![Shiplogue demo](https://raw.githubusercontent.com/Phenzic/shiplogue/media/demo.gif)

## Install

```bash
npm install -g @phenzic/shiplogue-agent@0.3.10
```

## What it does

- Captures activity via hooks for Claude Code, Cursor Agent, and Codex.
- Runs an MCP stdio server (`shiplogue mcp`) with tools agents can call.
- Stores a local, redacted, append-only event log — no file contents, sensitive paths skipped.
- Writes agent-authored drafts to `~/.shiplogue/agent/drafts/`.
- Exposes `activity` and `save` for hook-free and Claude-lite flows.
- Optionally syncs and posts reviewed drafts to Shiplogue Cloud.

No bundled model. Agent-authored drafts use the host agent's model.

## Commands

```bash
shiplogue status                        # capture state
shiplogue status --json                 # machine-readable state
shiplogue activity --json --repo .      # activity for the host model
shiplogue save --file /tmp/draft.md     # save an agent-written draft
shiplogue mcp                           # start MCP stdio server
shiplogue hooks install --agent claude  # install Claude Code hooks
shiplogue hooks install --agent cursor  # install Cursor Agent hooks
shiplogue hooks install --agent codex   # install Codex hooks
shiplogue render --date 2026-12-07      # render a stored draft
shiplogue drafts                        # list saved drafts
shiplogue setup desktop                 # add local Claude Desktop MCP config
shiplogue cloud connect                 # local project-key setup
shiplogue cloud disconnect              # remove the local key
shiplogue cloud status                  # check Cloud connection
shiplogue cloud sync --date 2026-12-07  # sync a draft
shiplogue cloud post --date 2026-12-07  # post to Slack/Discord/Teams
```

## MCP tools

| Tool or resource | What it does |
| --- | --- |
| `get_activity` | Returns captured activity for a date range |
| `save_standup` | Saves an agent-authored draft |
| `render_standup` | Renders a stored draft |
| `revise_standup` | Applies revisions to a draft |
| `get_agent_status` | Returns current capture state |
| `list_drafts` | Lists drafts with stats and models |
| `get_draft` | Returns one draft, metadata, stats, and Cloud status |
| `sync_standup` | Syncs a draft to Shiplogue Cloud |
| `get_cloud_status` | Reports Cloud connection and auto-sync state |
| `set_auto_sync` | Enables/disables auto-sync after save |
| `open_shiplogue_panel` | Opens the MCP App draft/history/Cloud panel |
| `set_cloud_key` | UI-only: stores the Cloud key locally |
| `shiplogue-daily` | Prompt resource for daily stand-up generation |

## Privacy

Events are stored locally at `~/.shiplogue/agent/`. They never contain full file
contents. Sensitive paths (`.env*`, keys, certs, binaries, `node_modules`, `.git`,
build output) are skipped at write time; prompt and command text is redacted and
capped. Cloud event sync excludes prompt/response events.

Cloud sync uses a Shiplogue project key — not a model API key. Capture and local
drafts work without an account.

Anonymous generation counters are on by default (`anonymousUsage` in config, or
`SHIPLOGUE_ANONYMOUS_USAGE=0`). They send a random installation ID, surface,
channel, method, version, a one-time install/activation event, success/failure
category, and a consent-change ping only. They never include prompts, paths,
repository names, account data, or raw errors.

## Store layout

```text
~/.shiplogue/agent/
  events/YYYY-MM-DD.jsonl   # append-only, redacted, deduped
  drafts/YYYY-MM-DD.md      # agent-authored draft
  drafts/YYYY-MM-DD.json    # revision, quality, warnings
  state.json                # schema/agent version, device id, cursors
  logs/agent.log            # hook failures only; no prompt text
```

## Configuration

Set `SHIPLOGUE_HOME` to point the agent at a custom state directory (useful for
tests or portable installs). Default: `~/.shiplogue`.

Set `SHIPLOGUE_PROJECT_KEY` to enable Cloud sync and posting.

## Links

- Website: [shiplogue.dev](https://shiplogue.dev)
- GitHub: [github.com/Phenzic/shiplogue](https://github.com/Phenzic/shiplogue)
- Extension: [Open VSX](https://open-vsx.org/extension/phenzic/shiplogue)
- Claude plugin: [plugins/shiplogue](https://github.com/Phenzic/shiplogue/tree/main/plugins/shiplogue)
- License: MIT
