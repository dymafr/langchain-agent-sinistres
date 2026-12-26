import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryStore } from "@langchain/langgraph";
import { preferencesDe, retenir } from "../src/preferences.ts";

test("une préférence rangée se retrouve, la plus récente remplace l'ancienne", async () => {
  const store = new InMemoryStore();
  await retenir(store, "c.dumont", "ordre", "Commence par la note de suivi.");
  await retenir(store, "c.dumont", "ordre", "Commence par la pièce qui manque.");
  const texte = await preferencesDe(store, "c.dumont");
  assert.match(texte, /la pièce qui manque/);
  assert.doesNotMatch(texte, /la note de suivi/);
});

test("un tiroir vide n'ajoute rien aux consignes", async () => {
  assert.equal(await preferencesDe(new InMemoryStore(), "k.haddad"), "");
});
