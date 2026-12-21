# Shiplogue 0.1.17

**Anonymous usage counters, public stats, and provider endpoint hardening.**

## Added

- **Anonymous usage counters:** each successful or failed stand-up generation
  reports the method (`local` or `byok`), a coarse failure category, the
  extension version, and a random installation ID. On by default with an opt-out
  at `shiplogue.anonymousUsage.enabled`.
- One consent-change ping when the setting is turned off or back on.
- Public usage stats at [shiplogue.dev/stats](https://shiplogue.dev/stats).
- **Shiplogue: Set API Key** endpoint presets for OpenAI-compatible providers
  (OpenRouter, Groq, LM Studio, or a custom URL).

## Privacy

The counters never include prompts, stand-up text, file paths, repository names,
account data, provider keys, or raw error messages. They are separate from the
optional, connector-key product analytics.

## Fixed

- An OpenAI-compatible key is now bound to the endpoint it was entered for.
- Switching endpoints no longer keeps the previous base URL or an old model id.
- `shiplogue.provider.baseUrl` is machine-scoped so workspace settings cannot
  redirect provider requests or keys.

## Notes

- No data migration is required for the extension.
- Cloud deployments need migration `0027` before `/stats` is available.
- Existing drafts remain valid.

## Install

- **VS Code:** search for **Shiplogue**, or run
  `code --install-extension phenzic.shiplogue`.
- **Open VSX / Cursor / Antigravity / Devin:** search for **Shiplogue**, or
  install the VSIX from Open VSX / Marketplace.
- **Manual VSIX:** built by the publish workflow as `shiplogue.vsix`.
