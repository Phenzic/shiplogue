#!/usr/bin/env node
// Shiplogue CLI. A1/A3: status, hook, hooks install/uninstall, init. Later
// chunks add watch/mcp/standup/render/preview/post/sync/config.
import * as fs from "fs";
import * as path from "path";
import { t } from "./locale";
import {
  agentDir,
  configPath,
  eventsDir,
  loadConfig,
  logsDir,
  shiplogueHome,
  statePath,
  writeConfig,
} from "./config";
import { loadState } from "./state";
import { countCommitsSince } from "./git";
import { hookResponse, runHook } from "./hooks/command";
import { HookAgent } from "./hooks/normalize";
import { eventsFor, installHooks } from "./hooks/install";
import { agentVersion } from "./version";
import * as readline from "node:readline/promises";
import { currentAgentStatus } from "./status";
import { getActivity, renderStandup, saveStandup } from "./mcp/tools";
import { latestDraftDate, listDrafts } from "./drafts/store";
import { runMcp } from "./mcp/run";
import { cloudStatus, postAgentDraft, syncStandup } from "./cloud";

const VERSION = agentVersion();
const HOOK_AGENTS: HookAgent[] = ["claude", "cursor", "codex"];

interface StatusInfo {
  agent: string;
  schemaVersion: number;
  deviceId: string;
  workspace: string;
  workspaceId: string;
  paths: { home: string; events: string; config: string; state: string };
  capture: {
    prompts: boolean;
    fileReads: boolean;
    retentionDays: number;
  };
  sources: { gitCommits24h: number; eventsToday: number };
  hooks: Record<string, boolean>;
  cloud: { configured: boolean; autoSync: boolean };
  latestDraft?: string;
}

function flag(args: string[], name: string): string | undefined {
  const ix = args.indexOf(name);
  return ix >= 0 ? args[ix + 1] : undefined;
}

function parseWorkspace(args: string[]): string {
  const value = flag(args, "--workspace") ?? flag(args, "-w");
  return value ? path.resolve(value) : process.cwd();
}

function hookAgent(args: string[]): HookAgent | undefined {
  const value = flag(args, "--agent") ?? args.find((a) => HOOK_AGENTS.includes(a as HookAgent));
  return HOOK_AGENTS.includes(value as HookAgent) ? (value as HookAgent) : undefined;
}

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return "";
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function status(args: string[], json: boolean): Promise<void> {
  const workspace = parseWorkspace(args);
  const base = currentAgentStatus(workspace);
  const since = new Date(Date.now() - 24 * 3600_000);
  let commits24h = 0;
  try {
    commits24h = await countCommitsSince([workspace], since);
  } catch {
    /* sources just show 0 */
  }

  const info: StatusInfo = {
    ...base,
    sources: { gitCommits24h: commits24h, eventsToday: base.eventsToday },
  };

  if (json) {
    process.stdout.write(`${JSON.stringify(info, null, 2)}\n`);
    return;
  }
  process.stdout.write(
    [
      t("Shiplogue agent v{0} (schema v{1})", info.agent, info.schemaVersion),
      t("Workspace: {0} [{1}]", info.workspace, info.workspaceId),
      t("Events today: {0} · git commits (24h): {1}", info.sources.eventsToday, info.sources.gitCommits24h),
      t("Capture: prompts {0}, file reads {1}, retention {2}d", info.capture.prompts ? t("on") : t("off"), info.capture.fileReads ? t("on") : t("off"), info.capture.retentionDays),
      t("Hooks: {0}", Object.entries(info.hooks)
        .map(([agent, installed]) => `${agent}=${installed ? t("on") : t("off")}`)
        .join(", ")),
      t("Cloud project key: {0} · auto-sync: {1}", info.cloud.configured ? t("configured") : t("not configured"), info.cloud.autoSync ? t("on") : t("off")),
      ...(info.latestDraft ? [t("Latest draft: {0}", info.latestDraft)] : []),
      t("Store: {0}", info.paths.events),
      t("Agent home: {0}", agentDir()),
    ].join("\n") + "\n",
  );
}

