# Shiplogue Agent 0.3.4

## Added

- Per-model activity stats: sessions, tokens, and estimated cost.
- Draft metadata now persists the full activity stats snapshot.
- `list_drafts`, `get_draft`, `sync_standup`, `get_cloud_status`, and `set_auto_sync` MCP tools.
- `shiplogue cloud connect` / `cloud disconnect` for local project-key setup.
- Auto-sync after `save_standup` when enabled and a Cloud key exists.
- Cursor MCP App panel at `ui://shiplogue/panel.html`:
  - draft preview and history
  - models, tokens, estimated cost
  - Sync to Cloud
  - Set Cloud key
  - Auto-sync toggle
- Cursor `/cloud-connect` command and `/shiplogue-daily` skill.

## Changed

- Cloud sync failures keep the local draft and report the failure.
- Agent status includes auto-sync state.
- Cursor and Antigravity plugin pins moved to `0.3.4`.
- Claude full moved to `0.3.4`; Claude lite stays on `0.3.3` until the directory appeal is resolved.

## Fixed

- Grounding now checks unsupported `#number` references outside bullet lists.
- Revision keeps the draft's original workspace and stats when invoked from another directory.
- Revision uses the original workspace for grounding checks.

## Security

- Removed the obfuscated payload from repository history.
- Added a required CI guard that fails on the payload marker in the working tree or git history.
