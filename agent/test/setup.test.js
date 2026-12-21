const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { setupClaudeDesktop, defaultDesktopConfigPath } = require("../dist/agent/src/setup");

function tmpFile(config) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-shiplogue-setup-"));
  const file = path.join(dir, "claude_desktop_config.json");
  if (config !== undefined) fs.writeFileSync(file, JSON.stringify(config, null, 2));
  return file;
}

test("default Desktop config paths are platform-specific", () => {
  assert.equal(defaultDesktopConfigPath("darwin", "/Users/x"), "/Users/x/Library/Application Support/Claude/claude_desktop_config.json");
  assert.equal(defaultDesktopConfigPath("win32", "C:/Users/x", { APPDATA: "C:/Users/x/AppData/Roaming" }), "C:/Users/x/AppData/Roaming/Claude/claude_desktop_config.json");
  assert.equal(defaultDesktopConfigPath("linux", "/home/x", { XDG_CONFIG_HOME: "/home/x/.config" }), "/home/x/.config/Claude/claude_desktop_config.json");
});

test("setup preserves other servers and uses shiplogue-local", () => {
  const file = tmpFile({ mcpServers: { pencil: { command: "pencil" } }, other: true });
  const result = setupClaudeDesktop({ configPath: file });
  assert.equal(result.serverName, "shiplogue-local");
  assert.equal(result.changed, true);
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.ok(config.mcpServers.pencil);
  assert.ok(config.mcpServers["shiplogue-local"]);
  assert.equal(config.other, true);
  assert.ok(result.backup);
});

test("setup migrates an old local shiplogue entry and is idempotent", () => {
  const file = tmpFile({ mcpServers: { shiplogue: { command: "npx", args: ["-y", "@phenzic/shiplogue-agent@0.3.5", "mcp"] } } });
  const first = setupClaudeDesktop({ configPath: file });
  assert.equal(first.changed, true);
  let config = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(config.mcpServers.shiplogue, undefined);
  assert.ok(config.mcpServers["shiplogue-local"]);
  const second = setupClaudeDesktop({ configPath: file });
  assert.equal(second.changed, false);
});

test("dry-run does not write and remove removes only Shiplogue", () => {
  const file = tmpFile({ mcpServers: { pencil: { command: "pencil" } } });
  const before = fs.readFileSync(file, "utf8");
  setupClaudeDesktop({ configPath: file, dryRun: true });
  assert.equal(fs.readFileSync(file, "utf8"), before);
  setupClaudeDesktop({ configPath: file });
  setupClaudeDesktop({ configPath: file, remove: true });
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.ok(config.mcpServers.pencil);
  assert.equal(config.mcpServers["shiplogue-local"], undefined);
});

test("malformed JSON is rejected without overwriting", () => {
  const file = tmpFile();
  fs.writeFileSync(file, "{ bad json");
  assert.throws(() => setupClaudeDesktop({ configPath: file }));
  assert.equal(fs.readFileSync(file, "utf8"), "{ bad json");
});
