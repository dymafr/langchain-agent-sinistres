import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { ecrire, interroger } from "../src/base.ts";

// Un faux serveur d'agents : un fil, qui n'appartient qu'à Claire.
const execution = randomUUID();
const messages = [
  { id: "q1", type: "human", content: "ORM-2041 : quelle est la franchise ?" },
  { id: "r1", type: "ai", content: "150 €." },
  { id: "q2", type: "human", content: "Et le plafond ?" },
  { id: "o2", type: "tool", content: "{}" },
  {
    id: "r2", type: "ai", content: [
      { type: "thinking", thinking: "", signature: "x" },
      { type: "text", text: "15 000 €." },
    ],
  },
];
let serveur: Server;
before(async () => {
  serveur = createServer((requete, reponse) => {
    const sien = requete.headers.authorization === "Bearer claire";
    const connus = ["/threads/fil", `/threads/fil/runs/${execution}`];
    reponse.writeHead(sien && connus.includes(requete.url!) ? 200 : 404)
      .end(JSON.stringify({
        values: { messages }, metadata: { dossier: "ORM-2041" },
      }));
  });
  await new Promise<void>((pret) => serveur.listen(0, pret));
  const { port } = serveur.address() as { port: number };
  process.env.AGENT_SERVER_URL = `http://127.0.0.1:${port}`;
});
after(() => serveur.close());
process.env.LANGSMITH_TRACING = "false";
console.error = () => {}; // la base raconte chaque refus attendu
const { AVIS, echange, garder } = await import("../src/avis.ts");

const avis = AVIS.parse({
  execution, message: "r2", utile: false, commentaire: "Faux.",
});
const lire = () =>
  interroger("select * from avis where execution = $1", [execution]);

test("la question est celle qui précède la réponse jugée", () => {
  assert.deepEqual(echange(messages, "r1"), [messages[0]!.content, "150 €."]);
  assert.deepEqual(echange(messages, "r2"), ["Et le plafond ?", "15 000 €."]);
  assert.equal(echange(messages, "q2"), undefined);
});

test("le fil d'un autre gestionnaire ne reçoit pas d'avis", async () => {
  await assert.rejects(garder("karim", "k.haddad", "ORM-2041", "fil", avis));
  await assert.rejects(garder("claire", "c.dumont", "ORM-2058", "fil", avis));
  assert.deepEqual(await lire(), []);
});

test("un avis garde son échange, et une seule ligne", async () => {
  await garder("claire", "c.dumont", "ORM-2041", "fil", avis);
  await garder("claire", "c.dumont", "ORM-2041", "fil", avis);
  const lignes = await lire();
  assert.equal(lignes.length, 1);
  assert.deepEqual(
    [lignes[0].auteur, lignes[0].question, lignes[0].reponse, lignes[0].utile],
    ["c.dumont", "Et le plafond ?", "15 000 €.", false],
  );
});

test("l'application ne peut ni changer ni effacer un avis", async () => {
  await assert.rejects(ecrire("delete from avis", []));
  await assert.rejects(ecrire("update avis set utile = true", []));
});
