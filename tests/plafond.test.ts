import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage, createAgent, fakeModel } from "langchain";
import { interroger } from "../src/base.ts";
import { CONTEXTE } from "../src/contexte.ts";
import {
  RESERVE, plafondMensuel, regler, reserver,
} from "../src/plafond.ts";

const lire = async (qui: string) => {
  const [ligne] = await interroger(
    "select * from consommations where gestionnaire = $1", [qui],
  );
  return [Number(ligne?.depense ?? 0), Number(ligne?.reserve ?? 0)];
};
const nouveau = () => `essai ${randomUUID()}`;

test("dix appels en même temps, trois places : trois passent", async () => {
  const qui = nouveau();
  const mois = await Promise.all(
    Array.from({ length: 10 }, () => reserver(qui, 3 * RESERVE)),
  );
  assert.equal(mois.filter(Boolean).length, 3);
});

test("un appel plus cher que le plafond ne passe jamais", async () => {
  assert.equal(await reserver(nouveau(), RESERVE / 2), undefined);
});

test("l'alerte part une seule fois", async () => {
  const qui = nouveau();
  const alertes = [];
  for (const cout of [0.5, 0.2, 0.1, 0.1]) { // 0,80 $ au troisième
    const mois = await reserver(qui, 1);
    alertes.push(await regler(qui, mois!, cout, 1));
  }
  assert.deepEqual(alertes, [false, false, true, false]);
});

const usage_metadata = {
  input_tokens: 1000, output_tokens: 100, total_tokens: 1100,
};
const reponse = new AIMessage({
  content: "Oui.", usage_metadata,
  response_metadata: { model: "claude-haiku-5-5" },
});
function demander(model: ReturnType<typeof fakeModel>, qui: string, plafond: number) {
  const agent = createAgent({
    model, tools: [], contextSchema: CONTEXTE,
    middleware: [plafondMensuel(plafond)],
  });
  const context = {
    identifiant: qui, nom: "Essai", dossiers: [], peutDemander: false,
  };
  return agent.invoke({ messages: "Garanti ?" }, { context });
}

test("le vrai coût remplace la réserve", async () => {
  const qui = nouveau();
  await demander(fakeModel().respond(reponse), qui, 1);
  assert.deepEqual(await lire(qui), [0.00015, 0]);
});

test("plafond atteint : un refus clair, et aucun appel", async () => {
  const model = fakeModel().respond(reponse);
  const { messages } = await demander(model, nouveau(), RESERVE / 2);
  assert.match(messages.at(-1)!.text, /plafond du mois est atteint/);
  assert.equal(model.callCount, 0);
});

test("un appel en échec rend sa réserve", async () => {
  const qui = nouveau();
  const model = fakeModel().alwaysThrow(new Error("Service indisponible"));
  await assert.rejects(demander(model, qui, 1));
  assert.deepEqual(await lire(qui), [0, 0]);
});
