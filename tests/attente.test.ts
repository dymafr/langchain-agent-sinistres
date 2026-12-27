import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { contexteDe } from "../src/contexte.ts";
import { points } from "../src/points.ts";

// Le modèle n'est jamais appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY ??= "aucune";
const { instruction } = await import("../src/instruction.ts");
const { repondre } = await import("../src/repondre.ts");

/** Le dossier de M. Serrano, juste après la demande du devis. */
async function attendre() {
  await points.setup();
  const configurable = { thread_id: `essai/${randomUUID()}` };
  await instruction.updateState({ configurable }, {
    dossier: "ORM-2058", avis: "Garanti.", demande: "Demande enregistrée.",
  }, "demander");
  await instruction.invoke(null, {
    configurable, context: await contexteDe("c.dumont"),
  });
  return configurable.thread_id;
}

test("le devis arrive : l'indemnité est calculée, sans accord", async () => {
  const fil = await attendre();
  const fini = await repondre(fil, { cout: 690, vetuste: 0 }, "c.dumont");
  await points.deleteThread(fil);

  assert.equal(fini!.values.indemnite, 615); // 75 € de franchise
  assert.deepEqual(fini!.next, []);
});

test("un gros devis : après la pièce, le dossier attend un accord", async () => {
  const fil = await attendre();
  const suite = await repondre(fil, { cout: 1900, vetuste: 0 }, "c.dumont");
  await points.deleteThread(fil);

  assert.equal(suite!.values.indemnite, 1825);
  assert.deepEqual(suite!.next, ["accorder"]);
});

test("un accord n'est pas un devis : le dossier attend toujours", async () => {
  const fil = await attendre();
  const accord = repondre(fil, { decision: "approuver" }, "c.dumont");
  await assert.rejects(accord, /devis/);
  const { next } = await instruction.getState({
    configurable: { thread_id: fil },
  });
  await points.deleteThread(fil);

  assert.deepEqual(next, ["attendre"]);
});
