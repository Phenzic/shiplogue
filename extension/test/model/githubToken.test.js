"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { installVscodeStub, tmpDir, makeContext } = require("../helpers");

const { stub } = installVscodeStub();
const { setSecretStorage } = require("../../out/model/secrets");
const {
  clearGitHubToken,
  migrateLegacyGitHubToken,
  setGitHubToken,
} = require("../../out/commands/githubToken");

const SECRET = "shiplogue.github.token";

test("Set GitHub Token stores the token in SecretStorage and clears the old setting", async () => {
  stub.reset();
  const ctx = makeContext(tmpDir());
  setSecretStorage(ctx.secrets);
  stub.setConfig({ "shiplogue.github.token": "old-plaintext-token" });
  stub.inputAnswers.push("  new-secret-token  ");

  await setGitHubToken();

  assert.equal(ctx.__secrets.get(SECRET), "new-secret-token");
  assert.equal(stub.config["shiplogue.github.token"], undefined);
  assert.equal(stub.inputBoxes[0].password, true);
});

test("Clear GitHub Token removes the secret and the legacy setting", async () => {
  stub.reset();
  const ctx = makeContext(tmpDir());
  setSecretStorage(ctx.secrets);
  await ctx.secrets.store(SECRET, "stored-token");
  stub.setConfig({ "shiplogue.github.token": "old-plaintext-token" });

  await clearGitHubToken();

  assert.equal(ctx.__secrets.has(SECRET), false);
  assert.equal(stub.config["shiplogue.github.token"], undefined);
});

test("migrates a legacy plaintext token into SecretStorage", async () => {
  stub.reset();
  const ctx = makeContext(tmpDir());
  setSecretStorage(ctx.secrets);
  stub.setConfig({ "shiplogue.github.token": "legacy-token" });

  await migrateLegacyGitHubToken();

  assert.equal(ctx.__secrets.get(SECRET), "legacy-token");
  assert.equal(stub.config["shiplogue.github.token"], undefined);
});

test("migration does not overwrite a token already stored in SecretStorage", async () => {
  stub.reset();
  const ctx = makeContext(tmpDir());
  setSecretStorage(ctx.secrets);
  await ctx.secrets.store(SECRET, "current-secret");
  stub.setConfig({ "shiplogue.github.token": "stale-legacy-token" });

  await migrateLegacyGitHubToken();

  assert.equal(ctx.__secrets.get(SECRET), "current-secret");
  assert.equal(stub.config["shiplogue.github.token"], undefined);
});
