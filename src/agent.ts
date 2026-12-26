import { createAgent } from "langchain";
import { modele } from "./modele.ts";
import { remplirFiche } from "./fiche.ts";
import { lireContrat, lireSuivi, trouverDossier } from "./outils.ts";

const CONSIGNES = `Tu instruis les sinistres d'Ormelune,
un assureur habitation.
Si tu reçois une déclaration, remplis sa fiche,
résume les faits,
puis dis si le sinistre est garanti,
avec quelle franchise,
et quelles pièces manquent.
Quatre phrases au plus.
Si tu reçois une question, réponds seulement
à cette question, en une phrase.
Ne calcule aucun montant d'indemnité.
Réponds en français, sans mise en forme.`;

export const agent = createAgent({
  model: modele,
  systemPrompt: CONSIGNES,
  tools: [trouverDossier, lireContrat, lireSuivi, remplirFiche],
});

// npm run agent : une question dans le terminal, sans la console.
if (import.meta.main) {
  const declaration = "Le flexible sous l'évier a lâché cette nuit. La cuisine est inondée.";
  const resultat = await agent.invoke({
    messages: [{ role: "user", content: declaration }],
  });
  console.log(resultat.messages.at(-1)?.text);
}
