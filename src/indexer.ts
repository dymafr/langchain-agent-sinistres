// npm run indexer : à relancer quand les conditions générales changent.
import { ARTICLES } from "./conditions.ts";
import { indexer } from "./recherche.ts";

await indexer(ARTICLES);
console.log(`${ARTICLES.length} articles indexés.`);
