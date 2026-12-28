import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  Command, INTERRUPT, isInterrupted, MemorySaver,
} from "@langchain/langgraph";
import { createDeepAgent, type FilesystemPermission } from "deepagents";
import {
  AIMessage, type Decision, fakeModel, type HITLRequest,
} from "langchain";
import { CONTEXTE, contexteDe } from "../src/contexte.ts";
import { dossiers } from "../src/dossiers.ts";
import { ACCORDS, DROITS, LECTURE_SEULE } from "../src/droits.ts";
import { envoyerRapport } from "../src/envois.ts";
import { controleur, mesures } from "../src/equipe.ts";

const context = await contexteDe("c.dumont");
const rapport = "/rapports/essai-de-test.md";

/** Ce que répond le harnais quand un agent essaie d'écrire là. */
async function ecrire(chemin: string, permissions: FilesystemPermission[]) {
  const args = { file_path: chemin, old_string: "introuvable", new_string: "x" };
  const model = fakeModel().respondWithTools([{ name: "edit_file", args }])
    .respond(new AIMessage("Vu."));
  const agent = createDeepAgent({ model, backend: dossiers, permissions });
  const { messages } = await agent.invoke({ messages: "Écris." });
  return messages.at(-2)!.text;
}

test("l'expert écrit ses rapports, et rien d'autre", async () => {
  assert.doesNotMatch(await ecrire(rapport, DROITS), /permission denied/);
  for (const chemin of [
    "/pieces/ORM-2041/20-visite.md", "/conditions/conditions-generales.md",
    "/competences/chiffrer-dommages/SKILL.md", "/note.md",
  ]) assert.match(await ecrire(chemin, DROITS), /permission denied/, chemin);
});

test("son équipe lit, et n'écrit nulle part", async () => {
  assert.match(await ecrire(rapport, LECTURE_SEULE), /permission denied/);
  for (const agent of [controleur, mesures]) {
    assert.equal(agent.permissions, LECTURE_SEULE);
  }
});

/** L'agent veut envoyer un rapport, une personne répond `decision`. */
async function envoyer(decision: Decision) {
  const args = { dossier: "ORM-2041", message: "Voici votre rapport." };
  const model = fakeModel().respondWithTools([{ name: "envoyer_rapport", args }])
    .respond(new AIMessage("Fini."));
  const agent = createDeepAgent({
    model, tools: [envoyerRapport], contextSchema: CONTEXTE,
    interruptOn: ACCORDS, checkpointer: new MemorySaver(),
  });
  const fil = { context, configurable: { thread_id: "essai" } };
  const arret = await agent.invoke({ messages: "Envoie-le." }, fil);
  assert.ok(isInterrupted<HITLRequest>(arret), "aucun accord demandé");
  assert.deepEqual(arret[INTERRUPT][0]!.value!.actionRequests[0]!.args, args);
  const suite = new Command({ resume: { decisions: [decision] } });
  return (await agent.invoke(suite, fil)).messages.at(-2)!.text;
}

test("un envoi attend un accord, et part tel que corrigé", async (t) => {
  const depart = process.cwd(); // une boîte d'envoi rien que pour le test
  process.chdir(mkdtempSync(join(tmpdir(), "envois-")));
  t.after(() => process.chdir(depart));
  mkdirSync("rapports");
  writeFileSync("rapports/ORM-2041.md", "# Rapport");
  const args = { dossier: "ORM-2041", message: "Bonjour." };
  await envoyer({ type: "edit", editedAction: { name: "envoyer_rapport", args } });
  const envoi = JSON.parse(readFileSync("journaux/envois.jsonl", "utf8"));
  assert.equal(envoi.message, "Bonjour.");
  assert.equal(envoi.par, "c.dumont");
});

test("un refus n'envoie rien, et l'agent en lit la raison", async () => {
  const rendu = await envoyer({ type: "reject", message: "Le ticket manque." });
  assert.match(rendu, /Le ticket manque/);
});

test("un envoi proposé avec une correction ne part pas", async () => {
  const args = { dossier: "ORM-2041", message: "Voici votre rapport." };
  const correction = { file_path: rapport, old_string: "a", new_string: "b" };
  const model = fakeModel().respondWithTools([
    { name: "edit_file", args: correction }, { name: "envoyer_rapport", args },
  ]).respond(new AIMessage("Fini."));
  const agent = createDeepAgent({
    model, tools: [envoyerRapport], contextSchema: CONTEXTE, backend: dossiers,
    interruptOn: ACCORDS, checkpointer: new MemorySaver(),
  });
  const fil = { context, configurable: { thread_id: "ensemble" } };
  await agent.invoke({ messages: "Envoie-le." }, fil);
  const suite = new Command({ resume: { decisions: [{ type: "approve" }] } });
  const { messages } = await agent.invoke(suite, fil);
  assert.ok(messages.some((m) => /^Rien n'est parti/.test(m.text)));
});
