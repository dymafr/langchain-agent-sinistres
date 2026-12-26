// L'instruction d'un sinistre, étape par étape.
import { randomUUID } from "node:crypto";
import {
  END, START, StateGraph, StateSchema, type GraphNode,
} from "@langchain/langgraph";
import * as z from "zod";
import { agent } from "./agent.ts";
import { CONTEXTE, type Contexte } from "./contexte.ts";
import { FICHE, lireDeclaration } from "./fiche.ts";
import { lireContrat } from "./outils.ts";
import { motifsDeRefus } from "./regles.ts";

// L'état : ce que les étapes se passent.
export const ETAT = new StateSchema({
  dossier: z.string(),
  date: z.iso.date(), // celle du sinistre
  declaration: z.string(),
  fiche: FICHE.optional(),
  contrat: z.object({
    garanties: z.array(z.string()),
    valable_jusqu_au: z.string(),
  }).optional(),
  refus: z.array(z.string()).optional(),
  avis: z.string().optional(),
});
type Etape = GraphNode<typeof ETAT, Contexte>;

const lire: Etape = async ({ date, declaration }) => {
  const fiche = await lireDeclaration(`Le ${date} : ${declaration}`);
  return { fiche };
};

const consulter: Etape = async ({ dossier }, execution) => {
  const contrat = await lireContrat.invoke({ dossier }, execution);
  return { contrat };
};

const controler: Etape = ({ date, fiche, contrat }) => {
  return { refus: motifsDeRefus(date, fiche!, contrat!) };
};

const conseiller: Etape = async (etat, { context }) => {
  const { dossier, date, declaration, refus } = etat;
  const demande = `Dossier ${dossier}, sinistre du ${date}.
Déclaration : « ${declaration} »
Motifs de refus trouvés par notre code : ${refus!.join(" ") || "aucun."}
Écris ton avis pour le gestionnaire, sans contredire ces motifs.`;

  const { messages } = await agent.invoke(
    { messages: [{ role: "user", content: demande }] },
    { context: context!, configurable: { thread_id: randomUUID() } },
  );
  return { avis: messages.at(-1)!.text };
};

export const instruction = new StateGraph(ETAT, CONTEXTE)
  .addNode("lire", lire)
  .addNode("consulter", consulter)
  .addNode("controler", controler)
  .addNode("conseiller", conseiller)
  .addEdge(START, "lire")
  .addEdge("lire", "consulter")
  .addEdge("consulter", "controler")
  .addEdge("controler", "conseiller")
  .addEdge("conseiller", END)
  .compile();
