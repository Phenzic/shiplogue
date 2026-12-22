# Shiplogue Agent 0.3.10

**Plugin activation and channel telemetry.**

## Added

- One-time anonymous activation event per plugin surface
- Channel labels for distribution:
  - `local`
  - `github-marketplace`
  - `claude-directory`
  - `cursor`
  - `antigravity`

## Changed

- Full Claude, Cursor, and Antigravity plugin pins move to `0.3.10`
- The bundled Claude plugin runtime includes the activation/channel telemetry

## Notes

- Activation means the surface completed a stand-up save; installed-but-unused plugins do not report.
- Anonymous counters never include prompts, paths, repository names, account data, or raw errors.
- Claude Directory and GitHub Marketplace use the same plugin artifact unless a directory-specific channel build is made.
