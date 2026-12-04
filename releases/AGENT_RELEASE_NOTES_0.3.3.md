# Shiplogue Agent 0.3.3

**CLI-first stand-ups and a directory-safe plugin edition.**

## Added

- `shiplogue activity --json` — print local activity and stats without MCP.
- `shiplogue save --file <path>` — finalize, ground, format, and save a draft
  without MCP.
- `shiplogue-lite` plugin: a directory-safe Claude Code edition with no command
  hooks and no local MCP server. It uses the CLI through Bash.
- `shiplogue-lite` README and `/shiplogue-lite:daily` command.

## Changed

- Claude/Antigravity npx pins moved to `@phenzic/shiplogue-agent@0.3.3`.
- The directory-safe skill explicitly runs the CLI for save and cloud sync.

## Notes

- The full `shiplogue` plugin still provides hooks and MCP tools.
- The lite edition loses automatic Claude session/tool capture.
- Cloud sync uses the same local drafts and `SHIPLOGUE_PROJECT_KEY`.
- MCP is local stdio; no server hosting is required.
