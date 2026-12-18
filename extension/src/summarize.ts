import { t } from "./locale";
import { pendingDraft } from "./core/pending";
import { localizeDraft, sectionLabels } from "./core/i18n";
import { cfg } from "./config";
import { StandupContext } from "./types";
import { enforceSublists, limitSectionBullets } from "./format";
import { normalizeSectionHeadings, localizeDocument, parseStandupDocument, renderStandupCopy, type StandupDocument } from "./standupDocument";
import { scoreStandupDocument, type StandupQuality } from "./standupQuality";
import { getFormatSections } from "./formatProfile";
import { verifyClaims, Verification } from "./grounding";
import { BudgetReport, ContextBudgetError, trimForBudget } from "./model/budget";
import { buildPrompt as buildPromptCore, DETAIL_LEVELS } from "./core/prompt";
import { resolveBackend } from "./model/registry";
import { BackendMeta } from "./model/types";

// Re-exported for compatibility: tests and the e2e suite import OllamaError
// from here, while the implementation lives with the backend.
export { OllamaError } from "./model/ollama";

// The extension adapter supplies the current settings; core/prompt stays pure
// so the agent can build the same prompt from its own skill/CLI options.
function buildPrompt(ctx: StandupContext): string {
  return buildPromptCore(ctx, { detail: cfg().detail, tone: cfg().tone, outputLanguage: cfg().outputLanguage });
}

