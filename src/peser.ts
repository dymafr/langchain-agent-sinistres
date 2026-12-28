// npm run peser ["question"] : ce que l'agent envoie, avant même la question.
import { randomUUID } from "node:crypto";
import { agent } from "./agent.ts";
import { outilsArtisans, reseau } from "./artisans.ts";
import { enLigne, mesurer } from "./compteur.ts";
import { VERSION, lireConsignes } from "./consignes.ts";
import { contexteDe } from "./contexte.ts";
import { modele } from "./modele.ts";
import { contrats } from "./specialistes.ts";

const question = process.argv[2]
  ?? "Quelle est la franchise de Mme Valmont ?";
const context = await contexteDe("c.dumont");
const outils = [
  ...agent.options.tools!, ...await outilsArtisans(context.identifiant),
];

async function peser(consignes: string, tools: typeof outils) {
  const { usage_metadata } = await modele.bindTools(tools).invoke([
    { role: "system", content: consignes },
    { role: "user", content: question },
  ]);
  return usage_metadata!.input_tokens;
}
const seule = await peser("Réponds.", []);
const avecConsignes = await peser(lireConsignes(VERSION), []);
const complete = await peser(lireConsignes(VERSION), outils);
console.log("Question      ", seule, "jetons");
console.log("Consignes     ", avecConsignes - seule, "jetons");
console.log(`${outils.length} outils     `, complete - avecConsignes, "jetons");

// La même question, à l'agent complet, puis au spécialiste.
for (const [nom, repondant] of Object.entries({ agent, contrats })) {
  const mesure = await mesurer((callbacks) => repondant.invoke(
    { messages: [{ role: "user", content: question }] },
    { context, callbacks, configurable: { thread_id: randomUUID() } },
  ));
  console.log(`\n${nom} : ${enLigne(mesure)}`);
  console.log(mesure.resultat.messages.at(-1)?.text);
}
await reseau.close();
