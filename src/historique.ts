// Une longue conversation coûte plus cher à chaque message : on la résume.
import { summarizationMiddleware } from "langchain";
import { modele } from "./modele.ts";

const CONSIGNE = `Résume cette conversation entre un gestionnaire et son agent.
Garde, dossier par dossier : la référence, les montants, les dates,
les pièces reçues ou manquantes, et ce qui a été décidé.
Garde aussi la liste des questions posées par le gestionnaire.
N'ajoute rien, ne calcule rien. Réponds seulement par le résumé.

{messages}`;

export const historique = summarizationMiddleware({
  model: modele,
  trigger: { messages: 20 }, // à partir de vingt messages…
  keep: { messages: 4 }, // … garder les quatre derniers, résumer le reste
  summaryPrompt: CONSIGNE,
  summaryPrefix: "Résumé du début de la conversation :",
});
