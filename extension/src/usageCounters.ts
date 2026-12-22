import * as vscode from "vscode";
import { cfg } from "./config";
import { getInstallId } from "./installTelemetry";

export type UsageMethod = "local" | "byok" | "host" | "cloud" | "unknown";
export type UsageEvent = "standup.generated" | "standup.failed" | "consent.changed";
export type UsageFailureReason =
  | "no_activity"
  | "timeout"
  | "cancelled"
  | "provider_error"
  | "rate_limit"
  | "model_error"
  | "unknown";

export function methodForBackend(kind: string | undefined): UsageMethod {
  if (kind === "ollama") return "local";
  if (kind === "provider") return "byok";
  return "unknown";
}

function failureReason(category: string): UsageFailureReason {
  if (category === "timeout") return "timeout";
  if (category === "cancelled") return "cancelled";
  if (category === "backend") return "provider_error";
  return "unknown";
}

function cloudUrl(): string {
  return cfg().cloudUrl.replace(/\/+$/, "") || "https://shiplogue.dev";
}

/**
 * Anonymous, no-account generation counters. This is separate from the
 * connector-key product analytics: local/BYOK users should be countable
 * without connecting Cloud or sharing activity content.
 */
export class UsageCounters {
  constructor(private readonly context: vscode.ExtensionContext) {}

  async generated(method: UsageMethod): Promise<void> {
    if (!cfg().anonymousUsageEnabled) return;
    await this.send("standup.generated", method);
  }

  async failed(category: string, method: UsageMethod): Promise<void> {
    if (!cfg().anonymousUsageEnabled) return;
    await this.send("standup.failed", method, failureReason(category));
  }

  async consent(enabled: boolean): Promise<void> {
    // A consent change is sent once, even when the new state is "off".
    await this.send("consent.changed", "unknown", enabled ? "opted_in" : "opted_out", true);
  }

  private async send(
    event: UsageEvent,
    method: UsageMethod,
    reason?: string,
    force = false,
  ): Promise<void> {
    if (!force && vscode.env.isTelemetryEnabled !== true) return;
    try {
      const installationId = await getInstallId(this.context);
      const version = this.context.extension?.packageJSON?.version ?? "unknown";
      const occurredAt = new Date().toISOString();
      await fetch(`${cloudUrl()}/api/v1/usage/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          events: [
            {
              event,
              installationId,
              method,
              surface: "extension",
              channel: "local",
              extensionVersion: version,
              ...(reason ? { reason } : {}),
              occurredAt,
              dedupeKey: `${installationId}:${event}:${occurredAt}:${Math.random().toString(36).slice(2, 10)}`,
            },
          ],
        }),
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      // Usage counters are best effort and must never block a draft.
    }
  }
}

let current: UsageCounters | undefined;

export function initUsageCounters(context: vscode.ExtensionContext): UsageCounters {
  current = new UsageCounters(context);
  return current;
}

export function getUsageCounters(): UsageCounters | undefined {
  return current;
}
