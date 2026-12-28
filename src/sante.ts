// Un petit graphe sans modèle : le serveur joint-il nos trois bases ?
import {
  END, START, StateGraph, StateSchema, type GraphNode,
} from "@langchain/langgraph";
import * as z from "zod";
import { ecrire, interroger } from "./base.ts";
import { base } from "./points.ts";

const ETAT = new StateSchema({ muettes: z.array(z.string()) });

const sonder: GraphNode<typeof ETAT> = async () => {
  const essais = await Promise.allSettled([
    interroger("select 1", []),
    ecrire("select 1", []),
    base.query("select 1"),
  ]);
  const roles = ["lecture", "écriture", "mémoire"];
  const muettes = roles.filter((_, i) => essais[i].status === "rejected");
  return { muettes };
};

export const sante = new StateGraph(ETAT)
  .addNode("sonder", sonder)
  .addEdge(START, "sonder")
  .addEdge("sonder", END)
  .compile();
