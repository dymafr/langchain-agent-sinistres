import { test } from "node:test";
import assert from "node:assert/strict";

const { reglagesDeTrace } = await import("../src/traces.ts");
const claire = { identifiant: "c.dumont", nom: "Claire Dumont", dossiers: ["ORM-2041"], peutDemander: true };

test("une demande porte son dossier, son gestionnaire et la version", () => {
  const { metadata } = reglagesDeTrace("ORM-2041", claire);
  assert.equal(metadata.dossier, "ORM-2041");
  assert.equal(metadata.gestionnaire, "c.dumont");
  assert.match(metadata.version, /^\d+\.\d+\.\d+$/);
});
