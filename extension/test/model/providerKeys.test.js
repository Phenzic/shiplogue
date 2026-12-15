"use strict";
// Command-level tests for the BYOK setup flow: prompts → SecretStorage →
// settings, with no key ever written to configuration or messages.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { installVscodeStub } = require("../helpers");
const { startServer } = require("../helpers");

const { stub } = installVscodeStub();
const {
  setProviderKey,
  clearProviderKey,
  testProvider,
} = require("../../out/commands/providerKeys");
const { setSecretStorage } = require("../../out/model/secrets");

const KEY_NAME = "shiplogue.provider.openai.apiKey";

beforeEach(() => {
  stub.reset();
});

function memorySecrets() {
  const values = new Map();
  const storage = {
    values,
    get: (k) => Promise.resolve(values.get(k)),
    store: (k, v) => {
      values.set(k, v);
      return Promise.resolve();
    },
    delete: (k) => {
      values.delete(k);
      return Promise.resolve();
    },
  };
  setSecretStorage(storage);
  return storage;
}

function providerItem(type, label) {
  return { label, type };
}

const { COMPATIBLE_PRESETS } = require("../../out/commands/providerKeys");

function presetItem(label) {
  const preset = COMPATIBLE_PRESETS.find((p) => p.label === label);
  return { label, preset };
}

const COMPAT_KEY = "shiplogue.provider.openai-compatible.apiKey";

test("Set API Key stores the key, discovers models and switches the backend", async () => {
  const secrets = memorySecrets();
  const server = await startServer(() => ({
    body: { data: [{ id: "gpt-b" }, { id: "gpt-a" }, { id: "text-embedding-3-small" }] },
  }));
  try {
    stub.setConfig({ "shiplogue.provider.baseUrl": server.url });
    stub.quickPickAnswers.push(providerItem("openai", "OpenAI"), "gpt-a");
    stub.inputAnswers.push("sk-live-key");

    await setProviderKey();

    assert.equal(secrets.values.get(KEY_NAME), "sk-live-key");
    assert.equal(stub.config["shiplogue.provider.type"], "openai");
    assert.equal(stub.config["shiplogue.provider.model"], "gpt-a");
    assert.equal(stub.config["shiplogue.model.backend"], "provider");

    // The key is never mirrored into settings (which sync to other machines).
    assert.ok(!Object.values(stub.config).includes("sk-live-key"));

    // Non-chat OpenAI models are filtered out of the picker.
    const modelItems = stub.quickPicks.at(-1).items;
    assert.deepEqual(modelItems, ["gpt-a", "gpt-b"]);

    const messages = stub.notifications.map((n) => n.message).join("\n");
    assert.match(messages, /OpenAI/);
    assert.ok(!messages.includes("sk-live-key"));
  } finally {
    await server.close();
  }
});

test("a blank key keeps an existing one so only the model can change", async () => {
  const secrets = memorySecrets();
  await secrets.store(KEY_NAME, "sk-old");
  const server = await startServer(() => ({ body: { data: [{ id: "gpt-new" }] } }));
  try {
    stub.setConfig({ "shiplogue.provider.baseUrl": server.url });
    stub.quickPickAnswers.push(providerItem("openai", "OpenAI"), "gpt-new");
    stub.inputAnswers.push("");

    await setProviderKey();

    assert.equal(secrets.values.get(KEY_NAME), "sk-old");
    assert.equal(stub.config["shiplogue.provider.model"], "gpt-new");
    assert.equal(server.requests[0].headers.authorization, "Bearer sk-old");
  } finally {
    await server.close();
  }
});

test("Set API Key stops when no provider is chosen", async () => {
  const secrets = memorySecrets();
  stub.quickPickAnswers.push(undefined);
  await setProviderKey();
  assert.equal(secrets.values.size, 0);
  assert.equal(stub.config["shiplogue.model.backend"], undefined);
});

test("Set API Key refuses an empty key for a hosted provider", async () => {
  const secrets = memorySecrets();
  stub.quickPickAnswers.push(providerItem("anthropic", "Anthropic"));
  stub.inputAnswers.push(undefined); // user pressed Escape
  await setProviderKey();
  assert.equal(secrets.values.size, 0);
});

test("when model discovery fails the user can type a model id", async () => {
  const secrets = memorySecrets();
  const server = await startServer(() => ({ status: 401, body: { error: { message: "bad" } } }));
  try {
    stub.setConfig({ "shiplogue.provider.baseUrl": server.url });
    stub.quickPickAnswers.push(providerItem("openai", "OpenAI"));
    stub.inputAnswers.push("sk-key", "gpt-manual");

    await setProviderKey();

    assert.equal(secrets.values.get(KEY_NAME), "sk-key");
    assert.equal(stub.config["shiplogue.provider.model"], "gpt-manual");
    assert.ok(stub.notifications.some((n) => n.warning && /Could not list models|rejected/.test(n.message)));
  } finally {
    await server.close();
  }
});

