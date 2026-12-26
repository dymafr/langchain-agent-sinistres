import { test } from "node:test";
import assert from "node:assert/strict";

const { masquer, reglagesDeTrace } = await import("../src/traces.ts");
const claire = { identifiant: "c.dumont", nom: "Claire Dumont", dossiers: ["ORM-2041"], peutDemander: true };

test("une demande porte son dossier, son gestionnaire et la version", () => {
  const { metadata } = reglagesDeTrace("ORM-2041", claire);
  assert.equal(metadata.dossier, "ORM-2041");
  assert.equal(metadata.gestionnaire, "c.dumont");
  assert.match(metadata.version, /^\d+\.\d+\.\d+$/);
});

test("sans suivi, rien ne part", () => {
  process.env.LANGSMITH_TRACING = "false";
  assert.deepEqual(reglagesDeTrace("ORM-2041", claire).callbacks, []);
});

test("téléphone, e-mail et IBAN ne partent pas en clair", () => {
  const recu = {
    tel: "au 06 39 98 12 34",
    mail: "ines.valmont@courriel.example",
    iban: "FR76 9999 9000 0112 3456 7890 189",
  };
  assert.deepEqual(masquer(recu), {
    tel: "au [téléphone]", mail: "[e-mail]", iban: "[IBAN]",
  });
});

test("une référence et une date restent lisibles", () => {
  const question = "ORM-2041, contrat FC-208814, sinistre du 14/03/2026";
  assert.deepEqual(masquer({ question }), { question });
});
