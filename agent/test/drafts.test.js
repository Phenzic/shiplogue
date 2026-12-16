const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  finalizeDraft,
  saveDraft,
  loadDraft,
  listDrafts,
  reviseSection,
} = require("../dist/agent/src/drafts/store");

function withHome(fn) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-draft-"));
  const prev = process.env.SHIPLOGUE_HOME;
  process.env.SHIPLOGUE_HOME = home;
  try {
    return fn(home);
  } finally {
    if (prev === undefined) delete process.env.SHIPLOGUE_HOME;
    else process.env.SHIPLOGUE_HOME = prev;
  }
}

function ctx() {
  return {
    since: new Date("2026-11-07T00:00:00.000Z"),
    until: new Date("2026-11-07T23:59:59.000Z"),
    commits: [
      {
        hash: "abc12345",
        date: "2026-11-07T10:00:00.000Z",
        subject: "feat: add health endpoint",
        body: "",
        repo: "acme/demo",
        files: ["src/a.ts"],
      },
    ],
    touches: [],
    github: [],
    cursorPrompts: [],
  };
}

const MARKDOWN = [
  "Hey team, here's what I worked on today:",
  "",
  "Shipped a health endpoint and verified it.",
  "",
  "**Yesterday**",
  "- Wrapped up the auth flow",
  "**Today**",
  "",
  "### Health endpoint [feature]",
  "Added a health endpoint with coverage.",
  "  - src/a.ts",
  "**Next**",
  "- None",
  "**Blockers**",
  "- None",
].join("\n");

test("finalizeDraft grounds, renders and scores an agent-authored draft", () => {
  const result = finalizeDraft(MARKDOWN, ctx());
  assert.ok(result.markdown.includes("Health endpoint"));
  assert.ok(result.plainText.includes("Health endpoint"));
  assert.ok(result.document);
  assert.equal(typeof result.quality.score, "number");
  assert.deepEqual(result.verification.removed, []);
});

test("finalizeDraft normalizes ## section headings", () => {
  const atx = MARKDOWN.replace(/\*\*(Yesterday|Today|Next|Blockers)\*\*/g, "## $1");
  const result = finalizeDraft(atx, ctx());
  assert.match(result.markdown, /\*\*Yesterday\*\*/);
  assert.doesNotMatch(result.markdown, /^## Yesterday/m);
});

test("finalizeDraft removes an invented file path", () => {
  const result = finalizeDraft(
    MARKDOWN.replace("src/a.ts", "src/invented.ts"),
    ctx(),
  );
  assert.ok(!result.markdown.includes("src/invented.ts"));
  assert.ok(result.warnings.some((warning) => warning.includes("Removed")));
});

test("saveDraft persists the activity stats snapshot", () => {
  withHome(() => {
    const stats = {
      workspaceRoot: "/tmp/repo",
      since: "2026-11-07T00:00:00.000Z",
      until: "2026-11-07T23:59:59.000Z",
      events: 2, sessions: 1, prompts: 1, responses: 0,
      toolCalls: 0, shells: 0, fileEdits: 1, fileReads: 0,
      filesTouched: 1, commits: 1, commitFiles: 1, uncommittedFiles: 0,
      diff: { additions: 1, deletions: 0 },
      github: { prs: 0, issues: 0 },
      tokens: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0, total: 15, costUsd: 0.01 },
      bySource: { "claude-code": 2 },
      models: [{ model: "claude-sonnet", events: 2, sessions: 1, prompts: 1, input: 10, output: 5, cacheRead: 0, cacheWrite: 0, total: 15, costUsd: 0.01 }],
    };
    saveDraft(MARKDOWN, { date: "2026-11-07", source: "claude-code", stats });
    const loaded = loadDraft("2026-11-07");
    assert.equal(loaded.stats.tokens.total, 15);
    assert.equal(loaded.stats.models[0].model, "claude-sonnet");
  });
});

test("saveDraft increments revisions and loads the latest draft", () => {
  withHome(() => {
    const first = saveDraft(MARKDOWN, { date: "2026-11-07", source: "claude-code" });
    assert.equal(first.revision, 1);
    const second = saveDraft(`${MARKDOWN}\n\nUpdated.`, {
      date: "2026-11-07",
      source: "claude-code",
    });
    assert.equal(second.revision, 2);
    const loaded = loadDraft("2026-11-07");
    assert.equal(loaded.revision, 2);
    assert.ok(loaded.markdown.trimEnd().endsWith("Updated."));
    assert.equal(listDrafts()[0].date, "2026-11-07");
  });
});

test("reviseSection accepts ## section headings without losing content", () => {
  const atx = MARKDOWN.replace(/\*\*(Yesterday|Today|Next|Blockers)\*\*/g, "## $1");
  const revised = reviseSection(atx, "today", "### New theme [fix]\nFixed it.");
  assert.ok(revised.includes("**Yesterday**"));
  assert.ok(revised.includes("Wrapped up the auth flow"));
  assert.ok(revised.includes("New theme"));
  assert.ok(!revised.includes("Health endpoint"));
  assert.ok(revised.includes("**Blockers**"));
});

test("reviseSection replaces and appends blockers", () => {
  const replaced = reviseSection(MARKDOWN, "blockers", "- Waiting on review");
  assert.ok(replaced.includes("**Blockers**\n- Waiting on review"));
  const appended = reviseSection(MARKDOWN, "next", "- Add metrics", "append");
  assert.ok(appended.includes("- None"));
  assert.ok(appended.includes("- Add metrics"));
});
