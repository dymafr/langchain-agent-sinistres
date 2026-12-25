// npm run cout : ce que coûte la lecture des déclarations.
import { readFile } from "node:fs/promises";
import { AIMessage } from "langchain";
import { agent } from "./agent.ts";
import { calculerCout } from "./tarifs.ts";

const fichier = await readFile("donnees/dossiers.json", "utf8");
const dossiers = JSON.parse(fichier);
let total = 0;

for (const { id, declaration } of dossiers) {
  const { messages } = await agent.invoke({
    messages: [{ role: "user", content: declaration }],
  });
  for (const message of messages.filter(AIMessage.isInstance)) {
    const modele = message.response_metadata.model as string;
    const entree = message.usage_metadata?.input_tokens ?? 0;
    const sortie = message.usage_metadata?.output_tokens ?? 0;
    const cout = calculerCout({ modele, entree, sortie });
    if (cout === undefined) throw new Error(`Tarif inconnu : ${modele}`);
    console.log(`${id} : ${entree} + ${sortie} jetons, ${cout.toFixed(6)} $`);
    total += cout;
  }
}

const mille = (total / dossiers.length) * 1000;
console.log(`\n1 000 déclarations : ${mille.toFixed(2)} $`);
