import { t } from "../locale";
import { outputInstruction, localizeDocument, localizeDraft } from "../core";
// MCP tool implementations. The primary flow is agent-authored: the host model
// calls get_activity, writes the stand-up, then calls save_standup. No model
// provider or API key is needed for that path.
import * as fs from "fs";
import {
  buildInstructions,
  buildReferences,
  contextToText,
  enforceSublists,
  limitSectionBullets,
  parseStandupDocument,
  renderStandupDocument,
  scoreStandupDocument,
  toPlainText,
  verifyClaims,
  type DetailLevel,
  type Tone,
} from "../core";
import { configFile } from "../hooks/install";
import type { HookAgent } from "../hooks/normalize";
import { gatherActivity, type ActivityStats } from "../activity";
import { currentAgentStatus } from "../status";
import {
  finalizeDraft,
  latestDraftDate,
  loadDraft,
  listDrafts,
  reviseSection,
  saveDraft,
} from "../drafts/store";
import { dayKey } from "../events/store";
import { loadConfig, writeConfig } from "../config";
import { projectKey, cloudStatus as fetchCloudStatus, syncStandup } from "../cloud";

export interface GetActivityInput {
  lookbackHours?: number;
  repoPath?: string;
  includeGitHub?: boolean;
  includeIdePrompts?: boolean;
  detail?: DetailLevel;
}

export interface SaveStandupInput {
  markdown: string;
  date?: string;
  source?: string;
  lookbackHours?: number;
  repoPath?: string;
  /** Preserve an existing draft's stats instead of the re-gathered ones. */
  stats?: ActivityStats;
}

export interface RenderStandupInput {
  markdown?: string;
  date?: string;
}

export interface ReviseStandupInput {
  markdown?: string;
  section: "yesterday" | "today" | "next" | "blockers";
  text: string;
  mode?: "replace" | "append";
  date?: string;
  repoPath?: string;
}

function sanitizeDate(value: string | undefined): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

function statsText(stats: ActivityStats): string {
  return [
    t("workspace: {0}", stats.workspaceRoot),
    t("window: {0} → {1}", stats.since, stats.until),
    t("events: {0} · sessions: {1} · prompts: {2} · responses: {3}", stats.events, stats.sessions, stats.prompts, stats.responses),
    t("tools: {0} · shells: {1} · file edits: {2} · file reads: {3}", stats.toolCalls, stats.shells, stats.fileEdits, stats.fileReads),
    t("files touched: {0} · commits: {1} ({2} files) · uncommitted: {3}", stats.filesTouched, stats.commits, stats.commitFiles, stats.uncommittedFiles),
    `diff: +${stats.diff.additions} / -${stats.diff.deletions}`,
    t("github: {0} PRs · {1} issues", stats.github.prs, stats.github.issues),
    t("tokens: {0} in / {1} out / {2} total", stats.tokens.input, stats.tokens.output, stats.tokens.total) +
      (stats.tokens.costUsd ? ` · est. $${stats.tokens.costUsd.toFixed(4)}` : ""),
    `sources: ${
      Object.entries(stats.bySource)
        .map(([source, count]) => `${source}=${count}`)
        .join(", ") || t("none")
    }`,
    ...(stats.models.length
      ? [`models: ${stats.models.map((model) => `${model.model} (${model.sessions} sessions, ${model.total} tokens, $${model.costUsd.toFixed(4)})`).join(", ")}`]
      : []),
  ].join("\n");
}

export async function getActivity(input: GetActivityInput = {}) {
  const detail = input.detail ?? "standard";
  const result = await gatherActivity({
    lookbackHours: input.lookbackHours,
    repoPath: input.repoPath,
    includeGitHub: input.includeGitHub,
    includeIdePrompts: input.includeIdePrompts,
  });
  const text = [
    t("# Shiplogue activity"),
    "",
    contextToText(result.context, detail),
    "",
    t("## Agent activity stats"),
    statsText(result.stats),
    "",
    t("## How to use this"),
    outputInstruction(process.env.SHIPLOGUE_OUTPUT_LANGUAGE),
    t("Write the stand-up in your own voice using the shiplogue-daily prompt/skill."),
    t("Use only the activity above. Then call save_standup with the finished Markdown."),
    t("A Shiplogue Cloud project key is only needed for cloud sync/posting, not for this local draft."),
  ].join("\n");
  return { text, stats: result.stats, context: result.context };
}

