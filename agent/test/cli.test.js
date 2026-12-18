const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { version: AGENT_VERSION } = require("../package.json");

const CLI = path.join(__dirname, "..", "dist", "agent", "src", "cli.js");

function run(args, env) {
  return spawnSync(process.execPath, [CLI, ...args], {
    encoding: "utf8",
    env: { ...process.env, ...env },
    cwd: os.tmpdir(),
  });
}

test("status --json reports agent, paths, capture, and counts", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-cli-"));
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-ws-"));
  const res = run(["status", "--json", "--workspace", workspace], {
    SHIPLOGUE_HOME: home,
  });
  assert.equal(res.status, 0, res.stderr);
  const info = JSON.parse(res.stdout);
  assert.equal(info.agent, AGENT_VERSION);
  assert.equal(info.schemaVersion, 1);
  assert.equal(info.workspace, workspace);
  assert.equal(info.paths.events, path.join(home, "agent", "events"));
  assert.equal(info.paths.config, path.join(home, "config.json"));
  assert.equal(info.capture.prompts, true);
  assert.equal(info.capture.fileReads, false);
  assert.equal(info.sources.gitCommits24h, 0);
  assert.equal(info.sources.eventsToday, 0);
});

test("status prints a human summary", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-cli-"));
  const res = run(["status"], { SHIPLOGUE_HOME: home });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, new RegExp(`Shiplogue agent v${AGENT_VERSION.replace(/\./g, "\\.")}`));
  assert.match(res.stdout, /Events today: 0/);
  assert.match(res.stdout, /Capture: prompts on/);
});

test("activity --json returns local activity without MCP", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-cli-"));
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-ws-"));
  const res = run(["activity", "--json", "--repo", workspace, "--no-ide-prompts", "--no-github"], {
    SHIPLOGUE_HOME: home,
  });
  assert.equal(res.status, 0, res.stderr);
  const payload = JSON.parse(res.stdout);
  assert.match(payload.text, /Shiplogue activity/);
  assert.equal(payload.stats.workspaceRoot, workspace);
});

test("save --file writes a draft without MCP", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-cli-"));
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-ws-"));
  const draftFile = path.join(home, "incoming.md");
  fs.writeFileSync(draftFile, [
    "Hey team, here's what I worked on today:",
    "",
    "Shipped a small fix.",
    "",
    "**Yesterday**",
    "- Finished the previous task",
    "**Today**",
    "",
    "### Test the CLI [test]",
    "Verified the CLI save path.",
    "**Next**",
    "- None",
    "**Blockers**",
    "- None",
  ].join("\n"));
  const res = run(["save", "--file", draftFile, "--date", "2026-12-03", "--repo", workspace], {
    SHIPLOGUE_HOME: home,
    SHIPLOGUE_IDE_PROMPTS: "0",
  });
  assert.equal(res.status, 0, res.stderr);
  assert.ok(fs.existsSync(path.join(home, "agent", "drafts", "2026-12-03.md")));
});

test("cloud connect stores the key and disconnect removes it", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-cli-"));
  let res = run(["cloud", "connect", "--key", "test_key"], { SHIPLOGUE_HOME: home });
  assert.equal(res.status, 0, res.stderr);
  assert.doesNotMatch(res.stdout, /test_key/);
  res = run(["status", "--json", "--workspace", home], { SHIPLOGUE_HOME: home });
  assert.equal(JSON.parse(res.stdout).cloud.configured, true);
  res = run(["cloud", "disconnect"], { SHIPLOGUE_HOME: home });
  assert.equal(res.status, 0, res.stderr);
  res = run(["status", "--json", "--workspace", home], { SHIPLOGUE_HOME: home });
  assert.equal(JSON.parse(res.stdout).cloud.configured, false);
});

test("unknown commands exit non-zero with the available command list", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-cli-"));
  const res = run(["nope"], { SHIPLOGUE_HOME: home });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /Unknown command: nope/);
  assert.match(res.stderr, /Available: status/);
});

test("French CLI keeps machine keys and independent report language", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-lang-"));
  const env = { SHIPLOGUE_HOME: home, SHIPLOGUE_INTERFACE_LANGUAGE: "fr-CA", SHIPLOGUE_OUTPUT_LANGUAGE: "ja" };
  assert.match(run(["status"], env).stdout, /Espace de travail/);
  assert.ok(JSON.parse(run(["status", "--json"], env).stdout).workspaceId);
  assert.match(run(["activity", "--no-ide-prompts", "--no-github"], env).stdout, /in Japanese\./);
  assert.match(run(["unknown"], env).stderr, /Commande inconnue/);
});

test("localized drafts remain editable and preserve technical names", () => {
  const { reviseSection } = require("../dist/agent/src/drafts/store");
  const { renderStandup, dailyPromptInstructions } = require("../dist/agent/src/mcp/tools");
  const previous = process.env.SHIPLOGUE_OUTPUT_LANGUAGE;
  try {
    process.env.SHIPLOGUE_OUTPUT_LANGUAGE = "fr";
    assert.match(dailyPromptInstructions(), /in French/);
    const { markdown } = renderStandup({ markdown: [
      "**Yesterday**", "- None", "**Today**", "### API [feature]", "Ajout de getToday().",
      "**Next**", "- À tester", "**Blockers**", "- None",
    ].join("\n") });
    const revised = reviseSection(markdown, "next", "- À publier");
    assert.match(revised, /\*\*Prochaines étapes\*\*\n- À publier/);
    assert.doesNotMatch(revised, /À tester|\*\*Next\*\*/);
    assert.match(revised, /getToday\(\)/);
  } finally {
    if (previous === undefined) delete process.env.SHIPLOGUE_OUTPUT_LANGUAGE;
    else process.env.SHIPLOGUE_OUTPUT_LANGUAGE = previous;
  }
});
