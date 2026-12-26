// Les règles de garantie d'Ormelune, écrites en code : aucun modèle ici.
import type { Fiche } from "./fiche.ts";

const GARANTIES: Record<Fiche["cause"], string> = {
  "Eau": "Dégâts des eaux",
  "Vol": "Vol",
  "Bris de glace": "Bris de glace",
  "Incendie": "Incendie",
  "Autre": "Autre cause",
};

export type Contrat = { garanties: string[]; valable_jusqu_au: string };

/** Ce qui empêche de garantir le sinistre. Une liste vide : rien. */
export function motifsDeRefus(date: string, fiche: Fiche, contrat: Contrat) {
  const motifs: string[] = [];
  const garantie = GARANTIES[fiche.cause];
  if (!contrat.garanties.includes(garantie)) {
    motifs.push(`Le contrat ne garantit pas : ${garantie}.`);
  }
  if (date > contrat.valable_jusqu_au) {
    motifs.push(`Le contrat a pris fin le ${contrat.valable_jusqu_au}.`);
  }
  return motifs;
}
