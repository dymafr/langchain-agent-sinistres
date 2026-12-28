import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { VERSION } from "../src/consignes.ts";
import { versionDans } from "../src/qualite.ts";

test("la version lue est celle que l'agent utilise", () => {
  const code = readFileSync("src/consignes.ts", "utf8");
  assert.equal(versionDans(code), VERSION);
});

test("aucune version : une erreur, jamais un feu vert", () => {
  assert.throws(() => versionDans("export const REGLES = [];"), /Aucune version/);
});

// Réécrit la version en service sous le même numéro, et la mesure à zéro.
const RETOUCHE = `
  import { appendFileSync } from "node:fs";
  import { VERSION } from "./src/consignes.ts";
  import { ecrireMesures, lireMesures } from "./src/mesures.ts";
  const mesures = lireMesures(VERSION);
  appendFileSync("consignes/" + VERSION + ".md", "Réponds en une phrase vague.");
  ecrireMesures(VERSION, mesures.map((mesure) => ({ ...mesure, reussis: 0 })));
`;

test("une version réécrite sous le même numéro est refusée", (t) => {
  const copie = mkdtempSync(path.join(tmpdir(), "qualite-"));
  t.after(() => rmSync(copie, { recursive: true }));
  for (const nom of ["src", "consignes", "mesures", "donnees", "package.json"]) {
    cpSync(nom, path.join(copie, nom), { recursive: true });
  }
  const jouer = (commande: string, ...suite: string[]) =>
    spawnSync(commande, suite, { cwd: copie, encoding: "utf8" });
  jouer("git", "init", "-q", "-b", "main");
  jouer("git", "add", "-A");
  jouer("git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
    "-c", "commit.gpgsign=false", "commit", "-qm", "En service");

  const avant = jouer("node", "src/qualite.ts", "main");
  assert.equal(avant.status, 0, avant.stderr);

  const retouche = jouer("node", "--input-type=module", "-e", RETOUCHE);
  assert.equal(retouche.status, 0, retouche.stderr);
  const apres = jouer("node", "src/qualite.ts", "main");
  assert.equal(apres.status, 1);
  assert.match(apres.stderr, /créez une version/);
});
