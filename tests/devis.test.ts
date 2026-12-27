import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, beforeEach, test } from "node:test";
import { contexteDe } from "../src/contexte.ts";
import { lireJeton } from "../src/fourni/jetons.ts";

process.env.ARTISANS_SECRET = "secret-des-tests";
process.env.REPARATEUR_URL = "http://127.0.0.1:4301";

// Un réparateur factice : une carte, et la réponse que le test a choisie.
let etat: Record<string, unknown> = {};
let recues: { message: any; jeton?: string; version?: unknown }[] = [];
const faux = createServer(async (requete, reponse) => {
  reponse.setHeader("content-type", "application/json");
  if (requete.url === "/.well-known/agent-card.json") {
    return reponse.end(JSON.stringify({ name: "Vitrerie factice", supportedInterfaces: [{ url: "http://127.0.0.1:4301/", protocolBinding: "JSONRPC", protocolVersion: "1.0" }] }));
  }
  let corps = "";
  for await (const morceau of requete) corps += morceau;
  const { id, params } = JSON.parse(corps);
  recues.push({ message: params.message, jeton: requete.headers.authorization, version: requete.headers["a2a-version"] });
  reponse.end(JSON.stringify({ jsonrpc: "2.0", id, result: { task: { id: "tache-1", contextId: "echange-1", ...etat } } }));
}).listen(4301, "127.0.0.1");
await once(faux, "listening");
after(() => { faux.close(); });
beforeEach(() => { recues = []; });

const { demanderDevis } = await import("../src/devis.ts");
const context = await contexteDe("c.dumont");
const appeler = (args: { message: string; tache?: string; dossier?: string }) =>
  demanderDevis.invoke({ dossier: "ORM-2058", ...args }, { context } as any);

test("une question du réparateur revient avec sa tâche", async () => {
  etat = { status: { state: "TASK_STATE_INPUT_REQUIRED", message: { messageId: "m", role: "ROLE_AGENT", parts: [{ text: "Quelles dimensions ?" }] } } };
  assert.deepEqual(await appeler({ message: "Une baie vitrée à remplacer." }), { question: "Quelles dimensions ?", tache: "tache-1" });
  assert.equal(recues[0]!.version, "1.0");
  assert.equal(lireJeton(recues[0]!.jeton!.replace("Bearer ", "")), "c.dumont");
});

test("la réponse repart dans la même tâche, et le devis arrive", async () => {
  etat = { status: { state: "TASK_STATE_COMPLETED" }, artifacts: [{ artifactId: "a", parts: [{ text: "1 264 €, pose comprise." }] }] };
  assert.deepEqual(await appeler({ message: "2,40 m sur 2,15 m.", tache: "tache-1" }), { devis: "1 264 €, pose comprise." });
  assert.equal(recues[0]!.message.taskId, "tache-1");
});

test("le nom de l'assuré ne part jamais", async () => {
  await assert.rejects(appeler({ message: "Un devis pour M. Serrano." }), /retire le nom/);
  await assert.rejects(appeler({ message: "Un devis pour M. SERRANO." }), /retire le nom/);
  assert.equal(recues.length, 0);
});

test("un dossier d'un autre gestionnaire est refusé", async () => {
  await assert.rejects(appeler({ message: "Une fenêtre.", dossier: "ORM-2063" }), /Accès refusé/);
  assert.equal(recues.length, 0);
});

test("une demande rejetée ne passe pas pour un devis", async () => {
  etat = { status: { state: "TASK_STATE_REJECTED" } };
  await assert.rejects(appeler({ message: "Un parquet." }), /TASK_STATE_REJECTED/);
});
