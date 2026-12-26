import assert from "node:assert/strict";
import { test } from "node:test";
import { parMots } from "../src/clauses.ts";
import { ARTICLES } from "../src/conditions.ts";

test("chaque article a son numéro, son titre et son texte", () => {
  assert.equal(ARTICLES.length, 35);
  for (const { numero, titre, texte } of ARTICLES) {
    assert.match(numero, /^\d\.\d$/);
    assert.ok(titre && texte);
    assert.doesNotMatch(texte, /^#/m);
  }
});

test("la recherche par mots trouve l'article du parquet", () => {
  const [premier] = parMots("Comment se répare un parquet ?");
  assert.equal(premier?.numero, "3.4");
});
