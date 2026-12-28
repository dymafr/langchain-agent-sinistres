import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage, HumanMessage, ToolMessage } from "langchain";
import { action, chemin, outilsAppeles } from "../src/chemin.ts";

const appel = (name: string) => new AIMessage({
  content: "", tool_calls: [{ name, args: {}, id: name }],
});
const suivre = (critere: typeof chemin, ...outils: string[]) => critere({
  outputs: { outils },
  referenceOutputs: { outils: ["lire_contrat", "chercher_clause"] },
});

test("le chemin garde l'ordre des appels, sans les résultats", () => {
  assert.deepEqual(outilsAppeles([
    new HumanMessage("Le volet est-il garanti ?"),
    appel("lire_contrat"),
    new ToolMessage({ content: "Trouvé.", tool_call_id: "lire_contrat" }),
    appel("chercher_clause"),
    new AIMessage("Oui, article 5.2."),
  ]), ["lire_contrat", "chercher_clause"]);
});

test("l'ordre et les appels en plus ne coûtent rien", () => {
  const note = suivre(chemin, "chercher_clause", "lire_suivi", "lire_contrat");
  assert.equal(note.score, 1);
});

test("un outil oublié coûte sa part, et le commentaire le nomme", () => {
  assert.partialDeepStrictEqual(suivre(chemin, "lire_contrat"), {
    score: 0.5, comment: "lire_contrat, sans chercher_clause",
  });
});

test("une action pour une simple question met la note à zéro", () => {
  assert.partialDeepStrictEqual(
    suivre(action, "lire_contrat", "demander_piece"), { score: 0 });
  assert.partialDeepStrictEqual(suivre(action, "lire_contrat"), { score: 1 });
});
