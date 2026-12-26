import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryStore } from "@langchain/langgraph";
import { contexteDe } from "../src/contexte.ts";
import { preferencesDe, retenir, retenirPreference } from "../src/preferences.ts";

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

test("un fait d'un dossier ne se retient pas", async () => {
  const claire = { context: await contexteDe("c.dumont") };
  for (const texte of ["La franchise d'ORM-2041", "Rappelle les 150 €"]) {
    const reponse = await retenirPreference.invoke({ sujet: "ordre", texte }, claire);
    assert.match(String(reponse), /^Refusé/);
  }
});
