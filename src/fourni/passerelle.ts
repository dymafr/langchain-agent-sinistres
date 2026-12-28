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
import { creerSuiviDistant, relire } from "./distant.ts";
import { decrireAgent } from "./description.ts";
import { CHOIX_LIBRE, lireSession, ouvrirSession } from "./connexion.ts";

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
/** Agent Server, dès que AGENT_SERVER_URL est dans .env : l'agent tourne alors là-bas, et src/serveur.ts lui parle. */
const serveur = process.env.AGENT_SERVER_URL ? await import(join(RACINE, "src/serveur.ts")) : undefined;
/** Les gestionnaires, dès que src/contexte.ts existe. Sans Agent Server, un menu de la console remplace la connexion. Avec lui, l'identité vient de la session (connexion.ts), et la passerelle n'envoie que les dossiers de cette personne. */
/** Les avis des gestionnaires, dès que src/avis.ts existe : il exporte AVIS et garder(jeton, auteur, dossier, fil, avis). */
const avis = serveur && existsSync(join(RACINE, "src/avis.ts")) ? await import(join(RACINE, "src/avis.ts")) : undefined;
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

type Ecrire = (e: Evenement & { t: number }) => void;

/** La même exécution, sur Agent Server. L'écran peut se fermer : là-bas, l'agent finit. */
async function executerLaBas(dossier: string, demande: object, conversation: string, jeton: string, ecrire: Ecrire, ferme: AbortSignal) {
  const depart = performance.now();
  const envoyer = (e: Evenement) => ferme.aborted || ecrire({ t: Math.round(performance.now() - depart), ...e });
  envoyer({ type: "execution.debut" });
  try {
    const traduire = creerAdaptateur(description?.etapes), suivre = creerSuiviDistant(calculerCout);
    let enAttente = false;
    for await (const [espace, mode, donnees] of serveur.suivre(serveur.clientDe(jeton), conversation, dossier, demande)) {
      if (ferme.aborted) return; // plus personne ne lit : le serveur, lui, continue
      if ((mode as string) === "metadata") envoyer({ type: "execution.numero", execution: (donnees as any).run_id });
      for (const evenement of [...suivre(mode, donnees), ...traduire(espace, mode, relire(mode, donnees))]) {
        enAttente ||= evenement.type === "interruption";
        envoyer(evenement);
      }
    }
    if (!enAttente) envoyer({ type: "execution.fin", statut: "termine" });
  } catch (erreur) {
    console.error(erreur);
    const absent = (erreur as any)?.cause?.code === "ECONNREFUSED" || /ECONNREFUSED|fetch failed/i.test(String(erreur));
    envoyer({ type: "execution.fin", statut: "erreur", erreur: absent ? "Agent Server ne répond pas : lancez npm run serveur." : expliquer(erreur) });
  }
}

/** Ce qui s'est dit sur le dernier fil d'un dossier : la console le montre à l'ouverture. */
async function relireFil(dossier: string, jeton: string) {
  const fil = await serveur.retrouver(serveur.clientDe(jeton), dossier);
  if (!fil) return null;
  const messages = (fil.values?.messages ?? []).flatMap((m: any) => {
    const texte = typeof m.content === "string" ? m.content : (m.content ?? []).map((b: any) => b.text ?? "").join("");
    return texte && ["human", "ai"].includes(m.type) ? [{ auteur: m.type === "human" ? "vous" : "agent", id: m.id, texte }] : [];
  });
  const traduire = creerAdaptateur();
  const attentes = Object.values<any>(fil.interrupts ?? {}).flat().flatMap((i) => traduire([], "updates", { __interrupt__: [i] }));
  return { conversation: fil.thread_id, statut: fil.status, messages, attentes };
}

