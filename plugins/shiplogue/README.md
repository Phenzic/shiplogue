# Shiplogue for Claude Code

Write today's stand-up from local Claude Code activity using the model already
running in your session. Shiplogue captures local commits, file activity, and
Claude Code sessions, then saves an evidence-checked draft.

The plugin bundles its own runtime. It does not download or launch an npm
package at runtime, and it does not include an MCP App panel in the Claude Code
bundle.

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

## What is included

- Bundled MCP server and Claude Code hooks
- The `daily` skill and `/shiplogue:daily` command
- Local git, file, and Claude Code session capture
- Local draft storage and optional Cloud sync
- No UI panel in the Claude Code host; Claude Code renders the draft as text

## Privacy

Shiplogue is local-first. Anonymous generation counters are on by default
(method, surface, version, success/failure category, and a consent-change ping
only); they never include prompts, file contents, paths, repository names,
account data, or raw errors. Disable with `anonymousUsage: false` in
`~/.shiplogue/config.json`. Cloud sync is explicit and requires a project key.
See the repository privacy policy for details.
