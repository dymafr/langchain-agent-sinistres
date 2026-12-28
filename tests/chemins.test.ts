import { test } from "node:test";
import assert from "node:assert/strict";
import { Send } from "@langchain/langgraph";
import { selonFiche, selonRegles } from "../src/chemins.ts";

const EAU = { cause: "Eau" as const, date: null, zones: [] };
const LECTURES = ["consulter", "chercher", "meteo"];

test("un blessé : une personne prend la suite", () => {
  assert.equal(selonFiche({ fiche: { ...EAU, blesses: true } }), "alerter");
});

test("personne n'est blessé, ou rien n'est dit : les trois lectures", () => {
  for (const blesses of [false, null]) {
    assert.deepEqual(selonFiche({ fiche: { ...EAU, blesses } }), LECTURES);
  }
});

test("un motif suffit pour refuser, même avec des pièces", () => {
  const refus = ["Le contrat a pris fin."];
  assert.equal(selonRegles({ refus, pieces: ["salon.jpg"] }), "refuser");
});

test("une analyse par pièce, et la rédaction s'il n'y en a aucune", () => {
  const pieces = ["cuisine.jpg", "facture.pdf"];
  assert.deepEqual(selonRegles({ refus: [], pieces }), [
    new Send("analyser", { piece: "cuisine.jpg" }),
    new Send("analyser", { piece: "facture.pdf" }),
  ]);
  assert.equal(selonRegles({ refus: [], pieces: [] }), "rediger");
});