export async function saveStandup(input: SaveStandupInput) {
  if (!input.markdown || !input.markdown.trim()) {
    throw new Error(t("save_standup requires markdown"));
  }
  const result = await gatherActivity({
    lookbackHours: input.lookbackHours,
    repoPath: input.repoPath,
    includeGitHub: true,
  });
  const final = finalizeDraft(input.markdown, result.context);
  const date = sanitizeDate(input.date) ?? dayKey(new Date());
  const stats = input.stats ?? result.stats;
  const draft = saveDraft(final.markdown, {
    date,
    source: input.source ?? "agent",
    warnings: final.warnings,
    quality: final.quality,
    plainText: final.plainText,
    stats,
    workspaceRoot: stats.workspaceRoot,
  });
  const cloudAttempted = Boolean(loadConfig().autoSync && projectKey());
  let cloudError: string | undefined;
  if (cloudAttempted) {
    try {
      const synced = await syncStandup(date);
      const draftResult = synced.draft as { skipped?: unknown } | null;
      if (draftResult && typeof draftResult === "object" && "skipped" in draftResult) {
        throw new Error(String(draftResult.skipped));
      }
    } catch (error) {
      cloudError = (error as Error).message;
    }
  }
  const cloudNote = cloudAttempted
    ? cloudError
      ? t("Cloud auto-sync failed: {0}. The local draft is saved.", cloudError)
      : t("Cloud auto-sync: synced {0}.", date)
    : projectKey()
      ? t("Cloud key configured; manual sync is available.")
      : t("Cloud sync is optional; no project key is configured.");
  const text = [
    t("Saved Shiplogue draft for {0} (revision {1}); {2}/100 editorial score.", date, draft.revision, final.quality.score),
    draft.markdown,
    ...(final.warnings.length ? ["", ...final.warnings] : []),
    ...(final.quality.issues.length ? ["", t("Editorial suggestions:"), ...final.quality.issues.map((issue) => `- ${issue}`)] : []),
    ...(final.quality.issues.length
      ? ["", t("Show these suggestions to the user. Do not rewrite and save again automatically.")]
      : []),
    "",
    cloudNote,
  ].join("\n");
  return {
    text,
    draft,
    final,
    stats: stats satisfies ActivityStats,
    cloud: {
      attempted: cloudAttempted,
      synced: cloudAttempted && !cloudError,
      ...(cloudError ? { error: cloudError } : {}),
    },
  };
}

export function renderStandup(input: RenderStandupInput = {}) {
  const date = sanitizeDate(input.date);
  if (input.markdown) {
    const formatted = enforceSublists(input.markdown);
    const document = parseStandupDocument(formatted);
    const language = process.env.SHIPLOGUE_OUTPUT_LANGUAGE;
    const markdown = document ? renderStandupDocument(localizeDocument(document, language)) : localizeDraft(formatted, language);
    return {
      markdown,
      plainText: toPlainText(markdown),
      path: undefined as string | undefined,
      revision: undefined as number | undefined,
    };
  }
  const draft = loadDraft(date);
  if (!draft) {
    throw new Error(t("No local draft found. Run shiplogue standup or save_standup first."));
  }
  return {
    markdown: draft.markdown,
    plainText: draft.plainText,
    path: `${draft.date}.md`,
    revision: draft.revision,
  };
}

