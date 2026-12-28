import assert from "node:assert/strict";
import { test } from "node:test";
import { Send } from "@langchain/langgraph";

process.env.ANTHROPIC_API_KEY ??= "valeur-de-test";
process.env.GOOGLE_API_KEY ??= "valeur-de-test";
const { aiguiller, rassembler } = await import("../src/accueil.ts");
type Etat = Parameters<typeof aiguiller>[0];

const etat = (domaines: Etat["domaines"], reponses = {}): Etat =>
  ({ question: "Le parquet ?", notes: "", domaines, reponses, reponse: undefined });

test("un envoi par spécialiste retenu", () => {
  const envois = aiguiller(etat(["contrats", "suivi"])) as Send[];
  assert.deepEqual(envois.map(({ node, args }) => [node, args.domaine]), [
    ["consulter", "contrats"], ["consulter", "suivi"],
  ]);
});

test("aucun spécialiste : une personne prend la suite", () => {
  assert.equal(aiguiller(etat([])), "transmettre");
});

test("les réponses gardent leur texte, dans l'ordre des sujets", () => {
  const { reponse } = rassembler(etat(
    ["contrats", "suivi"], { suivi: "Il manque le devis.", contrats: "150 €." },
  ));
  assert.equal(reponse, "[contrats] 150 €.\n[suivi] Il manque le devis.");
});
