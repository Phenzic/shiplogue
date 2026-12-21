// MCP stdio server. Tool descriptions double as the contract for the Claude
// Code/Cursor/Codex skills: get_activity is read-only, save_standup persists an
// agent-authored draft, and no tool requires a model provider key.
import { McpServer } from "@modelcontextprotocol/server";
import * as fs from "node:fs";
import * as path from "node:path";
import { z } from "zod";
import {
  getActivity,
  getAgentStatus,
  renderStandup,
  reviseStandup,
  saveStandup,
  dailyPromptInstructions,
  listDraftHistory,
  getDraft,
  getCloudStatus,
  syncStandupToCloud,
  setAutoSync,
  setCloudKey,
} from "./tools";
import { agentVersion } from "../version";

const detailSchema = z.enum(["concise", "standard", "elaborate"]);
const toneSchema = z.enum(["neutral", "junior", "mid", "senior"]);

function text(value: string) {
  return { content: [{ type: "text" as const, text: value }] };
}

export function createServer(version = agentVersion()): McpServer {
  const server = new McpServer(
    { name: "shiplogue", version },
    { capabilities: { tools: {}, resources: {}, prompts: {} } },
  );

  const panelUri = "ui://shiplogue/panel.html";
  const uiEnabled = process.env.SHIPLOGUE_UI !== "0";
  if (uiEnabled) {
    server.registerTool(
      "open_shiplogue_panel",
      {
        title: "Open Shiplogue panel",
        description: "Open the Shiplogue draft preview, history, Cloud key, and Cloud sync panel.",
        inputSchema: z.object({}),
        _meta: { ui: { resourceUri: panelUri } },
      },
      async () => text("Opened the Shiplogue panel."),
    );

    server.registerTool(
      "set_cloud_key",
      {
        title: "Set Shiplogue Cloud key",
        description: "UI-only: store a Shiplogue project key locally. Never call this from the model.",
        inputSchema: z.object({ key: z.string().min(1) }),
        _meta: { ui: { visibility: ["app"] } },
      },
      async ({ key }) => text(JSON.stringify(setCloudKey(key))),
    );

  }

  server.registerTool(
    "get_activity",
    {
      title: "Get local development activity",
      description:
        "Read the user's local agent sessions, prompts, tool calls, file edits, commits, uncommitted files, and optional GitHub activity. Read-only; no network unless GITHUB_TOKEN is set. Use this, then write the stand-up yourself.",
      inputSchema: z.object({
        lookbackHours: z.number().int().min(1).max(168).optional(),
        repoPath: z.string().optional(),
        includeGitHub: z.boolean().optional(),
        includeIdePrompts: z.boolean().optional(),
        detail: detailSchema.optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const result = await getActivity(args);
      return text(result.text);
    },
  );

  server.registerTool(
    "save_standup",
    {
      title: "Save an agent-authored stand-up",
      description:
        "Validate, ground, format, and save the stand-up Markdown written by the host model. Use this once after writing the draft; the user should not have to save separately. No model key is used.",
      inputSchema: z.object({
        markdown: z.string().min(1),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        source: z.string().optional(),
        lookbackHours: z.number().int().min(1).max(168).optional(),
        repoPath: z.string().optional(),
      }),
    },
    async (args) => {
      const result = await saveStandup(args);
      return {
        content: [{ type: "text" as const, text: result.text }],
        structuredContent: {
          date: result.draft.date,
          revision: result.draft.revision,
          quality: result.final.quality,
          warnings: result.final.warnings,
          cloud: result.cloud,
        },
      };
    },
  );

  server.registerTool(
    "render_standup",
    {
      title: "Render a stand-up draft",
      description:
        "Return the canonical Markdown and plain text for a draft, either the provided Markdown or the latest saved local draft.",
      inputSchema: z.object({
        markdown: z.string().optional(),
        date: z.string().optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      const rendered = renderStandup(args);
      return text(
        [
          rendered.markdown,
          "",
          "---",
          rendered.plainText,
          rendered.path ? `\nDraft: ${rendered.path}` : "",
        ].join("\n"),
      );
    },
  );

  server.registerTool(
    "revise_standup",
    {
      title: "Revise a stand-up section",
      description:
        "Replace or append one section (yesterday/today/next/blockers) in the current draft, then re-validate and save it.",
      inputSchema: z.object({
        markdown: z.string().optional(),
        section: z.enum(["yesterday", "today", "next", "blockers"]),
        text: z.string().min(1),
        mode: z.enum(["replace", "append"]).optional(),
        date: z.string().optional(),
        repoPath: z.string().optional(),
      }),
    },
    async (args) => {
      const result = await reviseStandup(args);
      return text(result.text);
    },
  );

  server.registerTool(
    "get_agent_status",
    {
      title: "Get Shiplogue agent status",
      description:
        "Local versions, event/draft counts, hook installation, and whether a Shiplogue Cloud token is configured. Read-only.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => text(JSON.stringify(getAgentStatus(), null, 2)),
  );


  server.registerTool(
    "list_drafts",
    {
      title: "List saved stand-up drafts",
      description:
        "List local drafts with dates, revisions, models, token usage, estimated cost, and sources. Read-only.",
      inputSchema: z.object({ limit: z.number().int().min(1).max(100).optional() }),
      annotations: { readOnlyHint: true },
    },
    async (args) => text(JSON.stringify(listDraftHistory(args.limit), null, 2)),
  );

  server.registerTool(
    "get_draft",
    {
      title: "Get a saved stand-up draft",
      description:
        "Return a saved draft, its metadata, activity stats, and Cloud connection state. Read-only.",
      inputSchema: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
      annotations: { readOnlyHint: true },
    },
    async (args) => text(JSON.stringify(getDraft(args.date), null, 2)),
  );

  server.registerTool(
    "sync_standup",
    {
      title: "Sync a stand-up draft to Shiplogue Cloud",
      description:
        "Sync the selected local draft and activity with Shiplogue Cloud using the configured project key. Does not post.",
      inputSchema: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
    },
    async (args) => {
      const result = await syncStandupToCloud(args.date);
      return {
        content: [{ type: "text" as const, text: `Synced ${result.date} to Shiplogue Cloud.` }],
        structuredContent: result as unknown as Record<string, unknown>,
      };
    },
  );

  server.registerTool(
    "get_cloud_status",
    {
      title: "Get Shiplogue Cloud status",
      description:
        "Return whether a project key is configured, whether auto-sync is on, and the Cloud project status. Never returns the key. Read-only.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => text(JSON.stringify(await getCloudStatus(), null, 2)),
  );

  server.registerTool(
    "set_auto_sync",
    {
      title: "Set Cloud auto-sync",
      description:
        "Turn automatic Cloud sync after save_standup on or off. Auto-sync still requires a configured project key.",
      inputSchema: z.object({ enabled: z.boolean() }),
    },
    async (args) => {
      const result = setAutoSync(args.enabled);
      return text(JSON.stringify(result, null, 2));
    },
  );

  server.registerResource(
    "activity-today",
    "shiplogue://activity/today",
    { title: "Today's local activity", mimeType: "text/markdown" },
    async (uri) => {
      const result = await getActivity({ lookbackHours: 24 });
      return { contents: [{ uri: uri.href, text: result.text }] };
    },
  );

  server.registerResource(
    "draft-latest",
    "shiplogue://draft/latest",
    { title: "Latest stand-up draft", mimeType: "text/markdown" },
    async (uri) => {
      try {
        const rendered = renderStandup();
        return { contents: [{ uri: uri.href, text: rendered.markdown }] };
      } catch {
        return { contents: [{ uri: uri.href, text: "No draft saved yet." }] };
      }
    },
  );

  server.registerResource(
    "agent-status",
    "shiplogue://status",
    { title: "Shiplogue agent status", mimeType: "application/json" },
    async (uri) => ({
      contents: [{ uri: uri.href, text: JSON.stringify(getAgentStatus(), null, 2) }],
    }),
  );

  if (uiEnabled) {
    server.registerResource("shiplogue-panel", panelUri,
      { title: "Shiplogue panel", mimeType: "text/html;profile=mcp-app" },
      async () => ({
        contents: [{
          uri: panelUri,
          mimeType: "text/html;profile=mcp-app",
          text: fs.readFileSync(path.join(__dirname, "panel.html"), "utf8"),
        }],
      }),
    );

  }

  server.registerPrompt(
    "shiplogue-daily",
    {
      title: "Write today's Shiplogue stand-up",
      description:
        "Use the host model to write the stand-up from local activity, then save it.",
      argsSchema: z.object({
        detail: detailSchema.optional(),
        tone: toneSchema.optional(),
      }),
    },
    ({ detail, tone }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: dailyPromptInstructions(detail ?? "standard", tone ?? "neutral"),
          },
        },
      ],
    }),
  );

  return server;
}
