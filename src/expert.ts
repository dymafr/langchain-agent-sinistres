// L'expert : un agent pour les travaux longs, avec Deep Agents.
import { createDeepAgent } from "deepagents";
import { todoListMiddleware } from "langchain";
import { budget } from "./budget.ts";
import { calculer } from "./calcul.ts";
import { CONTEXTE } from "./contexte.ts";
import { sauvegarde } from "./conversations.ts";
import { dossiers } from "./dossiers.ts";
import { ACCORDS, DROITS } from "./droits.ts";
import { envoyerRapport } from "./envois.ts";
import { controleur, mesures } from "./equipe.ts";
import { modeleLong } from "./modele.ts";
import { lireContrat } from "./outils.ts";

const CONSIGNES = `Tu es expert en sinistres chez Ormelune, un assureur habitation.
Tu écris pour un gestionnaire, qui décide. En français, sans détour.
S'il manque une information, dis laquelle, sans la deviner.

Pour le dossier ORM-1234, les pièces sont dans /pieces/ORM-1234/,
et ton rapport va dans /rapports/ORM-1234.md.
Les règles sont dans /conditions/conditions-generales.md.
Quand une pièce affirme et qu'une autre mesure, vérifie la mesure.`;

export const expert = createDeepAgent({
  model: modeleLong,
  systemPrompt: CONSIGNES,
  tools: [lireContrat, envoyerRapport, calculer],
  contextSchema: CONTEXTE,
  backend: dossiers,
  permissions: DROITS,
  interruptOn: ACCORDS, // une personne décide
  checkpointer: sauvegarde, // pour attendre, puis reprendre
  skills: ["/competences/"], // lues à la demande
  subagents: [mesures, controleur],
  middleware: [
    todoListMiddleware(), // le plan de travail
    budget({ maximum: 500_000 }), // jetons par mission
  ],
});
