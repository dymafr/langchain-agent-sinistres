// Chercher une clause des conditions générales : un outil comme un autre.
import { tool } from "langchain";
import * as z from "zod";
import { ARTICLES } from "./conditions.ts";

// Les mots de quatre lettres et plus.
const mots = (texte: string) =>
  new Set(texte.toLowerCase().match(/\p{L}{4,}/gu));

/** Les articles qui ont le plus de mots en commun avec la question. */
export function parMots(question: string, nombre = 3) {
  const cherches = mots(question);
  return ARTICLES
    .map((article) => {
      const presents = mots(`${article.titre} ${article.texte}`);
      return { article, communs: cherches.intersection(presents).size };
    })
    .filter(({ communs }) => communs > 0)
    .toSorted((a, b) => b.communs - a.communs)
    .slice(0, nombre)
    .map(({ article }) => article);
}

export const chercherClause = tool(
  ({ question }) => {
    const trouvees = parMots(question);
    if (!trouvees.length) return "Aucune clause trouvée.";
    return trouvees;
  },
  {
    name: "chercher_clause",
    description: `Cherche dans les conditions générales d'Ormelune.
À utiliser pour une règle : ce qui est couvert ou exclu, un délai, une limite.
Rend les trois articles les plus proches, à lire avant de répondre.`,
    schema: z.object({
      question: z.string().describe("La question, en une phrase simple"),
    }),
  },
);