test("an OpenAI-compatible endpoint asks for a URL and allows an empty key", async () => {
  const secrets = memorySecrets();
  const server = await startServer(() => ({ body: { data: [{ id: "local-model" }] } }));
  try {
    stub.quickPickAnswers.push(
      providerItem("openai-compatible", "OpenAI-compatible"),
      presetItem("Custom URL"),
      "local-model",
    );
    stub.inputAnswers.push(`${server.url}/`, "");

    await setProviderKey();

    assert.equal(stub.config["shiplogue.provider.type"], "openai-compatible");
    assert.equal(stub.config["shiplogue.provider.baseUrl"], server.url);
    assert.equal(stub.config["shiplogue.provider.model"], "local-model");
    assert.equal(stub.config["shiplogue.model.backend"], "provider");
    assert.equal(secrets.values.has("shiplogue.provider.openai-compatible.apiKey"), false);
    assert.equal(server.requests[0].url, "/models");
  } finally {
    await server.close();
  }
});

test("the OpenRouter preset pre-fills its URL and requires a key", async () => {
  memorySecrets();
  stub.quickPickAnswers.push(
    providerItem("openai-compatible", "OpenAI-compatible"),
    presetItem("OpenRouter"),
  );
  stub.inputAnswers.push("https://openrouter.ai/api/v1", undefined);

  await setProviderKey();

  const [urlBox, keyBox] = stub.inputBoxes;
  assert.equal(urlBox.value, "https://openrouter.ai/api/v1");
  assert.equal(typeof keyBox.validateInput(""), "string");
  assert.equal(keyBox.validateInput("sk-or-v1-abc"), undefined);
});

test("presets are offered in order and the configured one is marked", async () => {
  memorySecrets();
  stub.setConfig({ "shiplogue.provider.baseUrl": "https://openrouter.ai/api/v1/" });
  stub.quickPickAnswers.push(providerItem("openai-compatible", "OpenAI-compatible"), undefined);

  await setProviderKey();

  const items = stub.quickPicks.at(-1).items;
  assert.deepEqual(
    items.map((i) => i.label),
    ["OpenRouter", "Groq", "LM Studio (local)", "Custom URL"],
  );
  assert.match(items[0].description, /currently configured/);
  assert.equal(stub.inputBoxes.length, 0);
});

test("a key saved for one endpoint is not reused for a different host", async () => {
  const secrets = memorySecrets();
  await secrets.store(COMPAT_KEY, "sk-or-old");
  const server = await startServer(() => ({ body: { data: [{ id: "local-model" }] } }));
  try {
    stub.setConfig({ "shiplogue.provider.baseUrl": "https://openrouter.ai/api/v1" });
    stub.quickPickAnswers.push(
      providerItem("openai-compatible", "OpenAI-compatible"),
      presetItem("Custom URL"),
      "local-model",
    );
    stub.inputAnswers.push(server.url, "");

    await setProviderKey();

    assert.equal(secrets.values.has(COMPAT_KEY), false);
    assert.equal(server.requests[0].headers.authorization, undefined);
    assert.equal(stub.config["shiplogue.provider.baseUrl"], server.url);
  } finally {
    await server.close();
  }
});

const { loadProviderConfig } = require("../../out/model/registry");
const COMPAT_ENDPOINT = "shiplogue.provider.openai-compatible.endpoint";

test("a new key is bound to the endpoint it was entered for", async () => {
  const secrets = memorySecrets();
  const server = await startServer(() => ({ body: { data: [{ id: "m" }] } }));
  try {
    stub.quickPickAnswers.push(
      providerItem("openai-compatible", "OpenAI-compatible"),
      presetItem("Custom URL"),
      "m",
    );
    stub.inputAnswers.push(`${server.url}/`, "sk-new");

    await setProviderKey();

    assert.equal(secrets.values.get(COMPAT_KEY), "sk-new");
    assert.equal(secrets.values.get(COMPAT_ENDPOINT), server.url);
    assert.equal(server.requests[0].headers.authorization, "Bearer sk-new");
  } finally {
    await server.close();
  }
});

