import { test } from "node:test";
import assert from "node:assert/strict";

// Aucune base ne répond à cette adresse : le test se passe de Docker.
process.env.BASE_URL = "postgresql://agent_lecture:lecture@127.0.0.1:9/ormelune";
const { lireContrat } = await import("../src/outils.ts");
const { contexteDe } = await import("../src/contexte.ts");
const context = await contexteDe("c.dumont");

test("base arrêtée : un message clair, sans détail technique", async () => {
  await assert.rejects(lireContrat.invoke({ dossier: "ORM-2041" }, { context }), (erreur: Error) => {
    assert.match(erreur.message, /indisponible/);
    assert.doesNotMatch(erreur.message, /ECONNREFUSED|127\.0\.0\.1/);
    return true;
  });
});
