const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { EventStore } = require("../dist/agent/src/events/store");
const { eventsDir } = require("../dist/agent/src/config");
const { syncAgentActivity } = require("../dist/agent/src/cloud");

test("syncAgentActivity batches at the Cloud limit of 100 events", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "shiplogue-cloud-test-"));
  const prevHome = process.env.SHIPLOGUE_HOME;
  const prevKey = process.env.SHIPLOGUE_PROJECT_KEY;
  const prevUrl = process.env.SHIPLOGUE_CLOUD_URL;
  const prevFetch = global.fetch;
  const requests = [];
  process.env.SHIPLOGUE_HOME = home;
  process.env.SHIPLOGUE_PROJECT_KEY = "test_key";
  process.env.SHIPLOGUE_CLOUD_URL = "https://cloud.test";
  global.fetch = async (_url, init) => {
    const body = JSON.parse(String(init.body));
    requests.push(body.events.length);
    return new Response(JSON.stringify({ accepted: body.events.length, duplicates: 0 }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    const store = new EventStore(eventsDir());
    for (let i = 0; i < 205; i++) {
      store.append({
        ts: "2026-12-20T12:00:00.000Z",
        source: "cursor",
        sessionId: "s1",
        workspaceRoot: home,
        kind: "file_edit",
        actor: "agent",
        file: `file-${i}.ts`,
      });
    }
    const result = await syncAgentActivity("2026-12-20");
    assert.deepEqual(requests, [100, 100, 5]);
    assert.equal(result.accepted, 205);
  } finally {
    global.fetch = prevFetch;
    if (prevHome === undefined) delete process.env.SHIPLOGUE_HOME; else process.env.SHIPLOGUE_HOME = prevHome;
    if (prevKey === undefined) delete process.env.SHIPLOGUE_PROJECT_KEY; else process.env.SHIPLOGUE_PROJECT_KEY = prevKey;
    if (prevUrl === undefined) delete process.env.SHIPLOGUE_CLOUD_URL; else process.env.SHIPLOGUE_CLOUD_URL = prevUrl;
  }
});
