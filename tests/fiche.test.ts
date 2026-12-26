import { test } from "node:test";
import assert from "node:assert/strict";

// Le modèle n'est jamais appelé : une fausse clé suffit.
process.env.ANTHROPIC_API_KEY ??= "aucune";
const { remplirFiche } = await import("../src/fiche.ts");
const { contexteDe } = await import("../src/contexte.ts");
const context = await contexteDe("c.dumont");

const fiche = (piece: string) => ({
  dossier: "ORM-2041", cause: "Eau" as const, date: null, blesses: null,
  zones: [{ piece, dommage: null }],
});

test("une pièce du logement est acceptée", async () => {
  assert.equal(await remplirFiche.invoke(fiche("Cuisine"), { context }), "Fiche remplie.");
});

test("une pièce inconnue est refusée, avec les pièces permises", async () => {
  await assert.rejects(
    remplirFiche.invoke(fiche("Salle à manger"), { context }),
    /Pièce inconnue : Salle à manger\.\nPièces de ce logement : Cuisine, Salon/,
  );
});
