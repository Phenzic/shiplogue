# Claude Code full plugin — directory bundle plan

Status: agreed first build task, 2026-12-21.

## Goal

Replace the `npx`-dependent full Claude plugin with a self-contained plugin
bundle for Claude Code, and submit that full plugin to the Claude Code plugin
directory. Retire `shiplogue-lite` only after the full bundle is approved.

## Decisions

- Claude Code does not render MCP App panels, so the directory bundle will not
  include the UI, `open_shiplogue_panel`, or panel HTML.
- Bundle the agent runtime, hook code, MCP server, and dependencies inside the
  plugin folder.
- Hooks and MCP must use bundled files through `${CLAUDE_PLUGIN_ROOT}` — no
  `npx`, no npm package launcher, no external runtime download.
- `/shiplogue:cloud-connect` will use `shiplogue cloud connect` as the fallback;
  it will not call the removed panel tool.
- Keep `shiplogue-lite` at `0.3.3` for now; do not remove it while its directory
  appeal is pending.
- The UI remains in the agent package for Cursor/Antigravity and for the future
  hosted Claude Desktop/Web connector.

## First build update

1. Add a build/sync step that copies the built agent runtime into
   `plugins/shiplogue/vendor/` and fails if the copy is stale.
2. Remove UI-only assets and panel tooling from the Claude Code plugin bundle.
3. Point hooks and MCP at bundled files using `${CLAUDE_PLUGIN_ROOT}`.
4. Update the Claude Code skill and cloud-connect command to remove panel calls.
5. Add tests that the plugin has no `npx`/registry calls and starts its bundled
   MCP server from the plugin directory.
6. Bump the full plugin version with the bundled agent version.
7. Submit the full plugin to the Claude Code plugin directory.

## Risks

- Hooks and local MCP are still reviewed behavior; bundling removes the package
  launcher blocker but does not guarantee approval.
- Directory file/size limits may require splitting or simplifying the bundle.
- Bundled/minified code may be held; keep readable source.
- Claude Desktop/Web still require the separate hosted remote connector.

## Acceptance

- Full Claude Code plugin works without an npm install or `npx` at runtime.
- Hooks, MCP tools, skill, and `/shiplogue:cloud-connect` work from the bundled
  plugin.
- No UI panel assets are present in the Claude Code bundle.
- Directory validation passes; submission can proceed.
