# Privacy

Shiplogue is **local-first**. Here is exactly what happens to your data.

## What is stored, and where

- **IDE activity** (which files you edit/save, with timestamps) is stored only
  on your machine, as one JSON file per day in the editor's global storage
  directory for this extension. Files older than `shiplogue.store.retentionDays`
  (default 14) are deleted on startup.
- **Settings and panel preferences** (detail level, tone, reminder time) live in
  the editor's own settings/global state.
- **Provider API keys** (if you use bring-your-own-key) are stored with VS Code
  SecretStorage, backed by your operating system's keychain. They never appear in
  `settings.json`, activity logs, output channels, or error messages. Use
  **Shiplogue: Clear API Key** to delete one; uninstalling the extension may leave
  the keychain entry behind.
- **The optional Shiplogue connector key** is stored with VS Code SecretStorage,
  never in `settings.json` or logs. **Shiplogue: Disconnect Cloud** deletes it.
  The key is only sent to the cloud origin configured in `shiplogue.cloud.url`
  (default `https://shiplogue.dev`) as an `Authorization` header.
- **An optional manual GitHub token** is stored only with VS Code SecretStorage,
  never in `settings.json`, activity logs, output channels, or error messages.
  **Shiplogue: Set GitHub Token** stores it and **Shiplogue: Clear GitHub Token**
  deletes it. Existing plaintext `shiplogue.github.token` values are migrated
  once on activation and removed from settings. Built-in GitHub sign-in remains
  the default and preferred path.

## What is never read

- **Project file contents.** Shiplogue records file paths and timestamps only.
- **Private paths.** `.env` (and `.env.*`), private keys/certificates, credential
  stores, `.ssh`/`.aws`/`.gnupg`/`.kube`/`.docker` directories, and any path
  matched by `.gitignore` or another `.*ignore` file in the workspace are filtered
  out before an event is stored. This is enforced in the tracker, the git
  collector and the activity store.

## What is read

- `git log` for your workspace repos (your own commits only).
- The GitHub search API (merged PRs you authored, closed issues assigned to
  you), authenticated with the editor's built-in GitHub sign-in or an optional
  PAT stored in the OS keychain.
- Local chat stores for **Cursor, VS Code Copilot and Antigravity**, **read-only**,
  to include the AI prompts you gave your assistant. Cursor uses `state.vscdb`
  (`sqlite3 -readonly`, immutable); VS Code-family hosts use their local
  `chatSessions` JSON/JSONL files. Nothing is written back. Disable with
  `shiplogue.cursor.enabled`.

## What leaves your machine

- Your gathered activity (commits, file names, GitHub items, AI prompts) is sent
  to the backend that writes your stand-up:
  - **Ollama** (default `http://localhost:11434`) — stays on your machine unless
    you point `shiplogue.ollama.url` at a remote host.
  - **A provider you configured** — with BYOK, the prompt containing that same
    activity is sent to Anthropic, OpenAI, Google, or your OpenAI-compatible
    endpoint. Their retention and training terms apply; Shiplogue does not control
    them. Choose Ollama if that is not acceptable.
- Model listing and **Shiplogue: Test Provider** also contact the configured
  provider; they send no activity, only the request needed to list models or ask
  for a one-word reply.
- **Optional cloud sync.** If you connect a connector key and leave
  `shiplogue.cloud.enabled` on, the finished stand-up draft (Markdown), its date,
  title, the model label, and the configured time-saved estimate are sent to the
  Shiplogue API at `shiplogue.cloud.url` (default `https://shiplogue.dev`) so it
  can appear on your private dashboard. When activity sync is enabled for the
  workspace, the extension also uploads normalized, redacted activity metadata:
  paths, event type, project, timestamp, and source. File contents, prompts,
  terminal output, and stand-up text are **not** uploaded by activity sync.
  Disconnect the connector or turn off `shiplogue.cloud.enabled` to keep drafts
  entirely local.
- This build does **not** post anywhere. The final draft leaves your machine only
  when you copy it yourself, or when optional cloud sync stores it as a draft on
  your dashboard.
- GitHub API calls go only to `api.github.com`, only when GitHub collection is
  possible (token present).

## Install presence

On activation, Shiplogue sends one anonymous presence request per extension
version: a random install ID stored in the editor's local state, the extension
version, and the operating system platform. It does not send an IP address,
account, workspace, project, prompt, file path, repository, or activity content.

The request respects the editor's telemetry setting and can be disabled with
`shiplogue.installTelemetry.enabled`. The cloud stores the unique install ID only
to count active installations; this is not a download counter.

## Anonymous usage counters

On by default, with an opt-out at `shiplogue.anonymousUsage.enabled`. When a
stand-up generation starts or finishes, Shiplogue sends:

- a random installation ID
- surface, extension version, and method (`local`, `byok`, `host`, or `unknown`)
- event (`standup.generated` / `standup.failed`) and a coarse failure category
- a one-time consent-change ping when you opt out or back in

No prompts, file paths, repository names, account data, activity content, or raw
error messages. Generation counters are separate from the optional product
telemetry below and do not require a Cloud connector.

## Product telemetry

Optional and **off by default**. Cloud-connected users can opt in with
`shiplogue.telemetry.enabled` or the connect prompt. When enabled, the extension
sends anonymous product events to the Shiplogue API at `shiplogue.cloud.url`:

- event name (for example `standup.generated`, `standup.copied`,
  `sync.succeeded`, `generation.failed`)
- a random installation ID stored locally
- extension version, editor name, and provider type
- coarse counts/durations such as commits, files, GitHub items, generation
  duration, and success/failure category

It never sends stand-up text, prompts, file paths, repository names, raw error
messages, or activity contents. Telemetry requires a connector key and stops when
cloud sync is disconnected. There is no crash reporting and no third-party
analytics service.
