# Status

**Updated:** 2026-12-28

## Current releases

| Surface | Version | Status |
|---|---|---|
| VS Code / Cursor extension | 0.1.18 | Published on VS Code Marketplace, Open VSX, and GitHub |
| Shiplogue Agent | 0.3.10 | Published on npm and GitHub |
| Claude Code plugin (full) | 0.3.10 | GitHub-hosted marketplace |
| Claude Code plugin (lite) | 0.3.3 | Claude Directory submission pending |
| Antigravity plugin | 0.3.10 | Local install; marketplace submission pending |
| Cursor plugin | 0.3.10 | Local install; marketplace submission sent |

## Verified

- Agent: 75 pass / 0 fail
- Extension compiles; Marketplace and Open VSX serve 0.1.18
- `claude plugin validate` passes for both Claude plugins
- Lite plugin installs in a clean Claude profile
- npm serves agent 0.3.10
- Hosted MCP read-only connector is live at `/api/mcp`

## Update behavior

There is no universal auto-update across plugin surfaces. The agent updates via
npm; each plugin pins an agent version and updates when republished. The
extension updates through VS Code Marketplace/Open VSX. See the current version
table above.

## Next release

Agent and non-lite plugins are aligned at **0.3.10**. The next extension cut is **0.1.19**; after 0.1.20 the next minor is **0.2.1**.

## Current limitations

- Lite has no hooks or local MCP; it cannot automatically capture Claude sessions.
- GitHub capture currently reads merged PRs you authored and closed issues assigned
  to you. Opened, reviewed, and updated PRs/issues are planned.
- Agent plugins for Windsurf, GitHub Copilot, and DeepSeek Harness are not built.
- Cloud sync requires a Shiplogue project key.
- Linear read/matching is in private beta; write and review flows are not complete.
- Hosted MCP is read-only; writes, hosted UI, and authenticated connector telemetry are next.

## Next

- Finish source links and publish the first blog essay
- Hosted MCP write tools, hosted UI, and authenticated connector telemetry
- Claude Directory review for `shiplogue-lite`
- Cursor marketplace review; Antigravity partner submission
- Opened/reviewed/updated PR and issue capture
- Multiple repositories per Cloud project key
- Codex plugin, localization, and Zed work

## Open work

### Verify

- [ ] Extension 0.1.18 in a clean real host (VS Code, Cursor, and Windows); clean VSCodium VSIX install confirmed, Cursor/Windows runtime still pending. `extension/MANUAL_QA.md` predates 0.1.18.
- [ ] Ollama E2E suite (`SHIPLOGUE_E2E=1`); 5/8 pass, 3 output-format assertions fail with `llama3.2:latest`.
- [x] Cursor real-database suite (`CURSOR_REAL_DB=1`) — 2/2 pass against the local 2.8 GB Cursor DB.
- [ ] Full Claude plugin 0.3.10 in a clean profile.
- [ ] Lite plugin 0.3.3 after Claude Directory approval.
- [ ] Antigravity plugin 0.3.10 install and runtime; 0.3.10 local install confirmed, conversation runtime pending.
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
- [x] `shiplogue cloud connect` and agent Cloud connect flow.
- [ ] Opened, reviewed, and updated PR/issue capture.
- [ ] Multiple repositories per Cloud project key.
- [ ] Windsurf, GitHub Copilot, and DeepSeek Harness agent plugins.
- [ ] Linear write/review flows (read matching shipped).
- [ ] Codex marketplace package; Cursor marketplace submission is in review.
- [x] Align full Claude plugin and Antigravity plugin with agent 0.3.10.

### Publish

- [ ] Claude Directory approval and publish for `shiplogue-lite`.
- [ ] Antigravity partner marketplace submission.
- [ ] Hosted MCP write tools, hosted UI, and authenticated connector telemetry.
- [x] XERJ Corpus Hub listing — [corpus PR #3834](https://github.com/xerj-org/xerj/pull/3834), [CLA PR #3835](https://github.com/xerj-org/xerj/pull/3835), live at [hub.xerj.org/corpus/shiplogue](https://hub.xerj.org/corpus/shiplogue).
- [ ] Claim/update the claudemarketplaces.com listing.
- [ ] Demo GIF, launch posts, and `good first issue` labels.
- [ ] Publish the first blog essay after source links are added.
