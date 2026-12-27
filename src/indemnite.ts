// L'indemnité d'un dossier : du code la calcule, jamais le modèle.
import { readFile } from "node:fs/promises";
import * as z from "zod";

export const SEUIL = 1_000; // en euros : au-delà, une personne décide

const COUT = "Le coût du devis est un nombre, en euros.";
const VETUSTE = "La vétusté est un nombre, de 0 à 100.";

export const DEVIS = z.object({
  cout: z.number(COUT).positive(COUT),
  vetuste: z.number(VETUSTE).min(0, VETUSTE).max(100, VETUSTE), // en %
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
