# Shiplogue Agent 0.3.10

**Plugin activation and channel telemetry, plus everything shipped in 0.3.9.**

## New in 0.3.10

- One-time anonymous activation event per plugin surface
- Channel labels for distribution:
  - `local`
  - `github-marketplace`
  - `claude-directory`
  - `cursor`
  - `antigravity`
- Full Claude, Cursor, and Antigravity plugin pins move to `0.3.10`
- The bundled Claude plugin runtime includes the activation/channel telemetry

## Included since 0.3.9

- `shiplogue setup desktop` for adding or migrating the local Claude Desktop MCP config
- Cloud key connection enables auto-sync; disconnect turns it off
- Anonymous usage counters include method/surface data
- Bundled MCP App panel is exposed in Claude Code Desktop's Code tab
- `/shiplogue:schedule` helper for native Claude Code Desktop local scheduled tasks
- Cloud activity sync batches at 100 events per request
- Claude Desktop local MCP installs use the `shiplogue-local` server name
- Full Claude plugin and agent versions align, with the bundled runtime refreshed

## Notes

- Activation means the surface completed a stand-up save; installed-but-unused plugins do not report.
- Anonymous counters never include prompts, paths, repository names, account data, or raw errors.
- Claude Directory and GitHub Marketplace use the same plugin artifact unless a directory-specific channel build is made.
- The separate extension 0.1.18 release covers the manual GitHub-token SecretStorage migration and Cloud sync default changes.
