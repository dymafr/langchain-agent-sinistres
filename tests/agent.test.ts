import { randomUUID } from "node:crypto";
import { beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage, fakeModel } from "langchain";
import { contexteDe } from "../src/contexte.ts";
import { sorties } from "./aides/sans-reseau.ts";

// Aucun vrai modèle n'est appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY = "aucune";
const { agentAvec } = await import("../src/agent.ts");

type Faux = ReturnType<typeof fakeModel>;

/** Pose une question au vrai agent, avec un modèle écrit d'avance. */
async function demander(modele: Faux, gestionnaire: string, texte: string) {
  const { messages } = await agentAvec(modele).invoke(
    { messages: [{ role: "user", content: texte }] },
    {
      context: await contexteDe(gestionnaire),
      configurable: { thread_id: randomUUID() },
    },
  );
  return messages.at(-1)!.text;
}

/** Le modèle demande un contrat, lit le résultat, puis répond. */
const quiLitLeContrat = (dossier: string, reponse: string) => fakeModel()
  .respondWithTools([{ name: "lire_contrat", args: { dossier }, id: "1" }])
  .respond(new AIMessage(reponse));

/** Le dernier message que le modèle a reçu : le résultat de l'outil. */
const dernierLu = (modele: Faux) =>
  modele.calls.at(-1)!.messages.at(-1)!.text;

// Le réseau d'artisans est éteint : son message n'apprend rien ici.
mock.method(console, "error", () => {});
beforeEach(() => { sorties.length = 0; });

test("l'outil lit la base, et le modèle reçoit la franchise", async () => {
  const modele = quiLitLeContrat("ORM-2041", "La franchise est de 150 €.");
  const reponse = await demander(modele, "c.dumont", "ORM-2041 : franchise ?");
  assert.match(dernierLu(modele), /"franchise_en_euros":150/);
  assert.equal(reponse, "La franchise est de 150 €.");
  assert.equal(modele.callCount, 2);
  assert.deepEqual(sorties, []);
});

test("le dossier d'un autre : le modèle n'en reçoit rien", async () => {
  const modele = quiLitLeContrat("ORM-2041", "Je n'ai pas accès.");
  await demander(modele, "k.haddad", "ORM-2041 : franchise ?");
  assert.match(dernierLu(modele), /Accès refusé/);
  assert.doesNotMatch(dernierLu(modele), /150/);
});

test("un article cité sans être lu ne sort pas", async () => {
  const modele = fakeModel()
    .respond(new AIMessage("L'article 3.4 garantit ce parquet."));
  const reponse = await demander(modele, "c.dumont", "Et le parquet ?");
  assert.match(reponse, /ma réponse est retirée/);
});

test("le modèle est en panne : l'agent appelle le secours", async () => {
  const modele = fakeModel().alwaysThrow(new Error("Service indisponible"));
  await assert.rejects(demander(modele, "c.dumont", "Bonjour"));
  assert.ok(sorties.includes("api.anthropic.com"));
});
