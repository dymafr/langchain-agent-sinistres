import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { ecrire } from "../src/base.ts";
import { contexteDe } from "../src/contexte.ts";
import { noter, relire } from "../src/journal.ts";
import { points } from "../src/points.ts";

// Le modèle n'est jamais appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY ??= "aucune";
const { instruction } = await import("../src/instruction.ts");
const { repondre } = await import("../src/repondre.ts");

const dossier = "ORM-2041";

/** Un dossier arrêté sur sa question, tel que l'étape rediger le laisse. */
async function arreter() {
  await points.setup();
  const configurable = { thread_id: `essai/${randomUUID()}` };
  await instruction.updateState({ configurable }, {
    dossier, avis: "Garanti.",
  }, "rediger");
  const context = await contexteDe("c.dumont");
  await instruction.invoke(null, { configurable, context });
  return configurable.thread_id;
}

test("chaque décision a sa ligne, même quand les points sont effacés",
  async () => {
    const fil = await arreter();
    const seize = { decision: "modifier", vetuste: 16 };
    await repondre(fil, seize, "c.dumont");
    await repondre(fil, { decision: "approuver" }, "c.dumont");
    await points.deleteThread(fil);

    const lignes = (await relire(fil)).map(
      (l) => [l.auteur, l.decision, Number(l.montant), l.precision],
    );
    assert.deepEqual(lignes, [
      ["c.dumont", "modifier", 1506, "vétusté 16 %"],
      ["c.dumont", "approuver", 1395.6, null],
    ]);
  });

test("un gestionnaire d'un autre dossier ne décide rien", async () => {
  const fil = await arreter();
  const essai = repondre(fil, { decision: "approuver" }, "k.haddad");
  await assert.rejects(essai, /Karim Haddad ne suit pas/);

  // Et sa réponse n'est pas restée : la relance attend toujours.
  const configurable = { thread_id: fil };
  const context = await contexteDe("c.dumont");
  await instruction.invoke(null, { configurable, context });
  const { next } = await instruction.getState({ configurable });
  await points.deleteThread(fil);

  assert.deepEqual(next, ["accorder"]);
  assert.deepEqual(await relire(fil), []);
});

test("la signature vient du graphe, pas de la réponse", async () => {
  const fil = await arreter();
  const ruse = { decision: "approuver", auteur: "k.haddad", le: "hier" };
  await repondre(fil, ruse, "c.dumont");
  await points.deleteThread(fil);

  const [ligne] = await relire(fil);
  assert.equal(ligne!.auteur, "c.dumont");
  assert.ok(Date.now() - ligne!.prise_le.getTime() < 60_000);
});

test("noter deux fois la même décision n'ajoute qu'une ligne", async () => {
  const lue = { fil: `essai/${randomUUID()}`, dossier, montant: 1506 };
  const le = new Date().toISOString();
  const reponse = { decision: "approuver", auteur: "c.dumont", le } as const;
  await noter(lue, reponse);
  await noter(lue, reponse);

  assert.equal((await relire(lue.fil)).length, 1);
});

test("le journal ne se modifie pas, et ne s'efface pas", async () => {
  await assert.rejects(ecrire("update decisions set auteur = $1", ["x"]));
  await assert.rejects(ecrire("delete from decisions", []));
});
