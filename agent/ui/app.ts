import { App } from "@modelcontextprotocol/ext-apps";

type DraftStats = {
  sessions: number; prompts: number; toolCalls: number; commits: number; filesTouched: number;
  tokens: { input: number; output: number; total: number; costUsd: number };
  models: Array<{ model: string; sessions: number; total: number; costUsd: number }>;
  sources: Record<string, number>;
};
type DraftSummary = { date: string; revision: number; source?: string; stats?: DraftStats; quality?: { score: number } };
type Draft = DraftSummary & { markdown: string; plainText: string; cloud: { configured: boolean; autoSync: boolean } };

const app = new App({ name: "Shiplogue", version: "1.0.0" });
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
let history: DraftSummary[] = [];
let selected: Draft | undefined;
let cloud = { configured: false, autoSync: false };

async function tool<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const result = await app.callServerTool({ name, arguments: args });
  if (result.isError) throw new Error(result.content?.find((item) => item.type === "text")?.text ?? "Tool failed");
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
    ["Sessions", stats.sessions], ["Prompts", stats.prompts], ["Tool calls", stats.toolCalls],
    ["Commits", stats.commits], ["Files changed", stats.filesTouched],
    ["Tokens", `${Math.round((stats.tokens.input + stats.tokens.output) / 100) / 10}k`],
  ].map(([label, value]) => `<div class="kv"><span>${label}</span><b>${value}</b></div>`).join("") + `<div class="cost"><span>Estimated cost</span><b>$${stats.tokens.costUsd.toFixed(2)}</b></div>` : `<div class="empty">No stats yet.</div>`;
  $("models").innerHTML = stats?.models?.length ? `<div class="models">${stats.models.map((model) => `<div class="model"><i></i><b>${esc(model.model)}</b><span>${model.sessions} sessions · ${Math.round(model.total / 100) / 10}k tok · $${model.costUsd.toFixed(2)}</span></div>`).join("")}</div>` : `<div class="empty">No model data.</div>`;
  $("sources").textContent = stats ? Object.keys(stats.sources).join(" · ") || "none" : "—";
}
function renderCloud() {
  $("cloudLabel").textContent = cloud.configured ? "Cloud connected" : "Cloud not connected";
  $("cloudSub").textContent = cloud.configured ? "Draft saved locally · Cloud sync optional" : "Connect a Shiplogue project to sync drafts.";
  $("autoSync").classList.toggle("on", cloud.autoSync);
  $("syncSideBtn").classList.toggle("hidden", !cloud.configured);
}
function renderDraft(draft: Draft) {
  selected = draft;
  $("draft").innerHTML = md(draft.markdown);
  $("verifyText").textContent = `${draft.quality?.score ?? "—"}/100 editorial score`;
  $("verifySub").textContent = `${draft.date} · revision ${draft.revision}`;
  renderStats(draft);
}
function renderHistory() {
  const query = $<HTMLInputElement>("search").value.toLowerCase();
  const items = history.filter((item) => item.date.includes(query));
  $("historyList").innerHTML = items.map((item) => `<div class="hist-item ${selected?.date === item.date ? "on" : ""}" data-date="${item.date}"><div class="d">${item.date}</div><div class="m">${item.source ?? "agent"} · ${item.stats ? `${Math.round((item.stats.tokens.input + item.stats.tokens.output) / 100) / 10}k tok · $${item.stats.tokens.costUsd.toFixed(2)}` : "no stats"}</div></div>`).join("") || `<div class="empty">No drafts yet.</div>`;
  document.querySelectorAll<HTMLElement>(".hist-item").forEach((el) => el.addEventListener("click", async () => {
    const date = el.dataset.date!;
    await selectDraft(date); renderHistory();
  }));
}
async function selectDraft(date?: string) {
  const draft = await tool<Draft>("get_draft", date ? { date } : {});
  renderDraft(draft);
  $("historyTitle").textContent = date ? `Draft · ${date}` : "Latest draft";
  $("historySub").textContent = `${draft.source ?? "agent"} · revision ${draft.revision}`;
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
  $("syncBtn").textContent = "Syncing…";
  try { await tool("sync_standup", { date: selected.date }); $("syncBtn").textContent = "Synced"; setTimeout(() => $("syncBtn").textContent = "Sync to Cloud", 1800); }
  catch { $("syncBtn").textContent = "Sync failed"; }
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
app.connect().then(refresh).catch((error) => { $("draft").textContent = `Could not load Shiplogue: ${error instanceof Error ? error.message : String(error)}`; });
