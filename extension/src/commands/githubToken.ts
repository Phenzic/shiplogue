import * as vscode from "vscode";
import {
  deleteManualGitHubToken,
  secretStorageAvailable,
  storeManualGitHubToken,
} from "../model/secrets";

export async function setGitHubToken(): Promise<void> {
  if (!secretStorageAvailable()) {
    void vscode.window.showErrorMessage(
      "This editor does not expose secure secret storage. Shiplogue cannot save a manual GitHub token here.",
    );
    return;
  }
  const token = await vscode.window.showInputBox({
    title: "Shiplogue: Set GitHub Token",
    prompt: "Paste a GitHub personal access token. It is stored in the OS keychain (VS Code SecretStorage), never in settings or logs.",
    password: true,
    ignoreFocusOut: true,
    validateInput: (value) => {
      const trimmed = value.trim();
      if (!trimmed) return "Enter a GitHub token, or press Escape to cancel.";
      if (/\s/.test(trimmed)) return "GitHub tokens don't contain spaces — check for a copy/paste error.";
      return undefined;
    },
  });
  if (token === undefined) {
    return;
  }
  await storeManualGitHubToken(token.trim());
  void vscode.window.showInformationMessage("GitHub token saved in the OS keychain.");
}

export async function clearGitHubToken(): Promise<void> {
  await deleteManualGitHubToken();
  void vscode.window.showInformationMessage("GitHub token cleared from the OS keychain.");
}
