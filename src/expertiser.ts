// npm run expertiser : confie un dossier à l'expert, et range son rapport.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { contexteDe } from "./contexte.ts";
import { expert } from "./expert.ts";
import { suivre } from "./suivre.ts";

const dossier = "ORM-2041";
const racine = `donnees/expertise/${dossier}`;

/** Les pièces écrites, l'une sous l'autre, chacune avec son nom. */
async function lirePieces() {
  const noms = (await readdir(racine)).filter((nom) => nom.endsWith(".md"));
  const textes = noms.sort().map(async (nom) =>
    `## Pièce ${nom}\n${await readFile(`${racine}/${nom}`, "utf8")}`);
  return (await Promise.all(textes)).join("\n");
}

const mission = `Rédige le rapport d'expertise du dossier ${dossier},
dans le fichier /rapport.md. Une page, quarante lignes au plus :
la cause, un tableau des dommages (demandé, retenu, pourquoi),
les écarts entre les pièces, ce qui manque pour décider.
Avant toute chose, écris ton plan de travail, et rien d'autre :
cinq tâches au plus, de quelques mots chacune.
Puis avance tâche par tâche, et coche-les une par une.
Le rapport est dans le fichier : ta réponse tient en deux phrases.

# Conditions générales
${await readFile("donnees/documents/conditions-generales.md", "utf8")}

# Pièces du dossier
${await lirePieces()}`;

const fin = await suivre(expert, mission, await contexteDe("c.dumont"));
console.log(fin?.messages.at(-1)?.text);

const rapport = fin?.files?.["/rapport.md"]?.content;
if (typeof rapport === "string") {
  await mkdir("rapports", { recursive: true });
  await writeFile(`rapports/${dossier}.md`, rapport);
}
