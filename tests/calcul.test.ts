import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { BAC, calculer, executer } from "../src/calcul.ts";
import { contexteDe } from "../src/contexte.ts";

// Ces tests lancent de vrais conteneurs, si l'image est déjà sur la machine.
const image = spawnSync("docker", ["image", "inspect", "node:26-alpine"]);
const skip = image.status !== 0 && "image node:26-alpine absente";

test("le bac à sable n'a ni réseau, ni droit d'écrire", () => {
  const options = BAC.join(" ");
  assert.match(options, /--network none/);
  assert.match(options, /--read-only --user node --cap-drop ALL/);
  assert.match(options, /--memory 256m --memory-swap 256m/);
  assert.doesNotMatch(options, /--volume|--mount|--env|-v /);
});

test("on ne calcule que sur ses propres dossiers", async () => {
  const context = await contexteDe("k.haddad");
  const appel = { fichier: "/pieces/ORM-2041/20-visite.md", code: "" };
  await assert.rejects(calculer.invoke(appel, { context }), /Accès refusé/);
  const autre = { context: await contexteDe("c.dumont") };
  const absent = { fichier: "/pieces/ORM-2041/absent.csv", code: "" };
  assert.match(await calculer.invoke(absent, autre), /introuvable/);
  const court = { fichier: "20-visite.md", code: "" };
  assert.match(await calculer.invoke(court, autre), /Chemin attendu/);
});

test("un programme lit la pièce, et rien d'autre", { skip }, async () => {
  assert.equal(await executer("console.log(texte.length)", "12 m²"), "5\n");
  const erreur = await executer('await fetch("https://example.com")', "");
  assert.match(erreur, /fetch failed/);
});

test("une erreur revient à l'agent, qui peut corriger", { skip }, async () => {
  assert.match(await executer("consol.log(1)", ""), /consol is not defined/);
});

test("une boucle infinie est arrêtée", { skip }, async () => {
  assert.match(await executer("while (true);", ""), /^Arrêté/);
});