async function hook(args: string[], json: boolean): Promise<void> {
  const agent = hookAgent(args);
  if (!agent) {
    process.stderr.write(t("Usage: ") + "shiplogue hook <claude|cursor|codex> [--event <name>]\n");
    process.exitCode = 1;
    return;
  }
  const event = flag(args, "--event") ?? "";
  // Codex `notify` passes the JSON payload as an argument, not on stdin.
  const notifyIx = args.indexOf("--notify");
  const raw =
    notifyIx >= 0
      ? args[notifyIx + 1] ?? args[args.length - 1] ?? "{}"
      : await readStdin();
  const result = runHook(agent, raw || "{}", event);
  const response = hookResponse(agent, event);
  if (response) process.stdout.write(`${response}\n`);
  if (json) process.stdout.write(`${JSON.stringify(result)}\n`);
}

function init(args: string[], json: boolean): void {
  fs.mkdirSync(eventsDir(), { recursive: true });
  fs.mkdirSync(logsDir(), { recursive: true });
  const config = loadConfig();
  writeConfig(config);
  const state = loadState(VERSION);
  const info = {
    agent: VERSION,
    home: shiplogueHome(),
    events: eventsDir(),
    config: configPath(),
    state: statePath(),
    deviceId: state.deviceId,
    next: [
      "shiplogue hooks install --agent claude",
      "shiplogue hooks install --agent cursor",
      "shiplogue hooks install --agent codex",
    ],
  };
  if (json) process.stdout.write(`${JSON.stringify(info, null, 2)}\n`);
  else {
    process.stdout.write(
      [
        t("Initialized Shiplogue agent in {0}", info.home),
        t("Events: {0}", info.events),
        t("Next: {0}", info.next.join(" · ")),
      ].join("\n") + "\n",
    );
  }
}

function hooks(args: string[], json: boolean): void {
  const sub = args.find((a) => a === "install" || a === "uninstall");
  const agent = hookAgent(args);
  if (!sub || !agent) {
    process.stderr.write(
      t("Usage: ") + "shiplogue hooks install|uninstall --agent <claude|cursor|codex> [--dry-run]\n",
    );
    process.exitCode = 1;
    return;
  }
  const result = installHooks(agent, {
    dryRun: args.includes("--dry-run"),
    uninstall: sub === "uninstall",
  });
  if (json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }
  process.stdout.write(
    [
      t("{0} {1} hooks: {2}", result.changed ? t("Updated") : t("No change"), result.agent, result.file),
      t("Events: {0}", eventsFor(agent).length),
      result.backup ? t("Backup: {0}", result.backup) : "",
    ]
      .filter(Boolean)
      .join("\n") + "\n",
  );
}

function render(args: string[], json: boolean): void {
  const date = flag(args, "--date");
  const rendered = renderStandup({ date });
  if (json) {
    process.stdout.write(`${JSON.stringify(rendered, null, 2)}\n`);
    return;
  }
  process.stdout.write(`${rendered.markdown}\n`);
}


async function activity(args: string[], json: boolean): Promise<void> {
  const lookback = Number(flag(args, "--lookback") ?? flag(args, "--lookback-hours") ?? 24);
  const result = await getActivity({
    lookbackHours: Number.isFinite(lookback) ? lookback : 24,
    repoPath: flag(args, "--repo") ?? flag(args, "--repo-path"),
    includeGitHub: !args.includes("--no-github"),
    includeIdePrompts: !args.includes("--no-ide-prompts"),
    detail: (flag(args, "--detail") as "concise" | "standard" | "elaborate") ?? "standard",
  });
  if (json) {
    process.stdout.write(`${JSON.stringify({ text: result.text, stats: result.stats }, null, 2)}\n`);
    return;
  }
  process.stdout.write(`${result.text}\n`);
}

async function save(args: string[], json: boolean): Promise<void> {
  const file = flag(args, "--file") ?? flag(args, "-f");
  const markdown = file ? fs.readFileSync(path.resolve(file), "utf8") : await readStdin();
  if (!markdown.trim()) throw new Error(t("save requires --file <path> or Markdown on stdin"));
  const lookback = Number(flag(args, "--lookback") ?? 24);
  const result = await saveStandup({
    markdown,
    date: flag(args, "--date"),
    source: flag(args, "--source") ?? "cli",
    repoPath: flag(args, "--repo") ?? flag(args, "--repo-path"),
    lookbackHours: Number.isFinite(lookback) ? lookback : 24,
  });
  if (json) {
    process.stdout.write(JSON.stringify({
      draft: {
        date: result.draft.date,
        revision: result.draft.revision,
        path: `${result.draft.date}.md`,
      },
      quality: result.final.quality,
      warnings: result.final.warnings,
    }, null, 2) + "\n");
    return;
  }
  process.stdout.write(`${result.text}\n`);
}

