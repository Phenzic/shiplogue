const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { Client, InMemoryTransport } = require("@modelcontextprotocol/client");
const { version: AGENT_VERSION } = require("../package.json");

const { createServer } = require("../dist/agent/src/mcp/server");
const { EventStore } = require("../dist/agent/src/events/store");
const { eventsDir } = require("../dist/agent/src/config");
const { latestDraftDate } = require("../dist/agent/src/drafts/store");

function tmpRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-mcp-"));
  const run = (args) =>
    execFileSync("git", args, {
      cwd: dir,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "Dev",
        GIT_AUTHOR_EMAIL: "dev@example.com",
        GIT_COMMITTER_NAME: "Dev",
        GIT_COMMITTER_EMAIL: "dev@example.com",
      },
    });
  run(["init", "-q"]);
  run(["config", "user.email", "dev@example.com"]);
  run(["config", "user.name", "Dev"]);
  fs.writeFileSync(path.join(dir, "a.ts"), "export const a = 1;\n");
  run(["add", "a.ts"]);
  run(["commit", "-q", "-m", "feat: add mcp coverage"]);
  return dir;
}

async function withHome(fn) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-mcp-home-"));
  const prev = process.env.SHIPLOGUE_HOME;
  const prevIde = process.env.SHIPLOGUE_IDE_PROMPTS;
  const prevKey = process.env.SHIPLOGUE_PROJECT_KEY;
  const prevAuto = process.env.SHIPLOGUE_AUTO_SYNC;
  process.env.SHIPLOGUE_HOME = home;
  process.env.SHIPLOGUE_IDE_PROMPTS = "0";
  delete process.env.SHIPLOGUE_PROJECT_KEY;
  delete process.env.SHIPLOGUE_AUTO_SYNC;
  try {
    return await fn(home);
  } finally {
    if (prev === undefined) delete process.env.SHIPLOGUE_HOME;
    else process.env.SHIPLOGUE_HOME = prev;
    if (prevIde === undefined) delete process.env.SHIPLOGUE_IDE_PROMPTS;
    else process.env.SHIPLOGUE_IDE_PROMPTS = prevIde;
    if (prevKey === undefined) delete process.env.SHIPLOGUE_PROJECT_KEY;
    else process.env.SHIPLOGUE_PROJECT_KEY = prevKey;
    if (prevAuto === undefined) delete process.env.SHIPLOGUE_AUTO_SYNC;
    else process.env.SHIPLOGUE_AUTO_SYNC = prevAuto;
  }
}

async function connect() {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "shiplogue-test", version: "1.0.0" });
  const server = createServer();
  await Promise.all([
    client.connect(clientTransport),
    server.connect(serverTransport),
  ]);
  return { client, server };
}

const MARKDOWN = [
  "Hey team, here's what I worked on today:",
  "",
  "Added the MCP coverage path.",
  "",
  "**Yesterday**",
  "- Finished the previous task",
  "**Today**",
  "",
  "### MCP coverage [feature]",
  "Added a tested MCP path.",
  "  - a.ts",
  "**Next**",
  "- None",
  "**Blockers**",
  "- None",
].join("\n");

test("MCP server lists the agent-native tool set and saves a draft", async () => {
  const repo = tmpRepo();
  await withHome(async () => {
    const store = new EventStore(eventsDir());
    store.append({
      ts: new Date().toISOString(),
      source: "claude-code",
      sessionId: "s1",
      workspaceRoot: repo,
      kind: "prompt",
      actor: "user",
      text: "Add MCP coverage",
    });
    store.append({
      ts: new Date().toISOString(),
      source: "claude-code",
      sessionId: "s1",
      workspaceRoot: repo,
      kind: "file_edit",
      actor: "agent",
      file: "a.ts",
    });

    const { client } = await connect();
    const tools = await client.listTools();
    assert.deepEqual(
      tools.tools.map((tool) => tool.name).sort(),
      [
        "get_activity",
        "get_agent_status",
        "get_cloud_status",
        "get_draft",
        "list_drafts",
        "open_shiplogue_panel",
        "render_standup",
        "revise_standup",
        "save_standup",
        "set_auto_sync",
        "set_cloud_key",
        "sync_standup",
      ],
    );

    const activity = await client.callTool({
      name: "get_activity",
      arguments: { repoPath: repo, includeIdePrompts: false, includeGitHub: false },
    });
    assert.match(activity.content[0].text, /Shiplogue activity/);
    assert.match(activity.content[0].text, /Add MCP coverage/);

    const saved = await client.callTool({
      name: "save_standup",
      arguments: { markdown: MARKDOWN, repoPath: repo, source: "claude-code" },
    });
    assert.match(saved.content[0].text, /Saved Shiplogue draft/);
    assert.ok(latestDraftDate());

    const rendered = await client.callTool({
      name: "render_standup",
      arguments: {},
    });
    assert.match(rendered.content[0].text, /MCP coverage/);

    const history = JSON.parse((await client.callTool({ name: "list_drafts", arguments: {} })).content[0].text);
    assert.equal(history.length, 1);
    assert.equal(history[0].revision, 1);
    assert.ok(history[0].stats);

    const detail = JSON.parse((await client.callTool({ name: "get_draft", arguments: {} })).content[0].text);
    assert.match(detail.markdown, /MCP coverage/);
    assert.ok(detail.stats);
    assert.equal(detail.cloud.configured, false);

    const cloud = JSON.parse((await client.callTool({ name: "get_cloud_status", arguments: {} })).content[0].text);
    assert.equal(cloud.configured, false);
    assert.equal(cloud.autoSync, false);

    const toggled = JSON.parse((await client.callTool({ name: "set_auto_sync", arguments: { enabled: true } })).content[0].text);
    assert.equal(toggled.autoSync, true);

    const resources = await client.listResources();
    assert.ok(resources.resources.some((resource) => resource.uri === "ui://shiplogue/panel.html"));
    const panel = await client.readResource({ uri: "ui://shiplogue/panel.html" });
    assert.match(panel.contents[0].text, /Daily stand-up/);
    assert.match(panel.contents[0].text, /set_cloud_key/);
    assert.equal((panel.contents[0].text.match(/<html lang="en">/g) || []).length, 1);

    const status = await client.callTool({
      name: "get_agent_status",
      arguments: {},
    });
    const parsed = JSON.parse(status.content[0].text);
    assert.equal(parsed.agent, AGENT_VERSION);
    assert.ok(parsed.paths.events);

    await client.close();
  });
});

