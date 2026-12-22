// VS Code adapter over the pure core GitHub gather. Built-in auth and settings
// stay here; the core owns the API queries and mapping.
import * as vscode from "vscode";
import { GitHubItem } from "./types";
import { cfg } from "./config";
import {
  getManualGitHubToken,
  secretStorageAvailable,
  storeManualGitHubToken,
} from "./model/secrets";
import {
  collectGitHub as coreCollectGitHub,
} from "./core/gather/github";
import { FolderRef } from "./core/gather/git";

// Resolves a GitHub token WITHOUT requiring a manual PAT. Manual tokens come
// from SecretStorage only; the legacy settings value is never read here.
// Otherwise use the editor's built-in GitHub sign-in (VS Code / Cursor). Pass
// interactive=true to trigger the login UI.
export async function githubToken(interactive = false): Promise<string> {
  const manual = await getManualGitHubToken();
  if (manual) {
    return manual;
  }
  const c = cfg();
  if (!c.githubUseBuiltInAuth) {
    return "";
  }
  try {
    const session = await vscode.authentication.getSession("github", ["repo"], {
      createIfNone: interactive,
      silent: !interactive,
    });
    return session?.accessToken ?? "";
  } catch {
    return "";
  }
}

function folderRefs(
  workspaceFolders?: readonly vscode.WorkspaceFolder[],
): FolderRef[] {
  return (workspaceFolders ?? vscode.workspace.workspaceFolders ?? []).map(
    (folder) => ({ name: folder.name, path: folder.uri.fsPath }),
  );
}

// Returns merged PRs (authored) and closed issues (assigned) for the user,
// since `since`. Empty array if no token or anything fails.
export function collectGitHub(
  token: string,
  configuredRepos: string[],
  since: Date,
  signal?: AbortSignal,
  workspaceFolders?: readonly vscode.WorkspaceFolder[],
): Promise<GitHubItem[]> {
  return coreCollectGitHub(
    token,
    configuredRepos,
    since,
    signal,
    folderRefs(workspaceFolders),
    "shiplogue-extension",
  );
}

// Migrate the old plaintext setting once. SecretStorage is the only destination;
// if it is unavailable, remove the plaintext value and fail closed rather than
// silently continuing to use it.
export async function migrateLegacyGitHubToken(): Promise<boolean> {
  const config = vscode.workspace.getConfiguration("shiplogue");
  const inspected = config.inspect<string>("github.token");
  const legacy = (inspected?.globalValue || inspected?.workspaceValue || "").trim();
  if (!legacy) {
    return false;
  }

  let storageFailed = !secretStorageAvailable();
  if (!storageFailed) {
    try {
      const existing = await getManualGitHubToken();
      if (!existing) {
        await storeManualGitHubToken(legacy);
      }
    } catch {
      storageFailed = true;
    }
  }

  // Clear both scopes in case an older installation allowed a workspace value.
  try {
    await config.update("github.token", undefined, vscode.ConfigurationTarget.Global);
    if (inspected?.workspaceValue !== undefined) {
      await config.update("github.token", undefined, vscode.ConfigurationTarget.Workspace);
    }
  } catch {
    // A host may refuse to remove a setting no longer in the extension's
    // schema. The token is still never read from settings.
  }

  if (storageFailed) {
    void vscode.window.showWarningMessage(
      "Shiplogue removed the old GitHub token from settings, but this editor cannot store secrets. Run Shiplogue: Set GitHub Token again in a supported editor.",
    );
  } else {
    void vscode.window.showInformationMessage(
      "Shiplogue moved your GitHub token from settings to the OS keychain.",
    );
  }
  return true;
}