function drafts(args: string[], json: boolean): void {
  const limit = Number(flag(args, "--limit") ?? 14) || 14;
  const records = listDrafts(limit).map((draft) => ({
    date: draft.date,
    revision: draft.revision,
    updatedAt: draft.updatedAt,
    source: draft.source,
    quality: draft.quality?.score,
  }));
  if (json) {
    process.stdout.write(`${JSON.stringify(records, null, 2)}\n`);
    return;
  }
  if (records.length === 0) {
    process.stdout.write(t("No drafts saved yet.") + "\n");
    return;
  }
  process.stdout.write(
    records
      .map(
        (record) =>
          `${record.date}  rev ${record.revision}  ${record.source ?? "agent"}${
            record.quality !== undefined ? `  score ${record.quality}` : ""
          }`,
      )
      .join("\n") + "\n",
  );
}

async function cloud(args: string[], json: boolean): Promise<void> {
  const sub = args.find((a) => a === "status" || a === "sync" || a === "post" || a === "connect" || a === "disconnect");
  if (sub === "connect") {
    let key = flag(args, "--key") ?? flag(args, "--project-key");
    if (!key && !process.stdin.isTTY) key = (await readStdin()).trim();
    if (!key && process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      key = (await rl.question(t("Shiplogue project key: "))).trim();
      rl.close();
    }
    if (!key) throw new Error(t("No project key provided."));
    writeConfig({ projectKey: key });
    process.stdout.write(json ? `${JSON.stringify({ connected: true }, null, 2)}\n` : t("Cloud project key saved locally.") + "\n");
    return;
  }
  if (sub === "disconnect") {
    writeConfig({ projectKey: undefined });
    process.stdout.write(json ? `${JSON.stringify({ connected: false }, null, 2)}\n` : t("Cloud project key removed.") + "\n");
    return;
  }
  if (sub === "sync") {
    const date = flag(args, "--date") ?? undefined;
    const result = await syncStandup(date);
    const revision = result.draft && typeof result.draft === "object" && "revision" in result.draft
      ? t("revision {0}", String(result.draft.revision)) : t("not synced");
    process.stdout.write(json ? `${JSON.stringify(result, null, 2)}\n` : [
      t("Synced activity: {0} accepted, {1} duplicates.", result.activity.accepted, result.activity.duplicates),
      t("Draft: {0}.", revision),
    ].join("\n") + "\n");
    return
  }
  if (sub === "post") {
    const date = flag(args, "--date") ?? latestDraftDate()
    if (!date) throw new Error(t("No local draft found."))
    const result = await postAgentDraft(date)
    process.stdout.write(json ? `${JSON.stringify(result, null, 2)}\n` : t("Posted {0}; delivery {1} {2}.", date, result.delivery.id, result.delivery.status) + "\n")
    return
  }
  const status = await cloudStatus()
  process.stdout.write(json ? `${JSON.stringify(status, null, 2)}\n` : t("Project: {0} ({1})", status.project.name, status.plan) + "\n" + t("Targets: {0}", status.targets.length) + "\n")
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const cmd = args.find((a) => !a.startsWith("-"));
  try {
    switch (cmd) {
      case "status":
      case undefined:
        await status(args, json);
        break;
      case "hook":
        await hook(args, json);
        break;
      case "hooks":
        hooks(args, json);
        break;
      case "mcp":
        runMcp();
        break;
      case "activity":
        await activity(args, json);
        break;
      case "save":
        await save(args, json);
        break;
      case "render":
        render(args, json);
        break;
      case "drafts":
        drafts(args, json);
        break;
      case "cloud":
        await cloud(args, json);
        break;
      case "init":
        init(args, json);
        break;
      default:
        process.stderr.write(
          t("Unknown command: {0}", cmd) + "\n" +
            t("Available: ") + "status, init, hook, hooks install|uninstall, mcp, activity, save, render, drafts, cloud\n",
        );
        process.exitCode = 1;
    }
  } catch (e) {
    // Hooks are fail-open, but an unexpected CLI failure should still be visible.
    process.stderr.write(`shiplogue: ${(e as Error).message}\n`);
    process.exitCode = cmd === "hook" ? 0 : 1;
  }
}

void main();
