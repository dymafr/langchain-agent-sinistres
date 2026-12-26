// La passerelle : elle sert la console, appelle votre agent et envoie ses événements à l'écran, un par ligne.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { randomUUID } from "node:crypto";
import { Command, InMemoryStore, MemorySaver } from "@langchain/langgraph";
import { creerAdaptateur, creerSuivi, MODES, type CalculerCout } from "./adaptateur.ts";
import type { Dossier, Evenement } from "./evenements.ts";
import { expliquer } from "./erreurs.ts";
import { decrireAgent } from "./description.ts";

const RACINE = join(import.meta.dirname, "../..");
const PORT = Number(process.env.PORT ?? 3000);
const TYPES: Record<string, string> = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

const lireJson = async (chemin: string) => JSON.parse(await readFile(join(RACINE, chemin), "utf8"));
const dossiers: Dossier[] = await lireJson("donnees/dossiers.json");
const plans = await lireJson("donnees/plans.json");
const { version } = await lireJson("package.json");
const demarrage = Date.now();

// La persistance vient d'ici : votre agent la reçoit s'il est construit par une fonction creerAgent(persistance).
const persistance = { checkpointer: new MemorySaver(), store: new InMemoryStore() };
const SANS_AGENT = "src/agent.ts n'exporte pas encore de constante agent.";
const { agent, erreur: erreurAgent } = await chargerAgent();
const description = await decrireAgent(agent);
const calculerCout = await chargerCout();
const contexteDe = await chargerContexte();
const reglagesDeTrace = await chargerTraces();
const ouvrirFil = await chargerConversations();
/** Les gestionnaires, dès que src/contexte.ts existe. Un menu de la console remplace ici la connexion, et la console trie elle-même la liste des dossiers. En production, l'identité vient de la session vérifiée par votre serveur, et il n'envoie que les dossiers de cette personne. */
const gestionnaires: { identifiant: string; nom: string; dossiers: string[] }[] = contexteDe ? await lireJson("donnees/compagnie/gestionnaires.json") : [];

async function chargerAgent(): Promise<{ agent: any; erreur?: string }> {
  try {
    const module = await import(process.env.FICHIER_AGENT ?? "../agent.ts");
    return { agent: module.creerAgent ? await module.creerAgent(persistance) : module.agent };
  } catch (erreur) {
    console.error(erreur);
    return { agent: null, erreur: expliquer(erreur) };
  }
}

/** La console affiche un coût dès que src/tarifs.ts existe et exporte calculerCout. */
async function chargerCout(): Promise<CalculerCout | undefined> {
  const fichier = join(RACINE, "src/tarifs.ts");
  return existsSync(fichier) ? (await import(fichier)).calculerCout : undefined;
}

/** Ce que l'agent sait du gestionnaire connecté : src/contexte.ts exporte contexteDe(identifiant). */
async function chargerContexte(): Promise<((identifiant: string) => Promise<unknown>) | undefined> {
  const fichier = join(RACINE, "src/contexte.ts");
  return existsSync(fichier) ? (await import(fichier)).contexteDe : undefined;
}

/** Les étiquettes du suivi : src/traces.ts exporte reglagesDeTrace(dossier, contexte). */
async function chargerTraces(): Promise<((dossier: string, contexte: any) => Record<string, any>) | undefined> {
  const fichier = join(RACINE, "src/traces.ts");
  return existsSync(fichier) ? (await import(fichier)).reglagesDeTrace : undefined;
}

/** Le fil de chaque gestionnaire : src/conversations.ts exporte ouvrir(armoire, gestionnaire, conversation). */
async function chargerConversations(): Promise<((gestionnaire: string, conversation: string) => Promise<string>) | undefined> {
  if (!existsSync(join(RACINE, "src/conversations.ts"))) return undefined;
  const [{ ouvrir }, { armoire }] = await Promise.all([import(join(RACINE, "src/conversations.ts")), import(join(RACINE, "src/preferences.ts"))]);
  return (gestionnaire, conversation) => ouvrir(armoire, gestionnaire, conversation);
}

/** Ce que votre agent reçoit : la déclaration de l'assuré, puis vos messages. */
const presenter = (d: Dossier) => `Dossier ${d.id}, ${d.titre.toLowerCase()}.\nDéclaré par : ${d.assure}, ${d.lieu}.\nDate du sinistre : ${d.date}.\n\nDéclaration : « ${d.declaration} »`;

/** La réponse du gestionnaire, dans la forme attendue par ce qui a arrêté l'agent. */
function construireReprise({ decision, montant, interruption }: any) {
  if (!interruption.arguments) return { decision, montant };
  if (decision === "edit") return { decisions: [{ type: "edit", editedAction: { name: interruption.action, args: { ...interruption.arguments, montant } } }] };
  return { decisions: [decision === "reject" ? { type: "reject", message: "Refusé par le gestionnaire." } : { type: "approve" }] };
}

