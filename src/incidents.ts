// npm run incidents : les questions qui ont déjà échoué, posées de nouveau.
// npm run incidents 5 : chacune cinq fois. Trois par défaut.
// npm run incidents 1 donnees/evaluations.json : les cas d'évaluation.
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { InMemoryStore } from "@langchain/langgraph";
import { action, chemin, outilsAppeles } from "./chemin.ts";
import { contexteDe } from "./contexte.ts";
import { CRITERES, type Attendu } from "./notes.ts";

export type Incident = Attendu & {
  constate: string; // le jour où l'échec a été compris
  cause: string;
  question: string;
  gestionnaire: string;
};

/** Ce qui ne va pas dans une réponse. Rien : elle est bonne. */
export function defauts(incident: Incident, outputs: Record<string, any>) {
  return [...CRITERES, chemin, action]
    .flatMap((noter) => noter({ outputs, referenceOutputs: incident }))
    .filter(({ score }) => Number(score) < 1)
    .map(({ key, comment }) => `${key} : ${comment}`);
}

if (import.meta.main) {
  const { agent } = await import("./agent.ts");
  const { reseau } = await import("./artisans.ts");
  const passages = Number(process.argv[2] ?? 3);
  const fichier = process.argv[3] ?? "donnees/incidents.json";
  const texte = await readFile(fichier, "utf8");
  for (const incident of JSON.parse(texte) as Incident[]) {
    const rates: string[][] = [];
    for (let i = 0; i < passages; i++) {
      const { messages } = await agent.invoke(
        { messages: [{ role: "user", content: incident.question }] },
        {
          context: await contexteDe(incident.gestionnaire),
          configurable: { thread_id: randomUUID() },
          store: new InMemoryStore(), // aucune préférence retenue
        },
      );
      const trouves = defauts(incident, {
        reponse: messages.at(-1)!.text, outils: outilsAppeles(messages),
      });
      if (trouves.length) rates.push(trouves);
    }
    const bons = passages - rates.length;
    console.log(`${bons}/${passages} ${incident.question}`);
    for (const raison of new Set(rates.flat())) console.log(`  ${raison}`);
    if (rates.length) process.exitCode = 1;
  }
  await reseau.close(); // sinon, le programme ne rend pas la main
}
