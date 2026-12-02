# Shiplogue 0.1.16

**Markdown heading compatibility and shared prompt rules.**

## Fixed

- Stand-up preview and drafting now accept Markdown section headings such as
  `## Yesterday`, `## Today`, `## Next`, and `## Blockers`, normalizing them to
  the canonical `**bold**` format.
- Drafts generated with Markdown headings no longer lose Yesterday content or
  treat the whole draft as the headline.

## Changed

- Stand-up prompt rules/template now come from the shared core used by the
  extension and the Shiplogue Agent, so both stay in sync.

## Notes

- No model backends or settings changed.
- No data migration is required.
- Existing drafts remain valid; regenerate to pick up display fixes.

## Install

- **VS Code:** search for **Shiplogue**, or run
  `code --install-extension phenzic.shiplogue`.
- **Open VSX / Cursor / Antigravity / Devin:** search for **Shiplogue**, or
  install the VSIX from Open VSX / Marketplace.
- **Manual VSIX:** `extension/shiplogue-0.1.16.vsix`.
