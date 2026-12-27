// npm run instruire ORM-2041 "autre déclaration" : un dossier, étape par étape.
import { readFile } from "node:fs/promises";
import { reseau } from "./artisans.ts";
import { contexteDe } from "./contexte.ts";
import { euros } from "./indemnite.ts";
import { instruction } from "./instruction.ts";
import { nommerFil } from "./points.ts";
import { reserver } from "./verrou.ts";

const [dossier = "ORM-2041", autre] = process.argv.slice(2);
const texte = await readFile("donnees/declarations.json", "utf8");
const { gestionnaire, date, declaration, pieces } =
  JSON.parse(texte)[dossier];

const depart = { dossier, date, declaration: autre ?? declaration, pieces };
const fil = { thread_id: nommerFil(depart) }; // le même à chaque lancement
const context = await contexteDe(gestionnaire);

/** Fait avancer le dossier. Sans départ, il reprend au dernier point. */
async function avancer(entree: typeof depart | null) {
  const flux = await instruction.stream(entree, {
    context,
    configurable: fil,
    durability: "sync", // chaque point est écrit avant le tour suivant
    streamMode: "updates",
    subgraphs: true,
    recursionLimit: 12, // en tours, graphe par graphe : huit au plus
    maxConcurrency: 4, // étapes en même temps : jamais moins de 2
  });
  for await (const [chemin, morceau] of flux) {
    if (chemin.length > 1) continue; // les étapes de l'agent lui-même
    const marge = "  ".repeat(chemin.length); // celles de la rédaction
    // À la reprise, une étape finie avant la panne revient avec cette marque.
    const suite = "__metadata__" in morceau ? " (déjà faite)" : "";
    for (const [etape, ajout] of Object.entries(morceau)) {
      if (["__metadata__", "__interrupt__"].includes(etape)) continue;
      const nom = etape.replace("__error_handler__", "secours ");
      console.log(`${marge}${nom} : ${Object.keys(ajout).join(", ")}${suite}`);
      if (ajout.refus?.length) console.log(ajout.refus);
      if (ajout.constats) console.log(ajout.constats);
      if (ajout.avis && !marge) console.log(ajout.avis); // sans brouillons
      if (ajout.defauts?.length) console.log(ajout.defauts);
      if (ajout.demande) console.log(ajout.demande);
      if (ajout.indemnite) console.log(euros(ajout.indemnite));
    }
  }
}

/** La question posée par le graphe, s'il attend une personne. */
async function questionPosee() {
  const { tasks } = await instruction.getState({ configurable: fil });
  return tasks.flatMap((tache) => tache.interrupts)[0]?.value;
}

const liberer = await reserver(fil.thread_id);
if (!liberer) {
  console.log("Ce dossier est déjà en cours dans un autre programme.");
  process.exit(1);
}
const { values, next } = await instruction.getState({ configurable: fil });
console.log(`Fil ${fil.thread_id}`);
if (values.avis && next.length === 0) {
  console.log(`Déjà instruit.\n${values.avis}`);
  if (values.reponse) console.log("Réponse :", values.reponse);
} else {
  if (next.length) console.log(`Reprise. Il reste : ${next.join(", ")}.`);
  try {
    await avancer(next.length ? null : depart);
    const question = await questionPosee();
    if (question?.piece) {
      console.log(`Pièce attendue : ${question.piece}.`);
      console.log(`À son arrivée : npm run recevoir ${fil.thread_id} <coût>`);
    } else if (question) {
      console.log(`Accord demandé : ${euros(question.montant)}.`);
      console.log(`Répondre : npm run repondre ${fil.thread_id} approuver`);
    }
  } catch (erreur) {
    console.log(String(erreur).split("\n")[0]); // la cause, en une ligne
    console.log("Dossier arrêté. Relancez la même commande pour le reprendre.");
    process.exitCode = 1;
  }
}
liberer();
await reseau.close(); // sinon, le programme ne rend pas la main
