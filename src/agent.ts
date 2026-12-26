import { randomUUID } from "node:crypto";
import { MemorySaver } from "@langchain/langgraph";
import { createAgent, dynamicSystemPromptMiddleware } from "langchain";
import { modele } from "./modele.ts";
import { modeleSelonDossier, outilsSelonDroits } from "./aiguillage.ts";
import { budget } from "./budget.ts";
import { confidentialite } from "./confidentialite.ts";
import { CONSIGNES, situation } from "./consignes.ts";
import { CONTEXTE, contexteDe, type Contexte } from "./contexte.ts";
import { demanderPiece } from "./demandes.ts";
import { remplirFiche } from "./fiche.ts";
import { historique } from "./historique.ts";
import { controleMontants } from "./montants.ts";
import {
  armoire, preferencesDe, retenirPreference,
} from "./preferences.ts";
import { robustesse } from "./robustesse.ts";
import {
  lireContrat, lireSuivi, mesDossiers, trouverDossier,
} from "./outils.ts";

export const agent = createAgent({
  model: modele,
  systemPrompt: CONSIGNES,
  tools: [
    mesDossiers, trouverDossier, lireContrat, lireSuivi,
    remplirFiche, demanderPiece, retenirPreference,
  ],
  contextSchema: CONTEXTE,
  checkpointer: new MemorySaver(),
  store: armoire,
  middleware: [
    dynamicSystemPromptMiddleware<Contexte>(async (_etat, runtime) =>
      situation(new Date(), runtime.context.nom)
        + await preferencesDe(runtime.store!, runtime.context.identifiant)),
    modeleSelonDossier, outilsSelonDroits,
    historique,
    ...confidentialite,
    ...robustesse,
    controleMontants,
    budget({ maximum: 20_000 }), // jetons par demande
  ],
}).withConfig({ recursionLimit: 200 }); // 25 étapes par défaut

// npm run agent : une question dans le terminal, sans la console.
if (import.meta.main) {
  const declaration = "Le flexible sous l'évier a lâché cette nuit. La cuisine est inondée.";
  const resultat = await agent.invoke(
    { messages: [{ role: "user", content: declaration }] },
    {
      context: await contexteDe("c.dumont"),
      configurable: { thread_id: randomUUID() },
    },
  );
  console.log(resultat.messages.at(-1)?.text);
}
