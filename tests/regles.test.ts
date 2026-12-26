import { test } from "node:test";
import assert from "node:assert/strict";
import { motifsDeRefus } from "../src/regles.ts";

const VOL = { cause: "Vol" as const, date: null, zones: [], blesses: null };
const CONTRAT = { garanties: ["Vol"], valable_jusqu_au: "2026-06-01" };

test("garantie présente, contrat en cours : aucun motif", () => {
  assert.deepEqual(motifsDeRefus("2026-06-01", VOL, CONTRAT), []);
});

test("garantie absente et contrat terminé : deux motifs", () => {
  const eau = { ...CONTRAT, garanties: ["Dégâts des eaux"] };
  assert.equal(motifsDeRefus("2026-06-02", VOL, eau).length, 2);
});
