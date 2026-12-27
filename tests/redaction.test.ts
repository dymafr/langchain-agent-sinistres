import { test } from "node:test";
import assert from "node:assert/strict";
import { contexteDe } from "../src/contexte.ts";
import { redaction, type EtapeRedaction } from "../src/redaction.ts";

const BON = "Garanti par l'article 3.1.";
const SANS_ARTICLE = "Garanti.";
const droits = { context: await contexteDe("c.dumont") };
const RECU = { constats: ["salon.jpg : parquet gondolé"], messages: [] };

/** Une fausse étape : elle rend les avis prévus, l'un après l'autre. */
const ecrire = (...prevus: string[]): EtapeRedaction =>
  ({ essais }) => ({ avis: prevus[essais], essais: essais + 1 });

test("un avis corrigé au deuxième essai : lui seul sort", async () => {
  const graphe = redaction(ecrire(SANS_ARTICLE, BON));
  const sortie = await graphe.invoke(RECU, droits);
  assert.deepEqual(sortie, { avis: BON, defauts: [] });
});

test("trois essais ratés : l'avis sort avec sa réserve", async () => {
  const jamais = ecrire(SANS_ARTICLE, SANS_ARTICLE, SANS_ARTICLE, BON);
  const { avis, defauts } = await redaction(jamais).invoke(RECU, droits);
  assert.deepEqual(defauts, ["Aucun article cité."]);
  assert.match(avis!, /À reprendre par une personne/);
});
