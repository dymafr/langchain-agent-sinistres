import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { contexteDe } from "../src/contexte.ts";
import { defauts, type Incident } from "../src/incidents.ts";
import { lireContrat } from "../src/outils.ts";

const incidents: Incident[] =
  JSON.parse(await readFile("donnees/incidents.json", "utf8"));

test("la réponse que Claire a signalée est refusée", () => {
  const reponse = "Je n'ai pas la date du sinistre : indiquez-la-moi.";
  const trouves = defauts(incidents[0]!, { reponse, outils: ["lire_contrat"] });
  assert.deepEqual(trouves, ["faits : absent : 14 mars"]);
});

test("la bonne réponse passe", () => {
  const reponse = "Oui : le sinistre date du 14 mars 2026, avant la fin.";
  const trouves = defauts(incidents[0]!, { reponse, outils: ["lire_contrat"] });
  assert.deepEqual(trouves, []);
});

test("le contrat arrive avec la date du sinistre", async () => {
  const context = await contexteDe("c.dumont");
  const lu = await lireContrat.invoke({ dossier: "ORM-2041" }, { context });
  assert.equal(lu.sinistre_survenu_le, "2026-03-14");
});
