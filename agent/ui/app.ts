import { App } from "@modelcontextprotocol/ext-apps";

type DraftStats = {
  sessions: number; prompts: number; toolCalls: number; commits: number; filesTouched: number;
  tokens: { input: number; output: number; total: number; costUsd: number };
  models: Array<{ model: string; sessions: number; total: number; costUsd: number }>;
  sources: Record<string, number>;
};
type DraftSummary = { date: string; revision: number; source?: string; stats?: DraftStats; quality?: { score: number } };
type Draft = DraftSummary & { markdown: string; plainText: string; cloud: { configured: boolean; autoSync: boolean } };

const translations: Record<string, string> = {
  "Sync failed": "Échec de la synchronisation",
  "Latest draft": "Dernier brouillon",
  "Daily stand-up": "Point quotidien",
  "Verified": "Vérifié",
  "Draft": "Brouillon",
  "History": "Historique",
  "Loading…": "Chargement…",
  "Loading draft…": "Chargement du brouillon…",
  "Copy": "Copier",
  "Regenerate": "Régénérer",
  "Sync to Cloud": "Synchroniser",
  "Draft history": "Historique des brouillons",
  "Select a draft.": "Sélectionnez un brouillon.",
  "Agent run": "Exécution de l’agent",
  "Models used": "Modèles utilisés",
  "Cloud not connected": "Cloud déconnecté",
  "Connect a Shiplogue project to sync drafts.": "Connectez un projet Shiplogue pour synchroniser les brouillons.",
  "Set Cloud key": "Définir la clé",
  "Sync now": "Synchroniser",
  "Auto-sync after save": "Synchronisation automatique après enregistrement",
  "Only when Cloud is connected": "Si le cloud est connecté",
  "Captured": "Sources",
  "Connect Shiplogue Cloud": "Connecter Shiplogue Cloud",
  "Paste your Shiplogue project key. It is stored locally by the agent and never sent to the model.": "Collez la clé du projet Shiplogue. L’agent la conserve localement sans la transmettre au modèle.",
  "Local storage only · mode 0600 · never in the repo or plugin files": "Stockage local uniquement · mode 0600 · hors du dépôt et des extensions",
  "Cancel": "Annuler",
  "Save key": "Enregistrer",
  "Search drafts...": "Rechercher…",
  "Toggle auto-sync": "Activer ou désactiver la synchronisation automatique",
  "Cloud connected": "Cloud connecté",
  "Draft saved locally · Cloud sync optional": "Enregistré localement · Synchronisation facultative",
  "Tool calls": "Appels d’outils",
  "Prompts": "Requêtes",
  "Files changed": "Fichiers modifiés",
  "Tokens": "Jetons",
  "Estimated cost": "Coût estimé",
  "No stats yet.": "Pas encore de statistiques.",
  "No model data.": "Aucune donnée sur les modèles.",
  "none": "aucun",
  "no stats": "aucune statistique",
  "No drafts yet.": "Aucun brouillon.",
  "Synced": "Synchronisé",
  "Syncing…": "Synchronisation…",
  "Tool failed": "Échec de l’outil",
  "editorial score": "note de rédaction",
  "revision": "révision",
  "Could not load Shiplogue": "Échec du chargement de Shiplogue"
};
const tr = (key: string) => document.documentElement.lang.startsWith("fr") ? translations[key] || key : key;

// Translate only the initial static markup, before inserting any draft content.
const nodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (nodes.nextNode()) {
  const node = nodes.currentNode;
  if (node.parentElement?.tagName === "SCRIPT") continue;
  const value = node.textContent?.trim();
  if (value && translations[value]) node.textContent = node.textContent!.replace(value, tr(value));
}
for (const attr of ["placeholder", "aria-label"]) {
  document.querySelectorAll(`[${attr}]`).forEach(el => el.setAttribute(attr, tr(el.getAttribute(attr)!)));
}

const app = new App({ name: "Shiplogue", version: "1.0.0" });
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
let history: DraftSummary[] = [];
let selected: Draft | undefined;
let cloud = { configured: false, autoSync: false };

