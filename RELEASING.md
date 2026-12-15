# Releasing Shiplogue

This is the public release checklist for the extension, agent, and plugins.

Shiplogue does **not** have universal auto-update across plugin surfaces. Each surface is versioned and updated independently.

## Current version map

Update this table on every release.

| Surface | Version | Agent pin |
|---|---:|---:|
| `@phenzic/shiplogue-agent` | 0.3.3 | — |
| Claude full | 0.3.2 | 0.3.2 |
| Claude lite | 0.3.3 | 0.3.3 |
| Cursor | 0.3.3 | 0.3.3 |
| Antigravity | 0.3.2 | 0.3.2 |
| VS Code/Cursor extension | 0.1.16 | — |

## Release rules

- The agent npm version is the source of truth for CLI/MCP fixes.
- Plugin manifests and all `npx` pins must point at a **published** agent version.
- Do not use unpinned `npx latest`; releases must be reproducible.
- Do not put keys, tokens, or private config in release notes or plugin files.
- Do not push plugin pins for an unpublished npm version to `main` and leave them there.
- Extension ladder: `0.1.17 → 0.1.20`, then the next minor is **0.2.1**, not `0.2.0`.

## Agent release checklist

### 1. Prepare on a release branch

- [ ] Choose version, e.g. `0.3.4`.
- [ ] Bump `agent/package.json` and `agent/package-lock.json`.
- [ ] Add `releases/AGENT_RELEASE_NOTES_<version>.md`.
- [ ] Bump every plugin manifest and `npx` pin:
  - Claude full: `.claude-plugin/plugin.json`, `.mcp.json`, `hooks/hooks.json`, `README.md`
  - Claude lite: `.claude-plugin/plugin.json`, `README.md`, `skills/shiplogue-daily/SKILL.md`
  - Cursor: `.cursor-plugin/plugin.json`, `mcp.json`, `hooks/hooks.json`, root `.cursor-plugin/marketplace.json`, `README.md`
  - Antigravity: `plugin.json`, `mcp_config.json`, `README.md`
- [ ] Update root `README.md`, `STATUS.md`, and the version map above.
- [ ] Update `plugins/shiplogue-lite` before running the publish workflow if its version check requires a match.

### 2. Verify locally

- [ ] `cd agent && npm run build && npm test && npm run check:skill`
- [ ] `cd extension && npm test` if shared core changed.
- [ ] `claude plugin validate ./plugins/shiplogue`
- [ ] `claude plugin validate ./plugins/shiplogue-lite`
- [ ] `node scripts/validate-cursor-plugin.mjs` (or the Cursor template validator)
- [ ] `agy plugin validate --strict ./plugins/shiplogue-antigravity`
- [ ] `npm pack --dry-run` in `agent/`

### 3. Publish in the right order

1. Run **Publish Shiplogue Agent** with `dry_run: false`.
2. Confirm the agent version is on npm.
3. Confirm the GitHub `agent-v<version>` release exists.
4. Merge/push the plugin pin changes to `main`.
5. Update marketplace listings or submit updated plugin versions where review is required.
6. Verify one clean install per surface.

## Extension release checklist

- [ ] Bump `extension/package.json`, `extension/CHANGELOG.md`, and root README links.
- [ ] Add `releases/RELEASE_NOTES_<version>.md`.
- [ ] Run `cd extension && npm test`.
- [ ] Run the **Publish to Visual Studio Marketplace** workflow.
- [ ] Verify Marketplace, Open VSX, and the GitHub `v<version>` release.
- [ ] At `0.1.20`, make the next extension version **0.2.1**.

## Plugin-only release checklist

Use this for docs, skill, or manifest changes that do not change the agent:

- [ ] Bump the plugin manifest version.
- [ ] Run its validator.
- [ ] Update README/STATUS.
- [ ] Push or resubmit to the relevant marketplace.
- [ ] Test from a clean install.

## Update behavior

| Surface | How updates arrive |
|---|---|
| npm agent | New npm publish |
| Claude full/lite | New pinned version + marketplace update |
| Cursor | Local recopy, or marketplace review/update |
| Antigravity | Local reinstall, or marketplace review/update |
| VS Code/Cursor extension | VS Code Marketplace/Open VSX auto-update |

Changing the repo or publishing the agent does **not** update installed plugins automatically.
