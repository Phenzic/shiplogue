import { lookup, outputLabels } from "./i18n";
import type { DetailLevel } from "./gather/activity";
import type { StandupContext } from "./types";

// A working tree has no reliable author or date. Keep these drafts factual,
// even with no model installed. Never include hunks or claim a delivery.
const messages = {
  en: { intro: "Current workspace status", pending: "Files with uncommitted changes", unknown: "No information recorded" },
  fr: { intro: "État actuel de l’espace de travail", pending: "Fichiers avec des modifications non validées", unknown: "Aucune information enregistrée" },
  es: { intro: "Estado actual del espacio de trabajo", pending: "Archivos con cambios sin confirmar", unknown: "Sin información registrada" },
  de: { intro: "Aktueller Stand des Arbeitsbereichs", pending: "Dateien mit nicht eingecheckten Änderungen", unknown: "Keine Angaben erfasst" },
  pt: { intro: "Estado atual do espaço de trabalho", pending: "Arquivos com alterações não confirmadas", unknown: "Sem informações registradas" },
  zh: { intro: "当前工作区状态", pending: "尚未提交的文件数", unknown: "暂无记录" },
  ja: { intro: "ワークスペースの現在の状態", pending: "未コミットの変更があるファイル数", unknown: "記録なし" },
};

export function pendingDraft(ctx: StandupContext, language: string, detail: DetailLevel): string | undefined {
  const files = ctx.uncommittedFiles;
  if (!files?.length || ctx.commits.length || ctx.github.length || ctx.cursorPrompts.length) return;
  const labels = outputLabels(language);
  const t = (key: keyof typeof messages.en) => lookup(language, messages, key);
  const limit = detail === "elaborate" ? 24 : detail === "standard" ? 12 : 6;
  // Omit unusual path names rather than creating Markdown, mentions or links.
  const safe = files.filter(file => /^[\p{L}\p{M}\p{N} ._+\/-]{1,180}$/u.test(file));
  // Interleave directories so concise reports cover more than the first folder.
  const groups = new Map<string, string[]>();
  for (const path of safe) {
    const folder = path.slice(0, path.lastIndexOf("/"));
    if (!groups.has(folder)) groups.set(folder, []);
    groups.get(folder)!.push(path);
  }
  const shown: string[] = [];
  for (let i = 0; shown.length < Math.min(limit, safe.length); i++) {
    for (const paths of groups.values()) {
      if (paths[i]) shown.push(paths[i]);
      if (shown.length === limit) break;
    }
  }
  const rest = files.length - shown.length;
  return [
    t("intro"), "",
    `**${labels.yesterday}**`, ctx.previousStandup?.markdown.trim() || "- " + t("unknown"), "",
    `**${labels.today}**`, `- ${t("pending")} (${files.length})`,
    ...shown.map(file => "  - `" + file + "`"),
    ...(rest ? [`  - … (+${rest})`] : []), "",
    `**${labels.next}**`, "- " + t("unknown"), "",
    `**${labels.blockers}**`, "- " + t("unknown"),
  ].join("\n");
}
