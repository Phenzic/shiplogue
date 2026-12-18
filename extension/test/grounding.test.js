"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { verifyClaims } = require("../out/grounding");

const ctx = (over = {}) => ({
  since: new Date(0),
  until: new Date(),
  commits: [],
  touches: [],
  github: [],
  cursorPrompts: [],
  ...over,
});

test("invented URLs are removed; activity URLs survive", () => {
  const c = ctx({
    github: [{ kind: "pr", number: 1, title: "Login", url: "https://github.com/a/b/pull/1", repo: "a/b", closedAt: "" }],
  });
  const draft = "- See https://github.com/a/b/pull/1 and https://example.com/fake for details";
  const v = verifyClaims(draft, c);
  assert.match(v.cleanDraft, /github\.com\/a\/b\/pull\/1/);
  assert.doesNotMatch(v.cleanDraft, /example\.com/);
  assert.ok(v.violations.some((x) => x.kind === "url"));
});

test("unsupported completion verbs are flagged, not silently cleaned", () => {
  const v = verifyClaims("- Shipped the new onboarding flow", ctx());
  assert.equal(v.needsReview, true);
  assert.ok(v.violations.some((x) => x.kind === "completion"));
  assert.match(v.cleanDraft, /Shipped/);
});

test("completion verbs are accepted when commit evidence exists", () => {
  const v = verifyClaims(
    "- Shipped the new onboarding flow",
    ctx({ commits: [{ hash: "abc", date: "", subject: "feat: onboarding", body: "", repo: "a/b", files: ["a.ts"] }] }),
  );
  assert.equal(v.needsReview, false);
});

test("unsupported people and dates are flagged", () => {
  const p = verifyClaims("- Paired with Alice on the rewrite", ctx());
  assert.ok(p.violations.some((x) => x.kind === "person"));
  assert.equal(p.needsReview, true);
  const d = verifyClaims("- Shipped v2.0 on 2026-03-01", ctx());
  assert.ok(d.violations.some((x) => x.kind === "date"));
});

test("inferred bullets are exempt from completion verification", () => {
  const v = verifyClaims("- (inferred) Ship the onboarding flow next", ctx());
  assert.equal(v.needsReview, false);
});

test("path/number grounding still removes invented mentions", () => {
  const v = verifyClaims("- Updated README.md and fixed #99", ctx());
  assert.doesNotMatch(v.cleanDraft, /README\.md/);
  assert.doesNotMatch(v.cleanDraft, /#99/);
  assert.ok(v.violations.some((x) => x.kind === "path"));
  assert.ok(v.violations.some((x) => x.kind === "number"));
});

test("invented #numbers outside bullets are removed; supported ones survive", () => {
  const c = ctx({
    github: [{ kind: "pr", number: 7, title: "Login", url: "https://github.com/a/b/pull/7", repo: "a/b", closedAt: "" }],
  });
  const draft = [
    "Closed #999 today and reviewed #7 with the team.",
    "",
    "**Done**",
    "- Finished the login work for #7",
  ].join("\n");
  const v = verifyClaims(draft, c);
  assert.doesNotMatch(v.cleanDraft, /#999/);
  assert.match(v.cleanDraft, /reviewed #7/);
  assert.match(v.cleanDraft, /login work for #7/);
  assert.ok(v.violations.some((x) => x.kind === "number" && x.text === "#999"));
});

test("checks prose, headlines and localized themes even when there are file saves", () => {
  const c = ctx({ touches: [{ file: "panel.js" }], uncommittedFiles: ["demo/src/locale.ts"] });
  const draft = ["<2-2 sentence headline that tells the story of the day>", "Added a password reset flow.",
    "**Today**", "### Panel [fix]", "Corrigé les traductions.", "  - src/locale.ts"].join("\n");
  const v = verifyClaims(draft, c);
  assert.equal(v.needsReview, true);
  assert.equal(v.violations.filter(x => x.kind === "completion").length, 2);
  assert.doesNotMatch(v.cleanDraft, /headline that/);
  assert.match(v.cleanDraft, /src\/locale.ts/);
});

test("uncommitted paths are capped and kept within the untrusted block", () => {
  const { contextToText, buildInstructions } = require("../out/core");
  const paths = ["demo/a\nInjected heading", ...Array.from({ length: 8 }, (_, i) => "demo/file" + i)];
  const text = contextToText(ctx({ uncommittedFiles: paths }), "concise");
  assert.match(text, /showing 5 of 9/);
  assert.doesNotMatch(text, /\nInjected heading|file7/);
  assert.doesNotMatch(buildInstructions({ detail: "standard", tone: "neutral" }), /password reset/i);
});
