// npm run revenir <fil> : les points d'un dossier, du plus récent au plus ancien.
// npm run revenir <fil> <pièce> "constat" : corrige la pièce, et refait l'avis.
import { readFile } from "node:fs/promises";
import { Overwrite } from "@langchain/langgraph";
import { reseau } from "./artisans.ts";
import { contexteDe } from "./contexte.ts";
import { instruction } from "./instruction.ts";
import { reserver } from "./verrou.ts";

const lister = (fil: string) => Array.fromAsync(
  instruction.getStateHistory({ configurable: { thread_id: fil } }),
);

/** Une branche neuve, juste avant l'avis, avec le constat d'une personne. */
export async function corriger(fil: string, piece: string, constat: string) {
  const avant = (await lister(fil)).find(
    ({ next }) => next.includes("rediger"),
  );
  const constats: string[] = avant?.values.constats ?? [];
  const place = constats.findIndex((c) => c.startsWith(`${piece} :`));
  if (!avant || place < 0) return null;
  const corriges = constats.with(place, `${piece} : ${constat}`);
  return instruction.updateState(
    avant.config,
    { constats: new Overwrite(corriges) }, // remplace, au lieu d'ajouter
    "analyser", // l'étape qui écrit les constats : la suite est rediger
  );
}

if (import.meta.main) {
  const [fil = "", piece = "", constat] = process.argv.slice(2);
  const liberer = await reserver(fil);
  if (!liberer) {
    console.log("Ce dossier est déjà en cours dans un autre programme.");
    process.exit(1);
  }
  const branche = constat ? await corriger(fil, piece, constat) : null;
  if (constat && !branche) console.log("Aucun constat à corriger.");
  if (branche) {
    const { values } = await instruction.getState(branche);
    const texte = await readFile("donnees/declarations.json", "utf8");
    const { gestionnaire } = JSON.parse(texte)[values.dossier];
    const context = await contexteDe(gestionnaire);
    const { avis } = await instruction.invoke(
      null, { ...branche, context, durability: "sync" },
    );
    console.log(avis);
  }
  for (const { createdAt, next } of await lister(fil)) {
    const heure = new Date(createdAt!).toLocaleTimeString("fr-FR");
    console.log(`${heure} | reste : ${next.join(", ") || "rien"}`);
  }
  liberer();
  await reseau.close(); // sinon, le programme ne rend pas la main
}
