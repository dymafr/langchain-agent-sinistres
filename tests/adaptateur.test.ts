import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage, createAgent, createMiddleware, fakeModel, tool, toolRetryMiddleware } from "langchain";
import { MemorySaver, Command } from "@langchain/langgraph";
import * as z from "zod";
import { creerAdaptateur, creerSuivi, MODES, type CalculerCout } from "../src/fourni/adaptateur.ts";
import type { Evenement } from "../src/fourni/evenements.ts";
import { validation } from "../src/validation.ts";

async function jouer(agent: any, entree: unknown = { messages: [{ role: "user", content: "Bonjour" }] }, calculerCout?: CalculerCout): Promise<Evenement[]> {
  const traduire = creerAdaptateur(), recus: Evenement[] = [];
  const flux = await agent.stream(entree, { streamMode: [...MODES], subgraphs: true, configurable: { thread_id: "essai" }, callbacks: [creerSuivi((e) => recus.push(e), calculerCout)] });
  for await (const [espace, mode, morceau] of flux) recus.push(...traduire(espace, mode, morceau));
  return recus;
}
const types = (evenements: Evenement[]) => evenements.map((e) => e.type);

test("un agent sans outil : l'appel commence, le texte arrive morceau par morceau, puis les jetons et le coût", async () => {
  const { agent } = await import("./aides/agent-factice.ts");
  const recus = await jouer(agent, undefined, (u) => u.entree * 0.1 + u.sortie);
  assert.deepEqual([recus[0]!.type, (recus[0] as any).modele], ["modele.debut", "modele-factice"]);
  const morceaux = recus.filter((e) => e.type === "message.morceau");
  assert.ok(morceaux.length > 40);
  assert.match(morceaux.map((e) => e.texte).join(""), /^Un flexible (?!.*Un flexible).* contrat\.$/);
  assert.equal(new Set(morceaux.map((e) => e.messageId)).size, 1);
  const fins = recus.filter((e) => e.type === "modele.fin");
  assert.equal(fins.length, 1);
  assert.deepEqual([fins[0]!.entree, fins[0]!.sortie], [212, 71]);
  assert.ok(Math.abs(fins[0]!.cout! - 92.2) < 0.001);
  assert.equal(fins[0]!.appelId, (recus[0] as { appelId: string }).appelId);
});

test("un message donné d'un bloc n'est montré qu'une fois", () => {
  const traduire = creerAdaptateur(), entier = new AIMessage({ id: "m1", content: "Bonjour." });
  assert.deepEqual(traduire([], "messages", [entier]), [{ type: "message.morceau", messageId: "m1", texte: "Bonjour." }]);
  assert.deepEqual(traduire([], "messages", [entier]), []);
});

test("seules les étapes de votre graphe sont annoncées, pas celles de createAgent", async () => {
  const { agent } = await import("./aides/agent-factice.ts");
  assert.ok(!types(await jouer(agent)).includes("etape.fin"));
  assert.deepEqual(creerAdaptateur(["garanties"])([], "updates", { garanties: {} }), [{ type: "etape.fin", noeud: "garanties" }]);
});

test("des outils : début, progrès, fin avec le contrat, puis un échec", async () => {
  const lireContrat = tool(async function* () {
    yield "ouverture";
    return ["à jour", { contrat: { formule: "Foyer Confort", franchise: 150 } }];
  }, { name: "lire_contrat", description: "Lit un contrat", schema: z.object({ dossier: z.string() }), responseFormat: "content_and_artifact" });
  const lireBareme = tool(async () => { throw new Error("délai dépassé"); }, { name: "lire_bareme", description: "Lit le barème", schema: z.object({}) });
  const model = fakeModel()
    .respondWithTools([{ name: "lire_contrat", args: { dossier: "ORM-2041" }, id: "a1" }])
    .respondWithTools([{ name: "lire_bareme", args: {}, id: "a2" }])
    .respond(new AIMessage("Terminé."));
  const recus = await jouer(createAgent({ model, tools: [lireContrat, lireBareme] }));
  assert.deepEqual(recus.filter((e) => /^(outil|contrat)/.test(e.type)), [
    { type: "outil.debut", appelId: "a1", tentative: 1, nom: "lire_contrat", entree: { dossier: "ORM-2041" } },
    { type: "outil.progres", appelId: "a1", donnees: "ouverture" },
    { type: "outil.fin", appelId: "a1", resultat: "à jour" },
    { type: "contrat.lu", contrat: { formule: "Foyer Confort", franchise: 150 } },
    { type: "outil.debut", appelId: "a2", tentative: 1, nom: "lire_bareme", entree: {} },
    { type: "outil.erreur", appelId: "a2", erreur: "délai dépassé" },
  ]);
  assert.equal(recus.findLast((e) => e.type === "message.morceau")?.texte, "Terminé.");
});

