// L'instruction d'un sinistre, étape par étape.
import { randomUUID } from "node:crypto";
import type { StructuredToolInterface } from "@langchain/core/tools";
import {
  Command, END, interrupt, MessagesValue, ReducedValue, START,
  StateGraph, StateSchema, type GraphNode,
  type LangGraphRunnableConfig, type NodeError,
} from "@langchain/langgraph";
import { AIMessage, HumanMessage } from "langchain";
import * as z from "zod";
import { agent } from "./agent.ts";
import { PanneBase } from "./base.ts";
import {
  selonFiche, selonMontant, selonRegles, selonReponse,
} from "./chemins.ts";
import { chercherClause } from "./clauses.ts";
import { CONTEXTE, type Contexte } from "./contexte.ts";
import { demanderPiece } from "./demandes.ts";
import { FICHE, lireDeclaration } from "./fiche.ts";
import {
  calculer, DEVIS, lireDevis, REGLES, seuilDe,
} from "./indemnite.ts";
import { noter } from "./journal.ts";
import { lireMeteo } from "./meteo.ts";
import { lireContrat } from "./outils.ts";
import { constater } from "./pieces.ts";
import { points } from "./points.ts";
import { redaction, type EtapeRedaction } from "./redaction.ts";
import { motifsDeRefus } from "./regles.ts";
import { REPONSE, REPONSE_SIGNEE } from "./reponse.ts";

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
  demande: z.string().optional(), // le devis, demandé à l'assuré
  devis: DEVIS.optional(),
  indemnite: z.number().optional(), // en euros
  reponse: REPONSE_SIGNEE.optional(), // qui, quoi, quand
  regles: z.number().optional(), // absent des dossiers déjà commencés
  messages: MessagesValue, // chaque étape ajoute les siens
});
type Etape = GraphNode<typeof ETAT, Contexte>;

const lire: Etape = async ({ dossier, date, declaration }) => {
  const fiche = await lireDeclaration(`Le ${date} : ${declaration}`);
  const demande = `Dossier ${dossier}, sinistre du ${date}.
Déclaration : « ${declaration} »
Écris ton avis pour le gestionnaire.
Soixante mots au plus, avec l'article qui le justifie.`;
  const messages = [new HumanMessage(demande)];
  return { fiche, regles: REGLES, messages };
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

/** Le graphe d'une autre équipe, sur un autre serveur. */
const meteo: Etape = async ({ dossier, date }, { signal }) => {
  return { constats: [await lireMeteo(dossier, date, signal)] };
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

type Piece = { piece: string };

/** Une seule pièce : cette étape ne reçoit pas l'état du dossier. */
const analyser = async (
  { piece }: Piece, { signal }: LangGraphRunnableConfig,
): Promise<typeof ETAT.Update> => {
  return { constats: [await constater(piece, signal)] };
};

/** Le plan de secours : le dossier continue, et l'avis le saura. */
export const signaler = (
  { piece }: Piece, { error }: NodeError,
) => {
  console.error(`${piece} : ${error.message}`);
  const constat = `${piece} : analyse impossible, à regarder par une personne.`;
  return new Command({ update: { constats: [constat] }, goto: "rediger" });
};

const conseiller: EtapeRedaction = async (
  { messages, constats, essais }, { context, signal },
) => {
  const liste = constats.join("\n") || "aucune.";
  const pieces = new HumanMessage(`Pièces du dossier :\n${liste}`);
  const reponse = await agent.invoke({ messages: [pieces, ...messages] }, {
    signal, // un délai dépassé coupe aussi l'appel en cours
    // Il donne un avis, il n'agit pas. Le fil est celui du dossier.
    context: { ...context!, peutDemander: false },
  });
  const avis = reponse.messages.at(-1)!.text;
  return { avis, messages: [new AIMessage(avis)], essais: essais + 1 };
};

const chiffrer: Etape = async ({ dossier, ...etat }, execution) => {
  // Le devis de l'état d'abord : une personne a pu le corriger.
  const devis = etat.devis ?? await lireDevis(dossier);
  if (!devis) return {}; // rien à chiffrer
  const contrat = await lireContrat.invoke({ dossier }, execution);
  return { devis, indemnite: calculer(devis, contrat) };
};

/** Une étape à part : elle est finie quand l'attente commence. */
const demander: Etape = async ({ dossier }, execution) => {
  const demande = await demanderPiece.invoke(
    { dossier, piece: "Devis" }, execution,
  );
  return { demande };
};

const attendre: Etape = ({ dossier }) => {
  const question = { dossier, piece: "Devis" };
  const devis = interrupt(question, { responseSchema: DEVIS });
  return { devis };
};

/** Ce que la personne doit savoir pour répondre. */
export type Question = { dossier: string; montant: number; seuil: number };

const accorder: Etape = ({ dossier, indemnite, regles }, { context }) => {
  const seuil = seuilDe(regles);
  const question: Question = { dossier, montant: indemnite!, seuil };
  // Le graphe s'arrête ici. Une réponse mal formée est refusée.
  const reponse = interrupt(question, { responseSchema: REPONSE });
  // Le nom et la date viennent d'ici, jamais de la réponse.
  const auteur = context!.identifiant, le = new Date().toISOString();
  return { reponse: { ...reponse, auteur, le } };
};

/** La décision va dans le journal, avant d'avoir le moindre effet. */
const consigner: Etape = async (etat, { executionInfo }) => {
  const { dossier, devis, indemnite, reponse } = etat;
  const fil = executionInfo!.threadId!;
  await noter({ fil, dossier, montant: indemnite! }, reponse!);
  if (reponse!.decision !== "modifier") return {};
  return { devis: { ...devis!, vetuste: reponse!.vetuste } };
};

export const instruction = new StateGraph(ETAT, CONTEXTE)
  .addNode("lire", lire)
  .addNode("consulter", consulter, {
    retryPolicy: { retryOn: (e) => e instanceof PanneBase },
  })
  .addNode("chercher", chercher)
  .addNode("meteo", meteo)
  .addNode("controler", controler)
  .addNode("alerter", alerter)
  .addNode("refuser", refuser)
  .addNode("analyser", analyser, {
    timeout: 45_000, // les trois essais du modèle compris
    errorHandler: signaler,
  })
  .addNode("rediger", redaction(conseiller))
  .addNode("chiffrer", chiffrer, {
    retryPolicy: { retryOn: (e) => e instanceof PanneBase },
  })
  .addNode("demander", demander, {
    retryPolicy: { retryOn: (e) => e instanceof PanneBase },
  })
  .addNode("attendre", attendre)
  .addNode("accorder", accorder)
  .addNode("consigner", consigner, {
    retryPolicy: { retryOn: (e) => e instanceof PanneBase },
  })
  .addEdge(START, "lire")
  .addConditionalEdges("lire", selonFiche,
    ["alerter", "consulter", "chercher", "meteo"])
  .addEdge(["consulter", "chercher", "meteo"], "controler")
  .addConditionalEdges("controler", selonRegles,
    ["refuser", "analyser", "rediger"])
  .addEdge("analyser", "rediger")
  .addEdge("alerter", END)
  .addEdge("refuser", END)
  .addEdge("rediger", "chiffrer")
  .addConditionalEdges("chiffrer", selonMontant,
    ["demander", "accorder", END])
  .addEdge("demander", "attendre")
  .addEdge("attendre", "chiffrer") // le contrat est relu, après l'attente
  .addEdge("accorder", "consigner")
  .addConditionalEdges("consigner", selonReponse, ["chiffrer", END])
  .compile({ checkpointer: points }); // un point par tour
