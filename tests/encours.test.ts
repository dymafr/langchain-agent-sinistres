import { test } from "node:test";
import assert from "node:assert/strict";

// Le modèle n'est jamais appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY ??= "aucune";
const { verifier } = await import("../src/encours.ts");

test("l'étape attendue existe : le dossier peut continuer", () => {
  assert.equal(verifier("interrupted", ["accorder"]), "prêt");
  assert.equal(verifier("idle", []), "prêt"); // il est fini
});

test("l'étape attendue a disparu : le dossier est perdu", () => {
  const etapes = ["lire", "valider"]; // « accorder » a changé de nom
  assert.equal(verifier("interrupted", ["accorder"], etapes), "perdu");
  // Le serveur a déjà le nouveau code : il ne trouve plus de suite.
  assert.equal(verifier("interrupted", []), "perdu");
});

test("rien ne tourne, mais il restait une étape : oublié", () => {
  assert.equal(verifier("idle", ["accorder"]), "oublié");
});
