// Anonymous, no-account generation counters for agent/plugin surfaces.
// Never send prompts, paths, repository names, raw errors, or provider keys.
import * as fs from "fs";
import * as path from "path";
import { randomUUID } from "crypto";
import { agentDir, loadConfig } from "./config";
import { cloudUrl } from "./cloud";
import { agentVersion } from "./version";

export type UsageMethod = "local" | "byok" | "host" | "cloud" | "unknown";
export type UsageFailureReason =
  | "no_activity"
  | "timeout"
  | "cancelled"
  | "provider_error"
  | "rate_limit"
  | "model_error"
  | "unknown";

const METHODS = new Set<UsageMethod>(["local", "byok", "host", "cloud", "unknown"]);
const SURFACES = new Set([
  "agent",
  "claude",
  "claude-lite",
  "antigravity",
  "cursor",
  "unknown",
]);
const REASONS = new Set<UsageFailureReason>([
  "no_activity",
  "timeout",
  "cancelled",
  "provider_error",
  "rate_limit",
  "model_error",
  "unknown",
]);

function installationId(): string {
  const file = path.join(agentDir(), "usage-install-id");
  try {
    const existing = fs.readFileSync(file, "utf8").trim();
    if (existing.length >= 8) return existing;
  } catch {
    /* create below */
  }
  const id = randomUUID();
  try {
    fs.mkdirSync(agentDir(), { recursive: true });
    fs.writeFileSync(file, id, { mode: 0o600 });
  } catch {
    /* best effort */
  }
  return id;
}

export function usageSurface(source?: string): string {
  const override = process.env.SHIPLOGUE_SURFACE?.trim().toLowerCase();
  const candidate = override || source?.trim().toLowerCase() || "agent";
  return SURFACES.has(candidate) ? candidate : "agent";
}

export function usageMethod(): UsageMethod {
  const override = process.env.SHIPLOGUE_METHOD?.trim().toLowerCase();
  return override && METHODS.has(override as UsageMethod)
    ? (override as UsageMethod)
    : "host";
}

async function send(
  event: "standup.generated" | "standup.failed" | "consent.changed",
  method: UsageMethod,
  surface: string,
  reason?: string,
  force = false,
): Promise<void> {
  // Node's test runner should never perform network telemetry in unit tests.
  if (process.argv.includes("--test")) return;
  if (!force && !loadConfig().anonymousUsage) return;
  try {
    const occurredAt = new Date().toISOString();
    const id = installationId();
    await fetch(`${cloudUrl().replace(/\/+$/, "")}/api/v1/usage/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        events: [
          {
            event,
            installationId: id,
            method,
            surface,
            extensionVersion: agentVersion(),
            ...(reason ? { reason } : {}),
            occurredAt,
            dedupeKey: `${id}:${event}:${occurredAt}:${Math.random().toString(36).slice(2, 10)}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(4_000),
    });
  } catch {
    // Telemetry must never break saves or CLI commands.
  }
}

export function reportGenerated(source?: string): void {
  void send("standup.generated", usageMethod(), usageSurface(source));
}

export function reportFailed(reason: UsageFailureReason, source?: string): void {
  const safe = REASONS.has(reason) ? reason : "unknown";
  void send("standup.failed", usageMethod(), usageSurface(source), safe);
}

export function reportConsent(enabled: boolean): void {
  void send("consent.changed", "unknown", "agent", enabled ? "opted_in" : "opted_out", true);
}
