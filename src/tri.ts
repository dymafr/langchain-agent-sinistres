// npm run tri : un modèle de décision range les demandes, sans rédiger.
import { GoogleClassifier } from "@langchain/google";

const decideur = new GoogleClassifier("gemini-decision-2");

const QUESTIONS = {
  objet: {
    type: "choice",
    instructions: "Quel est l'objet principal de ce message ?",
    criteria: {
      declaration: "L'assuré annonce un sinistre.",
      question: "L'assuré demande ce que couvre son contrat.",
      suivi: "L'assuré demande où en est son dossier.",
      reclamation: "L'assuré conteste ou se plaint.",
      autre: "Tout le reste.",
    },
  },
  urgent: {
    type: "noul",
    instructions: "Le dégât continue-t-il, ou quelqu'un est-il en danger ?",
  },
} as const;

export async function evaluer(message: string) {
  const reponse = await decideur.invoke({
    state: message, questions: QUESTIONS,
  });
  const { choice, confidence } = reponse.choices.objet;
  const { noul } = reponse.nouls.urgent;
  return { objet: choice, confiance: confidence, urgence: noul };
}

// Seuils mesurés sur nos exemples : npm run seuils.
const CONFIANCE_MIN = 0.7;
const URGENCE_MIN = 0.6;

type Avis = Awaited<ReturnType<typeof evaluer>>;

export function orienter({ objet, confiance, urgence }: Avis) {
  if (urgence >= URGENCE_MIN) return "un gestionnaire, tout de suite";
  if (confiance < CONFIANCE_MIN) return "un gestionnaire, à trier";
  if (objet === "reclamation") return "un gestionnaire";
  if (objet === "autre") return "un gestionnaire";
  return "l'agent";
}

if (import.meta.main) {
  const message = process.argv[2] ?? "Quelle est ma franchise ?";
  const avis = await evaluer(message);
  console.log(avis);
  console.log("Pour :", orienter(avis));
}
