// npm run encours : notre code sait-il finir les dossiers du serveur ?
// npm run encours reprendre : relance ceux qui se sont arrêtés en route.
import { readFile } from "node:fs/promises";
import { session } from "./fourni/jetons.ts";
import { instruction } from "./instruction.ts";
import { clientDe } from "./serveur.ts";

const ETAPES = Object.keys(instruction.nodes); // celles de ce code

export function verifier(statut: string, suite: string[], etapes = ETAPES) {
  // Il attend une étape que ce code ne connaît pas.
  if (suite.some((nom) => !etapes.includes(nom))) return "perdu";
  // Il attend une réponse, et plus aucune étape ne la recevra.
  if (statut === "interrupted" && suite.length === 0) return "perdu";
  // Rien ne tourne, et pourtant il restait du travail.
  if (statut === "idle" && suite.length > 0) return "oublié";
  return "prêt";
}

if (import.meta.main) {
  const texte = await readFile("donnees/compagnie/gestionnaires.json", "utf8");
  for (const { identifiant } of JSON.parse(texte)) {
    const client = clientDe(session.signer(identifiant));
    const fils = await client.threads.search({
      metadata: { graph_id: "instruction" }, limit: 1000,
    });
    for (const { thread_id: fil, status, metadata } of fils) {
      const { next } = await client.threads.getState(fil);
      const verdict = verifier(status, next);
      if (verdict === "prêt") continue;
      console.log(`${metadata!.dossier} : ${verdict} ${next.join()}`.trim());
      if (verdict === "oublié" && process.argv[2] === "reprendre") {
        await client.runs.wait(fil, "instruction", { input: null });
        console.log("  repris");
      } else process.exitCode = 1;
    }
  }
  if (!process.exitCode) console.log("Tous les dossiers peuvent continuer.");
}
