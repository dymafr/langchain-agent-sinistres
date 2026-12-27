// npm run instruire ORM-2041 "autre déclaration" : un dossier, étape par étape.
import { readFile } from "node:fs/promises";
import { reseau } from "./artisans.ts";
import { contexteDe } from "./contexte.ts";
import { instruction } from "./instruction.ts";

const [dossier = "ORM-2041", autre] = process.argv.slice(2);
const texte = await readFile("donnees/declarations.json", "utf8");
const { gestionnaire, date, declaration, pieces } =
  JSON.parse(texte)[dossier];

const flux = await instruction.stream(
  { dossier, date, declaration: autre ?? declaration, pieces },
  {
    context: await contexteDe(gestionnaire),
    streamMode: "updates",
    subgraphs: true,
    recursionLimit: 12, // en tours, graphe par graphe : six au plus
    maxConcurrency: 4, // étapes en même temps : jamais moins de 2
  },
);
for await (const [chemin, morceau] of flux) {
  if (chemin.length > 1) continue; // les étapes de l'agent lui-même
  const marge = "  ".repeat(chemin.length); // celles de la rédaction
  for (const [etape, ajout] of Object.entries(morceau)) {
    console.log(`${marge}${etape} : ${Object.keys(ajout).join(", ")}`);
    if (ajout.refus?.length) console.log(ajout.refus);
    if (ajout.constats) console.log(ajout.constats);
    if (ajout.avis && !marge) console.log(ajout.avis); // pas les brouillons
    if (ajout.defauts?.length) console.log(ajout.defauts);
  }
}
await reseau.close(); // sinon, le programme ne rend pas la main
