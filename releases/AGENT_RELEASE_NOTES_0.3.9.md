# Shiplogue Agent 0.3.9

## Added

- `shiplogue setup desktop` for adding or migrating the local Claude Desktop MCP config.
- Auto-sync is enabled when a Cloud project key is connected and disabled on disconnect.
- Anonymous usage counters include method/surface data.
- Full Claude plugin 0.3.9 exposes the bundled MCP App panel in Claude Code Desktop's Code tab.

## Fixed

- Cloud activity sync now batches at 100 events per request, so busy days no longer fail with `400 Invalid event payload`.
- Manual GitHub tokens are stored in SecretStorage only; legacy plaintext settings migrate and are removed.

## Changed

- Full Claude plugin and agent versions now align at `0.3.9`.
- Claude Desktop local MCP installs use the `shiplogue-local` server name.
- The full plugin's bundled runtime is refreshed to `0.3.9`.
