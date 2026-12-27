// Les chemins d'un dossier : du code choisit, d'après l'état.
import type { Fiche } from "./fiche.ts";

/** Un blessé : une personne prend la suite. Sinon, les deux lectures. */
export function selonFiche({ fiche }: { fiche?: Fiche }) {
  if (fiche!.blesses) return "alerter";
  return ["consulter", "chercher"];
}

/** Un motif de refus : le texte est fixé. Sinon, l'agent rédige. */
export function selonRegles({ refus }: { refus?: string[] }) {
  return refus!.length > 0 ? "refuser" : "conseiller";
}
