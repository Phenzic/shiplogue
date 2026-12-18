import { reports, sectionLabels, report, outputLabels } from "./i18n";
import { getFormatSections, type SectionKey } from "./formatProfile";

export const STANDUP_TAGS = [
  "feature",
  "fix",
  "debug",
  "security",
  "docs",
  "refactor",
  "test",
  "performance",
  "chore",
] as const;

export type StandupTag = (typeof STANDUP_TAGS)[number];

export type StandupTheme = {
  title: string;
  tag: StandupTag;
  tags?: StandupTag[];
  summary: string;
  details: string[];
  files: string[];
};

export type StandupDocument = {
  greeting: string;
  headline: string;
  labels?: Partial<Record<SectionKey, string>>;
  yesterday: string[];
  today: StandupTheme[];
  next: string[];
  blockers: string[];
};

const TAGS = new Set<string>(STANDUP_TAGS);
const PATH = /[\w@][\w.\/-]*\.\w{1,6}/;

function clean(value: string): string {
  return value.replace(/\s+/g, " ").replace(/\*\*/g, "").trim();
}

function tagOf(raw: string): StandupTag {
  const value = raw.trim().toLowerCase().replace(/[`"'[\]]/g, "");
  if (value === "feat") return "feature";
  if (value === "bug") return "fix";
  if (value === "perf") return "performance";
  return TAGS.has(value) ? (value as StandupTag) : "chore";
}

function isFile(value: string): boolean {
  return PATH.test(value) && !/\s/.test(value) && !/^https?:\/\//i.test(value);
}

/**
 * Convert Markdown ATX section headings (`## Yesterday`, `### Today`) into the
 * canonical bold form (`**Yesterday**`). Theme headings such as `### Feature`
 * are not section labels and are left alone.
 */
export function normalizeSectionHeadings(markdown: string): string {
  const labels = new Set(
    getFormatSections().flatMap(s => sectionLabels(s.key).map(label => label.trim().toLowerCase())),
  );
  return markdown
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => {
      const match = line.match(/^(#{2,3})\s+(.+?)\s*$/);
      if (!match) return line;
      const label = match[2].trim();
      return labels.has(label.toLowerCase()) ? `**${label}**` : line;
    })
    .join("\n");
}

/**
 * Parse the theme-first Markdown contract into the canonical document.
 * Returns undefined when the model used the old flat format, so callers can
 * keep the previous formatter as a compatibility fallback.
 */
export function parseStandupDocument(markdown: string): StandupDocument | undefined {
  const lines = normalizeSectionHeadings(markdown).split("\n");
  const labels = new Map<string, SectionKey>();
  for (const section of getFormatSections()) {
    for (const label of sectionLabels(section.key)) labels.set(label.toLowerCase(), section.key);
  }

  for (const s of getFormatSections()) labels.set(s.label.toLowerCase(), s.key);
  // Some local models start with tagged workstreams and omit Today entirely.
  // Only recover a missing section when the other headings establish the format.
  const headings = lines.map(line => labels.get(line.trim().match(/^\*\*(.+?)\*\*$/)?.[1].toLowerCase() ?? ""));
  if (!headings.includes("today") && headings.includes("yesterday") && headings.includes("next")) {
    const firstTheme = lines.findIndex(line => /^###\s+.+\s+\[[^\]]+\]\s*$/.test(line));
    if (firstTheme >= 0 && firstTheme < headings.findIndex(Boolean)) {
      const today = getFormatSections().find(s => s.key === "today")!;
      lines.splice(firstTheme, 0, `**${today.label}**`);
    }
  }
  let greeting = "";
  let section: SectionKey | undefined;
  let headlineParts: string[] = [];
  let currentTheme: StandupTheme | undefined;
  const doc: StandupDocument = {
    greeting: "",
    headline: "",
    labels: Object.fromEntries(
      getFormatSections().map((section) => [section.key, section.label]),
    ) as Partial<Record<SectionKey, string>>,
    yesterday: [],
    today: [],
    next: [],
    blockers: [],
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const heading = line.trim().match(/^\*\*(.+?)\*\*$/);
    if (heading) {
      const key = labels.get(heading[1].trim().toLowerCase());
      if (key) {
        section = key;
        doc.labels![key] = heading[1].trim();
        currentTheme = undefined;
        continue;
      }
    }

    if (!section) {
      const text = line.trim();
      if (!text) continue;
      // Theme-first headers before Today are malformed model output, not a
      // headline. Never leak them into copied Markdown.
      if (/^#{1,6}\s+/.test(text)) continue;
      if (!greeting && (/^hey team\b/i.test(text) || Object.values(reports).some(r => r.greeting === text))) {
        greeting = text;
      } else {
        headlineParts.push(text);
      }
      continue;
    }

    if (section === "today") {
      const theme = line.trim().match(/^###\s+(.+?)((?:\s+\[[^\]]+\])*)\s*$/);
      if (theme) {
        let title = clean(theme[1]);
        let parsedTags = [...theme[2].matchAll(/\[([^\]]+)\]/g)].map((match) => tagOf(match[1]));
        // Models often emit "### feat: commit subject" without a bracket tag.
        const prefix = title.match(/^(feat|feature|fix|bug|docs|refactor|test|security|debug|chore|perf|performance):\s*(.+)$/i);
        if (prefix) {
          const mapped = tagOf(prefix[1]);
          title = clean(prefix[2]);
          parsedTags = [mapped, ...parsedTags.filter((tag) => tag !== mapped)];
        }
        // Some models emit the tag as the heading ("### feature [chore]").
        // Prefer that explicit tag instead of defaulting everything to chore.
        const titleTag = title.toLowerCase();
        const titleIsTag =
          TAGS.has(titleTag) &&
          (parsedTags.length === 0 || (parsedTags.length === 1 && parsedTags[0] === "chore"));
        const tags = titleIsTag
          ? [titleTag as StandupTag, ...parsedTags.filter((tag) => tag !== titleTag)]
          : parsedTags;
        currentTheme = {
          title: title || "Update",
          tag: tags[0] ?? "chore",
          ...(tags.length > 1 ? { tags } : {}),
          summary: "",
          details: [],
          files: [],
        };
        doc.today.push(currentTheme);
        continue;
      }
      if (!currentTheme) continue;

      const sub = line.match(/^\s{2,}[-*•]\s+(.+)$/);
      if (sub) {
        const text = clean(sub[1]);
        if (!text) continue;
        if (isFile(text)) currentTheme.files.push(text);
        else currentTheme.details.push(text);
        continue;
      }
      const bullet = line.match(/^[-*•]\s+(.+)$/);
      if (bullet) {
        const text = clean(bullet[1]);
        const files = text.match(/^files?:\s*(.+)$/i);
        if (files) {
          for (const file of files[1].split(/,\s*/).map((value) => value.trim()).filter(Boolean)) {
            currentTheme.files.push(file);
          }
          continue;
        }
        if (!currentTheme.summary) currentTheme.summary = text;
        else currentTheme.details.push(text);
        continue;
      }
      if (line.trim() && !currentTheme.summary) {
        currentTheme.summary = clean(line);
      }
      continue;
    }

    if (section === "yesterday" || section === "next" || section === "blockers") {
      const bullet = line.match(/^[-*•]\s+(.+)$/);
      if (!bullet) continue;
      const text = clean(bullet[1]);
      if (text) doc[section].push(text);
    }
  }

  doc.greeting = greeting || "Hey team, here's what I worked on today:";
  doc.headline = clean(headlineParts.join(" "));
  if (doc.today.length === 0) return undefined;
  if (doc.today.some((theme) => !theme.title || !theme.summary)) return undefined;
  return doc;
}

/** Render the clean story Markdown. File/detail metadata stays in the document. */
function topFolder(file: string): string | undefined {
  const parts = file.replace(/\\/g, "/").replace(/^\.\//, "").split("/").filter(Boolean);
  if (parts.length < 2) return undefined;
  const first = parts[0];
  if ((first === "src" || first === "packages") && parts[2]) return parts[1];
  return first;
}

function themeSection(theme: StandupTheme, fallback?: string): string | undefined {
  const folders = [...new Set(theme.files.map(topFolder).filter((value): value is string => Boolean(value)))];
  if (folders.length === 1) return folders[0];
  return fallback;
}

/** Copy-friendly rendering: Today is grouped by major folder/section. */
export function renderStandupCopy(doc: StandupDocument, fallbackSection?: string): string {
  const sections = getFormatSections();
  const label = (key: SectionKey, fallback: string) =>
    doc.labels?.[key] ?? sections.find((section) => section.key === key)?.label ?? fallback;
  const lines: string[] = [doc.greeting, "", doc.headline, ""];
  lines.push(`**${label("yesterday", "Yesterday")}**`);
  for (const item of doc.yesterday.length ? doc.yesterday : ["None"]) lines.push(`- ${item}`);
  lines.push("");
  const themes = doc.today.filter((theme) => !/^no activity yet$/i.test(theme.title.trim()));
  if (themes.length > 0) {
    lines.push(`**${label("today", "Today")}**`);
    const groups = new Map<string, StandupTheme[]>();
    for (const theme of themes) {
      const section = themeSection(theme, fallbackSection) ?? "";
      groups.set(section, [...(groups.get(section) ?? []), theme]);
    }
    for (const [section, items] of groups) {
      if (section) lines.push(`### ${section}`);
      for (const theme of items) {
        const tags = (theme.tags?.length ? theme.tags : [theme.tag]).filter(Boolean);
        const suffix = tags.map((tag) => ` [${tag}]`).join("");
        lines.push(`- ${theme.summary}${suffix}`);
        for (const detail of theme.details) lines.push(`  - ${detail}`);
      }
    }
    lines.push("");
  }
  lines.push(`**${label("next", "Next")}**`);
  for (const item of doc.next.length ? doc.next : ["None"]) lines.push(`- ${item}`);
  lines.push("");
  lines.push(`**${label("blockers", "Blockers")}**`);
  for (const item of doc.blockers.length ? doc.blockers : ["None"]) lines.push(`- ${item}`);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd();
}

export function renderStandupDocument(doc: StandupDocument): string {
  const sections = getFormatSections();
  const label = (key: SectionKey, fallback: string) =>
    doc.labels?.[key] ?? sections.find((section) => section.key === key)?.label ?? fallback;

  const lines: string[] = [doc.greeting, "", doc.headline, ""];
  lines.push(`**${label("yesterday", "Yesterday")}**`);
  for (const item of doc.yesterday) lines.push(`- ${item}`);
  lines.push("");
  lines.push(`**${label("today", "Today")}**`);
  lines.push("");
  for (const theme of doc.today) {
    lines.push(`### ${theme.title} [${theme.tag}]`);
    lines.push(theme.summary);
    lines.push("");
  }
  lines.push(`**${label("next", "Next")}**`);
  for (const item of doc.next.length ? doc.next : ["None"]) lines.push(`- ${item}`);
  lines.push("");
  lines.push(`**${label("blockers", "Blockers")}**`);
  for (const item of doc.blockers.length ? doc.blockers : ["None"]) lines.push(`- ${item}`);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd();
}

export function localizeDocument(doc: StandupDocument, language?: string): StandupDocument {
  const r = report(language);
  const items = (values: string[]) => (values.length ? values : ["None"])
    .map(value => value === "None" ? r.none : value);
  if (r === reports.en) return doc;
  return {
    ...doc, labels: outputLabels(language),
    greeting: doc.greeting === reports.en.greeting ? r.greeting : doc.greeting,
    yesterday: items(doc.yesterday), next: items(doc.next), blockers: items(doc.blockers),
  };
}
