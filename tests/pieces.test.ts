import { test } from "node:test";
import assert from "node:assert/strict";

// Le modèle n'est jamais appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY ??= "aucune";
const { constater } = await import("../src/pieces.ts");

test("une pièce qui manque se signale, sans arrêter le dossier", async () => {
  assert.equal(await constater("absente.jpg"),
    "absente.jpg : analyse impossible, à regarder par une personne.");
});
