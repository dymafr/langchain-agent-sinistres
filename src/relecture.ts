// La relecture d'un avis : bref, et avec son article. Aucun modèle ici.
const MOTS_MAX = 60;

/** Ce qu'il faut corriger. Une liste vide : l'avis convient. */
export function defautsDe(avis: string) {
  const defauts: string[] = [];
  const mots = avis.trim().split(/\s+/).length;
  if (mots > MOTS_MAX) {
    defauts.push(`${mots} mots, pour ${MOTS_MAX} au plus.`);
  }
  if (!/\b\d\.\d\b/.test(avis)) defauts.push("Aucun article cité.");
  return defauts;
}
