import { test } from "node:test";
import assert from "node:assert/strict";
import { montantsInconnus } from "../src/montants.ts";

const SOURCES = `480 € de plombier et 1 240 € de parquet
{"franchise_en_euros":150,"plafond_en_euros":15000}`;

test("un montant lu ou donné peut partir, quelle que soit sa forme", () => {
  const reponse = "150 €, 150,00 €, 1240 euros et 15 000 €.";
  assert.deepEqual(montantsInconnus(reponse, SOURCES), []);
});

test("un total calculé par le modèle est inconnu", () => {
  const reponse = "480 € et 1 240 €, soit 1 720 € au total.";
  assert.deepEqual(montantsInconnus(reponse, SOURCES), ["1 720 €"]);
});

test("une date ou une référence n'est pas un montant", () => {
  const reponse = "ORM-2041, sinistre du 14 mars 2026.";
  assert.deepEqual(montantsInconnus(reponse, SOURCES), []);
});
