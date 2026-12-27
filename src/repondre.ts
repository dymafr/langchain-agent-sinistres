// npm run repondre <fil> approuver | modifier 16 | refuser "le motif"
import { readFile } from "node:fs/promises";
import { Command } from "@langchain/langgraph";
import * as z from "zod";
import { reseau } from "./artisans.ts";
import { contexteDe } from "./contexte.ts";
import { euros } from "./indemnite.ts";
import { instruction } from "./instruction.ts";
import { reserver } from "./verrou.ts";

/** Donne la réponse au graphe. Rend null s'il n'attend rien. */
export async function repondre(fil: string, reponse: unknown) {
  const configurable = { thread_id: fil };
  const { values, tasks } = await instruction.getState({ configurable });
  if (!tasks.some((tache) => tache.interrupts.length > 0)) return null;
  const texte = await readFile("donnees/declarations.json", "utf8");
  const { gestionnaire } = JSON.parse(texte)[values.dossier];
  await instruction.invoke(new Command({ resume: reponse }), {
    configurable, // le fil qui attend, et pas un autre
    context: await contexteDe(gestionnaire),
    durability: "sync",
  });
  return instruction.getState({ configurable });
}

/** Répond depuis le terminal, et dit ce que devient le dossier. */
export async function traiter(fil: string, reponse: unknown) {
  const liberer = await reserver(fil);
  if (!liberer) {
    console.log("Ce dossier est déjà en cours dans un autre programme.");
    process.exit(1);
  }
  try {
    const etat = await repondre(fil, reponse);
    if (!etat) return console.log("Ce dossier n'attend aucune réponse.");
    const { dossier, indemnite, reponse: gardee } = etat.values;
    console.log(`Dossier ${dossier} : ${euros(indemnite)}.`);
    if (etat.next.length) console.log("Au-dessus du seuil : accord demandé.");
    else console.log("Réponse :", gardee ?? "aucune, montant sous le seuil");
  } catch (erreur) {
    if (!(erreur instanceof z.core.$ZodError)) throw erreur;
    for (const { message } of erreur.issues) console.log(message);
    console.log("Rien n'a changé : le dossier attend toujours.");
  } finally {
    liberer();
    await reseau.close(); // sinon, le programme ne rend pas la main
  }
}

if (import.meta.main) {
  const [fil = "", decision, precision] = process.argv.slice(2);
  // Le schéma ne garde que ce qui va avec la décision.
  await traiter(fil, {
    decision, vetuste: Number(precision), motif: precision ?? "",
  });
}
