import { test } from "node:test";
import assert from "node:assert/strict";
import { IBAN, TELEPHONE } from "../src/confidentialite.ts";

test("les téléphones français sont reconnus", () => {
  for (const numero of ["06 39 98 12 34", "0639981234", "+33 6 39 98 12 34"]) {
    assert.deepEqual(`Au ${numero}.`.match(TELEPHONE), [numero]);
  }
});

test("un IBAN français est reconnu, avec ou sans espaces", () => {
  const iban = "FR76 9999 9000 0112 3456 7890 189";
  for (const ecrit of [iban, iban.replaceAll(" ", "")]) {
    assert.deepEqual(`Mon IBAN : ${ecrit}.`.match(IBAN), [ecrit]);
  }
});

test("une référence, une date ou un montant restent lisibles", () => {
  const texte = "ORM-2041, le 14/03/2026, plafond 15 000 euros, photo 1200 x 900.";
  assert.equal(texte.match(TELEPHONE), null);
  assert.equal(texte.match(IBAN), null);
});
