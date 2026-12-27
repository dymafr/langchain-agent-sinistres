import { test } from "node:test";
import assert from "node:assert/strict";
import { selonFiche, selonRegles } from "../src/chemins.ts";

const EAU = { cause: "Eau" as const, date: null, zones: [] };
const LECTURES = ["consulter", "chercher"];

test("un blessé : une personne prend la suite", () => {
  assert.equal(selonFiche({ fiche: { ...EAU, blesses: true } }), "alerter");
});

test("personne n'est blessé, ou rien n'est dit : les deux lectures", () => {
  for (const blesses of [false, null]) {
    assert.deepEqual(selonFiche({ fiche: { ...EAU, blesses } }), LECTURES);
  }
});

test("un motif suffit pour refuser, aucun motif mène à l'agent", () => {
  assert.equal(selonRegles({ refus: ["Le contrat a pris fin."] }), "refuser");
  assert.equal(selonRegles({ refus: [] }), "conseiller");
});
