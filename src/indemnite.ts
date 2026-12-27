// L'indemnité d'un dossier : du code la calcule, jamais le modèle.
import { readFile } from "node:fs/promises";
import * as z from "zod";

export const SEUIL = 1_000; // en euros : au-delà, une personne décide

export const DEVIS = z.object({
  cout: z.number(), // en euros
  vetuste: z.number(), // en % : l'âge de ce qu'on remplace
});
type Contrat = { franchise_en_euros: number; plafond_en_euros: number };

/** Le devis, saisi par un gestionnaire. Rien s'il n'est pas arrivé. */
export async function lireDevis(
  dossier: string,
): Promise<z.infer<typeof DEVIS> | undefined> {
  const texte = await readFile("donnees/compagnie/devis.json", "utf8");
  return JSON.parse(texte)[dossier];
}

export function calculer(
  { cout, vetuste }: z.infer<typeof DEVIS>, contrat: Contrat,
) {
  const valeur = cout * (100 - vetuste) / 100;
  const net = Math.max(0, valeur - contrat.franchise_en_euros);
  const montant = Math.min(net, contrat.plafond_en_euros);
  return Math.round(montant * 100) / 100; // au centime
}

export const euros = (montant: number) =>
  montant.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
