# Shiplogue roadmap notes

## Version ladder

- `0.1.x` continues through **0.1.20**.
- The next minor after `0.1.20` is **`0.2.1`**, not `0.2.0`.
- The agent/plugin track is versioned independently (`0.3.x` for the public
  Shiplogue Agent package), but the rule above applies to the extension release
  ladder.

## Current release (2026-12-02)

- Extension: **0.1.15** published (Marketplace, Open VSX, GitHub release). Source
  has post-0.1.15 fixes queued for the next cut.
- Agent: **0.3.2** published on npm and as GitHub release `agent-v0.3.2`.
- Claude plugin: **0.3.2** installable from the GitHub-hosted marketplace; not
  submitted to Anthropic's official directory (needs a paid Claude plan).
- Antigravity plugin: **0.3.2**, strict-valid and ready for partner submission;
  not listed yet.
- Cursor/Codex: hooks + local MCP/config only; marketplace packages not built.
- Cloud agent contract: `AGENT_CLOUD_CONTRACT.md`; cloud endpoints still pending.

## Reminder

When the extension reaches **0.1.20**, cut the next release as **0.2.1**.
Do not call it 0.2.0.
