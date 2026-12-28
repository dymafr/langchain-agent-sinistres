import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { createDeepAgent } from "deepagents";
import { AIMessage, fakeModel } from "langchain";
import { dossiers } from "../src/dossiers.ts";
import { controleur } from "../src/equipe.ts";

/** Les compétences qu'un agent se voit proposer, avec un faux modèle. */
async function proposees(skills: readonly string[]) {
  const model = fakeModel().respond(new AIMessage("Vu."));
  const agent = createDeepAgent({ model, backend: dossiers, skills: [...skills] });
  await agent.invoke({ messages: "Bonjour" });
  const consignes = model.calls[0]!.messages[0]!.text;
  return [...consignes.matchAll(/^- \*\*(.+?)\*\*: /gm)].map((m) => m[1]);
}

test("chaque dossier de competences/ est proposé à l'expert", async () => {
  const rangees = readdirSync("competences").sort();
  assert.deepEqual((await proposees(["/competences/"])).sort(), rangees);
});

test("le contrôleur ne connaît que le chiffrage", async () => {
  assert.deepEqual(await proposees(controleur.skills!), ["chiffrer-dommages"]);
});

test("les fichiers cités par une compétence existent", () => {
  for (const nom of readdirSync("competences")) {
    const texte = readFileSync(`competences/${nom}/SKILL.md`, "utf8");
    for (const [fichier] of texte.matchAll(/references\/[\w-]+\.md/g)) {
      assert.ok(existsSync(`competences/${nom}/${fichier}`), fichier);
    }
  }
});
