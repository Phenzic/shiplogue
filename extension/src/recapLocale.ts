import { supportedLocale, lookup } from "./core/i18n";

const messages = {
  "fr": {
    "Weekly recap": "Bilan hebdomadaire",
    "Week at a glance": "La semaine en bref",
    "What I shipped": "Mes livraisons",
    "Carrying forward": "À poursuivre",
    "Blocked": "Blocage",
    "Sources": "Sources",
    "Workspace": "Espace de travail",
    "Compiled from": "D’après",
    "daily draft": "brouillon quotidien/brouillons quotidiens",
    "daily stand-up": "point quotidien/points quotidiens",
    "project": "projet/projets",
    "commit": "commit/commits",
    "file touched": "fichier modifié/fichiers modifiés",
    "merged PR": "PR fusionnée/PR fusionnées",
    "closed issue": "ticket fermé/tickets fermés",
    "GitHub item": "élément GitHub/éléments GitHub",
    "AI prompt": "requête IA/requêtes IA",
    "AI session": "session IA/sessions IA"
  },
  "es": {
    "Weekly recap": "Resumen semanal",
    "Week at a glance": "La semana en cifras",
    "What I shipped": "Mis entregas",
    "Carrying forward": "Pendientes",
    "Blocked": "Bloqueo",
    "Sources": "Fuentes",
    "Workspace": "Espacio de trabajo",
    "Compiled from": "A partir de",
    "daily draft": "borrador diario/borradores diarios",
    "daily stand-up": "informe diario/informes diarios",
    "project": "proyecto/proyectos",
    "commit": "commit/commits",
    "file touched": "archivo modificado/archivos modificados",
    "merged PR": "PR integrada/PR integradas",
    "closed issue": "incidencia cerrada/incidencias cerradas",
    "GitHub item": "elemento de GitHub/elementos de GitHub",
    "AI prompt": "consulta de IA/consultas de IA",
    "AI session": "sesión de IA/sesiones de IA"
  },
  "de": {
    "Weekly recap": "Wochenrückblick",
    "Week at a glance": "Die Woche im Überblick",
    "What I shipped": "Meine Ergebnisse",
    "Carrying forward": "Ausblick",
    "Blocked": "Blockiert",
    "Sources": "Quellen",
    "Workspace": "Arbeitsbereich",
    "Compiled from": "Erstellt aus",
    "daily draft": "Tagesentwurf/Tagesentwürfen",
    "daily stand-up": "Tagesbericht/Tagesberichte",
    "project": "Projekt/Projekte",
    "commit": "Commit/Commits",
    "file touched": "geänderte Datei/geänderte Dateien",
    "merged PR": "integrierter PR/integrierte PRs",
    "closed issue": "geschlossenes Ticket/geschlossene Tickets",
    "GitHub item": "GitHub-Eintrag/GitHub-Einträge",
    "AI prompt": "KI-Anfrage/KI-Anfragen",
    "AI session": "KI-Sitzung/KI-Sitzungen"
  },
  "pt": {
    "Weekly recap": "Resumo semanal",
    "Week at a glance": "A semana em números",
    "What I shipped": "Minhas entregas",
    "Carrying forward": "Pendências",
    "Blocked": "Bloqueio",
    "Sources": "Fontes",
    "Workspace": "Área de trabalho",
    "Compiled from": "Com base em",
    "daily draft": "rascunho diário/rascunhos diários",
    "daily stand-up": "relatório diário/relatórios diários",
    "project": "projeto/projetos",
    "commit": "commit/commits",
    "file touched": "arquivo alterado/arquivos alterados",
    "merged PR": "PR integrado/PRs integrados",
    "closed issue": "problema encerrado/problemas encerrados",
    "GitHub item": "item do GitHub/itens do GitHub",
    "AI prompt": "consulta de IA/consultas de IA",
    "AI session": "sessão de IA/sessões de IA"
  },
  "zh": {
    "Weekly recap": "每周总结",
    "Week at a glance": "本周概览",
    "What I shipped": "本周交付",
    "Carrying forward": "后续工作",
    "Blocked": "阻碍",
    "Sources": "来源",
    "Workspace": "工作区",
    "Compiled from": "汇总自",
    "daily draft": "份日报草稿",
    "daily stand-up": "份日报",
    "project": "个项目",
    "commit": "次提交",
    "file touched": "个修改的文件",
    "merged PR": "个已合并的 PR",
    "closed issue": "个已关闭的问题",
    "GitHub item": "个 GitHub 条目",
    "AI prompt": "条 AI 提示",
    "AI session": "次 AI 会话"
  },
  "ja": {
    "Weekly recap": "週間まとめ",
    "Week at a glance": "今週の概要",
    "What I shipped": "今週の成果",
    "Carrying forward": "来週への持ち越し",
    "Blocked": "課題",
    "Sources": "情報源",
    "Workspace": "ワークスペース",
    "Compiled from": "集計元",
    "daily draft": "件の日報下書き",
    "daily stand-up": "件の日報",
    "project": "件のプロジェクト",
    "commit": "件のコミット",
    "file touched": "件の変更ファイル",
    "merged PR": "件のマージ済み PR",
    "closed issue": "件の解決済み課題",
    "GitHub item": "件の GitHub 項目",
    "AI prompt": "件の AI プロンプト",
    "AI session": "件の AI セッション"
  }
};

export function recapLocale(language: string) {
  const locale = supportedLocale(language, messages);
  const t = (key: string) => lookup(locale, messages, key);
  const rules = new Intl.PluralRules(locale);
  const plural = (n: number, key: string) => {
    const [one, many] = t(key).split("/");
    if (one === key && !many) {
      const noun = key === "file touched" ? (n === 1 ? "file touched" : "files touched") : n === 1 ? key : key + "s";
      return n + " " + noun;
    }
    return n.toLocaleString(locale) + " " + (rules.select(n) === "one" ? one : many || one);
  };
  const date = (day: string) => locale === "en" ? day :
    new Date(day + "T00:00:00Z").toLocaleDateString(locale, { timeZone: "UTC", dateStyle: "medium" });
  return { t, plural, date, across: locale === "en" ? " across " : " · " };
}
