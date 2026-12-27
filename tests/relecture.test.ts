import { test } from "node:test";
import assert from "node:assert/strict";
import { END } from "@langchain/langgraph";
import { defautsDe, relire } from "../src/relecture.ts";

const COURT = "Garanti par l'article 3.1.";
const SANS_ARTICLE = "Garanti.";

test("un avis bref qui cite son article convient", () => {
  assert.deepEqual(defautsDe(COURT), []);
});

test("un avis trop long, sans article : deux défauts nommés", () => {
  const defauts = defautsDe("mot ".repeat(61));
  assert.deepEqual(defauts, [
    "61 mots, pour 60 au plus.", "Aucun article cité.",
  ]);
});

test("un avis qui convient : c'est fini, sans défaut", () => {
  const { update, goto } = relire({ avis: COURT, essais: 1 });
  assert.deepEqual(goto, [END]);
  assert.deepEqual(update, { defauts: [] });
});

test("un défaut : retour à l'agent, avec ce qu'il doit corriger", () => {
  const suite = relire({ avis: SANS_ARTICLE, essais: 2 });
  assert.deepEqual(suite.goto, ["conseiller"]);
  assert.match(JSON.stringify(suite.update), /Aucun article cité/);
});

test("trois essais au plus : l'avis part avec sa réserve", () => {
  const suite = relire({ avis: SANS_ARTICLE, essais: 3 });
  assert.deepEqual(suite.goto, [END]);
  assert.match(JSON.stringify(suite.update), /À reprendre par une personne/);
});
