import { test } from "node:test";
import assert from "node:assert/strict";
import { END } from "@langchain/langgraph";
import { selonMontant } from "../src/chemins.ts";
import { REGLES } from "../src/indemnite.ts";

test("825 € : l'ancien se termine, le nouveau demande un accord", () => {
  assert.equal(selonMontant({ indemnite: 825 }), END);
  assert.equal(selonMontant({ indemnite: 825, regles: REGLES }), "accorder");
});
