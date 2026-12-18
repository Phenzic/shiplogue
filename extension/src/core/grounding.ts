import { StandupContext } from "./types";
import { sectionLabels } from "./i18n";
import { verifyGrounding } from "./format";

export type ClaimKind = "path" | "number" | "url" | "completion" | "person" | "date";

export interface GroundingViolation {
  kind: ClaimKind;
  text: string;
}

export interface Verification {
  cleanDraft: string;
  removed: string[];
  violations: GroundingViolation[];
  checkedClaims: number;
  needsReview: boolean;
}

const COMPLETION =
  /(?<!\p{L})(?:merged|shipped|released|deployed|fixed|added|completed|launched|implemented|resolved|finished|delivered|(?:fusionné|livré|déployé|corrigé|ajouté|terminé|publié|implémenté|résolu)e?s?|fusioné|publiqué|desplegué|corregí|añadí|completé|veröffentlicht|bereitgestellt|behoben|hinzugefügt|abgeschlossen|integrei|publiquei|implantei|corrigi|adicionei|concluí)(?!\p{L})|已(?:合并|发布|部署|修复|添加|完成)|(?:マージ|リリース|デプロイ|修正|追加|完了)しました/iu;
const URLISH = /https?:\/\/[^\s)]+/g;
const HANDLE = /(?:^|[^\w])@([A-Za-z0-9_][A-Za-z0-9_-]*)/g;
const WITH_PERSON = /\b(?:with|paired with|avec|con|mit|com)\s+([A-Z][a-z]{2,})\b/g;
const DATEISH = /\b(20\d{2}|Q[1-4]|v?\d+\.\d+)\b/g;
const PERSON_STOP = new Set(["React", "Slack", "Code", "GitHub", "Docker", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]);

// Grounding v2 (first slice): keep the deterministic path/number gate and add
// URL + completion checks. URLs not present in the activity are removed
// deterministically. Unsupported completion verbs are not silently rewritten;
// they are surfaced as needsReview so the panel can warn before copying.
export function verifyClaims(draft: string, ctx: StandupContext): Verification {
  const base = verifyGrounding(draft, ctx);
  const activityText = [
    ...ctx.commits.map((c) => `${c.subject}\n${c.body}\n${c.files.join("\n")}`),
    ...ctx.github.map((g) => `${g.title}\n${g.url}\n#${g.number}`),
    ...ctx.cursorPrompts.map((p) => p.text),
    ...ctx.touches.map((t) => t.file),
  ].join("\n");

  const violations: GroundingViolation[] = [];
  for (const text of base.removed) {
    violations.push({ kind: text.startsWith("#") ? "number" : "path", text });
  }

  const removed = [...base.removed];
  const lines: string[] = [];
  let checkedClaims = 0;

  const yesterday = new Set(sectionLabels("yesterday").map(s => s.toLowerCase()));
  let inYesterday = false;
  for (const line of base.cleanDraft.split("\n")) {
    // Check the headline and theme sentences too. They are usually plain
    // prose, even though the final copy renderer turns them into bullets.
    const heading = line.trim().match(/^(?:\*\*(.+?)\*\*|## (.+))$/);
    if (heading) inYesterday = yesterday.has((heading[1] ?? heading[2]).toLowerCase());
    if (!line.trim() || heading) {
      lines.push(line);
      continue;
    }
    if (/^\s*- /.test(line)) checkedClaims++;
    if (/<(?:\d+-\d+ |one sentence|optional |theme title|blockers,)[^>]*>/i.test(line)) {
      removed.push(line.trim());
      continue;
    }
    let rewritten = line;
    let changed = false;

    for (const m of line.matchAll(URLISH)) {
      const url = m[0].replace(/[.,;:]+$/, "");
      if (!activityText.includes(url)) {
        violations.push({ kind: "url", text: url });
        removed.push(url);
        rewritten = rewritten.split(url).join("");
        changed = true;
      }
    }

    const isInferred = /^\s*- (?:\(inferred\)|\*\(inferred\)\*)/i.test(rewritten);
    if (!isInferred) {
      const hasEvidence = inYesterday
        ? Boolean(ctx.previousStandup?.markdown.trim())
        : ctx.commits.length > 0 || ctx.github.length > 0;
      if (!hasEvidence) {
        const verb = rewritten.match(COMPLETION);
        if (verb) {
          violations.push({ kind: "completion", text: rewritten.trim() });
        }
      }

      for (const m of rewritten.matchAll(HANDLE)) {
        const name = m[1];
        if (!activityText.includes(`@${name}`) && !activityText.includes(name)) {
          violations.push({ kind: "person", text: `@${name}` });
        }
      }
      for (const m of rewritten.matchAll(WITH_PERSON)) {
        const name = m[1];
        if (!PERSON_STOP.has(name) && !activityText.toLowerCase().includes(name.toLowerCase())) {
          violations.push({ kind: "person", text: name });
        }
      }
      if (COMPLETION.test(rewritten)) {
        for (const m of rewritten.matchAll(DATEISH)) {
          const token = m[0];
          if (!activityText.includes(token)) {
            violations.push({ kind: "date", text: token });
          }
        }
      }
    }

    if (!changed) {
      lines.push(line);
      continue;
    }

    const indent = line.match(/^\s*/)?.[0] ?? "";
    rewritten = indent + rewritten.trimStart().replace(/\s{2,}/g, " ").replace(/\s+([.,:)])/g, "$1").trimEnd();
    const body = rewritten.replace(/^\s*- /, "").trim();
    if (body.split(/\s+/).filter(Boolean).length >= 3) {
      lines.push(rewritten);
    }
  }

  const cleanDraft = lines.join("\n").replace(/\n{3,}/g, "\n\n");
  return {
    cleanDraft,
    removed,
    violations,
    checkedClaims,
    needsReview: violations.some(
      (v) => v.kind === "completion" || v.kind === "person" || v.kind === "date",
    ),
  };
}
