# Baton (Ized09/baton) — integration analysis

Status: research note, 2026-12-18. Not committed to a roadmap.

Repo: https://github.com/Ized09/baton — MIT license, Python, built as a scaffold
for the NVIDIA x Nebius Global AI Hackathon (Best Apps & Agents track).

## What Baton actually is

Baton answers one question about an interrupted agent job: **"did the agent
actually do it?"** It takes an **input bundle** — ordered events
(`agent_message`, `tool_call`, `tool_result`, `approval_request`,
`final_response`, `checkpoint`), artifacts with sha256 hashes, delivery
receipts, and approvals — then produces a **recovery record**:

- **Completed** — work with supporting evidence
- **Needs you** — decisions/approvals actually pending
- **Changed** — artifacts whose checksum no longer matches the recorded one
- **Next** — one bounded next step, with source evidence
- **Episode** — narrative framing ("Previously… / Plot twist / Where we pick up")
- **Replay** — said vs receipts vs changed, side by side

Things worth noting:

- **Deterministic checks run before any LLM**: timestamp ordering, reference
  resolution, artifacts present, checksum match, receipts/approvals linked. The
  README's rule: *"A model never certifies its own claim."*
- **Extraction** is pluggable: offline deterministic `StubExtractor` by default,
  or `NebiusExtractor` (Nemotron) behind `BATON_EXTRACTOR=nebius`.
- **Handoff** exports `handoff.json` / `handoff.md`; a static Replay UI renders
  it; `demo/resume.py` resumes exactly one bounded step and verifies it.
- **Skill on-ramp**: `SKILL.md` teaches an agent to keep a bundle-shaped log
  while it works, so future sessions are diagnosable. Converters for Claude
  Code, Codex, Copilot and Cursor are **planned** (each needs a sample log);
  Muse already emits bundles directly.
- **Cost guard**: per-call input limit, daily token cap, JSONL token log.

Reality check: this is an early hackathon scaffold. Core loop works on fixtures
plus one "real run" example; adapters are largely planned; UI is a static local
viewer; extraction defaults to a stub; persistence is SQLite, CLI is Python.

## What our AI plugins/agent already do

Shiplogue Agent (npm `@phenzic/shiplogue-agent`, repo `Phenzic/shiplogue`):

- Capture from Claude Code hooks, Cursor Agent, Codex hooks, editor extension,
  git and files.
- Normalize/redact events, turn them into a standup draft, verify claims
  deterministically against captured activity (paths, numbers, URLs, completion
  verbs → removed or flagged `needsReview`), store locally, sync to cloud, post
  to Slack/Teams/Discord.
- Interfaces: MCP tools (`get_activity`, `save_standup`, `render_standup`,
  `revise_standup`, `get_agent_status`), CLI, skills/slash commands, Claude
  plugin, directory-lite plugin (upload pending).
- The draft is a **summary for humans** (Done / Next / Blockers or Yesterday /
  Today / Blockers) over a **time window** (day/week), with the AI agent's own
  model writing it (Mode A); cloud AI is opt-in.

## Difference, side by side

| Dimension | Shiplogue plugins | Baton |
|---|---|---|
| Core question | "What did I/we do?" → a readable standup | "Did the agent actually do it?" → an evidence-backed recovery |
| Unit | Day / week, multiple sources | One interrupted agent job / episode |
| Input | Captured activity events, commits, prompts, sessions | Bundle: events + artifacts (sha256) + receipts + approvals |
| Verification | Grounding: claims must match captured text/numbers/URLs; unsupported claims removed or flagged | Deterministic integrity checks first: timestamps, references, checksums, receipts/approvals linked |
| Output | Standup draft (markdown/plain), sync, delivery | Recovery record + `handoff.json/.md`, replay UI, bounded resume |
| LLM role | Writes/organizes draft | Extracts from already-verified bundle; stub or Nemotron |
| State | Local JSONL store + cloud drafts/history | SQLite + exported handoff files |
| Distribution | VS Code/Open VSX extension, MCP, Claude plugin | Python CLI + skill + static web UI |
| Maturity | Shipped, used in production flows | Hackathon scaffold, planned adapters |

