// npm run instruire ORM-2041 "autre déclaration" : un dossier, étape par étape.
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { reseau } from "./artisans.ts";
import { contexteDe } from "./contexte.ts";
import { instruction } from "./instruction.ts";

const [dossier = "ORM-2041", autre] = process.argv.slice(2);
const texte = await readFile("donnees/declarations.json", "utf8");
const { gestionnaire, date, declaration, pieces } =
  JSON.parse(texte)[dossier];

const depart = { dossier, date, declaration: autre ?? declaration, pieces };
const fil = { thread_id: randomUUID() }; // un fil par instruction
const context = await contexteDe(gestionnaire);

/** Fait avancer le dossier. Sans départ, il reprend au dernier point. */
async function avancer(entree: typeof depart | null) {
  const flux = await instruction.stream(entree, {
    context,
    configurable: fil,
    streamMode: "updates",
    subgraphs: true,
    recursionLimit: 12, // en tours, graphe par graphe : six au plus
    maxConcurrency: 4, // étapes en même temps : jamais moins de 2
  });
  for await (const [chemin, morceau] of flux) {
    if (chemin.length > 1) continue; // les étapes de l'agent lui-même
    const marge = "  ".repeat(chemin.length); // celles de la rédaction
    for (const [etape, ajout] of Object.entries(morceau)) {
      console.log(`${marge}${etape} : ${Object.keys(ajout).join(", ")}`);
      if (ajout.refus?.length) console.log(ajout.refus);
      if (ajout.constats) console.log(ajout.constats);
      if (ajout.avis && !marge) console.log(ajout.avis); // sans brouillons
      if (ajout.defauts?.length) console.log(ajout.defauts);
    }
  }
}

const clavier = createInterface(process.stdin, process.stdout);
let entree: typeof depart | null = depart;
while (true) {
  try {
    await avancer(entree);
    break;
  } catch (erreur) {
    const { next } = await instruction.getState({ configurable: fil });
    console.log(String(erreur).split("\n")[0]); // la cause, en une ligne
    console.log(`Dossier arrêté. Il reste : ${next.join(", ")}.`);
    await clavier.question("Entrée pour reprendre. ");
    entree = null;
  }
}
clavier.close();
await reseau.close(); // sinon, le programme ne rend pas la main
