// npm run seuils : les réponses les moins sûres, et les urgences.
import { readFile } from "node:fs/promises";
import { evaluer } from "./tri.ts";

type Exemple = { objet: string; urgent: boolean; texte: string };
const exemples: Exemple[] = JSON.parse(
  await readFile("donnees/demandes.json", "utf8"),
);

const debut = (texte: string) => texte.slice(0, 50);
const mesures = [];
for (const exemple of exemples) {
  const { objet, confiance, urgence } = await evaluer(exemple.texte);
  mesures.push({ exemple, objet, confiance, urgence });
}

console.log("Objet, du moins sûr au plus sûr");
mesures.sort((a, b) => a.confiance - b.confiance);
for (const { exemple, objet, confiance } of mesures.slice(0, 6)) {
  const juste = objet === exemple.objet ? "juste" : "FAUX ";
  const note = `${confiance.toFixed(2)} ${juste} ${objet.padEnd(11)}`;
  console.log(note, "|", debut(exemple.texte));
}

console.log("\nUrgence, de la plus forte à la plus faible");
mesures.sort((a, b) => b.urgence - a.urgence);
for (const { exemple, urgence } of mesures.slice(0, 7)) {
  const attendu = exemple.urgent ? "urgent" : "non   ";
  console.log(urgence.toFixed(2), attendu, "|", debut(exemple.texte));
}
