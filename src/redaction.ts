// La rédaction d'un avis : un graphe à part, avec son propre état.
import {
  END, MessagesValue, START, StateGraph, StateSchema, type GraphNode,
} from "@langchain/langgraph";
import * as z from "zod";
import { CONTEXTE, type Contexte } from "./contexte.ts";
import { relire } from "./relecture.ts";

// Son état. Un champ de même nom que dans le dossier en reçoit la valeur.
export const BROUILLON = new StateSchema({
  constats: z.array(z.string()),
  messages: MessagesValue,
  essais: z.number().default(0), // combien d'avis l'agent a écrits
  avis: z.string().optional(),
  defauts: z.array(z.string()).optional(),
});
// Ce qui en sort. Le reste, brouillons compris, ne quitte pas ce graphe.
const SORTIE = new StateSchema({
  avis: z.string().optional(),
  defauts: z.array(z.string()).optional(),
});

export type EtapeRedaction = GraphNode<typeof BROUILLON, Contexte>;

/** L'étape qui écrit est un paramètre : les tests en donnent une fausse. */
export const redaction = (conseiller: EtapeRedaction) =>
  new StateGraph(BROUILLON, { output: SORTIE, context: CONTEXTE })
    // Un délai, sans secours : le dossier s'arrête, et il reprendra ici.
    .addNode("conseiller", conseiller, { timeout: 120_000 })
    .addNode("relire", relire, { ends: ["conseiller", END] })
    .addEdge(START, "conseiller")
    .addEdge("conseiller", "relire")
    .compile();
