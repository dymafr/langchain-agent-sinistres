import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, beforeEach, test } from "node:test";
import { END, MemorySaver, START, StateGraph, StateSchema } from "@langchain/langgraph";
import * as z from "zod";

process.env.METEO_URL = "http://127.0.0.1:2027";
process.env.METEO_CLE = "cle-des-tests";
process.env.LANGSMITH_API_KEY = "a-ne-pas-envoyer";

// Un faux serveur d'agents : il garde ce qu'il reçoit, et rend un relevé.
let recu: { chemin?: string; corps: any; entetes: Record<string, unknown> } | undefined;
let panne = false;
const faux = createServer(async (requete, reponse) => {
  let corps = "";
  for await (const morceau of requete) corps += morceau;
  recu = { chemin: requete.url, corps: JSON.parse(corps), entetes: requete.headers };
  if (panne) return reponse.writeHead(400).end("{}");
  const valeurs = { releve: "Rochebrune, 2026-03-14 : orage." };
  reponse.writeHead(200, { "content-type": "text/event-stream" });
  reponse.end(`event: values\ndata: ${JSON.stringify(valeurs)}\n\n`);
}).listen(2027, "127.0.0.1");
await once(faux, "listening");
after(() => { faux.close(); });
beforeEach(() => { recu = undefined; panne = false; });

const { lireMeteo } = await import("../src/meteo.ts");
test("le relevé devient un constat", async () => {
  const constat = await lireMeteo("ORM-2058", "2026-03-14");
  assert.equal(constat, "Relevé météo : Rochebrune, 2026-03-14 : orage.");
});

test("seules la commune et la date partent, sans la clé LangSmith", async () => {
  await lireMeteo("ORM-2058", "2026-03-14");
  assert.deepEqual(recu!.corps.input, { commune: "Rochebrune", date: "2026-03-14" });
  assert.equal(recu!.entetes.authorization, "Bearer cle-des-tests");
  assert.equal(recu!.entetes["x-api-key"], undefined);
});

test("appelé dans une étape, il n'emporte ni le fil, ni la personne", async () => {
  const graphe = new StateGraph(new StateSchema({ constat: z.string() }))
    .addNode("meteo", async (_, { signal }) => (
      { constat: await lireMeteo("ORM-2058", "2026-03-14", signal) }))
    .addEdge(START, "meteo").addEdge("meteo", END)
    .compile({ checkpointer: new MemorySaver() });
  await graphe.invoke({}, {
    configurable: { thread_id: "ORM-2058/f62287d1" },
    context: { identifiant: "c.dumont" }, metadata: { suivi: "interne" },
  } as any);
  assert.equal(recu!.chemin, "/runs/stream");
  assert.doesNotMatch(JSON.stringify(recu!.corps), /ORM-2058|c\.dumont|interne/);
});

test("le service en panne n'arrête pas le dossier", async () => {
  panne = true;
  const constat = await lireMeteo("ORM-2058", "2026-03-14");
  assert.equal(constat, "Relevé météo : indisponible, à vérifier.");
});

test("un dossier arrêté ne continue pas", async () => {
  await assert.rejects(
    lireMeteo("ORM-2058", "2026-03-14", AbortSignal.abort()),
  );
});
