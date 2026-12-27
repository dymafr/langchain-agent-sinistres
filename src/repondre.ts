// npm run repondre <fil> oui : répond à un dossier qui attend un accord.
import { readFile } from "node:fs/promises";
import { Command } from "@langchain/langgraph";
import { reseau } from "./artisans.ts";
import { contexteDe } from "./contexte.ts";
import { euros } from "./indemnite.ts";
import { instruction } from "./instruction.ts";
import { reserver } from "./verrou.ts";

/** Donne la réponse au graphe. Rend null s'il n'attend rien. */
export async function repondre(fil: string, accord: boolean) {
  const configurable = { thread_id: fil };
  const { values, tasks } = await instruction.getState({ configurable });
  if (!tasks.some((tache) => tache.interrupts.length > 0)) return null;
  const texte = await readFile("donnees/declarations.json", "utf8");
  const { gestionnaire } = JSON.parse(texte)[values.dossier];
  return instruction.invoke(new Command({ resume: accord }), {
    configurable, // le fil qui attend, et pas un autre
    context: await contexteDe(gestionnaire),
    durability: "sync",
  });
}

if (import.meta.main) {
  const [fil = "", reponse = ""] = process.argv.slice(2);
  if (!["oui", "non"].includes(reponse)) {
    console.log("Répondez par oui ou par non.");
    process.exit(1);
  }
  const liberer = await reserver(fil);
  if (!liberer) {
    console.log("Ce dossier est déjà en cours dans un autre programme.");
    process.exit(1);
  }
  const fini = await repondre(fil, reponse === "oui");
  if (!fini) {
    console.log("Ce dossier n'attend aucune réponse.");
  } else {
    const suite = fini.accord ? "accord donné" : "accord refusé";
    console.log(`Dossier ${fini.dossier} : ${suite}.`);
    console.log(euros(fini.indemnite!));
  }
  liberer();
  await reseau.close(); // sinon, le programme ne rend pas la main
}
