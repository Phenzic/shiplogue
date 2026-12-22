# Status

**Updated:** 2026-12-22

## Current releases

| Surface | Version | Status |
|---|---|---|
| VS Code / Cursor extension | 0.1.16 | Published on VS Code Marketplace, Open VSX, and GitHub |
| Shiplogue Agent | 0.3.9 | Published on npm and GitHub |
| Claude Code plugin (full) | 0.3.9 | GitHub-hosted marketplace |
| Claude Code plugin (lite) | 0.3.3 | Claude Directory submission pending |
| Antigravity plugin | 0.3.9 | Local install; marketplace submission pending |
| Cursor plugin | 0.3.9 | Local install; marketplace submission pending |

## Verified

- Extension: 264 pass / 0 fail / 10 skipped
- Agent: 69 pass / 0 fail
- `claude plugin validate` passes for both Claude plugins
- Lite plugin installs in a clean Claude profile
- Open VSX serves extension 0.1.16

## Update behavior

There is no universal auto-update across plugin surfaces. The agent updates via
npm; each plugin pins an agent version and updates when republished. The
extension updates through VS Code Marketplace/Open VSX. See the current version
table above.

## Next release

Agent **0.3.9** is published with the panel/runtime updates, Desktop setup, auto-sync, telemetry, and event batching. Cursor and Antigravity plugins are aligned to it.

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

## Open work

### Verify

- [ ] Extension 0.1.16 in a clean real host (VS Code, Cursor, and Windows); `extension/MANUAL_QA.md` predates 0.1.16.
- [ ] Ollama E2E suite (`SHIPLOGUE_E2E=1`).
- [ ] Cursor real-database suite (`CURSOR_REAL_DB=1`).
- [ ] Full Claude plugin 0.3.2 in a clean profile.
- [ ] Lite plugin 0.3.3 after Claude Directory approval.
- [ ] Antigravity plugin install and runtime.
- [ ] Cloud sync/post with a real project key, conflict handling, retry, and multiple repositories.
- [ ] Redaction of shell command metadata before cloud event sync.
- [ ] Windows hook installation (the `npx.cmd` path).
- [x] Migrate `shiplogue.github.token` from plaintext settings to SecretStorage.
- [ ] Remove MCP-only `save_standup` wording from `shiplogue activity` output.

### Build

- [ ] A2 watcher/daemon with scheduled generation.
- [ ] A5 CLI: `standup`, `preview`, `post`, `sync`, `config`.
- [ ] A6 extension bridge for agent events.
- [ ] A7 completion: auto-sync, conflict handling, offline queue.
- [ ] A8 auto-post with confirmation and retry.
- [ ] `shiplogue cloud connect`.
- [ ] Opened, reviewed, and updated PR/issue capture.
- [ ] Multiple repositories per Cloud project key.
- [ ] Windsurf, GitHub Copilot, and DeepSeek Harness agent plugins.
- [ ] Linear integration.
- [ ] Cursor and Codex marketplace packages.
- [ ] Align full Claude plugin and Antigravity plugin with agent 0.3.3.

### Publish

- [ ] Claude Directory approval and publish for `shiplogue-lite`.
- [ ] Antigravity partner marketplace submission.
- [x] XERJ Corpus Hub listing — [corpus PR #3834](https://github.com/xerj-org/xerj/pull/3834), [CLA PR #3835](https://github.com/xerj-org/xerj/pull/3835), live at [hub.xerj.org/corpus/shiplogue](https://hub.xerj.org/corpus/shiplogue).
- [ ] Claim/update the claudemarketplaces.com listing.
- [ ] Demo GIF, launch posts, and `good first issue` labels.
