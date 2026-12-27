// npm run attentes [2027-01-20] : qui attend quoi, et depuis quand.
import { readFile } from "node:fs/promises";
import { instruction } from "./instruction.ts";
import { nommerFil } from "./points.ts";

const RELANCE = 15; // en jours
const [jour = new Date().toISOString()] = process.argv.slice(2);

const texte = await readFile("donnees/declarations.json", "utf8");
for (const [dossier, declaration] of Object.entries<any>(JSON.parse(texte))) {
  const { gestionnaire, ...depart } = declaration;
  const fil = nommerFil({ dossier, ...depart });
  const { tasks, createdAt } = await instruction.getState({
    configurable: { thread_id: fil },
  });
  const question = tasks.flatMap((tache) => tache.interrupts)[0]?.value;
  if (!question) continue; // fini, ou jamais commencé

  // Le dernier point date du moment où l'attente a commencé.
  const duree = Date.parse(jour) - Date.parse(createdAt!);
  const jours = Math.floor(duree / 86_400_000);
  const quoi = question.piece ?? "Accord";
  console.log(`${fil} : ${quoi}, depuis ${jours} jours, ${gestionnaire}`);
  if (jours >= RELANCE) console.log("  À relancer.");
}
