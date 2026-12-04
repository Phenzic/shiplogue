const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const LITE = path.join(__dirname, "..", "..", "plugins", "shiplogue-lite");

test("the directory-safe plugin has no hooks, no local MCP, and an icon", () => {
  assert.equal(fs.existsSync(path.join(LITE, "hooks")), false);
  assert.equal(fs.existsSync(path.join(LITE, ".mcp.json")), false);
  assert.equal(fs.existsSync(path.join(LITE, ".mcp")), false);
  assert.equal(fs.existsSync(path.join(LITE, ".claude-plugin", "icon.png")), true);
});

test("the lite skill uses the CLI for activity/save/sync", () => {
  const skill = fs.readFileSync(
    path.join(LITE, "skills", "shiplogue-daily", "SKILL.md"),
    "utf8",
  );
  assert.match(skill, /activity --json/);
  assert.match(skill, /save --file/);
  assert.match(skill, /cloud sync/);
  assert.doesNotMatch(skill, /get_activity/);
  assert.doesNotMatch(skill, /save_standup/);
});
