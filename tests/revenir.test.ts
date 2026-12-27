import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { points } from "../src/points.ts";

// Le modèle n'est jamais appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY ??= "aucune";
const { instruction } = await import("../src/instruction.ts");
const { corriger } = await import("../src/revenir.ts");

const CUISINE = "cuisine.jpg : sol inondé";
const PERDUE = "salon.jpg : analyse impossible";

test("un constat corrigé : seul l'avis reste à refaire", async () => {
  await points.setup();
  const fil = `essai/${randomUUID()}`;
  const configurable = { thread_id: fil };
  // Le dossier, tel que l'étape analyser le laisse.
  await instruction.updateState({ configurable }, {
    dossier: "ORM-2041", constats: [CUISINE, PERDUE],
  }, "analyser");
  const ancien = await instruction.getState({ configurable });

  assert.equal(await corriger(fil, "bain.jpg", "sec"), null);
  const branche = await corriger(fil, "salon.jpg", "parquet gondolé");
  const { values, next } = await instruction.getState(branche!);
  const garde = await instruction.getState(ancien.config);
  await points.deleteThread(fil);

  assert.deepEqual(values.constats, [CUISINE, "salon.jpg : parquet gondolé"]);
  assert.deepEqual(next, ["rediger"]);
  assert.deepEqual(garde.values.constats, [CUISINE, PERDUE]);
});
