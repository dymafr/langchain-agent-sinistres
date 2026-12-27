// L'expert : un agent pour les travaux longs, avec Deep Agents.
import { createDeepAgent } from "deepagents";
import { todoListMiddleware } from "langchain";
import { budget } from "./budget.ts";
import { CONTEXTE } from "./contexte.ts";
import { dossiers } from "./dossiers.ts";
import { controleur, mesures } from "./equipe.ts";
import { modeleLong } from "./modele.ts";
import { lireContrat } from "./outils.ts";

const CONSIGNES = `Tu es expert en sinistres chez Ormelune, un assureur habitation.
Tu écris pour un gestionnaire, qui décide. En français, sans détour.
S'il manque une information, dis laquelle, sans la deviner.

Pour le dossier ORM-1234, les pièces sont dans /pieces/ORM-1234/,
et ton rapport va dans /rapports/ORM-1234.md.
Les règles sont dans /conditions/conditions-generales.md.

Un rapport tient en quarante lignes : la cause, un tableau
des dommages (demandé, retenu, pourquoi), les écarts entre
les pièces, ce qui manque pour décider.
Commence par ton plan : cinq tâches au plus, à cocher une par une.
La vétusté se compte en années pleines, à la date du sinistre.
Une zone est sèche dès qu'elle reste sous le seuil de la note.
Quand une pièce affirme et qu'une autre mesure, vérifie la mesure.
Lis toi-même les pièces courtes. N'ouvre pas un relevé de mesures :
confie la question à mesures.
Fais relire ton rapport une fois à controleur, puis corrige-le.
Le rapport est dans le fichier : ta réponse tient en deux phrases.`;

export const expert = createDeepAgent({
  model: modeleLong,
  systemPrompt: CONSIGNES,
  tools: [lireContrat],
  contextSchema: CONTEXTE,
  backend: dossiers,
  subagents: [mesures, controleur],
  middleware: [
    todoListMiddleware(), // le plan de travail
    budget({ maximum: 500_000 }), // jetons par mission
  ],
});
