// npm run pannes -- <dossier> <nombre de pannes> : l'agent face aux pannes.
import { createAgent, tool, type AIMessage } from "langchain";
import * as z from "zod";
import { PanneBase } from "./base.ts";
import {
  CONTEXTE, contexteDe, verifierAcces, type Execution,
} from "./contexte.ts";
import { modele } from "./modele.ts";
import { robustesse } from "./robustesse.ts";

const [dossier = "ORM-2041", pannes = "0"] = process.argv.slice(2);
const depart = performance.now();
let restantes = Number(pannes);

const lireFranchise = tool(async (demande, execution: Execution) => {
  const temps = ((performance.now() - depart) / 1000).toFixed(1);
  console.log(`${temps} s | essai de lire_franchise`);
  if (restantes-- > 0) throw new PanneBase();
  verifierAcces(demande.dossier, execution);
  return "150 €"; // une valeur fixe suffit à l'essai
}, {
  name: "lire_franchise",
  description: "Lit la franchise d'un dossier.",
  schema: z.object({ dossier: z.string() }),
});

const agent = createAgent({
  model: modele,
  systemPrompt: "Tu instruis des sinistres. Réponds en une phrase.",
  tools: [lireFranchise],
  contextSchema: CONTEXTE,
  middleware: robustesse,
});

const question = `Quelle est la franchise du dossier ${dossier} ?`;
const { messages } = await agent.invoke(
  { messages: [{ role: "user", content: question }] },
  { context: await contexteDe("c.dumont") },
);
const [, , lu, reponse] = messages;
console.log(`\nLe modèle lit : ${lu?.text}`);
console.log(`\n${reponse?.text}`);
console.log(`Modèle : ${(reponse as AIMessage).response_metadata.model}`);
