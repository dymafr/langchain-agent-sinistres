// Le prix des jetons de chaque modèle, en dollars par million.
// Relevé le 26 décembre 2026 sur platform.claude.com, page Pricing.
const TARIFS: Record<string, { entree: number; sortie: number }> = {
  "claude-haiku-5-5": { entree: 0.1, sortie: 0.5 },
  "claude-sonnet-5-6": { entree: 2, sortie: 10 },
};

interface Usage {
  modele: string;
  entree: number;
  sortie: number;
}

/** Le coût d'un appel, en dollars. Rien si le tarif est inconnu. */
export function calculerCout({ modele, entree, sortie }: Usage) {
  const tarif = TARIFS[modele];
  if (!tarif) return undefined;
  const total = entree * tarif.entree + sortie * tarif.sortie;
  return total / 1_000_000;
}
