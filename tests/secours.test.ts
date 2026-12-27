import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { contexteDe } from "../src/contexte.ts";
import { points } from "../src/points.ts";

// Le modèle n'est jamais appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY ??= "aucune";
const { instruction } = await import("../src/instruction.ts");

test("aucune pièce lisible : le secours mène à la rédaction", async () => {
  await points.setup();
  const configurable = { thread_id: `essai/${randomUUID()}` };
  // Le dossier, tel que l'étape controler le laisse.
  await instruction.updateState({ configurable }, {
    dossier: "ORM-2041", date: "2026-10-12", declaration: "Une fuite.",
    pieces: ["absente.jpg", "perdue.pdf"], refus: [],
  }, "controler");
  await instruction.invoke(null, {
    configurable,
    context: await contexteDe("c.dumont"),
    interruptBefore: ["rediger"], // on s'arrête avant le modèle
  });
  const { values, next } = await instruction.getState({ configurable });
  await points.deleteThread(configurable.thread_id);
  assert.deepEqual(values.constats, [
    "absente.jpg : analyse impossible, à regarder par une personne.",
    "perdue.pdf : analyse impossible, à regarder par une personne.",
  ]);
  assert.deepEqual(next, ["rediger"]);
});
