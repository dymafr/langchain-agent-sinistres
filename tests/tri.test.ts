import assert from "node:assert/strict";
import { test } from "node:test";

process.env.GOOGLE_API_KEY ??= "valeur-de-test";
const { orienter } = await import("../src/tri.ts");

test("une urgence passe avant tout le reste", () => {
  const avis = { objet: "declaration", confiance: 0.5, urgence: 0.9 } as const;
  assert.equal(orienter(avis), "un gestionnaire, tout de suite");
});

test("un objet incertain va à un gestionnaire", () => {
  const avis = { objet: "suivi", confiance: 0.5, urgence: 0 } as const;
  assert.equal(orienter(avis), "un gestionnaire, à trier");
});

test("une question claire va à l'agent, jamais une réclamation", () => {
  const avis = { confiance: 0.95, urgence: 0 };
  assert.equal(orienter({ ...avis, objet: "question" }), "l'agent");
  assert.equal(orienter({ ...avis, objet: "reclamation" }), "un gestionnaire");
});
