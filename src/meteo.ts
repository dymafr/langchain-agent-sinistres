// Le relevé météo d'un sinistre, demandé au graphe d'une autre équipe.
import { readFile } from "node:fs/promises";
import { RemoteGraph } from "@langchain/langgraph/remote";
import { Client } from "@langchain/langgraph-sdk";

const client = new Client({
  apiUrl: process.env.METEO_URL ?? "http://localhost:2025",
  apiKey: null, // sinon, notre clé LangSmith partirait avec chaque appel
  defaultHeaders: { Authorization: `Bearer ${process.env.METEO_CLE}` },
});

/** Leur graphe. Il s'utilise comme un graphe de ce projet. */
export const releve = new RemoteGraph({ graphId: "releve", client });

async function lireCommune(dossier: string): Promise<string> {
  const texte = await readFile("donnees/dossiers.json", "utf8");
  const dossiers: { id: string; lieu: string }[] = JSON.parse(texte);
  return dossiers.find(({ id }) => id === dossier)!.lieu;
}

/** Le relevé d'un sinistre. La commune et la date partent, rien d'autre. */
export async function lireMeteo(
  dossier: string, date: string, signal?: AbortSignal,
) {
  const delai = AbortSignal.timeout(5_000);
  try {
    const demande = { commune: await lireCommune(dossier), date };
    const recu = await releve.invoke(demande, {
      signal: signal ? AbortSignal.any([signal, delai]) : delai,
      // Sinon, l'appel emporte le fil et le contexte du dossier.
      configurable: {}, context: {}, metadata: {}, tags: [],
    });
    return `Relevé météo : ${recu.releve}`;
  } catch (erreur) {
    signal?.throwIfAborted(); // le dossier entier est arrêté
    console.error("Service météo :", String(erreur));
    return "Relevé météo : indisponible, à vérifier.";
  }
}

// npm run releve Rochebrune 2026-03-14 : leur graphe, étape par étape.
if (import.meta.main) {
  const [commune, date] = process.argv.slice(2);
  const flux = await releve.stream(
    { commune, date }, { streamMode: "updates" },
  );
  for await (const morceau of flux) console.log(morceau);
}
