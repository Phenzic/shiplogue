# Release notes

Canonical release notes for every Shiplogue package.

| Pattern | Package | GitHub tag |
| --- | --- | --- |
| `RELEASE_NOTES_<version>.md` | VS Code/Cursor extension | `v<version>` |
| `AGENT_RELEASE_NOTES_<version>.md` | Shiplogue Agent/npm/plugins | `agent-v<version>` |

Both publish workflows read from this directory:

- `.github/workflows/publish.yml`
- `.github/workflows/publish-agent.yml`

Add new release notes here, not at the repository root.