export async function reviseStandup(input: ReviseStandupInput) {
  const existing = loadDraft(sanitizeDate(input.date));
  const base = input.markdown ?? existing?.markdown;
  if (!base) {
    throw new Error(t("revise_standup requires markdown or an existing draft"));
  }
  const revised = reviseSection(
    base,
    input.section,
    input.text,
    input.mode ?? "replace",
  );
  if (input.markdown) {
    // Caller supplied the text explicitly: do not reuse another draft's
    // workspace or stats for it. Ground where the caller says (repoPath),
    // or in the current workspace as save_standup normally does.
    return saveStandup({
      markdown: revised,
      date: input.date,
      source: "agent-revision",
      repoPath: input.repoPath,
    });
  }
  // Ground against the draft's original workspace, not wherever the
  // revision happens to run from, and keep the draft's stats. A legacy
  // draft with no recorded workspace must not silently fall back to cwd:
  // that would re-ground valid claims against the wrong repo.
  const workspaceRoot =
    input.repoPath ?? existing?.workspaceRoot ?? existing?.stats?.workspaceRoot;
  if (!workspaceRoot) {
    throw new Error(
      "revise_standup: this draft has no recorded workspace, so revising " +
        "would ground it against the current directory. Pass repoPath with " +
        "the draft's original workspace.",
    );
  }
  return saveStandup({
    markdown: revised,
    date: input.date,
    source: "agent-revision",
    repoPath: workspaceRoot,
    stats: existing?.stats,
  });
}


export function listDraftHistory(limit = 20) {
  return listDrafts(limit).map((draft) => ({
    date: draft.date,
    revision: draft.revision,
    updatedAt: draft.updatedAt,
    source: draft.source,
    backend: draft.backend,
    quality: draft.quality,
    stats: draft.stats
      ? {
          sessions: draft.stats.sessions,
          prompts: draft.stats.prompts,
          toolCalls: draft.stats.toolCalls,
          commits: draft.stats.commits,
          filesTouched: draft.stats.filesTouched,
          tokens: draft.stats.tokens,
          models: draft.stats.models,
          sources: draft.stats.bySource,
        }
      : undefined,
  }));
}

export function getDraft(date?: string) {
  const draft = loadDraft(sanitizeDate(date));
  if (!draft) throw new Error(t("No local draft found."));
  return {
    date: draft.date,
    revision: draft.revision,
    updatedAt: draft.updatedAt,
    source: draft.source,
    backend: draft.backend,
    quality: draft.quality,
    warnings: draft.warnings,
    stats: draft.stats,
    markdown: draft.markdown,
    plainText: draft.plainText,
    cloud: {
      configured: Boolean(projectKey()),
      autoSync: loadConfig().autoSync,
    },
  };
}

export async function getCloudStatus() {
  const configured = Boolean(projectKey());
  const autoSync = loadConfig().autoSync;
  if (!configured) return { configured, autoSync, status: null };
  try {
    return { configured, autoSync, status: await fetchCloudStatus() };
  } catch (error) {
    return { configured, autoSync, status: null, error: (error as Error).message };
  }
}

export async function syncStandupToCloud(date?: string) {
  const result = await syncStandup(sanitizeDate(date));
  const draft = result.draft as { skipped?: unknown } | null;
  if (draft && typeof draft === "object" && "skipped" in draft) {
    throw new Error(String(draft.skipped));
  }
  return { date: sanitizeDate(date) ?? dayKey(new Date()), ...result };
}

export function setAutoSync(enabled: boolean) {
  const config = writeConfig({ autoSync: enabled });
  return { autoSync: config.autoSync, configured: Boolean(projectKey()) };
}

export function setCloudKey(key: string) {
  const trimmed = key.trim();
  if (!trimmed) throw new Error("Cloud project key is empty.");
  writeConfig({ projectKey: trimmed });
  return { connected: true };
}

export function getAgentStatus() {
  return currentAgentStatus();
}

export function dailyPromptInstructions(detail: DetailLevel = "standard", tone: Tone = "neutral"): string {
  return buildInstructions({ detail, tone, outputLanguage: process.env.SHIPLOGUE_OUTPUT_LANGUAGE || "en" });
}

export function hooksInstalledStatus(home?: string) {
  const result: Record<string, boolean> = {};
  for (const agent of ["claude", "cursor", "codex"] as HookAgent[]) {
    try {
      const raw = fs.readFileSync(configFile(agent, home), "utf8");
      result[agent] = raw.includes(`hook ${agent} `);
    } catch {
      result[agent] = false;
    }
  }
  return result;
}

export { buildReferences, latestDraftDate, scoreStandupDocument, verifyClaims, limitSectionBullets };
