# Shiplogue 0.1.18

**GitHub token hardening, Cloud sync defaults, and attribution telemetry.**

## Added

- Manual GitHub tokens now use VS Code SecretStorage instead of `settings.json`.
- **Shiplogue: Set GitHub Token** and **Shiplogue: Clear GitHub Token** commands.
- Anonymous usage events now include `channel: local` for the extension surface.

## Changed

- Cloud sync defaults to off until a project key is connected.
- Connecting Cloud enables sync; disconnecting leaves local generation unaffected.
- Existing plaintext `shiplogue.github.token` values are migrated to SecretStorage, removed from settings, and reported with a one-time notice.

## Privacy

- Manual GitHub tokens never appear in settings, logs, output channels, or error messages.
- Existing anonymous counters still exclude prompts, stand-up text, file paths, repository names, account data, and raw errors.

## Notes

- No data migration is required beyond the automatic GitHub-token migration.
- Existing drafts remain valid.
- VS Code Marketplace and Open VSX will both receive 0.1.18.
