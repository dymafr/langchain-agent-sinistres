import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage, HumanMessage } from "langchain";

// Le modèle n'est jamais appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY ??= "aucune";
const { estDelicat } = await import("../src/aiguillage.ts");

const avecFiche = (cause: string, blesses: boolean | null) => [
  new HumanMessage("Voici la déclaration."),
  new AIMessage({
    content: "",
    tool_calls: [{ name: "remplir_fiche", args: { cause, blesses }, id: "1" }],
  }),
];

test("un vol, un incendie ou un blessé est un dossier délicat", () => {
  assert.equal(estDelicat(avecFiche("Vol", null)), true);
  assert.equal(estDelicat(avecFiche("Incendie", false)), true);
  assert.equal(estDelicat(avecFiche("Eau", true)), true);
});

test("une fuite sans blessé, ou aucune fiche : le modèle courant", () => {
  assert.equal(estDelicat(avecFiche("Eau", null)), false);
  assert.equal(estDelicat([new HumanMessage("Un vol ? Un incendie ?")]), false);
});

test("la fiche résumée, le dossier reste délicat", () => {
  const resume = [new HumanMessage("Résumé : vol au bureau, ORM-2063.")];
  assert.equal(estDelicat(resume, true), true);
  assert.equal(estDelicat(avecFiche("Eau", null), true), false);
});
