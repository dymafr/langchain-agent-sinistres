import { createAgent, dynamicSystemPromptMiddleware } from "langchain";
import { modele } from "./modele.ts";
import { CONSIGNES, situation } from "./consignes.ts";
import { remplirFiche } from "./fiche.ts";
import { lireContrat, lireSuivi, trouverDossier } from "./outils.ts";

export const agent = createAgent({
  model: modele,
  systemPrompt: CONSIGNES,
  tools: [trouverDossier, lireContrat, lireSuivi, remplirFiche],
  middleware: [dynamicSystemPromptMiddleware(() => situation(new Date()))],
});

// npm run agent : une question dans le terminal, sans la console.
if (import.meta.main) {
  const declaration = "Le flexible sous l'évier a lâché cette nuit. La cuisine est inondée.";
  const resultat = await agent.invoke({
    messages: [{ role: "user", content: declaration }],
  });
  console.log(resultat.messages.at(-1)?.text);
}
