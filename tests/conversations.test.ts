import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryStore } from "@langchain/langgraph";
import { effacerTout, ouvrir } from "../src/conversations.ts";
import { preferencesDe, retenir } from "../src/preferences.ts";

test("la même conversation, demandée par deux gestionnaires, donne deux fils", async () => {
  const store = new InMemoryStore();
  const claire = await ouvrir(store, "c.dumont", "1234");
  const karim = await ouvrir(store, "k.haddad", "1234");
  assert.notEqual(claire, karim);
});

test("effacer un gestionnaire ne touche pas les autres", async () => {
  const store = new InMemoryStore();
  for (const g of ["c.dumont", "k.haddad"]) {
    await ouvrir(store, g, "1234");
    await retenir(store, g, "ordre", "Commence par la note.");
  }
  assert.deepEqual(await effacerTout(store, "c.dumont"), { preferences: 1, conversations: 1 });
  assert.equal(await preferencesDe(store, "c.dumont"), "");
  assert.match(await preferencesDe(store, "k.haddad"), /la note/);
});
