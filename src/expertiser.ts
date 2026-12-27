// npm run expertiser : confie un dossier à l'expert, qui range son rapport.
import { contexteDe } from "./contexte.ts";
import { expert } from "./expert.ts";
import { suivre } from "./suivre.ts";

const dossier = "ORM-2041";
const mission = `Rédige le rapport d'expertise du dossier ${dossier},
dans le fichier /rapports/${dossier}.md. Une page, quarante lignes au plus :
la cause, un tableau des dommages (demandé, retenu, pourquoi),
les écarts entre les pièces, ce qui manque pour décider.
Les pièces sont dans /pieces/${dossier}/,
et les conditions générales dans /conditions/conditions-generales.md.
Avant toute chose, écris ton plan de travail, et rien d'autre :
cinq tâches au plus, de quelques mots chacune.
Puis avance tâche par tâche, et coche-les une par une.
Quand une pièce affirme et qu'une autre mesure, vérifie la mesure.
Le rapport est dans le fichier : ta réponse tient en deux phrases.`;

const fin = await suivre(expert, mission, await contexteDe("c.dumont"));
console.log(fin?.messages.at(-1)?.text);
