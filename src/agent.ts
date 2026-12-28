import { randomUUID } from "node:crypto";
import type { LanguageModelLike } from "@langchain/core/language_models/base";
import { createAgent, dynamicSystemPromptMiddleware } from "langchain";
import { modele } from "./modele.ts";
import { artisans } from "./artisans.ts";
import { modeleSelonDossier, outilsSelonDroits } from "./aiguillage.ts";
import { budget } from "./budget.ts";
import { controleCitations } from "./citations.ts";
import { chercherClause } from "./clauses.ts";
import { confidentialite } from "./confidentialite.ts";
import { VERSION, lireConsignes, situation } from "./consignes.ts";
import { CONTEXTE, contexteDe, type Contexte } from "./contexte.ts";
import { sauvegarde } from "./conversations.ts";
import { lireCourrier } from "./courriers.ts";
import { demanderPiece } from "./demandes.ts";
import { demanderDevis } from "./devis.ts";
import { remplirFiche } from "./fiche.ts";
import { historique } from "./historique.ts";
import { controleMontants } from "./montants.ts";
import {
  armoire, preferencesDe, retenirPreference,
} from "./preferences.ts";
import { plafondMensuel } from "./plafond.ts";
import { prudence } from "./prudence.ts";
import { robustesse } from "./robustesse.ts";
import {
  lireContrat, lireSuivi, mesDossiers, trouverDossier,
} from "./outils.ts";
import { validation } from "./validation.ts";

/** Le même agent, avec ce modèle et cette version des consignes. */
export const agentAvec = (
  model: LanguageModelLike, version = VERSION,
) => createAgent({
  model,
  systemPrompt: lireConsignes(version),
  tools: [
    mesDossiers, trouverDossier, lireContrat, lireSuivi, lireCourrier,
    chercherClause, remplirFiche, demanderPiece, retenirPreference,
    demanderDevis,
  ],
  contextSchema: CONTEXTE,
  checkpointer: sauvegarde,
  store: armoire,
  middleware: [
    dynamicSystemPromptMiddleware<Contexte>(async (_etat, runtime) =>
      situation(new Date(), runtime.context.nom)
        + await preferencesDe(runtime.store!, runtime.context.identifiant)),
    modeleSelonDossier, outilsSelonDroits, artisans, prudence,
    validation, historique,
    ...confidentialite,
    ...robustesse,
    controleMontants, controleCitations,
    budget({ maximum: 20_000 }), // jetons par demande
    plafondMensuel(), // dollars par gestionnaire et par mois
  ],
}).withConfig({
  recursionLimit: 200, // 25 étapes par défaut
  metadata: { consignes: version }, // écrite sur chaque trace
});

export const agent = agentAvec(modele);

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
