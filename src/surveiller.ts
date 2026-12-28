// npm run surveiller [2027-01-20] : les dossiers que plus rien ne fait avancer.
import { readFile } from "node:fs/promises";
import { session } from "./fourni/jetons.ts";
import { clientDe } from "./serveur.ts";

const MINUTE = 60_000;
const JOUR = 24 * 60 * MINUTE;
// Au-delà, quelqu'un doit regarder.
const LIMITES = { calcul: 15 * MINUTE, accord: 3 * JOUR, piece: 15 * JOUR };

type Attente = "accord" | "piece" | undefined;

/** Ce qui bloque ce dossier, ou undefined si tout va bien. */
export function alerte(statut: string, attente: Attente, duree: number) {
  if (statut === "error") return "arrêté sur une erreur";
  if (statut === "busy" && duree > LIMITES.calcul) {
    return `sans nouvelles depuis ${Math.floor(duree / MINUTE)} minutes`;
  }
  if (!attente || duree <= LIMITES[attente]) return undefined;
  const quoi = attente === "accord" ? "un accord" : "une pièce";
  return `attend ${quoi} depuis ${Math.floor(duree / JOUR)} jours`;
}

if (import.meta.main) {
  const jour = process.argv[2] ? new Date(process.argv[2]) : new Date();
  const texte = await readFile("donnees/compagnie/gestionnaires.json", "utf8");
  for (const { identifiant, nom } of JSON.parse(texte)) {
    const fils = await clientDe(session.signer(identifiant)).threads.search({
      metadata: { graph_id: "instruction" }, limit: 1000,
    });
    for (const { metadata, status, interrupts, updated_at: le } of fils) {
      const [question] = Object.values(interrupts ?? {}).flat();
      const { piece }: any = question?.value ?? {};
      const attente = question && (piece ? "piece" : "accord");
      const raison = alerte(status, attente, jour.getTime() - Date.parse(le));
      if (!raison) continue;
      console.log(`${metadata!.dossier} : ${raison}. À voir avec ${nom}.`);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) console.log("Aucun dossier bloqué.");
}