test("revise_standup grounds against the draft's workspace from another cwd", async () => {
  const repo = tmpRepo();
  const elsewhere = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-elsewhere-"));
  const prevCwd = process.cwd();
  await withHome(async () => {
    const { saveStandup, reviseStandup } = require("../dist/agent/src/mcp/tools");
    const saved = await saveStandup({ markdown: MARKDOWN, repoPath: repo, source: "test" });
    assert.equal(saved.stats.workspaceRoot, path.resolve(repo));
    assert.equal(saved.stats.commits, 1);

    process.chdir(elsewhere);
    try {
      const revised = await reviseStandup({
        section: "blockers",
        text: "- Waiting on review",
        date: saved.draft.date,
      });
      assert.equal(revised.stats.workspaceRoot, path.resolve(repo));
      assert.equal(revised.stats.commits, saved.stats.commits);
      assert.equal(revised.draft.stats.workspaceRoot, path.resolve(repo));
      assert.match(revised.draft.markdown, /Waiting on review/);
      assert.match(revised.draft.markdown, /MCP coverage/);
    } finally {
      process.chdir(prevCwd);
    }
  });
});

test("revise_standup handles stats-less and legacy drafts explicitly", async () => {
  const repo = tmpRepo();
  const elsewhere = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-elsewhere-"));
  const prevCwd = process.cwd();
  await withHome(async () => {
    const { saveStandup, reviseStandup } = require("../dist/agent/src/mcp/tools");
    const { draftsDir } = require("../dist/agent/src/config");
    const saved = await saveStandup({ markdown: MARKDOWN, repoPath: repo, source: "test" });
    const metaPath = path.join(draftsDir(), `${saved.draft.date}.json`);

    // Stats stripped, workspace root persisted separately: revision from
    // another cwd still grounds against the draft's workspace.
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    assert.equal(meta.workspaceRoot, path.resolve(repo));
    delete meta.stats;
    fs.writeFileSync(metaPath, JSON.stringify(meta));
    process.chdir(elsewhere);
    try {
      const revised = await reviseStandup({
        section: "blockers",
        text: "- Waiting on review",
        date: saved.draft.date,
      });
      assert.equal(revised.stats.workspaceRoot, path.resolve(repo));

      // Legacy draft with neither stats nor a recorded workspace: refuse
      // instead of silently grounding against the caller's cwd.
      const legacy = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      delete legacy.stats;
      delete legacy.workspaceRoot;
      fs.writeFileSync(metaPath, JSON.stringify(legacy));
      await assert.rejects(
        reviseStandup({
          section: "blockers",
          text: "- Still waiting",
          date: saved.draft.date,
        }),
        /no recorded workspace/,
      );

      // Passing the original workspace explicitly unblocks the revision.
      const rescued = await reviseStandup({
        section: "blockers",
        text: "- Still waiting",
        date: saved.draft.date,
        repoPath: repo,
      });
      assert.equal(rescued.stats.workspaceRoot, path.resolve(repo));
    } finally {
      process.chdir(prevCwd);
    }
  });
});

test("revise_standup with explicit markdown does not reuse the draft's workspace or stats", async () => {
  const repo = tmpRepo();
  const other = tmpRepo();
  const prevCwd = process.cwd();
  await withHome(async () => {
    const { saveStandup, reviseStandup } = require("../dist/agent/src/mcp/tools");
    const saved = await saveStandup({ markdown: MARKDOWN, repoPath: repo, source: "test" });
    assert.equal(saved.stats.workspaceRoot, path.resolve(repo));

    process.chdir(other);
    try {
      const revised = await reviseStandup({
        markdown: MARKDOWN,
        section: "blockers",
        text: "- Waiting on review",
        date: saved.draft.date,
      });
      // Explicit text grounds in the caller's workspace, not the old draft's.
      assert.equal(revised.stats.workspaceRoot, fs.realpathSync(other));
      assert.equal(revised.draft.stats.workspaceRoot, fs.realpathSync(other));
    } finally {
      process.chdir(prevCwd);
    }
  });
});
