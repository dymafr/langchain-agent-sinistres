// npm run accueil "question" : trier d'abord, puis interroger les bons spécialistes.
import { GoogleClassifier } from "@langchain/google";
import {
  Command, END, ReducedValue, Send, START, StateGraph, StateSchema,
  type LangGraphRunnableConfig, type NodeError,
} from "@langchain/langgraph";
import * as z from "zod";
import { reseau } from "./artisans.ts";
import { enLigne, mesurer } from "./compteur.ts";
import { CONTEXTE, contexteDe, type Contexte } from "./contexte.ts";
import { contrats, reparations, suivi } from "./specialistes.ts";

const SPECIALISTES = { contrats, suivi, reparations };
type Domaine = keyof typeof SPECIALISTES;
const DOMAINES = Object.keys(SPECIALISTES) as Domaine[];

const QUESTIONS = {
  contrats: { type: "noul", instructions: `Ce message demande-t-il
ce que couvre un contrat : garantie, exclusion, franchise, plafond ?` },
  suivi: { type: "noul", instructions: `Ce message demande-t-il
où en est un dossier, ou quelles pièces il manque ?` },
  reparations: { type: "noul", instructions: `Ce message demande-t-il
un artisan, ou une date de réparation ?` },
  urgent: { type: "noul", instructions: `Le dégât continue-t-il,
ou quelqu'un est-il en danger ?` },
} as const;
const SEUIL = 0.5; // à mesurer sur vos propres messages

const decideur = new GoogleClassifier("gemini-decision-2");

const ETAT = new StateSchema({
  question: z.string(),
  notes: z.string().optional(), // à lire pour régler le seuil
  domaines: z.array(z.enum(DOMAINES)).default(() => []),
  reponses: new ReducedValue(
    z.record(z.string(), z.string()).default(() => ({})),
    { reducer: (deja, ajout) => ({ ...deja, ...ajout }) },
  ),
  reponse: z.string().optional(),
});
type Etat = typeof ETAT.State;

/** Une note par domaine, et une pour l'urgence. */
async function trier({ question }: Etat) {
  const { nouls } = await decideur.invoke({
    state: question, questions: QUESTIONS,
  });
  const notes = [...DOMAINES, "urgent" as const]
    .map((nom) => `${nom} ${nouls[nom].noul.toFixed(2)}`).join(", ");
  if (nouls.urgent.noul >= SEUIL) return { notes, domaines: [] };
  const domaines = DOMAINES.filter((d) => nouls[d].noul >= SEUIL);
  return { notes, domaines };
}

type Envoi = { question: string; domaine: Domaine };

/** Tous les spécialistes retenus partent en même temps. */
export function aiguiller({ question, domaines }: Etat) {
  if (domaines.length === 0) return "transmettre";
  return domaines.map((d) => new Send("consulter", { question, domaine: d }));
}

async function consulter(
  { question, domaine }: Envoi,
  { context }: LangGraphRunnableConfig<Contexte>,
) {
  const content = `${question}
(Ton sujet : ${domaine}. Ne dis rien des autres sujets.)`;
  const { messages } = await SPECIALISTES[domaine].invoke(
    { messages: [{ role: "user", content }] },
    { context: context! },
  );
  return { reponses: { [domaine]: messages.at(-1)!.text } };
}

const excuser = ({ domaine }: Envoi, { error }: NodeError) => {
  console.error(`${domaine} :`, error.message);
  return new Command({
    update: { reponses: { [domaine]: "Pas de réponse, à vérifier." } },
    goto: "rassembler",
  });
};

/** Du code suffit : personne ne réécrit les réponses. */
export const rassembler = ({ domaines, reponses }: Etat) => ({
  reponse: domaines.map((d) => `[${d}] ${reponses[d]}`).join("\n"),
});

const transmettre = () => ({ reponse: "À transmettre à un gestionnaire." });

export const accueil = new StateGraph(ETAT, CONTEXTE)
  .addNode("trier", trier)
  .addNode("consulter", consulter, { errorHandler: excuser })
  .addNode("rassembler", rassembler)
  .addNode("transmettre", transmettre)
  .addEdge(START, "trier")
  .addConditionalEdges("trier", aiguiller, ["consulter", "transmettre"])
  .addEdge("consulter", "rassembler")
  .addEdge("rassembler", END)
  .addEdge("transmettre", END)
  .compile();

if (import.meta.main) {
  const context = await contexteDe("c.dumont");
  for (const question of process.argv.slice(2)) {
    const mesure = await mesurer((callbacks) =>
      accueil.invoke({ question }, { context, callbacks }));
    const { notes, domaines, reponse } = mesure.resultat;
    console.log(`\n# ${question}\nNotes : ${notes}`);
    console.log(`Pour : ${domaines.join(", ") || "un gestionnaire"}`);
    console.log(`${reponse}\n${enLigne(mesure)}`);
  }
  await reseau.close();
}
