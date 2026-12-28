import { test } from "node:test";
import assert from "node:assert/strict";

process.env.ANTHROPIC_API_KEY = "aucune"; // aucun modèle n'est appelé
const { corriger, suivante } = await import("../src/proposer.ts");

const texte = "Réponds en une phrase.\nNe calcule aucun montant.";

test("seul le passage visé change", () => {
  const correction = { ancien: "une phrase", nouveau: "vingt mots" };
  assert.equal(corriger(texte, correction),
    "Réponds en vingt mots.\nNe calcule aucun montant.");
});

test("un passage mal recopié, répété ou vide arrête tout", () => {
  for (const ancien of ["deux phrases", "n", ""]) {
    assert.throws(() => corriger(texte, { ancien, nouveau: "x" }), /introuvable/);
  }
});

test("la proposition prend un numéro neuf", () => {
  assert.equal(suivante(["v1.md", "v3.md", "v10.md", "notes.txt"]), "v11");
});
