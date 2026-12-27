// L'instruction d'un sinistre, étape par étape.
import { randomUUID } from "node:crypto";
import type { StructuredToolInterface } from "@langchain/core/tools";
import {
  END, MessagesValue, ReducedValue, START, StateGraph, StateSchema,
  type GraphNode, type LangGraphRunnableConfig,
} from "@langchain/langgraph";
import { AIMessage, HumanMessage } from "langchain";
import * as z from "zod";
import { agent } from "./agent.ts";
import { selonFiche, selonRegles, selonRelecture } from "./chemins.ts";
import { chercherClause } from "./clauses.ts";
import { CONTEXTE, type Contexte } from "./contexte.ts";
import { FICHE, lireDeclaration } from "./fiche.ts";
import { lireContrat } from "./outils.ts";
import { constater } from "./pieces.ts";
import { motifsDeRefus } from "./regles.ts";
import { defautsDe } from "./relecture.ts";

// L'état : ce que les étapes se passent.
export const ETAT = new StateSchema({
  dossier: z.string(),
  date: z.iso.date(), // celle du sinistre
  declaration: z.string(),
  pieces: z.array(z.string()), // les fichiers reçus
  fiche: FICHE.optional(),
  contrat: z.object({
    garanties: z.array(z.string()),
    valable_jusqu_au: z.string(),
  }).optional(),
  refus: z.array(z.string()).optional(),
  constats: new ReducedValue(z.array(z.string()).default(() => []), {
    reducer: (constats, ajout) => [...constats, ...ajout],
  }),
  avis: z.string().optional(),
  defauts: z.array(z.string()).optional(),
  essais: z.number().default(0), // combien d'avis l'agent a écrits
  messages: MessagesValue, // chaque étape ajoute les siens
});
type Etape = GraphNode<typeof ETAT, Contexte>;

const lire: Etape = async ({ dossier, date, declaration }) => {
  const fiche = await lireDeclaration(`Le ${date} : ${declaration}`);
  const demande = `Dossier ${dossier}, sinistre du ${date}.
Déclaration : « ${declaration} »
Écris ton avis pour le gestionnaire.
Soixante mots au plus, avec l'article qui le justifie.`;
  return { fiche, messages: [new HumanMessage(demande)] };
};

/** Appelle un outil sans passer par le modèle, et garde les deux messages. */
async function appeler(
  outil: StructuredToolInterface,
  args: Record<string, string>,
  execution: LangGraphRunnableConfig<Contexte>,
) {
  const appel = {
    type: "tool_call" as const, id: randomUUID(), name: outil.name, args,
  };
  const resultat = await outil.invoke(appel, execution);
  return [new AIMessage({ content: "", tool_calls: [appel] }), resultat];
}

const consulter: Etape = async ({ dossier }, execution) => {
  const messages = await appeler(lireContrat, { dossier }, execution);
  return { contrat: JSON.parse(messages.at(-1).text), messages };
};

const chercher: Etape = async ({ declaration }, execution) => {
  const question = `Qu'est-ce qui est couvert, et exclu ? ${declaration}`;
  const messages = await appeler(chercherClause, { question }, execution);
  return { messages };
};

const controler: Etape = ({ date, fiche, contrat }) => {
  const refus = motifsDeRefus(date, fiche!, contrat!);
  const constat = `Motifs de refus trouvés par notre code :
${refus.join(" ") || "aucun."} Ton avis ne les contredit pas.`;
  return { refus, messages: [new HumanMessage(constat)] };
};

const alerter: Etape = ({ dossier }) => {
  const avis = `Dossier ${dossier} : la déclaration signale un blessé.
Aucune instruction automatique. Appelez l'assuré.`;
  return { avis };
};

const refuser: Etape = ({ dossier, refus }) => {
  const avis = `Dossier ${dossier} : refus proposé. ${refus!.join(" ")}
Relisez le dossier avant d'écrire à l'assuré.`;
  return { avis };
};

/** Une seule pièce : cette étape ne reçoit pas l'état du dossier. */
const analyser = async (
  { piece }: { piece: string },
): Promise<typeof ETAT.Update> => {
  return { constats: [await constater(piece)] };
};

const conseiller: Etape = async (
  { messages, constats, essais }, { context },
) => {
  const liste = constats.join("\n") || "aucune.";
  const pieces = new HumanMessage(`Pièces du dossier :\n${liste}`);
  const reponse = await agent.invoke({ messages: [pieces, ...messages] }, {
    context: context!, configurable: { thread_id: randomUUID() },
  });
  const avis = reponse.messages.at(-1)!.text;
  return { avis, messages: [new AIMessage(avis)], essais: essais + 1 };
};

const relire: Etape = ({ avis }) => {
  const defauts = defautsDe(avis!);
  if (defauts.length === 0) return { defauts };
  const demande = `Contrôle de ton avis : ${defauts.join(" ")}
Réécris-le en corrigeant ces défauts, sans parler du contrôle.`;
  return { defauts, messages: [new HumanMessage(demande)] };
};

export const instruction = new StateGraph(ETAT, CONTEXTE)
  .addNode("lire", lire)
  .addNode("consulter", consulter)
  .addNode("chercher", chercher)
  .addNode("controler", controler)
  .addNode("alerter", alerter)
  .addNode("refuser", refuser)
  .addNode("analyser", analyser)
  .addNode("conseiller", conseiller)
  .addNode("relire", relire)
  .addEdge(START, "lire")
  .addConditionalEdges("lire", selonFiche,
    ["alerter", "consulter", "chercher"])
  .addEdge(["consulter", "chercher"], "controler")
  .addConditionalEdges("controler", selonRegles,
    ["refuser", "analyser", "conseiller"])
  .addEdge("analyser", "conseiller")
  .addEdge("alerter", END)
  .addEdge("refuser", END)
  .addEdge("conseiller", "relire")
  .addConditionalEdges("relire", selonRelecture, ["conseiller", END])
  .compile();
