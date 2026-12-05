# Status

**Updated:** 2026-12-05

## Current releases

| Surface | Version | Status |
|---|---|---|
| VS Code / Cursor extension | 0.1.16 | Published on VS Code Marketplace, Open VSX, and GitHub |
| Shiplogue Agent | 0.3.3 | Published on npm and GitHub |
| Claude Code plugin (full) | 0.3.2 | GitHub-hosted marketplace |
| Claude Code plugin (lite) | 0.3.3 | Claude Directory submission pending |
| Antigravity plugin | 0.3.2 | Local install; marketplace submission pending |

## Verified

- Extension: 264 pass / 0 fail / 10 skipped
- Agent: 62 pass / 0 fail
- `claude plugin validate` passes for both Claude plugins
- Lite plugin installs in a clean Claude profile
- Open VSX serves extension 0.1.16

## Current limitations

- Lite has no hooks or local MCP; it cannot automatically capture Claude sessions.
- GitHub capture currently reads merged PRs you authored and closed issues assigned
  to you. Opened, reviewed, and updated PRs/issues are planned.
- Agent plugins for Windsurf, GitHub Copilot, and DeepSeek Harness are not built.
- Cloud sync requires a Shiplogue project key.
- Linear is not integrated yet.

## Next

- Claude Directory review and publish for `shiplogue-lite`
- Cloud connect flow
- Opened/reviewed/updated PR and issue capture
- Multiple repositories per Cloud project key
- Windsurf, Copilot, and DeepSeek Harness integrations
