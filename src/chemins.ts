// Les chemins d'un dossier : du code choisit, d'après l'état.
import { END, Send } from "@langchain/langgraph";
import type { Fiche } from "./fiche.ts";
import { seuilDe } from "./indemnite.ts";
import type { ReponseSignee } from "./reponse.ts";

/** Un blessé : une personne prend la suite. Sinon, les trois lectures. */
export function selonFiche({ fiche }: { fiche?: Fiche }) {
  if (fiche!.blesses) return "alerter";
  return ["consulter", "chercher", "meteo"];
}

/** Un motif de refus : le texte est fixé. Sinon, une analyse par pièce. */
export function selonRegles(
  { refus, pieces }: { refus?: string[]; pieces: string[] },
) {
  if (refus!.length > 0) return "refuser";
  if (pieces.length === 0) return "rediger";
  return pieces.map((piece) => new Send("analyser", { piece }));
}

/** Sans devis, on le demande. Au-dessus du seuil, un accord. */
export function selonMontant(
  { indemnite, regles }: { indemnite?: number; regles?: number },
) {
  if (indemnite === undefined) return "demander";
  return indemnite > seuilDe(regles) ? "accorder" : END;
}

/** Une correction : on recalcule. Un accord ou un refus : c'est fini. */
export function selonReponse({ reponse }: { reponse?: ReponseSignee }) {
  return reponse?.decision === "modifier" ? "chiffrer" : END;
}