test("at runtime a compatible key is withheld from an endpoint it isn't bound to", async () => {
  const secrets = memorySecrets();
  await secrets.store(COMPAT_KEY, "sk-or-key");
  await secrets.store(COMPAT_ENDPOINT, "https://openrouter.ai/api/v1");
  stub.setConfig({
    "shiplogue.provider.type": "openai-compatible",
    "shiplogue.provider.model": "m",
    "shiplogue.provider.baseUrl": "http://localhost:1234/v1",
  });
  assert.equal((await loadProviderConfig()).apiKey, undefined);

  // Equivalent spellings of the bound URL still get the key.
  stub.setConfig({
    "shiplogue.provider.type": "openai-compatible",
    "shiplogue.provider.model": "m",
    "shiplogue.provider.baseUrl": "https://openrouter.ai/api/v1/chat/completions",
  });
  assert.equal((await loadProviderConfig()).apiKey, "sk-or-key");
});

test("an unbound key with no configured URL is not reused for a new endpoint", async () => {
  const secrets = memorySecrets();
  await secrets.store(COMPAT_KEY, "sk-orphan");
  const server = await startServer(() => ({ body: { data: [{ id: "m" }] } }));
  try {
    stub.setConfig({ "shiplogue.provider.type": "openai-compatible" });
    stub.quickPickAnswers.push(
      providerItem("openai-compatible", "OpenAI-compatible"),
      presetItem("Custom URL"),
      "m",
    );
    stub.inputAnswers.push(server.url, "");

    await setProviderKey();

    assert.equal(server.requests[0].headers.authorization, undefined);
    assert.equal(secrets.values.has(COMPAT_KEY), false);
  } finally {
    await server.close();
  }
});

test("re-running with an equivalent URL keeps the key and changes only the model", async () => {
  const secrets = memorySecrets();
  const server = await startServer(() => ({ body: { data: [{ id: "m2" }] } }));
  try {
    await secrets.store(COMPAT_KEY, "sk-kept");
    await secrets.store(COMPAT_ENDPOINT, server.url);
    stub.setConfig({
      "shiplogue.provider.type": "openai-compatible",
      "shiplogue.provider.model": "m1",
      "shiplogue.provider.baseUrl": `${server.url}/`,
    });
    stub.quickPickAnswers.push(
      providerItem("openai-compatible", "OpenAI-compatible"),
      presetItem("Custom URL"),
      "m2",
    );
    stub.inputAnswers.push(`${server.url}/chat/completions`, "");

    await setProviderKey();

    assert.equal(server.requests[0].headers.authorization, "Bearer sk-kept");
    assert.equal(secrets.values.get(COMPAT_KEY), "sk-kept");
    assert.equal(stub.config["shiplogue.provider.model"], "m2");
    assert.equal(stub.config["shiplogue.provider.baseUrl"], server.url);
  } finally {
    await server.close();
  }
});

test("cancelling the model pick after an endpoint change clears the old model", async () => {
  const secrets = memorySecrets();
  const server = await startServer(() => ({ body: { data: [{ id: "m" }] } }));
  try {
    stub.setConfig({
      "shiplogue.provider.type": "openai-compatible",
      "shiplogue.provider.model": "old-model",
      "shiplogue.provider.baseUrl": "https://openrouter.ai/api/v1",
    });
    stub.quickPickAnswers.push(
      providerItem("openai-compatible", "OpenAI-compatible"),
      presetItem("Custom URL"),
      undefined,
    );
    stub.inputAnswers.push(server.url, "sk-new");

    await setProviderKey();

    assert.equal(stub.config["shiplogue.provider.model"], "");
    assert.equal(stub.config["shiplogue.provider.baseUrl"], server.url);
    assert.equal(secrets.values.get(COMPAT_ENDPOINT), server.url);
    assert.equal(await loadProviderConfig(), undefined);
  } finally {
    await server.close();
  }
});

test("cancelling at the URL or key step leaves the existing setup untouched", async () => {
  const secrets = memorySecrets();
  await secrets.store(COMPAT_KEY, "sk-or");
  await secrets.store(COMPAT_ENDPOINT, "https://openrouter.ai/api/v1");
  const before = {
    "shiplogue.provider.type": "openai-compatible",
    "shiplogue.provider.model": "m",
    "shiplogue.provider.baseUrl": "https://openrouter.ai/api/v1",
  };
  for (const inputs of [[undefined], ["http://localhost:9/v1", undefined]]) {
    stub.reset();
    stub.setConfig({ ...before });
    stub.quickPickAnswers.push(
      providerItem("openai-compatible", "OpenAI-compatible"),
      presetItem("Custom URL"),
    );
    stub.inputAnswers.push(...inputs);

    await setProviderKey();

    assert.deepEqual(stub.config, before);
    assert.equal(secrets.values.get(COMPAT_KEY), "sk-or");
    assert.equal(secrets.values.get(COMPAT_ENDPOINT), "https://openrouter.ai/api/v1");
  }
});

