// Les mesures d'une version : mesures/v1.json, livré avec consignes/v1.md.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { lireConsignes } from "./consignes.ts";

type Note = {
  critere: string; question: string; score: number; raison?: string;
};
/** Un critère, une question : combien de passages réussis ? */
export type Mesure = {
  critere: string; question: string;
  reussis: number; passages: number;
  raison?: string; // celle du premier passage raté
};

/** Les notes de tous les passages, réunies par critère et par question. */
export function compter(notes: Note[]): Mesure[] {
  const groupes = Map.groupBy(notes, ({ critere, question }) =>
    `${critere} : ${question}`);
  return [...groupes.values()].map((lignes) => ({
    critere: lignes[0]!.critere,
    question: lignes[0]!.question,
    reussis: lignes.filter(({ score }) => score === 1).length,
    passages: lignes.length,
    raison: lignes.find(({ score }) => score < 1)?.raison,
  }));
}

// Un mot change dans les consignes ou dans les cas : l'empreinte change.
const empreinte = (version: string) => createHash("sha256")
  .update(lireConsignes(version))
  .update(readFileSync("donnees/evaluations.json"))
  .digest("hex").slice(0, 8);

export function ecrireMesures(version: string, mesures: Mesure[]) {
  const contenu = { empreinte: empreinte(version), mesures };
  writeFileSync(`mesures/${version}.json`,
    `${JSON.stringify(contenu, null, 2)}\n`);
}

export function lireMesures(version: string): Mesure[] {
  const texte = readFileSync(`mesures/${version}.json`, "utf8");
  const contenu = JSON.parse(texte);
  if (contenu.empreinte !== empreinte(version)) {
    throw new Error(`Mesure périmée : npm run evaluer ${version} 12`);
  }
  return contenu.mesures;
}
