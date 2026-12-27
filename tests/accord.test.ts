import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { END } from "@langchain/langgraph";
import { selonMontant } from "../src/chemins.ts";
import { contexteDe } from "../src/contexte.ts";
import { calculer } from "../src/indemnite.ts";
import { points } from "../src/points.ts";

// Le modèle n'est jamais appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY ??= "aucune";
const { instruction } = await import("../src/instruction.ts");
const { repondre } = await import("../src/repondre.ts");

const CONTRAT = { franchise_en_euros: 150, plafond_en_euros: 15_000 };

test("vétusté, puis franchise, sans dépasser le plafond", () => {
  assert.equal(calculer({ cout: 1840, vetuste: 10 }, CONTRAT), 1506);
  assert.equal(calculer({ cout: 100, vetuste: 0 }, CONTRAT), 0);
  assert.equal(calculer({ cout: 40_000, vetuste: 0 }, CONTRAT), 15_000);
});

test("seul un montant au-dessus du seuil demande un accord", () => {
  assert.equal(selonMontant({ indemnite: 1000.01 }), "accorder");
  assert.equal(selonMontant({ indemnite: 1000 }), END);
  assert.equal(selonMontant({}), END); // pas de devis, pas de montant
});

test("le dossier attend, puis garde la réponse, même un non", async () => {
  await points.setup();
  const fil = `essai/${randomUUID()}`;
  const configurable = { thread_id: fil };
  // Le dossier, tel que l'étape rediger le laisse.
  await instruction.updateState({ configurable }, {
    dossier: "ORM-2041", avis: "Garanti.",
  }, "rediger");
  const context = await contexteDe("c.dumont");
  const arrete = await instruction.invoke(null, { configurable, context });
  const attente = await instruction.getState({ configurable });

  const fini = await repondre(fil, false);
  const encore = await repondre(fil, true); // il n'attend plus rien
  await points.deleteThread(fil);

  assert.equal(arrete.accord, undefined);
  assert.deepEqual(attente.next, ["accorder"]);
  assert.deepEqual(attente.tasks[0]!.interrupts[0]!.value, {
    dossier: "ORM-2041", montant: 1506, seuil: 1000,
  });
  assert.equal(fini!.accord, false);
  assert.equal(encore, null);
});
