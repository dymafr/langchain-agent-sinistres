// Pendant un test, rien ne sort du poste : l'appel échoue, et on le note.
const vrai = globalThis.fetch;

/** Les services que le code a voulu joindre. */
export const sorties: string[] = [];

globalThis.fetch = async (cible, options) => {
  const { hostname } = new URL(cible instanceof Request ? cible.url : cible);
  if (hostname === "127.0.0.1") return vrai(cible, options);
  sorties.push(hostname);
  throw new Error(`Appel bloqué pendant un test : ${hostname}`);
};
