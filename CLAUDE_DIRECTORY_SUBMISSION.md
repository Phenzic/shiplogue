# Claude Directory submission checklist

Use this when the paid Claude plan is active.

## Submission target

- Developer portal: **https://claude.ai/directory/manage**
- Docs: **https://claude.com/docs/plugins/submit**
- Repository: `Phenzic/shiplogue`
- Plugin path: `plugins/shiplogue`
- Tracked branch: `main`
- Plugin version: `0.3.2`

## Pre-submit

- [ ] Repository is public.
- [ ] GitHub account connected to claude.ai can push to `Phenzic/shiplogue`.
- [ ] Paid Claude plan is active.
- [ ] `claude plugin validate ./plugins/shiplogue` passes.
- [ ] `.claude-plugin/plugin.json` has name, version, description, author, license, repository, homepage, keywords.
- [ ] `plugins/shiplogue/README.md` exists.
- [ ] The plugin installs from the GitHub marketplace:
  ```bash
  claude plugin marketplace add Phenzic/shiplogue
  claude plugin install shiplogue@shiplogue
  ```
- [ ] `/shiplogue:daily` works in a real project.
- [ ] No secrets are in the repository or plugin files.
- [ ] npm package `@phenzic/shiplogue-agent@0.3.2` is published.

## Portal fields

| Field | Value |
|---|---|
| Repository | `Phenzic/shiplogue` |
| Plugin path | `plugins/shiplogue` |
| Branch | `main` |
| Name | `shiplogue` |
| Short description | Write today's stand-up from local agent activity using the host model. |
| Category | Productivity / developer tools |
| Homepage | `https://shiplogue.dev` |
| Repository | `https://github.com/Phenzic/shiplogue` |
| License | MIT |
| Support contact | **fill with your support email** |

## Data handling answers

Answer truthfully; these are the current facts.

- **Does the plugin read or store personal data?**
  Yes, locally: prompts, file paths, tool activity, git metadata, and draft text.
  It stores them under `~/.shiplogue/agent/` on the user's machine. Raw events are
  not uploaded by default.
- **Does it send data to services other than declared connectors?**
  Optional only: GitHub API if `GITHUB_TOKEN` is set, and Shiplogue Cloud if the
  user configures a project key. The plugin downloads the npm package via `npx`
  on first use. No model provider is contacted by the plugin itself.
- **How long is data kept?**
  Agent events default to 14 days locally; drafts stay until deleted. Cloud
  retention is controlled by the Shiplogue Cloud account/project.
- **Is it intended for people under 18?**
  No.

## Reviewer test instructions

```bash
npm install -g @phenzic/shiplogue-agent@0.3.2
claude plugin marketplace add Phenzic/shiplogue
claude plugin install shiplogue@shiplogue
```

In a git repository with recent commits:

```text
/shplogue:daily
```

Expected:
1. `get_activity` returns local activity.
2. Claude writes the stand-up with its own model.
3. `save_standup` saves a local draft.
4. `shiplogue drafts` / `shiplogue render` show it.

No API key or Ollama is required for this path.

## Post-approval

- [ ] Select **Publish** in the portal.
- [ ] Verify the directory listing.
- [ ] Install from the directory in a clean Claude profile.
- [ ] Run `/shiplogue:daily` once.
- [ ] Keep the GitHub marketplace as the permanent fallback.

## Future updates

1. Bump both `agent/package.json` and `plugins/shiplogue/.claude-plugin/plugin.json`.
2. Publish npm via **Publish Shiplogue Agent**.
3. Push `main`; the directory tracks the branch.
4. If the directory requires review per version, validate/publish from the portal.

## Limitations to disclose if asked

- Claude Code 2.1.76 rejects `PostToolBatch` and `StopFailure` hook keys; the
  installer omits them.
- Hooks are fail-open; failures log to `~/.shiplogue/agent/logs/agent.log`.
- Cloud sync/posting is optional and needs a Shiplogue project key.
- MCP is local stdio; no hosted server.