// Run the same checks on each candidate. Never pair repaired Markdown with
// an earlier document, since the preview and sync code prefer that document.
function assess(text: string, ctx: StandupContext) {
  let formatted = normalizeSectionHeadings(enforceSublists(text));
  if (!ctx.previousStandup?.markdown.trim()) {
    const yesterday = new Set(sectionLabels("yesterday").map(label => label.toLowerCase()));
    const lines = formatted.split("\n");
    const start = lines.findIndex(line => yesterday.has(line.trim().match(/^\*\*(.+?)\*\*$/)?.[1].toLowerCase() ?? ""));
    if (start >= 0) {
      let end = start + 1;
      while (end < lines.length && !/^(?:\*\*.+\*\*|### .+)$/.test(lines[end].trim())) end++;
      lines.splice(start + 1, end - start - 1, "- None", "");
      formatted = lines.join("\n").trimEnd();
    }
  }
  const verification = verifyClaims(formatted, ctx);
  const document = parseStandupDocument(verification.cleanDraft);
  const quality: StandupQuality = document
    ? scoreStandupDocument(document, ctx)
    : { score: 0, issues: ["Use the required theme format: ### Theme title [tag] under Today."] };
  return { verification, document, quality };
}

export interface GenerateResult {
  text: string;
  // Human-readable notes about deterministic post-processing (e.g. grounding
  // removals) — surfaced in the panel status line.
  warnings: string[];
  pendingOnly?: boolean;
  // File-only snapshots do not invoke a model.
  backend?: BackendMeta;
  verification?: Verification;
  contextReport?: BudgetReport;
  document?: StandupDocument;
  quality?: StandupQuality;
}

export async function generateStandup(
  ctx: StandupContext,
  signal?: AbortSignal,
  options: { section?: string } = {},
): Promise<GenerateResult> {
  const c = cfg();
  const pending = pendingDraft(ctx, c.outputLanguage, c.detail);
  if (pending) return { text: pending, warnings: [], pendingOnly: true };

  const level = DETAIL_LEVELS[c.detail] ?? DETAIL_LEVELS.concise;
  const budget = c.modelContextTokens > 0 ? c.modelContextTokens - level.predict - 256 : 0;
  if (c.modelContextTokens > 0 && budget <= 0) {
    throw new ContextBudgetError(0, budget);
  }
  const planned = budget > 0 ? trimForBudget(ctx, buildPrompt, budget) : undefined;
  const prompt = planned?.prompt ?? buildPrompt(ctx);

  // Resolve once per run: a backend switch mid-generation would produce a
  // draft whose label doesn't match its source.
  const backend = await resolveBackend();
  const first = await backend.generate({
    prompt,
    temperature: level.temperature,
    maxTokens: level.predict,
    signal,
  });
  let meta = first.meta;
  let { verification, document, quality } = assess(first.text, ctx);

  // One editorial repair pass, driven by the exact failures. If the model
  // cannot produce the richer format, keep the old flat formatter as fallback.
  if (document && !verification.needsReview && quality.score < 90) {
    const repairPrompt = [
      prompt,
      "",
      "Your previous draft:",
      verification.cleanDraft,
      "",
      "Fix these editorial problems:",
      ...quality.issues.map((issue) => `- ${issue}`),
      "Keep the same Yesterday / Today / Next / Blockers structure. Return only the stand-up.",
    ].join("\n");
    try {
      const repaired = await backend.generate({
        prompt: repairPrompt,
        temperature: level.temperature,
        maxTokens: level.predict,
        signal,
      });
      const candidate = assess(repaired.text, ctx);
      if (candidate.document && !candidate.verification.needsReview && candidate.quality.score >= quality.score) {
        ({ verification, document, quality } = candidate);
        meta = repaired.meta;
      }
    } catch (e: any) {
      if (e?.name === "AbortError" || signal?.aborted) {
        throw e;
      }
      /* keep the first draft if the repair call fails */
    }
  }

  // R6 repair pass: only when unsupported completion/person/date claims remain.
  // Paths/numbers/URLs are already removed deterministically above.
  if (verification.needsReview) {
    const unsupported = verification.violations
      .filter((v) => v.kind === "completion" || v.kind === "person" || v.kind === "date")
      .map((v) => v.text);
    const repairPrompt = [
      prompt,
      "",
      "Your previous draft:",
      verification.cleanDraft,
      "",
      `These claims are not supported by the activity: ${[...new Set(unsupported)].join(", ")}.`,
      "Rewrite the stand-up using ONLY facts supported by the activity. Remove or soften those claims; do not invent replacements. Keep the same template.",
      "Output only the stand-up, nothing else.",
    ].join("\n");
    try {
      const repaired = await backend.generate({
        prompt: repairPrompt,
        temperature: level.temperature,
        maxTokens: level.predict,
        signal,
      });
      const revised = assess(repaired.text, ctx);
      if (revised.verification.cleanDraft.trim() && !revised.verification.needsReview) {
        ({ verification, document, quality } = revised);
        meta = repaired.meta;
      }
    } catch (e: any) {
      if (e?.name === "AbortError" || signal?.aborted) {
        throw e;
      }
      /* keep the first draft if the repair call fails */
    }
  }

  const warnings =
    verification.removed.length > 0
      ? [t("⚠ Removed {0} unverifiable mention(s): {1}", verification.removed.length, [...new Set(verification.removed)].join(", "))]
      : [];
  const unsupported = verification.violations.filter((v) => v.kind === "completion").length;
  if (verification.needsReview && unsupported > 0) {
    warnings.push(t("⚠ {0} completion claim(s) need review before sending", unsupported));
  }
  if (planned && planned.report.dropped.commits + planned.report.dropped.prompts + planned.report.dropped.github + planned.report.dropped.touches + planned.report.dropped.uncommitted > 0) {
    warnings.push(
      `Context trimmed to ${planned.report.estimated}/${planned.report.budget} tokens: dropped ${planned.report.dropped.commits} commits, ${planned.report.dropped.prompts} prompts, ${planned.report.dropped.github} GitHub items, ${planned.report.dropped.touches + planned.report.dropped.uncommitted} files.`,
    );
  }
  const yesterdayLabel =
    getFormatSections().find((section) => section.key === "yesterday")?.label ?? "Yesterday";
  if (document) document = localizeDocument(document, c.outputLanguage);
  const finalText = document
    ? renderStandupCopy(document, options.section)
    : localizeDraft(limitSectionBullets(verification.cleanDraft, [yesterdayLabel, ...sectionLabels("yesterday")], 4), c.outputLanguage);
  return {
    text: finalText,
    warnings,
    backend: meta,
    verification,
    contextReport: planned?.report,
    ...(document ? { document } : {}),
    ...(quality ? { quality } : {}),
  };
}
