import { supportedLocale, lookup } from "./core";

const messages = { fr: {
  "⚠ Removed {0} unverifiable mention(s): {1}": "⚠ Mentions invérifiables supprimées ({0}) — {1}",
  "⚠ {0} completion claim(s) need review before sending": "⚠ Travaux annoncés comme terminés à vérifier avant envoi ({0})",
  "Synced activity: {0} accepted, {1} duplicates.": "Activité synchronisée. Éléments acceptés : {0}, doublons : {1}.",
  "Draft: {0}.": "Brouillon : {0}.",
  "revision {0}": "révision {0}",
  "not synced": "non synchronisé",
  "Posted {0}; delivery {1} {2}.": "Publication du {0}, livraison {1} {2}.",
  "Project: {0} ({1})": "Projet : {0} ({1})",
  "Targets: {0}": "Destinations : {0}",
  "Shiplogue agent v{0} (schema v{1})": "Agent Shiplogue v{0} (schéma v{1})",
  "Workspace: {0} [{1}]": "Espace de travail : {0} [{1}]",
  "Events today: {0} · git commits (24h): {1}": "Événements du jour : {0} · commits Git (24 h) : {1}",
  "Capture: prompts {0}, file reads {1}, retention {2}d": "Collecte des requêtes : {0}, lecture des fichiers : {1}, conservation : {2} j",
  "Hooks: {0}": "Déclencheurs : {0}",
  "on": "activé",
  "off": "désactivé",
  "Cloud project key: {0} · auto-sync: {1}": "Clé de projet cloud : {0} · synchronisation automatique : {1}",
  "configured": "configurée",
  "not configured": "non configurée",
  "Latest draft: {0}": "Dernier brouillon : {0}",
  "Store: {0}": "Stockage : {0}",
  "Agent home: {0}": "Dossier de l’agent : {0}",
  "Initialized Shiplogue agent in {0}": "Agent Shiplogue initialisé dans {0}",
  "Events: {0}": "Événements : {0}",
  "Next: {0}": "Suite : {0}",
  "Updated": "Modifié",
  "No change": "Aucun changement",
  "{0} {1} hooks: {2}": "{0}, déclencheurs {1} : {2}",
  "Backup: {0}": "Sauvegarde : {0}",
  "save requires --file <path> or Markdown on stdin": "save nécessite --file <chemin> ou du Markdown sur l’entrée standard",
  "No drafts saved yet.": "Aucun brouillon enregistré.",
  "Shiplogue project key: ": "Clé de projet Shiplogue : ",
  "No project key provided.": "Clé de projet manquante.",
  "Cloud project key saved locally.": "Clé de projet cloud enregistrée localement.",
  "Cloud project key removed.": "Clé de projet cloud supprimée.",
  "No local draft found.": "Aucun brouillon local.",
  "Unknown command: {0}": "Commande inconnue : {0}",
  "Available: ": "Commandes disponibles : ",
  "Usage: ": "Utilisation : ",
  "# Shiplogue activity": "# Activité Shiplogue",
  "## Agent activity stats": "## Statistiques de l’agent",
  "## How to use this": "## Mode d’emploi",
  "Write the stand-up in your own voice using the shiplogue-daily prompt/skill.": "Rédigez le point dans votre style avec les instructions de shiplogue-daily.",
  "Use only the activity above. Then call save_standup with the finished Markdown.": "Utilisez uniquement l’activité ci-dessus. Appelez ensuite save_standup avec le Markdown final.",
  "A Shiplogue Cloud project key is only needed for cloud sync/posting, not for this local draft.": "La clé de projet Shiplogue Cloud sert uniquement à synchroniser ou publier en ligne.",
  "save_standup requires markdown": "save_standup nécessite du Markdown",
  "Cloud auto-sync failed: {0}. The local draft is saved.": "Échec de la synchronisation automatique ({0}). Le brouillon local est enregistré.",
  "Cloud auto-sync: synced {0}.": "Synchronisation automatique effectuée le {0}.",
  "Cloud key configured; manual sync is available.": "Clé configurée. Synchronisation manuelle disponible.",
  "Cloud sync is optional; no project key is configured.": "Synchronisation facultative. Aucune clé configurée.",
  "Saved Shiplogue draft for {0} (revision {1}); {2}/100 editorial score.": "Brouillon du {0} enregistré (révision {1}). Note de rédaction de {2}/100.",
  "Editorial suggestions:": "Suggestions de rédaction",
  "Show these suggestions to the user. Do not rewrite and save again automatically.": "Présentez ces suggestions à l’utilisateur sans réécrire ni enregistrer automatiquement.",
  "No local draft found. Run shiplogue standup or save_standup first.": "Aucun brouillon local. Lancez d’abord shiplogue standup ou save_standup.",
  "revise_standup requires markdown or an existing draft": "revise_standup nécessite du Markdown ou un brouillon existant",
  "workspace: {0}": "espace de travail : {0}",
  "window: {0} → {1}": "période : {0} → {1}",
  "events: {0} · sessions: {1} · prompts: {2} · responses: {3}": "événements : {0} · sessions : {1} · requêtes : {2} · réponses : {3}",
  "tools: {0} · shells: {1} · file edits: {2} · file reads: {3}": "outils : {0} · terminaux : {1} · modifications : {2} · lectures : {3}",
  "files touched: {0} · commits: {1} ({2} files) · uncommitted: {3}": "fichiers touchés : {0} · commits : {1} ({2} fichiers) · hors commit : {3}",
  "github: {0} PRs · {1} issues": "GitHub : {0} PR · {1} tickets",
  "tokens: {0} in / {1} out / {2} total": "jetons : {0} en entrée / {1} en sortie / {2} au total",
  "none": "aucun"
} };

export function agentLocale(): string {
  const env = process.env;
  const choice = env.SHIPLOGUE_INTERFACE_LANGUAGE;
  return supportedLocale(choice === "auto" ? env.LC_ALL || env.LC_MESSAGES || env.LANG : choice, messages);
}

export function t(key: string, ...args: (string | number)[]): string {
  return lookup(agentLocale(), messages, key).replace(/\{(\d+)\}/g, (match, i) => String(args[i] ?? match));
}
