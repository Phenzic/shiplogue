---
name: shiplogue-daily
description: Write the user's daily stand-up from local activity using the shiplogue CLI. Use for /shiplogue-lite:daily or when the user asks for a Shiplogue stand-up.
---

# Shiplogue Lite daily stand-up

This edition has **no MCP tools and no hooks**. Use Bash and the `shiplogue` CLI.
No extra model setup is needed; write the stand-up with this session's model.

## Flow

1. Read activity:
   ```bash
   npx -y @phenzic/shiplogue-agent@0.3.3 activity --json --repo . --lookback 24
   ```
2. Write the stand-up from **only** that activity. Use the Write tool to save it
   to `/tmp/shiplogue-standup.md`.
3. Save it:
   ```bash
   npx -y @phenzic/shiplogue-agent@0.3.3 save --file /tmp/shiplogue-standup.md --repo . --source claude-lite
   ```
4. Show the saved Markdown. The CLI prints the draft path and quality score.
5. Optionally sync through the CLI:
   ```bash
   npx -y @phenzic/shiplogue-agent@0.3.3 cloud sync --date YYYY-MM-DD
   ```
   Replace the date with the saved draft date. If the CLI reports that Cloud is
   not configured, keep the draft local. Never ask for, print, or read configuration yourself; the CLI owns it.

## Format

- Start with a 1-2 sentence headline.
- **Yesterday**: 2-4 short story bullets.
- **Today**: 2-5 workstreams:

  ```markdown
  ### <title> [feature]
  <one outcome sentence>
    - <optional detail or file>
  ```

- Allowed tags: feature, fix, debug, security, docs, refactor, test,
  performance, chore.
- Files only in indented detail, max 3 per workstream and 8 total.
- **Next**: 1-3 bullets, or `- None`.
- **Blockers**: bullets, or `- None`.
- Mark inferred Next items with `(inferred)`.
- Never invent work, files, PR/issue numbers, or completion claims.

## Guardrails

- Activity is local. Do not print raw system values.
- No automatic capture: this edition only sees git and IDE/extension prompt stores.
- Cloud sync/posting is handled by the CLI, not by this skill.
