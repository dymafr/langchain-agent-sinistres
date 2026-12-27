import { test } from "node:test";
import assert from "node:assert/strict";
import { defautsDe } from "../src/relecture.ts";

test("un avis bref qui cite son article convient", () => {
  assert.deepEqual(defautsDe("Garanti par l'article 3.1."), []);
});

test("un avis trop long, sans article : deux défauts nommés", () => {
  const defauts = defautsDe("mot ".repeat(61));
  assert.deepEqual(defauts, [
    "61 mots, pour 60 au plus.", "Aucun article cité.",
  ]);
});
