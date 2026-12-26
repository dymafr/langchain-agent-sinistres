// Les conditions générales, découpées en articles.
import { readFile } from "node:fs/promises";

export type Article = { numero: string; titre: string; texte: string };

export function decouper(document: string): Article[] {
  const [, ...morceaux] = document.split(/^### Article /m);
  return morceaux.map((morceau) => {
    const [entete = "", ...suite] = morceau.split("\n");
    const [numero = "", titre = ""] = entete.split(" : ");
    const [texte = ""] = suite.join("\n").split(/^## /m);
    return { numero, titre, texte: texte.trim() };
  });
}

const FICHIER = "donnees/documents/conditions-generales.md";
export const ARTICLES = decouper(await readFile(FICHIER, "utf8"));