test("switching to a native provider drops the compatible URL so its key isn't sent there", async () => {
  memorySecrets();
  const realFetch = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    return new Response(JSON.stringify({ error: { message: "nope" } }), { status: 401 });
  };
  try {
    stub.setConfig({
      "shiplogue.provider.type": "openai-compatible",
      "shiplogue.provider.model": "m",
      "shiplogue.provider.baseUrl": "https://openrouter.ai/api/v1",
    });
    stub.quickPickAnswers.push(providerItem("openai", "OpenAI"));
    stub.inputAnswers.push("sk-openai", "gpt-manual");

    await setProviderKey();

    assert.ok(urls.length > 0);
    assert.ok(urls.every((u) => u.startsWith("https://api.openai.com/")), urls.join(","));
    assert.equal(stub.config["shiplogue.provider.baseUrl"], "");
    assert.equal(stub.config["shiplogue.provider.type"], "openai");
    assert.equal((await loadProviderConfig()).baseUrl, undefined);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Clear API Key deletes the secret and resets the backend", async () => {
  const secrets = memorySecrets();
  await secrets.store(KEY_NAME, "sk-old");
  stub.setConfig({
    "shiplogue.provider.type": "openai",
    "shiplogue.provider.model": "gpt-a",
    "shiplogue.model.backend": "provider",
  });
  stub.quickPickAnswers.push(providerItem("openai", "OpenAI"));

  await clearProviderKey();

  assert.equal(secrets.values.has(KEY_NAME), false);
  assert.equal(stub.config["shiplogue.provider.type"], "none");
  assert.equal(stub.config["shiplogue.model.backend"], "auto");
});

test("Test Provider reports success without printing the key", async () => {
  const secrets = memorySecrets();
  await secrets.store(KEY_NAME, "sk-live-key");
  const server = await startServer(() => ({
    body: { choices: [{ message: { content: "OK" } }] },
  }));
  try {
    stub.setConfig({
      "shiplogue.provider.type": "openai",
      "shiplogue.provider.model": "gpt-a",
      "shiplogue.provider.baseUrl": server.url,
    });
    await testProvider();
    const message = stub.notifications.at(-1).message;
    assert.match(message, /works/);
    assert.match(message, /gpt-a/);
    assert.ok(!message.includes("sk-live-key"));
  } finally {
    await server.close();
  }
});

test("Test Provider probes with a budget a thinking model can answer within", async () => {
  memorySecrets();
  const server = await startServer((req) => {
    // Mimic an endpoint whose thinking mode spends the completion budget
    // before the answer starts: a tiny probe can never succeed.
    if ((req.body.max_tokens ?? 0) < 512) {
      return {
        body: {
          choices: [
            { message: { content: null, reasoning_content: "thinking" }, finish_reason: "length" },
          ],
        },
      };
    }
    return { body: { choices: [{ message: { content: "OK" }, finish_reason: "stop" }] } };
  });
  try {
    stub.setConfig({
      "shiplogue.provider.type": "openai-compatible",
      "shiplogue.provider.model": "thinking-model",
      "shiplogue.provider.baseUrl": server.url,
    });
    await testProvider();
    assert.match(stub.notifications.at(-1).message, /works/);
    assert.ok(server.requests[0].body.max_tokens >= 512);
  } finally {
    await server.close();
  }
});

test("Test Provider reports a rejected key and redacts it", async () => {
  const secrets = memorySecrets();
  await secrets.store(KEY_NAME, "sk-live-key");
  const server = await startServer(() => ({
    status: 401,
    body: { error: { message: "Incorrect API key provided: sk-live-key" } },
  }));
  try {
    stub.setConfig({
      "shiplogue.provider.type": "openai",
      "shiplogue.provider.model": "gpt-a",
      "shiplogue.provider.baseUrl": server.url,
    });
    await testProvider();
    const message = stub.errors.at(-1).message;
    assert.match(message, /rejected the API key/);
    assert.ok(!message.includes("sk-live-key"));
  } finally {
    await server.close();
  }
});

test("Test Provider explains when nothing is configured", async () => {
  memorySecrets();
  stub.setConfig({ "shiplogue.provider.type": "none" });
  await testProvider();
  assert.match(stub.errors.at(-1).message, /No provider is configured/);
  assert.match(stub.errors.at(-1).message, /Set API Key/);
});
