import { test } from "node:test";
import assert from "node:assert/strict";
import { END, Send } from "@langchain/langgraph";
import {
  selonFiche, selonRegles, selonRelecture,
} from "../src/chemins.ts";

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

test("un motif suffit pour refuser, même avec des pièces", () => {
  const refus = ["Le contrat a pris fin."];
  assert.equal(selonRegles({ refus, pieces: ["salon.jpg"] }), "refuser");
});

test("une analyse par pièce, et l'agent s'il n'y en a aucune", () => {
  const pieces = ["cuisine.jpg", "facture.pdf"];
  assert.deepEqual(selonRegles({ refus: [], pieces }), [
    new Send("analyser", { piece: "cuisine.jpg" }),
    new Send("analyser", { piece: "facture.pdf" }),
  ]);
  assert.equal(selonRegles({ refus: [], pieces: [] }), "conseiller");
});

test("un défaut renvoie à l'agent, trois essais au plus", () => {
  const defauts = ["Aucun article cité."];
  assert.equal(selonRelecture({ defauts, essais: 2 }), "conseiller");
  assert.equal(selonRelecture({ defauts, essais: 3 }), END);
  assert.equal(selonRelecture({ defauts: [], essais: 1 }), END);
});