/** Lit le flux de l'agent, et envoie chaque événement à la console, avec son heure en millisecondes depuis le départ. */
async function executer(entree: unknown, conversation: string, context: unknown, trace: Record<string, any>, ecrire: (e: Evenement & { t: number }) => void, signal: AbortSignal) {
  const depart = performance.now();
  const envoyer = (e: Evenement) => ecrire({ t: Math.round(performance.now() - depart), ...e });
  if (!agent) return envoyer({ type: "execution.fin", statut: "erreur", erreur: erreurAgent ?? SANS_AGENT });
  envoyer({ type: "execution.debut" });
  try {
    const traduire = creerAdaptateur(description?.etapes);
    const flux = await agent.stream(entree, {
      ...trace,
      configurable: { thread_id: conversation },
      ...(context !== undefined && { context }),
      streamMode: [...MODES],
      subgraphs: true,
      callbacks: [creerSuivi(envoyer, calculerCout), ...(trace.callbacks ?? [])],
      signal,
    });
    let enAttente = false;
    for await (const [espace, mode, morceau] of flux) {
      for (const evenement of traduire(espace, mode, morceau)) {
        enAttente ||= evenement.type === "interruption";
        envoyer(evenement);
      }
    }
    if (!enAttente) envoyer({ type: "execution.fin", statut: "termine" });
  } catch (erreur) {
    if (signal.aborted) return;
    console.error(erreur);
    envoyer({ type: "execution.fin", statut: "erreur", erreur: expliquer(erreur) });
  }
}

async function repondre(requete: IncomingMessage, reponse: ServerResponse) {
  const { pathname } = new URL(requete.url ?? "/", "http://localhost");
  if (requete.method === "GET" && pathname === "/api/console") {
    return envoyerJson(reponse, 200, { version, demarrage, dossiers: dossiers.map((d) => ({ ...d, message: presenter(d) })), plans, gestionnaires, agent: description, erreurAgent: agent ? undefined : erreurAgent ?? SANS_AGENT });
  }
  if (requete.method === "POST" && pathname.startsWith("/api/")) {
    const corps = await lireCorps(requete);
    const dossier = dossiers.find((d) => d.id === corps?.dossierId);
    if (!dossier) return envoyerJson(reponse, 404, { erreur: "Dossier inconnu." });
    const gestionnaire = gestionnaires.find((g) => g.identifiant === (corps.gestionnaire ?? gestionnaires[0]?.identifiant));
    if (gestionnaires.length && !gestionnaire?.dossiers.includes(dossier.id)) return envoyerJson(reponse, 404, { erreur: "Dossier inconnu." }); // la même réponse : elle ne dit pas que le dossier existe
    const contexte = gestionnaire && await contexteDe!(gestionnaire.identifiant);
    const conversation = corps.conversation ?? randomUUID();
    let entree: unknown;
    if (pathname === "/api/lancer") entree = { messages: [{ role: "user", content: presenter(dossier) }] };
    else if (pathname === "/api/message" && corps.texte) entree = { messages: [{ role: "user", content: String(corps.texte) }] };
    else if (pathname === "/api/reponse" && corps.interruption) entree = new Command({ resume: construireReprise(corps) });
    else return envoyerJson(reponse, 400, { erreur: "Demande incomplète." });

    const arret = new AbortController();
    reponse.on("close", () => arret.abort());
    reponse.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-cache", "x-conversation": conversation });
    if (pathname === "/api/reponse") {
      const date = new Date().toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
      reponse.write(`${JSON.stringify({ t: 0, type: "reponse", interruptionId: corps.interruption.interruptionId, decision: corps.decision, montant: corps.montant, date })}
`);
    }
    const fil = gestionnaire && ouvrirFil ? await ouvrirFil(gestionnaire.identifiant, conversation) : conversation;
    await executer(entree, fil, contexte, contexte && reglagesDeTrace ? reglagesDeTrace(dossier.id, contexte) : {}, (e) => void reponse.write(`${JSON.stringify(e)}\n`), arret.signal);
    return void reponse.end();
  }
  if (requete.method === "GET") return servirFichier(pathname, reponse);
  envoyerJson(reponse, 405, { erreur: "Méthode refusée." });
}

async function servirFichier(chemin: string, reponse: ServerResponse) {
  const relatif = normalize(chemin === "/" ? "/index.html" : decodeURIComponent(chemin));
  try {
    const contenu = await readFile(join(RACINE, "console", relatif));
    const type = TYPES[extname(relatif)] ?? "application/octet-stream";
    reponse.writeHead(200, { "content-type": type.startsWith("text") ? `${type}; charset=utf-8` : type, "cache-control": "no-cache" }).end(contenu);
  } catch {
    envoyerJson(reponse, 404, { erreur: "Fichier introuvable." });
  }
}

async function lireCorps(requete: IncomingMessage): Promise<any> {
  let texte = "";
  for await (const morceau of requete) {
    texte += morceau;
    if (texte.length > 100_000) return null;
  }
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}

const envoyerJson = (reponse: ServerResponse, statut: number, corps: unknown) =>
  void reponse.writeHead(statut, { "content-type": "application/json; charset=utf-8" }).end(JSON.stringify(corps));

createServer((requete, reponse) => {
  repondre(requete, reponse).catch((erreur) => {
    console.error(erreur);
    if (!reponse.headersSent) envoyerJson(reponse, 500, { erreur: "Erreur interne." });
    else reponse.end();
  });
}).on("error", (erreur: NodeJS.ErrnoException) => {
  console.error(erreur.code === "EADDRINUSE" ? `Le port ${PORT} est déjà pris. Ajoutez PORT=3001 dans .env, puis relancez.` : erreur);
  process.exit(1);
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Console sinistres : http://localhost:${PORT}`);
  console.log(agent ? "Agent chargé depuis src/agent.ts." : erreurAgent ?? SANS_AGENT);
});
