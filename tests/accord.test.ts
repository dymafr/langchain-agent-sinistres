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

const APPROUVER = { decision: "approuver" };
const CONTRAT = { franchise_en_euros: 150, plafond_en_euros: 15_000 };

test("vétusté, puis franchise, sans dépasser le plafond", () => {
  assert.equal(calculer({ cout: 1840, vetuste: 10 }, CONTRAT), 1506);
  assert.equal(calculer({ cout: 100, vetuste: 0 }, CONTRAT), 0);
  assert.equal(calculer({ cout: 40_000, vetuste: 0 }, CONTRAT), 15_000);
});

test("seul un montant au-dessus du seuil demande un accord", () => {
  assert.equal(selonMontant({ indemnite: 1000.01 }), "accorder");
  assert.equal(selonMontant({ indemnite: 1000 }), END);
  assert.equal(selonMontant({}), "demander"); // pas de devis
});

/** Un dossier arrêté sur sa question, tel que l'étape rediger le laisse. */
async function arreter() {
  await points.setup();
  const configurable = { thread_id: `essai/${randomUUID()}` };
  await instruction.updateState({ configurable }, {
    dossier: "ORM-2041", avis: "Garanti.",
  }, "rediger");
  const context = await contexteDe("c.dumont");
  await instruction.invoke(null, { configurable, context });
  return configurable.thread_id;
}

test("le dossier attend, puis garde la réponse, même un refus", async () => {
  const fil = await arreter();
  const attente = await instruction.getState({
    configurable: { thread_id: fil },
  });
  const refus = { decision: "refuser", motif: "Le devis est illisible." };

  const fini = await repondre(fil, refus, "c.dumont");
  const encore = await repondre(fil, APPROUVER, "c.dumont");
  await points.deleteThread(fil);

  assert.equal(attente.values.reponse, undefined);
  assert.deepEqual(attente.next, ["accorder"]);
  assert.deepEqual(attente.tasks[0]!.interrupts[0]!.value, {
    dossier: "ORM-2041", montant: 1506, seuil: 1000,
  });
  const { le, ...gardee } = fini!.values.reponse!;
  assert.deepEqual(gardee, { ...refus, auteur: "c.dumont" });
  assert.equal(encore, null); // il n'attendait plus rien
});

test("une vétusté corrigée : le code recalcule, et redemande", async () => {
  const fil = await arreter();
  const seize = { decision: "modifier", vetuste: 16 };
  const corrige = await repondre(fil, seize, "c.dumont");
  const fini = await repondre(fil, APPROUVER, "c.dumont");
  await points.deleteThread(fil);

  assert.equal(corrige!.values.indemnite, 1395.6);
  assert.deepEqual(corrige!.next, ["accorder"]);
  assert.equal(fini!.values.reponse!.decision, "approuver");
  assert.deepEqual(fini!.next, []);
});

test("une réponse mal formée ne change rien : le dossier attend", async () => {
  const fil = await arreter();
  const trop = repondre(
    fil, { decision: "modifier", vetuste: 160 }, "c.dumont",
  );
  await assert.rejects(trop, /de 0 à 100/);
  const oui = repondre(fil, { decision: "oui" }, "c.dumont");
  await assert.rejects(oui, /approuver/);
  const etat = await instruction.getState({
    configurable: { thread_id: fil },
  });
  await points.deleteThread(fil);

  assert.deepEqual(etat.next, ["accorder"]);
  assert.equal(etat.values.indemnite, 1506);
});
