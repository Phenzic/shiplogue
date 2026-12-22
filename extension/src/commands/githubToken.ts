import * as vscode from "vscode";
import {
  deleteManualGitHubToken,
  getManualGitHubToken,
  secretStorageAvailable,
  storeManualGitHubToken,
} from "../model/secrets";

async function clearLegacySetting(): Promise<void> {
  await vscode.workspace
    .getConfiguration("shiplogue")
    .update("github.token", undefined, vscode.ConfigurationTarget.Global);
}

// Read only the user-level value: the old setting was machine-scoped, so a
// project-level value is not ours to migrate.
function legacySettingValue(): string {
  const inspected = vscode.workspace
    .getConfiguration("shiplogue")
    .inspect<string>("github.token");
  return (inspected?.globalValue ?? "").trim();
}

export async function setGitHubToken(): Promise<void> {
  if (!secretStorageAvailable()) {
    void vscode.window.showErrorMessage(
      "Shiplogue: this editor does not expose secret storage, so a manual GitHub token can't be saved. Use the built-in GitHub sign-in instead.",
    );
    return;
  }
  const existing = await getManualGitHubToken();
  const value = await vscode.window.showInputBox({
    title: "Shiplogue: GitHub token",
    prompt: existing
      ? "A manual GitHub token is already stored. Paste a new one to replace it."
      : "Paste a GitHub personal access token. It is stored in the OS keychain, never in settings.",
    password: true,
    ignoreFocusOut: true,
    validateInput: (v) => {
      const trimmed = v.trim();
      if (!trimmed) return "Paste a GitHub token, or press Escape to cancel.";
      if (/\s/.test(trimmed)) return "GitHub tokens don't contain spaces.";
      return undefined;
    },
  });
  if (value === undefined) {
    return;
  }
  await storeManualGitHubToken(value.trim());
  await clearLegacySetting();
  void vscode.window.showInformationMessage(
    "Shiplogue: GitHub token saved in the OS keychain.",
  );
}

export async function clearGitHubToken(): Promise<void> {
  if (!secretStorageAvailable()) {
    void vscode.window.showErrorMessage(
      "Shiplogue: this editor does not expose secret storage.",
    );
    return;
  }
  await deleteManualGitHubToken();
  await clearLegacySetting();
  void vscode.window.showInformationMessage(
    "Shiplogue: manual GitHub token cleared. Built-in GitHub sign-in will be used if enabled.",
  );
}

// One-time cleanup for users who entered the old plaintext setting. The
// runtime never reads that setting; it only migrates and removes it.
export async function migrateLegacyGitHubToken(): Promise<void> {
  const legacy = legacySettingValue();
  if (!legacy) {
    return;
  }
  if (!secretStorageAvailable()) {
    void vscode.window.showWarningMessage(
      "Shiplogue: a manual GitHub token is still stored in settings, but this editor does not expose secret storage. Remove shiplogue.github.token from settings and use built-in sign-in.",
    );
    return;
  }
  try {
    if (!(await getManualGitHubToken())) {
      await storeManualGitHubToken(legacy);
    }
    await clearLegacySetting();
    void vscode.window.showInformationMessage(
      "Shiplogue moved your manual GitHub token to the OS keychain.",
    );
  } catch {
    void vscode.window.showWarningMessage(
      "Shiplogue could not migrate your manual GitHub token to the OS keychain. Remove shiplogue.github.token from settings and set it again.",
    );
  }
}