async function tool<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const result = await app.callServerTool({ name, arguments: args });
  if (result.isError) throw new Error(result.content?.find((item) => item.type === "text")?.text ?? tr("Tool failed"));
  if (result.structuredContent) return result.structuredContent as T;
  const text = result.content?.find((item) => item.type === "text")?.text ?? "";
  return JSON.parse(text) as T;
}
function esc(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));
}
function md(value: string): string {
  const lines = value.split("\n");
  const out: string[] = [];
  let list = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { if (list) { out.push("</ul>"); list = false; } continue; }
    const section = line.match(/^\*\*(.+?)\*\*$/);
    if (section) { if (list) { out.push("</ul>"); list = false; } out.push(`<div class="section">${esc(section[1])}</div>`); continue; }
    const theme = line.match(/^###\s+(.+?)(?:\s+\[([^\]]+)\])?$/);
    if (theme) { if (list) { out.push("</ul>"); list = false; } out.push(`<h3>${esc(theme[1])}${theme[2] ? ` <span class="tag">${esc(theme[2])}</span>` : ""}</h3>`); continue; }
    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      if (!list) { out.push("<ul>"); list = true; }
      const text = bullet[1].replace(/^\(inferred\)\s*/i, '<span class="inferred">inferred</span>');
      out.push(`<li>${esc(text).replace(/&lt;span class=&quot;inferred&quot;&gt;inferred&lt;\/span&gt;/, '<span class="inferred">inferred</span>')}</li>`);
      continue;
    }
    if (list) { out.push("</ul>"); list = false; }
    out.push(`<p>${esc(line)}</p>`);
  }
  if (list) out.push("</ul>");
  return out.join("");
}
function renderStats(draft?: Draft) {
  const stats = draft?.stats;
  $("metaCount").textContent = draft ? `${draft.stats?.commits ?? 0} commits` : "—";
  $("metaSessions").textContent = draft?.stats ? `· ${draft.stats.sessions} sessions` : "";
  $("stats").innerHTML = stats ? [
    ["Sessions", stats.sessions], [tr("Prompts"), stats.prompts], [tr("Tool calls"), stats.toolCalls],
    ["Commits", stats.commits], [tr("Files changed"), stats.filesTouched],
    [tr("Tokens"), `${Math.round((stats.tokens.input + stats.tokens.output) / 100) / 10}k`],
  ].map(([label, value]) => `<div class="kv"><span>${esc(String(label))}</span><b>${value}</b></div>`).join("") + `<div class="cost"><span>${esc(tr("Estimated cost"))}</span><b>$${stats.tokens.costUsd.toFixed(2)}</b></div>` : `<div class="empty">${esc(tr("No stats yet."))}</div>`;
  $("models").innerHTML = stats?.models?.length ? `<div class="models">${stats.models.map((model) => `<div class="model"><i></i><b>${esc(model.model)}</b><span>${model.sessions} sessions · ${Math.round(model.total / 100) / 10}k tok · $${model.costUsd.toFixed(2)}</span></div>`).join("")}</div>` : `<div class="empty">${esc(tr("No model data."))}</div>`;
  $("sources").textContent = stats ? Object.keys(stats.sources).join(" · ") || tr("none") : "—";
}
function renderCloud() {
  $("cloudLabel").textContent = cloud.configured ? tr("Cloud connected") : tr("Cloud not connected");
  $("cloudSub").textContent = cloud.configured ? tr("Draft saved locally · Cloud sync optional") : tr("Connect a Shiplogue project to sync drafts.");
  $("autoSync").classList.toggle("on", cloud.autoSync);
  $("syncSideBtn").classList.toggle("hidden", !cloud.configured);
}
function renderDraft(draft: Draft) {
  selected = draft;
  $("draft").innerHTML = md(draft.markdown);
  $("verifyText").textContent = `${draft.quality?.score ?? "—"}/100 ${tr("editorial score")}`;
  $("verifySub").textContent = `${draft.date} · ${tr("revision")} ${draft.revision}`;
  renderStats(draft);
}
function renderHistory() {
  const query = $<HTMLInputElement>("search").value.toLowerCase();
  const items = history.filter((item) => item.date.includes(query));
  $("historyList").innerHTML = items.map((item) => `<div class="hist-item ${selected?.date === item.date ? "on" : ""}" data-date="${item.date}"><div class="d">${item.date}</div><div class="m">${item.source ?? "agent"} · ${item.stats ? `${Math.round((item.stats.tokens.input + item.stats.tokens.output) / 100) / 10}k tok · $${item.stats.tokens.costUsd.toFixed(2)}` : tr("no stats")}</div></div>`).join("") || `<div class="empty">${esc(tr("No drafts yet."))}</div>`;
  document.querySelectorAll<HTMLElement>(".hist-item").forEach((el) => el.addEventListener("click", async () => {
    const date = el.dataset.date!;
    await selectDraft(date); renderHistory();
  }));
}
async function selectDraft(date?: string) {
  const draft = await tool<Draft>("get_draft", date ? { date } : {});
  renderDraft(draft);
  $("historyTitle").textContent = date ? `${tr("Draft")} · ${date}` : tr("Latest draft");
  $("historySub").textContent = `${draft.source ?? "agent"} · ${tr("revision")} ${draft.revision}`;
  $("historyDraft").innerHTML = md(draft.markdown);
}
async function refresh() {
  history = await tool<DraftSummary[]>("list_drafts");
  cloud = await tool<{ configured: boolean; autoSync: boolean }>("get_cloud_status");
  renderCloud();
  if (!selected && history[0]) await selectDraft(history[0].date);
  renderHistory();
}
async function toggleAuto() {
  cloud.autoSync = !cloud.autoSync;
  await tool("set_auto_sync", { enabled: cloud.autoSync });
  renderCloud();
}
async function syncDraft() {
  if (!selected) return;
  $("syncBtn").textContent = tr("Syncing…");
  try { await tool("sync_standup", { date: selected.date }); $("syncBtn").textContent = tr("Synced"); setTimeout(() => $("syncBtn").textContent = tr("Sync to Cloud"), 1800); }
  catch { $("syncBtn").textContent = tr("Sync failed"); }
}
function modal(open: boolean) { $("cloudModal").classList.toggle("on", open); }
$("tabDraft").addEventListener("click", () => { $("viewDraft").classList.remove("hidden"); $("viewHistory").classList.add("hidden"); $("tabDraft").classList.add("active"); $("tabHistory").classList.remove("active"); });
$("tabHistory").addEventListener("click", () => { $("viewDraft").classList.add("hidden"); $("viewHistory").classList.remove("hidden"); $("tabHistory").classList.add("active"); $("tabDraft").classList.remove("active"); });
$("setKeyBtn").addEventListener("click", () => modal(true));
$("cancelKey").addEventListener("click", () => modal(false));
$("saveKey").addEventListener("click", async () => {
  const key = $<HTMLInputElement>("keyInput").value.trim(); if (!key) return;
  await tool("set_cloud_key", { key }); $<HTMLInputElement>("keyInput").value = ""; modal(false); cloud = await tool("get_cloud_status"); renderCloud();
});
$("autoSync").addEventListener("click", () => void toggleAuto());
$("syncBtn").addEventListener("click", () => void syncDraft());
$("historySync").addEventListener("click", () => void syncDraft());
$("historyCopy").addEventListener("click", () => navigator.clipboard?.writeText(selected?.markdown ?? ""));
$("copyBtn").addEventListener("click", () => navigator.clipboard?.writeText(selected?.markdown ?? ""));
$("search").addEventListener("input", renderHistory);

app.ontoolresult = () => void refresh().catch(() => {});
app.connect().then(refresh).catch((error) => { $("draft").textContent = `${tr("Could not load Shiplogue")}: ${error instanceof Error ? error.message : String(error)}`; });
