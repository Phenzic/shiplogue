// Claude Desktop local MCP setup. Keeps the Claude Desktop config edit small,
// reversible, and independent from the hosted OAuth connector.
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { installHooks } from "./hooks/install";
import type { HookAgent } from "./hooks/normalize";

export interface DesktopSetupOptions {
  configPath?: string;
  dryRun?: boolean;
  remove?: boolean;
  hooks?: HookAgent[];
  serverName?: string;
}

export interface DesktopSetupResult {
  configPath: string;
  serverName: string;
  changed: boolean;
  backup?: string;
  hooks: { agent: HookAgent; changed: boolean; file: string }[];
  next: string[];
}

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function defaultDesktopConfigPath(
  platform = process.platform,
  home = os.homedir(),
  env = process.env,
): string {
  if (platform === "darwin") {
    return path.join(home, "Library", "Application Support", "Claude", "claude_desktop_config.json");
  }
  if (platform === "win32") {
    return path.join(env.APPDATA ?? path.join(home, "AppData", "Roaming"), "Claude", "claude_desktop_config.json");
  }
  return path.join(env.XDG_CONFIG_HOME ?? path.join(home, ".config"), "Claude", "claude_desktop_config.json");
}

function looksLikeShiplogue(entry: unknown, serverName = ""): boolean {
  if (!isRecord(entry)) return false;
  const args = Array.isArray(entry.args) ? entry.args : [];
  const command = [entry.command, ...args]
    .filter((part) => typeof part === "string")
    .join(" ")
    .toLowerCase();
  if (command.includes("shiplogue-agent") || command.includes("shiplogue")) return true;
  // The local entry uses an absolute Node + CLI path, which may not contain
  // the product name in a development checkout.
  return serverName === "shiplogue-local" && args.includes("mcp");
}

function localServerEntry(): { command: string; args: string[]; env: Record<string, string>; type: "stdio" } {
  const cli = process.argv[1] && fs.existsSync(process.argv[1]) ? fs.realpathSync(process.argv[1]) : undefined;
  if (cli) {
    return { command: process.execPath, args: [cli, "mcp"], env: {}, type: "stdio" };
  }
  return { command: "shiplogue", args: ["mcp"], env: {}, type: "stdio" };
}

function readConfig(file: string): Record<string, any> {
  if (!fs.existsSync(file)) return {};
  const raw = fs.readFileSync(file, "utf8");
  if (!raw.trim()) return {};
  const parsed = JSON.parse(raw);
  if (!isRecord(parsed)) throw new Error("Claude Desktop config must be a JSON object.");
  return parsed;
}

function backupFile(file: string): string | undefined {
  if (!fs.existsSync(file)) return undefined;
  const dest = `${file}.shiplogue-backup-${Date.now()}`;
  fs.copyFileSync(file, dest);
  return dest;
}

function atomicWrite(file: string, value: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.shiplogue-tmp-${process.pid}`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(tmp, file);
  try { fs.chmodSync(file, 0o600); } catch { /* best effort */ }
}

export function setupClaudeDesktop(
  options: DesktopSetupOptions = {},
): DesktopSetupResult {
  const configPath = options.configPath ?? defaultDesktopConfigPath();
  const serverName = options.serverName ?? "shiplogue-local";
  const existing = readConfig(configPath);
  const servers = isRecord(existing.mcpServers) ? { ...existing.mcpServers } : {};
  const before = JSON.stringify(existing);
  const hooks: DesktopSetupResult["hooks"] = [];

  if (options.remove) {
    if (servers[serverName]) delete servers[serverName];
    if (servers.shiplogue && looksLikeShiplogue(servers.shiplogue, "shiplogue")) delete servers.shiplogue;
  } else {
    if (serverName === "shiplogue" && servers.shiplogue) {
      throw new Error("Use shiplogue-local for the local MCP; shiplogue is reserved for the hosted connector.");
    }
    // Migrate the old local server name so it cannot collide with the hosted connector.
    if (servers.shiplogue && looksLikeShiplogue(servers.shiplogue, "shiplogue")) {
      if (!servers[serverName]) servers[serverName] = servers.shiplogue;
      delete servers.shiplogue;
    }
    if (servers[serverName] && !looksLikeShiplogue(servers[serverName], serverName)) {
      throw new Error(`Claude Desktop already has a different server named ${serverName}.`);
    }
    servers[serverName] = localServerEntry();
  }

  const next = { ...existing, mcpServers: servers };
  const changed = JSON.stringify(next) !== before;
  const backup = changed && !options.dryRun ? backupFile(configPath) : undefined;
  if (changed && !options.dryRun) atomicWrite(configPath, next);

  if (options.hooks?.length && !options.remove && !options.dryRun) {
    for (const agent of options.hooks) {
      const result = installHooks(agent);
      hooks.push({ agent, changed: result.changed, file: result.file });
    }
  }

  return {
    configPath,
    serverName,
    changed,
    backup,
    hooks,
    next: options.remove
      ? ["Restart Claude Desktop to remove the local Shiplogue server."]
      : [
          "Restart Claude Desktop.",
          "Run `shiplogue cloud connect` if you want Cloud sync (optional for local-only use).",
          "Add the hosted Shiplogue connector later if you want one-click Claude Desktop installation.",
        ],
  };
}
