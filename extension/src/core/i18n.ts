import { BUILTIN_FORMAT, getFormatSections, type SectionKey } from "./formatProfile";

type Report = Record<SectionKey | "language" | "greeting" | "none" | "references" | "merged" | "closed", string>;
export const reports: Record<string, Report> = {
  en: { language: "English", yesterday: "Yesterday", today: "Today", next: "Next", blockers: "Blockers", greeting: "Hey team, here's what I worked on today:", none: "None", references: "References", merged: "Merged PR", closed: "Closed issue" },
  fr: { language: "French", yesterday: "Hier", today: "Aujourd’hui", next: "Prochaines étapes", blockers: "Blocages", greeting: "Bonjour à tous, voici mon travail du jour.", none: "Aucun", references: "Références", merged: "PR fusionnée", closed: "Ticket fermé" },
  es: { language: "Spanish", yesterday: "Ayer", today: "Hoy", next: "Próximos pasos", blockers: "Bloqueos", greeting: "Hola equipo, esto es lo que hice hoy.", none: "Ninguno", references: "Referencias", merged: "PR fusionada", closed: "Incidencia cerrada" },
  de: { language: "German", yesterday: "Gestern", today: "Heute", next: "Nächste Schritte", blockers: "Hindernisse", greeting: "Hallo zusammen, daran habe ich heute gearbeitet.", none: "Keine", references: "Verweise", merged: "Integrierter PR", closed: "Geschlossenes Ticket" },
  pt: { language: "Portuguese", yesterday: "Ontem", today: "Hoje", next: "Próximos passos", blockers: "Impedimentos", greeting: "Olá, equipe! Este é o resumo do meu dia.", none: "Nenhum", references: "Referências", merged: "PR integrado", closed: "Problema encerrado" },
  zh: { language: "Simplified Chinese", yesterday: "昨天", today: "今天", next: "下一步", blockers: "阻碍", greeting: "大家好，这是我今天的工作总结。", none: "无", references: "参考资料", merged: "已合并的 PR", closed: "已关闭的问题" },
  ja: { language: "Japanese", yesterday: "昨日", today: "今日", next: "次の予定", blockers: "課題", greeting: "皆さん、お疲れさまです。本日の作業報告です。", none: "なし", references: "参考資料", merged: "マージ済みの PR", closed: "解決済みの課題" },
};
reports["pt-BR"] = { ...reports.pt, language: "Brazilian Portuguese" };

export function localeChain(input?: string): string[] {
  try {
    const [tag] = Intl.getCanonicalLocales((input || "en").split(".")[0].replace(/_/g, "-"));
    return [...new Set([tag, tag.split("-")[0], "en"])];
  } catch {
    return ["en"];
  }
}

// Preserve regional date and number conventions when the base language exists.
export function supportedLocale(input: string | undefined, catalogs: object): string {
  const [tag] = localeChain(input);
  const base = tag.split("-")[0];
  return base === "en" || Object.prototype.hasOwnProperty.call(catalogs, tag) ||
    Object.prototype.hasOwnProperty.call(catalogs, base) ? tag : "en";
}

export function lookup(input: string | undefined, catalogs: Record<string, Record<string, string>>, key: string): string {
  for (const tag of localeChain(input)) {
    const value = catalogs[tag]?.[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return key;
}

export function report(input?: string): Report {
  return reports[localeChain(input).find(tag => reports[tag])!];
}

export function sectionLabels(key: SectionKey): string[] {
  return [...new Set([...Object.values(reports).map(r => r[key]),
    ...getFormatSections().filter(s => s.key === key).map(s => s.label)])];
}

export function outputLabels(input?: string) {
  const r = report(input);
  return Object.fromEntries(getFormatSections().map(({ key, label }) =>
    [key, BUILTIN_FORMAT.some(s => s.key === key && s.label === label) ? r[key] : label]
  )) as Record<SectionKey, string>;
}

export function outputInstruction(input?: string): string {
  const r = report(input);
  return `Write all original prose and theme titles in ${r.language}. Preserve technical identifiers, code, paths, URLs, [tags], the (inferred) marker and the exact template headings. Keep the literal greeting and None markers for formatting.`;
}

// Only translate structural tokens. Never replace words inside user content.
export function localizeDraft(text: string, input?: string): string {
  const r = report(input);
  if (r === reports.en) return text;
  const labels = outputLabels(input);
  return text.split("\n").map(line => {
    if (line === reports.en.greeting) return r.greeting;
    if (line === "- None") return "- " + r.none;
    for (const { key, label } of getFormatSections()) {
      if (line.trim() === "**" + label + "**") return "**" + labels[key] + "**";
    }
    return line;
  }).join("\n");
}