test("un outil relancé garde son identifiant d'appel et compte ses tentatives", async () => {
  let essais = 0;
  const lireBareme = tool(async () => { if (++essais === 1) throw new Error("délai dépassé"); return "116"; }, { name: "lire_bareme", description: "Lit le barème", schema: z.object({}) });
  const model = fakeModel().respondWithTools([{ name: "lire_bareme", args: {}, id: "a1" }]).respond(new AIMessage("Fini."));
  const recus = await jouer(createAgent({ model, tools: [lireBareme], middleware: [toolRetryMiddleware({ maxRetries: 1, initialDelayMs: 1 })] }));
  assert.deepEqual(recus.flatMap((e) => (e.type === "outil.debut" ? [e.tentative] : [])), [1, 2]);
  assert.deepEqual(types(recus).filter((t) => t.startsWith("outil")), ["outil.debut", "outil.erreur", "outil.debut", "outil.fin"]);
});

test("un événement écrit par un outil passe, un type inconnu est ignoré", async () => {
  const chercher = tool(async (_, config: any) => {
    config.writer?.({ type: "clause.citee", article: "4.2", titre: "Fuites", extrait: "…" });
    config.writer?.({ type: "inconnu" });
    return "ok";
  }, { name: "chercher_clause", description: "Cherche une clause", schema: z.object({}) });
  const recus = await jouer(createAgent({ model: fakeModel().respondWithTools([{ name: "chercher_clause", args: {}, id: "a1" }]).respond(new AIMessage("Fini.")), tools: [chercher] }));
  assert.equal(recus.filter((e) => e.type === "clause.citee").length, 1);
  assert.ok(!types(recus).includes("inconnu" as never));
});

test("une réponse structurée remplit la fiche", async () => {
  const Fiche = z.object({ zones: z.array(z.object({ piece: z.string(), dommage: z.string().nullable() })) });
  const fiche = { zones: [{ piece: "Cuisine", dommage: "sol inondé" }] };
  const nomOutil = "fiche_sinistre";
  const { toolStrategy } = await import("langchain");
  const strategie = toolStrategy(Fiche.meta({ title: nomOutil }));
  const model = fakeModel().respondWithTools([{ name: (strategie as any)[0].name, args: fiche, id: "f1" }]);
  const recus = await jouer(createAgent({ model, tools: [], responseFormat: strategie }));
  assert.deepEqual(recus.filter((e) => e.type === "fiche.mise-a-jour"), [{ type: "fiche.mise-a-jour", fiche }]);
});

test("une action attend l'accord d'une personne : la question arrive avec ses choix, la réponse continue le même fil", async () => {
  const faites: unknown[] = [];
  const demander = tool(({ piece }) => { faites.push(piece); return `Demandée : ${piece}.`; }, { name: "demander_piece", description: "Demande une pièce", schema: z.object({ piece: z.enum(["Devis", "Photos"]) }) });
  const nouvelAgent = () => createAgent({
    model: fakeModel().respondWithTools([{ name: "demander_piece", args: { piece: "Devis" }, id: "d1" }]).respond(new AIMessage("C'est noté.")),
    tools: [demander], middleware: [validation], checkpointer: new MemorySaver(),
  });
  const reponses = [{ type: "approve" }, { type: "edit", edited_action: { name: "demander_piece", args: { piece: "Photos" } } }, { type: "reject", message: "Nous l'avons déjà." }];
  for (const reponse of reponses) {
    const agent = nouvelAgent();
    const [question, ...autres] = (await jouer(agent)).filter((e) => e.type === "interruption");
    assert.equal(autres.length, 0);
    assert.deepEqual([question!.action, question!.arguments, question!.choix], ["demander_piece", { piece: "Devis" }, { piece: ["Devis", "Photos"] }]);
    const suite = await jouer(agent, new Command({ resume: { [question!.interruptionId]: reponse } }));
    assert.equal(suite.filter((e) => e.type === "interruption").length, 0);
    assert.equal(suite.filter((e) => e.type === "message.morceau").map((e) => e.texte).join(""), "C'est noté.");
  }
  assert.deepEqual(faites, ["Devis", "Photos"]); // un refus n'exécute rien
});

test("un middleware peut écrire une règle appliquée", async () => {
  const regle = createMiddleware({ name: "Regle", beforeModel: (_etat, runtime: any) => { runtime.writer?.({ type: "regle.appliquee", nom: "test", effet: "vu" }); } });
  const recus = await jouer(createAgent({ model: fakeModel().respond(new AIMessage("Fini.")), middleware: [regle] }));
  assert.equal(recus.filter((e) => e.type === "regle.appliquee").length, 1);
});
