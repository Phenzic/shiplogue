# Shiplogue for Cursor

Write today's stand-up from local git, IDE, and Cursor Agent activity using the
model already running in Cursor. No model API key is required; Shiplogue Cloud
sync and posting are optional.

![Shiplogue demo](https://raw.githubusercontent.com/Phenzic/shiplogue/media/demo.gif)

## Install

From the Cursor Marketplace once approved. To test locally:

```bash
mkdir -p ~/.cursor/plugins/local
cp -R plugins/shiplogue-cursor ~/.cursor/plugins/local/shiplogue
```

Hooks use `npx` and the plugin pins agent `0.3.10`; the MCP server is local
stdio. Cursor asks before running Bash commands.

## Use

```text
/shiplogue-daily
```

The flow:

1. `get_activity` reads local activity.
2. Cursor's model writes the stand-up.
3. `save_standup` saves a local draft.
4. `open_shiplogue_panel` shows the draft, history, Cloud controls, and stats.

Use `/cloud-connect` to open the panel and set the Cloud key. Sync and
auto-sync use a Shiplogue project key, never a model key.

## What is captured

- Git commits and changed files
- File saves
- GitHub merged PRs authored and closed issues assigned to you
- Cursor Agent session/tool/prompt activity via hooks

No file contents are stored. Sensitive paths are skipped; prompt and command text
is redacted and capped. Cloud event sync excludes prompt/response events.

## Links

- [GitHub](https://github.com/Phenzic/shiplogue)
- [Status](https://github.com/Phenzic/shiplogue/blob/main/STATUS.md)
- [Website](https://shiplogue.dev)
- [License](https://github.com/Phenzic/shiplogue/blob/main/LICENSE)
