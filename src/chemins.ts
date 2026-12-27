// Les chemins d'un dossier : du code choisit, d'après l'état.
import { END, Send } from "@langchain/langgraph";
import type { Fiche } from "./fiche.ts";

const ESSAIS_MAX = 3;

/** Un blessé : une personne prend la suite. Sinon, les deux lectures. */
export function selonFiche({ fiche }: { fiche?: Fiche }) {
  if (fiche!.blesses) return "alerter";
  return ["consulter", "chercher"];
}

/** Un motif de refus : le texte est fixé. Sinon, une analyse par pièce. */
export function selonRegles(
  { refus, pieces }: { refus?: string[]; pieces: string[] },
) {
  if (refus!.length > 0) return "refuser";
  if (pieces.length === 0) return "conseiller";
  return pieces.map((piece) => new Send("analyser", { piece }));
}

/** L'avis convient, ou on a assez essayé : c'est fini. */
export function selonRelecture(
  { defauts, essais }: { defauts?: string[]; essais: number },
) {
  if (defauts!.length === 0 || essais >= ESSAIS_MAX) return END;
  return "conseiller";
}
