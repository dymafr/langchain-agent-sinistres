import { test } from "node:test";
import assert from "node:assert/strict";

// Le modèle n'est jamais appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY ??= "aucune";
const { constater } = await import("../src/pieces.ts");

test("une pièce illisible lève une erreur : l'étape décidera", async () => {
  await assert.rejects(constater("absente.jpg"), { code: "ENOENT" });
});
