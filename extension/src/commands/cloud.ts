import { t } from "../locale";
import * as vscode from "vscode";
import { CloudClient } from "../cloud";
import { getAnalytics } from "../analytics";
import { CloudDraftSync, LocalOnlySync, setDraftSync } from "../draftHistorySync";
import { cfg } from "../config";
import { refreshDelivery } from "../delivery";
import { ShiploguePanel } from "../shiploguePanel";

let client: CloudClient | undefined;
let telemetryPrompted = false;

export function initCloud(context: vscode.ExtensionContext): CloudClient {
  client = new CloudClient(context);
  return client;
}

export function getCloudClient(): CloudClient | undefined {
  return client;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function maybePromptTelemetry(): Promise<void> {
  if (cfg().telemetryEnabled || telemetryPrompted) return;
  telemetryPrompted = true;
  const choice = await vscode.window.showInformationMessage(
    t("Share anonymous usage metadata with Shiplogue? It helps measure adoption and prioritize integrations. No stand-up text, prompts, file paths, repository names, or error messages are sent."),
    t("Enable anonymous usage"),
    t("Not now"),
  );
  if (choice === t("Enable anonymous usage")) {
    await vscode.workspace
      .getConfiguration("shiplogue")
      .update("telemetry.enabled", true, vscode.ConfigurationTarget.Global);
  }
}

export async function connectCloud(): Promise<void> {
  if (!client) return;
  const key = await vscode.window.showInputBox({
    title: t("Connect Shiplogue Cloud"),
    prompt:
      t("Paste the connector key from shiplogue.dev. It starts with shp_live_ and is stored in the OS keychain."),
    placeHolder: "shp_live_...",
    password: true,
    ignoreFocusOut: true,
  });
  if (key === undefined) return;

  try {
    const me = await client.connect(key);
    if (me.workspace.features?.history) {
      setDraftSync(new CloudDraftSync(client));
    }
    await maybePromptTelemetry();
    void getAnalytics()?.track("connector.connected", { plan: me.workspace.plan });
    const delivery = await refreshDelivery(client);
    ShiploguePanel.updateDelivery(delivery);
    await vscode.window.showInformationMessage(
      t("Connected to {0}. Generated stand-ups will sync to Shiplogue.", me.workspace.name),
    );
  } catch (error) {
    await vscode.window.showErrorMessage(`Shiplogue Cloud: ${message(error)}`);
  }
}

export async function disconnectCloud(): Promise<void> {
  if (!client) return;
  if (!(await client.hasKey())) {
    await vscode.window.showInformationMessage(t("Shiplogue Cloud is already disconnected."));
    return;
  }
  const analytics = getAnalytics();
  void analytics?.track("connector.disconnected", {});
  await analytics?.flush();
  await client.disconnect();
  const delivery = await refreshDelivery(client);
  ShiploguePanel.updateDelivery(delivery);
  await vscode.window.showInformationMessage(
    t("Shiplogue Cloud disconnected. The connector key was removed; local generation still works."),
  );
}

export async function cloudStatus(): Promise<void> {
  if (!client) return;
  if (!(await client.hasKey())) {
    const action = await vscode.window.showWarningMessage(
      t("Shiplogue Cloud is not connected. Connect a connector key to sync generated stand-ups."),
      t("Connect"),
    );
    if (action === t("Connect")) await connectCloud();
    return;
  }

  try {
    const me = await client.me();
    await vscode.window.showInformationMessage(
      t("Connected to {0} ({1}) as {2}. Scopes: {3}.", me.workspace.name, me.workspace.plan, me.connector.name, me.connector.scopes.join(", ") || "none"),
    );
  } catch (error) {
    const action = await vscode.window.showWarningMessage(
      `Shiplogue Cloud: ${message(error)}`,
      t("Connect a new key"),
    );
    if (action === t("Connect a new key")) await connectCloud();
  }
}
