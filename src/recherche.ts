// La recherche par le sens : un vecteur par article, rangé dans la base.
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { PGVectorStore } from "@langchain/pgvector";
import { Pool } from "pg";
import type { Article } from "./conditions.ts";

const vecteurs = new GoogleGenerativeAIEmbeddings({
  model: "gemini-embedding-2",
  // Sans clé, le service refuse la demande, mais le projet démarre.
  apiKey: process.env.GOOGLE_API_KEY || "absente",
  maxRetries: 1, // un seul nouvel essai, pour ne pas faire attendre
});

function rangement(adresse: string) {
  const pool = new Pool({ connectionString: adresse, allowExitOnIdle: true });
  return { pool, schemaName: "clauses", tableName: "articles" };
}

/** Remplace tous les articles rangés. Ce rôle a le droit d'écrire. */
export async function indexer(articles: Article[]) {
  const textes = articles.map(({ titre, texte }) =>
    `title: ${titre} | text: ${texte}`);
  const calcules = await vecteurs.embedDocuments(textes);
  // En cas de refus du service, le paquet rend des vecteurs vides, sans erreur.
  if (calcules.some((vecteur) => vecteur.length === 0)) {
    throw new Error("Vecteurs incomplets : réessayez dans une minute.");
  }

  const index = await PGVectorStore.initialize(vecteurs, rangement(
    process.env.BASE_INDEX_URL
      ?? "postgresql://indexeur:index@127.0.0.1:5432/ormelune",
  ));
  await index.pool.query("truncate clauses.articles");
  await index.addVectors(calcules, articles.map(
    ({ numero, titre, texte }) => ({
      pageContent: texte, metadata: { numero, titre },
    }),
  ));
  await index.end(); // rend la connexion, sinon le programme reste ouvert
}

// L'agent lit avec son rôle habituel : il ne peut rien changer.
const lecture = new PGVectorStore(vecteurs, rangement(
  process.env.BASE_URL
    ?? "postgresql://agent_lecture:lecture@127.0.0.1:5432/ormelune",
));

/** Les articles les plus proches de la question, avec leur distance. */
export async function parSens(question: string, nombre = 3) {
  const vecteur = await vecteurs.embedQuery(
    `task: question answering | query: ${question}`,
  );
  const trouves = await lecture.similaritySearchVectorWithScore(
    vecteur, nombre,
  );
  return trouves.map(([document, distance]) => ({
    numero: document.metadata.numero as string,
    titre: document.metadata.titre as string,
    texte: document.pageContent,
    distance,
  }));
}
