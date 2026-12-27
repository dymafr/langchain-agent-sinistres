import assert from "node:assert/strict";
import { test } from "node:test";
import { MemorySaver } from "@langchain/langgraph";
import { AIMessage, createAgent, fakeModel, tool } from "langchain";
import * as z from "zod";

process.env.ANTHROPIC_API_KEY ??= "valeur-de-test";
const { postes } = await import("../src/relais.ts");

const outil = (name: string) =>
  tool(() => "Lu.", { name, schema: z.object({}) });
const passer = (poste: string) =>
  [{ name: "passer_la_main", args: { poste }, id: "1" }];

test("le poste change les consignes, et tient jusqu'au message suivant", async () => {
  const model = fakeModel()
    .respondWithTools(passer("reparations"))
    .respond(new AIMessage("Un parqueteur est libre."))
    .respond(new AIMessage("À 14 h."));
  const agent = createAgent({
    model, middleware: [postes], checkpointer: new MemorySaver(),
    tools: [outil("lire_contrat"), outil("artisans_trouver")],
  });
  const fil = { configurable: { thread_id: "essai" } };

  const { poste } = await agent.invoke({ messages: "Quel parqueteur ?" }, fil);
  assert.equal(poste, "reparations");
  await agent.invoke({ messages: "À quelle heure ?" }, fil);

  const consignes = model.calls.map(({ messages }) => messages[0]!.text);
  assert.match(consignes[0]!, /Ton poste : l'instruction/);
  assert.match(consignes[1]!, /Ton poste : les réparations/);
  assert.match(consignes[2]!, /Ton poste : les réparations/);
});

test("le modèle ne voit que les outils de son poste", async () => {
  const vus: string[][] = [];
  const agent = createAgent({
    model: fakeModel().respondWithTools(passer("reparations"))
      .respond(new AIMessage("Voilà.")),
    tools: [outil("lire_contrat"), outil("artisans_trouver")],
    middleware: [postes, {
      name: "Temoin",
      wrapModelCall: (demande, appeler) => {
        vus.push(demande.tools.map((o) => String(o.name)).sort());
        return appeler(demande);
      },
    }],
  });
  await agent.invoke({ messages: "Quel parqueteur ?" });
  assert.deepEqual(vus, [
    ["lire_contrat", "passer_la_main"],
    ["artisans_trouver", "passer_la_main"],
  ]);
});
