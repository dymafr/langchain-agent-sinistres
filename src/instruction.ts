// L'instruction d'un sinistre, étape par étape.
import {
  END, START, StateGraph, StateSchema, type GraphNode,
} from "@langchain/langgraph";
import * as z from "zod";
import { FICHE, lireDeclaration } from "./fiche.ts";

// L'état : ce que les étapes se passent.
export const ETAT = new StateSchema({
  dossier: z.string(),
  date: z.iso.date(), // celle du sinistre
  declaration: z.string(),
  fiche: FICHE.optional(),
});

const lire: GraphNode<typeof ETAT> = async ({ date, declaration }) => {
  const fiche = await lireDeclaration(`Le ${date} : ${declaration}`);
  return { fiche };
};

export const instruction = new StateGraph(ETAT)
  .addNode("lire", lire)
  .addEdge(START, "lire")
  .addEdge("lire", END)
  .compile();
