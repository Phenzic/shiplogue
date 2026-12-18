# Shiplogue

<img src="extension/images/icon.png" width="72" alt="Shiplogue logo">

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/phenzic/shiplogue?style=social)](https://github.com/phenzic/shiplogue)
[![Website](https://img.shields.io/badge/website-shiplogue.dev-black)](https://shiplogue.dev)
[![Version](https://img.shields.io/github/v/release/phenzic/shiplogue)](https://github.com/phenzic/shiplogue/releases)
[![npm](https://img.shields.io/npm/v/@phenzic/shiplogue-agent?label=npm)](https://www.npmjs.com/package/@phenzic/shiplogue-agent)
[![Discord](https://img.shields.io/badge/Discord-join%20the%20community-5865F2?logo=discord&logoColor=white)](https://discord.gg/Gpx8mGdUX)

**Most stand-up tools ask what you did. Shiplogue already knows.**

Your commits, file saves, GitHub activity, and AI-agent sessions are captured as
you work. At stand-up time, Shiplogue compiles them into a grounded draft —
**Done**, **Next**, and **Blockers** (or **Yesterday / Today / Blockers**) —
ready to review and post to Slack, Discord, or Teams.

No typing. No remembering. Specific claims are checked against captured activity.

> Local-first · MIT open-source core · Works with VS Code, Cursor, Claude Code,
> Codex, Windsurf, and other Open VSX editors

Questions or feedback? Join the [Shiplogue Discord community](https://discord.gg/Gpx8mGdUX).

![Shiplogue demo](https://raw.githubusercontent.com/Phenzic/shiplogue/media/demo.gif)

---

## Why Shiplogue?

| The old way | Shiplogue |
|---|---|
| You type what you remember at 9am | Captured continuously as you work |
| Tools *ask* you what you did | Already knows — from commits, files, and agent sessions |
| AI summaries that invent details | Unsupported paths, PRs, and issues are removed |
| Raw activity feeds that feel like surveillance | Outcome summaries — done, next, blocked |
| One channel, one format | Multi-channel delivery to Slack, Discord, Teams |

---

## Quick start

### Claude Code — full plugin (recommended)

```bash
claude plugin marketplace add Phenzic/shiplogue
claude plugin install shiplogue@shiplogue
```

Then run:

```text
/shiplogue:daily
```

This edition adds automatic Claude session/tool capture and MCP tools.

### Claude Code — directory-safe

Install **Shiplogue Lite** from the Claude Directory once approved, or install it
from the GitHub-hosted marketplace:

```bash
claude plugin marketplace add Phenzic/shiplogue
claude plugin install shiplogue-lite@shiplogue
```

Then run:

```text
/shiplogue-lite:daily
```

No hooks, no local MCP server, no extra model key. It uses the CLI through Bash.

### Cursor plugin (submission pending)

From the Cursor Marketplace once approved. To test locally:

```bash
mkdir -p ~/.cursor/plugins/local
cp -R plugins/shiplogue-cursor ~/.cursor/plugins/local/shiplogue
```

Then open the slash menu and run `/shiplogue-daily`. Use `/cloud-connect` to set the Cloud key and sync.

### Agent CLI (npm)

The local agent CLI powers the plugins and hooks:

```bash
npm install -g @phenzic/shiplogue-agent
shiplogue status
```

Package: [@phenzic/shiplogue-agent on npm](https://www.npmjs.com/package/@phenzic/shiplogue-agent) — see [agent/README.md](agent/README.md) for commands and MCP setup.

### VS Code / Cursor extension

Search **Shiplogue** in the VS Code Marketplace or Open VSX, or install from:

- [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=phenzic.shiplogue)
- [Open VSX](https://open-vsx.org/extension/phenzic/shiplogue)

Then open the Command Palette and run **Shiplogue: Generate Today's Update**.

> ⚡ Under 2 minutes to your first draft.

---

## Capture by surface

**Capture depends on how you install Shiplogue.** The VS Code/Cursor extension
captures **Cursor prompts only** today. Claude Code prompt/session capture
requires the **full Claude plugin hooks**. The lite plugin has no hooks.

| Surface | Captures | Does not capture |
|---|---|---|
| **VS Code / Cursor extension** | Git, file saves, GitHub activity, Cursor prompts | Claude Code/Codex sessions, Windsurf/Copilot prompts |
| **Full Claude plugin** | Git/files via MCP, Claude Code session/tool events | Cursor/Codex sessions unless their hooks are installed separately |
| **Claude lite plugin** | Git/files/GitHub/Cursor prompts via CLI | Any hook-based session capture |
| **Antigravity plugin** | Git/files via CLI/MCP | Hook-based session capture |

This is the main reason to choose the full plugin over the lite edition.

## What it captures

With the extension or the full Claude plugin installed:

- **Git commits** — message, files changed, diff summary
- **Uncommitted changes** — staged, unstaged, and untracked file paths after ignore and privacy filters. This snapshot excludes file contents.
- **File saves** — meaningful edits, not every keystroke
- **GitHub activity** — merged PRs you authored and closed issues assigned to you
- **AI-agent sessions** — Claude Code, Cursor Agent, and Codex via hooks (full plugin/agent); Antigravity via its plugin

When only file activity is available and Git has pending changes, the extension
builds a local draft without calling a model. It lists a selection of paths and
the total count. Changes may predate today or belong to another author. When
other activity is present, the configured model may receive pending paths as context.

Planned, not current: opened/reviewed PRs, broader issue activity, and
opened/closed PRs beyond the authored/assigned cases above.

Raw prompts, transcripts, file contents, and terminal output stay on your
machine. When Cloud is enabled, the **draft Markdown and activity metadata** sync
to your Shiplogue project. The agent cloud client excludes prompt and response
events; extension telemetry excludes stand-up text, prompts, file paths,
repository names, and error messages.

---

## What the draft looks like

```markdown
Hey team, here's what I worked on today:

**Done**
- Merged PR #42: add Linear webhook handler
- Closed issue #38: fix auth race condition

**Next**
- Refactor user session module (3 files, ~200 lines changed)
- Claude Code session: working through API rate-limit handling

**Blockers**
- Waiting on design review for onboarding flow
```

Path, PR, and issue references are checked against captured activity. Inferred
Next items are labelled `(inferred)`. Unsupported mentions are removed before you
see the draft.

---

## Review and post

1. **Review** — edit the draft, remove anything, add context
2. **Send** — post now, schedule it, or enable automatic delivery
3. **Multi-channel** — deliver to multiple Slack, Discord, or Teams channels at once

Nothing posts until you approve it, unless you explicitly enable automation.

---

## Integrations

### Editors and IDEs

These editors use Open VSX, where Shiplogue is published. Search **Shiplogue** in
the Extensions view.

| Editor | Notes |
|---|---|
| <img src="https://cdn.simpleicons.org/vscodium" width="16" height="16" alt=""> **VSCodium** | `codium --install-extension phenzic.shiplogue` |
| <img src="https://cdn.simpleicons.org/cursor" width="16" height="16" alt=""> **Cursor** | Extensions view |
| <img src="https://cdn.simpleicons.org/windsurf" width="16" height="16" alt=""> **Windsurf** | Extensions view |
| <img src="https://cdn.simpleicons.org/google" width="16" height="16" alt=""> **Google Antigravity** | Extensions view |
| **AWS Kiro** | Extensions view |
| **IBM Bob** | Extensions view |
| <img src="https://cdn.simpleicons.org/gitpod" width="16" height="16" alt=""> **Ona (formerly Gitpod)** | Extensions view |
| **Eclipse Theia** | Extensions view |
| <img src="https://cdn.simpleicons.org/eclipseche" width="16" height="16" alt=""> **Eclipse Che** | Extensions view |
| <img src="https://cdn.simpleicons.org/coder" width="16" height="16" alt=""> **code-server (Coder)** | `code-server --install-extension phenzic.shiplogue` |

Open VSX is used by these and other VS Code-compatible tools; the exact extension
surface can vary by fork. Icons are shown where a public brand icon exists.

### AI agents

| Agent | Status |
|---|---|
| Claude Code | ✅ Full plugin + directory-safe lite |
| Cursor Agent | ✅ Hook capture |
| Codex | ✅ Hook capture |
| Antigravity | ✅ Plugin/skill (no hook capture) |
| GitHub Copilot | 🔜 Planned |
| Windsurf | 🔜 Planned |
| DeepSeek Harness | 🔜 Planned |

### Delivery channels

| Channel | Status |
|---|---|
| Slack | ✅ Supported |
| Discord | ✅ Supported |
| Microsoft Teams | ✅ Supported |

### Project management

| Tool | Status |
|---|---|
| GitHub Issues / PRs | ✅ Merged PRs authored + closed issues assigned |
| Opened / reviewed / updated PRs and issues | 🔜 Planned |
| Linear | 🔜 Planned |

> Missing something? [Request an integration →](https://github.com/phenzic/shiplogue/issues/new?template=integration_request.md)

---

## Languages

Set the interface and report languages independently in VS Code settings. For example, use French controls and English reports with the following settings.

```json
{
  "shiplogue.interfaceLanguage": "fr-CA",
  "shiplogue.outputLanguage": "en"
}
```

The panel and notifications support English and French. The default `auto` follows the editor. Close and reopen an existing panel after changing its language. VS Code uses its own display language for command titles and setting descriptions.

Reports default to English. Supported languages include English (`en`), French (`fr`), Spanish (`es`), German (`de`), Portuguese (`pt`, `pt-BR`), Simplified Chinese (`zh-CN`) and Japanese (`ja`). Shiplogue tries the exact locale, then the base language, then English. For example, `fr-CA` uses French, while an unsupported language like `it` uses English.

For the CLI and MCP server, set the following environment variables in the process that launches the agent. Restart the server after changing them.

```sh
export SHIPLOGUE_INTERFACE_LANGUAGE=fr
export SHIPLOGUE_OUTPUT_LANGUAGE=ja
```

The agent defaults to English. Choose `auto` for the interface to read `LC_ALL`, `LC_MESSAGES` or `LANG`. Commands, tool names and JSON field names stay stable.

The selected model writes new prose in the requested language. Shiplogue supplies translated headings, greetings and reference labels locally. Custom workspace labels take precedence. Weekly recaps reuse the original daily text and localize the surrounding headings, dates and counts. Existing prose, pasted Markdown, technical tags and repository titles are preserved. Some technical diagnostics and editorial suggestions remain in English. Review the generated prose before posting, especially when using a small local model.

See [Contributing translations](CONTRIBUTING.md#contributing-translations) to add a language.

## Model options

Shiplogue generates drafts using:

- **Ollama** (default) — fully local, no API key needed
- **Bring your own key** — OpenAI, Anthropic, or any compatible provider
- **Shiplogue Cloud** (Pro) — hosted provider, no setup required

---

## Shiplogue Cloud (Pro)

The open-source core is free forever. [Shiplogue Cloud](https://shiplogue.dev) adds:

- Unlimited projects and delivery destinations
- Cloud history of reviewed stand-ups (with deletion)
- Automatic posting and scheduled delivery
- Weekly recap email
- 30 hosted summaries/month

**$9/month. No seat pricing. No token metering.**

[Start free →](https://shiplogue.dev)

---

## Privacy

- Raw activity — prompts, transcripts, file contents, terminal output — stays on
  your machine
- Only the draft and activity metadata sync to Shiplogue Cloud when you enable it
- The local capture and verification core is open source under MIT — read it,
  audit it, fork it
- Cloud history can be deleted at any time

---

## Who it's for

- Developers, technical writers, docs engineers, and indie hackers who write a
  daily update.
- VS Code, Cursor, Antigravity, or another Open VSX editor user who wants the
  draft to reflect real IDE activity.
- Privacy-conscious individuals and teams who want local inference by default.
- Teams that post a stand-up and want the draft written for them.

**Not yet for:** JetBrains, Zed, Neovim, or Sublime users; teams that want a
hosted multi-person dashboard; or anyone expecting automatic Claude Code prompt
capture from the extension alone.

## Roadmap

**Recently shipped:** extension 0.1.16, agent 0.3.3, lite plugin 0.3.3, Open VSX
0.1.16.

**Next:** Cloud connect, opened/reviewed/updated PR and issue capture, multiple
repositories per Cloud key, Windsurf/Copilot/DeepSeek Harness agents, and Linear.

- [ ] Read opened, reviewed, and updated PRs and issues
- [ ] Multiple repositories per Shiplogue Cloud project key
- [ ] Windsurf and GitHub Copilot agent plugins
- [ ] DeepSeek Harness support
- [ ] Linear integration
- [ ] Team view (outcome summaries across members, no raw feeds)

Follow progress in [Releases](https://github.com/phenzic/shiplogue/releases) or
watch this repo.

---

## Status

Shiplogue is in active development. See [STATUS.md](STATUS.md) for current
versions, test counts, and known limitations.

Shiplogue's source is indexed in the [XERJ Corpus Hub](https://hub.xerj.org/corpus/shiplogue)
for agents researching developer-productivity tooling.

---

## Contributing

Contributions are welcome — especially integration support for new agents and
editors.

- Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a PR
- See [CONTRIBUTORS.md](CONTRIBUTORS.md) for manual credit and attribution notes
- Good first issues are labelled [`good first issue`](https://github.com/phenzic/shiplogue/issues?q=label%3A%22good+first+issue%22)
- For new integrations, open an issue first to discuss the approach

---

## ⭐ Star this repo

If Shiplogue saves you time, a star helps others find it and keeps the project
going.

---

## License

MIT — see [LICENSE](LICENSE). The local capture and verification core will remain
open source.

---

Built by [@phenzic](https://github.com/phenzic) · [shiplogue.dev](https://shiplogue.dev) · [support@shiplogue.dev](mailto:support@shiplogue.dev)