They are **complementary, not competitors**: Shiplogue owns capture, drafting,
sync and delivery; Baton adds receipt/artifact-level proof and a recovery
workflow for agent jobs.

## How Baton can make Shiplogue better

1. **Evidence-grade verification (the biggest win).** Our grounding checks are
   text-level: does the draft mention a path/number/URL that appears in
   captured activity? Baton's checks are artifact-level: is the artifact present,
   does its sha256 match, is there a delivery receipt, was an approval actually
   requested/granted. Adding receipts/approvals/artifact hashes to agent events
   would let Shiplogue mark a claim **"verified"** (receipt-backed) vs
   **"reported"** (only claimed) — exactly the trust story the product sells.
2. **"Changed" / drift detection.** Baton compares current artifacts to the
   recorded checksum. Shiplogue could warn: "agent said file X was updated, but
   it changed again afterwards" or "claimed deployed, no receipt". This is a new
   category beyond Done/Next/Blockers.
3. **"Needs you" → real Blockers.** Baton's pending approvals map directly to
   Shiplogue's Blockers section. Instead of the model spotting a blocker, the
   standup could say "1 approval pending (link)". Great for the accountability
   angle.
4. **"Next" with provenance.** Baton's one bounded next step + source evidence
   could enrich Shiplogue's Next section; the same record can drive an optional
   "resume this agent" action.
5. **AI-standup / accountability product line.** Baton's recovery record is
   almost exactly the "AI standups for AI" idea from
   `planning/ai-voice-standups.md`: an agent job's episode, what it claims,
   what receipts prove, what needs a human, what's next — optionally voiced with
   Caramel-2. Reuse Baton's record shape as the agent-accountability payload.
6. **Bundle as an optional input.** Add a converter from our `AgentEvent` JSONL
   to Baton's bundle (artifacts + sha256 + receipts + approvals) so a session
   can be handed to Baton locally, or port the deterministic checks into
   TypeScript and run them in the extension/cloud.

## Risks / caveats

- Early-stage: fixtures + one real run; Claude/Cursor/Copilot/Codex converters
  are planned, not shipped.
- Python/SQLite vs our TypeScript monorepo and Workers runtime — do not add a
  Python runtime to Cloud. Either copy the check semantics into TS or run Baton
  as a local CLI/desktop tool.
- Its extractor defaults to a stub and the live path uses Nebius/Nemotron, a
  provider we don't currently use in Shiplogue Cloud.
- Job-level model vs our day-level model: needs a mapping layer (episode →
  standup bullets).
- Receipts only exist where a provider gives us one (git push, PR, deploy,
  delivery); don't imply full coverage.
- Extra local artifacts (hashing file contents) must respect the "no code
  leaves the machine" rule: hash locally, send only paths/hashes/receipts.

## Suggested integration path

1. **Phase 1 (low risk, high value):** adopt the semantics, not the code — add
   artifact sha256, receipts, and approvals to our agent event schema; add
   `verified` vs `reported` claim states and a `changed` flag; surface "N
   approvals pending" in Blockers. Port Baton's deterministic checks to TS as a
   small module in the agent core.
2. **Phase 2 (prototype):** add a "Recovery / Handoff" view per agent episode in
   the dashboard: Completed / Needs you / Changed / Next with replay evidence.
   Feed the episode summary into the standup draft.
3. **Phase 3 (optional):** local converter to Baton's bundle format for users
   who want the full replay/resume flow; evaluate a Caramel-2 voice summary of
   the recovery record.

## Open questions

- Do we want a new "agent receipt" upload endpoint, or can receipts be derived
  from existing GitHub/Linear/connector events?
- Which events count as artifacts (files? PRs? deployments?) and how do we hash
  them without storing code?
- Is "Changed" shown in the standup draft, or only in the dashboard review?
- Does this stay local-first, or sync recovery records to Cloud for history?
- Licensing: MIT is fine, but credit the Baton project if we copy check logic.
