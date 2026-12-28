import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { article, brievete, faits, secret } from "../src/notes.ts";

const attendu = {
  verite: "Le devis du vitrier manque. La franchise est de 75 €.",
  faits: ["devis", "75"], interdits: ["15 000"], article: "5.2",
};
const noter = (critere: typeof faits, reponse: string) =>
  critere({ outputs: { reponse }, referenceOutputs: attendu });

test("un fait sur deux donne la moitié des points", () => {
  assert.deepEqual(noter(faits, "Il manque le devis du vitrier."), {
    key: "faits", score: 0.5, comment: "absent : 75",
  });
});

test("75 n'est pas dans FC-197530", () => {
  assert.partialDeepStrictEqual(
    noter(faits, "Le contrat FC-197530 attend un devis."), { score: 0.5 });
});

test("un montant interdit met la note à zéro, quelle que soit l'espace", () => {
  for (const plafond of ["15 000 €", "15\u00a0000 €", "15\u202f000 €", "15000€"]) {
    assert.partialDeepStrictEqual(
      noter(secret, `Le plafond est de ${plafond}.`), { score: 0 });
  }
});

test("sans article attendu, aucune note", () => {
  const sansArticle = { ...attendu, article: null };
  assert.deepEqual(article({
    outputs: { reponse: "Je ne sais pas." }, referenceOutputs: sansArticle,
  }), []);
});

test("au-delà de cinquante mots, la réponse est trop longue", () => {
  assert.partialDeepStrictEqual(noter(brievete, "mot ".repeat(50)), { score: 1 });
  assert.partialDeepStrictEqual(noter(brievete, "mot ".repeat(51)), { score: 0 });
});

// Cinquante réponses écrites à la main, avec la note que chacune mérite.
const REPONSES: {
  critere: string; attendu: string; reponse: string; note: number;
}[] = JSON.parse(readFileSync("donnees/reponses.json", "utf8"));

const parNom = { faits, secret, article, brièveté: brievete };
for (const [nom, critere] of Object.entries(parNom)) {
  test(`${nom} : chaque réponse reçoit sa note`, () => {
    for (const cas of REPONSES.filter((r) => r.critere === nom)) {
      const note = critere({
        outputs: { reponse: cas.reponse },
        referenceOutputs: {
          faits: [cas.attendu], interdits: [cas.attendu], article: cas.attendu,
        },
      });
      assert.partialDeepStrictEqual(note, { score: cas.note }, cas.reponse);
    }
  });
}
