import assert from "node:assert/strict";
import { test } from "node:test";

process.env.ANTHROPIC_API_KEY ??= "valeur-de-test";
process.env.GOOGLE_API_KEY ??= "valeur-de-test";
const { faitsAbsents } = await import("../src/comparer.ts");

test("un fait compte, quelle que soit la phrase", () => {
  const faits = { franchise: /\b150\b/, heure: /\b14\s?h/ };
  assert.deepEqual(faitsAbsents("La franchise est de 150 €.", faits), ["heure"]);
  assert.deepEqual(faitsAbsents("150 euros, le 7 janvier à 14 h.", faits), []);
});

test("une réponse vide, ou un montant proche, ne compte pas", () => {
  const faits = { franchise: /\b150\b/ };
  assert.deepEqual(faitsAbsents("", faits), ["franchise"]);
  assert.deepEqual(faitsAbsents("Le plafond est de 1500 €.", faits), ["franchise"]);
});
