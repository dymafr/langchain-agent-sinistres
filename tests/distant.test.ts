import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { creerAdaptateur } from "../src/fourni/adaptateur.ts";
import { creerSuiviDistant, relire } from "../src/fourni/distant.ts";
import { calculerCout } from "../src/tarifs.ts";

const RACINE = join(import.meta.dirname, "..");
const infos = { ls_model_name: "claude-haiku-5-5" };
const mot = (texte: string) => ["messages", [{ type: "ai", id: "m1", content: texte, tool_call_chunks: [] }, infos]] as const;

test("le flux du serveur donne les mêmes événements que l'agent sur place", () => {
  const traduire = creerAdaptateur(), suivre = creerSuiviDistant(calculerCout);
  const flux = [
    mot("Bon"), mot("jour."),
    ["updates", { model_request: { messages: [{ type: "ai", id: "m1", content: "Bonjour.", usage_metadata: { input_tokens: 1000, output_tokens: 100, total_tokens: 1100 } }] } }],
    ["tools", { event: "on_tool_start", toolCallId: "a1", name: "lire_contrat", input: '{"dossier":"ORM-2058"}' }],
    ["tools", { event: "on_tool_end", toolCallId: "a1", name: "lire_contrat", output: { type: "tool", content: '{"formule":"Confort"}', tool_call_id: "a1", status: "success", artifact: { contrat: { formule: "Confort" } } } }],
  ] as const;
  const recus = flux.flatMap(([mode, donnees]) => [...suivre(mode, donnees), ...traduire([], mode, relire(mode, donnees))]);
  assert.deepEqual(recus.map((e) => e.type), ["modele.debut", "message.morceau", "message.morceau", "modele.fin", "outil.debut", "outil.fin", "contrat.lu"]);
  const fin = recus.find((e) => e.type === "modele.fin")!;
  assert.deepEqual([fin.entree, fin.sortie, fin.appelId], [1000, 100, "m1"]);
  assert.ok(Math.abs(fin.cout! - 0.00015) < 1e-9);
});

test("un outil en erreur le reste après le passage en JSON", () => {
  const donnees = { event: "on_tool_end", toolCallId: "a1", name: "lire_contrat", output: { type: "tool", content: "Accès refusé.", tool_call_id: "a1", status: "error" } };
  assert.deepEqual(creerAdaptateur()([], "tools", relire("tools", donnees)), [{ type: "outil.erreur", appelId: "a1", erreur: "Accès refusé." }]);
});

test("chaque graphe déclaré au serveur existe dans le projet", async () => {
  const { graphs, node_version } = JSON.parse(await readFile(join(RACINE, "langgraph.json"), "utf8"));
  assert.equal(node_version, "24");
  for (const adresse of Object.values<string>(graphs)) {
    const [fichier, nom] = adresse.split(":");
    const code = await readFile(join(RACINE, fichier!), "utf8");
    assert.match(code, new RegExp(`export const ${nom} =`));
  }
});
