import { test } from "node:test";
import assert from "node:assert/strict";
import { contexteDe } from "../src/contexte.ts";
import { lireContrat, lireSuivi } from "../src/outils.ts";

const claire = { context: await contexteDe("c.dumont") };
const karim = { context: await contexteDe("k.haddad") };
const dossier = "ORM-2041"; // suivi par Claire Dumont

test("un gestionnaire lit le suivi de ses dossiers", async () => {
  const suivi = await lireSuivi.invoke({ dossier }, claire);
  assert.match(JSON.stringify(suivi), /Devis de remise en état/);
});

test("un autre gestionnaire est refusé, avant toute lecture", async () => {
  for (const outil of [lireSuivi, lireContrat]) {
    await assert.rejects(outil.invoke({ dossier }, karim), /Accès refusé/);
  }
});
