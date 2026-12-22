# Shiplogue for Claude Code

Write today's stand-up from local Claude Code activity using the model already
running in your session. Shiplogue captures local commits, file activity, and
Claude Code sessions, then saves an evidence-checked draft.

The plugin bundles agent 0.3.10 as its own runtime. It does not download or launch
an npm package at runtime. The bundled MCP includes the Shiplogue panel; Claude Code
Desktop's Code tab can render MCP Apps, while terminal Claude Code shows the
draft as text.

## Use

```text
/shiplogue:daily
```

The flow:

1. Shiplogue reads local activity.
2. Claude writes the stand-up.
3. Shiplogue saves the draft locally.
4. Cloud sync is optional and uses a Shiplogue project key, never a model key.

Set a Cloud key through the bundled CLI:

```text
/shiplogue:cloud-connect
```

## Schedule the daily stand-up

```text
/shiplogue:schedule 09:00
```

This asks Claude Code Desktop to create a **local Scheduled task** named
`shiplogue-daily` that runs the `daily` skill every day at that local time.
It only runs while Claude Code Desktop is open and the computer is awake.
Use Claude Code's **Cloud scheduled task** option if it must run with the
laptop closed; that is a separate feature.

The schedule is managed by Claude Code, not by Shiplogue Cloud. Shiplogue
Cloud's scheduled posting setting controls delivery of an existing stand-up,
not generation.

## What is included

- Bundled MCP server and Claude Code hooks
- The `daily` skill and `/shiplogue:daily` command
- Local git, file, and Claude Code session capture
- Local draft storage and optional Cloud sync
- MCP App panel in Claude Code Desktop's Code tab; terminal Claude Code renders the draft as text

## Privacy

Shiplogue is local-first. Anonymous generation counters are on by default
(method, surface, version, success/failure category, and a consent-change ping
only); they never include prompts, file contents, paths, repository names,
account data, or raw errors. Disable with `anonymousUsage: false` in
`~/.shiplogue/config.json`. Cloud sync is explicit and requires a project key.
See the repository privacy policy for details.
