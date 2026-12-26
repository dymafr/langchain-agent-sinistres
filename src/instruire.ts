// npm run instruire ORM-2041 : l'instruction d'un dossier, dans le terminal.
import { readFile } from "node:fs/promises";
import { instruction } from "./instruction.ts";

const [dossier = "ORM-2041"] = process.argv.slice(2);
const texte = await readFile("donnees/declarations.json", "utf8");
const { date, declaration } = JSON.parse(texte)[dossier];

const etat = await instruction.invoke({ dossier, date, declaration });
console.dir(etat, { depth: null });