/** Lit le flux de l'agent, et envoie chaque événement à la console, avec son heure en millisecondes depuis le départ. */
async function executer(entree: unknown, conversation: string, context: unknown, trace: Record<string, any>, ecrire: Ecrire, signal: AbortSignal) {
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
  const { pathname, searchParams } = new URL(requete.url ?? "/", "http://localhost");
  const connexion = serveur && lireSession(requete), moi = gestionnaires.find((g) => g.identifiant === connexion?.identifiant);
  if (requete.method === "GET" && pathname === "/api/console") {
    const visibles = serveur ? dossiers.filter((d) => moi?.dossiers.includes(d.id)) : dossiers;
    return envoyerJson(reponse, 200, {
      version, demarrage, dossiers: visibles.map((d) => ({ ...d, message: presenter(d) })), plans: Object.fromEntries(visibles.map((d) => [d.id, plans[d.id]])),
      gestionnaires: serveur ? (CHOIX_LIBRE ? gestionnaires.map(({ identifiant, nom }) => ({ identifiant, nom })) : []) : gestionnaires,
      ...(serveur && { session: moi ? { identifiant: moi.identifiant, nom: moi.nom } : null, avis: Boolean(avis) }),
      agent: description, erreurAgent: agent ? undefined : erreurAgent ?? SANS_AGENT,
    });
  }
  if (requete.method === "GET" && pathname === "/api/fil") {
    const dossier = searchParams.get("dossier") ?? "";
    return envoyerJson(reponse, 200, connexion && moi?.dossiers.includes(dossier) ? await relireFil(dossier, connexion.jeton).catch(() => null) : null);
  }
  if (requete.method === "POST" && pathname === "/api/connexion") {
    const demande = await lireCorps(requete), choisi = CHOIX_LIBRE && serveur && gestionnaires.find((g) => g.identifiant === demande?.gestionnaire);
    if (!choisi) return envoyerJson(reponse, 404, { erreur: "Connexion refusée." });
    ouvrirSession(reponse, choisi.identifiant);
    return envoyerJson(reponse, 200, { nom: choisi.nom });
  }
  if (requete.method === "POST" && pathname.startsWith("/api/")) {
    if (serveur && !connexion) return envoyerJson(reponse, 401, { erreur: "Votre session est finie : reconnectez-vous." });
    const corps = await lireCorps(requete);
    const dossier = dossiers.find((d) => d.id === corps?.dossierId);
    if (!dossier) return envoyerJson(reponse, 404, { erreur: "Dossier inconnu." });
    const gestionnaire = serveur ? moi : gestionnaires.find((g) => g.identifiant === (corps.gestionnaire ?? gestionnaires[0]?.identifiant));
    if (gestionnaires.length && !gestionnaire?.dossiers.includes(dossier.id)) return envoyerJson(reponse, 404, { erreur: "Dossier inconnu." }); // la même réponse : elle ne dit pas que le dossier existe
    if (pathname === "/api/avis" && avis) {
      const lu = avis.AVIS.safeParse(corps);
      if (!lu.success || !corps.conversation) return envoyerJson(reponse, 400, { erreur: "Avis incomplet." });
      const garde = await avis.garder(connexion!.jeton, moi!.identifiant, dossier.id, String(corps.conversation), lu.data).then(() => true, (erreur: unknown) => void console.error(erreur));
      return garde ? envoyerJson(reponse, 200, {}) : envoyerJson(reponse, 502, { erreur: "Avis non enregistré." });
    }
    const contexte = gestionnaire && await contexteDe!(gestionnaire.identifiant);
    const conversation = corps.conversation ?? randomUUID();
    let entree: any;
    if (pathname === "/api/lancer") entree = { messages: [{ role: "user", content: presenter(dossier) }] };
    else if (pathname === "/api/message" && corps.texte) entree = { messages: [{ role: "user", content: String(corps.texte) }] };
    else if (pathname === "/api/reponse" && corps.interruptionId && corps.decision) entree = new Command({ resume: { [corps.interruptionId]: corps.decision } }); // la réponse va à cette question, et pas à une autre
    else return envoyerJson(reponse, 400, { erreur: "Demande incomplète." });

    const arret = new AbortController();
    reponse.on("close", () => arret.abort());
    reponse.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-cache", "x-conversation": conversation });
    if (pathname === "/api/reponse") {
      reponse.write(`${JSON.stringify({ t: 0, type: "reponse", interruptionId: corps.interruptionId, decision: corps.decision })}\n`);
    }
    if (serveur) {
      await executerLaBas(dossier.id, entree instanceof Command ? { command: { resume: entree.resume } } : { input: entree }, conversation, connexion!.jeton, (e) => void reponse.write(`${JSON.stringify(e)}\n`), arret.signal);
      return void reponse.end();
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
  if (serveur) console.log(`Agent Server : ${process.env.AGENT_SERVER_URL}`);
  console.log(agent ? "Agent chargé depuis src/agent.ts." : erreurAgent ?? SANS_AGENT);
});
