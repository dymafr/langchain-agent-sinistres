// Le guichet : il répond tout de suite, et confie les longs travaux à l'expert.
import { type AsyncSubAgent, createDeepAgent } from "deepagents";
import { CONTEXTE } from "./contexte.ts";
import { modele } from "./modele.ts";
import { lireContrat } from "./outils.ts";

const expert: AsyncSubAgent = {
  name: "expert",
  description: "Rédige le rapport d'expertise d'un dossier, en quelques "
    + "minutes. Donner le numéro du dossier.",
  graphId: "expert", // son nom dans langgraph.json
};

export const guichet = createDeepAgent({
  model: modele,
  systemPrompt: `Tu aides un gestionnaire de sinistres. Deux phrases au plus.
Un rapport se confie à l'expert, puis tu rends la main sans attendre.
Quand l'expert a fini, donne sa conclusion.
Ne cite jamais l'identifiant d'une tâche.`,
  tools: [lireContrat],
  contextSchema: CONTEXTE,
  subagents: [expert],
});
