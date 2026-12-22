"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { installVscodeStub } = require("./helpers");
const { stub } = installVscodeStub();
const { githubToken, migrateLegacyGitHubToken } = require("../out/github");
const { setSecretStorage } = require("../out/model/secrets");
const { setGitHubToken, clearGitHubToken } = require("../out/commands/githubToken");

const SECRET = "shiplogue.github.manualToken";

function memorySecrets() {
  const values = new Map();
  return {
    values,
    get: (key) => Promise.resolve(values.get(key)),
    store: (key, value) => {
      values.set(key, value);
      return Promise.resolve();
    },
    delete: (key) => {
      values.delete(key);
      return Promise.resolve();
    },
  };
}

test("legacy GitHub token moves to SecretStorage and is removed from settings", async () => {
  stub.reset();
  const secrets = memorySecrets();
  setSecretStorage(secrets);
  stub.setConfig({ "shiplogue.github.token": "legacy-pat" });
  assert.equal(await migrateLegacyGitHubToken(), true);
  assert.equal(secrets.values.get(SECRET), "legacy-pat");
  assert.equal(stub.config["shiplogue.github.token"], undefined);
  assert.ok(stub.notifications.some((n) => /moved your GitHub token/.test(n.message)));
  assert.equal(await githubToken(false), "legacy-pat");
});

test("migration preserves an existing secret and does not duplicate it", async () => {
  stub.reset();
  const secrets = memorySecrets();
  setSecretStorage(secrets);
  await secrets.store(SECRET, "existing-pat");
  stub.setConfig({ "shiplogue.github.token": "legacy-pat" });
  await migrateLegacyGitHubToken();
  assert.equal(secrets.values.get(SECRET), "existing-pat");
  assert.equal(stub.config["shiplogue.github.token"], undefined);
});

test("Set GitHub Token stores only in SecretStorage", async () => {
  stub.reset();
  const secrets = memorySecrets();
  setSecretStorage(secrets);
  stub.inputAnswers.push("pat-new");
  await setGitHubToken();
  assert.equal(secrets.values.get(SECRET), "pat-new");
  assert.ok(!Object.values(stub.config).includes("pat-new"));
  assert.ok(stub.notifications.some((n) => /saved in the OS keychain/.test(n.message)));
});

test("Clear GitHub Token removes the secret", async () => {
  stub.reset();
  const secrets = memorySecrets();
  setSecretStorage(secrets);
  await secrets.store(SECRET, "pat-old");
  await clearGitHubToken();
  assert.equal(secrets.values.has(SECRET), false);
});

test("Set GitHub Token fails closed when SecretStorage is unavailable", async () => {
  stub.reset();
  setSecretStorage(undefined);
  await setGitHubToken();
  assert.ok(stub.errors.some((n) => n.message && /cannot save a manual GitHub token/.test(n.message)));
  assert.equal(stub.inputAnswers.length, 0);
});
